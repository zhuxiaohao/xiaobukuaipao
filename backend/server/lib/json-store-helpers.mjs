// =========================================================================
// 后端 JSON 集合存储公共工具（XSS 深度扫描 / 原子落盘 / stat 缓存读取）
// 供 explore-store.mjs 与 papers-store.mjs 共享，零外部依赖
// =========================================================================
import { mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const XSS_RE = /<\s*(?:script|iframe|object|embed|svg)\b|\b(?:javascript|vbscript)\s*:|\bon[a-z]{2,20}\s*=/i

/** 清洗字符串并去首尾空白 */
export function cleanStr(val) {
  return typeof val === 'string' ? val.trim() : ''
}

/** 递归检测对象/数组/字符串中是否包含危险脚本片段 */
export function checkNoXssDeep(value, errors, fieldPath) {
  if (typeof value === 'string') {
    if (XSS_RE.test(value)) errors.push(`${fieldPath} 包含不安全脚本片段`)
    return
  }
  if (Array.isArray(value)) {
    value.forEach((v, i) => checkNoXssDeep(v, errors, `${fieldPath}[${i}]`))
    return
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      checkNoXssDeep(v, errors, `${fieldPath}.${k}`)
    }
  }
}

/** 原子写入 JSON（PID + 时间戳 + 随机后缀临时文件 -> renameSync，返回最新 stat） */
export function atomicWriteJson(dataFile, payload) {
  mkdirSync(path.dirname(dataFile), { recursive: true })
  const tmp = `${dataFile}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`
  try {
    writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8')
    renameSync(tmp, dataFile)
  } catch (err) {
    try {
      unlinkSync(tmp)
    } catch {}
    throw err
  }
  try {
    return statSync(dataFile)
  } catch {
    return null
  }
}

/** 基于 (mtimeMs, size) 的轻量 JSON 文件读取缓存 */
export function createJsonFileCache(dataFile, fallbackFactory) {
  let cache = null
  return {
    read(normalize, { allowFallback = true } = {}) {
      let st
      try {
        st = statSync(dataFile)
      } catch (err) {
        cache = null
        if (err?.code === 'ENOENT' || allowFallback) return fallbackFactory()
        throw err
      }
      if (cache && cache.mtimeMs === st.mtimeMs && cache.size === st.size) {
        return cache.data
      }
      try {
        const parsed = JSON.parse(readFileSync(dataFile, 'utf8'))
        const data = normalize ? normalize(parsed) : parsed
        cache = { mtimeMs: st.mtimeMs, size: st.size, data }
        return data
      } catch (err) {
        if (err?.code === 'ENOENT') {
          cache = null
          return fallbackFactory()
        }
        if (!allowFallback) throw err
        console.error(`[warn] 读取 ${path.basename(dataFile)} 失败，回退默认数据：`, err.message)
        return fallbackFactory()
      }
    },
    set(data, st = null) {
      cache = st ? { mtimeMs: st.mtimeMs, size: st.size, data } : null
    },
  }
}
