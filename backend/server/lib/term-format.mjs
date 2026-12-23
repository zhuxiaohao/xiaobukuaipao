// =========================================================================
// 题库数据格式工具（服务端与脚本共用，不依赖 Vue）
// - 统一学段顺序/标签
// - 校验与统计辅助：把后台单元结构展开为学生端使用的扁平结构
// - 由当前题库推导出应具备的音频词条（与 scripts/export_wordbank.mjs 对齐）
// =========================================================================
import { TEXTBOOK_TOC } from '../../../frontend/src/data/textbookToc.js'

export const TERM_ORDER = ['g1_s1', 'g1_s2', 'g2_s1']

export const TERM_LABELS = {
  g1_s1: '一年级·上册',
  g1_s2: '一年级·下册',
  g2_s1: '二年级·上册',
}

export const TERM_SHORT_LABELS = {
  g1_s1: '一上',
  g1_s2: '一下',
  g2_s1: '二上',
}

const GRADE_CN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九']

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
  } else if (g >= 3 && g < 99) {
    math = ['within_10000', 'mul_table', 'div_table', 'mixed_ops']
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

export const CN_VOICE = 'zh-CN-XiaoxiaoNeural'
export const EN_VOICE = 'en-US-AnaNeural'

export function clone(v) {
  return v === undefined ? undefined : JSON.parse(JSON.stringify(v))
}

/** 解构题库：单元结构 → 兼容现有学生端模块的扁平字段 */
export function flattenTerm(term, id = term?.id) {
  if (!term) return null
  const chineseUnits = clone(term.chineseUnits || [])
  const englishUnits = clone(term.englishUnits || [])
  const chars = chineseUnits.flatMap((u) => (u.lessons || []).flatMap((l) => l.chars || []))
  const words = englishUnits.flatMap((u) => u.words || [])
  const unitWords = chineseUnits.flatMap((u) => (u.lessons || []).flatMap((l) => l.words || []))
  const meta = termMeta(id, term)
  return {
    id: meta.id,
    grade: meta.grade,
    semester: meta.semester,
    label: meta.label,
    shortLabel: meta.shortLabel,
    capabilities: meta.capabilities,
    chineseUnits,
    englishUnits,
    dictation: [...chars],
    hanzi: [...chars],
    words: clone(term.words || unitWords),
    poems: clone(term.poems || []),
    english: clone(words),
    phonics: clone(term.phonics || []),
    pinyin: clone(term.pinyin || []),
  }
}

/** 单个学段的数据统计 */
export function termStats(term) {
  const chineseUnits = term?.chineseUnits || []
  const englishUnits = term?.englishUnits || []
  const lessons = chineseUnits.flatMap((u) => u.lessons || [])
  const chars = lessons.flatMap((l) => l.chars || [])
  const words = englishUnits.flatMap((u) => u.words || [])
  return {
    chineseUnits: chineseUnits.length,
    lessons: lessons.length,
    chars: chars.length,
    poems: (term?.poems || []).length,
    englishUnits: englishUnits.length,
    words: words.length,
    phonics: (term?.phonics || []).length,
    pinyin: (term?.pinyin || []).length,
  }
}

/**
 * 按学生端音频命名规则推导当前题库应具备的全部音频词条。
 * key 命名：dict_词、hz_字、py_答案、en_小写单词、ph_字母、poem_诗名
 */
export function expectedAudioEntries(terms) {
  const entries = []
  const seen = new Set()
  const add = (key, text, voice, kind, termId) => {
    if (!key || !text || seen.has(key)) return
    seen.add(key)
    entries.push({ key, text, voice, kind, term: termId })
  }

  const ids = sortTermIds(terms)
  for (const id of ids) {
    const cur = flattenTerm(terms[id])
    if (!cur) continue
    for (const w of cur.dictation) add(`dict_${w}`, `${w}，${w}`, CN_VOICE, 'dict', id)
    for (const ch of cur.hanzi) add(`hz_${ch}`, ch, CN_VOICE, 'hanzi', id)
    // 教材目录里自带认读字的板块（我上学了 / 快乐读书吧 / 天地人）也需要音频
    for (const g of TEXTBOOK_TOC[id]?.chinese?.groups || []) {
      for (const it of g.items || []) {
        for (const ch of it.chars || []) add(`hz_${ch}`, ch, CN_VOICE, 'hanzi', id)
      }
    }
    for (const p of cur.pinyin || []) {
      if (p?.answer) add(`py_${p.answer}`, p.audio || p.answer, CN_VOICE, 'pinyin', id)
    }
    for (const e of cur.english) add(`en_${String(e.word || '').toLowerCase()}`, e.word, EN_VOICE, 'english', id)
    for (const ph of cur.phonics || []) {
      for (const l of ph.letters || []) add(`ph_${l}`, l, EN_VOICE, 'phonics', id)
      add(`en_${String(ph.word || '').toLowerCase()}`, ph.word, EN_VOICE, 'phonics', id)
    }
    for (const poem of cur.poems || []) add(`poem_${poem.title}`, poem.fullText, CN_VOICE, 'poem', id)
  }
  return entries
}

export const AUDIO_KIND_LABELS = {
  dict: '听写词',
  hanzi: '生字',
  pinyin: '拼音题',
  english: '英语单词',
  phonics: '自然拼读',
  poem: '古诗朗读',
}
