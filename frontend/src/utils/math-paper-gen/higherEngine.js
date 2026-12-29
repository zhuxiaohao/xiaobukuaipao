// 高年级/下册参数化出题引擎与入口（全部 12 学期已由 math-engine 参数化引擎接管）
import { hasTermEngine, getEngineUnits, getEngineModes, generateEnginePaper } from '../math-engine/index.js'

export const USE_PARAMETRIC_ENGINE = true
export { hasTermEngine }

export const ALL_PAPER_TERMS = [
  { id: 'g1_s1', label: '一年级上', grade: 1, sem: 1 },
  { id: 'g1_s2', label: '一年级下', grade: 1, sem: 2 },
  { id: 'g2_s1', label: '二年级上', grade: 2, sem: 1 },
  { id: 'g2_s2', label: '二年级下', grade: 2, sem: 2 },
  { id: 'g3_s1', label: '三年级上', grade: 3, sem: 1 },
  { id: 'g3_s2', label: '三年级下', grade: 3, sem: 2 },
  { id: 'g4_s1', label: '四年级上', grade: 4, sem: 1 },
  { id: 'g4_s2', label: '四年级下', grade: 4, sem: 2 },
  { id: 'g5_s1', label: '五年级上', grade: 5, sem: 1 },
  { id: 'g5_s2', label: '五年级下', grade: 5, sem: 2 },
  { id: 'g6_s1', label: '六年级上', grade: 6, sem: 1 },
  { id: 'g6_s2', label: '六年级下', grade: 6, sem: 2 },
]

function getHigherTermUnits(termId) {
  return hasTermEngine(termId) ? getEngineUnits(termId) : []
}

function getHigherTermModes(termId) {
  return hasTermEngine(termId) ? getEngineModes(termId) : []
}

function generateHigherPaper(termId, modeId, options = Math.random) {
  if (hasTermEngine(termId)) return generateEnginePaper(termId, modeId, options)
  return { modeId, title: '数学练习', questions: [] }
}

export { getHigherTermUnits, getHigherTermModes, generateHigherPaper }
