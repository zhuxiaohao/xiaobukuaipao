// =========================================================================
// 题库数据格式工具（服务端与脚本共用，不依赖 Vue）
// - 统一学段顺序/标签
// - 校验与统计辅助：把后台单元结构展开为学生端使用的扁平结构
// - 由当前题库推导出应具备的音频词条（与 scripts/export_wordbank.mjs 对齐）
// =========================================================================
import { TEXTBOOK_TOC } from '../../../shared/textbookToc.js'
import { gardenAudioKey, sentenceAudioKey } from '../../../shared/audio-keys.mjs'
export {
  TERM_ORDER,
  TERM_LABELS,
  TERM_SHORT_LABELS,
  parseTermId,
  defaultCapabilitiesForTerm,
  termMeta,
  sortTermIds,
} from '../../../shared/term-meta.mjs'
import { termMeta, sortTermIds } from '../../../shared/term-meta.mjs'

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
  const recognizeSet = new Set()
  for (const l of lessons) {
    for (const ch of l.recognizeChars || []) {
      const s = String(ch || '').trim()
      if (s) recognizeSet.add(s)
    }
  }
  const garden = chineseUnits.reduce((sum, u) => sum + (Array.isArray(u.garden) ? u.garden.length : 0), 0)
  const words = englishUnits.flatMap((u) => u.words || [])
  const keySentences = englishUnits.reduce((sum, u) => sum + (Array.isArray(u.keySentences) ? u.keySentences.length : 0), 0)
  return {
    chineseUnits: chineseUnits.length,
    lessons: lessons.length,
    chars: chars.length,
    recognizeChars: recognizeSet.size,
    garden,
    poems: (term?.poems || []).length,
    englishUnits: englishUnits.length,
    words: words.length,
    keySentences,
    phonics: (term?.phonics || []).length,
    pinyin: (term?.pinyin || []).length,
  }
}

/**
 * 按学生端音频命名规则推导当前题库应具备的全部音频词条。
 * key 命名：dict_词、hz_字、py_答案、en_小写单词、ph_字母、poem_诗名、garden_哈希、sent_哈希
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
    for (const u of cur.chineseUnits || []) {
      for (const l of u.lessons || []) {
        for (const ch of l.recognizeChars || []) {
          const s = String(ch || '').trim()
          if (s) add(`hz_${s}`, s, CN_VOICE, 'hanzi', id)
        }
      }
      for (const g of u.garden || []) {
        const text = String(g?.text || '').trim()
        if (text) add(gardenAudioKey(text), text, CN_VOICE, 'garden', id)
      }
    }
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
    for (const u of cur.englishUnits || []) {
      for (const s of u.keySentences || []) {
        const en = String(s?.en || '').trim()
        if (en) add(sentenceAudioKey(en), en, EN_VOICE, 'sentence', id)
      }
    }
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
  garden: '语文园地',
  sentence: '核心句型',
}
