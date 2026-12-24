// =========================================================================
// 音频覆盖率状态（异步单次目录扫描）与批量生成子进程管理
// =========================================================================
import { spawn } from 'node:child_process'
import crypto from 'node:crypto'
import { existsSync } from 'node:fs'
import fs from 'node:fs/promises'
import path from 'node:path'

import { AUDIO_KIND_LABELS, expectedAudioEntries } from '../lib/term-format.mjs'

const DEFAULT_JOB_TIMEOUT_MS = 15 * 60 * 1000

export function createAudioJobService({ rootDir, audioDir, getTerms, onAudit = () => {}, jobTimeoutMs = null }) {
  let manifestCache = null
  let audioJob = null
  let activeChild = null
  let jobTimer = null
  let killTimer = null

  function effectiveTimeoutMs() {
    const raw = jobTimeoutMs ?? Number(process.env.XIAOBU_AUDIO_JOB_TIMEOUT_MS || 0)
    return raw > 0 ? raw : DEFAULT_JOB_TIMEOUT_MS
  }

  function clearJobTimers() {
    if (jobTimer) {
      clearTimeout(jobTimer)
      jobTimer = null
    }
    if (killTimer) {
      clearTimeout(killTimer)
      killTimer = null
    }
  }

  function terminateActiveChild(child) {
    if (!child || child.killed) return
    try {
      child.kill('SIGTERM')
    } catch {}
    killTimer = setTimeout(() => {
      if (!child.killed) {
        try {
          child.kill('SIGKILL')
        } catch {}
      }
    }, 5000)
    killTimer.unref?.()
  }

  async function readManifest() {
    const file = path.join(audioDir, 'manifest.json')
    try {
      const st = await fs.stat(file)
      if (!st.isFile()) return null
      if (manifestCache && manifestCache.mtimeMs === st.mtimeMs) return manifestCache.data
      const data = JSON.parse(await fs.readFile(file, 'utf8'))
      manifestCache = { mtimeMs: st.mtimeMs, data }
      return data
    } catch {
      return null
    }
  }

  function jobSummary() {
    if (!audioJob) return null
    return {
      id: audioJob.id,
      status: audioJob.status,
      startedAt: audioJob.startedAt,
      finishedAt: audioJob.finishedAt,
      exitCode: audioJob.exitCode,
      force: audioJob.force,
      lineCount: audioJob.lines.length,
      tail: audioJob.lines.slice(-12),
    }
  }

  function jobDetail() {
    if (!audioJob) return null
    return { ...jobSummary(), lines: audioJob.lines.slice(-100) }
  }

  /** 异步一次扫描音频目录，消除 N 次同步 statSync 阻塞事件循环 */
  async function buildStatus() {
    const expected = expectedAudioEntries(getTerms())
    const manifest = await readManifest()
    const manifestFiles = manifest?.files || {}
    const missing = []
    const stale = []
    const byKind = new Map()
    const samples = []
    let ready = 0

    const existingMp3 = new Set()
    let audioDirExists = false
    try {
      const entries = await fs.readdir(audioDir, { withFileTypes: true })
      audioDirExists = true
      for (const ent of entries) {
        if (ent.isFile() && ent.name.endsWith('.mp3')) {
          existingMp3.add(ent.name.slice(0, -4))
        }
      }
    } catch {
      audioDirExists = false
    }

    for (const e of expected) {
      if (!byKind.has(e.kind)) {
        byKind.set(e.kind, { kind: e.kind, label: AUDIO_KIND_LABELS[e.kind] || e.kind, total: 0, ready: 0 })
      }
      const stat = byKind.get(e.kind)
      stat.total++
      const hasFile = existingMp3.has(e.key)
      const manifestEntry = manifestFiles[e.key]
      const isStale = hasFile && manifestEntry && (manifestEntry.text !== e.text || manifestEntry.voice !== e.voice)
      if (hasFile) {
        ready++
        stat.ready++
        if (isStale) stale.push(e)
        else if (samples.length < 6 && !samples.some((s) => s.key === e.key)) samples.push(e)
      } else {
        missing.push(e)
      }
    }

    return {
      total: expected.length,
      ready,
      missingCount: missing.length,
      staleCount: stale.length,
      missing: missing.slice(0, 300),
      stale: stale.slice(0, 120),
      byKind: [...byKind.values()],
      samples,
      manifestPresent: !!manifest,
      manifestGeneratedAt: manifest?.generatedAt || null,
      audioDirExists,
      kindLabels: AUDIO_KIND_LABELS,
      job: audioJob ? jobSummary() : null,
    }
  }

  function startJob({ force = false } = {}) {
    if (audioJob && audioJob.status === 'running') return { conflict: true, job: jobSummary() }

    const id = crypto.randomBytes(4).toString('hex')
    audioJob = {
      id,
      status: 'running',
      startedAt: new Date().toISOString(),
      finishedAt: null,
      exitCode: null,
      force: !!force,
      lines: [],
    }

    const push = (chunk) => {
      String(chunk)
        .split(/\r?\n/)
        .forEach((line) => {
          const text = line.replace(/\r/g, '').trim()
          if (!text) return
          audioJob.lines.push(text)
          if (audioJob.lines.length > 400) audioJob.lines.splice(0, audioJob.lines.length - 400)
        })
    }

    const scriptPath = path.join(rootDir, 'scripts', 'gen_audio.py')
    if (!existsSync(scriptPath)) {
      audioJob.status = 'failed'
      audioJob.finishedAt = new Date().toISOString()
      audioJob.exitCode = -1
      push(`未找到音频脚本：${scriptPath}`)
      return { job: jobSummary() }
    }

    const python = process.env.XIAOBU_PYTHON || 'python'
    const args = ['-u', scriptPath, '--refresh']
    if (force) args.push('--force')

    let child
    try {
      child = spawn(python, args, {
        cwd: rootDir,
        env: { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1' },
        windowsHide: true,
      })
    } catch (err) {
      audioJob.status = 'failed'
      audioJob.finishedAt = new Date().toISOString()
      audioJob.exitCode = -1
      push(`启动 Python 失败：${err.message}`)
      onAudit({ action: 'audio-generate', ok: false, summary: `音频生成启动失败：${err.message}` })
      return { job: jobSummary() }
    }

    activeChild = child
    const timeoutMs = effectiveTimeoutMs()
    clearJobTimers()
    jobTimer = setTimeout(() => {
      if (!audioJob || audioJob.status !== 'running') return
      audioJob.status = 'failed'
      audioJob.exitCode = -2
      audioJob.finishedAt = new Date().toISOString()
      push(`[timeout] 音频生成超过 ${Math.round(timeoutMs / 1000)} 秒，已自动终止`)
      terminateActiveChild(child)
      onAudit({ action: 'audio-generate', ok: false, summary: `音频生成超时终止（>${Math.round(timeoutMs / 1000)}s）` })
    }, timeoutMs)
    jobTimer.unref?.()

    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', push)
    child.stderr.on('data', (chunk) => push(`[stderr] ${chunk}`))

    child.on('error', (err) => {
      clearJobTimers()
      if (activeChild === child) activeChild = null
      if (audioJob.status !== 'running') return
      audioJob.status = 'failed'
      audioJob.exitCode = -1
      audioJob.finishedAt = new Date().toISOString()
      push(`启动失败：${err.message}（请确认已安装 Python 并可用 ${python} 命令）`)
      onAudit({ action: 'audio-generate', ok: false, summary: `音频生成启动失败：${err.message}` })
    })

    child.on('close', (code) => {
      clearJobTimers()
      if (activeChild === child) activeChild = null
      if (audioJob.status !== 'running') return
      audioJob.exitCode = code
      audioJob.status = code === 0 ? 'done' : 'failed'
      audioJob.finishedAt = new Date().toISOString()
      onAudit({
        action: 'audio-generate',
        ok: code === 0,
        summary: `音频生成${code === 0 ? '完成' : `失败（退出码 ${code}）`} · ${force ? '强制全量' : '增量补齐'}`,
      })
    })

    return { job: jobSummary() }
  }

  function cancelJob() {
    if (!audioJob || audioJob.status !== 'running') {
      return { ok: false, error: '当前没有正在运行的音频生成任务', job: jobSummary() }
    }
    const child = activeChild
    audioJob.status = 'failed'
    audioJob.exitCode = -3
    audioJob.finishedAt = new Date().toISOString()
    audioJob.lines.push('[cancelled] 管理员已手动停止任务')
    clearJobTimers()
    activeChild = null
    terminateActiveChild(child)
    onAudit({ action: 'audio-cancel', ok: true, summary: `手动停止音频生成任务 #${audioJob.id}` })
    return { ok: true, job: jobSummary() }
  }

  function shutdown() {
    clearJobTimers()
    if (activeChild && !activeChild.killed) {
      try {
        activeChild.kill('SIGTERM')
      } catch {}
    }
  }

  return { buildStatus, startJob, cancelJob, jobSummary, jobDetail, shutdown }
}
