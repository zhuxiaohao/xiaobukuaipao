// =========================================================================
// 前后端共享：本地日期与确定性随机工具（零依赖纯函数）
// =========================================================================

/** 使用本地时区格式化 YYYY-MM-DD，避免 UTC 跨日偏移 */
export function localDateStr(d = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** 使用本地时区格式化 YYYY-MM-DD HH:mm，用于面向用户展示的时间戳 */
export function localDateTimeStr(d = new Date()) {
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${localDateStr(d)} ${hh}:${mm}`
}

/** 基于 YYYY-MM-DD 安全加减天数并返回本地 YYYY-MM-DD */
export function addDays(dateStr, delta = 0) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || '').trim())
  const base = m
    ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    : new Date()
  base.setDate(base.getDate() + (Number(delta) || 0))
  return localDateStr(base)
}

/** FNV-1a 32 位字符串哈希 */
export function hashSeed(str) {
  let h = 2166136261 >>> 0
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** Mulberry32 确定性伪随机数生成器 */
export function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Fisher-Yates 洗牌（返回新数组） */
export function shuffle(arr, rnd = Math.random) {
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** 随机选取前 n 个不重复元素 */
export function pickN(arr, rnd = Math.random, n = 1) {
  return shuffle(arr, rnd).slice(0, n)
}

/** 含端点整数随机 [min, max] */
export function randInt(rnd, min, max) {
  return Math.floor(rnd() * (max - min + 1)) + min
}
