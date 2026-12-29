// =========================================================================
// 审计日志服务：自动日志轮转（>2MB 归档保留 2 份）+ 内存环形缓存（避免热路径同步读盘）
// =========================================================================
import {
  appendFileSync,
  closeSync,
  existsSync,
  fstatSync,
  mkdirSync,
  openSync,
  readSync,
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
      let st
      try {
        st = statSync(auditFile)
      } catch (err) {
        if (err?.code === 'ENOENT') return
        throw err
      }
      if (st.size < MAX_AUDIT_BYTES) return
      const backup2 = `${auditFile}.2`
      const backup1 = `${auditFile}.1`
      try {
        unlinkSync(backup2)
      } catch (err) {
        if (err?.code !== 'ENOENT') throw err
      }
      try {
        renameSync(backup1, backup2)
      } catch (err) {
        if (err?.code !== 'ENOENT') throw err
      }
      try {
        renameSync(auditFile, backup1)
      } catch (err) {
        if (err?.code !== 'ENOENT') throw err
      }
    } catch (err) {
      console.error('[warn] 轮转审计日志失败：', err.message)
    }
  }

  function hydrate() {
    if (cache !== null) return cache
    cache = []
    let fd = null
    try {
      if (!existsSync(auditFile)) return cache
      fd = openSync(auditFile, 'r')
      const st = fstatSync(fd)
      if (st.size <= 0) return cache
      const bytesToRead = Math.min(st.size, 256 * 1024)
      const offset = st.size - bytesToRead
      const buf = Buffer.allocUnsafe(bytesToRead)
      let totalRead = 0
      while (totalRead < bytesToRead) {
        const n = readSync(fd, buf, totalRead, bytesToRead - totalRead, offset + totalRead)
        if (n <= 0) break
        totalRead += n
      }
      let text = buf.subarray(0, totalRead).toString('utf8')
      if (offset > 0) {
        const nl = text.indexOf('\n')
        text = nl === -1 ? '' : text.slice(nl + 1)
      }
      const lines = text.split(/\r?\n/).filter(Boolean)
      const tail = lines.slice(-MAX_MEMORY_ENTRIES)
      for (const line of tail) {
        try {
          cache.push(JSON.parse(line))
        } catch {}
      }
    } catch {
    } finally {
      if (fd !== null) {
        try {
          closeSync(fd)
        } catch {}
      }
    }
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
