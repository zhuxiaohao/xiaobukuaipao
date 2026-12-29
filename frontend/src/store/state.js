// =========================================================================
// store/state.js —— 全局响应式状态、初始档案、标准化与派生 computed
// DAG 层级：最底层（不依赖任何其他 store/* 模块）
// =========================================================================
import { reactive, computed, watch } from 'vue'
import { DEFAULT_CURRICULUM, EMPTY_CURRICULUM, DEFAULT_SHOP_ITEMS, GRADE_LABELS, buildTermOptions, getTermMeta, loadBuiltinTerm } from '../data/curriculum.js'
import { loadTermPoems } from '../data/poems/builtin.js'
import { normalizeVocabRecord } from '../utils/vocabSrs.js'
import * as pb from '../api/pb.js'
import { mergeCurriculumWithOverlay, normalizeCustomCurriculumMap } from './profileUtils.js'
import { getAudioBaseUrl } from '../utils/audio.js'
import { normalizePetState } from '../utils/petEngine.js'
import { localDateStr } from '../../../shared/date-rng.mjs'

export { localDateStr }

// -------------------------------------------------------------------------
// 日期工具（使用共享 localDateStr，避免 UTC 跨日偏移）
// -------------------------------------------------------------------------
export function todayStr() {
  return localDateStr()
}

// -------------------------------------------------------------------------
// 初始档案与标准化
// -------------------------------------------------------------------------
export function createEmptyProfile(username, overrides = {}) {
  const today = todayStr()
  return {
    username,
    childId: overrides.childId || 'default',
    avatar: overrides.avatar || '🦁',
    onboarded: false,
    nickname: overrides.nickname || '乐乐',
    gradeTerm: overrides.gradeTerm || 'g1_s1',
    eyeLimitMin: 15,
    stars: 10,
    lastDate: today,
    dailyTasks: { math: 0, chinese: 0, english: 0 },
    historyDates: [today],
    stats: {
      math: { right: 0, total: 0 },
      chinese: { right: 0, total: 0 },
      english: { right: 0, total: 0 },
    },
    wrongQuestions: [],
    wrongDictationWords: [],
    dictationSrs: {},
    vocabMastery: {},
    shopItems: JSON.parse(JSON.stringify(DEFAULT_SHOP_ITEMS)),
    redeemHistory: [],
    customCurriculum: {},
    dailyRecords: {},
    dailyPractice: {},
    dailyExtra: {
      date: today,
      monsters: 0,
      practice: false,
      mathPaperFruits: 0,
      engVocabCounts: {},
      exploreCount: 0,
      srsReviewCount: 0,
      focusCount: 0,
      petFeedCount: 0,
      readingCount: 0,
      mathBrainCount: 0,
      pinyinConfuseCount: 0,
      dialogCount: 0,
      challengeCount: 0,
      poemCount: 0,
      reviewCount: 0,
    },
    claimedQuests: { date: today, ids: [], bonusClaimed: false },
    counters: {
      practiceDone: 0,
      monsters: 0,
      reviews: 0,
      totalStars: 0,
      pinyinConfuseRight: 0,
      pinyinConfuseWrong: 0,
      phonicsRight: 0,
      phonicsWrong: 0,
      mathBrainRight: 0,
      mathBrainWrong: 0,
      mathSprintBest: 0,
      focusDone: 0,
      wrongCleared: 0,
    },
    badges: [],
    pet: normalizePetState({ name: '小步龙', totalExp: 0, mood: 80, lastFedDate: '' }),
    focusSessions: {},
    focusMinutes: 15,
    retellRecords: [],
    challengeProgress: {},
    englishReadingDone: [],
    chineseReadingDone: [],
    writingWorks: [],
    starLedger: [
      {
        id: `init_${Date.now()}`,
        delta: 10,
        balanceAfter: 10,
        reason: '初始欢迎奖励',
        refKey: 'migration:initial',
        time: new Date().toISOString(),
      },
    ],
    rewardEventKeys: ['migration:initial'],
    skillPoints: { math: 0, language: 0, english: 0, science: 0, creative: 0 },
    exploreDone: [],
    exploreCatsDone: [],
    exploreFavorites: [],
    mathPaperMastery: {},
    paperHistory: {},
  }
}

/** 统一获取并按天初始化 dailyExtra，防止跨天不重置或不同模块互相抹掉字段 */
export function ensureDailyExtra(p = store.profile, nowDate = todayStr()) {
  if (!p) return null
  const today = nowDate
  if (!p.dailyExtra || p.dailyExtra.date !== today) {
    p.dailyExtra = {
      date: today,
      monsters: 0,
      practice: false,
      mathPaperFruits: 0,
      engVocabCounts: {},
      exploreCount: 0,
      srsReviewCount: 0,
      focusCount: 0,
      petFeedCount: 0,
      readingCount: 0,
      mathBrainCount: 0,
      pinyinConfuseCount: 0,
      dialogCount: 0,
      challengeCount: 0,
      poemCount: 0,
      reviewCount: 0,
    }
  } else {
    for (const k of ['monsters', 'mathPaperFruits', 'exploreCount', 'srsReviewCount', 'focusCount', 'petFeedCount', 'readingCount', 'mathBrainCount', 'pinyinConfuseCount', 'dialogCount', 'challengeCount', 'poemCount', 'reviewCount']) {
      if (typeof p.dailyExtra[k] !== 'number') p.dailyExtra[k] = 0
    }
    if (!p.dailyExtra.engVocabCounts || typeof p.dailyExtra.engVocabCounts !== 'object') {
      p.dailyExtra.engVocabCounts = {}
    }
  }
  return p.dailyExtra
}

export function normalizeProfile(base, incoming) {
  const merged = { ...base, ...(incoming || {}) }
  merged.dailyTasks = { math: 0, chinese: 0, english: 0, ...(incoming?.dailyTasks || {}) }
  merged.stats = {
    math: { right: 0, total: 0, ...(incoming?.stats?.math || {}) },
    chinese: { right: 0, total: 0, ...(incoming?.stats?.chinese || {}) },
    english: { right: 0, total: 0, ...(incoming?.stats?.english || {}) },
  }
  merged.wrongQuestions = Array.isArray(incoming?.wrongQuestions) ? incoming.wrongQuestions : []
  merged.wrongDictationWords = Array.isArray(incoming?.wrongDictationWords) ? incoming.wrongDictationWords : []
  merged.dictationSrs = incoming?.dictationSrs && typeof incoming.dictationSrs === 'object' && !Array.isArray(incoming.dictationSrs)
    ? incoming.dictationSrs
    : {}
  const rawVocab = incoming?.vocabMastery && typeof incoming.vocabMastery === 'object' && !Array.isArray(incoming.vocabMastery)
    ? incoming.vocabMastery
    : {}
  const cleanVocabEntries = []
  for (const [rawKey, rawVal] of Object.entries(rawVocab)) {
    const k = String(rawKey || '').trim().toLowerCase()
    const rec = normalizeVocabRecord(rawVal)
    if (k && rec) cleanVocabEntries.push([k, rec])
  }
  if (cleanVocabEntries.length > 2000) {
    cleanVocabEntries.sort((a, b) => String(b[1].lastReview || '').localeCompare(String(a[1].lastReview || '')))
  }
  merged.vocabMastery = Object.fromEntries(cleanVocabEntries.slice(0, 2000))
  merged.shopItems = Array.isArray(incoming?.shopItems) ? incoming.shopItems : JSON.parse(JSON.stringify(DEFAULT_SHOP_ITEMS))
  merged.redeemHistory = Array.isArray(incoming?.redeemHistory) ? incoming.redeemHistory : []
  merged.historyDates = Array.isArray(incoming?.historyDates) ? incoming.historyDates : [todayStr()]
  merged.customCurriculum = normalizeCustomCurriculumMap(incoming?.customCurriculum, DEFAULT_CURRICULUM)
  merged.dailyRecords = incoming?.dailyRecords && typeof incoming.dailyRecords === 'object' ? incoming.dailyRecords : {}

  const today = todayStr()
  merged.dailyPractice = incoming?.dailyPractice && typeof incoming.dailyPractice === 'object' ? incoming.dailyPractice : {}
  merged.dailyExtra = incoming?.dailyExtra && typeof incoming.dailyExtra === 'object' ? { ...incoming.dailyExtra } : null
  ensureDailyExtra(merged)
  const cq = incoming?.claimedQuests
  merged.claimedQuests = cq && cq.date === today && Array.isArray(cq.ids)
    ? { date: today, ids: [...cq.ids], bonusClaimed: Boolean(cq.bonusClaimed) }
    : { date: today, ids: [], bonusClaimed: false }
  merged.counters = {
    practiceDone: 0,
    monsters: 0,
    reviews: 0,
    totalStars: 0,
    pinyinConfuseRight: 0,
    pinyinConfuseWrong: 0,
    phonicsRight: 0,
    phonicsWrong: 0,
    mathBrainRight: 0,
    mathBrainWrong: 0,
    mathSprintBest: 0,
    focusDone: 0,
    wrongCleared: 0,
    ...(incoming?.counters || {}),
  }
  merged.badges = Array.isArray(incoming?.badges) ? incoming.badges : []
  merged.pet = normalizePetState(incoming?.pet || {})
  merged.focusSessions = incoming?.focusSessions && typeof incoming.focusSessions === 'object' ? incoming.focusSessions : {}
  merged.focusMinutes = Math.max(5, Math.min(60, Number(incoming?.focusMinutes) || 15))
  merged.retellRecords = Array.isArray(incoming?.retellRecords) ? incoming.retellRecords.slice(0, 100) : []
  merged.englishReadingDone = Array.isArray(incoming?.englishReadingDone) ? [...new Set(incoming.englishReadingDone)] : []
  merged.chineseReadingDone = Array.isArray(incoming?.chineseReadingDone) ? [...new Set(incoming.chineseReadingDone)] : []
  merged.writingWorks = Array.isArray(incoming?.writingWorks) ? incoming.writingWorks.slice(0, 30) : []

  const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype'])
  merged.challengeProgress = {}
  const cpIn = incoming?.challengeProgress && typeof incoming.challengeProgress === 'object' && !Array.isArray(incoming.challengeProgress) ? incoming.challengeProgress : {}
  for (const [key, val] of Object.entries(cpIn)) {
    if (!key || UNSAFE_KEYS.has(key) || !val || typeof val !== 'object' || Array.isArray(val)) continue
    merged.challengeProgress[String(key)] = {
      stars: Math.max(0, Math.min(3, Number(val.stars) || 0)),
      best: Math.max(0, Number(val.best) || 0),
      total: Math.max(0, Number(val.total) || 0),
      attempts: Math.max(0, Number(val.attempts) || 0),
      clearedAt: String(val.clearedAt || ''),
    }
  }

  merged.wrongQuestions = merged.wrongQuestions.map((q) => {
    const type = String(q?.type || '')
    const subject = q?.subject || (type.includes('数学') ? 'math' : type.includes('英语') ? 'english' : 'chinese')
    const review = q?.review && typeof q.review === 'object' ? q.review : { stage: 0, interval: 0, dueDate: today, mastered: false }
    return { ...q, subject, review }
  })

  if (Array.isArray(incoming?.starLedger)) {
    merged.starLedger = incoming.starLedger.slice(0, 300)
  } else {
    const bal = Math.max(0, Number(merged.stars) || 0)
    merged.starLedger = bal > 0
      ? [{
          id: `mig_${Date.now()}`,
          delta: bal,
          balanceAfter: bal,
          reason: '期初余额迁移（保留历史星星）',
          refKey: 'migration:initial',
          time: new Date().toISOString(),
        }]
      : []
  }
  merged.rewardEventKeys = Array.isArray(incoming?.rewardEventKeys)
    ? incoming.rewardEventKeys.slice(-500)
    : ['migration:initial']
  merged.skillPoints = {
    math: 0,
    language: 0,
    english: 0,
    science: 0,
    creative: 0,
    ...(incoming?.skillPoints || {}),
  }
  merged.exploreDone = Array.isArray(incoming?.exploreDone) ? incoming.exploreDone : []
  merged.exploreCatsDone = Array.isArray(incoming?.exploreCatsDone) ? incoming.exploreCatsDone : []
  merged.exploreFavorites = Array.isArray(incoming?.exploreFavorites) ? incoming.exploreFavorites : []
  merged.paperHistory = incoming?.paperHistory && typeof incoming.paperHistory === 'object' && !Array.isArray(incoming.paperHistory)
    ? incoming.paperHistory
    : {}

  const rawMastery = incoming?.mathPaperMastery && typeof incoming.mathPaperMastery === 'object' ? incoming.mathPaperMastery : {}
  const migratedMastery = {}
  for (const [k, v] of Object.entries(rawMastery)) {
    if (!k || !v || typeof v !== 'object') continue
    const newKey = k.includes('::') ? k : `g1_s1::${k}`
    if (!migratedMastery[newKey] || (Number(v.bestPct) || 0) >= (Number(migratedMastery[newKey].bestPct) || 0)) {
      migratedMastery[newKey] = { ...v }
    }
  }
  merged.mathPaperMastery = migratedMastery

  if (incoming?.shopProgress && typeof incoming.shopProgress === 'object') {
    merged.shopProgress = {
      gold: Math.max(0, Number(incoming.shopProgress.gold) || 0),
      customers: Math.max(0, Number(incoming.shopProgress.customers) || 0),
      unlocked: Array.isArray(incoming.shopProgress.unlocked) ? [...new Set(incoming.shopProgress.unlocked)] : [],
    }
  } else {
    let legacy = null
    try {
      const cid = merged.childId || 'default'
      legacy = JSON.parse(localStorage.getItem(`xiaobu_shop_progress_v1::${cid}`) || localStorage.getItem('xiaobu_shop_progress_v1') || 'null')
    } catch {}
    merged.shopProgress = {
      gold: Math.max(0, Number(legacy?.gold) || 0),
      customers: Math.max(0, Number(legacy?.customers) || 0),
      unlocked: Array.isArray(legacy?.unlocked) ? [...new Set(legacy.unlocked)] : [],
    }
  }

  merged.stateVersion = Math.max(1, Number(incoming?.stateVersion) || 1)
  merged.updatedAt = String(incoming?.updatedAt || new Date().toISOString())
  return merged
}

// -------------------------------------------------------------------------
// 响应式单例与派生 computed
// -------------------------------------------------------------------------
export const store = reactive({
  booted: false,
  session: null,
  profile: null,
  pbUrl: pb.getServerUrl(),
  audioUrl: getAudioBaseUrl(),
  pendingSync: 0,
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  syncing: false,
  childrenList: [],
  remoteTerms: null,
  remoteRevision: null,
  builtinTerms: {},
  contentSync: { status: 'idle', revision: null, updatedAt: null, lastCheckedAt: null, updating: false, packsRevision: null, error: '' },
  packs: { daily: null, weekly: null },
  petEvolutionStage: null,
})

export const activeTerm = computed(() => store.profile?.gradeTerm || 'g1_s1')
export const termOptions = computed(() => buildTermOptions(store.remoteTerms))
export const activeTermMeta = computed(() => {
  const id = activeTerm.value
  const remote = store.remoteTerms?.[id]
  const builtin = store.builtinTerms?.[id] || DEFAULT_CURRICULUM[id] || null
  return getTermMeta(id, remote || builtin)
})
export const activeCapabilities = computed(() => activeTermMeta.value.capabilities)
export const gradeLabel = computed(() => activeTermMeta.value.label || GRADE_LABELS[activeTerm.value] || '一年级·上册')
export const isCloudMode = computed(() => store.session?.mode === 'pocketbase')

const loadingTermPromises = new Map()
/** 按需懒加载内置学段词库与古诗（g2_s2 ~ g6_s2 动态分包） */
export function ensureTermLoaded(termId) {
  if (!termId) return Promise.resolve(null)
  if (store.builtinTerms[termId]) return Promise.resolve(store.builtinTerms[termId])
  if (loadingTermPromises.has(termId)) return loadingTermPromises.get(termId)
  const p = Promise.all([
    loadBuiltinTerm(termId).catch(() => null),
    loadTermPoems(termId).catch(() => []),
  ]).then(([termData, poems]) => {
    if (!termData) return null
    const mergedPoems = Array.isArray(termData.poems) && termData.poems.length ? termData.poems : (poems || [])
    const built = { ...termData, poems: mergedPoems }
    store.builtinTerms[termId] = built
    return built
  }).finally(() => {
    loadingTermPromises.delete(termId)
  })
  loadingTermPromises.set(termId, p)
  return p
}

watch(
  () => store.profile?.gradeTerm,
  (termId) => {
    if (termId && !store.builtinTerms[termId]) {
      ensureTermLoaded(termId)
    }
  },
  { immediate: true },
)

function mergeChineseUnitsFallback(remoteUnits, builtinUnits) {
  if (!Array.isArray(remoteUnits) || !remoteUnits.length) return builtinUnits || []
  const bMap = new Map((builtinUnits || []).map((u) => [u.id, u]))
  return remoteUnits.map((u) => {
    const bu = bMap.get(u.id)
    if (!bu) return u
    const lessons = (u.lessons || []).map((l) => {
      if (Array.isArray(l.recognizeChars) && l.recognizeChars.length) return l
      const bl = (bu.lessons || []).find((x) => x.title === l.title)
      return bl?.recognizeChars?.length ? { ...l, recognizeChars: bl.recognizeChars } : l
    })
    return {
      ...u,
      lessons,
      garden: Array.isArray(u.garden) && u.garden.length ? u.garden : (bu.garden || []),
    }
  })
}

function mergeEnglishUnitsFallback(remoteUnits, builtinUnits) {
  if (!Array.isArray(remoteUnits) || !remoteUnits.length) return builtinUnits || []
  const bMap = new Map((builtinUnits || []).map((u) => [u.id, u]))
  return remoteUnits.map((u) => {
    const bu = bMap.get(u.id)
    if (!bu) return u
    return {
      ...u,
      keySentences: Array.isArray(u.keySentences) && u.keySentences.length ? u.keySentences : (bu.keySentences || []),
    }
  })
}

export const curriculum = computed(() => {
  const term = activeTerm.value
  const remote = store.remoteTerms?.[term]
  const builtin = store.builtinTerms[term] || DEFAULT_CURRICULUM[term]
  let base = builtin || EMPTY_CURRICULUM
  if (remote) {
    base = {
      ...base,
      ...remote,
      chineseUnits: remote.chineseUnits?.length ? mergeChineseUnitsFallback(remote.chineseUnits, builtin?.chineseUnits) : (builtin?.chineseUnits || []),
      englishUnits: remote.englishUnits?.length ? mergeEnglishUnitsFallback(remote.englishUnits, builtin?.englishUnits) : (builtin?.englishUnits || []),
      poems: remote.poems?.length ? remote.poems : (builtin?.poems || []),
    }
  }
  const custom = store.profile?.customCurriculum?.[term]
  return mergeCurriculumWithOverlay(base, custom)
})

export function getActiveCurriculum() {
  return curriculum.value
}
