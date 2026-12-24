// =========================================================================
// 题目运行时不变量断言（防 NaN / 重复选项 / 非法几何 / 空答案）
// =========================================================================

const KINDS = new Set(['slots', 'choice', 'match_pairs', 'draw_count', 'paint_ordinal', 'counter_build'])

function scanBadTokens(value, path, errors) {
  if (value === undefined) {
    errors.push(`${path} 含 undefined`)
    return
  }
  if (typeof value === 'number' && !Number.isFinite(value)) {
    errors.push(`${path} 含 NaN/Infinity`)
    return
  }
  if (typeof value === 'string') {
    if (/\b(NaN|Infinity|undefined)\b/.test(value) || /\.\d{5,}/.test(value)) {
      errors.push(`${path} 含非法数值文本: ${value}`)
    }
    return
  }
  if (Array.isArray(value)) {
    value.forEach((v, i) => scanBadTokens(v, `${path}[${i}]`, errors))
    return
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) scanBadTokens(v, `${path}.${k}`, errors)
  }
}

/** 题目不变量断言：失败时抛出带有题目上下文的错误 */
export function assertValidQuestion(q) {
  const errors = []
  const tag = q?.templateId || q?.id || 'unknown'

  if (!q || typeof q !== 'object') throw new Error(`[${tag}] 题目不是对象`)
  for (const key of ['id', 'title', 'ttsText', 'explanation', 'fingerprint']) {
    if (typeof q[key] !== 'string' || !q[key].trim()) errors.push(`缺少 ${key}`)
  }
  if (!q.termId || !Number.isInteger(q.unit) || q.unit < 1) errors.push('termId/unit 非法')
  if (![1, 2, 3].includes(q.difficulty)) errors.push(`difficulty 非法: ${q.difficulty}`)

  const inter = q.interaction
  if (!inter || !KINDS.has(inter.kind)) {
    errors.push('interaction.kind 非法')
  } else {
    if (inter.kind === 'slots') {
      if (!Array.isArray(inter.slots) || !inter.slots.length) errors.push('slots 为空')
      else if (inter.slots.every((s) => s.fixedValue !== undefined)) errors.push('slots 全部为固定值')
      if (inter.slots?.length > 1 && inter.slotLabels && inter.slotLabels.length !== inter.slots.length) {
        errors.push('slotLabels 长度与 slots 不一致')
      }
    }
    if (inter.kind === 'choice') {
      const opts = inter.options
      if (!Array.isArray(opts) || opts.length < 2) errors.push('choice 选项少于 2 个')
      else {
        const values = opts.map((o) => String(o.value))
        const labels = opts.map((o) => String(o.label))
        if (new Set(values).size !== values.length) errors.push('choice value 重复')
        if (new Set(labels).size !== labels.length) errors.push('choice label 重复')
      }
    }
  }

  const validSets = q.answer?.validSets
  if (!Array.isArray(validSets) || !validSets.length || validSets.some((s) => !Array.isArray(s) || !s.length)) {
    errors.push('answer.validSets 为空或结构非法')
  } else {
    for (const set of validSets) {
      for (const token of set) {
        if (token === '' || token === null || token === undefined) errors.push('答案槽位为空')
      }
    }
    if (inter?.kind === 'choice') {
      const opts = inter.options || []
      const values = opts.map((o) => String(o.value))
      const first = String(validSets[0][0])
      if (values.filter((v) => v === first).length !== 1) errors.push('标准答案在选项中不唯一或不存在')
    }
    if (inter?.kind === 'slots' && q.answer?.matchMode === 'fraction_equiv') {
      for (const set of validSets) {
        const [n, d] = set.length === 2 ? set.map(Number) : String(set[0]).split('/').map(Number)
        if (!Number.isFinite(n) || !Number.isFinite(d) || d <= 0) errors.push('分数答案非法')
      }
    }
  }

  scanBadTokens(q, 'question', errors)

  if (errors.length) {
    throw new Error(`[${tag}] 题目不变量违例: ${errors.join('; ')}`)
  }
  return true
}

export function isValidQuestion(q) {
  try {
    return assertValidQuestion(q)
  } catch {
    return false
  }
}
