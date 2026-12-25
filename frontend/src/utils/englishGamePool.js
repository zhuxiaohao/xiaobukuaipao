// =========================================================================
// 英语游戏统一词池工具（纯函数，供听音选图 / 词义连连看 / 字母拼词共用）
// =========================================================================
import { normalizeVocabKey, isVocabDue } from './vocabSrs.js'

export const ABSTRACT_FUNCTION_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'am', 'be', 'do', 'does', 'did',
  'it', 'this', 'that', 'these', 'those', 'what', 'how', 'who', 'where',
  'when', 'why', 'there', 'here', 'my', 'your', 'his', 'her', 'our', 'their',
])

function shuffle(arr) {
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

function dedupeByWord(list) {
  const seen = new Set()
  const out = []
  for (const item of list || []) {
    const key = normalizeVocabKey(item?.word)
    if (!key || seen.has(key)) continue
    seen.add(key)
    out.push(item)
  }
  return out
}

function buildBankLookup(vocabBank) {
  const map = new Map()
  for (const w of vocabBank || []) {
    const key = normalizeVocabKey(w?.word)
    if (!key || map.has(key)) continue
    map.set(key, w)
  }
  return map
}

function enrichWord(item, bankLookup) {
  const word = String(item?.word || '').trim()
  const key = normalizeVocabKey(word)
  const meta = bankLookup.get(key)
  const isAbstract = ABSTRACT_FUNCTION_WORDS.has(key)
  return {
    word,
    cn: String(item?.cn || meta?.cn || '').trim(),
    emoji: String(item?.emoji || meta?.emoji || '📘').trim(),
    ipa: String(item?.ipa || meta?.ipa || '').trim(),
    ex: String(item?.ex || meta?.ex || '').trim(),
    exCn: String(item?.exCn || meta?.exCn || '').trim(),
    cat: item?.cat || meta?.cat || 'textbook',
    level: Number(item?.level || meta?.level || 1),
    isAbstract,
    showCnOnOption: isAbstract,
  }
}

/**
 * 构建统一的英语游戏词池
 *
 * @param {Object} options
 * @param {'term'|'bank'|'bookmarked'|'due'} [options.source='term']
 * @param {string} [options.unitId='all']
 * @param {string} [options.catId='all']
 * @param {number} [options.level=0]
 * @param {Array} [options.termUnits=[]]
 * @param {Array} [options.vocabBank=[]]
 * @param {Object} [options.masteryMap={}]
 * @param {string} [options.todayStr='']
 * @param {'listen'|'match'|'spell'} [options.mode='listen']
 * @param {'all'|'short'|'long'} [options.lenFilter='all']
 */
export function buildGameWordPool({
  source = 'term',
  unitId = 'all',
  catId = 'all',
  level = 0,
  termUnits = [],
  vocabBank = [],
  masteryMap = {},
  todayStr = '',
  mode = 'listen',
  lenFilter = 'all',
} = {}) {
  const bankLookup = buildBankLookup(vocabBank)
  const termWords = (termUnits || []).flatMap((u) => (u?.words || []).map((w) => enrichWord(w, bankLookup)))
  const bankWords = (vocabBank || []).map((w) => enrichWord(w, bankLookup))
  const allAggregated = dedupeByWord([...termWords, ...bankWords])

  let pool = []
  if (source === 'bank') {
    pool = bankWords.filter((w) => {
      if (catId && catId !== 'all' && w.cat !== catId) return false
      if (level && Number(w.level) !== Number(level)) return false
      return true
    })
  } else if (source === 'bookmarked') {
    pool = allAggregated.filter((w) => Boolean(masteryMap?.[normalizeVocabKey(w.word)]?.bookmarked))
  } else if (source === 'due') {
    pool = allAggregated.filter((w) => isVocabDue(masteryMap?.[normalizeVocabKey(w.word)], todayStr))
  } else {
    if (unitId && unitId !== 'all') {
      const unit = (termUnits || []).find((u) => u.id === unitId)
      pool = (unit?.words || []).map((w) => enrichWord(w, bankLookup))
    } else {
      pool = termWords
    }
  }

  pool = dedupeByWord(pool.filter((w) => w.word && w.cn))

  if (mode === 'spell') {
    const spellable = pool.filter((w) => /^[a-zA-Z]{2,12}$/.test(w.word))
    if (lenFilter === 'short') {
      const narrowed = spellable.filter((w) => w.word.length <= 5)
      return narrowed.length ? narrowed : spellable
    }
    if (lenFilter === 'long') {
      const narrowed = spellable.filter((w) => w.word.length >= 6)
      return narrowed.length ? narrowed : spellable
    }
    return spellable
  }

  if (mode === 'listen') {
    const concrete = pool.filter((w) => !ABSTRACT_FUNCTION_WORDS.has(normalizeVocabKey(w.word)))
    if (concrete.length >= 4) return concrete
    return pool.map((w) => (w.isAbstract ? { ...w, showCnOnOption: true } : w))
  }

  return pool
}

/**
 * 抽取一道听音选图题目：避开最近 5 题，并严格保证 4 选项的 word / emoji / cn 互不重复
 */
export function pickListenQuestion(pool = [], fallbackPool = [], recentWords = []) {
  const mainPool = dedupeByWord((pool || []).filter((w) => w?.word && w?.cn))
  const globalPool = dedupeByWord([...mainPool, ...(fallbackPool || []).filter((w) => w?.word && w?.cn)])
  if (!globalPool.length) return null

  const usableTargetPool = mainPool.length ? mainPool : globalPool
  const recentSet = new Set((recentWords || []).slice(-5).map((w) => normalizeVocabKey(w)))
  const freshTargets = usableTargetPool.filter((w) => !recentSet.has(normalizeVocabKey(w.word)))
  const targetPool = freshTargets.length ? freshTargets : usableTargetPool
  const target = targetPool[Math.floor(Math.random() * targetPool.length)]

  const opts = [target]
  const usedWords = new Set([normalizeVocabKey(target.word)])
  const usedCns = new Set([String(target.cn || '').trim()])
  const usedEmojis = new Set([String(target.emoji || '').trim()])

  const tryFill = (candidates, enforceEmoji) => {
    for (const cand of shuffle(candidates)) {
      if (opts.length >= 4) break
      const wKey = normalizeVocabKey(cand.word)
      const cnKey = String(cand.cn || '').trim()
      const emKey = String(cand.emoji || '').trim()
      if (!wKey || usedWords.has(wKey)) continue
      if (cnKey && usedCns.has(cnKey)) continue
      if (enforceEmoji && emKey && usedEmojis.has(emKey)) continue
      usedWords.add(wKey)
      if (cnKey) usedCns.add(cnKey)
      if (emKey) usedEmojis.add(emKey)
      opts.push(cand)
    }
  }

  tryFill(usableTargetPool, true)
  if (opts.length < 4) tryFill(globalPool, true)
  if (opts.length < 4) tryFill(usableTargetPool, false)
  if (opts.length < 4) tryFill(globalPool, false)

  return {
    target,
    options: shuffle(opts),
  }
}

/**
 * 抽取词义连连看词对（4 / 6 / 8 对），保证 word 与 cn 均互不重复
 */
export function pickMatchPairs(pool = [], count = 4) {
  const candidates = shuffle(dedupeByWord((pool || []).filter((w) => w?.word && w?.cn)))
  const picked = []
  const usedWords = new Set()
  const usedCns = new Set()
  for (const w of candidates) {
    if (picked.length >= count) break
    const wKey = normalizeVocabKey(w.word)
    const cnKey = String(w.cn || '').trim()
    if (!wKey || usedWords.has(wKey)) continue
    if (cnKey && usedCns.has(cnKey)) continue
    usedWords.add(wKey)
    if (cnKey) usedCns.add(cnKey)
    picked.push(w)
  }
  return picked
}
