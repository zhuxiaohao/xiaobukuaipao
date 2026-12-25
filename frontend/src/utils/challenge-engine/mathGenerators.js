// 数学关卡出题调度
import { shuffle } from './helpers.js'
import { MATH_GENS_PART1 } from './mathGenPart1.js'
import { MATH_GENS_PART2 } from './mathGenPart2.js'

export const MATH_GENS = { ...MATH_GENS_PART1, ...MATH_GENS_PART2 }

function buildMathQuestions(level) {
  const kind = level.kind
  let genIds
  if (kind === 'math_review1') genIds = ['math_game', 'add5', 'add10', 'shape3d', 'count20', 'carry20']
  else if (kind === 'math_review2') genIds = ['shape2d', 'borrow20', 'count100', 'oral100', 'written100', 'relation', 'rmb']
  else if (kind === 'math_review3') genIds = ['classify', 'mul16', 'div16', 'length', 'muldiv79']
  else genIds = [kind]

  const qs = []
  if (genIds.length === 1) {
    const gen = MATH_GENS[genIds[0]]
    if (!gen) return []
    for (let i = 0; i < 5; i++) qs.push(gen(i))
  } else {
    const order = shuffle(genIds)
    for (let i = 0; i < 5; i++) {
      const gen = MATH_GENS[order[i % order.length]]
      if (gen) qs.push(gen(i))
    }
  }
  return qs.map((q) => ({ ...q, subject: 'math', type: q.type || '数学口算' }))
}

// ---------------- 英语：单元 / Revision ----------------

export { buildMathQuestions }
