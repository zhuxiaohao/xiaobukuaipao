// =========================================================================
// 前后端共享：学段元信息、ID 解析、排序与默认能力推导（无框架依赖）
// =========================================================================

// 全部 12 个学段标准顺序（前后端 seed、音频导出、词库聚合统一依赖此列表）
export const TERM_ORDER = [
  'g1_s1', 'g1_s2',
  'g2_s1', 'g2_s2',
  'g3_s1', 'g3_s2',
  'g4_s1', 'g4_s2',
  'g5_s1', 'g5_s2',
  'g6_s1', 'g6_s2',
]
export const ALL_TERM_IDS = TERM_ORDER

// 全部 12 个学段标签（闯关乐园与数学互动密卷均已覆盖，新增 9 册目前仅数学教材同步）
export const TERM_LABELS = {
  g1_s1: '一年级·上册',
  g1_s2: '一年级·下册',
  g2_s1: '二年级·上册',
  g2_s2: '二年级·下册',
  g3_s1: '三年级·上册',
  g3_s2: '三年级·下册',
  g4_s1: '四年级·上册',
  g4_s2: '四年级·下册',
  g5_s1: '五年级·上册',
  g5_s2: '五年级·下册',
  g6_s1: '六年级·上册',
  g6_s2: '六年级·下册',
}

export const TERM_SHORT_LABELS = {
  g1_s1: '一上',
  g1_s2: '一下',
  g2_s1: '二上',
  g2_s2: '二下',
  g3_s1: '三上',
  g3_s2: '三下',
  g4_s1: '四上',
  g4_s2: '四下',
  g5_s1: '五上',
  g5_s2: '五下',
  g6_s1: '六上',
  g6_s2: '六下',
}

export const GRADE_CN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九']

/** 解析标准学段 ID（如 g2_s2 -> { grade: 2, semester: 2 }） */
export function parseTermId(id) {
  const m = /^g(\d+)_s(\d+)$/i.exec(String(id || ''))
  if (m) return { grade: Number(m[1]), semester: Number(m[2]) }
  return { grade: 99, semester: 99 }
}

/** 根据年级与学期推导默认学科能力配置 */
export function defaultCapabilitiesForTerm(id, grade, semester) {
  const g = Number(grade) || parseTermId(id).grade
  const s = Number(semester) || parseTermId(id).semester
  let math = ['add_sub_20', 'fill_blank_20', 'clock', 'rmb']
  if (g === 1 && s === 2) {
    math = ['add_sub_100', 'fill_blank_100', 'clock', 'rmb']
  } else if (g === 2 && s === 1) {
    math = ['mul_table', 'add_sub_100', 'clock', 'rmb']
  } else if (g === 2 && s >= 2) {
    math = ['mul_table', 'div_table', 'mixed_ops', 'add_sub_100']
  } else if (g === 3) {
    math = ['within_10000', 'mul_2x1', 'div_table', 'mixed_ops']
  } else if (g === 4) {
    math = ['mul_2x2', 'div_2d', 'decimal_add_sub', 'mixed_ops']
  } else if (g === 5) {
    math = ['decimal_mul_div', 'decimal_add_sub', 'simple_eq', 'mul_2x2']
  } else if (g >= 6 && g < 99) {
    math = ['percent_calc', 'decimal_mul_div', 'simple_eq', 'ratio_calc']
  }
  const chinese = ['hanzi', 'dictation', 'poem']
  if (g >= 2 && g < 99) chinese.push('words')
  const english = ['vocab', 'phonics']
  if (g >= 2 && g < 99) english.push('spelling')
  return { math, chinese, english }
}

/** 补全学段元信息（支持任意新增学段） */
export function termMeta(id, term = {}) {
  const parsed = parseTermId(id)
  const grade = Number(term?.grade) || parsed.grade
  const semester = Number(term?.semester) || parsed.semester
  const gradeName = GRADE_CN[grade] ? `${GRADE_CN[grade]}年级` : (grade < 99 ? `${grade}年级` : '')
  const semName = semester === 1 ? '上册' : semester === 2 ? '下册' : ''
  const autoLabel = gradeName && semName ? `${gradeName}·${semName}` : id
  const autoShort = GRADE_CN[grade] && semester <= 2 ? `${GRADE_CN[grade]}${semester === 1 ? '上' : '下'}` : id
  const defaults = defaultCapabilitiesForTerm(id, grade, semester)
  const cap = term?.capabilities && typeof term.capabilities === 'object' ? term.capabilities : {}
  return {
    id,
    grade: grade < 99 ? grade : 99,
    semester: semester < 99 ? semester : 99,
    label: term?.label || TERM_LABELS[id] || autoLabel,
    shortLabel: term?.shortLabel || TERM_SHORT_LABELS[id] || autoShort,
    capabilities: {
      math: Array.isArray(cap.math) && cap.math.length ? cap.math : defaults.math,
      chinese: Array.isArray(cap.chinese) && cap.chinese.length ? cap.chinese : defaults.chinese,
      english: Array.isArray(cap.english) && cap.english.length ? cap.english : defaults.english,
    },
  }
}

/** 按年级/学期顺序对学段 ID 列表排序 */
export function sortTermIds(termsOrIds) {
  const ids = Array.isArray(termsOrIds) ? [...termsOrIds] : Object.keys(termsOrIds || {})
  const termsMap = Array.isArray(termsOrIds) ? {} : (termsOrIds || {})
  return ids.sort((a, b) => {
    const ma = termMeta(a, termsMap[a])
    const mb = termMeta(b, termsMap[b])
    const wa = ma.grade * 10 + ma.semester
    const wb = mb.grade * 10 + mb.semester
    if (wa !== wb) return wa - wb
    const ia = TERM_ORDER.indexOf(a)
    const ib = TERM_ORDER.indexOf(b)
    if (ia !== -1 && ib !== -1) return ia - ib
    return String(a).localeCompare(String(b))
  })
}
