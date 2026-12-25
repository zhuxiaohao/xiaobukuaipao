// =========================================================================
// 内置多学期题库
// - 一年级上册 / 下册：整学期内容（统编版语文写字表按单元 + 人教新起点英语单元词汇）
//   数据由 scripts/build_term_data.mjs 生成到 frontend/src/data/terms/
// - 二年级上册：2024/2025 秋修订版写字表 250 字 + 人教新起点英语 2A 词汇（由 scripts/build_g2_data.mjs 生成）
// - 家长可通过家长后台的「极简题库录入」追加自定义词库，不影响这里的内置数据
// =========================================================================
import { G1_S1_DATA } from './terms/g1_s1.js'
import { G1_S2_DATA } from './terms/g1_s2.js'
import { G2_S1_DATA } from './terms/g2_s1.js'
import { BUILTIN_POEM_CATALOG } from './poems/builtin.js'

import { TERM_LABELS, GRADE_CN, parseTermId, defaultCapabilitiesForTerm } from '../../../shared/term-meta.mjs'

export { parseTermId, defaultCapabilitiesForTerm }

export const GRADE_LABELS = { ...TERM_LABELS }

export const GRADE_OPTIONS = [
  {
    id: 'g1_s1',
    title: '一年级 · 上册',
    desc: '统编语文 100 写字生字(8单元) · 人教英语 1A 词汇 · 6 首古诗 · 自然拼读',
  },
  {
    id: 'g1_s2',
    title: '一年级 · 下册',
    desc: '统编语文 200 写字生字(8单元) · 人教英语 1B 词汇 · 8 首古诗 · 自然拼读',
  },
  {
    id: 'g2_s1',
    title: '二年级 · 上册',
    desc: '统编语文 250 写字生字(8单元) · 人教英语 2A 词汇 · 6 首古诗 · 新教材表内乘除法',
  },
  { id: 'g2_s2', title: '二年级 · 下册', desc: '统编语文 244 写字生字(8单元) · 人教英语 2B 48 词 · 7 首古诗 · 数学互动卷' },
  { id: 'g3_s1', title: '三年级 · 上册', desc: '统编语文 241 写字生字(8单元) · 人教 PEP 3A 60 词 · 12 首古诗 · 数学互动卷' },
  { id: 'g3_s2', title: '三年级 · 下册', desc: '统编语文 246 写字生字(8单元) · 人教 PEP 3B 60 词 · 15 首古诗 · 数学互动卷' },
  { id: 'g4_s1', title: '四年级 · 上册', desc: '统编语文 256 写字生字(8单元) · 人教 PEP 4A 66 词 · 13 首古诗 · 数学互动卷' },
  { id: 'g4_s2', title: '四年级 · 下册', desc: '统编语文 253 写字生字(8单元) · 人教 PEP 4B 66 词 · 18 首古诗 · 数学互动卷' },
  { id: 'g5_s1', title: '五年级 · 上册', desc: '统编语文 219 写字生字(8单元) · 人教 PEP 5A 72 词 · 12 首古诗 · 数学互动卷' },
  { id: 'g5_s2', title: '五年级 · 下册', desc: '统编语文 192 写字生字(8单元) · 人教 PEP 5B 72 词 · 13 首古诗 · 数学互动卷' },
  { id: 'g6_s1', title: '六年级 · 上册', desc: '统编语文 184 写字生字(8单元) · 人教 PEP 6A 72 词 · 9 首古诗 · 数学互动卷' },
  { id: 'g6_s2', title: '六年级 · 下册', desc: '统编语文 128 写字生字(6单元) · 人教 PEP 6B 56 词 · 9 首古诗 · 数学互动卷' },
]

/** 无内置/远程题库的新学期使用空题库，避免错误回退到一年级上册素材 */
export const EMPTY_CURRICULUM = {
  chineseUnits: [],
  englishUnits: [],
  dictation: [],
  hanzi: [],
  poems: [],
  english: [],
  phonics: [],
  pinyin: [],
}

/** 把按单元组织的新版题库展开成旧的扁平字段，供现有模块与备份兼容 */
function buildTermFromUnits(term) {
  const hanzi = term.chineseUnits.flatMap((u) => u.lessons.flatMap((l) => l.chars))
  const recognizeHanzi = [...new Set(term.chineseUnits.flatMap((u) => u.lessons.flatMap((l) => l.recognizeChars || [])))]
  const english = term.englishUnits.flatMap((u) => u.words)
  return {
    chineseUnits: term.chineseUnits,
    englishUnits: term.englishUnits,
    dictation: [...hanzi],
    hanzi,
    recognizeHanzi,
    poems: term.poems,
    english,
    phonics: term.phonics,
  }
}

export const DEFAULT_CURRICULUM = {
  g1_s1: buildTermFromUnits(G1_S1_DATA),
  g1_s2: buildTermFromUnits(G1_S2_DATA),
  g2_s1: buildTermFromUnits(G2_S1_DATA),
}

const builtinTermCache = new Map()
const builtinTermLoaders = {
  g1_s1: () => import('./terms/g1_s1.js').then((m) => m.G1_S1_DATA),
  g1_s2: () => import('./terms/g1_s2.js').then((m) => m.G1_S2_DATA),
  g2_s1: () => import('./terms/g2_s1.js').then((m) => m.G2_S1_DATA),
  g2_s2: () => import('./terms/g2_s2.js').then((m) => m.G2_S2_DATA),
  g3_s1: () => import('./terms/g3_s1.js').then((m) => m.G3_S1_DATA),
  g3_s2: () => import('./terms/g3_s2.js').then((m) => m.G3_S2_DATA),
  g4_s1: () => import('./terms/g4_s1.js').then((m) => m.G4_S1_DATA),
  g4_s2: () => import('./terms/g4_s2.js').then((m) => m.G4_S2_DATA),
  g5_s1: () => import('./terms/g5_s1.js').then((m) => m.G5_S1_DATA),
  g5_s2: () => import('./terms/g5_s2.js').then((m) => m.G5_S2_DATA),
  g6_s1: () => import('./terms/g6_s1.js').then((m) => m.G6_S1_DATA),
  g6_s2: () => import('./terms/g6_s2.js').then((m) => m.G6_S2_DATA),
}

/** 按学段异步加载内置题库（带内存缓存，便于后续扩展至高年级按需分包） */
export async function loadBuiltinTerm(termId) {
  if (builtinTermCache.has(termId)) return builtinTermCache.get(termId)
  const loader = builtinTermLoaders[termId]
  if (!loader) return DEFAULT_CURRICULUM[termId] || null
  const raw = await loader()
  const built = buildTermFromUnits(raw)
  builtinTermCache.set(termId, built)
  return built
}

// 合并 poem-viz 课标必背诗词（仅并入当前已定义的学段；高年级等后台新增学段后再启用）
for (const [termId, extraPoems] of Object.entries(BUILTIN_POEM_CATALOG)) {
  const term = DEFAULT_CURRICULUM[termId]
  if (!term || !Array.isArray(term.poems) || !extraPoems.length) continue
  const known = new Set(term.poems.map((p) => String(p.title || '').replace(/[《》（）()]/g, '').trim()))
  for (const p of extraPoems) {
    const key = String(p.title || '').replace(/[《》（）()]/g, '').trim()
    if (known.has(key)) continue
    term.poems.push(p)
    known.add(key)
  }
}

// -------------------------------------------------------------------------
// 单元视图辅助：兼容旧版扁平题库与家长自定义追加内容
// -------------------------------------------------------------------------

/** 语文按单元分组（含写字生字与听写内容）；旧数据或自定义词会自动归入「自定义」单元 */
export function buildChineseUnits(cur, fallbackTitle = '本学期') {
  const units = []
  const listed = new Set()

  for (const u of cur?.chineseUnits || []) {
    const lessons = (u.lessons || []).map((l) => ({
      title: l.title,
      chars: [...(l.chars || [])],
      recognizeChars: Array.isArray(l.recognizeChars) ? [...l.recognizeChars] : [],
      words: Array.isArray(l.words) ? [...l.words] : [],
    }))
    const chars = lessons.flatMap((l) => l.chars)
    const recognizeChars = [...new Set(lessons.flatMap((l) => l.recognizeChars))]
    const words = [...new Set(lessons.flatMap((l) => l.words))]
    const garden = Array.isArray(u.garden) ? u.garden.map((g) => ({ ...g })) : []
    chars.forEach((c) => listed.add(c))
    units.push({ id: u.id, title: u.title, lessons, chars, recognizeChars, words, garden })
  }

  const extra = (cur?.dictation || []).filter((w) => !listed.has(w))
  if (extra.length) {
    units.push({
      id: 'custom',
      title: '自定义听写',
      custom: true,
      lessons: [{ title: '家长/自定义录入', chars: extra }],
      chars: extra,
    })
  }

  if (!units.length) {
    const flat = cur?.dictation || cur?.hanzi || []
    if (flat.length) {
      units.push({
        id: 'all',
        title: fallbackTitle,
        lessons: [{ title: fallbackTitle, chars: [...flat] }],
        chars: [...flat],
      })
    }
  }
  return units
}

/** 英语按单元分组（含家长自定义单词） */
export function buildEnglishUnits(cur, fallbackTitle = '全部词汇') {
  const units = []
  const listed = new Set()

  for (const u of cur?.englishUnits || []) {
    const words = (u.words || []).map((w) => ({ ...w }))
    const keySentences = Array.isArray(u.keySentences) ? u.keySentences.map((s) => ({ ...s })) : []
    words.forEach((w) => listed.add(w.word))
    units.push({ id: u.id, title: u.title, words, keySentences })
  }

  const extra = (cur?.english || []).filter((w) => !listed.has(w.word))
  if (extra.length) {
    units.push({
      id: 'custom',
      title: '自定义单词',
      custom: true,
      words: extra,
    })
  }

  if (!units.length) {
    const flat = cur?.english || []
    if (flat.length) units.push({ id: 'all', title: fallbackTitle, words: flat.map((w) => ({ ...w })) })
  }
  return units
}

export const DEFAULT_SHOP_ITEMS = [
  { id: 1, name: '看15分钟动画片', cost: 20, emoji: '📺' },
  { id: 2, name: '去公园玩滑梯', cost: 50, emoji: '🛝' },
  { id: 3, name: '买一个小绘本/玩具', cost: 100, emoji: '🧸' },
]

export const MARKET_ITEMS = [
  { name: '铅笔', emoji: '✏️', priceJiao: 15 },
  { name: '棒棒糖', emoji: '🍭', priceJiao: 8 },
  { name: '橡皮', emoji: '🧽', priceJiao: 12 },
  { name: '苹果', emoji: '🍎', priceJiao: 25 },
  { name: '果汁', emoji: '🧃', priceJiao: 20 },
]

export const SUBJECT_LABELS = { math: '数学', chinese: '语文', english: '英语' }

export function getTermMeta(id, term = null) {
  const parsed = parseTermId(id)
  const grade = Number(term?.grade) || parsed.grade
  const semester = Number(term?.semester) || parsed.semester
  const gradeName = GRADE_CN[grade] ? `${GRADE_CN[grade]}年级` : (grade < 99 ? `${grade}年级` : '')
  const semName = semester === 1 ? '上册' : semester === 2 ? '下册' : ''
  const autoTitle = gradeName && semName ? `${gradeName} · ${semName}` : id
  const autoLabel = gradeName && semName ? `${gradeName}·${semName}` : id
  const preset = GRADE_OPTIONS.find((o) => o.id === id)
  const cap = term?.capabilities && typeof term.capabilities === 'object' ? term.capabilities : {}
  const defCap = defaultCapabilitiesForTerm(id, grade, semester)
  return {
    id,
    grade,
    semester,
    label: term?.label || GRADE_LABELS[id] || autoLabel,
    title: term?.label ? term.label.replace('·', ' · ') : preset?.title || autoTitle,
    desc: preset?.desc || `语文 ${(term?.chineseUnits || []).length} 单元 · 英语 ${(term?.englishUnits || []).length} 单元`,
    capabilities: {
      math: Array.isArray(cap.math) && cap.math.length ? cap.math : defCap.math,
      chinese: Array.isArray(cap.chinese) && cap.chinese.length ? cap.chinese : defCap.chinese,
      english: Array.isArray(cap.english) && cap.english.length ? cap.english : defCap.english,
    },
  }
}

/** 合并内置与远程学段，生成按年级/学期排序的选项列表 */
export function buildTermOptions(remoteTerms = null) {
  const map = new Map()
  for (const opt of GRADE_OPTIONS) {
    map.set(opt.id, getTermMeta(opt.id, DEFAULT_CURRICULUM[opt.id]))
  }
  if (remoteTerms && typeof remoteTerms === 'object') {
    for (const [id, term] of Object.entries(remoteTerms)) {
      map.set(id, getTermMeta(id, term))
    }
  }
  return [...map.values()].sort((a, b) => a.grade * 10 + a.semester - (b.grade * 10 + b.semester))
}
