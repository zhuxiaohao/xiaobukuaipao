// =========================================================================
// 组卷蓝图引擎：单元轮询覆盖 + 难度梯队配比 + 指纹去重 + 降级兜底
// =========================================================================
import { shuffle, ri } from './prng.js'
import { assertValidQuestion } from './validators.js'

export const DEFAULT_DIFFICULTY_MIX = { 1: 0.4, 2: 0.4, 3: 0.2 }
export const MIDTERM_DIFFICULTY_MIX = { 1: 0.5, 2: 0.35, 3: 0.15 }
export const FINAL_DIFFICULTY_MIX = { 1: 0.35, 2: 0.4, 3: 0.25 }

function difficultyTargets(count, mix) {
  const d3 = Math.max(0, Math.round(count * (mix[3] ?? 0.2)))
  const d2 = Math.max(0, Math.round(count * (mix[2] ?? 0.4)))
  const d1 = Math.max(0, count - d2 - d3)
  return { 1: d1, 2: d2, 3: d3 }
}

function pickByDifficulty(pool, neededDiff, rng) {
  const exact = pool.filter((t) => t.difficulty === neededDiff)
  if (exact.length) return exact[ri(0, exact.length - 1, rng)]
  // 退而求其次：选择与目标难度最接近的一档
  const sorted = [...pool].sort((a, b) => Math.abs(a.difficulty - neededDiff) - Math.abs(b.difficulty - neededDiff))
  const best = sorted.filter((t) => t.difficulty === sorted[0].difficulty)
  return best[ri(0, best.length - 1, rng)]
}

/**
 * 按模板池组卷
 * @param {Object} opts
 * @param {TemplateSpec[]} opts.templates
 * @param {number[]} opts.units 需要覆盖的单元
 * @param {number} opts.count 目标题量
 * @param {Object} opts.difficultyMix 难度比例
 * @param {Function} opts.rng
 * @param {Function} [opts.nextSerial] 生成唯一 ID 的递增函数
 */
export function buildPaperFromTemplates({
  templates = [],
  units = [],
  count = 10,
  difficultyMix = DEFAULT_DIFFICULTY_MIX,
  rng = Math.random,
  nextSerial = null,
}) {
  const serial = nextSerial || (() => ri(1, 9e9, rng))
  const candidates = templates.filter((t) => units.includes(t.unit))
  if (!candidates.length) return []

  const byUnit = new Map()
  for (const u of units) {
    const list = shuffle(candidates.filter((t) => t.unit === u), rng)
    if (list.length) byUnit.set(u, list)
  }

  const targets = difficultyTargets(count, difficultyMix)
  const current = { 1: 0, 2: 0, 3: 0 }
  const mostNeeded = () => {
    let best = 1
    let gap = -Infinity
    for (const d of [1, 2, 3]) {
      const g = targets[d] - current[d]
      if (g > gap) {
        gap = g
        best = d
      }
    }
    return best
  }

  const chosen = []
  const usedTemplates = new Set()
  const usedCounts = new Map()
  const take = (pool) => {
    const t = pickByDifficulty(pool, mostNeeded(), rng)
    chosen.push(t)
    usedTemplates.add(t.id)
    usedCounts.set(t.id, (usedCounts.get(t.id) || 0) + 1)
    current[t.difficulty]++
  }

  // 阶段 A：按单元轮询保底覆盖
  for (const u of shuffle([...byUnit.keys()], rng)) {
    if (chosen.length >= count) break
    take(byUnit.get(u))
  }

  // 阶段 B：优先未用模板，用尽后按使用次数均衡轮询，避免小模板池局部扎堆
  while (chosen.length < count) {
    const unused = candidates.filter((t) => !usedTemplates.has(t.id))
    if (unused.length) {
      take(unused)
      continue
    }
    const minUsed = Math.min(...candidates.map((t) => usedCounts.get(t.id) || 0))
    take(candidates.filter((t) => (usedCounts.get(t.id) || 0) === minUsed))
  }

  // 阶段 C：实例化 + 指纹去重（最多 12 次重试）
  const usedFingerprints = new Set()
  const questions = []
  let degraded = 0
  for (const t of chosen) {
    let q = null
    for (let attempt = 0; attempt < 12; attempt++) {
      const candidateQ = t.generate(rng, serial)
      assertValidQuestion(candidateQ)
      if (!usedFingerprints.has(candidateQ.fingerprint)) {
        q = candidateQ
        break
      }
    }
    if (!q) {
      q = t.generate(rng, serial)
      assertValidQuestion(q)
      degraded++
    }
    usedFingerprints.add(q.fingerprint)
    questions.push(q)
  }

  // 按「基础 → 变式 → 冲A」递进排序，同难度内保持稳定
  return questions
    .map((q, i) => ({ q, i }))
    .sort((a, b) => (a.q.difficulty - b.q.difficulty) || (a.i - b.i))
    .map((x) => x.q)
}
