// =========================================================================
// 闯关乐园 → 参数化数学引擎适配层
// - 保留闯关原有 4 选 1 交互、星级进度、连击/护盾订正与错题本契约
// - 题目内容全部来自 math-engine 的 319 个原创参数化模板
// - USE_ENGINE_FOR_CHALLENGE = false 可一键回退旧 MATH_GENS
// =========================================================================
import {
  createSeededRng,
  getTermTemplates,
  hasTermEngine,
  shuffle,
  simplifyFrac,
} from './math-engine/index.js'

export const USE_ENGINE_FOR_CHALLENGE = true

/** 旧 3 册章节 kind → 引擎模板 ID 映射（知识点严格对齐教材目录） */
export const ENGINE_KIND_MAP = {
  g1_s1: {
    math_game: ['g1_s1_u1_count_emoji', 'g1_s1_u1_compare_more', 'g1_s1_u1_position_order'],
    add5_compare: ['g1_s1_u2_within5_compare', 'g1_s1_u2_within5_order'],
    add5_split: ['g1_s1_u2_within5_split'],
    add5_plus: ['g1_s1_u2_within5_addsub'],
    add5_minus: ['g1_s1_u2_within5_addsub'],
    add10_compare: ['g1_s1_u3_within10_compose'],
    add10_split: ['g1_s1_u3_within10_compose'],
    add10: ['g1_s1_u3_within10_add', 'g1_s1_u3_within10_sub'],
    add10_chain: ['g1_s1_u3_within10_chain'],
    shape3d: ['g1_s1_u4_solid3d_feature', 'g1_s1_u4_solid3d_count'],
    shape3d_roll: ['g1_s1_u4_solid3d_roll', 'g1_s1_u4_solid3d_stack'],
    count20: ['g1_s1_u5_teens_compose'],
    count20_order: ['g1_s1_u5_teens_between'],
    count20_add: ['g1_s1_u5_teens_add_sub'],
    carry20: ['g1_s1_u6_carry9', 'g1_s1_u6_carry876', 'g1_s1_u6_carry5432', 'g1_s1_u6_carry_word'],
    carry9: ['g1_s1_u6_carry9'],
    carry876: ['g1_s1_u6_carry876'],
    carry5432: ['g1_s1_u6_carry5432'],
    math_review1: ['g1_s1_u7_review_missing', 'g1_s1_u7_review_compare_expr', 'g1_s1_u7_review_pattern', 'g1_s1_u7_review_two_step'],
  },
  g1_s2: {
    shape2d: ['g1_s2_u1_shape_count', 'g1_s2_u1_tangram_pair', 'g1_s2_u1_brick_gap'],
    borrow20: ['g1_s2_u2_sub20_break10', 'g1_s2_u2_extra_cond', 'g1_s2_u2_max_fill'],
    count100: ['g1_s2_u3_place_read', 'g1_s2_u3_hundred_grid', 'g1_s2_u3_bead_make_num'],
    oral100: ['g1_s2_u4_oral_add_sub', 'g1_s2_u4_package_sub'],
    written100: ['g1_s2_u4_vertical_calc', 'g1_s2_u4_vertical_puzzle'],
    relation: ['g1_s2_u5_qty_relation', 'g1_s2_u5_two_step_rel', 'g1_s2_u5_give_equal', 'g1_s2_u5_queue_overlap'],
    rmb: ['g1_s2_u6_rmb_convert', 'g1_s2_u6_rmb_change', 'g1_s2_u6_rmb_exact_pay', 'g1_s2_u6_rmb_exchange'],
    math_review2: ['g1_s2_u2_compare_diff', 'g1_s2_u3_relative_size', 'g1_s2_u4_vertical_puzzle', 'g1_s2_u5_two_step_rel'],
  },
  g2_s1: {
    classify: ['g2_s1_u1_classify_count', 'g2_s1_u1_classify_diff', 'g2_s1_u1_classify_table', 'g2_s1_u1_classify_standard'],
    mul16: ['g2_s1_u2_mul_meaning', 'g2_s1_u2_mul_table26', 'g2_s1_u2_mul_missing26', 'g2_s1_u2_mul_add_sub'],
    div16: ['g2_s1_u3_div_equal_groups', 'g2_s1_u3_div_group_count', 'g2_s1_u3_div_quote26', 'g2_s1_u3_div_missing'],
    length: ['g2_s1_u4_len_unit_choice', 'g2_s1_u4_len_convert', 'g2_s1_u4_len_compare', 'g2_s1_u4_len_sub_add'],
    muldiv79: ['g2_s1_u5_mul_table79', 'g2_s1_u5_div_table79', 'g2_s1_u5_mul_div_family', 'g2_s1_u5_mul_div_word'],
    math_review3: ['g2_s1_u6_review_mixed', 'g2_s1_u6_review_compare', 'g2_s1_u6_review_map', 'g2_s1_u6_review_two_step'],
  },
}

/** 抽取引擎标准答案文本（与 UI 展示一致） */
function correctTextOf(q) {
  const vals = (q.answer?.validSets?.[0] || []).map(String)
  if (!vals.length) return ''
  if (q.interaction?.slotLayout === 'fraction' && vals.length === 2) return `${vals[0]}/${vals[1]}`
  return vals.join('，')
}

function shuffleUnique(list, rng) {
  return shuffle([...new Set(list.map(String))], rng)
}

/** 数值型干扰项：保持整数/小数位数与非负约束 */
function numericDecoys(text, rng) {
  const s = String(text).trim()
  if (!/^-?\d+(\.\d+)?$/.test(s)) return []
  const val = Number(s)
  const dec = (s.split('.')[1] || '').length
  const base = dec > 0 ? 10 ** -dec : 1
  const mag = Math.max(1, Math.floor(Math.abs(val) / 10))
  const steps = dec > 0
    ? [1, -1, 2, -2, 3, -3, 5, -5, 10, -10]
    : [1, -1, 2, -2, 3, -3, 5, -5, 10, -10, mag, -mag, mag * 2, -mag * 2]
  const out = []
  for (const k of shuffle(steps, rng)) {
    const v = val + k * base
    if (val >= 0 && v < 0) continue
    const t = dec > 0 ? v.toFixed(dec) : String(Math.round(v))
    if (t !== s && !out.includes(t)) out.push(t)
    if (out.length >= 3) break
  }
  return out
}

/** 分数型干扰项：分子/分母扰动，排除等价分数 */
function fracDecoys(text, rng) {
  const m = /^(-?\d+)\/(\d+)$/.exec(String(text).trim())
  if (!m) return []
  const n = Number(m[1]), d = Number(m[2])
  const deltas = [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [1, 1], [-1, 1]]
  const out = []
  for (const [dn, dd] of shuffle(deltas, rng)) {
    const nn = n + dn, nd = d + dd
    if (nd < 2 || (n >= 0 && nn < 0)) continue
    const simp = simplifyFrac(nn, nd)
    const t = simp.d === 1 ? String(simp.n) : `${simp.n}/${simp.d}`
    if (t !== text && !out.includes(t)) out.push(t)
    if (out.length >= 3) break
  }
  return out
}

/** 多槽位组合答案干扰项：每次扰动一个槽位 */
function multiDecoys(text, rng) {
  const parts = String(text).split('，')
  if (!parts.length || !parts.every((p) => /^-?\d+(\.\d+)?$/.test(p))) return []
  const out = []
  for (let i = 0; i < parts.length; i++) {
    for (const delta of shuffle([1, -1, 2, -2, 10, -10], rng)) {
      const copy = [...parts]
      const v = Number(copy[i]) + delta
      if (Number(copy[i]) >= 0 && v < 0) continue
      copy[i] = String(v)
      const t = copy.join('，')
      if (t !== text && !out.includes(t)) out.push(t)
      if (out.length >= 3) return out
    }
  }
  return out
}

/** 含文字/单位的答案：替换其中一处数字生成干扰项 */
function textDecoys(text, rng) {
  const s = String(text)
  const nums = [...s.matchAll(/\d+/g)]
  if (!nums.length) return []
  const out = []
  for (const m of shuffle(nums, rng)) {
    const val = Number(m[0])
    for (const delta of shuffle([1, -1, 2, -2, 5, -5, 10, -10], rng)) {
      const nv = val + delta
      if (val >= 0 && nv < 0) continue
      const t = s.slice(0, m.index) + String(nv) + s.slice(m.index + m[0].length)
      if (t !== s && !out.includes(t)) out.push(t)
      if (out.length >= 3) return out
    }
  }
  return out
}

/** 比较符号与 emoji 答案干扰项 */
function symbolDecoys(text, rng) {
  if (/^(?:[<>]=?|=)$/.test(text)) {
    return shuffleUnique(['>', '<', '=', '≥', '≤'].filter((x) => x !== text), rng).slice(0, 3)
  }
  const emojis = [...String(text).matchAll(/[\p{Extended_Pictographic}]/gu)].map((m) => m[0])
  if (!emojis.length) return []
  const pool = ['🐶', '🐱', '🐸', '🦊', '🐼', '🐰', '🐻', '🐭', '🍎', '🍓', '🍌', '🚗', '🚲', '⚽', '🎲', '⭐']
  const out = []
  for (const em of shuffleUnique([...emojis, ...pool], rng)) {
    const t = String(text).replace(emojis[0], em)
    if (t !== text && !out.includes(t)) out.push(t)
    if (out.length >= 3) break
  }
  return out
}

function makeDecoys(correct, rng) {
  if (/^-?\d+\/\d+$/.test(correct)) return fracDecoys(correct, rng)
  if (/^-?\d+(\.\d+)?$/.test(correct)) return numericDecoys(correct, rng)
  if (correct.includes('，')) return multiDecoys(correct, rng)
  return shuffleUnique([...textDecoys(correct, rng), ...symbolDecoys(correct, rng)], rng).slice(0, 3)
}

/** 引擎 QuestionObj → 闯关题契约；无法生成合格选项时返回 null */
export function adaptEngineQuestion(q, rng = Math.random) {
  let correct = correctTextOf(q)
  if (!correct) return null
  let candidates = []
  let isChoice = q.interaction?.kind === 'choice'
  if (isChoice) {
    const rawOpts = q.interaction.options || []
    const matched = rawOpts.find((o) => String(o.value) === correct)
    if (matched && matched.label !== undefined) correct = String(matched.label)
    candidates = rawOpts.map((o) => String(o.label ?? o.value))
  }
  const decoys = makeDecoys(correct, rng)
  const others = shuffleUnique([...candidates, ...decoys].filter((x) => x !== correct), rng).slice(0, 3)
  const minOthers = isChoice && candidates.length >= 2 ? 1 : 2
  if (others.length < minOthers) return null
  const options = shuffleUnique([correct, ...others], rng)
  return {
    subject: 'math',
    type: '数学闯关',
    prompt: q.title,
    wrongPrompt: q.title,
    answer: correct,
    options,
    visual: q.visual || null,
    explanation: q.explanation || '',
    methodTip: q.methodTip || '',
    steps: Array.isArray(q.steps) ? q.steps : [],
    templateId: q.templateId,
    difficulty: q.difficulty,
    difficultyLabel: q.difficulty === 3 ? '🔥 冲A' : q.difficulty === 2 ? '⭐ 变式' : '🌱 基础',
  }
}

/**
 * 为一个闯关关卡生成 5 道参数化题目
 * @param {Object} level 关卡对象（含 templateIds 或 kind）
 * @param {string} termId 学期 ID
 * @returns {Array|null} 成功返回 5 题，引擎不适用或适配失败返回 null（由调用方回退旧题库）
 */
export function buildEngineChallengeQuestions(level, termId) {
  if (!USE_ENGINE_FOR_CHALLENGE || !hasTermEngine(termId)) return null
  const all = getTermTemplates(termId)
  const byId = new Map(all.map((t) => [t.id, t]))
  let pool = []
  if (Array.isArray(level.templateIds) && level.templateIds.length) {
    pool = level.templateIds.map((id) => byId.get(id)).filter(Boolean)
  } else {
    const mapped = ENGINE_KIND_MAP[termId]?.[level.kind] || []
    pool = mapped.map((id) => byId.get(id)).filter(Boolean)
  }
  if (!pool.length) return null

  const baseSeed = Math.floor(Math.random() * 0x7fffffff) + 1
  let serial = 0
  const qs = []
  const seen = new Set()
  for (let i = 0; i < 5; i++) {
    let made = null
    for (let attempt = 0; attempt < 12 && !made; attempt++) {
      const tpl = pool[(i + attempt) % pool.length]
      const seed = baseSeed + i * 7919 + attempt * 104729
      const q = tpl.generate(createSeededRng(seed), () => ++serial)
      if (seen.has(q.fingerprint)) continue
      made = adaptEngineQuestion(q, createSeededRng(seed ^ 0x5f3759df))
      if (made) seen.add(q.fingerprint)
    }
    if (!made) return null
    qs.push(made)
  }
  return qs
}
