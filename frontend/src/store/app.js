// =========================================================================
// 全局应用状态与业务动作
// - 本地多账号持久化（localStorage）+ PocketBase 云端模式
// - 孩子档案 profile 字段与早期原型完全兼容（备份 JSON 可直接恢复）
// - 离线优先：云端模式下每次改动进入同步队列，联网后自动回放
// =========================================================================
import { reactive, computed, watch } from 'vue'
import { DEFAULT_CURRICULUM, DEFAULT_SHOP_ITEMS, GRADE_LABELS, SUBJECT_LABELS, buildTermOptions, getTermMeta } from '../data/curriculum.js'
import * as pb from '../api/pb.js'
import { readTermsCache, readTermsCacheAsync, readPacksCache, syncContent, syncPacks, isRemoteEnabled } from '../api/contentSync.js'
import {
  extractCustomOverlay,
  mergeCurriculumWithOverlay,
  normalizeCustomCurriculumMap,
  hashLocalPassword,
  verifyLocalPassword,
} from './profileUtils.js'
import { setAudioBaseUrl, getAudioBaseUrl, playCelebrateSound } from '../utils/audio.js'
import { calcStreak, petInfo, newlyEarnedBadges, DAILY_QUESTS } from '../utils/game.js'
import { normalizePetState, applyExpGain, PET_FOOD_DEFS } from '../utils/petEngine.js'
import { addDaysStr } from '../utils/daily.js'
import { levelReward } from '../utils/challenge.js'
import { showToast, launchConfetti } from './ui.js'

const ACCOUNTS_KEY = 'xiaobu_v2_accounts'
const SESSION_KEY = 'xiaobu_v2_session'

// -------------------------------------------------------------------------
// 日期工具（使用本地时区 YYYY-MM-DD，避免 UTC 跨日偏移）
// -------------------------------------------------------------------------
export function localDateStr(d = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
export function todayStr() {
  return localDateStr()
}

// -------------------------------------------------------------------------
// 初始档案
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
    shopItems: JSON.parse(JSON.stringify(DEFAULT_SHOP_ITEMS)),
    redeemHistory: [],
    customCurriculum: {},
    dailyRecords: {},
    // 每日一练完成记录（按日期）
    dailyPractice: {},
    // 当日额外计数（错题怪兽 / 每日一练 / 数学互动卷小果 / 英语词卡小测）
    dailyExtra: { date: today, monsters: 0, practice: false, mathPaperFruits: 0, engVocabCounts: {} },
    // 当日已领取的每日任务奖励
    claimedQuests: { date: today, ids: [] },
    // 累计计数（徽章判定用）
    counters: { practiceDone: 0, monsters: 0, reviews: 0, totalStars: 0 },
    // 已获得徽章 [{ id, time }]
    badges: [],
    // 宠物「小步龙」（5 阶段 51+ 级进化系统）
    pet: normalizePetState({ name: '小步龙', totalExp: 0, mood: 80, lastFedDate: '' }),
    // 限时专注：按天记录 { [date]: { minutes, reflection, finishedAt } }
    focusSessions: {},
    focusMinutes: 15,
    // 讲题录音：仅存元数据（音频 Blob 存 IndexedDB，见 utils/recordingStore.js）
    retellRecords: [],
    // 闯关进度：{ [termId::subject::itemId]: { stars, best, total, attempts, clearedAt } }
    challengeProgress: {},
    // 星星积分流水账本（只增不改，追溯每一次收入与支出）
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
    // 奖励幂等键集合（防止同一关卡/活动重复发奖）
    rewardEventKeys: ['migration:initial'],
    // 五条成长路线累计点（仅作参与轨迹，不作智力或能力评价）
    skillPoints: { math: 0, language: 0, english: 0, science: 0, creative: 0 },
    // 知识探索中心：已完成与已收藏资源 ID
    exploreDone: [],
    exploreFavorites: [],
    // 一上数学互动卷单元掌握度：{ [modeId]: { bestPct, bestStars, attempts, lastAt } }
    mathPaperMastery: {},
  }
}

/** 统一获取并按天初始化 dailyExtra，防止跨天不重置或不同模块互相抹掉字段 */
export function ensureDailyExtra(p = store.profile) {
  if (!p) return null
  const today = todayStr()
  if (!p.dailyExtra || p.dailyExtra.date !== today) {
    p.dailyExtra = {
      date: today,
      monsters: 0,
      practice: false,
      mathPaperFruits: 0,
      engVocabCounts: {},
    }
  } else {
    if (typeof p.dailyExtra.monsters !== 'number') p.dailyExtra.monsters = 0
    if (typeof p.dailyExtra.mathPaperFruits !== 'number') p.dailyExtra.mathPaperFruits = 0
    if (!p.dailyExtra.engVocabCounts || typeof p.dailyExtra.engVocabCounts !== 'object') {
      p.dailyExtra.engVocabCounts = {}
    }
  }
  return p.dailyExtra
}

function normalizeProfile(base, incoming) {
  const merged = { ...base, ...(incoming || {}) }
  merged.dailyTasks = { math: 0, chinese: 0, english: 0, ...(incoming?.dailyTasks || {}) }
  merged.stats = {
    math: { right: 0, total: 0, ...(incoming?.stats?.math || {}) },
    chinese: { right: 0, total: 0, ...(incoming?.stats?.chinese || {}) },
    english: { right: 0, total: 0, ...(incoming?.stats?.english || {}) },
  }
  merged.wrongQuestions = Array.isArray(incoming?.wrongQuestions) ? incoming.wrongQuestions : []
  merged.wrongDictationWords = Array.isArray(incoming?.wrongDictationWords) ? incoming.wrongDictationWords : []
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
  merged.claimedQuests = cq && cq.date === today && Array.isArray(cq.ids) ? { date: today, ids: [...cq.ids] } : { date: today, ids: [] }
  merged.counters = { practiceDone: 0, monsters: 0, reviews: 0, totalStars: 0, ...(incoming?.counters || {}) }
  merged.badges = Array.isArray(incoming?.badges) ? incoming.badges : []
  merged.pet = normalizePetState(incoming?.pet || {})
  merged.focusSessions = incoming?.focusSessions && typeof incoming.focusSessions === 'object' ? incoming.focusSessions : {}
  merged.focusMinutes = Math.max(5, Math.min(60, Number(incoming?.focusMinutes) || 15))
  merged.retellRecords = Array.isArray(incoming?.retellRecords) ? incoming.retellRecords.slice(0, 100) : []

  // 闯关进度清洗：只保留对象项，星级钳制 0-3
  merged.challengeProgress = {}
  const cpIn = incoming?.challengeProgress && typeof incoming.challengeProgress === 'object' ? incoming.challengeProgress : {}
  for (const [key, val] of Object.entries(cpIn)) {
    if (!key || !val || typeof val !== 'object') continue
    merged.challengeProgress[String(key)] = {
      stars: Math.max(0, Math.min(3, Number(val.stars) || 0)),
      best: Math.max(0, Number(val.best) || 0),
      total: Math.max(0, Number(val.total) || 0),
      attempts: Math.max(0, Number(val.attempts) || 0),
      clearedAt: String(val.clearedAt || ''),
    }
  }

  // 旧错题补全 subject / 复习计划字段（间隔重复）
  merged.wrongQuestions = merged.wrongQuestions.map((q) => {
    const type = String(q?.type || '')
    const subject = q?.subject || (type.includes('数学') ? 'math' : type.includes('英语') ? 'english' : 'chinese')
    const review = q?.review && typeof q.review === 'object' ? q.review : { stage: 0, interval: 0, dueDate: today, mastered: false }
    return { ...q, subject, review }
  })

  // 星星流水账本无损迁移：老档案首次加载自动生成期初余额流水，绝不重置现有 stars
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
  merged.exploreFavorites = Array.isArray(incoming?.exploreFavorites) ? incoming.exploreFavorites : []

  // mathPaperMastery 旧键无损迁移：无 "::" 前缀的视为 g1_s1::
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

  // 小步龙小店进度（纳入档案支持云同步与 JSON 备份；自动迁移旧 localStorage 键）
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
// 响应式状态
// -------------------------------------------------------------------------
export const store = reactive({
  booted: false,
  session: null, // { username, mode: 'local' | 'pocketbase', token }
  profile: null,
  pbUrl: pb.getServerUrl(),
  audioUrl: getAudioBaseUrl(),
  pendingSync: 0,
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  syncing: false,
  // 家庭下的孩子列表（支持多孩快捷切换）
  childrenList: [],
  // 管理后台发布的题库（GET /manage-api/curriculum）；未连接到后台时回退内置题库
  remoteTerms: null,
  remoteRevision: null,
  // 内容自动同步状态
  contentSync: { status: 'idle', revision: null, updatedAt: null, lastCheckedAt: null, updating: false, packsRevision: null, error: '' },
  // 当前学段已发布的内容包（每日一练 / 每周专题）
  packs: { daily: null, weekly: null },
  // 小步龙进化庆典弹窗触发态（null | stageId）
  petEvolutionStage: null,
})

/**
 * 加载最新题库：
 * 1) 先用 localStorage 里上次同步的缓存立即生效（离线也能用）
 * 2) 联网时比对 manifest 并按学段增量拉取变化部分
 * 3) 任何失败都静默回退内置题库，不影响离线使用
 */
export async function loadRemoteCurriculum() {
  const cache = (await readTermsCacheAsync()) || readTermsCache()
  if (cache.terms && Object.keys(cache.terms).length) {
    store.remoteTerms = cache.terms
    store.remoteRevision = cache.meta?.revision ?? null
    store.contentSync.revision = cache.meta?.revision ?? null
    store.contentSync.updatedAt = cache.meta?.updatedAt ?? null
  }
  return (await checkContentSync({ silent: true })).updated
}

/** 检查并同步内容：manifest 比对 → 按学段增量拉取 → 更新 store 与本地缓存 */
export async function checkContentSync({ silent = true } = {}) {
  if (!isRemoteEnabled()) return { updated: false }
  if (!store.online) {
    store.contentSync.status = 'offline'
    return { updated: false }
  }
  store.contentSync.updating = true
  store.contentSync.status = 'checking'
  try {
    const res = await syncContent()
    store.contentSync.lastCheckedAt = new Date().toISOString()
    store.contentSync.error = ''
    if (res.updated && res.terms) {
      store.remoteTerms = res.terms
      store.remoteRevision = res.meta?.revision ?? null
      if (res.hadPrevious && res.changedCount > 0) {
        showToast(`✨ 题库已自动更新（rev.${res.meta?.revision ?? ''}）`)
      } else if (!silent) {
        showToast('✅ 已同步最新题库')
      }
      await refreshPacks({ silent: true })
    } else if (!silent) {
      showToast(res.reason === 'rollout' ? '当前设备暂未命中更新灰度' : '题库已是最新版本')
    }
    store.contentSync.status = 'synced'
    store.contentSync.revision = res.manifest?.revision ?? res.meta?.revision ?? store.remoteRevision
    store.contentSync.updatedAt = res.manifest?.updatedAt ?? res.meta?.updatedAt ?? null
    store.contentSync.packsRevision = res.manifest?.packs?.revision ?? res.meta?.packsRevision ?? null
    return res
  } catch (err) {
    store.contentSync.status = 'error'
    store.contentSync.error = err?.message || '同步失败'
    if (!silent) showToast(`内容同步失败：${store.contentSync.error}`)
    return { updated: false, error: store.contentSync.error }
  } finally {
    store.contentSync.updating = false
  }
}

/** 拉取当前学段当天已发布的内容包（每日一练 / 每周专题），失败回退本地缓存 */
export async function refreshPacks({ silent = true } = {}) {
  const termId = activeTerm.value
  const date = todayStr()
  const cached = readPacksCache(termId, date)
  if (cached) store.packs = { daily: cached.daily || null, weekly: cached.weekly || null }
  const data = await syncPacks(termId, date)
  if (data) store.packs = { daily: data.daily || null, weekly: data.weekly || null }
  return store.packs
}

export const activeTerm = computed(() => store.profile?.gradeTerm || 'g1_s1')
export const termOptions = computed(() => buildTermOptions(store.remoteTerms))
export const activeTermMeta = computed(() => {
  const id = activeTerm.value
  const remote = store.remoteTerms?.[id]
  return getTermMeta(id, remote || DEFAULT_CURRICULUM[id] || null)
})
export const activeCapabilities = computed(() => activeTermMeta.value.capabilities)
export const gradeLabel = computed(() => activeTermMeta.value.label || GRADE_LABELS[activeTerm.value] || '一年级·上册')
export const isCloudMode = computed(() => store.session?.mode === 'pocketbase')

export const curriculum = computed(() => {
  // 优先级：基础题库（管理后台发布题库 > 内置题库）+ 家长自定义增量叠加（不锁死远端更新，且无需反复 JSON 深拷贝）
  const term = activeTerm.value
  const base = store.remoteTerms?.[term] || DEFAULT_CURRICULUM[term] || DEFAULT_CURRICULUM.g1_s1
  const custom = store.profile?.customCurriculum?.[term]
  return mergeCurriculumWithOverlay(base, custom)
})

export function getActiveCurriculum() {
  return curriculum.value
}

// -------------------------------------------------------------------------
// 游戏化派生状态：连续打卡、宠物、每日任务
// -------------------------------------------------------------------------
export const streakDays = computed(() => calcStreak(store.profile?.historyDates || [], todayStr()))
export const petState = computed(() => petInfo(store.profile?.pet || {}))
export const dailyQuests = computed(() => {
  const p = store.profile
  if (!p) return []
  const today = todayStr()
  const dr = p.dailyRecords?.[today] || {}
  const rightToday = Object.values(dr).reduce((sum, s) => sum + (s?.correct_count || 0), 0)
  const extra = p.dailyExtra?.date === today ? p.dailyExtra : { monsters: 0, practice: false }
  const claimed = p.claimedQuests?.date === today && Array.isArray(p.claimedQuests.ids) ? p.claimedQuests.ids : []
  const progress = {
    practice: extra.practice ? 1 : 0,
    right10: Math.min(10, rightToday),
    monster: Math.min(1, extra.monsters || 0),
  }
  return DAILY_QUESTS.map((q) => ({
    ...q,
    current: progress[q.id] ?? 0,
    done: (progress[q.id] ?? 0) >= q.target,
    claimed: claimed.includes(q.id),
  }))
})

// 切换年级学期时刷新该学段的内容包
watch(activeTerm, () => {
  if (store.session) refreshPacks({ silent: true })
})

// -------------------------------------------------------------------------
// 本地账号存储
// -------------------------------------------------------------------------
function getLocalAccounts() {
  try {
    return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || '{}')
  } catch {
    return {}
  }
}
function saveLocalAccounts(acc) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(acc))
  } catch {}
}

// -------------------------------------------------------------------------
// 同步队列自动回放（防抖）
// -------------------------------------------------------------------------
let autoFlushTimer = null
function scheduleAutoFlush() {
  if (!store.online || !isCloudMode.value) return
  clearTimeout(autoFlushTimer)
  autoFlushTimer = setTimeout(() => {
    if (store.pendingSync > 0) syncNow(true)
  }, 1500)
}

function ensureAccountChildren(accEntry, username) {
  if (!accEntry.children || typeof accEntry.children !== 'object') {
    const base = normalizeProfile(createEmptyProfile(username), accEntry.profile || {})
    base.childId = base.childId || 'default'
    accEntry.children = { [base.childId]: base }
    accEntry.activeChildId = base.childId
  }
  if (!accEntry.activeChildId || !accEntry.children[accEntry.activeChildId]) {
    accEntry.activeChildId = Object.keys(accEntry.children)[0] || 'default'
  }
  return accEntry
}

function syncChildrenListFromLocal(accEntry) {
  const children = accEntry?.children || {}
  store.childrenList = Object.entries(children).map(([id, c]) => ({
    id,
    nickname: c.nickname || '小朋友',
    avatar: c.avatar || '🦁',
    gradeTerm: c.gradeTerm || 'g1_s1',
    stars: c.stars ?? 0,
  }))
}

/** 持久化当前档案到本地账号库；云端模式下同时加入同步队列 */
export function saveProfile(markPending = true) {
  if (!store.session || !store.profile) return
  const p = store.profile
  p.stateVersion = (Number(p.stateVersion) || 0) + 1
  p.updatedAt = new Date().toISOString()
  if (!Array.isArray(p.historyDates)) p.historyDates = []
  const today = todayStr()
  if (!p.historyDates.includes(today)) p.historyDates.push(today)
  const accounts = getLocalAccounts()
  const acc = accounts[store.session.username]
  if (acc) {
    ensureAccountChildren(acc, store.session.username)
    const cid = p.childId || acc.activeChildId || 'default'
    p.childId = cid
    acc.activeChildId = cid
    acc.children[cid] = JSON.parse(JSON.stringify(p))
    acc.profile = JSON.parse(JSON.stringify(p))
    saveLocalAccounts(accounts)
    if (!isCloudMode.value) syncChildrenListFromLocal(acc)
    else {
      const idx = store.childrenList.findIndex((c) => c.id === cid)
      const summary = { id: cid, nickname: p.nickname, avatar: p.avatar || '🦁', gradeTerm: p.gradeTerm, stars: p.stars ?? 0 }
      if (idx >= 0) store.childrenList[idx] = summary
      else store.childrenList.push(summary)
    }
  }
  if (markPending && isCloudMode.value) {
    store.pendingSync = pb.enqueueSnapshot(p)
    scheduleAutoFlush()
  }
}

/** 手动 / 自动同步（返回是否成功） */
export async function syncNow(silent = false) {
  if (!store.online) {
    if (!silent) showToast('当前处于离线模式，数据已安全保存在本地')
    return false
  }
  if (!isCloudMode.value) {
    store.pendingSync = 0
    saveProfile(false)
    if (!silent) showToast('✅ 本地数据已同步保存')
    return true
  }
  store.syncing = true
  const res = await pb.flushQueue(null, ({ childId, mergedState, syncedVersion }) => {
    if (mergedState && store.profile && (store.profile.childId || 'default') === (childId || 'default')) {
      const normalized = normalizeProfile(createEmptyProfile(store.profile.username || ''), mergedState)
      normalized.childId = childId
      store.profile = normalized
      pb.setLastSyncedVersion(childId, syncedVersion)
      saveProfile(false)
    }
  })
  store.syncing = false
  if (res.ok) {
    store.pendingSync = 0
    if (!silent) showToast('☁️ 已同步至 PocketBase 服务器')
    return true
  }
  store.pendingSync = res.remaining
  if (!silent) showToast(`同步失败：${res.error}`)
  return false
}

// -------------------------------------------------------------------------
// 登录 / 注册 / 游客 / 登出
// -------------------------------------------------------------------------
export async function submitAuth(mode, usernameRaw, passwordRaw, pbUrlRaw) {
  const username = (usernameRaw || '').trim()
  const password = (passwordRaw || '').trim()
  if (!username || password.length < 4) return { ok: false, error: '请输入账号，且密码不少于 4 位' }

  const url = pb.setServerUrl(pbUrlRaw)
  store.pbUrl = url

  if (url) {
    try {
      if (mode === 'register') await pb.registerAccount(username, password)
      await pb.loginAccount(username, password)
    } catch (e) {
      pb.logoutCloud()
      return { ok: false, error: `云端连接失败(${pb.describePbError(e)})，可清空服务器地址用本地模式` }
    }
    let cloudState = null
    let cloudChildId = null
    let cloudChildren = []
    try {
      const res = await pb.loadChildState()
      cloudState = res.state
      cloudChildId = res.childId
      cloudChildren = res.children || []
    } catch {}
    completeLogin(username, 'pocketbase', pb.getAuthRecord()?.token || '', cloudState, cloudChildId, cloudChildren)
    return { ok: true }
  }

  const accounts = getLocalAccounts()
  if (mode === 'register') {
    if (accounts[username]) return { ok: false, error: '该账号已存在，请直接登录' }
    const hashed = await hashLocalPassword(password)
    accounts[username] = { password: hashed, profile: createEmptyProfile(username) }
    saveLocalAccounts(accounts)
    completeLogin(username, 'local', null)
    return { ok: true }
  }
  if (!accounts[username]) {
    return { ok: false, error: '账号或密码错误（可点新用户注册或一键游客体验）' }
  }
  const pwdCheck = await verifyLocalPassword(accounts[username].password, password)
  if (!pwdCheck.ok) {
    return { ok: false, error: '账号或密码错误（可点新用户注册或一键游客体验）' }
  }
  if (pwdCheck.needsUpgrade) {
    accounts[username].password = await hashLocalPassword(password)
    saveLocalAccounts(accounts)
  }
  completeLogin(username, 'local', null)
  return { ok: true }
}

export function guestLogin() {
  const accounts = getLocalAccounts()
  if (!accounts.guest_demo) {
    accounts.guest_demo = { password: '', profile: createEmptyProfile('guest_demo') }
    saveLocalAccounts(accounts)
  }
  completeLogin('guest_demo', 'local', null)
}

function completeLogin(username, mode, token, cloudState = null, cloudChildId = null, cloudChildren = []) {
  const accounts = getLocalAccounts()
  if (!accounts[username]) {
    accounts[username] = { password: '', profile: createEmptyProfile(username) }
  }
  const acc = ensureAccountChildren(accounts[username], username)
  saveLocalAccounts(accounts)

  store.session = { username, mode, token }
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(store.session))
  } catch {}

  const activeLocal = acc.children[acc.activeChildId] || acc.profile
  const base = createEmptyProfile(username)
  const source = mode === 'pocketbase' && cloudState ? { ...cloudState, childId: cloudChildId || cloudState.childId } : activeLocal
  store.profile = normalizeProfile(base, source)
  if (mode === 'pocketbase' && cloudChildId) store.profile.childId = cloudChildId

  const cid = store.profile.childId || acc.activeChildId || 'default'
  acc.activeChildId = cid
  acc.children[cid] = JSON.parse(JSON.stringify(store.profile))
  acc.profile = JSON.parse(JSON.stringify(store.profile))
  saveLocalAccounts(accounts)

  if (mode === 'pocketbase' && cloudChildren.length) {
    store.childrenList = cloudChildren.map((c) => ({
      id: c.id,
      nickname: c.nickname,
      avatar: c.avatar || '🦁',
      gradeTerm: c.gradeTerm || 'g1_s1',
      stars: c.stars ?? 0,
    }))
  } else {
    syncChildrenListFromLocal(acc)
  }

  if (store.profile.lastDate !== todayStr()) {
    store.profile.lastDate = todayStr()
    store.profile.dailyTasks = { math: 0, chinese: 0, english: 0 }
    saveProfile(false)
  }

  // 云端首次登录且云端暂无档案：把本地已有档案排队上传
  if (mode === 'pocketbase' && !cloudState) {
    store.pendingSync = pb.enqueueSnapshot(store.profile)
    scheduleAutoFlush()
  } else {
    store.pendingSync = mode === 'pocketbase' ? pb.readQueue().length : 0
    if (store.pendingSync > 0) scheduleAutoFlush()
  }
}

/** 切换当前家庭下的另一个孩子档案（无需退出登录） */
export async function switchChildProfile(childId) {
  if (!store.session || !childId || store.profile?.childId === childId) return true
  saveProfile(isCloudMode.value)
  if (isCloudMode.value) {
    await syncNow(true)
    try {
      const res = await pb.loadChildState(childId)
      if (!res.state) return false
      const base = createEmptyProfile(store.session.username)
      store.profile = normalizeProfile(base, { ...res.state, childId: res.childId })
      store.childrenList = (res.children || []).map((c) => ({
        id: c.id,
        nickname: c.nickname,
        avatar: c.avatar || '🦁',
        gradeTerm: c.gradeTerm || 'g1_s1',
        stars: c.stars ?? 0,
      }))
      saveProfile(false)
      showToast(`👋 已切换到「${store.profile.nickname}」`)
      return true
    } catch (e) {
      showToast(`切换失败：${pb.describePbError(e)}`)
      return false
    }
  }
  const accounts = getLocalAccounts()
  const acc = accounts[store.session.username]
  if (!acc) return false
  ensureAccountChildren(acc, store.session.username)
  const target = acc.children[childId]
  if (!target) return false
  acc.activeChildId = childId
  acc.profile = JSON.parse(JSON.stringify(target))
  saveLocalAccounts(accounts)
  store.profile = normalizeProfile(createEmptyProfile(store.session.username), target)
  syncChildrenListFromLocal(acc)
  showToast(`👋 已切换到「${store.profile.nickname}」`)
  return true
}

/** 新增一个孩子档案并立即切换过去 */
export async function addChildProfile({ nickname, avatar = '🐰', gradeTerm = 'g1_s1' }) {
  if (!store.session) return false
  const cleanName = (nickname || '').trim() || `小朋友${store.childrenList.length + 1}`
  saveProfile(isCloudMode.value)
  const localId = `child_${Date.now().toString(36)}`
  const newProf = createEmptyProfile(store.session.username, {
    childId: localId,
    nickname: cleanName,
    avatar,
    gradeTerm,
  })
  newProf.onboarded = true
  // 继承家庭商店奖品与自定义题库，方便家长统一管理
  if (store.profile?.shopItems) newProf.shopItems = JSON.parse(JSON.stringify(store.profile.shopItems))
  if (store.profile?.customCurriculum) newProf.customCurriculum = JSON.parse(JSON.stringify(store.profile.customCurriculum))

  if (isCloudMode.value) {
    try {
      const created = await pb.createChild(newProf)
      newProf.childId = created.id
      store.profile = normalizeProfile(createEmptyProfile(store.session.username), newProf)
      const list = await pb.listChildren()
      store.childrenList = list.map((c) => ({
        id: c.id,
        nickname: c.nickname,
        avatar: c.avatar || '🦁',
        gradeTerm: c.gradeTerm || 'g1_s1',
        stars: c.stars ?? 0,
      }))
      saveProfile(false)
      showToast(`🎉 已添加并切换到「${cleanName}」`)
      return true
    } catch (e) {
      showToast(`添加孩子失败：${pb.describePbError(e)}`)
      return false
    }
  }

  const accounts = getLocalAccounts()
  const acc = ensureAccountChildren(accounts[store.session.username], store.session.username)
  acc.children[localId] = JSON.parse(JSON.stringify(newProf))
  acc.activeChildId = localId
  acc.profile = JSON.parse(JSON.stringify(newProf))
  saveLocalAccounts(accounts)
  store.profile = normalizeProfile(createEmptyProfile(store.session.username), newProf)
  syncChildrenListFromLocal(acc)
  showToast(`🎉 已添加并切换到「${cleanName}」`)
  return true
}

export function completeOnboarding(nickname, term) {
  if (!store.profile) return
  store.profile.nickname = (nickname || '').trim() || '乐乐'
  store.profile.gradeTerm = term || 'g1_s1'
  store.profile.onboarded = true
  saveProfile()
}

export function handleLogout() {
  clearTimeout(autoFlushTimer)
  if (store.session?.mode === 'pocketbase') {
    pb.logoutCloud()
    pb.clearQueue()
  }
  try {
    localStorage.removeItem(SESSION_KEY)
  } catch {}
  store.session = null
  store.profile = null
  store.pendingSync = 0
}

/** 应用启动时恢复会话 / 监听网络状态 */
export async function initStore() {
  if (store.booted) return
  // 并行拉取管理后台发布的最新题库（失败自动回退缓存/内置数据，不阻塞启动）
  loadRemoteCurriculum()
  const autoSync = () => {
    if (store.online && store.session) checkContentSync({ silent: true })
  }
  window.addEventListener('online', () => {
    store.online = true
    if (store.pendingSync > 0) syncNow(true)
    autoSync()
  })
  window.addEventListener('offline', () => {
    store.online = false
  })
  // 定时自动检查内容更新（每 5 分钟） + 回到前台时检查
  setInterval(autoSync, 5 * 60 * 1000)
  window.addEventListener('focus', autoSync)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') autoSync()
  })
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null')
    if (s && s.username) {
      if (s.mode === 'pocketbase') {
        pb.setServerUrl(store.pbUrl)
        if (pb.isCloudAuthed()) {
          let cloudState = null
          let cloudChildId = null
          let cloudChildren = []
          try {
            const res = await pb.loadChildState()
            cloudState = res.state
            cloudChildId = res.childId
            cloudChildren = res.children || []
          } catch {}
          completeLogin(s.username, 'pocketbase', '', cloudState, cloudChildId, cloudChildren)
        } else {
          localStorage.removeItem(SESSION_KEY)
        }
      } else {
        completeLogin(s.username, 'local', null)
      }
    }
  } catch {}
  store.pendingSync = isCloudMode.value ? pb.readQueue().length : 0
  store.booted = true
}

// -------------------------------------------------------------------------
// 学习行为：统计、奖励、错题
// -------------------------------------------------------------------------
export function recordStat(subject, isRight) {
  const p = store.profile
  if (!p) return
  if (!p.stats) p.stats = {}
  if (!p.stats[subject]) p.stats[subject] = { right: 0, total: 0 }
  p.stats[subject].total++
  if (isRight) p.stats[subject].right++

  // 按天累计，供 PocketBase records 集合同步
  const today = todayStr()
  if (!p.dailyRecords) p.dailyRecords = {}
  if (!p.dailyRecords[today]) p.dailyRecords[today] = {}
  const day = p.dailyRecords[today]
  if (!day[subject]) day[subject] = { correct_count: 0, wrong_count: 0 }
  if (isRight) day[subject].correct_count++
  else day[subject].wrong_count++
  const dates = Object.keys(p.dailyRecords).sort()
  while (dates.length > 14) delete p.dailyRecords[dates.shift()]

  checkBadges()
  saveProfile()
}

/**
 * 写入一关闯关结果：保留最高星级，首次通关/星级提高时补发星星差额
 * @returns {{ stars: number, gainedStars: number, improved: boolean }}
 */
export function recordChallengeResult(levelKey, { stars = 0, correct = 0, total = 0 } = {}) {
  const p = store.profile
  if (!p || !levelKey) return { stars: 0, gainedStars: 0, improved: false }
  if (!p.challengeProgress || typeof p.challengeProgress !== 'object') p.challengeProgress = {}
  const prev = p.challengeProgress[levelKey] || { stars: 0, best: 0, total: 0, attempts: 0, clearedAt: '' }
  const prevStars = Math.max(0, Math.min(3, Number(prev.stars) || 0))
  const nextStars = Math.max(prevStars, Math.max(0, Math.min(3, Number(stars) || 0)))
  const gained = levelReward(nextStars) - levelReward(prevStars)
  p.challengeProgress[levelKey] = {
    stars: nextStars,
    best: Math.max(Number(prev.best) || 0, Number(correct) || 0),
    total: Math.max(Number(prev.total) || 0, Number(total) || 0),
    attempts: (Number(prev.attempts) || 0) + 1,
    clearedAt: nextStars >= 1 ? prev.clearedAt || todayStr() : prev.clearedAt || '',
  }
  if (gained > 0) {
    const parts = String(levelKey).split('::')
    const rawSubj = parts[0] === 'extra_poem' ? 'poem' : parts[1] || ''
    const skillTrack = rawSubj === 'math' ? 'math' : rawSubj === 'english' ? 'english' : 'language'
    const subjLabel = rawSubj === 'math' ? '数学' : rawSubj === 'english' ? '英语' : rawSubj === 'poem' ? '古诗' : '语文'
    const itemName = parts[2] || ''
    rewardStars(gained, null, {
      refKey: `challenge:${levelKey}:${nextStars}`,
      reason: `课程冒险${subjLabel}关${itemName ? `·${itemName}` : ''}（${nextStars}★）`,
      skillTrack,
    })
  } else {
    checkBadges()
    saveProfile()
  }
  return { stars: nextStars, gainedStars: gained > 0 ? gained : 0, improved: nextStars > prevStars }
}

function appendLedger(p, delta, reason, refKey = '') {
  if (!Array.isArray(p.starLedger)) p.starLedger = []
  p.starLedger.unshift({
    id: `led_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    delta,
    balanceAfter: p.stars,
    reason: reason || (delta >= 0 ? '学习奖励' : '积分兑换'),
    refKey: String(refKey || ''),
    time: new Date().toISOString(),
  })
  if (p.starLedger.length > 300) p.starLedger.length = 300
}

function hasEventKey(p, refKey) {
  if (!refKey) return false
  if (!Array.isArray(p.rewardEventKeys)) p.rewardEventKeys = []
  return p.rewardEventKeys.includes(refKey)
}

function markEventKey(p, refKey) {
  if (!refKey) return
  if (!Array.isArray(p.rewardEventKeys)) p.rewardEventKeys = []
  if (!p.rewardEventKeys.includes(refKey)) p.rewardEventKeys.push(refKey)
  if (p.rewardEventKeys.length > 500) p.rewardEventKeys.splice(0, p.rewardEventKeys.length - 500)
}

function addSkillPointInternal(p, track, delta = 1) {
  if (!track) return
  const mapKey = track === 'chinese' ? 'language' : track
  if (!p.skillPoints) p.skillPoints = { math: 0, language: 0, english: 0, science: 0, creative: 0 }
  if (p.skillPoints[mapKey] !== undefined) {
    p.skillPoints[mapKey] = Math.max(0, (p.skillPoints[mapKey] || 0) + delta)
  }
}

export function rewardStars(amount, subject = null, meta = {}) {
  const p = store.profile
  if (!p) return false
  const num = Number(amount) || 0
  if (num === 0) return false
  const refKey = meta?.refKey ? String(meta.refKey) : ''
  // 幂等保护：同一个业务事件不允许重复发放奖励
  if (num > 0 && refKey && hasEventKey(p, refKey)) return false

  p.stars = Math.max(0, (p.stars || 0) + num)
  if (refKey) markEventKey(p, refKey)
  const reason = meta?.reason || (num > 0 ? (subject ? `${SUBJECT_LABELS[subject] || subject}学习奖励` : '学习奖励') : '星星支出')
  appendLedger(p, num, reason, refKey)

  if (num > 0) {
    if (!p.counters) p.counters = {}
    p.counters.totalStars = (p.counters.totalStars || 0) + num
    if (!meta?.skipPetExp) gainPetExp(Math.max(1, Math.round(num / 2)))
    if (meta?.skillTrack) addSkillPointInternal(p, meta.skillTrack, 1)
    else if (subject) addSkillPointInternal(p, subject, 1)
  }
  if (subject && p.dailyTasks[subject] !== undefined) {
    const prev = p.dailyTasks[subject]
    p.dailyTasks[subject] = prev + 1
    // 每完成 5 次学科练习里程碑，自动掉落 1 份对应学科食物（模块自带掉食物时可跳过）
    if (!meta?.skipFoodDrop && Math.floor(p.dailyTasks[subject] / 5) > Math.floor(prev / 5)) {
      const foodMap = { math: 'math_fruit', chinese: 'chinese_leaf', english: 'english_candy' }
      const foodLabel = { math: '🍎 数学小果', chinese: '🌿 语文嫩叶', english: '🍬 英语糖果' }
      const fCode = foodMap[subject]
      if (fCode && p.pet?.inventory && p.pet.inventory[fCode] !== undefined) {
        p.pet.inventory[fCode] += 1
        showToast(`🎁 掉落 1 份${foodLabel[subject]}，快去喂小步龙吧！`)
      }
    }
    if (prev < 5 && p.dailyTasks[subject] >= 5) {
      playCelebrateSound()
      launchConfetti()
      showToast(`🎉 今日${SUBJECT_LABELS[subject]}打卡完成！`)
    }
  }
  checkBadges()
  saveProfile()
  return true
}

/** 完成知识探索中心活动（按 explore:<id> 幂等防重） */
export function completeExploreItem(item) {
  const p = store.profile
  if (!p || !item?.id) return { ok: false, duplicate: false }
  const refKey = `explore:${item.id}`
  if (!Array.isArray(p.exploreDone)) p.exploreDone = []
  const alreadyDone = p.exploreDone.includes(item.id)
  if (!alreadyDone) p.exploreDone.push(item.id)
  const reward = Number(item.rewardStars) || 3
  const granted = rewardStars(reward, null, {
    refKey,
    reason: `知识探索：${item.title}`,
    skillTrack: item.skillTrack || 'science',
  })
  if (granted) {
    playCelebrateSound()
    launchConfetti()
    showToast(`🧭 探索完成！获得 +${reward}⭐`)
  }
  saveProfile()
  return { ok: true, duplicate: alreadyDone || !granted, reward: granted ? reward : 0 }
}

/** 收藏/取消收藏知识探索资源 */
export function toggleExploreFavorite(itemId) {
  const p = store.profile
  if (!p || !itemId) return false
  if (!Array.isArray(p.exploreFavorites)) p.exploreFavorites = []
  const idx = p.exploreFavorites.indexOf(itemId)
  if (idx >= 0) {
    p.exploreFavorites.splice(idx, 1)
    saveProfile()
    return false
  }
  p.exploreFavorites.push(itemId)
  saveProfile()
  return true
}

/** 记录一次数学互动卷单元/模拟卷成绩与掌握度 */
export function recordMathPaperResult(modeId, pct, stars = 0, totalQuestions = 0) {
  const p = store.profile
  if (!p || !modeId) return
  if (!p.mathPaperMastery || typeof p.mathPaperMastery !== 'object') p.mathPaperMastery = {}
  const prev = p.mathPaperMastery[modeId] || { bestPct: 0, bestStars: 0, attempts: 0, lastAt: '' }
  p.mathPaperMastery[modeId] = {
    bestPct: Math.max(Number(prev.bestPct) || 0, Math.max(0, Math.min(100, Number(pct) || 0))),
    bestStars: Math.max(Number(prev.bestStars) || 0, Math.max(0, Math.min(3, Number(stars) || 0))),
    attempts: (Number(prev.attempts) || 0) + 1,
    lastPct: Math.max(0, Math.min(100, Number(pct) || 0)),
    lastTotal: Number(totalQuestions) || 0,
    lastAt: new Date().toISOString(),
  }
  saveProfile()
}

/** 原子化星星兑换：提交为待家长审批状态（预扣星星 + 写入支出流水，不删历史） */
export function redeemStarItem(item) {
  const p = store.profile
  if (!p || !item) return { ok: false, reason: '未登录' }
  const cost = Math.max(1, Number(item.cost) || 0)
  if ((p.stars || 0) < cost) {
    return { ok: false, reason: '星星还不够哦，再去赚点星星吧' }
  }
  const refKey = `redeem:${Date.now()}:${item.name}`
  p.stars = Math.max(0, (p.stars || 0) - cost)
  appendLedger(p, -cost, `兑换申请（待确认）：${item.name}`, refKey)
  if (!Array.isArray(p.redeemHistory)) p.redeemHistory = []
  p.redeemHistory.unshift({
    id: refKey,
    name: item.name,
    cost,
    status: 'pending',
    time: new Date().toISOString().slice(0, 16).replace('T', ' '),
  })
  saveProfile()
  return { ok: true, id: refKey }
}

/** 家长确认兑换完成 */
export function approveRedeem(redeemId) {
  const p = store.profile
  if (!p || !Array.isArray(p.redeemHistory)) return false
  const rec = p.redeemHistory.find((r) => r.id === redeemId)
  if (!rec || rec.status !== 'pending') return false
  rec.status = 'approved'
  rec.handledAt = new Date().toISOString().slice(0, 16).replace('T', ' ')
  saveProfile()
  return true
}

/** 家长驳回或孩子取消待审批兑换：退回星星并写入独立反向流水（保留原记录） */
export function rejectRedeem(redeemId, reasonText = '家长驳回退星') {
  const p = store.profile
  if (!p || !Array.isArray(p.redeemHistory)) return false
  const rec = p.redeemHistory.find((r) => r.id === redeemId)
  if (!rec || rec.status !== 'pending') return false
  const refundKey = `refund:${redeemId}`
  if (hasEventKey(p, refundKey)) return false
  const cost = Math.max(0, Number(rec.cost) || 0)
  rec.status = 'rejected'
  rec.handledAt = new Date().toISOString().slice(0, 16).replace('T', ' ')
  p.stars = Math.max(0, (p.stars || 0) + cost)
  markEventKey(p, refundKey)
  appendLedger(p, cost, `${reasonText}：${rec.name}`, refundKey)
  saveProfile()
  return true
}

export function addWrongQuestion(item) {
  const p = store.profile
  if (!p) return
  if (!p.wrongQuestions) p.wrongQuestions = []
  const today = todayStr()
  const type = item.type || '错题'
  const subject = item.subject || (type.includes('数学') ? 'math' : type.includes('英语') ? 'english' : 'chinese')
  const existing = p.wrongQuestions.find((q) => q.prompt === item.prompt && q.answer === item.answer)
  if (existing) {
    existing.wrongCount = (existing.wrongCount || 1) + 1
    existing.lastWrongAt = today
    existing.review = { stage: 0, interval: 0, dueDate: today, mastered: false }
    saveProfile()
    return
  }
  p.wrongQuestions.unshift({
    id: Date.now() + Math.random(),
    createdAt: today,
    wrongCount: 1,
    ...item,
    subject,
    review: { stage: 0, interval: 0, dueDate: today, mastered: false },
  })
  saveProfile()
}

// -------------------------------------------------------------------------
// 游戏化：宠物经验、徽章、每日任务、错题复习间隔
// -------------------------------------------------------------------------
function gainPetExp(amount, moodDelta = 0) {
  const p = store.profile
  if (!p) return null
  const result = applyExpGain(p.pet || {}, amount, moodDelta)
  p.pet = result.nextState
  if (result.didEvolve) {
    store.petEvolutionStage = result.toStage
  } else if (result.didLevelUp) {
    showToast(`🎉 小步龙升到 Lv.${result.toLevel} 啦！`)
  }
  return result
}

/** 答题/交卷后统一触发：发放经验 + 掉落学科食物（math_fruit / chinese_leaf / english_candy） */
export function rewardPetFromActivity({ rawExp = 10, subject = null, moodDelta = 8 } = {}) {
  const p = store.profile
  if (!p) return null
  const result = gainPetExp(rawExp, moodDelta)
  if (!result) return null
  const foodMap = { math: 'math_fruit', chinese: 'chinese_leaf', english: 'english_candy' }
  const foodCode = foodMap[subject]
  if (foodCode && p.pet?.inventory && p.pet.inventory[foodCode] !== undefined) {
    p.pet.inventory[foodCode] += 1
  }
  checkBadges()
  saveProfile()
  return { ...result, droppedFood: foodCode || null }
}

export function clearPetEvolutionCelebration() {
  store.petEvolutionStage = null
}

/** 摸摸小步龙的头：每天首次心情 +5 */
export function petTouchHead() {
  const p = store.profile
  if (!p) return { moodGained: false }
  const today = todayStr()
  p.pet = normalizePetState(p.pet || {})
  let moodGained = false
  if (p.pet.lastPettedDate !== today) {
    p.pet.lastPettedDate = today
    p.pet.mood = Math.min(100, Math.max(40, p.pet.mood + 5))
    moodGained = true
  }
  p.pet.lastInteractAt = new Date().toISOString()
  saveProfile()
  return { moodGained, mood: p.pet.mood }
}

export function addPetExp(amount) {
  gainPetExp(amount)
  checkBadges()
  saveProfile()
}

/** 检查是否解锁新徽章（满足条件自动发放并提示） */
export function checkBadges() {
  const p = store.profile
  if (!p) return []
  if (!Array.isArray(p.badges)) p.badges = []
  const streak = calcStreak(p.historyDates || [], todayStr())
  const earned = newlyEarnedBadges(p, streak)
  if (!earned.length) return []
  const now = new Date().toISOString()
  for (const b of earned) p.badges.push({ id: b.id, time: now })
  showToast(`🏅 获得新徽章：${earned.map((b) => `${b.icon}${b.name}`).join('、')}`)
  if (earned.some((b) => ['streak3', 'streak7', 'stars_100', 'pet_lv3'].includes(b.id))) launchConfetti()
  saveProfile()
  return earned
}

/** 消灭一只错题怪兽（由成长宝库调用） */
export function noteMonsterDefeated() {
  const p = store.profile
  if (!p) return
  const extra = ensureDailyExtra(p)
  extra.monsters = (extra.monsters || 0) + 1
  if (!p.counters) p.counters = {}
  p.counters.monsters = (p.counters.monsters || 0) + 1
  gainPetExp(4)
  checkBadges()
  saveProfile()
}

/** 记录一次错题复习结果：答对按间隔重复延后复习日期，答错回到今天重新复习 */
export function applyReviewResult(wrongId, isRight) {
  const p = store.profile
  if (!p || !Array.isArray(p.wrongQuestions)) return
  const q = p.wrongQuestions.find((x) => x.id === wrongId)
  if (!q) return
  const today = todayStr()
  if (!q.review) q.review = { stage: 0, interval: 0, dueDate: today, mastered: false }
  if (isRight) {
    const stage = (q.review.stage || 0) + 1
    const interval = [1, 3, 7, 15][Math.min(stage - 1, 3)]
    q.review = { stage, interval, dueDate: addDaysStr(today, interval), mastered: stage >= 4 }
    if (!p.counters) p.counters = {}
    p.counters.reviews = (p.counters.reviews || 0) + 1
    gainPetExp(1)
  } else {
    q.review = { stage: 0, interval: 0, dueDate: today, mastered: false }
    q.wrongCount = (q.wrongCount || 1) + 1
  }
  checkBadges()
  saveProfile()
}

/** 记录每日一练完成情况（奖励与宠物经验在组件里按答对题数发放） */
export function recordDailyPractice(correct, total) {
  const p = store.profile
  if (!p) return
  const today = todayStr()
  if (!p.dailyPractice) p.dailyPractice = {}
  const firstTimeToday = !p.dailyPractice[today]?.completed
  p.dailyPractice[today] = { completed: true, correct, total, time: new Date().toISOString() }
  const keys = Object.keys(p.dailyPractice).sort()
  while (keys.length > 30) delete p.dailyPractice[keys.shift()]
  const extra = ensureDailyExtra(p)
  extra.practice = true
  if (!p.counters) p.counters = {}
  if (firstTimeToday) {
    p.counters.practiceDone = (p.counters.practiceDone || 0) + 1
    gainPetExp(6)
  }
  checkBadges()
  saveProfile()
}

/** 领取每日任务奖励 */
export function claimQuest(id) {
  const p = store.profile
  if (!p) return false
  const quest = dailyQuests.value.find((q) => q.id === id)
  if (!quest || !quest.done || quest.claimed) return false
  const today = todayStr()
  if (!p.claimedQuests || p.claimedQuests.date !== today) p.claimedQuests = { date: today, ids: [] }
  const refKey = `quest:${today}:${id}`
  if (!p.claimedQuests.ids.includes(id)) p.claimedQuests.ids.push(id)
  if (!hasEventKey(p, refKey)) {
    p.stars = Math.max(0, (p.stars || 0) + quest.reward)
    markEventKey(p, refKey)
    appendLedger(p, quest.reward, `每日任务：${quest.name}`, refKey)
    if (!p.counters) p.counters = {}
    p.counters.totalStars = (p.counters.totalStars || 0) + quest.reward
    gainPetExp(Math.max(1, Math.round(quest.reward / 2)))
  }
  playCelebrateSound()
  launchConfetti()
  showToast(`🎁 领取成功：+${quest.reward}⭐`)
  checkBadges()
  saveProfile()
  return true
}

/** 喂养小步龙：支持传入指定食物 code；未传参时优先消耗背包第一份食物，否则使用每日免费喂食 */
export function feedPet(foodCode = null) {
  const p = store.profile
  if (!p) return { ok: false, reason: '未登录' }
  const today = todayStr()
  p.pet = normalizePetState(p.pet || {})
  const avail = foodCode
    ? PET_FOOD_DEFS.find((f) => f.code === foodCode && (p.pet.inventory?.[f.code] || 0) > 0)
    : PET_FOOD_DEFS.find((f) => (p.pet.inventory?.[f.code] || 0) > 0)
  if (avail) {
    p.pet.inventory[avail.code] -= 1
    const res = gainPetExp(avail.exp, avail.mood)
    checkBadges()
    saveProfile()
    return { ok: true, mode: 'food', food: avail, expGained: res?.expGained || avail.exp, moodBonus: !!res?.moodBonusApplied }
  }
  if (foodCode) {
    return { ok: false, reason: '这个食物用完啦，再去学习赢一点吧' }
  }
  if (p.pet.lastFedDate === today) {
    return { ok: false, reason: '今天已经喂过啦，去做题赢小果吧' }
  }
  p.pet.lastFedDate = today
  const res = gainPetExp(15, 10)
  checkBadges()
  saveProfile()
  return { ok: true, mode: 'free', expGained: res?.expGained || 15, moodBonus: !!res?.moodBonusApplied }
}

/** 家庭 / 本机多账号与多孩子排行榜（按星星数排序） */
export function getFamilyLeaderboard() {
  const accounts = getLocalAccounts()
  const map = new Map()
  const today = todayStr()

  for (const [username, acc] of Object.entries(accounts)) {
    const children = acc?.children && typeof acc.children === 'object' ? Object.values(acc.children) : []
    if (children.length) {
      for (const prof of children) {
        if (!prof) continue
        const cid = prof.childId || 'default'
        const key = `${username}::${cid}`
        map.set(key, {
          username: key,
          nickname: `${prof.avatar || '🦁'} ${prof.nickname || username}`,
          stars: prof.stars || 0,
          streak: calcStreak(prof.historyDates || [], today),
        })
      }
    } else if (acc?.profile) {
      const prof = acc.profile
      const cid = prof.childId || 'default'
      const key = `${username}::${cid}`
      map.set(key, {
        username: key,
        nickname: `${prof.avatar || '🦁'} ${prof.nickname || username}`,
        stars: prof.stars || 0,
        streak: calcStreak(prof.historyDates || [], today),
      })
    }
  }

  if (store.session && Array.isArray(store.childrenList)) {
    for (const c of store.childrenList) {
      const key = `${store.session.username}::${c.id}`
      if (!map.has(key)) {
        map.set(key, {
          username: key,
          nickname: `${c.avatar || '🦁'} ${c.nickname || store.session.username}`,
          stars: c.stars || 0,
          streak: 0,
        })
      }
    }
  }

  if (store.session && store.profile) {
    const cur = store.profile
    const key = `${store.session.username}::${cur.childId || 'default'}`
    map.set(key, {
      username: key,
      nickname: `${cur.avatar || '🦁'} ${cur.nickname || store.session.username}`,
      stars: cur.stars || 0,
      streak: calcStreak(cur.historyDates || [], today),
    })
  }
  return [...map.values()].sort((a, b) => b.stars - a.stars || b.streak - a.streak).slice(0, 8)
}

// -------------------------------------------------------------------------
// 家长后台动作
// -------------------------------------------------------------------------
export function saveParentSettings({ nickname, gradeTerm, eyeLimitMin, avatar }) {
  const p = store.profile
  if (!p) return false
  const changed = gradeTerm !== p.gradeTerm
  p.nickname = (nickname || '').trim() || '乐乐'
  if (avatar) p.avatar = avatar
  p.gradeTerm = gradeTerm
  p.eyeLimitMin = Math.max(1, Math.min(60, parseInt(eyeLimitMin, 10) || 15))
  saveProfile()
  return changed
}

/** 升年级时清理已掌握的旧错题，保持错题怪兽列表清爽 */
export function archiveMasteredWrongQuestions() {
  const p = store.profile
  if (!p) return 0
  const before = (p.wrongQuestions || []).length
  p.wrongQuestions = (p.wrongQuestions || []).filter((q) => !q?.review?.mastered)
  const removed = before - p.wrongQuestions.length
  if (removed > 0) saveProfile()
  return removed
}

export function parentAdjustStars(delta) {
  const p = store.profile
  if (!p) return
  const num = Number(delta) || 0
  if (num === 0) return
  const before = Number(p.stars) || 0
  const after = Math.max(0, before + num)
  const actualDelta = after - before
  p.stars = after
  appendLedger(p, actualDelta, actualDelta > 0 ? '家长手动奖励星星' : '家长手动调整扣减', `parent_adjust:${Date.now()}`)
  saveProfile()
}

export function addCustomDictation(lines) {
  const p = store.profile
  if (!p) return 0
  const words = lines.map((s) => s.trim()).filter(Boolean)
  if (!words.length) return 0
  if (!p.customCurriculum) p.customCurriculum = {}
  const base = store.remoteTerms?.[p.gradeTerm] || DEFAULT_CURRICULUM[p.gradeTerm]
  const prev = extractCustomOverlay(p.customCurriculum[p.gradeTerm], base) || { _overlay: true, dictation: [], english: [] }
  prev.dictation = Array.from(new Set([...prev.dictation, ...words]))
  p.customCurriculum[p.gradeTerm] = prev
  saveProfile()
  return words.length
}

export function addCustomEnglish(pairs) {
  const p = store.profile
  if (!p) return 0
  const valid = pairs.filter((x) => x.word && x.cn)
  if (!valid.length) return 0
  if (!p.customCurriculum) p.customCurriculum = {}
  const base = store.remoteTerms?.[p.gradeTerm] || DEFAULT_CURRICULUM[p.gradeTerm]
  const prev = extractCustomOverlay(p.customCurriculum[p.gradeTerm], base) || { _overlay: true, dictation: [], english: [] }
  const known = new Set(prev.english.map((w) => w.word.toLowerCase()))
  valid.forEach(({ word, cn }) => {
    const cleanWord = String(word).trim()
    const cleanCn = String(cn).trim()
    if (!cleanWord || !cleanCn || known.has(cleanWord.toLowerCase())) return
    known.add(cleanWord.toLowerCase())
    prev.english.push({ word: cleanWord, cn: cleanCn, emoji: '🌟' })
  })
  p.customCurriculum[p.gradeTerm] = prev
  saveProfile()
  return valid.length
}

export function saveServerSettings(pbUrl, audioUrl) {
  const cleanPb = pb.setServerUrl(pbUrl)
  store.pbUrl = cleanPb
  setAudioBaseUrl(audioUrl)
  store.audioUrl = (audioUrl || '').trim()
}

export function restoreProfile(data) {
  if (!store.session) return false
  if (!data || typeof data.stars !== 'number') return false
  const base = createEmptyProfile(store.session.username)
  store.profile = normalizeProfile(base, { ...data, onboarded: true })
  saveProfile()
  return true
}

export function backupProfileJson() {
  return JSON.stringify(store.profile)
}
