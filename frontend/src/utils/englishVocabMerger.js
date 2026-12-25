// =========================================================================
// 英语图卡与全学段教材/家长自定义词库聚合层（纯函数，无 Vue 依赖，便于单测）
// =========================================================================
import { TERM_ORDER } from '../../../shared/term-meta.mjs'

/** 规范化英语音频键，与 backend/server/lib/term-format.mjs 和 frontend/src/utils/audio.js 一致 */
export function normalizeEnglishAudioKey(word) {
  const norm = String(word || '').trim().toLowerCase()
  return norm ? `en_${norm}` : ''
}

/** 按所属学段推断默认难度等级（g1/g2 -> 1, g3/g4 -> 2, g5/g6 -> 3） */
function inferLevelFromTerms(terms) {
  let best = 3
  for (const id of terms) {
    const m = /^g(\d+)/i.exec(String(id || ''))
    const grade = m ? Number(m[1]) : 1
    const lv = grade <= 2 ? 1 : grade <= 4 ? 2 : 3
    if (lv < best) best = lv
  }
  return terms.length ? best : 1
}

function collectTermEntries(textbookMap, termId, termData, customEnglish) {
  const pushWord = (item, unitName = '') => {
    const rawWord = String(item?.word || '').trim()
    if (!rawWord) return
    const norm = rawWord.toLowerCase()
    if (!textbookMap.has(norm)) {
      textbookMap.set(norm, {
        word: rawWord,
        cn: String(item?.cn || '').trim(),
        emoji: String(item?.emoji || '').trim(),
        terms: new Set(),
        unitNames: new Set(),
      })
    }
    const entry = textbookMap.get(norm)
    if (!entry.cn && item?.cn) entry.cn = String(item.cn).trim()
    if (!entry.emoji && item?.emoji) entry.emoji = String(item.emoji).trim()
    entry.terms.add(termId)
    if (unitName) entry.unitNames.add(String(unitName).trim())
  }

  for (const u of termData?.englishUnits || []) {
    const unitName = u?.title || ''
    for (const w of u?.words || []) pushWord(w, unitName)
  }
  for (const w of termData?.english || []) pushWord(w)
  for (const w of customEnglish || []) pushWord(w, '家长自定义')
}

/**
 * 将静态图卡词库与全学期教材词库（remoteTerms / DEFAULT_CURRICULUM / customCurriculum）聚合去重
 *
 * @param {Array} staticBank - ENGLISH_VOCAB_BANK
 * @param {Object} options
 * @param {Object} [options.remoteTerms] - store.remoteTerms
 * @param {Object} [options.defaultCurriculum] - DEFAULT_CURRICULUM
 * @param {Object} [options.customCurriculum] - store.profile?.customCurriculum
 * @param {string} [options.currentTermId] - 当前学段 ID（如 'g1_s1'）
 * @returns {{ words: Array, stats: { total: number, staticCount: number, textbookTotal: number, textbookExtraCount: number, currentTermCount: number } }}
 */
export function mergeVocabWithCurriculum(staticBank = [], options = {}) {
  const {
    remoteTerms = null,
    defaultCurriculum = null,
    customCurriculum = null,
    currentTermId = '',
  } = options

  const termIds = new Set([
    ...TERM_ORDER,
    ...Object.keys(defaultCurriculum || {}),
    ...Object.keys(remoteTerms || {}),
    ...Object.keys(customCurriculum || {}),
  ])

  const textbookMap = new Map()
  for (const termId of termIds) {
    const termData = remoteTerms?.[termId] || defaultCurriculum?.[termId] || null
    const customEnglish = customCurriculum?.[termId]?.english || []
    if (!termData && !customEnglish.length) continue
    collectTermEntries(textbookMap, termId, termData, customEnglish)
  }

  const staticWordSet = new Set()
  const words = []
  for (const w of staticBank || []) {
    const rawWord = String(w?.word || '').trim()
    if (!rawWord) continue
    const norm = rawWord.toLowerCase()
    staticWordSet.add(norm)
    const tb = textbookMap.get(norm)
    const terms = tb ? [...tb.terms] : []
    words.push({
      ...w,
      word: rawWord,
      source: 'bank',
      terms,
      inTextbook: terms.length > 0,
      inCurrentTerm: Boolean(currentTermId && terms.includes(currentTermId)),
      audioKey: normalizeEnglishAudioKey(rawWord),
    })
  }

  let textbookExtraCount = 0
  for (const [norm, entry] of textbookMap.entries()) {
    if (staticWordSet.has(norm)) continue
    const terms = [...entry.terms]
    textbookExtraCount++
    words.push({
      cat: 'textbook',
      level: inferLevelFromTerms(terms),
      pos: '',
      word: entry.word,
      ipa: '',
      cn: entry.cn || '',
      emoji: entry.emoji || '📘',
      ex: '',
      exCn: '',
      source: 'textbook',
      terms,
      inTextbook: true,
      inCurrentTerm: Boolean(currentTermId && terms.includes(currentTermId)),
      audioKey: normalizeEnglishAudioKey(entry.word),
    })
  }

  const currentTermCount = currentTermId
    ? [...textbookMap.values()].filter((e) => e.terms.has(currentTermId)).length
    : 0

  return {
    words,
    stats: {
      total: words.length,
      staticCount: words.length - textbookExtraCount,
      textbookTotal: textbookMap.size,
      textbookExtraCount,
      currentTermCount,
    },
  }
}
