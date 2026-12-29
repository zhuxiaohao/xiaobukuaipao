#!/usr/bin/env node
/**
 * 线上持久化 curriculum.json 无损增量迁移脚本：
 * - 从 backend/data/seed.json 读取全部 12 标准学段
 * - 先自动备份快照至 snapshots/ 目录
 * - 对缺失学段（如早期线上只有 g1_s1~g2_s1）：完整写入
 * - 对已存在学段：保留管理员手工修改过的 chars / words / englishUnits.words，仅增量补齐
 *   缺失的 poems（线上为空时）、recognizeChars、garden、keySentences
 *
 * 用法：
 *   node backend/server/migrate-terms.mjs --dry-run
 *   node backend/server/migrate-terms.mjs
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createAuditService } from './services/audit.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_DATA_DIR = path.resolve(__dirname, '../data')

function stripPrefix(title) {
  return String(title || '').replace(/^\d+\s+/, '').trim()
}

function mergeTermLossless(existingTerm, seedTerm) {
  if (!existingTerm) {
    return { term: structuredClone(seedTerm), addedTerm: true, filledPoems: (seedTerm.poems || []).length, filledRec: 0, filledGarden: 0, filledSent: 0 }
  }
  const term = structuredClone(existingTerm)
  let filledPoems = 0
  let filledRec = 0
  let filledGarden = 0
  let filledSent = 0

  if ((!Array.isArray(term.poems) || !term.poems.length) && Array.isArray(seedTerm.poems) && seedTerm.poems.length) {
    term.poems = structuredClone(seedTerm.poems)
    filledPoems = term.poems.length
  }

  const seedCnMap = new Map((seedTerm.chineseUnits || []).map((u) => [u.id, u]))
  for (const u of term.chineseUnits || []) {
    const su = seedCnMap.get(u.id)
    if (!su) continue
    if ((!Array.isArray(u.garden) || !u.garden.length) && Array.isArray(su.garden) && su.garden.length) {
      u.garden = structuredClone(su.garden)
      filledGarden += u.garden.length
    }
    const seedLessons = su.lessons || []
    for (const l of u.lessons || []) {
      if (Array.isArray(l.recognizeChars) && l.recognizeChars.length) continue
      const sl = seedLessons.find((x) => x.title === l.title || stripPrefix(x.title) === stripPrefix(l.title))
      if (sl?.recognizeChars?.length) {
        const writeSet = new Set(l.chars || [])
        l.recognizeChars = sl.recognizeChars.filter((c) => !writeSet.has(c))
        filledRec += l.recognizeChars.length
      }
    }
  }

  const seedEnMap = new Map((seedTerm.englishUnits || []).map((u) => [u.id, u]))
  for (const eu of term.englishUnits || []) {
    const seu = seedEnMap.get(eu.id)
    if (!seu) continue
    if ((!Array.isArray(eu.keySentences) || !eu.keySentences.length) && Array.isArray(seu.keySentences) && seu.keySentences.length) {
      eu.keySentences = structuredClone(seu.keySentences)
      filledSent += eu.keySentences.length
    }
  }

  return { term, addedTerm: false, filledPoems, filledRec, filledGarden, filledSent }
}

/** 可复用的无损迁移核心函数（供 CLI 与后台一键补全接口共用） */
export function migrateCurriculumFile({
  dataDir = DEFAULT_DATA_DIR,
  seedFile = path.join(dataDir, 'seed.json'),
  dryRun = false,
  onAudit = null,
} = {}) {
  const dataFile = path.join(dataDir, 'curriculum.json')
  const snapshotsDir = path.join(dataDir, 'snapshots')
  if (!existsSync(seedFile)) throw new Error(`找不到种子文件：${seedFile}`)
  const seed = JSON.parse(readFileSync(seedFile, 'utf8'))
  const seedTerms = seed?.terms || {}
  const initialExists = existsSync(dataFile)
  const initialRaw = initialExists ? readFileSync(dataFile, 'utf8') : ''
  const cur = initialExists
    ? JSON.parse(initialRaw)
    : { format: 'xiaobu-curriculum', version: 1, revision: 0, updatedAt: '', terms: {} }
  const initialRevision = cur.revision
  const initialHash = initialExists ? createHash('sha256').update(initialRaw).digest('hex') : ''

  const curTerms = { ...(cur.terms || {}) }
  const changes = []
  let mutated = false

  for (const [termId, seedTerm] of Object.entries(seedTerms)) {
    const res = mergeTermLossless(curTerms[termId], seedTerm)
    if (res.addedTerm || res.filledPoems || res.filledRec || res.filledGarden || res.filledSent) {
      curTerms[termId] = res.term
      mutated = true
      changes.push({
        termId,
        addedTerm: res.addedTerm,
        filledPoems: res.filledPoems,
        filledRec: res.filledRec,
        filledGarden: res.filledGarden,
        filledSent: res.filledSent,
      })
    }
  }

  let backupFile = ''
  if (mutated && !dryRun) {
    mkdirSync(dataDir, { recursive: true })
    if (existsSync(dataFile)) {
      mkdirSync(snapshotsDir, { recursive: true })
      const rev = Number(cur.revision) || 0
      backupFile = path.join(snapshotsDir, `rev_${rev}_${Date.now()}.json`)
      writeFileSync(backupFile, readFileSync(dataFile, 'utf8'), 'utf8')
    }
    cur.terms = curTerms
    cur.revision = (Number(cur.revision) || 0) + 1
    cur.updatedAt = new Date().toISOString()
    const tmp = `${dataFile}.${process.pid}.${Date.now()}.tmp`
    try {
      writeFileSync(tmp, JSON.stringify(cur, null, 2), 'utf8')
      if (initialExists) {
        if (!existsSync(dataFile)) {
          throw new Error('迁移中止：curriculum.json 在迁移期间被并发删除，请重试')
        }
        const latestRaw = readFileSync(dataFile, 'utf8')
        const latestHash = createHash('sha256').update(latestRaw).digest('hex')
        let latestRev
        try {
          latestRev = JSON.parse(latestRaw)?.revision
        } catch {
          throw new Error('迁移中止：curriculum.json 在迁移期间被损坏或格式无效')
        }
        if (initialRevision !== undefined && initialRevision !== null && latestRev !== initialRevision) {
          throw new Error(`迁移中止：题库在迁移期间被并发修改（revision ${initialRevision} -> ${latestRev}），请重试`)
        }
        if (latestHash !== initialHash) {
          throw new Error('迁移中止：curriculum.json 在迁移期间内容发生变化，请重试')
        }
      } else if (existsSync(dataFile)) {
        throw new Error('迁移中止：curriculum.json 在迁移期间被并发创建，请重试')
      }
      renameSync(tmp, dataFile)
    } finally {
      try {
        if (existsSync(tmp)) unlinkSync(tmp)
      } catch {}
    }

    const summary = `无损迁移补齐 ${changes.length} 个学段（新增 ${changes.filter((c) => c.addedTerm).length} 个）`
    if (typeof onAudit === 'function') {
      onAudit({ action: 'terms.migrate', summary })
    } else {
      const audit = createAuditService(path.join(dataDir, 'audit.jsonl'))
      audit.append({ action: 'terms.migrate', summary })
    }
  }

  return {
    ok: true,
    dryRun,
    mutated,
    revision: Number(cur.revision) || 0,
    totalTermsAfter: Object.keys(curTerms).length,
    backupFile,
    changes,
    nextTerms: curTerms,
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const dryRun = process.argv.includes('--dry-run')
  const res = migrateCurriculumFile({ dryRun })
  console.log(`[migrate-terms] dryRun=${res.dryRun} mutated=${res.mutated} totalTerms=${res.totalTermsAfter} rev=${res.revision}`)
  if (res.backupFile) console.log(`[migrate-terms] 已备份快照：${res.backupFile}`)
  for (const c of res.changes) {
    console.log(`  - ${c.termId}: ${c.addedTerm ? '新增完整学段' : `回填 poems=${c.filledPoems} rec=${c.filledRec} garden=${c.filledGarden} keySentences=${c.filledSent}`}`)
  }
  if (!res.changes.length) console.log('  （全部 12 学期与增量字段已齐全，无需迁移）')
}
