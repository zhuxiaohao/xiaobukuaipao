// 通用展示与草稿转换工具
export const TERM_EMOJI = { g1_s1: '🌱', g1_s2: '🌿' }
const GRADE_CN = ['', '一', '二', '三', '四', '五', '六']

export function termEmoji(id) {
  if (TERM_EMOJI[id]) return TERM_EMOJI[id]
  const m = /^g(\d+)_s(\d+)$/.exec(String(id || ''))
  if (!m) return '📘'
  const g = Number(m[1])
  return g <= 1 ? '🌱' : g <= 2 ? '🌿' : g <= 4 ? '🌳' : '🌲'
}

export function termShortLabel(id, fallback = '') {
  const m = /^g(\d+)_s(\d+)$/.exec(String(id || ''))
  if (!m) return fallback || String(id || '')
  const g = Number(m[1])
  const s = Number(m[2])
  return `${GRADE_CN[g] || g}${s === 1 ? '上' : '下'}`
}

export const AUDIT_ACTION = {
  login: { label: '登录', cls: 'bg-stone-100 text-stone-600', emoji: '🔑' },
  logout: { label: '退出', cls: 'bg-stone-100 text-stone-600', emoji: '🚪' },
  create: { label: '新增学段', cls: 'bg-emerald-50 text-emerald-700', emoji: '➕' },
  update: { label: '保存题库', cls: 'bg-emerald-50 text-emerald-700', emoji: '💾' },
  import: { label: '导入数据', cls: 'bg-sky-50 text-sky-700', emoji: '📥' },
  reset: { label: '恢复初始', cls: 'bg-amber-50 text-amber-700', emoji: '↩️' },
  restore: { label: '回滚快照', cls: 'bg-amber-50 text-amber-700', emoji: '⏪' },
  'audio-generate': { label: '音频生成', cls: 'bg-violet-50 text-violet-700', emoji: '🔊' },
  'audio-cancel': { label: '停止音频', cls: 'bg-amber-50 text-amber-700', emoji: '⏹️' },
  'terms.migrate': { label: '增量迁移', cls: 'bg-sky-50 text-sky-700', emoji: '🧩' },
  'explore.create': { label: '新建科普', cls: 'bg-emerald-50 text-emerald-700', emoji: '➕' },
  'explore.update': { label: '更新科普', cls: 'bg-emerald-50 text-emerald-700', emoji: '💾' },
  'explore.import': { label: '导入科普', cls: 'bg-sky-50 text-sky-700', emoji: '📥' },
  'explore.delete': { label: '删除科普', cls: 'bg-rose-50 text-rose-700', emoji: '🗑️' },
  'papers.create': { label: '新建模拟卷', cls: 'bg-emerald-50 text-emerald-700', emoji: '➕' },
  'papers.update': { label: '更新模拟卷', cls: 'bg-emerald-50 text-emerald-700', emoji: '💾' },
  'papers.import': { label: '导入模拟卷', cls: 'bg-sky-50 text-sky-700', emoji: '📥' },
  'papers.delete': { label: '删除模拟卷', cls: 'bg-rose-50 text-rose-700', emoji: '🗑️' },
  'pipeline-run': { label: '生成草稿', cls: 'bg-sky-50 text-sky-700', emoji: '🤖' },
  'pipeline-auto-publish': { label: '自动补发内容包', cls: 'bg-emerald-50 text-emerald-700', emoji: '🚀' },
  'pipeline-publish': { label: '发布内容包', cls: 'bg-emerald-50 text-emerald-700', emoji: '🚀' },
  'pipeline-reject': { label: '驳回内容包', cls: 'bg-rose-50 text-rose-700', emoji: '✖️' },
  'pipeline-settings': { label: '流水线设置', cls: 'bg-stone-100 text-stone-700', emoji: '⚙️' },
}

export function fmtDateTime(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

export function fmtClock(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso)
  const p = (n) => String(n).padStart(2, '0')
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

export function cloneJson(value) {
  return JSON.parse(JSON.stringify(value))
}

/** 后台保存的学段数据 → 编辑器草稿（古诗行转为纯文本，便于编辑） */
export function toEditorDraft(term) {
  const poems = (term.poems || []).map((p) => {
    let lines = []
    if (Array.isArray(p.lines) && p.lines.length) {
      lines = p.lines.map((line) => {
        if (Array.isArray(line)) {
          return line.map((pair) => (Array.isArray(pair) ? String(pair[0] ?? '') : String(pair ?? ''))).join('')
        }
        return String(line ?? '')
      })
    } else if (p.fullText) {
      lines = String(p.fullText).split(/\r?\n/)
    }
    return { title: p.title || '', author: p.author || '', lines: lines.length ? lines : [''] }
  })

  return cloneJson({
    chineseUnits: (term.chineseUnits || []).map((u) => ({
      id: u.id,
      title: u.title || '',
      lessons: (u.lessons || []).map((l) => ({
        title: l.title || '',
        chars: [...(l.chars || [])],
        ...(Array.isArray(l.recognizeChars) && l.recognizeChars.length ? { recognizeChars: [...l.recognizeChars] } : {}),
        ...(Array.isArray(l.words) && l.words.length ? { words: [...l.words] } : {}),
      })),
      ...(Array.isArray(u.garden) && u.garden.length ? { garden: JSON.parse(JSON.stringify(u.garden)) } : {}),
    })),
    poems,
    englishUnits: (term.englishUnits || []).map((u) => ({
      id: u.id,
      title: u.title || '',
      words: (u.words || []).map((w) => ({ word: w.word || '', cn: w.cn || '', emoji: w.emoji || '🌟' })),
      ...(Array.isArray(u.keySentences) && u.keySentences.length ? { keySentences: JSON.parse(JSON.stringify(u.keySentences)) } : {}),
    })),
    phonics: (term.phonics || []).map((p) => ({
      word: p.word || '',
      cn: p.cn || '',
      emoji: p.emoji || '🌟',
    })),
  })
}

export function isCjkChar(ch) {
  return /^[\u4e00-\u9fa5]$/.test(ch)
}

export function cjkCharsOf(text) {
  return Array.from(String(text || '')).filter(isCjkChar)
}

/** 生成不重复的单元 ID：u1 / u2 … */
export function nextUnitId(units) {
  const used = new Set((units || []).map((u) => u.id))
  let n = (units || []).length + 1
  let id = `u${n}`
  while (used.has(id)) {
    n++
    id = `u${n}`
  }
  return id
}
