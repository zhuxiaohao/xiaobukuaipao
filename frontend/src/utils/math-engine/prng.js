// =========================================================================
// 可复现伪随机数与采样工具（Mulberry32，纯 ESM，无 DOM 依赖）
// =========================================================================
import { shuffle } from '../../../../shared/date-rng.mjs'

export { shuffle }

/** 创建种子化 PRNG：相同 seed 必然产生完全一致的题目序列 */
export function createSeededRng(seed = Date.now()) {
  let a = (Number(seed) || 0) >>> 0
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function resolveRng(seedOrRng) {
  if (typeof seedOrRng === 'function') return seedOrRng
  if (typeof seedOrRng === 'number' && Number.isFinite(seedOrRng)) return createSeededRng(seedOrRng)
  return Math.random
}

/** [min, max] 闭区间整数 */
export function ri(min, max, rng = Math.random) {
  const lo = Math.ceil(min)
  const hi = Math.floor(max)
  if (hi < lo) return lo
  return lo + Math.floor(rng() * (hi - lo + 1))
}

/** 从数组中随机取一个元素 */
export function pick(arr, rng = Math.random) {
  if (!arr || !arr.length) return undefined
  return arr[ri(0, arr.length - 1, rng)]
}

/** 不重复采样 n 个元素 */
export function pickUnique(arr, n, rng = Math.random) {
  return shuffle(arr, rng).slice(0, Math.min(n, arr.length))
}
