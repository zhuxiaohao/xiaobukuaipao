// =========================================================================
// 参数化数学出题引擎核心运行时（零静态学期导入，支持浏览器按学期动态懒加载）
// =========================================================================
import { resolveRng } from './prng.js'
import {
  buildPaperFromTemplates,
  DEFAULT_DIFFICULTY_MIX,
  MIDTERM_DIFFICULTY_MIX,
  FINAL_DIFFICULTY_MIX,
} from './blueprint.js'

const TERM_LOADERS = {
  g1_s1: () => import('./terms/g1_s1.js'),
  g1_s2: () => import('./terms/g1_s2.js'),
  g2_s1: () => import('./terms/g2_s1.js'),
  g2_s2: () => import('./terms/g2_s2.js'),
  g3_s1: () => import('./terms/g3_s1.js'),
  g3_s2: () => import('./terms/g3_s2.js'),
  g4_s1: () => import('./terms/g4_s1.js'),
  g4_s2: () => import('./terms/g4_s2.js'),
  g5_s1: () => import('./terms/g5_s1.js'),
  g5_s2: () => import('./terms/g5_s2.js'),
  g6_s1: () => import('./terms/g6_s1.js'),
  g6_s2: () => import('./terms/g6_s2.js'),
}

const registry = new Map()
const loadingPromises = new Map()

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

export async function ensureTermEngine(termId) {
  if (hasTermEngine(termId)) return true
  const loader = TERM_LOADERS[termId]
  if (!loader) return false
  if (!loadingPromises.has(termId)) {
    loadingPromises.set(
      termId,
      loader()
        .then((mod) => {
          const cfg = mod?.termConfig
          if (cfg) registerTermEngine(cfg.termId || termId, cfg)
          return hasTermEngine(termId)
        })
        .finally(() => {
          loadingPromises.delete(termId)
        }),
    )
  }
  return loadingPromises.get(termId)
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

  const units = Array.isArray(cfg.units) ? cfg.units : []
  const unitMatch = /^u(\d+)$/.exec(modeId)
  const unitNum = unitMatch ? Number(unitMatch[1]) : (units[0]?.unit || 1)
  const unitDef = units.find((u) => u.unit === unitNum) || units[0]
  if (!unitDef) return { modeId, title: cfg.label || '数学练习', questions: [] }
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
