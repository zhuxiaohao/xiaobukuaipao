// =========================================================================
// 参数化数学出题引擎统一入口：注册表 / 学期与模式查询 / 组卷桥接 API
// =========================================================================
import { resolveRng } from './prng.js'
import {
  buildPaperFromTemplates,
  DEFAULT_DIFFICULTY_MIX,
  MIDTERM_DIFFICULTY_MIX,
  FINAL_DIFFICULTY_MIX,
} from './blueprint.js'
import { termConfig as g1_s1 } from './terms/g1_s1.js'
import { termConfig as g1_s2 } from './terms/g1_s2.js'
import { termConfig as g2_s1 } from './terms/g2_s1.js'
import { termConfig as g2_s2 } from './terms/g2_s2.js'
import { termConfig as g3_s1 } from './terms/g3_s1.js'
import { termConfig as g3_s2 } from './terms/g3_s2.js'
import { termConfig as g4_s1 } from './terms/g4_s1.js'
import { termConfig as g4_s2 } from './terms/g4_s2.js'
import { termConfig as g5_s1 } from './terms/g5_s1.js'
import { termConfig as g5_s2 } from './terms/g5_s2.js'
import { termConfig as g6_s1 } from './terms/g6_s1.js'
import { termConfig as g6_s2 } from './terms/g6_s2.js'

const registry = new Map()

export function registerTermEngine(termId, config) {
  if (!termId || !config) return
  registry.set(termId, {
    templates: [],
    units: [],
    presets: { quick: 6, standard: 10, challenge: 15 },
    midtermCount: 16,
    finalCount: 24,
    ...config,
  })
}

export function hasTermEngine(termId) {
  return registry.has(termId) && (registry.get(termId).templates?.length || 0) > 0
}

export function getRegisteredTerms() {
  return [...registry.keys()]
}

export function getTermTemplates(termId) {
  return registry.get(termId)?.templates || []
}

export function getAllTemplates() {
  return [...registry.values()].flatMap((c) => c.templates)
}

export function getEngineUnits(termId) {
  const cfg = registry.get(termId)
  if (!cfg) return []
  return cfg.units.map((u) => ({
    id: `u${u.unit}`,
    unit: u.unit,
    icon: u.icon || '📐',
    title: u.title,
    desc: u.desc || '',
    color: u.color || 'indigo',
  }))
}

export function getEngineModes(termId, preset = 'standard') {
  const cfg = registry.get(termId)
  if (!cfg) return []
  const allUnits = cfg.units.map((u) => u.unit)
  const midUnits = allUnits.slice(0, Math.ceil(allUnits.length / 2))
  return [
    {
      id: `${termId}_midterm`,
      icon: '📘',
      title: '期中模拟卷',
      desc: `${cfg.label}前半学期综合（${cfg.midtermCount} 题）`,
      units: midUnits,
      count: cfg.midtermCount,
    },
    {
      id: `${termId}_final`,
      icon: '🏆',
      title: '期末模拟卷',
      desc: `${cfg.label}全学期综合（${cfg.finalCount} 题）`,
      units: allUnits,
      count: cfg.finalCount,
    },
  ]
}

/**
 * 生成参数化试卷
 * @param {string} termId 'g1_s2' .. 'g6_s2'
 * @param {string} modeId 'u1'..'u9' | `${termId}_midterm` | `${termId}_final`
 * @param {Object|Function} options { count, difficultyMix, seed, preset } 或直接传 rng 函数
 */
export function generateEnginePaper(termId, modeId, options = {}) {
  const opts = typeof options === 'function' ? { rng: options } : (options || {})
  const rng = opts.seed !== undefined ? resolveRng(opts.seed) : resolveRng(opts.rng)
  const cfg = registry.get(termId)
  if (!cfg) return { modeId, title: '数学练习', questions: [] }

  let serial = 0
  const nextSerial = () => ++serial

  const modes = getEngineModes(termId, opts.preset)
  const foundMode = modes.find((m) => m.id === modeId)
  if (foundMode) {
    const isMid = modeId.endsWith('_midterm')
    const count = opts.count || foundMode.count
    const questions = buildPaperFromTemplates({
      templates: cfg.templates,
      units: foundMode.units,
      count,
      difficultyMix: isMid ? MIDTERM_DIFFICULTY_MIX : FINAL_DIFFICULTY_MIX,
      rng,
      nextSerial,
    })
    return {
      modeId,
      title: `${cfg.label} · ${foundMode.title}`,
      questions,
    }
  }

  const unitMatch = /^u(\d+)$/.exec(modeId)
  const unitNum = unitMatch ? Number(unitMatch[1]) : (cfg.units[0]?.unit || 1)
  const unitDef = cfg.units.find((u) => u.unit === unitNum) || cfg.units[0]
  const presetCount = cfg.presets?.[opts.preset || 'standard'] ?? cfg.presets?.standard ?? 10
  const count = opts.count || presetCount
  const questions = buildPaperFromTemplates({
    templates: cfg.templates,
    units: [unitDef.unit],
    count,
    difficultyMix: DEFAULT_DIFFICULTY_MIX,
    rng,
    nextSerial,
  })
  return {
    modeId: `u${unitDef.unit}`,
    title: `${cfg.label} · 第${unitDef.unit}单元 · ${unitDef.title}`,
    questions,
  }
}

for (const cfg of [g1_s1, g1_s2, g2_s1, g2_s2, g3_s1, g3_s2, g4_s1, g4_s2, g5_s1, g5_s2, g6_s1, g6_s2]) {
  if (cfg) registerTermEngine(cfg.termId, cfg)
}

export { createSeededRng, ri, pick, shuffle, pickUnique } from './prng.js'
export {
  gcd, lcm, simplifyFrac, decAdd, decSub, decMul, decDiv, formatNum, makeNumericDistractors, toTts,
} from './mathHelpers.js'
export { assertValidQuestion, isValidQuestion } from './validators.js'
export { buildPaperFromTemplates, DEFAULT_DIFFICULTY_MIX, MIDTERM_DIFFICULTY_MIX, FINAL_DIFFICULTY_MIX } from './blueprint.js'
export { defineTemplate, buildQ, slotInterAndAnswer, choiceInterAndAnswer } from './templateFactory.js'
