// =========================================================================
// 音频覆盖率状态（异步单次目录扫描）与批量生成子进程管理
// =========================================================================
import { spawn } from 'node:child_process'
import crypto from 'node:crypto'
import { existsSync } from 'node:fs'
import fs from 'node:fs/promises'
import path from 'node:path'

import { AUDIO_KIND_LABELS, expectedAudioEntries } from '../lib/term-format.mjs'

const DEFAULT_JOB_TIMEOUT_MS = 60 * 60 * 1000
const DEFAULT_AUTO_BATCH_TIMEOUT_MS = 20 * 60 * 1000
const DEFAULT_AUTO_START_DELAY_MS = 45 * 1000
const DEFAULT_AUTO_REST_MS = 90 * 1000
const DEFAULT_AUTO_BACKOFF_MS = 15 * 60 * 1000
const DEFAULT_AUTO_IDLE_MS = 30 * 60 * 1000
const DEFAULT_AUTO_PAUSE_AFTER_CANCEL_MS = 30 * 60 * 1000
const DEFAULT_CONCURRENCY = 1
const DEFAULT_DELAY_SEC = 1.2
const DEFAULT_RETRIES = 6
const DEFAULT_AUTO_BATCH_SIZE = 80
const ZH_FALLBACK_VOICES = new Set(['zh-CN-YunxiNeural', 'zh-CN-XiaoyiNeural'])
const EN_FALLBACK_VOICES = new Set(['en-US-AriaNeural', 'en-US-GuyNeural'])

function isCompatibleVoice(expectedVoice, actualVoice) {
  if (!actualVoice || actualVoice === expectedVoice) return true
  if (String(expectedVoice || '').startsWith('zh-')) return ZH_FALLBACK_VOICES.has(actualVoice)
  if (String(expectedVoice || '').startsWith('en-')) return EN_FALLBACK_VOICES.has(actualVoice)
  return false
}

export function createAudioJobService({ rootDir, audioDir, getTerms, onAudit = () => {}, jobTimeoutMs = null }) {
  let manifestCache = null
  let audioJob = null
  let activeChild = null
  let jobTimer = null
  let autoTimer = null
  let autoEnabled = false
  let autoPausedUntil = 0
  let autoNextRunAt = 0
  let autoLastSummary = ''
  let autoZeroStreak = 0

  function effectiveTimeoutMs(isAuto = false) {
    const raw = jobTimeoutMs ?? Number(process.env.XIAOBU_AUDIO_JOB_TIMEOUT_MS || 0)
    if (raw > 0) return raw
    return isAuto ? DEFAULT_AUTO_BATCH_TIMEOUT_MS : DEFAULT_JOB_TIMEOUT_MS
  }

  function envPositiveInt(name, fallback) {
    const n = Number(process.env[name])
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback
  }

  function envNonNegFloat(name, fallback) {
    const raw = process.env[name]
    if (raw === undefined || raw === '') return fallback
    const n = Number(raw)
    return Number.isFinite(n) && n >= 0 ? n : fallback
  }

  function defaultGenConfig() {
    return {
      concurrency: envPositiveInt('XIAOBU_AUDIO_CONCURRENCY', DEFAULT_CONCURRENCY),
      delay: envNonNegFloat('XIAOBU_AUDIO_DELAY', DEFAULT_DELAY_SEC),
      retries: envPositiveInt('XIAOBU_AUDIO_RETRIES', DEFAULT_RETRIES),
      batchSize: envPositiveInt('XIAOBU_AUDIO_BATCH_SIZE', DEFAULT_AUTO_BATCH_SIZE),
    }
  }

  function clearAutoTimer() {
    if (autoTimer) {
      clearTimeout(autoTimer)
      autoTimer = null
    }
    autoNextRunAt = 0
  }

  function scheduleAutoTick(delayMs) {
    clearAutoTimer()
    if (!autoEnabled) return
    const waitMs = Math.max(1000, delayMs)
    autoNextRunAt = Date.now() + waitMs
    autoTimer = setTimeout(() => {
      autoTimer = null
      autoNextRunAt = 0
      runAutoTick().catch(() => {
        scheduleAutoTick(DEFAULT_AUTO_BACKOFF_MS)
      })
    }, waitMs)
    autoTimer.unref?.()
  }

  function parseSummary(lines) {
    for (let i = lines.length - 1; i >= 0; i--) {
      const m = /新生成\s+(\d+)，跳过\s+(\d+)，失败\s+(\d+)(?:，待补齐\s+(\d+))?/.exec(lines[i])
      if (m) {
        return {
          generated: Number(m[1]),
          skipped: Number(m[2]),
          failed: Number(m[3]),
          remaining: m[4] !== undefined ? Number(m[4]) : Number(m[3]),
        }
      }
    }
    return null
  }

  async function runAutoTick() {
    if (!autoEnabled) return
    if (Date.now() < autoPausedUntil) {
      scheduleAutoTick(autoPausedUntil - Date.now())
      return
    }
    if (audioJob && audioJob.status === 'running') {
      scheduleAutoTick(DEFAULT_AUTO_REST_MS)
      return
    }
    const status = await buildStatus()
    if (status.missingCount === 0 && status.staleCount === 0) {
      autoZeroStreak = 0
      autoLastSummary = `全部 ${status.total} 条已就绪，休眠巡检中`
      scheduleAutoTick(DEFAULT_AUTO_IDLE_MS)
      return
    }
    const cfg = defaultGenConfig()
    startJob({
      force: false,
      source: 'auto',
      maxItems: cfg.batchSize,
      concurrency: cfg.concurrency,
      delay: cfg.delay,
      retries: cfg.retries,
      shuffle: true,
    })
  }

  function startAutoFill({ initialDelayMs = DEFAULT_AUTO_START_DELAY_MS } = {}) {
    if (process.env.XIAOBU_AUDIO_AUTO_FILL === '0') {
      autoEnabled = false
      autoLastSummary = '已通过 XIAOBU_AUDIO_AUTO_FILL=0 关闭'
      clearAutoTimer()
      return
    }
    autoEnabled = true
    autoPausedUntil = 0
    scheduleAutoTick(initialDelayMs)
  }

  function clearJobTimers() {
    if (jobTimer) {
      clearTimeout(jobTimer)
      jobTimer = null
    }
  }

  function terminateActiveChild(child) {
    if (!child || child.exitCode !== null || child.signalCode !== null) return
    try {
      child.kill('SIGTERM')
    } catch {}
    const childKillTimer = setTimeout(() => {
      if (child.exitCode === null && child.signalCode === null) {
        try {
          child.kill('SIGKILL')
        } catch {}
      }
    }, 5000)
    childKillTimer.unref?.()
    child.once('close', () => clearTimeout(childKillTimer))
  }

  async function readManifest() {
    const file = path.join(audioDir, 'manifest.json')
    try {
      const st = await fs.stat(file)
      if (!st.isFile()) return null
      if (manifestCache && manifestCache.mtimeMs === st.mtimeMs && manifestCache.size === st.size) return manifestCache.data
      const data = JSON.parse(await fs.readFile(file, 'utf8'))
      manifestCache = { mtimeMs: st.mtimeMs, size: st.size, data }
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
      source: audioJob.source || 'manual',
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
      const isStale = hasFile && manifestEntry && (manifestEntry.text !== e.text || !isCompatibleVoice(e.voice, manifestEntry.voice))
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
      autoFill: {
        enabled: autoEnabled,
        pausedUntil: autoPausedUntil > Date.now() ? new Date(autoPausedUntil).toISOString() : null,
        nextRunAt: autoNextRunAt > Date.now() ? new Date(autoNextRunAt).toISOString() : null,
        lastSummary: autoLastSummary || null,
        ...defaultGenConfig(),
      },
    }
  }

  function startJob({ force = false, source = 'manual', maxItems = 0, concurrency = null, delay = null, retries = null, shuffle = false, kinds = null } = {}) {
    if ((audioJob && audioJob.status === 'running') || activeChild) return { conflict: true, job: jobSummary() }

    const cfg = defaultGenConfig()
    const rawConcurrency = concurrency === null || concurrency === undefined || concurrency === '' ? cfg.concurrency : Number(concurrency)
    const effConcurrency = Number.isFinite(rawConcurrency) ? Math.max(1, Math.min(8, Math.floor(rawConcurrency))) : cfg.concurrency
    const rawDelay = delay === null || delay === undefined || delay === '' ? cfg.delay : Number(delay)
    const effDelay = Number.isFinite(rawDelay) ? Math.max(0, Math.min(30, rawDelay)) : cfg.delay
    const rawRetries = retries === null || retries === undefined || retries === '' ? cfg.retries : Number(retries)
    const effRetries = Number.isFinite(rawRetries) ? Math.max(0, Math.min(20, Math.floor(rawRetries))) : cfg.retries
    const rawMaxItems = Number(maxItems)
    const effMaxItems = Number.isFinite(rawMaxItems) ? Math.max(0, Math.floor(rawMaxItems)) : 0
    const isAuto = source === 'auto'
    const validKinds = Array.isArray(kinds)
      ? [...new Set(kinds.map((k) => String(k || '').trim()).filter((k) => Object.hasOwn(AUDIO_KIND_LABELS, k)))]
      : []

    const id = crypto.randomBytes(4).toString('hex')
    audioJob = {
      id,
      status: 'running',
      source: isAuto ? 'auto' : 'manual',
      startedAt: new Date().toISOString(),
      finishedAt: null,
      exitCode: null,
      force: !!force,
      kinds: validKinds,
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
    const args = ['-u', scriptPath, '--refresh', '--concurrency', String(effConcurrency), '--delay', String(effDelay), '--retries', String(effRetries)]
    if (force) args.push('--force')
    if (effMaxItems > 0) args.push('--max-items', String(effMaxItems))
    if (shuffle) args.push('--shuffle')
    if (validKinds.length) args.push('--kinds', validKinds.join(','))
    push(`[config] source=${audioJob.source} concurrency=${effConcurrency} delay=${effDelay}s retries=${effRetries}${effMaxItems > 0 ? ` batch=${effMaxItems}` : ''}${validKinds.length ? ` kinds=${validKinds.join(',')}` : ''}`)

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
    const timeoutMs = effectiveTimeoutMs(isAuto)
    clearJobTimers()
    jobTimer = setTimeout(() => {
      if (!audioJob || audioJob.status !== 'running') return
      audioJob.status = 'failed'
      audioJob.exitCode = -2
      audioJob.finishedAt = new Date().toISOString()
      push(`[timeout] 音频生成超过 ${Math.round(timeoutMs / 1000)} 秒，已自动终止`)
      terminateActiveChild(child)
      onAudit({ action: 'audio-generate', ok: false, summary: `音频生成超时终止（>${Math.round(timeoutMs / 1000)}s）` })
      if (autoEnabled) scheduleAutoTick(DEFAULT_AUTO_REST_MS)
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
      if (autoEnabled) scheduleAutoTick(DEFAULT_AUTO_BACKOFF_MS)
    })

    child.on('close', (code) => {
      clearJobTimers()
      if (activeChild === child) activeChild = null
      if (audioJob.status !== 'running') return
      audioJob.exitCode = code
      audioJob.status = code === 0 ? 'done' : 'failed'
      audioJob.finishedAt = new Date().toISOString()
      const parsed = parseSummary(audioJob.lines)
      const tag = isAuto ? '自动补齐' : force ? '强制全量' : '增量补齐'
      const summary = parsed
        ? `音频${tag}${code === 0 ? '完成' : '异常'}：新生成 ${parsed.generated}，失败 ${parsed.failed}，待补齐 ${parsed.remaining}`
        : `音频${tag}${code === 0 ? '完成' : `失败（退出码 ${code}）`}`
      if (isAuto || parsed) autoLastSummary = summary
      onAudit({ action: 'audio-generate', ok: code === 0, summary })
      if (autoEnabled) {
        if (parsed && parsed.remaining === 0) {
          autoZeroStreak = 0
          scheduleAutoTick(DEFAULT_AUTO_IDLE_MS)
        } else if (parsed && parsed.generated > 0) {
          autoZeroStreak = 0
          scheduleAutoTick(DEFAULT_AUTO_REST_MS)
        } else {
          autoZeroStreak++
          const waitMs = Math.min(30 * 60 * 1000, DEFAULT_AUTO_BACKOFF_MS * Math.min(2, autoZeroStreak))
          scheduleAutoTick(waitMs)
        }
      }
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
    audioJob.lines.push('[cancelled] 管理员已手动停止任务（自动补齐暂停 30 分钟）')
    clearJobTimers()
    terminateActiveChild(child)
    if (autoEnabled) {
      autoPausedUntil = Date.now() + DEFAULT_AUTO_PAUSE_AFTER_CANCEL_MS
      autoLastSummary = '管理员已手动停止，自动补齐暂停 30 分钟'
      scheduleAutoTick(DEFAULT_AUTO_PAUSE_AFTER_CANCEL_MS)
    }
    onAudit({ action: 'audio-cancel', ok: true, summary: `手动停止音频生成任务 #${audioJob.id}` })
    return { ok: true, job: jobSummary() }
  }

  function shutdown() {
    autoEnabled = false
    clearAutoTimer()
    clearJobTimers()
    if (activeChild && !activeChild.killed) {
      try {
        activeChild.kill('SIGTERM')
      } catch {}
    }
  }

  return { buildStatus, startJob, cancelJob, startAutoFill, jobSummary, jobDetail, shutdown }
}
