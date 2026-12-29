// =========================================================================
// 内容包质量门禁与设置规范化
// =========================================================================
const DEFAULT_SETTINGS = { rolloutPercent: 100, feedUrl: '', autoPublish: true, autoRunHour: 2 }

const EMPTY_STATE = () => ({
  format: 'xiaobu-packs',
  revision: 1,
  updatedAt: new Date().toISOString(),
  settings: { ...DEFAULT_SETTINGS },
  lastRun: null,
  packs: [],
})

/** 校验内容包是否满足自动发布质量门禁 */
function validatePack(pack) {
  const errors = []
  if (!pack || typeof pack !== 'object') return { ok: false, errors: ['内容包为空'] }
  if (!pack.id || !pack.termId || !['daily', 'weekly'].includes(pack.kind)) {
    errors.push('基础标识字段不完整')
  }
  const serialized = JSON.stringify({ title: pack.title || '', content: pack.content || {} })
  if (/<\s*(?:script|iframe|object|embed|svg)\b|\b(?:javascript|vbscript)\s*:|\bon[a-z]{2,20}\s*=/i.test(serialized)) {
    errors.push('内容包含不安全脚本片段')
  }
  if (pack.kind === 'daily') {
    const questions = pack.content?.questions
    if (!Array.isArray(questions) || questions.length === 0) {
      errors.push('每日一练题目为空')
    } else {
      questions.forEach((q, idx) => {
        const prompt = String(q?.prompt || '').trim()
        if (!prompt) errors.push(`第 ${idx + 1} 题题干为空`)
        if (prompt.includes('的正确写法是')) errors.push(`第 ${idx + 1} 题疑似泄题`)
        const opts = Array.isArray(q?.options) ? q.options.map((o) => String(o)) : []
        if (opts.length < 2) errors.push(`第 ${idx + 1} 题选项不足`)
        if (new Set(opts).size !== opts.length) errors.push(`第 ${idx + 1} 题存在重复选项`)
        if (opts.some((o) => o.includes('·'))) errors.push(`第 ${idx + 1} 题存在异常占位选项`)
        if (!opts.includes(String(q?.answer))) errors.push(`第 ${idx + 1} 题答案不在选项内`)
      })
    }
  } else if (pack.kind === 'weekly') {
    const theme = pack.content?.theme
    if (!String(theme?.title || '').trim() || !String(theme?.intro || '').trim()) {
      errors.push('每周专题标题或简介为空')
    }
    if (!Array.isArray(theme?.words) || theme.words.length === 0) {
      errors.push('每周专题词表为空')
    }
    for (const [idx, q] of (Array.isArray(pack.content?.quiz) ? pack.content.quiz : []).entries()) {
      const opts = Array.isArray(q?.options) ? q.options.map((o) => String(o)) : []
      if (!String(q?.prompt || '').trim()) errors.push(`随堂小测 ${idx + 1} 题干为空`)
      if (opts.length < 2 || new Set(opts).size !== opts.length) errors.push(`随堂小测 ${idx + 1} 选项不合法`)
      if (opts.some((o) => String(o).includes('·'))) errors.push(`随堂小测 ${idx + 1} 存在异常占位选项`)
      if (!opts.includes(String(q?.answer))) errors.push(`随堂小测 ${idx + 1} 答案不在选项内`)
    }
  }
  return { ok: errors.length === 0, errors }
}

function normalizeSettings(raw = {}) {
  const rollout = Number(raw.rolloutPercent)
  const hour = Number(raw.autoRunHour)
  return {
    rolloutPercent: Number.isFinite(rollout) ? Math.max(0, Math.min(100, Math.round(rollout))) : 100,
    feedUrl: typeof raw.feedUrl === 'string' ? raw.feedUrl : '',
    autoPublish: raw.autoPublish === undefined ? true : Boolean(raw.autoPublish),
    autoRunHour: Number.isFinite(hour) ? Math.max(0, Math.min(23, Math.floor(hour))) : 2,
  }
}


export { DEFAULT_SETTINGS, EMPTY_STATE, validatePack, normalizeSettings }
