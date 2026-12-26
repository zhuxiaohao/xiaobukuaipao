// =========================================================================
// 玩算理 15 大互动玩法元数据与按 12 学期精确智能排序算法
// - 保留原有 4 个玩法 ID（make10 / break10 / balance / mul）以兼容闯关地图跳转
// - 覆盖全 12 学期（g1_s1 ~ g6_s2）核心算理，含 4 大高段新可视化实验室
// =========================================================================

import { TERM_ORDER, TERM_SHORT_LABELS, TERM_LABELS, parseTermId } from '../../../../shared/term-meta.mjs'
import { parseGradeNum } from '../../../../shared/grade-stage.mjs'

export { parseGradeNum, TERM_ORDER, TERM_SHORT_LABELS, TERM_LABELS }

function makeTopic(cfg) {
  return {
    ...cfg,
    minGrade: parseTermId(cfg.minTerm).grade,
    maxGrade: parseTermId(cfg.maxTerm).grade,
  }
}

export const MATH_INTERACTIVE_TOPICS = [
  makeTopic({ id: 'bond', icon: '🍬', label: '彩珠分合机', minTerm: 'g1_s1', maxTerm: 'g1_s1', coreTerms: ['g1_s1'], isNew: true, knowledgeKey: 'math_bond', desc: '5–10 以内分与合' }),
  makeTopic({ id: 'make10', icon: '🍎', label: '凑十法', minTerm: 'g1_s1', maxTerm: 'g2_s1', coreTerms: ['g1_s1', 'g1_s2'], isNew: false, knowledgeKey: 'math_make10', desc: '20 以内进位加' }),
  makeTopic({ id: 'frog_line', icon: '🐸', label: '青蛙跳数轴', minTerm: 'g1_s1', maxTerm: 'g2_s2', coreTerms: ['g1_s1', 'g2_s1'], isNew: true, knowledgeKey: 'math_frog_line', desc: '0–20 / 0–100 数轴跳步' }),
  makeTopic({ id: 'balance', icon: '⚖️', label: '天平比大小', minTerm: 'g1_s1', maxTerm: 'g3_s1', coreTerms: ['g1_s1', 'g1_s2'], isNew: false, knowledgeKey: 'math_balance', desc: '直观比较大小与等量关系' }),
  makeTopic({ id: 'break10', icon: '🎈', label: '破十法', minTerm: 'g1_s2', maxTerm: 'g2_s1', coreTerms: ['g1_s2'], isNew: false, knowledgeKey: 'math_break10', desc: '20 以内退位减（一下核心）' }),
  makeTopic({ id: 'sticks', icon: '🥢', label: '小棒捆十', minTerm: 'g1_s2', maxTerm: 'g2_s2', coreTerms: ['g1_s2', 'g2_s1'], isNew: true, knowledgeKey: 'math_sticks', desc: '100 以内满十进一 / 退一当十' }),
  makeTopic({ id: 'mul', icon: '🧱', label: '乘法积木', minTerm: 'g2_s1', maxTerm: 'g3_s2', coreTerms: ['g2_s1', 'g3_s1'], isNew: false, knowledgeKey: 'math_mul', desc: '乘法的含义与矩形阵列' }),
  makeTopic({ id: 'cookie_div', icon: '🍪', label: '分饼干除法', minTerm: 'g2_s2', maxTerm: 'g3_s2', coreTerms: ['g2_s2', 'g3_s2'], isNew: true, knowledgeKey: 'math_cookie_div', desc: '平均分与有余数除法（二下起学）' }),
  makeTopic({ id: 'pizza_frac', icon: '🍕', label: '切披萨分数', minTerm: 'g3_s1', maxTerm: 'g6_s1', coreTerms: ['g3_s1', 'g3_s2', 'g5_s2'], isNew: true, knowledgeKey: 'math_pizza_frac', desc: '等值/比大小/通分加减/分小百互化' }),
  makeTopic({ id: 'geo_cut', icon: '✂️', label: '图形割补', minTerm: 'g4_s1', maxTerm: 'g6_s1', coreTerms: ['g4_s2', 'g5_s1', 'g6_s1'], isNew: true, knowledgeKey: 'math_geo_cut', desc: '多边形/组合图形/圆与圆环面积' }),
  makeTopic({ id: 'decimal_shift', icon: '🎯', label: '小数点搬家', minTerm: 'g4_s1', maxTerm: 'g5_s2', coreTerms: ['g4_s2', 'g5_s1'], isNew: true, knowledgeKey: 'math_decimal_shift', desc: '数位表 ×10/÷10 移位与小数乘法' }),
  makeTopic({ id: 'eq_balance', icon: '📦', label: '神秘礼盒方程', minTerm: 'g5_s1', maxTerm: 'g6_s2', coreTerms: ['g5_s1', 'g5_s2', 'g6_s1'], isNew: true, knowledgeKey: 'math_eq_balance', desc: '等式性质、括号/小数/双边/比例方程' }),
  makeTopic({ id: 'frac_area', icon: '🧩', label: '分数乘除网格', minTerm: 'g5_s2', maxTerm: 'g6_s2', coreTerms: ['g6_s1', 'g6_s2'], isNew: true, knowledgeKey: 'math_frac_area', desc: '双向涂色面积模型与包含除' }),
  makeTopic({ id: 'solid_vol', icon: '🧊', label: '立体展开与体积', minTerm: 'g5_s2', maxTerm: 'g6_s2', coreTerms: ['g5_s2', 'g6_s2'], isNew: true, knowledgeKey: 'math_solid_vol', desc: '长方体/圆柱展开图表面积与填块体积' }),
  makeTopic({ id: 'percent_ratio', icon: '📊', label: '百分数与比例尺', minTerm: 'g6_s1', maxTerm: 'g6_s2', coreTerms: ['g6_s1', 'g6_s2'], isNew: true, knowledgeKey: 'math_percent_ratio', desc: '100 格折扣与地图比例尺换算' }),
]

export const NEW_LAB_IDS = new Set(
  MATH_INTERACTIVE_TOPICS.filter((t) => t.isNew).map((t) => t.id),
)

/** 将学期字符串（g1_s1~g6_s2）或旧数字年级（1~6）归一化为标准 termId */
export function resolveTermId(termOrGrade = 'g1_s1') {
  if (typeof termOrGrade === 'string') {
    const norm = termOrGrade.trim().toLowerCase()
    if (TERM_ORDER.includes(norm)) return norm
    const m = /^g([1-6])$/i.exec(norm)
    if (m) return `g${m[1]}_s2`
  }
  const num = Number(termOrGrade)
  if (Number.isFinite(num) && num >= 1 && num <= 6) return `g${Math.round(num)}_s2`
  return 'g1_s1'
}

/** 返回学期在 TERM_ORDER 中的索引（0..11，兜底 0） */
export function termIndex(termOrGrade = 'g1_s1') {
  const idx = TERM_ORDER.indexOf(resolveTermId(termOrGrade))
  return idx >= 0 ? idx : 0
}

/** 格式化简洁学段范围角标，如「一上」「一下–二上」「五下–六下」 */
export function formatTermRange(minTerm, maxTerm) {
  const a = TERM_SHORT_LABELS[minTerm] || minTerm || ''
  const b = TERM_SHORT_LABELS[maxTerm] || maxTerm || ''
  return a === b ? a : `${a}–${b}`
}

export function termDistance(topic, termOrGrade) {
  const idx = termIndex(termOrGrade)
  const minIdx = termIndex(topic.minTerm)
  const maxIdx = termIndex(topic.maxTerm)
  if (idx >= minIdx && idx <= maxIdx) return 0
  return idx < minIdx ? minIdx - idx : idx - maxIdx
}

/** 按当前学期（g1_s1~g6_s2）精确排序：命中置顶 -> 核心单元优先 -> 起学点贴合度 -> 教学顺序 */
export function sortTopicsForTerm(termOrGrade = 'g1_s1') {
  const termId = resolveTermId(termOrGrade)
  const idx = termIndex(termId)
  return MATH_INTERACTIVE_TOPICS.map((t, _idx) => {
    const _dist = termDistance(t, termId)
    const _coreRank = Array.isArray(t.coreTerms) && t.coreTerms.includes(termId) ? 0 : 1
    const _specDiff = Math.abs(termIndex(t.minTerm) - idx)
    return { ...t, recommended: _dist === 0, _dist, _coreRank, _specDiff, _idx }
  })
    .sort((a, b) => {
      if (a._dist !== b._dist) return a._dist - b._dist
      if (a._dist === 0 && a._coreRank !== b._coreRank) return a._coreRank - b._coreRank
      if (a._dist === 0 && a._specDiff !== b._specDiff) return a._specDiff - b._specDiff
      return a._idx - b._idx
    })
    .map(({ _dist, _coreRank, _specDiff, _idx, ...rest }) => rest)
}

/** 按当前学期过滤实验室：showAll=false 返回本学期推荐项（不足 3 个自动补足最近项至 3 个） */
export function filterTopicsForTerm(termOrGrade = 'g1_s1', showAll = false) {
  const sorted = sortTopicsForTerm(termOrGrade)
  if (showAll) return sorted
  const recommended = sorted.filter((t) => t.recommended)
  return recommended.length >= 3 ? recommended : sorted.slice(0, 3)
}

/** 向后兼容导出 */
export function gradeDistance(topic, gradeNum) {
  return termDistance(topic, gradeNum)
}

export function sortTopicsForGrade(currentGrade = 1) {
  return sortTopicsForTerm(currentGrade)
}

export function filterTopicsForGrade(currentGrade = 1, showAll = false) {
  return filterTopicsForTerm(currentGrade, showAll)
}
