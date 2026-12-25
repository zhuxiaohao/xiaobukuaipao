// =========================================================================
// 小学 1–6 年级三学段分层工具（前后端与测试共用，零 Vue 依赖）
// - 'low'  : 1–2 年级（启蒙具象段：20/100 加减、人民币、钟表、拼音识字、英语启蒙）
// - 'mid'  : 3–4 年级（进阶过渡段：乘除、小数分数初识、图形面积、阅读写作、PEP 起步）
// - 'high' : 5–6 年级（小升初冲刺段：方程、分百比、组合图形、奥数思维、真题套卷）
// =========================================================================

export function parseGradeNum(gradeTerm) {
  const m = /^g([1-6])/i.exec(String(gradeTerm || ''))
  return m ? Number(m[1]) : 1
}

export function getGradeStage(gradeTermOrNum) {
  const g = typeof gradeTermOrNum === 'number' ? gradeTermOrNum : parseGradeNum(gradeTermOrNum)
  if (g <= 2) return 'low'
  if (g <= 4) return 'mid'
  return 'high'
}

export const GRADE_STAGE_META = {
  low: { id: 'low', label: '低段启蒙（1–2年级）', short: '低段' },
  mid: { id: 'mid', label: '中段进阶（3–4年级）', short: '中段' },
  high: { id: 'high', label: '高段冲刺（5–6年级）', short: '高段' },
}
