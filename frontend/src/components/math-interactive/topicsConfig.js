// =========================================================================
// 玩算理 11 大互动玩法元数据与按年级智能排序算法
// - 保留原有 4 个玩法 ID（make10 / break10 / balance / mul）以兼容闯关地图跳转
// - 新增 7 个异步懒加载玩法，覆盖 1–6 年级全部核心算理
// =========================================================================

import { parseGradeNum } from '../../../../shared/grade-stage.mjs'

export { parseGradeNum }

export const MATH_INTERACTIVE_TOPICS = [
  { id: 'bond', icon: '🍬', label: '彩珠分合机', minGrade: 1, maxGrade: 1, isNew: true, desc: '5–10 以内分与合' },
  { id: 'make10', icon: '🍎', label: '凑十法', minGrade: 1, maxGrade: 2, isNew: false, desc: '20 以内进位加' },
  { id: 'break10', icon: '🎈', label: '破十法', minGrade: 1, maxGrade: 2, isNew: false, desc: '20 以内退位减' },
  { id: 'frog_line', icon: '🐸', label: '青蛙跳数轴', minGrade: 1, maxGrade: 2, isNew: true, desc: '数轴加减跳步' },
  { id: 'balance', icon: '⚖️', label: '天平比大小', minGrade: 1, maxGrade: 3, isNew: false, desc: '直观比较大小' },
  { id: 'sticks', icon: '🥢', label: '小棒捆十', minGrade: 1, maxGrade: 2, isNew: true, desc: '满十进一 / 退一当十' },
  { id: 'mul', icon: '🧱', label: '乘法积木', minGrade: 2, maxGrade: 3, isNew: false, desc: '乘法的含义' },
  { id: 'cookie_div', icon: '🍪', label: '分饼干除法', minGrade: 2, maxGrade: 3, isNew: true, desc: '平均分与余数' },
  { id: 'pizza_frac', icon: '🍕', label: '切披萨分数', minGrade: 3, maxGrade: 6, isNew: true, desc: '等值与比大小' },
  { id: 'geo_cut', icon: '✂️', label: '图形割补', minGrade: 4, maxGrade: 6, isNew: true, desc: '面积公式推导' },
  { id: 'eq_balance', icon: '📦', label: '神秘礼盒方程', minGrade: 5, maxGrade: 6, isNew: true, desc: '等式性质解方程' },
]

export const NEW_LAB_IDS = new Set(
  MATH_INTERACTIVE_TOPICS.filter((t) => t.isNew).map((t) => t.id),
)

export function gradeDistance(topic, gradeNum) {
  const g = Math.max(1, Math.min(6, Number(gradeNum) || 1))
  if (g >= topic.minGrade && g <= topic.maxGrade) return 0
  return g < topic.minGrade ? topic.minGrade - g : g - topic.maxGrade
}

/**
 * 按当前年级智能排序：命中适用年级的排在最前并标注 recommended=true，
 * 推荐项内部优先贴合本年级起学点（如六年级：eq_balance -> geo_cut -> pizza_frac），
 * 其余按与当前年级的距离升序排列，同距离保持教学顺序。
 */
export function sortTopicsForGrade(currentGrade = 1) {
  const g = Math.max(1, Math.min(6, Number(currentGrade) || 1))
  return MATH_INTERACTIVE_TOPICS.map((t, idx) => {
    const dist = gradeDistance(t, g)
    const specDiff = Math.abs(t.minGrade - g)
    return { ...t, recommended: dist === 0, _dist: dist, _specDiff: specDiff, _idx: idx }
  })
    .sort((a, b) => {
      if (a._dist !== b._dist) return a._dist - b._dist
      if (a._dist === 0 && a._specDiff !== b._specDiff) return a._specDiff - b._specDiff
      return a._idx - b._idx
    })
    .map(({ _dist, _specDiff, _idx, ...rest }) => rest)
}

/**
 * 按年级过滤算理实验室：
 * - showAll=false：默认只返回本年级推荐项（不足 3 个时自动补足最近项至 3 个）
 * - showAll=true：返回全部 11 个有序实验室
 */
export function filterTopicsForGrade(currentGrade = 1, showAll = false) {
  const sorted = sortTopicsForGrade(currentGrade)
  if (showAll) return sorted
  const recommended = sorted.filter((t) => t.recommended)
  return recommended.length >= 3 ? recommended : sorted.slice(0, 3)
}
