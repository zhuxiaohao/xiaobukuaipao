// =========================================================================
// 审计日志服务：自动日志轮转（>2MB 归档保留 2 份）+ 内存环形缓存（避免热路径同步读盘）
// =========================================================================
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
} from 'node:fs'
import path from 'node:path'

const MAX_AUDIT_BYTES = 2 * 1024 * 1024
const MAX_MEMORY_ENTRIES = 200

export function createAuditService(auditFile) {
  const dir = path.dirname(auditFile)
  let cache = null

  function rotateIfNeeded() {
    try {
      if (!existsSync(auditFile)) return
      const st = statSync(auditFile)
      if (st.size < MAX_AUDIT_BYTES) return
      const backup2 = `${auditFile}.2`
      const backup1 = `${auditFile}.1`
      if (existsSync(backup2)) unlinkSync(backup2)
      if (existsSync(backup1)) renameSync(backup1, backup2)
      renameSync(auditFile, backup1)
    } catch (err) {
      console.error('[warn] 轮转审计日志失败：', err.message)
    }
  }

  function hydrate() {
    if (cache !== null) return cache
    cache = []
    try {
      if (!existsSync(auditFile)) return cache
      const lines = readFileSync(auditFile, 'utf8').split(/\r?\n/).filter(Boolean)
      const tail = lines.slice(-MAX_MEMORY_ENTRIES)
      for (const line of tail) {
        try {
          cache.push(JSON.parse(line))
        } catch {}
      }
    } catch {}
    return cache
  }

  function append(entry) {
    const record = { time: new Date().toISOString(), actor: 'admin', ...entry }
    try {
      mkdirSync(dir, { recursive: true })
      rotateIfNeeded()
      appendFileSync(auditFile, JSON.stringify(record) + '\n', 'utf8')
      const list = hydrate()
      list.push(record)
      if (list.length > MAX_MEMORY_ENTRIES) list.splice(0, list.length - MAX_MEMORY_ENTRIES)
    } catch (err) {
      console.error('[warn] 写入审计日志失败：', err.message)
    }
  }

  function read(limit = 50) {
    const list = hydrate()
    return list.slice(-limit).reverse()
  }

  return { append, read }
}
