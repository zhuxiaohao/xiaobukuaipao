// =========================================================================
// TemplateSpec 统一工厂：降低模板样板代码，保证输出满足数据契约
// =========================================================================
import { shuffle, ri, pickUnique } from './prng.js'
import { toTts } from './mathHelpers.js'

let fallbackSerial = 0

/**
 * 注册单个参数化模板
 * @param {Object} spec { id, termId, unit, section, difficulty, methodTip, tags, build(ctx) }
 */
export function defineTemplate(spec) {
  if (!spec?.id || !spec?.termId || !spec?.unit || typeof spec.build !== 'function') {
    throw new Error(`非法 TemplateSpec: ${spec?.id}`)
  }
  return {
    id: spec.id,
    termId: spec.termId,
    unit: spec.unit,
    section: spec.section || '',
    difficulty: spec.difficulty || 1,
    methodTip: spec.methodTip || '',
    tags: spec.tags || [],
    generate: (rng, serialFn) => {
      const nextSerial = typeof serialFn === 'function' ? serialFn : () => ++fallbackSerial
      const ctx = {
        rng,
        termId: spec.termId,
        unit: spec.unit,
        templateId: spec.id,
        difficulty: spec.difficulty || 1,
        section: spec.section || '',
        methodTip: spec.methodTip || '',
        tags: spec.tags || [],
        nextSerial,
        ri: (min, max) => ri(min, max, rng),
        pick: (arr) => arr[ri(0, arr.length - 1, rng)],
        shuffle: (arr) => shuffle(arr, rng),
        pickUnique: (arr, n) => pickUnique(arr, n, rng),
      }
      return buildQ(ctx, spec.build(ctx))
    },
  }
}

/** 构造完整的 QuestionObj（纯增量扩展，100% 兼容旧字段） */
export function buildQ(ctx, cfg) {
  const shortType = ctx.templateId.replace(new RegExp(`^${ctx.termId}_u${ctx.unit}_`), '')
  const rawFp = String(cfg.fingerprint ?? cfg.key ?? '')
  const fingerprint = rawFp.startsWith(ctx.templateId + ':') ? rawFp : `${ctx.templateId}:${rawFp}`
  return {
    id: cfg.id || `${ctx.templateId}_${ctx.nextSerial()}`,
    termId: ctx.termId,
    unit: ctx.unit,
    type: cfg.type || shortType,
    score: cfg.score ?? 10,
    title: cfg.title,
    ttsText: cfg.ttsText || toTts(cfg.title),
    visual: cfg.visual || null,
    interaction: {
      kind: 'slots',
      keyboardType: 'digits',
      ...(cfg.interaction || {}),
    },
    answer: {
      matchMode: 'exact',
      ...(cfg.answer || {}),
    },
    explanation: cfg.explanation,
    templateId: ctx.templateId,
    section: cfg.section || ctx.section,
    difficulty: cfg.difficulty || ctx.difficulty,
    methodTip: cfg.methodTip || ctx.methodTip,
    steps: cfg.steps || [],
    tags: cfg.tags || ctx.tags || [],
    fingerprint,
  }
}

/**
 * 构造槽位交互配置
 * @param {string[]} answers 各槽位标准答案
 * @param {Object} opts { labels, slotTypes, fixedValues, unitSuffix, keyboardType, slotLayout, matchMode, tolerance, requireReduced }
 */
export function slotInterAndAnswer(answers, opts = {}) {
  const labels = opts.labels || []
  const slotTypes = opts.slotTypes || []
  const fixedValues = opts.fixedValues || []
  const slots = answers.map((_, i) => {
    const s = {
      id: `s${i + 1}`,
      slotType: slotTypes[i] || (opts.keyboardType === 'compare' ? 'operator' : 'number'),
      placeholder: opts.placeholders?.[i] || '?',
    }
    if (fixedValues[i] !== undefined) s.fixedValue = String(fixedValues[i])
    return s
  })
  const interaction = {
    kind: 'slots',
    keyboardType: opts.keyboardType || 'digits',
    slots,
  }
  if (labels.length) interaction.slotLabels = labels
  if (opts.unitSuffix) interaction.unitSuffix = opts.unitSuffix
  if (opts.slotLayout) interaction.slotLayout = opts.slotLayout

  const answer = { validSets: [answers.map(String)] }
  if (opts.matchMode) answer.matchMode = opts.matchMode
  if (opts.tolerance !== undefined) answer.tolerance = opts.tolerance
  if (opts.requireReduced) answer.requireReduced = true
  return { interaction, answer }
}

/** 构造选择题（自动去重、自动洗牌、标准答案出现在选项中且仅一次） */
export function choiceInterAndAnswer(correct, distractors, rng = Math.random, opts = {}) {
  const normalize = (it) => (typeof it === 'object' && it !== null ? { value: String(it.value), label: String(it.label) } : { value: String(it), label: String(it) })
  const target = normalize(correct)
  const seenValues = new Set([target.value])
  const seenLabels = new Set([target.label])
  const options = [target]
  for (const item of distractors) {
    const d = normalize(item)
    if (seenValues.has(d.value) || seenLabels.has(d.label)) continue
    seenValues.add(d.value)
    seenLabels.add(d.label)
    options.push(d)
  }
  if (options.length < 2) {
    // 兜底补齐，保证 4 选项不塌缩
    let k = 1
    while (options.length < Math.min(4, opts.minOptions || 4)) {
      const v = `${target.value}_alt${k}`
      const l = `${target.label}（${k}）`
      if (!seenValues.has(v) && !seenLabels.has(l)) {
        options.push({ value: v, label: l })
        seenValues.add(v)
        seenLabels.add(l)
      }
      k++
      if (k > 20) break
    }
  }
  const shuffled = shuffle(options, rng)
  return {
    interaction: { kind: 'choice', options: shuffled },
    answer: { validSets: [[target.value]] },
  }
}
