// 高年级/下册参数化出题引擎与入口
import { hasTermEngine, getEngineUnits, getEngineModes, generateEnginePaper } from '../math-engine/index.js'
import { pk, runVariant } from './sharedHelpers.js'
import { TERM_CONFIGS_LOW } from './termConfigsLow.js'
import { MID_GRADE_CONFIGS } from './midGrade.js'
import { HIGH_GRADE_CONFIGS } from './highGrade.js'

export const USE_PARAMETRIC_ENGINE = true
export { hasTermEngine }
function useEngine(termId) { return USE_PARAMETRIC_ENGINE && hasTermEngine(termId) }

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

export const HIGHER_TERM_CONFIGS = { ...TERM_CONFIGS_LOW, ...MID_GRADE_CONFIGS, ...HIGH_GRADE_CONFIGS }

function getHigherTermUnits(termId) {
  if (useEngine(termId)) return getEngineUnits(termId)
  return HIGHER_TERM_CONFIGS[termId]?.units || []
}

function getHigherTermModes(termId) {
  if (useEngine(termId)) return getEngineModes(termId)
  const cfg = HIGHER_TERM_CONFIGS[termId]
  if (!cfg) return []
  const midUnits = cfg.units.slice(0, Math.ceil(cfg.units.length / 2)).map((u) => u.unit)
  const allUnits = cfg.units.map((u) => u.unit)
  return [
    { id: `${termId}_midterm`, icon: '📘', title: '期中模拟卷', desc: `${cfg.label}前半学期综合（8 题）`, units: midUnits, count: 8 },
    { id: `${termId}_final`, icon: '🏆', title: '期末模拟卷', desc: `${cfg.label}全学期综合（10 题）`, units: allUnits, count: 10 },
  ]
}

function generateHigherPaper(termId, modeId, options = Math.random) {
  if (useEngine(termId)) {
    return generateEnginePaper(termId, modeId, options)
  }
  const rng = typeof options === 'function' ? options : Math.random
  const cfg = HIGHER_TERM_CONFIGS[termId]
  if (!cfg) return { modeId, title: '数学练习', questions: [] }

  const modes = getHigherTermModes(termId)
  const foundMode = modes.find((m) => m.id === modeId)
  if (foundMode) {
    const questions = []
    for (const u of foundMode.units) {
      questions.push(runVariant(cfg.gens[u], rng))
    }
    while (questions.length < foundMode.count) {
      const u = pk(foundMode.units, rng)
      questions.push(runVariant(cfg.gens[u], rng))
    }
    return {
      modeId,
      title: `${cfg.label} · ${foundMode.title}`,
      questions: questions.slice(0, foundMode.count),
    }
  }

  const unitDef = cfg.units.find((u) => u.id === modeId) || cfg.units[0]
  const entry = cfg.gens[unitDef.unit]
  const questions = []
  // 优先轮询不同变体保证一套 6 题丰富不单调
  if (Array.isArray(entry)) {
    for (let i = 0; i < 6; i++) {
      questions.push(entry[i % entry.length](rng))
    }
  } else {
    for (let i = 0; i < 6; i++) questions.push(entry(rng))
  }
  return {
    modeId: unitDef.id,
    title: `${cfg.label} · ${unitDef.title}`,
    questions,
  }
}

export { getHigherTermUnits, getHigherTermModes, generateHigherPaper }
