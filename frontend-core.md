This file is a merged representation of a subset of the codebase, containing files not matching ignore patterns, combined into a single document by Repomix.

# File Summary

## Purpose
This file contains a packed representation of a subset of the repository's contents that is considered the most important context.
It is designed to be easily consumable by AI systems for analysis, code review,
or other automated processes.

## File Format
The content is organized as follows:
1. This summary section
2. Repository information
3. Directory structure
4. Repository files (if enabled)
5. Multiple file entries, each consisting of:
  a. A header with the file path (## File: path/to/file)
  b. The full contents of the file in a code block

## Usage Guidelines
- This file should be treated as read-only. Any changes should be made to the
  original repository files, not this packed version.
- When processing this file, use the file path to distinguish
  between different files in the repository.
- Be aware that this file may contain sensitive information. Handle it with
  the same level of security as you would the original repository.

## Notes
- Some files may have been excluded based on .gitignore rules and Repomix's configuration
- Binary files are not included in this packed representation. Please refer to the Repository Structure section for a complete list of file paths, including binary files
- Files matching these patterns are excluded: **/data/poems/**, **/data/terms/**, **/data/poemCatalog.js, **/data/poemNotes.js, **/data/englishBank.js
- Files matching patterns in .gitignore are excluded
- Files matching default ignore patterns are excluded
- Files are sorted by Git change count (files with more changes are at the bottom)

# Directory Structure
```
api/
  contentSync.js
  pb.js
components/
  math-paper/
    BraceEquationSVG.vue
    ClockSVG.vue
    CounterSVG.vue
    IsometricCubesSVG.vue
    MatchPairsBoard.vue
    MathKeypad.vue
    NumberBondSVG.vue
    RubyText.vue
    SceneVisuals.vue
    SpriteDefs.vue
  pet/
    EvolutionCelebrationModal.vue
    EvolutionGalleryModal.vue
    petAnimations.css
    PetStatusCard.vue
  AppHeader.vue
  AppModal.vue
  AppNav.vue
  AuthView.vue
  ChallengeModule.vue
  ChineseFunModule.vue
  ChineseModule.vue
  DailyHub.vue
  EnglishDialogModule.vue
  EnglishModule.vue
  EnglishVocabBank.vue
  ExploreModule.vue
  EyeLockModal.vue
  FocusModule.vue
  GrowthCenter.vue
  MathBrainModule.vue
  MathInteractive.vue
  MathModule.vue
  MathPaperModule.vue
  OnboardingView.vue
  ParentDashboard.vue
  PhonicsLab.vue
  PinyinLab.vue
  StudyHub.vue
  ToastHost.vue
  VaultModule.vue
composables/
  useVoiceRecorder.js
data/
  curriculum.js
  exploreCatalog.js
  textbookToc.js
store/
  app.js
  profileUtils.js
  ui.js
utils/
  audio.js
  challenge.js
  daily.js
  game.js
  kvStore.js
  mathPaper.js
  mathPaperHigher.js
  petEngine.js
  recordingStore.js
App.vue
main.js
style.css
```

# Files

## File: api/contentSync.js
```javascript
// =========================================================================
// 内容自动同步（P0/P1 客户端部分）
// - 启动 / 联网 / 定时 / 回到前台时拉取 /manage-api/sync/manifest
// - 按学段 hash 比对，只增量拉取发生变化的学段（/manage-api/sync/terms/:id）
// - 大体积题库与内容包写入 IndexedDB（kvStore），避免撑爆 localStorage 5MB 配额；
//   同时自动兼容迁移旧版 localStorage 缓存
// - 支持灰度发布（rolloutPercent）：设备 hash 落在灰度比例内才更新
// =========================================================================
import { kvGet, kvSet } from '../utils/kvStore.js'

const TERMS_KEY = 'xiaobu_v2_content_terms'
const META_KEY = 'xiaobu_v2_content_meta'
const PACKS_KEY = 'xiaobu_v2_packs_cache'
const DEVICE_KEY = 'xiaobu_v2_device_id'

let memoryTermsCache = null

export function isRemoteEnabled() {
  return typeof window !== 'undefined' && (window.__XIAOBU_REMOTE_API__ === true || import.meta.env.DEV)
}

function safeGet(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSet(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {}
}

function deviceBucket() {
  try {
    let id = localStorage.getItem(DEVICE_KEY)
    if (!id) {
      id = `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
      localStorage.setItem(DEVICE_KEY, id)
    }
    let h = 2166136261 >>> 0
    for (let i = 0; i < id.length; i++) {
      h ^= id.charCodeAt(i)
      h = Math.imul(h, 16777619)
    }
    return (h >>> 0) % 100
  } catch {
    return 0
  }
}

/** 同步读取内存或旧 localStorage 缓存（启动瞬间立即可用） */
export function readTermsCache() {
  let terms = memoryTermsCache
  let meta = null
  if (!terms) {
    try {
      const raw = safeGet(TERMS_KEY)
      if (raw) terms = JSON.parse(raw)
    } catch {}
  }
  try {
    const raw = safeGet(META_KEY)
    if (raw) meta = JSON.parse(raw)
  } catch {}
  return { terms: terms && typeof terms === 'object' ? terms : null, meta }
}

/** 异步从 IndexedDB 读取完整题库缓存（并自动清理旧 localStorage 占位） */
export async function readTermsCacheAsync() {
  let meta = null
  try {
    const raw = safeGet(META_KEY)
    if (raw) meta = JSON.parse(raw)
  } catch {}
  if (memoryTermsCache && typeof memoryTermsCache === 'object') {
    return { terms: memoryTermsCache, meta }
  }
  let terms = await kvGet(TERMS_KEY)
  if (!terms || typeof terms !== 'object') {
    // 兼容迁移旧版 localStorage 缓存
    try {
      const raw = safeGet(TERMS_KEY)
      if (raw) {
        terms = JSON.parse(raw)
        if (terms && typeof terms === 'object') {
          await kvSet(TERMS_KEY, terms)
          try {
            localStorage.removeItem(TERMS_KEY)
          } catch {}
        }
      }
    } catch {}
  }
  if (terms && typeof terms === 'object') {
    memoryTermsCache = terms
    return { terms, meta }
  }
  return { terms: null, meta }
}

async function writeTermsCache(terms, meta) {
  memoryTermsCache = terms
  try {
    await kvSet(TERMS_KEY, terms)
    // 成功写入 IndexedDB 后移除旧 localStorage 大对象，释放配额
    if (typeof indexedDB !== 'undefined') {
      try {
        localStorage.removeItem(TERMS_KEY)
      } catch {}
    }
  } catch {}
  try {
    safeSet(META_KEY, JSON.stringify(meta))
  } catch {}
}

export function readPacksCache(termId, date) {
  try {
    const raw = safeGet(PACKS_KEY)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (!data || data.termId !== termId || data.date !== date) return null
    return data
  } catch {
    return null
  }
}

function writePacksCache(termId, date, payload) {
  try {
    safeSet(PACKS_KEY, JSON.stringify({ termId, date, ...payload }))
  } catch {}
}

async function fetchJson(url, timeoutMs = 5000) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' }, cache: 'no-store' })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}

export async function fetchManifest() {
  return fetchJson('/manage-api/sync/manifest')
}

/**
 * 同步题库内容：
 * - 无变化：直接返回本地缓存
 * - 有变化：按学段增量拉取；变化过多或首次同步则拉取全量
 */
export async function syncContent() {
  if (!isRemoteEnabled()) return { updated: false, terms: null, meta: null, manifest: null, hadPrevious: false, changedCount: 0, reason: 'disabled' }

  const manifest = await fetchManifest()
  const cache = await readTermsCacheAsync()
  const localHashes = cache.meta?.termHashes || {}
  const needFull = !cache.terms || !Object.keys(cache.terms).length
  const manifestTerms = manifest?.terms || {}
  const changedIds = Object.keys(manifestTerms).filter((id) => needFull || localHashes[id] !== manifestTerms[id]?.hash)
  const revisionChanged = !cache.meta || cache.meta.revision !== manifest.revision

  if (!changedIds.length && !revisionChanged && cache.terms) {
    return { updated: false, terms: cache.terms, meta: cache.meta, manifest, hadPrevious: true, changedCount: 0 }
  }

  // 灰度发布：未命中灰度的设备继续使用本地缓存
  const pct = Number(manifest?.rolloutPercent ?? 100)
  if (cache.meta && cache.terms && pct < 100 && deviceBucket() >= pct) {
    return { updated: false, terms: cache.terms, meta: cache.meta, manifest, hadPrevious: true, changedCount: 0, reason: 'rollout' }
  }

  let nextTerms = { ...(cache.terms || {}) }
  let changedCount = 0

  if (needFull || changedIds.length > 2) {
    const full = await fetchJson('/manage-api/curriculum')
    if (!full || !full.terms || typeof full.terms !== 'object') throw new Error('题库数据格式异常')
    nextTerms = full.terms
    changedCount = Object.keys(full.terms).length
  } else if (changedIds.length) {
    const results = await Promise.all(
      changedIds.map((id) =>
        fetchJson(`/manage-api/sync/terms/${encodeURIComponent(id)}`)
          .then((r) => ({ id, r }))
          .catch(() => null),
      ),
    )
    const failed = results.filter((x) => !x || !x.r?.term)
    if (failed.length) {
      const full = await fetchJson('/manage-api/curriculum')
      if (!full?.terms) throw new Error('题库数据格式异常')
      nextTerms = full.terms
      changedCount = Object.keys(full.terms).length
    } else {
      for (const { id, r } of results) {
        nextTerms[id] = r.term
        changedCount++
      }
    }
  }

  const termHashes = {}
  for (const [id, info] of Object.entries(manifestTerms)) termHashes[id] = info?.hash || ''
  const meta = {
    revision: manifest.revision,
    updatedAt: manifest.updatedAt,
    termHashes,
    packsHash: manifest?.packs?.hash || '',
    packsRevision: manifest?.packs?.revision ?? null,
    fetchedAt: new Date().toISOString(),
  }
  await writeTermsCache(nextTerms, meta)
  return { updated: true, terms: nextTerms, meta, manifest, hadPrevious: !needFull, changedCount }
}

/** 拉取某学段当天已发布的每日一练 / 本周专题；失败时回退本地缓存 */
export async function syncPacks(termId, date) {
  if (!isRemoteEnabled()) return null
  try {
    const data = await fetchJson(`/manage-api/packs?termId=${encodeURIComponent(termId)}&date=${encodeURIComponent(date)}`)
    if (!data) return null
    const payload = {
      revision: data.revision ?? null,
      date: data.date || date,
      daily: data.daily || null,
      weekly: data.weekly || null,
      fetchedAt: new Date().toISOString(),
    }
    writePacksCache(termId, date, payload)
    return payload
  } catch {
    return null
  }
}
```

## File: api/pb.js
```javascript
// =========================================================================
// src/api/pb.js —— PocketBase SDK 封装
// 职责：服务器配置、登录/注册、Token 持久化、孩子档案云端读写、
//       离线同步队列（防竞态丢失更新 + 消除 N+1 批量增量同步）
// =========================================================================
import PocketBase from 'pocketbase'

const PB_URL_KEY = 'xiaobu_v2_pb_url'
const QUEUE_KEY = 'xiaobu_v2_sync_queue'
const CHILD_KEY_PREFIX = 'xiaobu_v2_pb_child_'

let pb = null
let flushing = false
// 记录已推送的奖励签名，避免每次答题重复同步商城配置
const lastRewardsHashByUser = new Map()

// -------------------------------------------------------------------------
// 服务器配置
// -------------------------------------------------------------------------
export function getServerUrl() {
  try {
    return (localStorage.getItem(PB_URL_KEY) || '').trim().replace(/\/+$/, '')
  } catch {
    return ''
  }
}

export function setServerUrl(url) {
  const clean = (url || '').trim().replace(/\/+$/, '')
  try {
    localStorage.setItem(PB_URL_KEY, clean)
  } catch {}
  if (pb) pb.baseURL = clean || undefined
  return clean
}

function getPb() {
  if (!pb) {
    const url = getServerUrl()
    pb = new PocketBase(url || undefined)
    pb.autoCancellation(false)
  }
  if (pb.baseURL !== (getServerUrl() || undefined)) {
    pb.baseURL = getServerUrl() || undefined
  }
  return pb
}

// -------------------------------------------------------------------------
// 认证（Token 由 SDK 的 authStore 自动持久化到 localStorage）
// -------------------------------------------------------------------------
export function getAuthRecord() {
  if (!pb) return null
  return pb.authStore.record || pb.authStore.model || null
}

export function getUserId() {
  const rec = getAuthRecord()
  return rec ? rec.id : ''
}

export function isCloudAuthed() {
  if (!getServerUrl()) return false
  const client = getPb()
  return client.authStore.isValid && !!getUserId()
}

export function logoutCloud() {
  lastRewardsHashByUser.clear()
  if (pb) pb.authStore.clear()
}

/** 注册家长账号（users 集合，邮箱 + 密码） */
export async function registerAccount(email, password) {
  const client = getPb()
  return client.collection('users').create({
    email,
    password,
    passwordConfirm: password,
  })
}

/** 登录并持久化 Token，返回用户 id */
export async function loginAccount(identity, password) {
  const client = getPb()
  const res = await client.collection('users').authWithPassword(identity, password)
  return (res.record || res.model || {}).id || ''
}

/** 将云端错误翻译为简洁中文提示 */
export function describePbError(err) {
  if (!err) return '未知错误'
  if (err.status === 0) return '无法连接服务器（请检查网络或地址）'
  if (err.status === 400) {
    const data = err?.response?.data || {}
    if (data.email?.code === 'validation_not_unique') return '该邮箱已注册，请直接登录'
    if (data.password?.code === 'validation_length_out_of_range') return '密码长度不符合要求（至少 8 位）'
    if (data.email?.code === 'validation_is_email') return '请输入正确的邮箱格式'
    if (data.identity) return '账号或密码错误'
    return '填写信息有误，请检查后重试'
  }
  if (err.status === 401 || err.status === 403) return '账号或密码错误'
  return err?.response?.message || err?.message || '请求失败'
}

// -------------------------------------------------------------------------
// 孩子档案（children 集合）云端读写
// -------------------------------------------------------------------------
function childCacheKey(userId) {
  return CHILD_KEY_PREFIX + userId
}

function buildChildPayload(profile) {
  return {
    parent_id: getUserId(),
    name: profile.nickname || '乐乐',
    grade_term: profile.gradeTerm || 'g1_s1',
    stars: profile.stars || 0,
    daily_limit_min: profile.eyeLimitMin || 15,
    state: JSON.parse(JSON.stringify(profile)),
  }
}

export function setActiveChildId(childId) {
  const userId = getUserId()
  if (!userId || !childId) return
  try {
    localStorage.setItem(childCacheKey(userId), childId)
  } catch {}
}

export function getActiveChildId() {
  const userId = getUserId()
  if (!userId) return ''
  try {
    return localStorage.getItem(childCacheKey(userId)) || ''
  } catch {
    return ''
  }
}

/** 列出当前登录家长账号下的所有孩子档案 */
export async function listChildren() {
  const client = getPb()
  const userId = getUserId()
  if (!userId) return []
  const list = await client.collection('children').getFullList({
    filter: client.filter('parent_id = {:uid}', { uid: userId }),
    sort: 'created',
  })
  return list.map((rec) => ({
    id: rec.id,
    nickname: rec.state?.nickname || rec.name || '小朋友',
    avatar: rec.state?.avatar || '🦁',
    gradeTerm: rec.state?.gradeTerm || rec.grade_term || 'g1_s1',
    stars: rec.state?.stars ?? rec.stars ?? 0,
    state: rec.state || null,
  }))
}

/** 拉取当前登录家长的指定（或当前缓存/第一个）孩子档案 */
export async function loadChildState(preferredChildId = '') {
  const userId = getUserId()
  if (!userId) return { childId: null, state: null, children: [] }
  const children = await listChildren()
  if (!children.length) return { childId: null, state: null, children: [] }
  const targetId = preferredChildId || getActiveChildId()
  const rec = (targetId && children.find((c) => c.id === targetId)) || children[0]
  setActiveChildId(rec.id)
  return { childId: rec.id, state: rec.state || null, children }
}

/** 新建孩子档案并设为当前激活 */
export async function createChild(profile) {
  const client = getPb()
  const userId = getUserId()
  if (!userId) throw new Error('未登录云端账号')
  const payload = buildChildPayload(profile)
  const created = await client.collection('children').create(payload)
  setActiveChildId(created.id)
  return { id: created.id, state: created.state || payload.state }
}

/** 保存孩子档案：优先使用显式 childId，其次缓存 childId，否则查找 / 新建 */
export async function saveChildState(profile, explicitChildId = '') {
  const client = getPb()
  const userId = getUserId()
  if (!userId) throw new Error('未登录云端账号')
  const payload = buildChildPayload(profile)
  let childId = explicitChildId || profile?.childId || getActiveChildId()

  if (childId) {
    try {
      await client.collection('children').update(childId, payload)
      setActiveChildId(childId)
      return childId
    } catch (e) {
      if (e?.status !== 404) throw e
      childId = ''
    }
  }
  try {
    const { childId: existing } = await loadChildState()
    if (existing) {
      await client.collection('children').update(existing, payload)
      return existing
    }
  } catch {}
  const created = await client.collection('children').create(payload)
  setActiveChildId(created.id)
  return created.id
}

const SUBJECT_LABEL = { math: '数学', chinese: '语文', english: '英语' }

/** 限制最大并发数执行异步任务 */
async function runWithConcurrency(tasks, limit = 4) {
  const results = []
  let idx = 0
  async function worker() {
    while (idx < tasks.length) {
      const current = idx++
      try {
        results[current] = await tasks[current]()
      } catch {
        results[current] = null
      }
    }
  }
  const workers = Array.from({ length: Math.min(limit, tasks.length) }, () => worker())
  await Promise.all(workers)
  return results
}

/**
 * 将本地按天累计的做题记录同步到 records 集合：
 * - 先 1 次 getFullList 拉取近 14 天已有记录，消除 N+1 查询风暴
 * - 比对内容后仅对新增或变更的条目并发 upsert（并发上限 4）
 */
export async function pushDailyRecords(profile, childId) {
  if (!childId) return
  const client = getPb()
  const daily = profile.dailyRecords || {}
  const dates = Object.keys(daily).sort().slice(-14)
  if (!dates.length) return

  const minDate = dates[0]
  let existingMap = new Map()
  try {
    const existingList = await client.collection('records').getFullList({
      filter: client.filter('child_id = {:cid} && date >= {:minDate}', { cid: childId, minDate }),
    })
    for (const rec of existingList) {
      existingMap.set(`${rec.date}::${rec.subject}`, rec)
    }
  } catch {
    existingMap = new Map()
  }

  const mistakesBySubject = {}
  for (const subject of ['math', 'chinese', 'english']) {
    mistakesBySubject[subject] = (profile.wrongQuestions || [])
      .filter((q) => String(q.type || '').startsWith(SUBJECT_LABEL[subject]))
      .slice(0, 10)
      .map((q) => ({ type: q.type, prompt: q.prompt, answer: q.answer }))
  }

  const tasks = []
  for (const date of dates) {
    const day = daily[date] || {}
    for (const subject of ['math', 'chinese', 'english']) {
      const stat = day[subject]
      if (!stat || (!stat.correct_count && !stat.wrong_count)) continue
      const correctCount = stat.correct_count || 0
      const wrongCount = stat.wrong_count || 0
      const mistakes = mistakesBySubject[subject]
      const existing = existingMap.get(`${date}::${subject}`)

      // 未发生变化则跳过，大幅减少无效写请求
      if (
        existing &&
        Number(existing.correct_count || 0) === correctCount &&
        Number(existing.wrong_count || 0) === wrongCount &&
        JSON.stringify(existing.mistakes || []) === JSON.stringify(mistakes)
      ) {
        continue
      }

      const payload = {
        child_id: childId,
        date,
        subject,
        correct_count: correctCount,
        wrong_count: wrongCount,
        mistakes,
      }
      tasks.push(() =>
        existing
          ? client.collection('records').update(existing.id, payload)
          : client.collection('records').create(payload),
      )
    }
  }

  if (tasks.length) {
    await runWithConcurrency(tasks, 4)
  }
}

/**
 * 同步积分商城配置到 rewards 集合：
 * - 对比上次推送签名，未变化则跳过
 * - 1 次 getFullList 拉取已有条目，仅 upsert 变更项
 */
export async function pushRewards(profile) {
  const client = getPb()
  const userId = getUserId()
  if (!userId) return
  const shopItems = profile.shopItems || []
  const history = (profile.redeemHistory || []).slice(0, 50)
  const signature = JSON.stringify({ shopItems, history })
  if (lastRewardsHashByUser.get(userId) === signature) return

  let existingMap = new Map()
  try {
    const existingList = await client.collection('rewards').getFullList({
      filter: client.filter('parent_id = {:uid}', { uid: userId }),
    })
    for (const rec of existingList) existingMap.set(rec.title, rec)
  } catch {}

  const tasks = []
  for (let i = 0; i < shopItems.length; i++) {
    const item = shopItems[i]
    const existing = existingMap.get(item.name)
    // 仅在第一条奖励记录上附带完整兑换历史，其余保留自身历史避免 N 倍冗余写入
    const payload = {
      parent_id: userId,
      title: item.name,
      cost: item.cost,
      redeemed_history: i === 0 ? history : existing?.redeemed_history || [],
    }
    if (
      existing &&
      Number(existing.cost) === Number(payload.cost) &&
      JSON.stringify(existing.redeemed_history || []) === JSON.stringify(payload.redeemed_history)
    ) {
      continue
    }
    tasks.push(() =>
      existing
        ? client.collection('rewards').update(existing.id, payload)
        : client.collection('rewards').create(payload),
    )
  }

  if (tasks.length) {
    await runWithConcurrency(tasks, 4)
  }
  lastRewardsHashByUser.set(userId, signature)
}

// -------------------------------------------------------------------------
// 离线同步队列（防竞态丢失更新）
// 队列元素：{ type: 'save_state', childId, profile, ts }
// -------------------------------------------------------------------------
export function readQueue() {
  try {
    const q = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]')
    return Array.isArray(q) ? q : []
  } catch {
    return []
  }
}

function writeQueue(queue) {
  try {
    if (!queue.length) localStorage.removeItem(QUEUE_KEY)
    else localStorage.setItem(QUEUE_KEY, JSON.stringify(queue))
  } catch {}
}

export function enqueueSnapshot(profile) {
  const cid = profile?.childId || getActiveChildId() || 'default'
  const queue = readQueue().filter((op) => !(op.type === 'save_state' && (op.childId || 'default') === cid))
  queue.push({
    type: 'save_state',
    childId: cid,
    profile: JSON.parse(JSON.stringify(profile)),
    ts: Date.now(),
  })
  writeQueue(queue)
  return queue.length
}

/** 清空队列（退出登录 / 切换账号时调用） */
export function clearQueue() {
  writeQueue([])
}

/**
 * 消费指定已处理的快照：重新读取最新队列，仅移除 ts <= processedOp.ts 的同 childId 条目，
 * 避免在异步上传期间新入队的快照被旧数组覆盖丢失。
 */
export function ackQueueOp(processedOp) {
  const latest = readQueue()
  const next = latest.filter((op) => {
    if (op.type !== processedOp.type) return true
    if ((op.childId || 'default') !== (processedOp.childId || 'default')) return true
    return Number(op.ts || 0) > Number(processedOp.ts || 0)
  })
  writeQueue(next)
  return next
}

async function processOp(op) {
  if (op.type === 'save_state') {
    const childId = await saveChildState(op.profile, op.childId || '')
    await pushDailyRecords(op.profile, childId)
    await pushRewards(op.profile)
  }
}

/**
 * 回放离线队列。成功返回 { ok: true, remaining: 0 }；
 * 失败时保留未处理的操作返回 { ok: false, remaining, error }
 */
export async function flushQueue(customProcessor = null) {
  if (flushing) return { ok: false, remaining: readQueue().length, error: '正在同步中' }
  if (!customProcessor) {
    if (!getServerUrl()) return { ok: false, remaining: readQueue().length, error: '未配置服务器' }
    if (!isCloudAuthed()) return { ok: false, remaining: readQueue().length, error: '云端登录已过期' }
  }
  flushing = true
  const runner = customProcessor || processOp
  try {
    let guard = 0
    while (guard < 50) {
      guard++
      const queue = readQueue()
      if (!queue.length) break
      const current = queue[0]
      await runner(current)
      ackQueueOp(current)
    }
    return { ok: true, remaining: readQueue().length }
  } catch (err) {
    return { ok: false, remaining: readQueue().length, error: describePbError(err) }
  } finally {
    flushing = false
  }
}
```

## File: components/math-paper/BraceEquationSVG.vue
```vue
<template>
  <svg :viewBox="`0 0 ${vbWidth} ${vbHeight}`" class="w-full max-w-[440px] mx-auto h-auto select-none">
    <!-- 左组图标 -->
    <g>
      <rect
        v-if="mode === 'sub_part' && leftLabel"
        x="10"
        y="12"
        :width="leftBoxW"
        :height="boxH"
        rx="14"
        fill="#FEF3C7"
        fill-opacity="0.5"
        stroke="#D97706"
        stroke-width="2"
        stroke-dasharray="6 4"
      />
      <g v-for="(pt, idx) in leftPoints" :key="'L' + idx">
        <use :href="iconHref" :x="pt.x" :y="pt.y" width="34" height="34" />
      </g>
      <text
        v-if="leftLabel"
        :x="10 + leftBoxW / 2"
        :y="12 + boxH + 18"
        text-anchor="middle"
        font-size="16"
        font-weight="800"
        fill="#B45309"
      >
        {{ leftLabel }}
      </text>
    </g>

    <!-- 右组图标 -->
    <g v-if="rightCount > 0">
      <rect
        v-if="mode === 'sub_part'"
        :x="rightStartX - 6"
        y="12"
        :width="rightBoxW + 12"
        :height="boxH"
        rx="14"
        fill="#E0F2FE"
        fill-opacity="0.85"
        stroke="#0284C7"
        stroke-width="2.5"
        stroke-dasharray="6 4"
      />
      <!-- sub_part（求部分）隐藏右组图标，防止数图泄题且避免与 ?个 重叠 -->
      <template v-if="mode !== 'sub_part'">
        <g v-for="(pt, idx) in rightPoints" :key="'R' + idx">
          <use :href="iconHref" :x="pt.x" :y="pt.y" width="34" height="34" :opacity="mode === 'sub_cross' ? 0.55 : 1" />
          <!-- 划掉减法红斜线 -->
          <line
            v-if="mode === 'sub_cross'"
            :x1="pt.x + 4"
            :y1="pt.y + 30"
            :x2="pt.x + 30"
            :y2="pt.y + 4"
            stroke="#DC2626"
            stroke-width="3.5"
            stroke-linecap="round"
          />
        </g>
      </template>
      <text
        v-if="rightLabel"
        :x="rightStartX + rightBoxW / 2"
        :y="12 + boxH / 2 + 8"
        text-anchor="middle"
        font-size="24"
        font-weight="900"
        fill="#0369A1"
      >
        {{ rightLabel }}
      </text>
    </g>

    <!-- 底部大括号 -->
    <g v-if="bracePosition === 'bottom' && totalLabel">
      <path
        :d="bracePath"
        fill="none"
        stroke="#475569"
        stroke-width="3"
        stroke-linecap="round"
      />
      <rect
        :x="vbWidth / 2 - 34"
        :y="braceY + 14"
        width="68"
        height="28"
        rx="14"
        fill="#FEF3C7"
        stroke="#F59E0B"
        stroke-width="2"
      />
      <text
        :x="vbWidth / 2"
        :y="braceY + 34"
        text-anchor="middle"
        font-size="16"
        font-weight="900"
        fill="#92400E"
      >
        {{ totalLabel }}
      </text>
    </g>
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  asset: { type: String, default: 'apple' },
  mode: { type: String, default: 'add_total' }, // count_only | add_total | sub_part | sub_cross
  leftCount: { type: Number, default: 4 },
  rightCount: { type: Number, default: 3 },
  bracePosition: { type: String, default: 'bottom' },
  totalLabel: { type: String, default: '' },
  leftLabel: { type: String, default: '' },
  rightLabel: { type: String, default: '' },
})

const iconHref = computed(() => `#mp-icon-${props.asset}`)
const cols = 5
const cell = 38

function gridPoints(count, offsetX, offsetY) {
  const pts = []
  for (let i = 0; i < count; i++) {
    const r = Math.floor(i / cols)
    const c = i % cols
    pts.push({ x: offsetX + c * cell, y: offsetY + r * cell })
  }
  return pts
}

const leftCols = computed(() => Math.min(cols, Math.max(1, props.leftCount)))
const leftRows = computed(() => Math.max(1, Math.ceil(props.leftCount / cols)))
const rightCols = computed(() => (props.rightCount > 0 ? Math.min(cols, props.rightCount) : 0))
const rightRows = computed(() => (props.rightCount > 0 ? Math.ceil(props.rightCount / cols) : 0))
const maxRows = computed(() => Math.max(leftRows.value, rightRows.value, 1))

const leftBoxW = computed(() => leftCols.value * cell + 8)
// sub_part 模式下右框使用固定美观宽度，避免看框大小猜出答案数量
const rightBoxW = computed(() =>
  props.mode === 'sub_part' ? 96 : rightCols.value ? rightCols.value * cell + 8 : 0,
)
const gap = computed(() => (props.rightCount > 0 ? 28 : 0))
const rightStartX = computed(() => 20 + leftBoxW.value + gap.value)
const boxH = computed(() => maxRows.value * cell + 16)

const vbWidth = computed(() => Math.max(240, 20 + leftBoxW.value + gap.value + rightBoxW.value + 24))
const braceY = computed(() => 18 + boxH.value + 6)
const vbHeight = computed(() => (props.bracePosition === 'bottom' && props.totalLabel ? braceY.value + 48 : 20 + boxH.value + 16))

const leftPoints = computed(() => gridPoints(props.leftCount, 22, 20))
const rightPoints = computed(() => gridPoints(props.rightCount, rightStartX.value + 4, 20))

const bracePath = computed(() => {
  const x1 = 22
  const x2 = vbWidth.value - 22
  const xm = vbWidth.value / 2
  const y = braceY.value
  return `M ${x1} ${y - 4} Q ${x1} ${y + 6} ${x1 + 14} ${y + 6} L ${xm - 12} ${y + 6} Q ${xm} ${y + 6} ${xm} ${y + 14} Q ${xm} ${y + 6} ${xm + 12} ${y + 6} L ${x2 - 14} ${y + 6} Q ${x2} ${y + 6} ${x2} ${y - 4}`
})
</script>
```

## File: components/math-paper/ClockSVG.vue
```vue
<template>
  <svg :viewBox="`0 0 ${size} ${size}`" :class="svgClass" role="img" :aria-label="`${hour}时${minute}分`">
    <!-- 外框与表盘 -->
    <circle cx="100" cy="100" r="90" fill="#FFFFFF" stroke="#6366F1" stroke-width="6" />
    <circle cx="100" cy="100" r="82" fill="#F8FAFC" />

    <!-- 60 个小刻度 -->
    <g>
      <line
        v-for="tick in 60"
        :key="'t' + tick"
        x1="100"
        :y1="tick % 5 === 0 ? 18 : 21"
        x2="100"
        y2="27"
        :stroke="tick % 5 === 0 ? '#334155' : '#CBD5E1'"
        :stroke-width="tick % 5 === 0 ? 3 : 1.5"
        stroke-linecap="round"
        :transform="`rotate(${tick * 6} 100 100)`"
      />
    </g>

    <!-- 1~12 数字刻度 -->
    <text
      v-for="n in 12"
      :key="'n' + n"
      :x="numPos(n).x"
      :y="numPos(n).y"
      text-anchor="middle"
      dominant-baseline="central"
      font-size="17"
      font-weight="800"
      fill="#1E293B"
    >
      {{ n }}
    </text>

    <!-- 时针（短而粗） -->
    <line
      x1="100"
      y1="100"
      x2="100"
      y2="56"
      stroke="#0F172A"
      stroke-width="7.5"
      stroke-linecap="round"
      :transform="`rotate(${hourAngle} 100 100)`"
    />

    <!-- 分针（细而长） -->
    <line
      x1="100"
      y1="100"
      x2="100"
      y2="34"
      stroke="#E11D48"
      stroke-width="4"
      stroke-linecap="round"
      :transform="`rotate(${minuteAngle} 100 100)`"
    />

    <!-- 中心圆点 -->
    <circle cx="100" cy="100" r="6" fill="#4F46E5" stroke="#FFFFFF" stroke-width="2" />
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  hour: { type: Number, default: 3 },
  minute: { type: Number, default: 0 },
  svgClass: { type: String, default: 'w-44 h-44 sm:w-52 sm:h-52 mx-auto' },
})

const size = 200
const minuteAngle = computed(() => props.minute * 6)
const hourAngle = computed(() => (props.hour % 12) * 30 + props.minute * 0.5)

function numPos(n) {
  const rad = ((n * 30 - 90) * Math.PI) / 180
  return {
    x: 100 + Math.cos(rad) * 63,
    y: 100 + Math.sin(rad) * 63,
  }
}
</script>
```

## File: components/math-paper/CounterSVG.vue
```vue
<template>
  <div class="space-y-2 text-center">
    <svg viewBox="0 0 260 190" class="w-60 sm:w-64 h-auto mx-auto select-none">
      <!-- 十位杆与个位杆 -->
      <rect x="74" y="24" width="12" height="122" rx="6" fill="#CBD5E1" stroke="#64748B" stroke-width="2" />
      <rect x="174" y="24" width="12" height="122" rx="6" fill="#CBD5E1" stroke="#64748B" stroke-width="2" />

      <!-- 底座 -->
      <rect x="24" y="142" width="212" height="20" rx="8" fill="#D97706" stroke="#92400E" stroke-width="2.5" />
      <text x="80" y="180" text-anchor="middle" font-size="14" font-weight="800" fill="#B45309">十位</text>
      <text x="180" y="180" text-anchor="middle" font-size="14" font-weight="800" fill="#0369A1">个位</text>

      <!-- 十位算珠（最多 9 颗，实际一年级通常 0~2） -->
      <g v-for="i in tens" :key="'t' + i">
        <ellipse
          cx="80"
          :cy="134 - (i - 1) * 12"
          rx="20"
          ry="6"
          fill="#F59E0B"
          stroke="#B45309"
          stroke-width="1.8"
        />
      </g>

      <!-- 个位算珠 -->
      <g v-for="i in ones" :key="'o' + i">
        <ellipse
          cx="180"
          :cy="134 - (i - 1) * 12"
          rx="20"
          ry="6"
          fill="#38BDF8"
          stroke="#0284C7"
          stroke-width="1.8"
        />
      </g>
    </svg>

    <!-- 交互拨珠大按钮（热区 >= 48px） -->
    <div v-if="interactive" class="grid grid-cols-2 gap-3 max-w-[260px] mx-auto">
      <div class="bg-amber-50 border-2 border-amber-200 rounded-2xl p-2 flex items-center justify-between gap-1">
        <button
          type="button"
          class="btn-bounce w-12 h-12 rounded-xl bg-white border border-amber-300 text-xl font-extrabold text-amber-800"
          @click="$emit('update:tens', Math.max(0, tens - 1))"
        >
          −
        </button>
        <span class="text-lg font-extrabold text-amber-900 tabular-nums">{{ tens }}</span>
        <button
          type="button"
          class="btn-bounce w-12 h-12 rounded-xl bg-amber-500 text-white text-xl font-extrabold"
          @click="$emit('update:tens', Math.min(3, tens + 1))"
        >
          ＋
        </button>
      </div>
      <div class="bg-sky-50 border-2 border-sky-200 rounded-2xl p-2 flex items-center justify-between gap-1">
        <button
          type="button"
          class="btn-bounce w-12 h-12 rounded-xl bg-white border border-sky-300 text-xl font-extrabold text-sky-800"
          @click="$emit('update:ones', Math.max(0, ones - 1))"
        >
          −
        </button>
        <span class="text-lg font-extrabold text-sky-900 tabular-nums">{{ ones }}</span>
        <button
          type="button"
          class="btn-bounce w-12 h-12 rounded-xl bg-sky-500 text-white text-xl font-extrabold"
          @click="$emit('update:ones', Math.min(9, ones + 1))"
        >
          ＋
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
defineProps({
  tens: { type: Number, default: 1 },
  ones: { type: Number, default: 0 },
  interactive: { type: Boolean, default: false },
})
defineEmits(['update:tens', 'update:ones'])
</script>
```

## File: components/math-paper/IsometricCubesSVG.vue
```vue
<template>
  <svg viewBox="0 0 260 210" class="w-56 sm:w-64 h-auto mx-auto select-none">
    <!-- 底面阴影投影 -->
    <polygon points="130,185 45,142 130,102 215,142" fill="#E2E8F0" opacity="0.6" />

    <!-- 按画家算法绘制所有小正方体：从后往前 (y 增)、从左往右 (x 增)、从下往上 (z 增) -->
    <g v-for="cube in cubes" :key="cube.key">
      <!-- 顶面（最亮） -->
      <polygon
        :points="cube.top"
        fill="#93C5FD"
        stroke="#1E40AF"
        stroke-width="2"
        stroke-linejoin="round"
      />
      <!-- 左面（中等明度） -->
      <polygon
        :points="cube.left"
        fill="#60A5FA"
        stroke="#1E40AF"
        stroke-width="2"
        stroke-linejoin="round"
      />
      <!-- 右面（最暗） -->
      <polygon
        :points="cube.right"
        fill="#3B82F6"
        stroke="#1E40AF"
        stroke-width="2"
        stroke-linejoin="round"
      />
    </g>
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  grid: { type: Array, default: () => [] },
})

const dx = 34
const dy = 17
const dz = 32
const originX = 130
const originY = 128

function project(x, y, z) {
  return {
    sx: originX + (x - y) * dx,
    sy: originY + (x + y) * dy - z * dz,
  }
}

const cubes = computed(() => {
  const g = props.grid || []
  const list = []
  for (let z = 0; z < g.length; z++) {
    const layer = g[z] || []
    for (let y = 0; y < layer.length; y++) {
      const row = layer[y] || []
      for (let x = 0; x < row.length; x++) {
        if (row[x] !== 1) continue
        const p = project(x, y, z)
        const cx = p.sx
        const cy = p.sy
        const top = `${cx},${cy - dz} ${cx + dx},${cy - dz + dy} ${cx},${cy - dz + dy * 2} ${cx - dx},${cy - dz + dy}`
        const left = `${cx - dx},${cy - dz + dy} ${cx},${cy - dz + dy * 2} ${cx},${cy + dy * 2} ${cx - dx},${cy + dy}`
        const right = `${cx},${cy - dz + dy * 2} ${cx + dx},${cy - dz + dy} ${cx + dx},${cy + dy} ${cx},${cy + dy * 2}`
        list.push({ key: `${z}-${y}-${x}`, top, left, right })
      }
    }
  }
  return list
})
</script>
```

## File: components/math-paper/MatchPairsBoard.vue
```vue
<template>
  <div class="relative max-w-md mx-auto select-none">
    <div class="grid grid-cols-2 gap-12 items-center relative z-10">
      <!-- 左侧卡片 -->
      <div class="space-y-3">
        <button
          v-for="item in leftItems"
          :key="'L-' + item.id"
          type="button"
          class="btn-bounce w-full h-20 rounded-2xl border-3 p-2 flex items-center justify-center font-extrabold text-2xl transition"
          :class="leftCardClass(item.id)"
          @click="onSelectLeft(item.id)"
        >
          <ClockSVG v-if="item.clock" :hour="item.clock.hour" :minute="item.clock.minute" svg-class="w-16 h-16" />
          <span v-else>{{ item.label }}</span>
        </button>
      </div>

      <!-- 右侧卡片 -->
      <div class="space-y-3">
        <button
          v-for="item in rightItems"
          :key="'R-' + item.id"
          type="button"
          class="btn-bounce w-full h-20 rounded-2xl border-3 p-2 flex items-center justify-center font-extrabold text-2xl transition"
          :class="rightCardClass(item.id)"
          @click="onSelectRight(item.id)"
        >
          {{ item.label }}
        </button>
      </div>
    </div>

    <!-- 中间动态 SVG 连线 -->
    <svg class="absolute inset-0 w-full h-full pointer-events-none z-0" viewBox="0 0 100 100" preserveAspectRatio="none">
      <line
        v-for="(line, idx) in svgLines"
        :key="idx"
        :x1="44"
        :y1="line.y1"
        :x2="56"
        :y2="line.y2"
        :stroke="line.color"
        stroke-width="2.5"
        stroke-linecap="round"
        vector-effect="non-scaling-stroke"
      />
    </svg>

    <div class="text-center text-xs font-bold text-stone-400 mt-3">
      先点左边，再点右边连线；再点已连线卡片可取消
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import ClockSVG from './ClockSVG.vue'

const props = defineProps({
  leftItems: { type: Array, default: () => [] },
  rightItems: { type: Array, default: () => [] },
  modelValue: { type: Array, default: () => [] }, // ["leftId:rightId", ...]
})
const emit = defineEmits(['update:modelValue'])

const COLORS = ['#6366F1', '#10B981', '#F59E0B', '#EC4899']
const selectedLeft = ref(null)

const pairMap = computed(() => {
  const m = new Map()
  for (const p of props.modelValue || []) {
    const [l, r] = String(p).split(':')
    if (l && r) m.set(l, r)
  }
  return m
})

const rightToLeft = computed(() => {
  const m = new Map()
  for (const [l, r] of pairMap.value.entries()) m.set(r, l)
  return m
})

const svgLines = computed(() => {
  const out = []
  const lLen = Math.max(1, props.leftItems.length)
  const rLen = Math.max(1, props.rightItems.length)
  let colorIdx = 0
  for (const [l, r] of pairMap.value.entries()) {
    const li = props.leftItems.findIndex((it) => it.id === l)
    const ri = props.rightItems.findIndex((it) => it.id === r)
    if (li < 0 || ri < 0) continue
    out.push({
      y1: ((li + 0.5) / lLen) * 100,
      y2: ((ri + 0.5) / rLen) * 100,
      color: COLORS[colorIdx++ % COLORS.length],
    })
  }
  return out
})

function leftCardClass(id) {
  if (selectedLeft.value === id) return 'bg-indigo-100 border-indigo-500 text-indigo-900 scale-105'
  if (pairMap.value.has(id)) return 'bg-emerald-50 border-emerald-400 text-emerald-900'
  return 'bg-white border-stone-200 text-stone-800'
}

function rightCardClass(id) {
  if (rightToLeft.value.has(id)) return 'bg-emerald-50 border-emerald-400 text-emerald-900'
  return 'bg-white border-stone-200 text-stone-800'
}

function onSelectLeft(id) {
  // 点击已连线的左侧卡片则取消该连线
  if (pairMap.value.has(id)) {
    emit(
      'update:modelValue',
      (props.modelValue || []).filter((p) => !String(p).startsWith(`${id}:`)),
    )
    return
  }
  selectedLeft.value = selectedLeft.value === id ? null : id
}

function onSelectRight(rid) {
  if (!selectedLeft.value) {
    // 没选中左侧时，点击已连线右侧可取消
    if (rightToLeft.value.has(rid)) {
      emit(
        'update:modelValue',
        (props.modelValue || []).filter((p) => !String(p).endsWith(`:${rid}`)),
      )
    }
    return
  }
  const lid = selectedLeft.value
  const cleaned = (props.modelValue || []).filter((p) => {
    const [l, r] = String(p).split(':')
    return l !== lid && r !== rid
  })
  cleaned.push(`${lid}:${rid}`)
  selectedLeft.value = null
  emit('update:modelValue', cleaned)
}
</script>
```

## File: components/math-paper/MathKeypad.vue
```vue
<template>
  <div class="bg-white/95 border-2 border-indigo-200 rounded-3xl p-3 shadow-sm max-w-md mx-auto space-y-2.5 select-none touch-manipulation">
    <!-- 运算符行（比大小 / 完整算式 / 小数与负数） -->
    <div v-if="keyboardType === 'compare'" class="grid grid-cols-3 gap-2.5">
      <button
        v-for="op in ['>', '=', '<']"
        :key="op"
        type="button"
        class="btn-bounce h-14 rounded-2xl bg-amber-100 border-2 border-amber-300 text-2xl font-extrabold text-amber-900"
        @click="$emit('input', op)"
      >
        {{ op }}
      </button>
    </div>

    <div v-else-if="keyboardType === 'math_full'" class="grid grid-cols-3 gap-2.5">
      <button
        v-for="op in ['+', '-', '=']"
        :key="op"
        type="button"
        class="btn-bounce h-14 rounded-2xl bg-amber-100 border-2 border-amber-300 text-2xl font-extrabold text-amber-900"
        @click="$emit('input', op)"
      >
        {{ op }}
      </button>
    </div>

    <div v-else-if="keyboardType === 'decimal'" class="grid grid-cols-2 gap-2.5">
      <button
        type="button"
        class="btn-bounce h-14 rounded-2xl bg-amber-100 border-2 border-amber-300 text-2xl font-extrabold text-amber-900"
        @click="$emit('input', '.')"
      >
        . 小数点
      </button>
      <button
        type="button"
        class="btn-bounce h-14 rounded-2xl bg-amber-100 border-2 border-amber-300 text-2xl font-extrabold text-amber-900"
        @click="$emit('input', '-')"
      >
        − 负号
      </button>
    </div>

    <!-- 数字键（统一高度 56px，绝不唤起系统软键盘） -->
    <div v-if="keyboardType !== 'compare'" class="grid grid-cols-5 gap-2">
      <button
        v-for="n in [1, 2, 3, 4, 5, 6, 7, 8, 9, 0]"
        :key="n"
        type="button"
        class="btn-bounce h-14 rounded-2xl bg-sky-50 border-2 border-sky-200 text-xl font-extrabold text-sky-900 active:bg-sky-200"
        @click="$emit('input', String(n))"
      >
        {{ n }}
      </button>
    </div>

    <div class="grid gap-2" :class="keyboardType === 'compare' ? 'grid-cols-2' : 'grid-cols-3'">
      <button
        type="button"
        class="btn-bounce h-14 rounded-2xl bg-stone-100 border-2 border-stone-200 text-sm font-extrabold text-stone-700"
        @click="$emit('backspace')"
      >
        ⌫ 退格
      </button>
      <button
        type="button"
        class="btn-bounce h-14 rounded-2xl bg-rose-50 border-2 border-rose-200 text-sm font-extrabold text-rose-700"
        @click="$emit('clear')"
      >
        清空
      </button>
      <button
        v-if="keyboardType !== 'compare'"
        type="button"
        class="btn-bounce h-14 rounded-2xl bg-indigo-100 border-2 border-indigo-300 text-sm font-extrabold text-indigo-800"
        @click="$emit('next-slot')"
      >
        下一空 →
      </button>
    </div>
  </div>
</template>

<script setup>
defineProps({
  keyboardType: { type: String, default: 'digits' }, // digits | compare | math_full | decimal
})
defineEmits(['input', 'backspace', 'clear', 'next-slot'])
</script>
```

## File: components/math-paper/NumberBondSVG.vue
```vue
<template>
  <!-- 三节点分与合 -->
  <svg v-if="variant === 'tri'" viewBox="0 0 240 165" class="w-56 h-auto mx-auto select-none">
    <line x1="120" y1="54" x2="62" y2="118" stroke="#64748B" stroke-width="4" stroke-linecap="round" />
    <line x1="120" y1="54" x2="178" y2="118" stroke="#64748B" stroke-width="4" stroke-linecap="round" />

    <!-- 顶部总数 -->
    <circle cx="120" cy="36" r="26" :fill="blankPos === 'whole' ? '#FEF3C7' : '#DBEAFE'" :stroke="blankPos === 'whole' ? '#F59E0B' : '#2563EB'" stroke-width="3.5" />
    <text x="120" y="43" text-anchor="middle" font-size="22" font-weight="900" :fill="blankPos === 'whole' ? '#B45309' : '#1E3A8A'">
      {{ blankPos === 'whole' ? (slotValues[0] || '?') : whole }}
    </text>

    <!-- 左下 -->
    <circle cx="62" cy="126" r="24" :fill="blankPos === 'left' ? '#FEF3C7' : '#DCFCE7'" :stroke="blankPos === 'left' ? '#F59E0B' : '#16A34A'" stroke-width="3.5" />
    <text x="62" y="133" text-anchor="middle" font-size="20" font-weight="900" :fill="blankPos === 'left' ? '#B45309' : '#14532D'">
      {{ blankPos === 'left' ? (slotValues[0] || '?') : left }}
    </text>

    <!-- 右下 -->
    <circle cx="178" cy="126" r="24" :fill="blankPos === 'right' ? '#FEF3C7' : '#DCFCE7'" :stroke="blankPos === 'right' ? '#F59E0B' : '#16A34A'" stroke-width="3.5" />
    <text x="178" y="133" text-anchor="middle" font-size="20" font-weight="900" :fill="blankPos === 'right' ? '#B45309' : '#14532D'">
      {{ blankPos === 'right' ? (slotValues[0] || '?') : right }}
    </text>
  </svg>

  <!-- 凑十法五节点图解 -->
  <svg v-else viewBox="0 0 320 190" class="w-full max-w-[340px] h-auto mx-auto select-none">
    <!-- 顶部算式 -->
    <text x="72" y="40" text-anchor="middle" font-size="30" font-weight="900" fill="#1E293B">{{ a }}</text>
    <text x="115" y="38" text-anchor="middle" font-size="26" font-weight="900" fill="#64748B">+</text>
    <text x="158" y="40" text-anchor="middle" font-size="30" font-weight="900" fill="#1E293B">{{ b }}</text>
    <text x="200" y="38" text-anchor="middle" font-size="26" font-weight="900" fill="#64748B">=</text>
    <rect x="220" y="12" width="54" height="40" rx="10" fill="#FEF3C7" stroke="#F59E0B" stroke-width="3" />
    <text x="247" y="40" text-anchor="middle" font-size="24" font-weight="900" fill="#B45309">{{ slotValues[2] || '?' }}</text>

    <!-- 拆分 b -->
    <line x1="158" y1="50" x2="122" y2="96" stroke="#64748B" stroke-width="3.5" stroke-linecap="round" />
    <line x1="158" y1="50" x2="194" y2="96" stroke="#64748B" stroke-width="3.5" stroke-linecap="round" />

    <!-- 拆出 need 框 -->
    <rect x="98" y="96" width="48" height="38" rx="10" fill="#E0F2FE" stroke="#0284C7" stroke-width="3" />
    <text x="122" y="122" text-anchor="middle" font-size="22" font-weight="900" fill="#0369A1">{{ slotValues[0] || '?' }}</text>

    <!-- 剩下 rest 框 -->
    <rect x="170" y="96" width="48" height="38" rx="10" fill="#DCFCE7" stroke="#16A34A" stroke-width="3" />
    <text x="194" y="122" text-anchor="middle" font-size="22" font-weight="900" fill="#15803D">{{ slotValues[1] || '?' }}</text>

    <!-- a 与 need 连线汇成 10 -->
    <path d="M 72 52 L 72 152 L 122 152 L 122 136" fill="none" stroke="#EC4899" stroke-width="3.5" stroke-linejoin="round" />
    <rect x="74" y="140" width="46" height="30" rx="15" fill="#FCE7F3" stroke="#DB2777" stroke-width="2.5" />
    <text x="97" y="161" text-anchor="middle" font-size="18" font-weight="900" fill="#BE185D">10</text>

    <text x="205" y="164" text-anchor="middle" font-size="13" font-weight="800" fill="#64748B">10 + {{ slotValues[1] || '□' }} = {{ slotValues[2] || '□' }}</text>
  </svg>
</template>

<script setup>
defineProps({
  variant: { type: String, default: 'tri' }, // tri | make10
  whole: { type: Number, default: 5 },
  left: { type: Number, default: 2 },
  right: { type: Number, default: 3 },
  blankPos: { type: String, default: 'whole' },
  a: { type: Number, default: 9 },
  b: { type: Number, default: 4 },
  need: { type: Number, default: 1 },
  rest: { type: Number, default: 3 },
  sum: { type: Number, default: 13 },
  slotValues: { type: Array, default: () => [] },
})
</script>
```

## File: components/math-paper/RubyText.vue
```vue
<template>
  <span class="ruby-text leading-[2.1]">
    <template v-for="(seg, i) in segments" :key="i">
      <ruby v-if="seg.py" class="mx-[0.5px]">
        <span>{{ seg.ch }}</span>
        <rt class="text-[0.58em] font-bold text-stone-500 select-none">{{ seg.py }}</rt>
      </ruby>
      <span v-else>{{ seg.ch }}</span>
    </template>
  </span>
</template>

<script setup>
import { computed } from 'vue'
import { pinyin } from 'pinyin-pro'

const props = defineProps({
  text: { type: String, default: '' },
})

const cache = new Map()
const HAN_RE = /[\u4e00-\u9fff]/

const segments = computed(() => {
  const s = String(props.text || '')
  if (!s) return []
  if (cache.has(s)) return cache.get(s)

  let pyList = []
  try {
    pyList = pinyin(s, { type: 'array', toneType: 'symbol', nonZh: 'spaced' })
  } catch {
    pyList = []
  }

  // pinyin-pro 在 nonZh:'spaced' 下对非汉字可能合并或跳过，这里逐字符对齐更安全
  const chars = [...s]
  const out = []
  let pyIdx = 0
  for (const ch of chars) {
    if (HAN_RE.test(ch)) {
      let py = ''
      // 取按词上下文的拼音，避免单独注音丢失多音字语境
      while (pyIdx < pyList.length && pyList[pyIdx] === '') pyIdx++
      const candidate = pyList[pyIdx]
      if (candidate && !HAN_RE.test(candidate) && candidate !== ch) {
        py = candidate
        pyIdx++
      } else {
        try {
          py = pinyin(ch, { toneType: 'symbol' })
        } catch {
          py = ''
        }
      }
      out.push({ ch, py })
    } else {
      if (pyList[pyIdx] === ch || (ch === ' ' && pyList[pyIdx] === ' ')) pyIdx++
      out.push({ ch, py: '' })
    }
  }
  if (cache.size > 200) cache.clear()
  cache.set(s, out)
  return out
})
</script>
```

## File: components/math-paper/SceneVisuals.vue
```vue
<template>
  <!-- 一一对应比多少 / 画一画参考行 -->
  <div v-if="component === 'CompareRowSVG'" class="space-y-3 max-w-md mx-auto">
    <div class="bg-rose-50/70 border-2 border-rose-200 rounded-2xl px-3 py-2.5 flex items-center gap-2 flex-wrap justify-center">
      <svg v-for="i in propsData.topCount" :key="'t' + i" viewBox="0 0 40 40" class="w-9 h-9">
        <use :href="`#mp-icon-${propsData.topAsset || 'apple'}`" />
      </svg>
    </div>
    <div
      v-if="propsData.mode === 'compare'"
      class="bg-sky-50/70 border-2 border-sky-200 rounded-2xl px-3 py-2.5 flex items-center gap-2 flex-wrap justify-center"
    >
      <svg v-for="i in propsData.bottomCount" :key="'b' + i" viewBox="0 0 40 40" class="w-9 h-9">
        <use :href="`#mp-icon-${propsData.bottomAsset || 'peach'}`" />
      </svg>
    </div>
  </div>

  <!-- 2D 位置网格（3×3 储物柜，上下左右观察者视角） -->
  <div v-else-if="component === 'PositionGridSVG'" class="max-w-sm mx-auto">
    <div class="grid grid-cols-3 gap-2 sm:gap-2.5 bg-amber-100/70 p-2.5 sm:p-3 rounded-3xl border-4 border-amber-300">
      <template v-for="(row, rIdx) in propsData.grid" :key="rIdx">
        <div
          v-for="(cell, cIdx) in row"
          :key="`${rIdx}-${cIdx}`"
          class="rounded-2xl border-2 py-3 px-1 text-center shadow-2xs transition"
          :class="
            propsData.highlightPos && propsData.highlightPos.r === rIdx && propsData.highlightPos.c === cIdx
              ? 'bg-amber-200 border-amber-500 ring-2 ring-amber-400/60 scale-[1.03]'
              : 'bg-white border-amber-200'
          "
        >
          <div class="text-3xl leading-none">{{ cell.emoji }}</div>
          <div class="text-[11px] font-extrabold text-stone-700 mt-1">{{ cell.name }}</div>
        </div>
      </template>
    </div>
    <div class="flex justify-between text-[11px] font-bold text-stone-400 px-3 mt-1.5">
      <span>← 左边</span>
      <span>右边 →</span>
    </div>
  </div>

  <!-- 1D 排队前后 / 排队之间问题 -->
  <div v-else-if="component === 'QueueStripSVG'" class="space-y-2 max-w-md mx-auto">
    <template v-if="propsData.mode === 'order'">
      <div class="flex items-center justify-center gap-2.5 bg-amber-50/80 border-2 border-amber-200 rounded-2xl p-4 flex-wrap">
        <div
          v-for="(it, idx) in propsData.line"
          :key="it.id"
          class="flex flex-col items-center px-3 py-2 rounded-2xl border-2 transition"
          :class="idx === propsData.highlightIdx ? 'bg-amber-200 border-amber-500 scale-105' : 'bg-white border-amber-100'"
        >
          <span class="text-3xl">{{ it.emoji }}</span>
          <span class="text-xs font-extrabold text-stone-700 mt-0.5">{{ it.name }}</span>
          <span class="text-[10px] font-bold text-stone-400">第{{ idx + 1 }}</span>
        </div>
      </div>
      <div class="flex justify-between text-[11px] font-bold text-stone-400 px-2">
        <span>← 前面（第1）</span>
        <span>后面 →</span>
      </div>
    </template>

    <!-- 排队之间示意图 ○○○●○○ -->
    <template v-else>
      <div class="flex items-center justify-center gap-1.5 flex-wrap bg-indigo-50/70 border-2 border-indigo-200 rounded-2xl p-4">
        <div v-for="n in propsData.endPos" :key="n" class="flex flex-col items-center gap-1">
          <div
            class="w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-extrabold"
            :class="
              n === propsData.startPos || n === propsData.endPos
                ? 'bg-indigo-600 border-indigo-700 text-white'
                : n > propsData.startPos && n < propsData.endPos
                  ? 'bg-amber-200 border-amber-400 text-amber-900'
                  : 'bg-white border-stone-300 text-stone-400'
            "
          >
            {{ n === propsData.startPos ? '美' : n === propsData.endPos ? '明' : n }}
          </div>
          <span class="text-[10px] font-bold text-stone-400">{{ n }}</span>
        </div>
      </div>
      <div class="text-center text-xs font-bold text-indigo-700">黄色圆点是他们“之间”的小朋友</div>
    </template>
  </div>

  <!-- 立体图形分类 -->
  <div v-else-if="component === 'ShapeGroupSVG'" class="bg-cyan-50/60 border-2 border-cyan-200 rounded-3xl p-4 max-w-md mx-auto">
    <div class="grid grid-cols-4 sm:grid-cols-5 gap-3 justify-items-center">
      <svg v-for="(s, idx) in propsData.shapes" :key="idx" viewBox="0 0 40 40" class="w-12 h-12 sm:w-14 sm:h-14">
        <use :href="`#mp-icon-${s}`" />
      </svg>
    </div>
  </div>
</template>

<script setup>
defineProps({
  component: { type: String, required: true },
  propsData: { type: Object, default: () => ({}) },
})
</script>
```

## File: components/math-paper/SpriteDefs.vue
```vue
<template>
  <!-- 预定义高对比度、圆润风格的参数化矢量图标库，零外链依赖 -->
  <svg width="0" height="0" class="absolute overflow-hidden pointer-events-none" aria-hidden="true">
    <defs>
      <symbol id="mp-icon-apple" viewBox="0 0 40 40">
        <path d="M20 9 C22 4, 27 4, 28 8 C25 10, 22 10, 20 9Z" fill="#22C55E" />
        <path d="M20 11 L20 6" stroke="#78350F" stroke-width="2.5" stroke-linecap="round" />
        <path d="M20 13 C14 10, 7 14, 8 23 C9 31, 15 35, 20 33 C25 35, 31 31, 32 23 C33 14, 26 10, 20 13Z" fill="#EF4444" stroke="#B91C1C" stroke-width="1.8" />
        <ellipse cx="14" cy="19" rx="3" ry="5" fill="#FCA5A5" opacity="0.6" transform="rotate(-15 14 19)" />
      </symbol>

      <symbol id="mp-icon-peach" viewBox="0 0 40 40">
        <path d="M20 9 C24 4, 29 5, 29 9 C25 11, 22 10, 20 9Z" fill="#22C55E" />
        <path d="M20 12 C12 10, 7 18, 9 26 C11 32, 18 35, 20 36 C22 35, 29 32, 31 26 C33 18, 28 10, 20 12Z" fill="#FB7185" stroke="#E11D48" stroke-width="1.8" />
        <path d="M20 12 C21 19, 19 28, 20 36" stroke="#F43F5E" stroke-width="1.2" opacity="0.5" fill="none" />
        <ellipse cx="14" cy="20" rx="2.5" ry="4" fill="#FFE4E6" opacity="0.7" />
      </symbol>

      <symbol id="mp-icon-duck" viewBox="0 0 40 40">
        <ellipse cx="20" cy="26" rx="12" ry="8" fill="#FDE047" stroke="#CA8A04" stroke-width="1.8" />
        <circle cx="24" cy="15" r="7" fill="#FEF08A" stroke="#CA8A04" stroke-width="1.8" />
        <circle cx="26" cy="13.5" r="1.4" fill="#1C1917" />
        <path d="M30 15 L36 16.5 L30 18.5 Z" fill="#F97316" stroke="#C2410C" stroke-width="1" />
        <path d="M13 24 C17 20, 23 22, 24 27" fill="none" stroke="#EAB308" stroke-width="2" stroke-linecap="round" />
      </symbol>

      <symbol id="mp-icon-pencil" viewBox="0 0 40 40">
        <g transform="rotate(-35 20 20)">
          <rect x="7" y="15" width="21" height="10" rx="2" fill="#FBBF24" stroke="#B45309" stroke-width="1.6" />
          <rect x="4" y="15" width="5" height="10" rx="2" fill="#F472B6" stroke="#BE185D" stroke-width="1.4" />
          <polygon points="28,15 36,20 28,25" fill="#FDE68A" stroke="#B45309" stroke-width="1.5" />
          <polygon points="33,18.2 36,20 33,21.8" fill="#1E293B" />
        </g>
      </symbol>

      <symbol id="mp-icon-star" viewBox="0 0 40 40">
        <polygon
          points="20,4 24.8,14 35.8,15.5 27.8,23.2 29.8,34 20,28.8 10.2,34 12.2,23.2 4.2,15.5 15.2,14"
          fill="#FACC15"
          stroke="#CA8A04"
          stroke-width="2"
          stroke-linejoin="round"
        />
      </symbol>

      <symbol id="mp-icon-ball" viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="14" fill="#FB923C" stroke="#C2410C" stroke-width="2" />
        <path d="M6 20 H34 M20 6 V34 M10 10 C15 16, 15 24, 10 30 M30 10 C25 16, 25 24, 30 30" fill="none" stroke="#9A3412" stroke-width="1.6" />
      </symbol>

      <symbol id="mp-icon-circle" viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="13" fill="#38BDF8" stroke="#0284C7" stroke-width="2.5" />
        <circle cx="15" cy="15" r="3" fill="#E0F2FE" opacity="0.8" />
      </symbol>

      <symbol id="mp-icon-triangle" viewBox="0 0 40 40">
        <polygon points="20,6 35,33 5,33" fill="#34D399" stroke="#059669" stroke-width="2.5" stroke-linejoin="round" />
      </symbol>

      <symbol id="mp-icon-cube" viewBox="0 0 40 40">
        <polygon points="20,6 34,13 20,20 6,13" fill="#93C5FD" stroke="#1D4ED8" stroke-width="1.5" stroke-linejoin="round" />
        <polygon points="6,13 20,20 20,35 6,28" fill="#60A5FA" stroke="#1D4ED8" stroke-width="1.5" stroke-linejoin="round" />
        <polygon points="34,13 34,28 20,35 20,20" fill="#3B82F6" stroke="#1D4ED8" stroke-width="1.5" stroke-linejoin="round" />
      </symbol>

      <symbol id="mp-icon-cuboid" viewBox="0 0 40 40">
        <polygon points="15,8 36,12 25,19 4,15" fill="#FCD34D" stroke="#B45309" stroke-width="1.5" stroke-linejoin="round" />
        <polygon points="4,15 25,19 25,33 4,29" fill="#FBBF24" stroke="#B45309" stroke-width="1.5" stroke-linejoin="round" />
        <polygon points="36,12 36,26 25,33 25,19" fill="#D97706" stroke="#92400E" stroke-width="1.5" stroke-linejoin="round" />
      </symbol>

      <symbol id="mp-icon-cylinder" viewBox="0 0 40 40">
        <path d="M10 11 V29 A10 5 0 0 0 30 29 V11 Z" fill="#A78BFA" stroke="#6D28D9" stroke-width="1.6" />
        <ellipse cx="20" cy="11" rx="10" ry="5" fill="#DDD6FE" stroke="#6D28D9" stroke-width="1.6" />
      </symbol>
    </defs>
  </svg>
</template>
```

## File: components/pet/EvolutionCelebrationModal.vue
```vue
<template>
  <div
    v-if="stageConfig"
    class="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4"
  >
    <div class="bg-gradient-to-b from-amber-50 via-white to-emerald-50 border-4 border-amber-300 rounded-3xl max-w-sm w-full p-6 text-center shadow-2xl space-y-4 relative overflow-hidden">
      <div class="text-xs font-extrabold text-amber-700 bg-amber-100 inline-block px-3 py-1 rounded-full border border-amber-300">
        ✨ 进化庆典 · 阶段 {{ stageConfig.stage }}
      </div>

      <!-- 旋转金色光环 + 弹入新形态小步龙 -->
      <div class="relative w-44 h-44 mx-auto flex items-center justify-center">
        <div
          class="absolute inset-0 rounded-full pet-halo-spin opacity-60"
          style="background: conic-gradient(from 0deg, #FDE68A, transparent 25%, #FCD34D 50%, transparent 75%, #FDE68A);"
        ></div>
        <img
          :src="stageConfig.assetUrl"
          :alt="stageConfig.title"
          class="relative z-10 w-36 h-36 object-contain pet-pop-in drop-shadow-md"
        />
      </div>

      <div>
        <h3 class="text-2xl font-extrabold text-emerald-900">
          进化成「{{ stageConfig.title }}」！
        </h3>
        <div class="text-xs font-extrabold text-amber-700 mt-1">{{ stageConfig.tagline }} · {{ stageConfig.periodLabel }}</div>
        <p class="text-sm font-bold text-stone-500 mt-2">{{ stageConfig.quote }}</p>
      </div>

      <button
        type="button"
        class="btn-bounce w-full h-14 rounded-2xl bg-gradient-to-r from-amber-400 to-emerald-500 text-white font-extrabold text-lg shadow-md"
        @click="onClose"
      >
        开心收下！🎉
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed, watch } from 'vue'
import './petAnimations.css'
import { store, clearPetEvolutionCelebration } from '../../store/app.js'
import { getStageConfig } from '../../utils/petEngine.js'
import { launchConfetti } from '../../store/ui.js'
import { speak, playCelebrateSound } from '../../utils/audio.js'

const stageConfig = computed(() =>
  store.petEvolutionStage ? getStageConfig(store.petEvolutionStage) : null,
)

watch(stageConfig, (cfg) => {
  if (!cfg) return
  playCelebrateSound()
  launchConfetti()
  speak(`太棒啦！你的小步龙进化成${cfg.title}啦！`, 'zh-CN', 0.9)
})

function onClose() {
  clearPetEvolutionCelebration()
}
</script>
```

## File: components/pet/EvolutionGalleryModal.vue
```vue
<template>
  <div
    v-if="visible"
    class="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
    @click.self="$emit('close')"
  >
    <div class="bg-[#FAF6ED] border-4 border-emerald-200 rounded-3xl max-w-4xl w-full max-h-[88vh] overflow-y-auto p-5 sm:p-6 shadow-2xl space-y-4">
      <div class="flex items-center justify-between gap-2">
        <div>
          <h3 class="text-xl font-extrabold text-emerald-950">🦕 小步龙 · 成长进化图鉴</h3>
          <p class="text-xs font-bold text-stone-500 mt-0.5">
            伴学成长，见证蜕变！当前 Lv.{{ pet.level }} · 已解锁 {{ pet.unlockedStages.length }} / 5 阶段
          </p>
        </div>
        <button
          type="button"
          class="btn-bounce w-11 h-11 rounded-2xl bg-white border-2 border-stone-200 text-stone-600 font-extrabold text-lg shrink-0"
          @click="$emit('close')"
        >
          ✕
        </button>
      </div>

      <!-- 5 阶段卡片：横屏 5 列 / 平板竖屏 2~3 列 -->
      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
        <div
          v-for="s in PET_STAGE_CONFIGS"
          :key="s.stage"
          class="rounded-3xl p-3 text-center flex flex-col justify-between gap-2 border-3 transition relative"
          :class="cardCls(s.stage)"
        >
          <span
            v-if="pet.stage === s.stage"
            class="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-emerald-500 text-white text-[10px] font-extrabold px-2.5 py-0.5 rounded-full whitespace-nowrap shadow-xs"
          >
            当前形态
          </span>

          <div class="text-[10px] font-extrabold px-2 py-0.5 rounded-full mx-auto" :class="isUnlocked(s.stage) ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-500'">
            阶段 {{ s.stage }} · Lv.{{ s.minLevel }}{{ s.maxLevel >= 999 ? '+' : `-${s.maxLevel}` }}
          </div>

          <div class="w-24 h-24 mx-auto flex items-center justify-center">
            <img
              :src="s.assetUrl"
              :alt="isUnlocked(s.stage) ? s.title : '未解锁形态'"
              class="w-full h-full object-contain select-none pointer-events-none"
              :class="isUnlocked(s.stage) ? 'pet-idle-float' : 'pet-silhouette'"
              draggable="false"
            />
          </div>

          <div>
            <div class="text-sm font-extrabold" :class="isUnlocked(s.stage) ? 'text-stone-800' : 'text-stone-400'">
              {{ isUnlocked(s.stage) ? s.title : '???' }}
            </div>
            <div
              class="inline-block text-[10px] font-extrabold px-2 py-0.5 rounded-full mt-1"
              :class="isUnlocked(s.stage) ? 'bg-amber-100 text-amber-800' : 'bg-stone-200 text-stone-500'"
            >
              {{ isUnlocked(s.stage) ? s.tagline : `Lv.${s.minLevel} 解锁` }}
            </div>
            <p class="text-[10px] font-bold text-stone-400 mt-1.5 leading-snug">
              {{ isUnlocked(s.stage) ? s.description : '继续学习和喂养就能解锁哦！' }}
            </p>
          </div>
        </div>
      </div>

      <!-- 食物背包 -->
      <div class="bg-white border-2 border-amber-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2">
        <span class="text-xs font-extrabold text-amber-900">🎒 食物背包（学习自动掉落）</span>
        <div class="flex flex-wrap gap-2">
          <span
            v-for="f in PET_FOOD_DEFS"
            :key="f.code"
            class="text-xs font-extrabold px-2.5 py-1 rounded-xl border bg-amber-50 border-amber-200 text-amber-800"
          >
            {{ f.emoji }} {{ f.name }} ×{{ pet.inventory?.[f.code] || 0 }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import './petAnimations.css'
import { PET_STAGE_CONFIGS, PET_FOOD_DEFS } from '../../utils/petEngine.js'

const props = defineProps({
  visible: { type: Boolean, default: false },
  pet: { type: Object, required: true },
})
defineEmits(['close'])

function isUnlocked(stageId) {
  return (props.pet?.unlockedStages || [1]).includes(stageId)
}

function cardCls(stageId) {
  if (props.pet?.stage === stageId) return 'bg-white border-emerald-400 shadow-md'
  if (isUnlocked(stageId)) return 'bg-white border-amber-200'
  return 'bg-stone-100/80 border-stone-200'
}
</script>
```

## File: components/pet/petAnimations.css
```css
/* 小步龙轻量化 CSS 关键帧动效（无需 Spine/Live2D） */
@keyframes petFloat {
  0%, 100% { transform: translateY(0) scaleY(1); }
  50% { transform: translateY(-4px) scaleY(1.03); }
}
.pet-idle-float {
  animation: petFloat 2.6s ease-in-out infinite;
}

@keyframes petBounce {
  0%, 100% { transform: translateY(0) scale(1); }
  35% { transform: translateY(-14px) scale(1.08); }
  65% { transform: translateY(-2px) scale(0.96); }
}
.pet-bounce {
  animation: petBounce 0.55s cubic-bezier(0.34, 1.56, 0.64, 1);
}

@keyframes petWiggle {
  0%, 100% { transform: rotate(0deg); }
  25% { transform: rotate(-7deg); }
  75% { transform: rotate(7deg); }
}
.pet-wiggle {
  animation: petWiggle 0.4s ease-in-out;
}

@keyframes petHaloSpin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
.pet-halo-spin {
  animation: petHaloSpin 12s linear infinite;
}

@keyframes petPopIn {
  0% { opacity: 0; transform: scale(0.5); }
  65% { opacity: 1; transform: scale(1.1); }
  100% { opacity: 1; transform: scale(1); }
}
.pet-pop-in {
  animation: petPopIn 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
}

@keyframes petFloatUp {
  0% { opacity: 1; transform: translate(-50%, 0); }
  100% { opacity: 0; transform: translate(-50%, -28px); }
}
.pet-float-up {
  animation: petFloatUp 1.1s ease-out forwards;
}

/* 未解锁阶段自动剪影，无需单独准备灰图 */
.pet-silhouette {
  filter: brightness(0) opacity(0.25);
}
```

## File: components/pet/PetStatusCard.vue
```vue
<template>
  <div class="bg-white border-2 border-emerald-200 rounded-3xl p-4 relative select-none">
    <div class="flex items-center gap-3">
      <!-- 左侧头像区（点击摸摸头） -->
      <div class="relative shrink-0">
        <!-- 鼓励气泡 -->
        <div
          v-if="bubbleText"
          class="absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-extrabold px-2.5 py-1 rounded-full shadow-sm z-20 animate-pop"
        >
          {{ bubbleText }}
        </div>
        <!-- 经验飘字 -->
        <div
          v-if="floatExpText"
          class="absolute -top-4 left-1/2 whitespace-nowrap text-xs font-extrabold text-emerald-600 z-20 pointer-events-none pet-float-up"
        >
          {{ floatExpText }}
        </div>

        <button
          type="button"
          class="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl bg-gradient-to-b from-amber-50 to-emerald-50 border-2 border-emerald-100 flex items-center justify-center p-1 cursor-pointer focus:outline-none touch-manipulation"
          title="点我摸摸头"
          @click="onTouchPet"
        >
          <img
            :src="pet.assetUrl"
            :alt="pet.title"
            class="w-full h-full object-contain pointer-events-none"
            :class="animClass"
            draggable="false"
          />
        </button>
      </div>

      <!-- 中间信息区 -->
      <div class="flex-1 min-w-0">
        <div class="flex items-center justify-between gap-2">
          <span class="font-extrabold text-emerald-900 text-sm truncate">
            {{ pet.name }} · {{ pet.title }}
          </span>
          <div class="flex items-center gap-1 shrink-0">
            <span class="text-xs font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
              Lv.{{ pet.level }}
            </span>
            <button
              type="button"
              class="btn-bounce text-[11px] font-extrabold text-amber-800 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-full"
              @click="showGallery = true"
            >
              图鉴
            </button>
          </div>
        </div>

        <!-- 平滑经验条 -->
        <div class="h-2.5 bg-emerald-100 rounded-full overflow-hidden mt-2">
          <div
            class="h-full bg-gradient-to-r from-emerald-400 to-teal-500 rounded-full transition-all duration-500 ease-out"
            :style="{ width: pet.progress + '%' }"
          ></div>
        </div>

        <div class="flex items-center justify-between mt-1.5 gap-2">
          <span class="text-[11px] font-bold text-stone-400 truncate">
            {{ pet.isMax ? '已达最高等级' : `还差 ${pet.nextExp} 经验升级` }}
          </span>
          <button
            type="button"
            class="btn-bounce text-[11px] font-extrabold px-2.5 py-1.5 min-h-[32px] rounded-xl shrink-0"
            :class="canFeed ? 'bg-emerald-500 text-white shadow-2xs' : 'bg-stone-100 text-stone-400'"
            @click="onFeed"
          >
            {{ feedBtnText }}
          </button>
        </div>
      </div>
    </div>

    <!-- 底部状态栏 -->
    <div class="flex items-center justify-between gap-2 mt-2.5 text-[11px] font-bold text-stone-400">
      <span class="truncate">{{ pet.desc }}</span>
      <span class="flex items-center gap-1.5 shrink-0">
        <span>心情 {{ pet.mood }}</span>
        <span
          v-if="pet.moodBonus"
          class="bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded-md text-[10px] font-extrabold"
        >
          经验×1.2
        </span>
      </span>
    </div>

    <!-- 进化图鉴弹窗 -->
    <EvolutionGalleryModal
      :visible="showGallery"
      :pet="pet"
      @close="showGallery = false"
    />
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import './petAnimations.css'
import EvolutionGalleryModal from './EvolutionGalleryModal.vue'
import { store, petState, feedPet, petTouchHead, todayStr } from '../../store/app.js'
import { PET_TOUCH_QUOTES, PET_FOOD_DEFS } from '../../utils/petEngine.js'
import { showToast } from '../../store/ui.js'
import { playClickSfx, playCorrectSound } from '../../utils/audio.js'

const pet = petState
const showGallery = ref(false)
const animClass = ref('pet-idle-float')
const bubbleText = ref('')
const floatExpText = ref('')
let bubbleTimer = null
let animTimer = null
let floatTimer = null

const fedToday = computed(() => store.profile?.pet?.lastFedDate === todayStr())
const availFood = computed(() => PET_FOOD_DEFS.find((f) => (pet.value.inventory?.[f.code] || 0) > 0))
const canFeed = computed(() => !!availFood.value || !fedToday.value)

const feedBtnText = computed(() => {
  if (availFood.value) {
    const cnt = pet.value.inventory[availFood.value.code]
    return `${availFood.value.emoji} 喂${availFood.value.name.slice(2)} (×${cnt})`
  }
  if (!fedToday.value) return '🍎 每日喂食'
  return '今日已喂'
})

function triggerAnim(cls, ms = 560) {
  animClass.value = cls
  clearTimeout(animTimer)
  animTimer = setTimeout(() => {
    animClass.value = 'pet-idle-float'
  }, ms)
}

function showBubble(msg) {
  bubbleText.value = msg
  clearTimeout(bubbleTimer)
  bubbleTimer = setTimeout(() => {
    bubbleText.value = ''
  }, 2000)
}

function showFloatExp(msg) {
  floatExpText.value = msg
  clearTimeout(floatTimer)
  floatTimer = setTimeout(() => {
    floatExpText.value = ''
  }, 1150)
}

function onTouchPet() {
  playClickSfx()
  triggerAnim('pet-wiggle', 420)
  const res = petTouchHead()
  const quote = PET_TOUCH_QUOTES[Math.floor(Math.random() * PET_TOUCH_QUOTES.length)]
  showBubble(res.moodGained ? `${quote} 心情+5` : quote)
}

function onFeed() {
  const res = feedPet()
  if (!res.ok) {
    showToast(res.reason || '今天已经喂过啦')
    return
  }
  playCorrectSound()
  triggerAnim('pet-bounce', 560)
  showFloatExp(`+${res.expGained} EXP${res.moodBonus ? ' (×1.2)' : ''}`)
  showBubble(res.mode === 'food' ? `真好吃！${res.food.name}` : '吃饱啦，充满能量！')
}
</script>
```

## File: components/AppHeader.vue
```vue
<template>
  <header class="bg-white/90 backdrop-blur shadow-xs border-b border-amber-200/70 px-2.5 sm:px-5 py-2 flex items-center justify-between gap-1.5 z-30 shrink-0">
    <div class="flex items-center gap-1.5 sm:gap-2 relative">
      <!-- 孩子头像快捷切换 -->
      <div class="relative">
        <button
          class="btn-bounce flex items-center gap-1 bg-rose-50 border-2 border-rose-200 px-2.5 py-1 rounded-full text-rose-800 font-extrabold text-xs sm:text-sm shrink-0"
          title="切换小朋友档案"
          @click="childMenuOpen = !childMenuOpen"
        >
          <span class="text-base leading-none">{{ store.profile?.avatar || '🦁' }}</span>
          <span class="max-w-[4.5rem] truncate">{{ store.profile?.nickname || '乐乐' }}</span>
          <span class="text-[10px]">▾</span>
        </button>
        <div
          v-if="childMenuOpen"
          class="absolute left-0 top-full mt-1.5 w-56 bg-white rounded-2xl shadow-xl border-2 border-amber-200 p-2 z-50 space-y-1"
        >
          <div class="px-2 py-1 text-[11px] font-bold text-stone-400">切换学习小朋友</div>
          <button
            v-for="c in store.childrenList"
            :key="c.id"
            type="button"
            class="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left text-sm font-bold transition"
            :class="c.id === store.profile?.childId ? 'bg-amber-100 text-amber-900' : 'hover:bg-stone-100 text-stone-700'"
            @click="onPickChild(c.id)"
          >
            <span class="flex items-center gap-2 min-w-0">
              <span class="text-lg">{{ c.avatar || '🦁' }}</span>
              <span class="truncate">{{ c.nickname }}</span>
            </span>
            <span class="text-xs text-amber-600 shrink-0">⭐{{ c.stars }}</span>
          </button>
          <div class="border-t border-stone-100 pt-1.5 mt-1">
            <div v-if="addingChild" class="p-1.5 space-y-1.5">
              <div class="flex gap-1">
                <button
                  v-for="av in AVATARS"
                  :key="av"
                  type="button"
                  class="w-7 h-7 rounded-lg text-base flex items-center justify-center border"
                  :class="newChild.avatar === av ? 'bg-amber-100 border-amber-400' : 'border-stone-200'"
                  @click="newChild.avatar = av"
                >
                  {{ av }}
                </button>
              </div>
              <input
                v-model.trim="newChild.nickname"
                type="text"
                placeholder="输入孩子昵称（如 二宝）"
                class="w-full border border-stone-300 rounded-lg px-2 py-1 text-xs"
              />
              <div class="flex gap-1.5">
                <button type="button" class="flex-1 bg-amber-500 text-white rounded-lg py-1 text-xs font-bold" @click="onCreateChild">确定</button>
                <button type="button" class="px-2 bg-stone-100 text-stone-600 rounded-lg py-1 text-xs font-bold" @click="addingChild = false">取消</button>
              </div>
            </div>
            <button
              v-else
              type="button"
              class="w-full text-center py-1.5 rounded-xl text-xs font-extrabold text-sky-600 hover:bg-sky-50"
              @click="addingChild = true"
            >
              + 添加小朋友
            </button>
          </div>
        </div>
      </div>
      <!-- 年级学期标签 -->
      <button
        class="btn-bounce flex items-center gap-1 bg-sky-50 border-2 border-sky-200 px-2.5 py-1 rounded-full text-sky-800 font-extrabold text-xs sm:text-sm shrink-0"
        @click="requestGradeSwitch"
      >
        <span>{{ gradeLabel }}</span>
        <span class="text-[10px]">▾</span>
      </button>
      <!-- 星星余额 -->
      <button
        class="btn-bounce flex items-center gap-1 bg-amber-50 border-2 border-amber-200 px-2.5 py-1 rounded-full shrink-0"
        @click="switchTab('vault', 'shop')"
      >
        <span class="text-base leading-none">⭐</span>
        <span class="font-extrabold text-amber-600 text-sm leading-none">{{ store.profile?.stars ?? 0 }}</span>
      </button>
      <!-- 连续打卡 -->
      <button
        class="btn-bounce flex items-center gap-1 bg-orange-50 border-2 border-orange-200 px-2.5 py-1 rounded-full shrink-0"
        title="连续学习打卡天数"
        @click="switchTab('today')"
      >
        <span class="text-base leading-none">🔥</span>
        <span class="font-extrabold text-orange-600 text-sm leading-none">{{ streakDays }}</span>
      </button>
      <!-- 离线 / 同步状态徽章 -->
      <button
        class="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold btn-bounce border"
        :class="syncBadgeClass"
        title="点击立即同步"
        @click="syncNow(false)"
      >
        <span :class="syncDotClass"></span>
        <span>{{ syncText }}</span>
      </button>
    </div>

    <div class="flex items-center gap-1.5 sm:gap-2">
      <!-- 今日三科打卡气泡 -->
      <div class="hidden xs:flex items-center gap-1 bg-orange-50/80 px-2 py-1 rounded-full border border-orange-100 shrink-0">
        <div v-for="s in subjects" :key="s.k" :class="bubbleClass(s)">{{ s.label }}</div>
      </div>

      <!-- 一键静音开关 -->
      <button
        class="btn-bounce w-8 h-8 rounded-full bg-stone-100 border border-stone-200 flex items-center justify-center text-sm shrink-0"
        title="静音/开启声音"
        @click="onToggleMute"
      >
        {{ audioState.muted ? '🔇' : '🔊' }}
      </button>

      <!-- 护眼倒计时 + 演示硬锁屏图标 -->
      <div class="flex items-center gap-1 bg-emerald-50 border-2 border-emerald-200 px-2 py-1 rounded-full shrink-0">
        <button
          class="flex items-center gap-1 text-emerald-700 font-bold text-xs sm:text-sm btn-bounce"
          title="暂停/继续护眼计时"
          @click="$emit('toggle-eye')"
        >
          <span>{{ eyeRunning ? '👀' : '⏸️' }}</span>
          <span class="tabular-nums">{{ eyeFormatted }}</span>
        </button>
        <button
          class="text-xs bg-white rounded-full w-5 h-5 flex items-center justify-center shadow-xs btn-bounce"
          title="测试护眼硬锁屏"
          @click="$emit('hard-lock')"
        >
          🔒
        </button>
      </div>

      <!-- 家长后台入口（从底部主导航收拢至右上角，降低孩子误触） -->
      <button
        type="button"
        class="btn-bounce w-8 h-8 rounded-full border flex items-center justify-center text-sm shrink-0"
        :class="ui.tab === 'parent' ? 'bg-amber-500 border-amber-500 text-white shadow-xs' : 'bg-stone-100 border-stone-200 text-stone-600'"
        title="家长后台"
        @click="switchTab('parent')"
      >
        ⚙️
      </button>
    </div>
  </header>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { store, gradeLabel, isCloudMode, syncNow, streakDays, switchChildProfile, addChildProfile, activeTerm } from '../store/app.js'
import { ui, switchTab, showToast } from '../store/ui.js'
import { audioState, toggleMute } from '../utils/audio.js'

const AVATARS = ['🦁', '🐰', '🐼', '🦊', '🐯', '🦄']
const childMenuOpen = ref(false)
const addingChild = ref(false)
const newChild = reactive({ nickname: '', avatar: '🐰' })

async function onPickChild(childId) {
  childMenuOpen.value = false
  addingChild.value = false
  await switchChildProfile(childId)
}

async function onCreateChild() {
  if (!newChild.nickname) {
    showToast('请先输入小朋友昵称')
    return
  }
  const ok = await addChildProfile({
    nickname: newChild.nickname,
    avatar: newChild.avatar,
    gradeTerm: activeTerm.value,
  })
  if (ok) {
    newChild.nickname = ''
    addingChild.value = false
    childMenuOpen.value = false
  }
}

defineProps({
  eyeFormatted: { type: String, default: '15:00' },
  eyeRunning: { type: Boolean, default: true },
})
defineEmits(['toggle-eye', 'hard-lock'])

const subjects = [
  { k: 'math', label: '数', doneCls: 'bg-sky-500 border-sky-500 text-white' },
  { k: 'chinese', label: '语', doneCls: 'bg-rose-500 border-rose-500 text-white' },
  { k: 'english', label: '英', doneCls: 'bg-violet-500 border-violet-500 text-white' },
]

function bubbleClass(s) {
  const done = (store.profile?.dailyTasks?.[s.k] || 0) >= 5
  return done
    ? `w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold border-2 scale-110 ${s.doneCls}`
    : 'w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold border-2 bg-white border-gray-200 text-gray-400'
}

const syncText = computed(() => {
  if (!store.online) return `离线 (${store.pendingSync}待同步)`
  if (store.syncing) return '同步中...'
  if (store.pendingSync > 0) return `${store.pendingSync}条待同步`
  return isCloudMode.value ? '已同步' : '本地已保存'
})

const syncDotClass = computed(() => {
  if (!store.online) return 'w-2 h-2 rounded-full bg-amber-500'
  if (store.syncing || store.pendingSync > 0) return 'w-2 h-2 rounded-full bg-sky-500 animate-pulse'
  return 'w-2 h-2 rounded-full bg-emerald-500'
})

const syncBadgeClass = computed(() => {
  if (!store.online) return 'bg-amber-50 border-amber-200 text-amber-700'
  if (store.syncing || store.pendingSync > 0) return 'bg-sky-50 border-sky-200 text-sky-700'
  return 'bg-emerald-50 border-emerald-200 text-emerald-700'
})

function requestGradeSwitch() {
  switchTab('parent')
  if (!ui.parentUnlocked) showToast('请先解锁家长后台切换年级学期')
}

function onToggleMute() {
  const muted = toggleMute()
  showToast(muted ? '已开启静音模式' : '已开启声音')
}
</script>
```

## File: components/AppModal.vue
```vue
<template>
  <div
    v-show="ui.modal.visible"
    class="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
    @click.self="closeModal"
  >
    <div class="bg-white rounded-3xl max-w-sm w-full p-6 text-center shadow-xl border-4 border-amber-200 animate-pop space-y-4">
      <div class="text-5xl">{{ ui.modal.emoji }}</div>
      <h3 class="text-xl font-extrabold text-stone-800">{{ ui.modal.title }}</h3>
      <!-- eslint-disable-next-line vue/no-v-html -->
      <div class="text-sm text-stone-600 font-medium" v-html="ui.modal.bodyHtml"></div>
      <div class="flex justify-center gap-3 pt-2">
        <button
          v-for="(b, i) in ui.modal.buttons"
          :key="i"
          class="btn-bounce font-extrabold px-5 py-2.5 rounded-2xl text-sm"
          :class="b.cls || 'bg-amber-500 text-white'"
          @click="handleClick(b)"
        >
          {{ b.text }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ui, closeModal } from '../store/ui.js'

function handleClick(b) {
  closeModal()
  if (typeof b.onClick === 'function') b.onClick()
}
</script>
```

## File: components/AppNav.vue
```vue
<template>
  <nav
    class="fixed bottom-0 left-0 right-0 md:static md:w-24 lg:w-28 md:h-full bg-white/95 backdrop-blur border-t-2 md:border-t-0 md:border-r-2 border-amber-200/80 px-1 py-1.5 md:py-5 flex md:flex-col justify-around md:justify-start md:gap-3 items-center z-40 shadow-[0_-4px_12px_rgba(0,0,0,0.04)] md:shadow-none shrink-0 safe-bottom-nav"
  >
    <div class="hidden md:flex flex-col items-center mb-3">
      <span class="text-3xl">🦁</span>
      <span class="text-[11px] font-extrabold text-amber-800 mt-1">小步成长乐园</span>
    </div>

    <button
      v-for="t in tabs"
      :key="t.id"
      class="nav-btn btn-bounce flex flex-col items-center justify-center flex-1 min-w-0 md:flex-none md:w-20 py-1 md:py-2.5 rounded-2xl relative"
      :class="[
        ui.tab === t.id ? 'text-amber-600 bg-amber-50' : 'text-stone-400',
      ]"
      @click="switchTab(t.id)"
    >
      <span class="text-2xl leading-none">{{ t.icon }}</span>
      <span class="text-[11px] md:text-xs font-extrabold mt-1 whitespace-nowrap">{{ t.label }}</span>
      <span
        v-if="t.id === 'vault' && wrongCount > 0"
        class="absolute top-1 right-4 md:right-3 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white"
      ></span>
    </button>
  </nav>
</template>

<script setup>
import { computed } from 'vue'
import { store } from '../store/app.js'
import { ui, switchTab } from '../store/ui.js'

const tabs = [
  { id: 'today', icon: '🌟', label: '乐园' },
  { id: 'challenge', icon: '🎮', label: '冒险' },
  { id: 'explore', icon: '🧭', label: '探索' },
  { id: 'growth', icon: '🌱', label: '成长' },
  { id: 'vault', icon: '🎁', label: '宝库' },
]

const wrongCount = computed(() => store.profile?.wrongQuestions?.length || 0)
</script>
```

## File: components/AuthView.vue
```vue
<template>
  <div class="fixed inset-0 z-50 bg-[#FAF6ED] overflow-y-auto flex items-center justify-center p-4">
    <div class="w-full max-w-md bg-white border-4 border-amber-200 rounded-3xl p-6 sm:p-8 shadow-lg space-y-5 animate-pop my-auto">
      <div class="text-center">
        <div class="text-5xl mb-2 animate-float">🦁</div>
        <h1 class="text-2xl font-extrabold text-amber-900">
          小步成长乐园
        </h1>
        <p class="text-xs font-bold text-stone-500 mt-1">小学全科互动学习 · 手机/平板横屏自适应</p>
      </div>

      <div class="flex bg-amber-50 p-1 rounded-2xl border border-amber-100">
        <button
          class="flex-1 py-2 rounded-xl text-sm font-extrabold transition-all"
          :class="authMode === 'login' ? 'bg-white text-amber-700 shadow-xs' : 'text-stone-500'"
          @click="switchMode('login')"
        >
          账号登录
        </button>
        <button
          class="flex-1 py-2 rounded-xl text-sm font-extrabold transition-all"
          :class="authMode === 'register' ? 'bg-white text-amber-700 shadow-xs' : 'text-stone-500'"
          @click="switchMode('register')"
        >
          新用户注册
        </button>
      </div>

      <div class="space-y-3">
        <div>
          <label class="block text-xs font-bold text-stone-600 mb-1">家长账号 / 邮箱</label>
          <input
            v-model="username"
            type="text"
            placeholder="例如：parent@home.com"
            autocomplete="username"
            class="w-full border-2 border-stone-200 rounded-2xl px-4 py-3 text-sm font-bold outline-none focus:border-amber-400"
          />
        </div>
        <div>
          <label class="block text-xs font-bold text-stone-600 mb-1">登录密码</label>
          <input
            v-model="password"
            type="password"
            placeholder="请输入至少 4 位密码"
            autocomplete="current-password"
            class="w-full border-2 border-stone-200 rounded-2xl px-4 py-3 text-sm font-bold outline-none focus:border-amber-400"
            @keyup.enter="handleSubmit"
          />
        </div>
        <div class="text-xs font-bold text-rose-500 min-h-[16px]">{{ error }}</div>
        <button
          class="w-full btn-bounce bg-amber-500 text-white font-extrabold py-3.5 rounded-2xl text-base shadow-sm disabled:opacity-60"
          :disabled="loading"
          @click="handleSubmit"
        >
          {{ loading ? '处理中...' : authMode === 'login' ? '登 录' : '注 册 并 登 录' }}
        </button>
      </div>

      <div class="relative flex items-center py-0.5">
        <div class="flex-grow border-t border-stone-200"></div>
        <span class="shrink-0 mx-3 text-xs font-bold text-stone-400">或者</span>
        <div class="flex-grow border-t border-stone-200"></div>
      </div>

      <button
        class="w-full btn-bounce bg-emerald-50 border-2 border-emerald-200 text-emerald-700 font-extrabold py-3 rounded-2xl text-sm"
        @click="handleGuest"
      >
        🚀 一键游客体验（免注册，立即试用）
      </button>

      <!-- 折叠：PocketBase 后端配置 -->
      <div class="pt-2 border-t border-stone-100">
        <button class="w-full flex items-center justify-between text-xs font-bold text-stone-500 py-1" @click="showServerConfig = !showServerConfig">
          <span>⚙️ 自建 PocketBase 服务器配置</span>
          <span>{{ showServerConfig ? '▴' : '▾' }}</span>
        </button>
        <div v-show="showServerConfig" class="mt-2 bg-stone-50 p-3 rounded-2xl border border-stone-200 space-y-2">
          <p class="text-[11px] text-stone-500 leading-relaxed">
            留空时使用<b>本地多账号持久化</b>；填入你的 PocketBase 域名（如 <code>https://study.yourdomain.com</code>）即可云端同步。
          </p>
          <input
            v-model="pbUrl"
            type="url"
            placeholder="https://study.yourdomain.com"
            class="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs font-bold outline-none focus:border-amber-400"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { submitAuth, guestLogin, store } from '../store/app.js'

const authMode = ref('login')
const username = ref('')
const password = ref('')
const pbUrl = ref(store.pbUrl || '')
const error = ref('')
const loading = ref(false)
const showServerConfig = ref(false)

function switchMode(mode) {
  authMode.value = mode
  error.value = ''
}

async function handleSubmit() {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    const res = await submitAuth(authMode.value, username.value, password.value, pbUrl.value)
    if (!res.ok) error.value = res.error
  } finally {
    loading.value = false
  }
}

function handleGuest() {
  guestLogin()
}
</script>
```

## File: components/ChallengeModule.vue
```vue
<template>
  <section class="space-y-4">
    <!-- ================= 地图页 ================= -->
    <template v-if="phase === 'map'">
      <div class="bg-white border-4 border-violet-200 rounded-3xl p-5 shadow-sm">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 class="text-xl font-extrabold text-violet-900">🎮 课程冒险</h3>
            <p class="text-xs text-stone-500 mt-1">{{ termLabel }} · 跟着课本目录一关一关闯</p>
            <div class="flex flex-wrap items-center gap-1.5 mt-2">
              <button type="button" class="btn-bounce text-[11px] font-extrabold bg-sky-50 border border-sky-200 text-sky-700 px-2.5 py-1 rounded-full" @click="switchTab('math')">🧮 数学乐园</button>
              <button type="button" class="btn-bounce text-[11px] font-extrabold bg-rose-50 border border-rose-200 text-rose-700 px-2.5 py-1 rounded-full" @click="switchTab('chinese')">📖 语文城堡</button>
              <button type="button" class="btn-bounce text-[11px] font-extrabold bg-indigo-50 border border-indigo-200 text-indigo-700 px-2.5 py-1 rounded-full" @click="switchTab('english')">🔤 英语岛</button>
            </div>
          </div>
          <div v-if="hasToc" class="text-right bg-violet-50 border border-violet-100 rounded-2xl px-3 py-2">
            <div class="text-xs font-bold text-stone-500">已通关 {{ clearedCount }} / {{ totalPlayable }} 关</div>
            <div class="text-sm font-extrabold text-amber-600">共 ⭐{{ totalStars }}</div>
          </div>
        </div>

        <div
          v-if="!hasToc"
          class="mt-4 bg-stone-50 border-2 border-dashed border-stone-200 rounded-2xl p-6 text-center text-sm font-bold text-stone-400"
        >
          这本教材的闯关地图还在准备中，先去一年级上册 / 下册闯关吧
        </div>

        <div v-else class="flex flex-wrap gap-2 mt-4">
          <button
            v-for="s in subjects"
            :key="s.id"
            :data-subject="s.id"
            class="btn-bounce px-4 py-2 rounded-2xl border-2 text-sm font-extrabold flex items-center gap-1.5"
            :class="
              activeSubject === s.id
                ? 'bg-violet-500 border-violet-500 text-white shadow-sm'
                : 'bg-white border-stone-200 text-stone-600'
            "
            @click="activeSubject = s.id"
          >
            <span>{{ s.icon }} {{ s.label }}</span>
            <span class="text-[11px] font-bold opacity-80">{{ subjectProgressText(s) }}</span>
          </button>
        </div>
      </div>

      <template v-if="hasToc && currentSubject">
        <div
          v-for="g in currentSubject.groups"
          :key="g.id"
          class="bg-white border-2 border-stone-200 rounded-2xl p-4"
        >
          <div class="flex items-center justify-between gap-2 mb-3">
            <h4 class="font-extrabold text-stone-700 text-sm">{{ g.title }}</h4>
            <span class="text-[11px] font-bold text-stone-400 shrink-0">{{ groupProgressText(g) }}</span>
          </div>

          <div v-if="!g.items.length" class="text-xs font-bold text-stone-400 py-3 text-center">
            这个板块暂时没有可闯的关卡
          </div>

          <div v-else class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            <button
              v-for="lv in g.items"
              :key="lv.key"
              :data-level="lv.key"
              class="btn-bounce text-left rounded-2xl border-2 p-3 min-h-[76px] flex flex-col justify-between transition-colors"
              :class="cardClass(lv)"
              @click="onLevelClick(lv)"
            >
              <div>
                <div class="flex items-start gap-1.5">
                  <span class="text-[10px] font-extrabold text-stone-400 mt-0.5 shrink-0">{{ stationLabel(lv) }}</span>
                  <div class="text-xs sm:text-sm font-extrabold leading-snug break-words">{{ lv.title }}</div>
                </div>
                <div v-if="lv.subtitle" class="text-[10px] font-bold text-stone-400 mt-0.5 leading-tight">
                  {{ lv.subtitle }}
                </div>
              </div>
              <div class="mt-2 flex items-center justify-between gap-1 flex-wrap">
                <span v-if="!lv.playable" class="text-[10px] font-bold text-stone-400">待补充</span>
                <span v-else-if="!isUnlocked(lv)" class="text-[10px] font-bold text-stone-400">🔒 先过上一关</span>
                <span v-else class="text-xs tracking-tight">{{ starText(lv) }}</span>
                <span
                  v-if="toyForLevel(lv)"
                  role="button"
                  tabindex="0"
                  class="text-[10px] font-extrabold px-2 py-0.5 rounded-full border transition hover:scale-105"
                  :class="toyForLevel(lv).badgeCls"
                  @click.stop="openToy(toyForLevel(lv))"
                  @keydown.enter.stop="openToy(toyForLevel(lv))"
                >
                  {{ toyForLevel(lv).label }}
                </span>
              </div>
            </button>
          </div>
        </div>

        <!-- 古诗拓展闯关：直接解锁仓库里一上～六下全部 116 首古诗 -->
        <div v-if="activeSubject === 'poem'" class="bg-white border-2 border-orange-200 rounded-2xl p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 class="font-extrabold text-orange-900 text-sm">🏮 拓展古诗闯关（全年级 116 首）</h4>
              <p class="text-[11px] text-stone-500 mt-0.5">点选年级自由挑战接句与补字，不受本学期进度限制</p>
            </div>
            <span class="text-[11px] font-bold text-orange-700 bg-orange-50 px-2.5 py-0.5 rounded-full border border-orange-200">
              {{ extraPoemsList.length }} 首可玩
            </span>
          </div>

          <div class="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            <button
              v-for="t in POEM_EXTRA_TERMS"
              :key="t.id"
              type="button"
              class="btn-bounce shrink-0 px-2.5 py-1.5 rounded-xl text-xs font-extrabold border-2"
              :class="extraPoemTerm === t.id ? 'bg-orange-500 border-orange-500 text-white' : 'bg-white border-orange-100 text-orange-700 hover:bg-orange-50'"
              @click="loadExtraPoemTerm(t.id)"
            >
              {{ t.label }}
            </button>
          </div>

          <div v-if="extraPoemLoading" class="text-center text-xs font-bold text-orange-500 py-4">加载古诗中...</div>
          <div v-else class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            <button
              v-for="(lv, idx) in extraPoemLevels"
              :key="lv.key"
              type="button"
              class="btn-bounce text-left rounded-2xl border-2 p-3 min-h-[76px] flex flex-col justify-between transition-colors"
              :class="starsOf(lv) >= 1 ? 'bg-amber-50 border-amber-300 text-stone-800' : 'bg-orange-50/40 border-orange-200 text-stone-800 hover:border-orange-400'"
              @click="startExtraPoemLevel(lv)"
            >
              <div>
                <div class="flex items-start gap-1.5">
                  <span class="text-[10px] font-extrabold text-orange-400 mt-0.5 shrink-0">{{ String(idx + 1).padStart(2, '0') }}</span>
                  <div class="text-xs sm:text-sm font-extrabold leading-snug break-words">{{ lv.title }}</div>
                </div>
                <div class="text-[10px] font-bold text-stone-400 mt-0.5 truncate">{{ lv.subtitle }}</div>
              </div>
              <div class="mt-2 flex items-center justify-between gap-1 flex-wrap">
                <span class="text-xs tracking-tight">{{ starText(lv) }}</span>
                <span
                  role="button"
                  tabindex="0"
                  class="text-[10px] font-extrabold px-2 py-0.5 rounded-full border bg-orange-50 border-orange-300 text-orange-700"
                  @click.stop="openToy({ tab: 'chinese', sub: 'poem' })"
                  @keydown.enter.stop="openToy({ tab: 'chinese', sub: 'poem' })"
                >
                  🎋 跟读讲解
                </span>
              </div>
            </button>
          </div>
        </div>
      </template>
    </template>

    <!-- ================= 答题页 ================= -->
    <template v-else-if="phase === 'quiz' && currentQ">
      <div class="bg-white border-4 border-violet-200 rounded-3xl p-5 shadow-sm">
        <div class="flex items-center justify-between gap-2">
          <button
            class="btn-bounce bg-stone-100 text-stone-600 font-extrabold text-xs px-3 py-2 rounded-xl border-2 border-stone-200"
            @click="exitQuiz"
          >
            ✕ 返回地图
          </button>
          <div class="text-xs font-extrabold text-stone-500">第 {{ qIndex + 1 }} / {{ questions.length }} 题</div>
        </div>
        <div class="mt-2 text-center text-xs font-bold text-violet-600">{{ quizLevel?.title }}</div>

        <!-- 关卡目标条 + 连击 -->
        <div
          data-testid="challenge-goal"
          class="mt-2 flex items-center gap-2 bg-violet-50 border border-violet-100 rounded-2xl px-3 py-2"
        >
          <img :src="petAssetUrl" alt="小步龙" class="w-8 h-8 object-contain shrink-0 pointer-events-none" draggable="false" />
          <span class="text-xs font-extrabold text-violet-800 leading-snug">{{ goalText }}</span>
          <span
            v-if="combo >= 2"
            data-testid="challenge-combo"
            class="ml-auto shrink-0 bg-amber-100 border border-amber-300 text-amber-700 text-[11px] font-extrabold px-2 py-1 rounded-full animate-pop"
          >
            🔥 连击 ×{{ combo }}
          </span>
          <button
            v-else-if="toyForLevel(quizLevel)"
            type="button"
            class="btn-bounce ml-auto shrink-0 text-[11px] font-extrabold px-2.5 py-1 rounded-full border"
            :class="toyForLevel(quizLevel).badgeCls"
            @click="openToy(toyForLevel(quizLevel))"
          >
            {{ toyForLevel(quizLevel).label }} →
          </button>
        </div>

        <!-- 数学：过河搭桥 -->
        <div
          v-if="levelMode === 'math_bridge'"
          data-testid="bridge"
          class="mt-3 bg-sky-50 border-2 border-sky-100 rounded-2xl p-3"
        >
          <div class="flex items-center gap-1.5">
            <span class="text-xl shrink-0">🌳</span>
            <div
              class="grid flex-1 gap-1"
              :style="{ gridTemplateColumns: `repeat(${questions.length}, minmax(0, 1fr))` }"
            >
              <div
                v-for="(q, i) in questions"
                :key="i"
                :data-plank-state="plankState(i)"
                class="h-7 rounded-lg border-2 flex items-center justify-center text-xs font-extrabold"
                :class="plankClass(i)"
              >
                {{ plankLabel(i) }}
              </div>
            </div>
            <span class="text-xl shrink-0">🏁</span>
          </div>
          <div class="mt-1.5 flex items-center justify-between text-[11px] font-bold text-sky-700">
            <span class="inline-flex items-center gap-1"><img :src="petAssetUrl" alt="小步龙" class="w-5 h-5 object-contain inline-block" draggable="false" /> 小步龙：已铺好 {{ resolvedCount }} / {{ questions.length }} 块桥板</span>
            <span>🌊 过河搭桥</span>
          </div>
        </div>

        <!-- 题干区（按玩法换皮肤） -->
        <div
          class="mt-3 border-2 rounded-2xl p-5 min-h-[120px] flex flex-col items-center justify-center text-center"
          :class="promptPanelClass"
        >
          <div class="text-[11px] font-extrabold mb-1 text-stone-500">{{ promptTag }}</div>
          <div
            data-testid="challenge-prompt"
            class="font-extrabold text-stone-800 whitespace-pre-wrap break-words"
            :class="promptTextClass"
          >
            {{ currentQ.prompt }}
          </div>
          <button
            v-if="currentQ.audioText"
            class="btn-bounce mt-3 bg-white border-2 border-violet-300 text-violet-700 font-extrabold px-5 py-2.5 rounded-2xl text-sm shadow-sm"
            @click="playQuestionAudio"
          >
            🔊 听一听
          </button>
        </div>

        <!-- 选项 -->
        <div :class="optionsGridClass">
          <button
            v-for="(opt, idx) in currentQ.options"
            :key="idx"
            data-option
            :data-value="opt"
            class="btn-bounce border-2 font-extrabold transition-colors break-words relative"
            :class="[optionClass(opt), optionShapeClass(idx)]"
            :disabled="answered && !needsFix"
            @click="choose(opt)"
          >
            <span
              v-if="levelMode === 'chinese_orchard'"
              aria-hidden="true"
              class="absolute -top-2 -right-1.5 text-lg leading-none select-none"
            >{{ fruitEmoji(idx) }}</span>
            <span>{{ opt }}</span>
          </button>
        </div>

        <!-- 语文果园：摘字篮子 -->
        <div
          v-if="levelMode === 'chinese_orchard'"
          data-testid="orchard-basket"
          class="mt-3 flex flex-wrap items-center gap-2 bg-amber-50 border-2 border-amber-100 rounded-2xl px-3 py-2"
        >
          <span class="text-xl leading-none">🧺</span>
          <span class="text-xs font-bold text-amber-800">已摘：</span>
          <span v-if="!basketItems.length" class="text-xs font-bold text-amber-400">还没有摘到字</span>
          <span
            v-for="(b, i) in basketItems"
            :key="i"
            class="text-sm font-extrabold text-stone-800 bg-white border border-amber-200 rounded-lg px-2 py-0.5"
          >
            {{ b.char }}<span v-if="b.state === 'fixed'" class="text-[10px]">🔧</span>
          </span>
        </div>

        <!-- 反馈 / 护盾订正提示 -->
        <div
          v-if="answered"
          data-testid="challenge-feedback"
          class="mt-3 text-center text-sm font-extrabold leading-snug"
          :class="feedbackClass"
        >
          {{ feedbackText }}
        </div>
      </div>
    </template>

    <!-- ================= 结算页 ================= -->
    <template v-else-if="phase === 'result' && result">
      <div class="bg-white border-4 border-amber-200 rounded-3xl p-6 text-center shadow-sm">
        <div class="text-xs font-bold text-stone-400">{{ quizLevel?.title }}</div>
        <div class="text-4xl sm:text-5xl my-3 tracking-widest">{{ starSlots(result.stars) }}</div>
        <div class="text-xl font-extrabold text-stone-800">
          {{ result.stars === 3 ? '完美通关！' : result.stars >= 1 ? '闯关成功！' : '差一点点，再试一次吧！' }}
        </div>
        <div class="text-sm font-bold text-stone-500 mt-1.5">一次答对 {{ result.correct }} / {{ result.total }} 题</div>
        <div v-if="result.maxCombo >= 2" class="text-xs font-bold text-amber-600 mt-1">
          🔥 最高连击 ×{{ result.maxCombo }}
        </div>

        <div
          data-testid="result-chest"
          class="mt-3 inline-flex flex-col items-center gap-1 bg-amber-50 border-2 border-amber-200 rounded-2xl px-4 py-2.5"
        >
          <div class="text-3xl leading-none" :class="{ 'animate-pop': result.stars >= 1 }">{{ chestIcon }}</div>
          <div class="text-xs font-extrabold text-amber-700">{{ chestText }}</div>
        </div>

        <div
          v-if="result.stars >= 1 && quizLevel?.subject === 'poem'"
          class="mt-2 text-[11px] font-bold text-amber-700"
        >
          🏮 诗卷盖章成功（诗卷册收集后续开放）
        </div>
      </div>

      <div v-if="result.wrong.length" class="bg-white border-2 border-rose-100 rounded-2xl p-4">
        <h4 class="font-extrabold text-rose-600 text-sm mb-2">📝 错题回顾（已收进错题本）</h4>
        <div class="space-y-2">
          <div
            v-for="(w, idx) in result.wrong"
            :key="idx"
            class="bg-rose-50/60 border border-rose-100 rounded-xl px-3 py-2"
          >
            <div class="text-xs font-bold text-stone-500 break-words">{{ w.prompt }}</div>
            <div class="text-sm font-extrabold text-emerald-700 mt-0.5 break-words">✅ {{ w.answer }}</div>
          </div>
        </div>
      </div>

      <div class="flex flex-wrap justify-center gap-2.5">
        <button
          class="btn-bounce bg-violet-500 text-white font-extrabold px-5 py-3 rounded-2xl text-sm shadow-sm"
          @click="retryLevel"
        >
          🔄 再来一次
        </button>
        <button
          v-if="result.stars >= 1 && nextLevel"
          class="btn-bounce bg-emerald-500 text-white font-extrabold px-5 py-3 rounded-2xl text-sm shadow-sm"
          :title="nextLevel.title"
          @click="startLevel(nextLevel)"
        >
          ➡️ 下一关
        </button>
        <button
          class="btn-bounce bg-white text-stone-600 font-extrabold px-5 py-3 rounded-2xl text-sm border-2 border-stone-200"
          @click="backToMap"
        >
          🗺️ 返回地图
        </button>
      </div>
    </template>
  </section>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import {
  store,
  curriculum,
  activeTerm,
  activeTermMeta,
  recordStat,
  addWrongQuestion,
  recordChallengeResult,
  rewardPetFromActivity,
} from '../store/app.js'
import { ui, showToast, launchConfetti, switchTab } from '../store/ui.js'
import { playCorrectSound, playComboSound, playWrongSound, playCelebrateSound, speak } from '../utils/audio.js'
import { petInfo } from '../utils/game.js'
import { getTextbookToc } from '../data/textbookToc.js'
import { loadTermPoems } from '../data/poems/builtin.js'
import {
  buildChallengeSubjects,
  buildLevelQuestions,
  rateLevel,
  statSubject,
  resolveLevelMode,
} from '../utils/challenge.js'

// -------------------------------------------------------------------------
// 目录 → 科目/关卡
// -------------------------------------------------------------------------
const toc = computed(() => getTextbookToc(activeTerm.value))
const subjects = computed(() => buildChallengeSubjects(curriculum.value, toc.value, activeTerm.value).subjects)
const hasToc = computed(() => subjects.value.length > 0)
const termLabel = computed(() => activeTermMeta.value?.label || '当前教材')

const activeSubject = ref('chinese')
const currentSubject = computed(
  () => subjects.value.find((s) => s.id === activeSubject.value) || subjects.value[0] || null,
)

// -------------------------------------------------------------------------
// 进度与解锁
// -------------------------------------------------------------------------
function progressOf(key) {
  return store.profile?.challengeProgress?.[key] || null
}

function starsOf(lv) {
  return Math.max(0, Math.min(3, Number(progressOf(lv.key)?.stars) || 0))
}

function flatItems(subject) {
  return (subject?.groups || []).flatMap((g) => g.items || [])
}

function playableItems(subject) {
  return flatItems(subject).filter((lv) => lv.playable)
}

function isUnlocked(lv) {
  if (!lv?.playable) return false
  const subject = subjects.value.find((s) => s.id === lv.subject)
  if (!subject) return false
  const list = playableItems(subject)
  const idx = list.findIndex((x) => x.key === lv.key)
  if (idx <= 0) return true
  return starsOf(list[idx - 1]) >= 1 || starsOf(lv) >= 1
}

function subjectCleared(subject) {
  return playableItems(subject).filter((lv) => starsOf(lv) >= 1).length
}

function subjectPlayable(subject) {
  return playableItems(subject).length
}

function subjectProgressText(subject) {
  return `${subjectCleared(subject)}/${subjectPlayable(subject)}`
}

function groupProgressText(group) {
  const playable = (group.items || []).filter((lv) => lv.playable)
  return `${playable.filter((lv) => starsOf(lv) >= 1).length}/${playable.length}`
}

const allPlayableLevels = computed(() => subjects.value.flatMap((s) => playableItems(s)))
const totalPlayable = computed(() => allPlayableLevels.value.length)
const clearedCount = computed(() => allPlayableLevels.value.filter((lv) => starsOf(lv) >= 1).length)
const totalStars = computed(() => allPlayableLevels.value.reduce((sum, lv) => sum + starsOf(lv), 0))

// 站点序号：按本科目录顺序（含占位项），保证课本顺序可见
const stationNoMap = computed(() => {
  const map = new Map()
  for (const s of subjects.value) {
    flatItems(s).forEach((lv, i) => map.set(lv.key, String(i + 1).padStart(2, '0')))
  }
  return map
})

function stationLabel(lv) {
  return stationNoMap.value.get(lv.key) || ''
}

// 为闯关章节关联可亲手操作的互动玩具（点击直达，不干扰原闯关答题）
function toyForLevel(lv) {
  if (!lv) return null
  const title = String(lv.title || '')
  if (lv.subject === 'math') {
    if (lv.kind === 'money' || title.includes('人民币') || title.includes('元、角') || title.includes('购物') || title.includes('付钱')) {
      return { label: '🏪 小店', tab: 'math', sub: 'market', badgeCls: 'bg-emerald-50 border-emerald-300 text-emerald-700' }
    }
    if (title.includes('时间') || title.includes('钟')) {
      return { label: '⏰ 钟表', tab: 'math', sub: 'clock', badgeCls: 'bg-amber-50 border-amber-300 text-amber-700' }
    }
    if (title.includes('乘法') || lv.kind === 'mul') {
      return { label: '🧱 积木', tab: 'math', sub: 'interactive', topic: 'mul', badgeCls: 'bg-amber-50 border-amber-300 text-amber-700' }
    }
    if (title.includes('退位') || title.includes('20以内的减法')) {
      return { label: '🎈 破十', tab: 'math', sub: 'interactive', topic: 'break10', badgeCls: 'bg-rose-50 border-rose-300 text-rose-700' }
    }
    if (lv.kind === 'carry9' || lv.kind === 'carry876' || lv.kind === 'carry5432' || title.includes('进位') || title.includes('凑十') || title.includes('20以内')) {
      return { label: '🍎 凑十', tab: 'math', sub: 'interactive', topic: 'make10', badgeCls: 'bg-sky-50 border-sky-300 text-sky-700' }
    }
    if (lv.kind === 'add5_compare' || lv.kind === 'add10_compare' || lv.kind === 'count20_order' || title.includes('比大小') || title.includes('5以内') || title.includes('6~10') || title.includes('11~20')) {
      return { label: '⚖️ 天平', tab: 'math', sub: 'interactive', topic: 'balance', badgeCls: 'bg-emerald-50 border-emerald-300 text-emerald-700' }
    }
    return { label: '🍎 玩算理', tab: 'math', sub: 'interactive', topic: 'make10', badgeCls: 'bg-sky-50 border-sky-300 text-sky-700' }
  }
  if (lv.subject === 'chinese' && lv.kind === 'pinyin') {
    return { label: '🚂 声调车', tab: 'chinese', sub: 'pinyin', badgeCls: 'bg-pink-50 border-pink-300 text-pink-700' }
  }
  if (lv.subject === 'english') {
    return { label: '🧩 拼词台', tab: 'english', sub: 'phonics', badgeCls: 'bg-indigo-50 border-indigo-300 text-indigo-700' }
  }
  if (lv.subject === 'poem') {
    return { label: '🎋 跟读讲解', tab: 'chinese', sub: 'poem', badgeCls: 'bg-orange-50 border-orange-300 text-orange-700' }
  }
  return null
}

function openToy(toy) {
  if (!toy) return
  if (toy.topic) ui.sub.mathTopic = toy.topic
  switchTab(toy.tab, toy.sub)
}

// -------------------------------------------------------------------------
// 拓展古诗闯关（按需加载一上～六下全部 12 学期共 116 首古诗）
// -------------------------------------------------------------------------
const POEM_EXTRA_TERMS = [
  { id: 'g1_s2', label: '一下' }, { id: 'g2_s1', label: '二上' },
  { id: 'g2_s2', label: '二下' }, { id: 'g3_s1', label: '三上' },
  { id: 'g3_s2', label: '三下' }, { id: 'g4_s1', label: '四上' },
  { id: 'g4_s2', label: '四下' }, { id: 'g5_s1', label: '五上' },
  { id: 'g5_s2', label: '五下' }, { id: 'g6_s1', label: '六上' },
  { id: 'g6_s2', label: '六下' }, { id: 'g1_s1', label: '一上' },
]
const extraPoemTerm = ref('g1_s2')
const extraPoemsList = ref([])
const extraPoemLoading = ref(false)

async function loadExtraPoemTerm(termId) {
  extraPoemTerm.value = termId
  extraPoemLoading.value = true
  try {
    extraPoemsList.value = await loadTermPoems(termId)
  } finally {
    extraPoemLoading.value = false
  }
}

const extraPoemLevels = computed(() =>
  extraPoemsList.value.map((p) => ({
    key: `extra_poem::${extraPoemTerm.value}::${p.title}`,
    itemId: p.title,
    subject: 'poem',
    title: p.title,
    poemTitle: p.title,
    subtitle: p.author || '',
    kind: 'poem',
    playable: true,
    isExtraPoem: true,
  })),
)

function startExtraPoemLevel(lv) {
  const mergedCur = {
    ...curriculum.value,
    poems: extraPoemsList.value,
  }
  const qs = buildLevelQuestions(lv, mergedCur)
  if (!qs.length) {
    showToast('这首古诗暂时无法出题，换一首试试')
    return
  }
  clearTimeout(advanceTimer)
  quizLevel.value = lv
  questions.value = qs
  qIndex.value = 0
  answered.value = false
  needsFix.value = false
  picked.value = ''
  lastCorrect.value = false
  correctCount.value = 0
  wrongList.value = []
  result.value = null
  combo.value = 0
  maxCombo.value = 0
  questionResults.value = qs.map(() => null)
  phase.value = 'quiz'
}

onMounted(() => {
  loadExtraPoemTerm('g1_s2')
})

function starSlots(stars) {
  const s = Math.max(0, Math.min(3, Number(stars) || 0))
  return '⭐'.repeat(s) + '☆'.repeat(3 - s)
}

function starText(lv) {
  return starSlots(starsOf(lv))
}

function cardClass(lv) {
  if (!lv.playable) return 'bg-stone-50 border-dashed border-stone-200 text-stone-400'
  if (!isUnlocked(lv)) return 'bg-stone-100 border-stone-200 text-stone-400'
  if (starsOf(lv) >= 1) return 'bg-amber-50 border-amber-300 text-stone-800 hover:border-amber-400'
  return 'bg-white border-violet-200 text-stone-800 hover:border-violet-400'
}

// -------------------------------------------------------------------------
// 答题状态
// -------------------------------------------------------------------------
const phase = ref('map')
const quizLevel = ref(null)
const questions = ref([])
const qIndex = ref(0)
const answered = ref(false)
const needsFix = ref(false)
const picked = ref('')
const lastCorrect = ref(false)
const correctCount = ref(0)
const wrongList = ref([])
const result = ref(null)
const combo = ref(0)
const maxCombo = ref(0)
const questionResults = ref([])
let advanceTimer = null

const currentQ = computed(() => questions.value[qIndex.value] || null)

const nextLevel = computed(() => {
  const lv = quizLevel.value
  if (!lv) return null
  const subject = subjects.value.find((s) => s.id === lv.subject)
  if (!subject) return null
  const list = playableItems(subject)
  const idx = list.findIndex((x) => x.key === lv.key)
  if (idx < 0 || idx + 1 >= list.length) return null
  return list[idx + 1]
})

// -------------------------------------------------------------------------
// 玩法模板与文案
// -------------------------------------------------------------------------
const levelMode = computed(() => resolveLevelMode(quizLevel.value))
const petAssetUrl = computed(() => petInfo(store.profile?.pet || {}).assetUrl)

const goalText = computed(() => {
  const lv = quizLevel.value
  if (!lv) return ''
  if (lv.subject === 'math') return '小步龙要过河啦！答对题目搭桥板，带它到对岸'
  if (lv.subject === 'chinese') {
    if (lv.kind === 'pinyin') return '听字母，送它们上拼音小火车'
    return '听一听，把正确的字摘进篮子'
  }
  if (lv.subject === 'poem') return '补全诗句，给诗卷盖上印章'
  if (lv.subject === 'english') return '听音选词，帮小步龙找到正确的单词'
  return '闯关开始！'
})

const promptTag = computed(() => {
  const q = currentQ.value
  const lv = quizLevel.value
  if (!q || !lv) return ''
  if (levelMode.value === 'math_bridge') return '🧮 算一算'
  if (levelMode.value === 'chinese_orchard') return '🍎 听音摘字'
  if (levelMode.value === 'poem_scroll') return q.variant === 'fill' ? '🖋️ 补全诗句' : '📜 接下一句'
  if (lv.subject === 'chinese') return '🔤 拼音小火车'
  if (lv.subject === 'english') return '🔤 听音选词'
  return '🎯 闯关题'
})

const promptPanelClass = computed(() => {
  const m = levelMode.value
  if (m === 'math_bridge') return 'bg-sky-50 border-sky-100'
  if (m === 'chinese_orchard') return 'bg-emerald-50 border-emerald-200'
  if (m === 'poem_scroll') return 'bg-amber-50 border-amber-200'
  return 'bg-violet-50 border-violet-100'
})

const promptTextClass = computed(() =>
  levelMode.value === 'poem_scroll'
    ? 'font-serif text-xl sm:text-2xl leading-relaxed'
    : 'text-lg sm:text-xl',
)

const optionsGridClass = computed(() => {
  const q = currentQ.value
  if (levelMode.value === 'poem_scroll' && q?.variant === 'join') {
    return 'grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-4'
  }
  return 'grid grid-cols-2 gap-2.5 mt-4'
})

const FRUITS = ['🍎', '🍐', '🍊', '🍋', '🍇', '🍓', '🍑', '🥝']
function fruitEmoji(idx) {
  return FRUITS[idx % FRUITS.length]
}

function optionShapeClass(idx) {
  const m = levelMode.value
  if (m === 'chinese_orchard') return 'min-h-[76px] px-4 py-4 text-xl relative'
  if (m === 'poem_scroll' && currentQ.value?.variant === 'fill') return 'min-h-[76px] px-3 py-3 text-2xl text-center'
  if (m === 'poem_scroll') return 'min-h-[64px] px-4 py-3 text-sm sm:text-base text-left leading-relaxed'
  return 'min-h-[64px] px-3 py-3 text-base sm:text-lg'
}

// 数学搭桥状态
const resolvedCount = computed(() => questionResults.value.filter(Boolean).length)

function plankState(i) {
  const r = questionResults.value[i]
  if (r === 'perfect') return 'perfect'
  if (r === 'fixed') return 'fixed'
  if (i === qIndex.value) return 'current'
  return 'future'
}

function plankClass(i) {
  const s = plankState(i)
  if (s === 'perfect') return 'bg-amber-200 border-amber-400 text-amber-800'
  if (s === 'fixed') return 'bg-stone-200 border-stone-400 text-stone-600'
  if (s === 'current') return 'bg-white border-sky-300 text-sky-500 border-dashed'
  return 'bg-sky-50 border-sky-200 text-sky-300 border-dashed'
}

function plankLabel(i) {
  const s = plankState(i)
  if (s === 'perfect') return '⭐'
  if (s === 'fixed') return '🔧'
  if (s === 'current') return '…'
  return ''
}

// 语文果园篮子
const basketItems = computed(() => {
  if (levelMode.value !== 'chinese_orchard') return []
  return questions.value
    .map((q, i) => ({ char: q.answer, state: questionResults.value[i] }))
    .filter((x) => x.state)
})

// 护盾订正反馈
const feedbackText = computed(() => {
  if (!answered.value || !currentQ.value) return ''
  if (needsFix.value) {
    return `🛡️ 小步龙护盾挡住啦！正确答案是「${currentQ.value.answer}」，点一下绿色卡片记住它再继续`
  }
  if (!lastCorrect.value) return '✅ 订正成功，记住它啦！'
  if (combo.value >= 2) return `✅ 答对啦！连击 ×${combo.value}`
  return '✅ 答对啦！'
})

const feedbackClass = computed(() => (needsFix.value ? 'text-amber-600' : 'text-emerald-600'))

function clearAdvance() {
  if (advanceTimer) clearTimeout(advanceTimer)
  advanceTimer = null
}

function scrollTop() {
  const main = document.getElementById('main-content')
  if (main) main.scrollTop = 0
}

function onLevelClick(lv) {
  if (!lv.playable) {
    showToast('这一课的内容还在准备中')
    return
  }
  if (!isUnlocked(lv)) {
    showToast('先通过上一关才能解锁哦')
    return
  }
  startLevel(lv)
}

function startLevel(lv) {
  if (!lv || !lv.playable) return
  const qs = buildLevelQuestions(lv, curriculum.value)
  if (!qs.length) {
    showToast('这一关的题目还在准备中')
    return
  }
  clearAdvance()
  quizLevel.value = lv
  questions.value = qs
  qIndex.value = 0
  answered.value = false
  needsFix.value = false
  picked.value = ''
  lastCorrect.value = false
  correctCount.value = 0
  wrongList.value = []
  result.value = null
  combo.value = 0
  maxCombo.value = 0
  questionResults.value = []
  phase.value = 'quiz'
  scrollTop()
}

function playQuestionAudio() {
  const q = currentQ.value
  if (!q?.audioText) return
  speak(q.audioText, q.lang || 'zh-CN', q.rate || 0.8, q.audioKey || null)
}

function markResult(state) {
  questionResults.value[qIndex.value] = state
}

function optionClass(opt) {
  if (!answered.value) return 'bg-white border-violet-200 text-stone-800 hover:border-violet-400'
  const q = currentQ.value
  if (q && opt === q.answer) {
    if (needsFix.value) {
      return 'bg-emerald-100 border-emerald-500 text-emerald-800 ring-2 ring-emerald-300 animate-pulse'
    }
    return 'bg-emerald-100 border-emerald-400 text-emerald-800'
  }
  if (opt === picked.value) {
    return needsFix.value
      ? 'bg-rose-100 border-rose-400 text-rose-700'
      : 'bg-rose-50 border-rose-200 text-rose-400'
  }
  return 'bg-stone-50 border-stone-200 text-stone-400'
}

function choose(opt) {
  if (!currentQ.value) return
  const q = currentQ.value

  // 订正阶段：必须点中绿色正确答案才会继续
  if (needsFix.value) {
    if (opt !== q.answer) {
      showToast('点亮绿色的那个才是正确答案哦')
      return
    }
    needsFix.value = false
    markResult('fixed')
    playCorrectSound()
    clearAdvance()
    advanceTimer = setTimeout(nextQuestion, 700)
    return
  }

  if (answered.value) return
  answered.value = true
  picked.value = opt
  const ok = opt === q.answer
  lastCorrect.value = ok
  const subj = statSubject(quizLevel.value.subject)

  if (ok) {
    combo.value++
    maxCombo.value = Math.max(maxCombo.value, combo.value)
    correctCount.value++
    markResult('perfect')
    playComboSound(combo.value)
    recordStat(subj, true)
    clearAdvance()
    advanceTimer = setTimeout(nextQuestion, 800)
  } else {
    combo.value = 0
    needsFix.value = true
    wrongList.value.push({ prompt: q.wrongPrompt || q.prompt, answer: q.answer })
    playWrongSound()
    recordStat(subj, false)
    addWrongQuestion({
      type: q.type || '闯关错题',
      subject: subj,
      prompt: q.wrongPrompt || q.prompt,
      answer: q.answer,
      options: q.options,
    })
  }
}

function nextQuestion() {
  advanceTimer = null
  if (qIndex.value + 1 < questions.value.length) {
    qIndex.value++
    answered.value = false
    needsFix.value = false
    picked.value = ''
    lastCorrect.value = false
    return
  }
  finishLevel()
}

function finishLevel() {
  const total = questions.value.length
  const correct = correctCount.value
  const stars = rateLevel(correct, total)
  const res = recordChallengeResult(quizLevel.value.key, { stars, correct, total })
  result.value = {
    stars,
    correct,
    total,
    wrong: [...wrongList.value],
    gainedStars: res.gainedStars,
    improved: res.improved,
    maxCombo: maxCombo.value,
  }
  phase.value = 'result'
  scrollTop()

  if (stars >= 1) {
    // 闯关通关统一掉落对应学科食物，彻底打通 语文嫩叶 / 数学小果 / 英语糖果 三科闭环
    const lvSubj = quizLevel.value?.subject
    const dropSubj = lvSubj === 'math' ? 'math' : lvSubj === 'english' ? 'english' : 'chinese'
    rewardPetFromActivity({
      rawExp: res.gainedStars > 0 ? 12 : 4,
      subject: dropSubj,
      moodDelta: 6,
    })
  }
  if (stars === 3) {
    playCelebrateSound()
    launchConfetti()
    showToast(res.gainedStars > 0 ? `🎉 完美通关！获得 +${res.gainedStars}⭐` : '🌟 完美通关！')
  } else if (stars >= 1) {
    playCelebrateSound()
    showToast(res.gainedStars > 0 ? `🎉 闯关成功！获得 +${res.gainedStars}⭐` : '🎉 闯关成功！')
  } else {
    showToast('差一点点，再来一次吧！')
  }
}

const chestIcon = computed(() => (result.value?.stars >= 1 ? '🎁' : '📦'))

const chestText = computed(() => {
  const r = result.value
  if (!r) return ''
  if (r.gainedStars > 0) return `宝箱打开！获得 +${r.gainedStars}⭐`
  if (r.stars >= 1) return '宝箱已经开过啦，不重复发星'
  return '宝箱还差一点点，再来一次就能打开'
})

function resetQuizState() {
  clearAdvance()
  phase.value = 'map'
  quizLevel.value = null
  questions.value = []
  qIndex.value = 0
  answered.value = false
  needsFix.value = false
  picked.value = ''
  lastCorrect.value = false
  wrongList.value = []
  combo.value = 0
  maxCombo.value = 0
  questionResults.value = []
}

function exitQuiz() {
  resetQuizState()
}

function retryLevel() {
  if (quizLevel.value) startLevel(quizLevel.value)
}

function backToMap() {
  resetQuizState()
  result.value = null
  scrollTop()
}

// 切换学期 / 孩子档案时回到地图，避免串进度
watch(
  () => [activeTerm.value, store.profile?.childId],
  () => {
    resetQuizState()
    result.value = null
    if (!subjects.value.some((s) => s.id === activeSubject.value)) {
      activeSubject.value = subjects.value[0]?.id || 'chinese'
    }
  },
)

onBeforeUnmount(() => {
  clearAdvance()
})
</script>
```

## File: components/ChineseFunModule.vue
```vue
<template>
  <section class="space-y-4">
    <!-- 顶部说明 + 分类筛选 -->
    <div class="bg-white border-4 border-rose-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-3">
      <div>
        <h3 class="text-lg sm:text-xl font-extrabold text-rose-900">🎯 语文趣味拓展</h3>
        <p class="text-xs text-stone-500 mt-1">课外积累：反义词、量词搭配、成语填空、歇后语小猜谜</p>
      </div>
      <div class="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <button
          v-for="cat in CATEGORIES"
          :key="cat.id"
          type="button"
          class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2"
          :class="
            category === cat.id
              ? 'bg-rose-500 border-rose-500 text-white shadow-2xs'
              : 'bg-white border-rose-100 text-rose-800 hover:bg-rose-50'
          "
          @click="setCategory(cat.id)"
        >
          {{ cat.icon }} {{ cat.label }}
        </button>
      </div>
    </div>

    <!-- 主答题区 -->
    <div v-if="q" class="bg-white border-4 border-rose-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
      <div class="flex items-center justify-between text-xs font-extrabold">
        <span class="bg-rose-50 text-rose-700 border border-rose-200 px-3 py-1 rounded-full">{{ q.tag }}</span>
        <span class="text-amber-600">已答对 {{ solved }} 题 · 答对 +2⭐</span>
      </div>

      <div class="bg-rose-50/60 border-2 border-rose-100 rounded-2xl p-5 text-center space-y-2">
        <div class="text-xl sm:text-2xl font-extrabold text-stone-800 leading-relaxed">{{ q.prompt }}</div>
        <button type="button" class="text-xs font-bold text-rose-600 hover:underline" @click="speakPrompt">
          🔊 听一听题目
        </button>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <button
          v-for="opt in q.options"
          :key="opt"
          type="button"
          class="btn-bounce py-4 px-2 rounded-2xl border-2 text-lg sm:text-xl font-extrabold transition"
          :class="optionClass(opt)"
          :disabled="answered && isRight"
          @click="pickOption(opt)"
        >
          {{ opt }}
        </button>
      </div>

      <div
        v-if="answered"
        class="rounded-2xl border-2 p-4 space-y-1"
        :class="isRight ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'"
      >
        <div class="text-sm font-extrabold">{{ isRight ? '🎉 答对啦！+2⭐' : '💡 再试试看，小提示：' }}</div>
        <div class="text-xs sm:text-sm font-bold leading-relaxed">{{ q.explain }}</div>
      </div>

      <div class="flex justify-center pt-1">
        <button
          type="button"
          class="btn-bounce bg-rose-500 text-white font-extrabold px-6 py-3 rounded-2xl text-sm shadow-sm"
          @click="nextQuestion"
        >
          {{ isRight ? '🚀 下一题' : '🎲 换一题' }}
        </button>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { recordStat, rewardStars, addWrongQuestion } from '../store/app.js'
import { speak, playMagicMergeSound, playWrongSound } from '../utils/audio.js'

const CATEGORIES = [
  { id: 'all', icon: '🎲', label: '综合随机' },
  { id: 'antonym', icon: '↔️', label: '反义词' },
  { id: 'measure', icon: '📏', label: '量词搭配' },
  { id: 'idiom', icon: '📜', label: '成语填空' },
  { id: 'riddle', icon: '😄', label: '歇后语' },
]

const BANK = [
  // 反义词
  { cat: 'antonym', tag: '↔️ 反义词', prompt: '“宽” 的反义词是？', options: ['窄', '大', '长', '高'], answer: '窄', explain: '马路很宽，小巷很窄。' },
  { cat: 'antonym', tag: '↔️ 反义词', prompt: '“冷” 的反义词是？', options: ['热', '冰', '凉', '雪'], answer: '热', explain: '冬天很冷，夏天很热。' },
  { cat: 'antonym', tag: '↔️ 反义词', prompt: '“早” 的反义词是？', options: ['晚', '快', '慢', '近'], answer: '晚', explain: '早睡早起，晚上天黑得早。' },
  { cat: 'antonym', tag: '↔️ 反义词', prompt: '“深” 的反义词是？', options: ['浅', '远', '轻', '重'], answer: '浅', explain: '大海很深，小溪很浅。' },
  { cat: 'antonym', tag: '↔️ 反义词', prompt: '“高” 的反义词是？', options: ['低', '胖', '瘦', '多'], answer: '低', explain: '山很高，山脚很低。' },
  { cat: 'antonym', tag: '↔️ 反义词', prompt: '“前” 的反义词是？', options: ['后', '左', '右', '上'], answer: '后', explain: '前门进，后门出。' },
  { cat: 'antonym', tag: '↔️ 反义词', prompt: '“轻” 的反义词是？', options: ['重', '软', '硬', '新'], answer: '重', explain: '羽毛很轻，石头很重。' },
  { cat: 'antonym', tag: '↔️ 反义词', prompt: '“粗” 的反义词是？', options: ['细', '短', '直', '弯'], answer: '细', explain: '大树很粗，小草很细。' },
  { cat: 'antonym', tag: '↔️ 反义词', prompt: '“真” 的反义词是？', options: ['假', '好', '坏', '黑'], answer: '假', explain: '真金不怕火炼，真心不假。' },
  { cat: 'antonym', tag: '↔️ 反义词', prompt: '“新” 的反义词是？', options: ['旧', '老', '小', '少'], answer: '旧', explain: '新衣服和旧衣服是一对反义词。' },

  // 量词搭配
  { cat: 'measure', tag: '📏 量词搭配', prompt: '一 ( ? ) 马', options: ['匹', '头', '只', '条'], answer: '匹', explain: '马常用的量词是“匹”：一匹白马！' },
  { cat: 'measure', tag: '📏 量词搭配', prompt: '一 ( ? ) 牛', options: ['头', '匹', '朵', '把'], answer: '头', explain: '大型动物常常用“头”：一头黄牛！' },
  { cat: 'measure', tag: '📏 量词搭配', prompt: '一 ( ? ) 雨伞', options: ['把', '本', '座', '双'], answer: '把', explain: '有把手能握住的东西常常用“把”：一把伞！' },
  { cat: 'measure', tag: '📏 量词搭配', prompt: '一 ( ? ) 小河', options: ['条', '颗', '面', '张'], answer: '条', explain: '细细长长的东西常常用“条”：一条小河！' },
  { cat: 'measure', tag: '📏 量词搭配', prompt: '一 ( ? ) 红花', options: ['朵', '棵', '只', '片'], answer: '朵', explain: '花儿用“朵”：一朵红花！' },
  { cat: 'measure', tag: '📏 量词搭配', prompt: '一 ( ? ) 大树', options: ['棵', '颗', '朵', '条'], answer: '棵', explain: '植物用木字旁的“棵”：一棵大树！（小珠子用“颗”）' },
  { cat: 'measure', tag: '📏 量词搭配', prompt: '一 ( ? ) 星星', options: ['颗', '棵', '辆', '座'], answer: '颗', explain: '小小圆圆的东西用页字旁的“颗”：一颗星星！' },
  { cat: 'measure', tag: '📏 量词搭配', prompt: '一 ( ? ) 大桥', options: ['座', '间', '辆', '把'], answer: '座', explain: '高大稳固的建筑常常用“座”：一座大桥！' },
  { cat: 'measure', tag: '📏 量词搭配', prompt: '一 ( ? ) 鞋子', options: ['双', '条', '支', '台'], answer: '双', explain: '成对出现的物品用“双”：一双鞋子！' },
  { cat: 'measure', tag: '📏 量词搭配', prompt: '一 ( ? ) 汽车', options: ['辆', '艘', '架', '匹'], answer: '辆', explain: '有轮子的车用“辆”，船用“艘”，飞机用“架”！' },

  // 成语填空
  { cat: 'idiom', tag: '📜 成语填空', prompt: '画龙点 ( ? )', options: ['睛', '心', '尾', '脚'], answer: '睛', explain: '画龙点睛：比喻在关键处加上一笔，使内容更生动！' },
  { cat: 'idiom', tag: '📜 成语填空', prompt: '守株待 ( ? )', options: ['兔', '鸟', '鱼', '羊'], answer: '兔', explain: '守株待兔：不要指望不劳而获的偶然幸运。' },
  { cat: 'idiom', tag: '📜 成语填空', prompt: '亡羊补 ( ? )', options: ['牢', '门', '墙', '草'], answer: '牢', explain: '亡羊补牢：发现错误及时改正，还不算晚。' },
  { cat: 'idiom', tag: '📜 成语填空', prompt: '井底之 ( ? )', options: ['蛙', '鱼', '虫', '蛇'], answer: '蛙', explain: '井底之蛙：比喻见识短浅的人。' },
  { cat: 'idiom', tag: '📜 成语填空', prompt: '一举两 ( ? )', options: ['得', '全', '美', '空'], answer: '得', explain: '一举两得：做一件事同时得到两样好处！' },
  { cat: 'idiom', tag: '📜 成语填空', prompt: '自相矛 ( ? )', options: ['盾', '枪', '剑', '弓'], answer: '盾', explain: '自相矛盾：说话做事前后对不上。' },
  { cat: 'idiom', tag: '📜 成语填空', prompt: '对牛弹 ( ? )', options: ['琴', '歌', '鼓', '笛'], answer: '琴', explain: '对牛弹琴：对听不懂的人讲道理没有用。' },
  { cat: 'idiom', tag: '📜 成语填空', prompt: '狐假虎 ( ? )', options: ['威', '皮', '牙', '胆'], answer: '威', explain: '狐假虎威：借着别人的势力来吓唬人。' },
  { cat: 'idiom', tag: '📜 成语填空', prompt: '水落石 ( ? )', options: ['出', '下', '飞', '沉'], answer: '出', explain: '水落石出：比喻事情的真相全部弄清楚了。' },
  { cat: 'idiom', tag: '📜 成语填空', prompt: '百发百 ( ? )', options: ['中', '好', '赢', '对'], answer: '中', explain: '百发百中：每次都打中，形容本领非常高强！' },

  // 歇后语
  { cat: 'riddle', tag: '😄 歇后语', prompt: '芝麻开花 —— ( ? )', options: ['节节高', '香喷喷', '白茫茫', '圆滚滚'], answer: '节节高', explain: '祝小朋友学习像芝麻开花一样节节高！' },
  { cat: 'riddle', tag: '😄 歇后语', prompt: '竹篮打水 —— ( ? )', options: ['一场空', '满满当当', '清凉解渴', '越打越多'], answer: '一场空', explain: '竹篮有缝隙，水全漏光了，形容白忙活一场。' },
  { cat: 'riddle', tag: '😄 歇后语', prompt: '小葱拌豆腐 —— ( ? )', options: ['一清二白', '又酸又甜', '五颜六色', '热气腾腾'], answer: '一清二白', explain: '青葱配白豆腐，比喻非常清楚明白、清白。' },
  { cat: 'riddle', tag: '😄 歇后语', prompt: '十五个吊桶打水 —— ( ? )', options: ['七上八下', '平平稳稳', '哗啦哗啦', '干干净净'], answer: '七上八下', explain: '形容心里非常紧张、不安。' },
  { cat: 'riddle', tag: '😄 歇后语', prompt: '泥菩萨过河 —— ( ? )', options: ['自身难保', '勇往直前', '顺风顺水', '乘风破浪'], answer: '自身难保', explain: '泥做的碰到水就化了，自己都顾不上自己。' },
  { cat: 'riddle', tag: '😄 歇后语', prompt: '姜太公钓鱼 —— ( ? )', options: ['愿者上钩', '满载而归', '无功而返', '顺水推舟'], answer: '愿者上钩', explain: '姜太公直钩无饵钓鱼，愿意的鱼儿自己上钩。' },
  { cat: 'riddle', tag: '😄 歇后语', prompt: '肉包子打狗 —— ( ? )', options: ['有去无回', '礼尚往来', '喜出望外', '一箭双雕'], answer: '有去无回', explain: '狗狗把肉包子吃掉啦，当然不会还回来！' },
  { cat: 'riddle', tag: '😄 歇后语', prompt: '哑巴吃黄连 —— ( ? )', options: ['有苦说不出', '甜甜蜜蜜', '笑口常开', '大声喊叫'], answer: '有苦说不出', explain: '黄连很苦，哑巴又说不出来，形容心里有委屈没法讲。' },
  { cat: 'riddle', tag: '😄 歇后语', prompt: '铁杵磨成针 —— ( ? )', options: ['功到自然成', '白费力气', '半途而废', '一蹴而就'], answer: '功到自然成', explain: '只要坚持下功夫，再难的事也能做成！' },
  { cat: 'riddle', tag: '😄 歇后语', prompt: '兔子尾巴 —— ( ? )', options: ['长不了', '甩不停', '软绵绵', '毛茸茸'], answer: '长不了', explain: '兔子尾巴天生短，形容某个情况持续不了多久。' },
]

const category = ref('all')
const q = ref(null)
const answered = ref(false)
const picked = ref('')
const isRight = ref(false)
const solved = ref(0)

const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5)

function nextQuestion() {
  const pool = category.value === 'all' ? BANK : BANK.filter((it) => it.cat === category.value)
  const item = pool[Math.floor(Math.random() * pool.length)]
  q.value = { ...item, options: shuffle(item.options) }
  answered.value = false
  picked.value = ''
  isRight.value = false
}

function setCategory(id) {
  category.value = id
  nextQuestion()
}

function speakPrompt() {
  if (!q.value) return
  speak(q.value.prompt.replace(/\(\s*\?\s*\)/g, '什么'), 'zh-CN', 0.9)
}

function optionClass(opt) {
  if (!answered.value) return 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-900'
  if (opt === q.value.answer && isRight.value) return 'bg-emerald-100 border-emerald-400 text-emerald-800'
  if (opt === picked.value && !isRight.value) return 'bg-rose-100 border-rose-400 text-rose-700 animate-shake'
  return 'bg-stone-50 border-stone-200 text-stone-400'
}

function pickOption(opt) {
  if (!q.value || (answered.value && isRight.value)) return
  picked.value = opt
  answered.value = true
  if (opt === q.value.answer) {
    isRight.value = true
    solved.value += 1
    playMagicMergeSound()
    recordStat('chinese', true)
    rewardStars(2, 'chinese', { reason: `语文趣味：${q.value.tag}`, skillTrack: 'language' })
  } else {
    isRight.value = false
    playWrongSound()
    recordStat('chinese', false)
    addWrongQuestion({
      type: '语文趣味',
      subject: 'chinese',
      prompt: q.value.prompt,
      answer: q.value.answer,
      options: q.value.options,
    })
  }
}

onMounted(() => {
  nextQuestion()
})
</script>
```

## File: components/ChineseModule.vue
```vue
<template>
  <section class="space-y-4">
    <!-- 认 · 读 · 写 · 拼 · 练 五步学习动线（借鉴猫小帅拼音结构） -->
    <div class="bg-white border-2 border-rose-200 rounded-2xl p-2 flex items-center gap-1 overflow-x-auto no-scrollbar shadow-2xs">
      <button
        v-for="(step, idx) in learningSteps"
        :key="step.key"
        type="button"
        class="btn-bounce flex-1 min-w-[64px] py-2 px-2 rounded-xl flex items-center justify-center gap-1 text-xs sm:text-sm font-extrabold transition"
        :class="
          isStepActive(step)
            ? 'bg-rose-500 text-white shadow-sm'
            : 'bg-rose-50/70 text-rose-700 hover:bg-rose-100'
        "
        @click="goLearningStep(step)"
      >
        <span class="w-5 h-5 rounded-full text-[11px] flex items-center justify-center shrink-0" :class="isStepActive(step) ? 'bg-white/25 text-white' : 'bg-white text-rose-600'">
          {{ idx + 1 }}
        </span>
        <span>{{ step.label }}</span>
      </button>
    </div>

    <!-- 子模块切换 -->
    <div class="flex bg-rose-100/80 p-1.5 rounded-2xl gap-1 overflow-x-auto no-scrollbar">
      <button
        v-for="t in subTabs"
        :key="t.id"
        class="flex-1 min-w-[82px] py-2 rounded-xl font-bold text-xs sm:text-sm"
        :class="ui.sub.chinese === t.id ? 'bg-white text-rose-700 shadow-sm' : 'text-rose-800/70'"
        @click="switchSubTab('chinese', t.id)"
      >
        {{ t.label }}
      </button>
    </div>

    <!-- ==================== 1. 自动报听写 + 纸面自查闭环 ==================== -->
    <div v-show="ui.sub.chinese === 'dictation'" class="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
      <div class="bg-white border-4 border-rose-200 rounded-3xl p-5 shadow-sm space-y-4">
        <!-- 单元选择（语文整学期内容按教材单元分组） -->
        <div v-if="unitFilterOptions.length > 2" class="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
          <button
            v-for="u in unitFilterOptions"
            :key="u.id"
            class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2"
            :class="
              selectedUnitId === u.id
                ? 'bg-rose-500 text-white border-rose-500'
                : 'bg-white text-rose-700 border-rose-200'
            "
            @click="selectDictationUnit(u.id)"
          >
            {{ u.short }}
          </button>
        </div>

        <div class="flex flex-wrap gap-2 items-center justify-between">
          <div class="flex items-center gap-1.5">
            <span class="text-xs font-extrabold text-rose-700 bg-rose-50 px-2.5 py-1 rounded-xl border border-rose-200">
              {{ dictationBadge }}
            </span>
            <button
              class="btn-bounce text-xs font-bold px-2.5 py-1 rounded-xl border-2"
              :class="dictationWrongOnly ? 'border-amber-500 bg-amber-500 text-white' : 'border-amber-300 bg-amber-50 text-amber-800'"
              @click="toggleDictationWrongOnly"
            >
              🎯 只听写错词
            </button>
          </div>
          <div class="flex items-center gap-1 text-xs font-bold text-stone-600">
            <button
              v-for="s in [3, 5, 8]"
              :key="s"
              class="px-2 py-1 rounded-lg border"
              :class="dictationIntervalSec === s ? 'border-rose-500 bg-rose-500 text-white' : 'border-rose-200 bg-white text-rose-700'"
              @click="setDictationInterval(s)"
            >
              {{ s }}秒
            </button>
          </div>
        </div>

        <div v-if="dictationPages > 1" class="flex items-center justify-between gap-2 text-[11px] sm:text-xs font-bold text-stone-600">
          <button
            class="btn-bounce px-2.5 py-1.5 rounded-xl border-2 border-rose-200 bg-rose-50 text-rose-700 disabled:opacity-40"
            :disabled="dictationPageIdx === 0"
            @click="changeDictationPage(-1)"
          >
            ⬅️ 上一组
          </button>
          <span>第 {{ dictationPageIdx + 1 }} / {{ dictationPages }} 组（每组 {{ DICTATION_GROUP_SIZE }} 个）</span>
          <button
            class="btn-bounce px-2.5 py-1.5 rounded-xl border-2 border-rose-200 bg-rose-50 text-rose-700 disabled:opacity-40"
            :disabled="dictationPageIdx >= dictationPages - 1"
            @click="changeDictationPage(1)"
          >
            下一组 ➡️
          </button>
        </div>

        <div class="bg-orange-50/80 border-2 border-orange-200 rounded-2xl p-5 text-center">
          <div class="text-sm font-bold text-orange-600">{{ dictationProgressText }}</div>
          <div class="text-6xl my-3">{{ dictationPlaying ? '🔊' : '🎧' }}</div>
          <div class="text-sm font-extrabold text-stone-700">{{ dictationHint }}</div>
        </div>

        <div class="grid grid-cols-4 gap-2">
          <button class="btn-bounce bg-stone-100 text-stone-700 font-bold py-3 rounded-2xl text-sm" @click="stepDictationWord(-1)">
            ⬅️ 上词
          </button>
          <button
            class="col-span-2 btn-bounce bg-rose-500 text-white font-extrabold py-3 rounded-2xl shadow-sm text-base"
            @click="toggleDictationPlay"
          >
            {{ dictationPlaying ? '⏸️ 暂停' : '▶️ 开始报' }}
          </button>
          <button class="btn-bounce bg-stone-100 text-stone-700 font-bold py-3 rounded-2xl text-sm" @click="stepDictationWord(1)">
            下词 ➡️
          </button>
        </div>
      </div>

      <!-- 右侧：纸面自查批改卡片 -->
      <div class="bg-white border-4 border-orange-200 rounded-3xl p-5 shadow-sm space-y-3">
        <div class="flex items-center justify-between">
          <h4 class="font-extrabold text-stone-800 text-sm">📝 纸面自查批改（点错自动入错题怪兽）</h4>
          <button
            class="text-xs font-bold bg-rose-50 text-rose-600 px-3 py-1 rounded-xl border border-rose-200"
            @click="showAnswers = !showAnswers"
          >
            {{ showAnswers ? '🙈 隐藏答案' : '👁️ 显示答案' }}
          </button>
        </div>

        <div v-show="showAnswers" class="space-y-2 max-h-[340px] overflow-y-auto pr-1">
          <div class="space-y-2">
            <div
              v-for="(w, i) in dictationWords"
              :key="w + '-' + i"
              class="flex items-center justify-between bg-rose-50/70 border border-rose-200 px-3 py-2 rounded-2xl"
            >
              <button class="font-extrabold text-stone-800 text-base" @click="speak(w, 'zh-CN', 0.8, `dict_${w}`)">
                {{ i + 1 }}. {{ w }} 🔊
              </button>
              <div class="flex gap-1.5">
                <template v-if="!marked[w]">
                  <button
                    class="btn-bounce bg-emerald-100 text-emerald-700 text-xs font-extrabold px-2.5 py-1.5 rounded-xl"
                    @click="markDictationWord(w, true)"
                  >
                    ✅ 对了
                  </button>
                  <button
                    class="btn-bounce bg-rose-100 text-rose-700 text-xs font-extrabold px-2.5 py-1.5 rounded-xl"
                    @click="markDictationWord(w, false)"
                  >
                    ❌ 错了
                  </button>
                </template>
                <span v-else-if="marked[w] === 'right'" class="text-xs font-extrabold text-emerald-600">✅ 已掌握</span>
                <span v-else class="text-xs font-extrabold text-rose-500">👾 已入错题</span>
              </div>
            </div>
          </div>
        </div>
        <div v-show="!showAnswers" class="py-10 text-center text-stone-400 text-xs font-bold">
          听写完成后，点击右上角“显示答案”逐词核对 ✅ / ❌
        </div>
      </div>
    </div>

    <!-- ==================== 2. 汉字笔顺动画 + 屏幕手写描红 ==================== -->
    <div v-show="ui.sub.chinese === 'hanzi'" class="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
      <div class="bg-white border-4 border-amber-200 rounded-3xl p-5 flex flex-col items-center shadow-sm space-y-3">
        <div class="text-xs font-bold text-amber-700">一笔一划描红练习（完成 +2⭐）</div>
        <div class="tianzige w-[240px] h-[240px] rounded-2xl border-4 border-amber-300 relative overflow-hidden touch-none">
          <!-- HanziWriter 渲染容器（仅由 JS 管理内部节点） -->
          <div v-show="!hanziFallback" ref="hanziContainer" class="absolute inset-0 flex items-center justify-center"></div>
          <!-- 离线 Canvas 兜底 -->
          <template v-if="hanziFallback">
            <span class="absolute inset-0 flex items-center justify-center text-[160px] font-bold text-stone-200 pointer-events-none select-none">
              {{ currentHanzi }}
            </span>
            <canvas
              ref="canvasRef"
              width="232"
              height="232"
              class="relative z-10 cursor-crosshair touch-none mx-auto mt-[4px]"
              @pointerdown="startDraw"
              @pointermove="moveDraw"
              @pointerup="endDraw"
              @pointercancel="endDraw"
              @pointerleave="endDraw"
            ></canvas>
          </template>
        </div>
        <div class="text-sm font-extrabold text-amber-700 min-h-[20px] text-center">{{ hanziStatus }}</div>
        <div class="flex gap-2.5 w-full justify-center">
          <button class="btn-bounce flex-1 bg-amber-500 text-white font-extrabold py-3 rounded-2xl text-sm shadow-sm" @click="animateCurrentHanzi">
            ▶️ 演示笔顺
          </button>
          <button class="btn-bounce flex-1 bg-emerald-500 text-white font-extrabold py-3 rounded-2xl text-sm shadow-sm" @click="startHanziQuiz">
            ✍️ 开始描红
          </button>
        </div>
      </div>

      <div class="bg-white border-4 border-rose-100 rounded-3xl p-5 shadow-sm space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h4 class="font-extrabold text-stone-800 text-sm">
            选择生字（{{ currentHanziUnitLabel }} · {{ hanziChars.length }} 字）
          </h4>
          <button
            class="btn-bounce shrink-0 text-xs font-bold bg-rose-50 text-rose-600 px-3 py-1.5 rounded-xl border border-rose-200"
            @click="speakCurrentHanzi"
          >
            🔊 读这个字
          </button>
        </div>
        <div v-if="hanziUnitOptions.length > 2" class="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
          <button
            v-for="u in hanziUnitOptions"
            :key="u.id"
            class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2"
            :class="
              hanziUnitId === u.id
                ? 'bg-amber-500 text-white border-amber-500'
                : 'bg-white text-amber-700 border-amber-200'
            "
            @click="selectHanziUnit(u.id)"
          >
            {{ u.short }}
          </button>
        </div>
        <div class="grid grid-cols-4 gap-2.5">
          <button
            v-for="ch in hanziPageChars"
            :key="ch"
            class="btn-bounce py-3 rounded-2xl border-2 text-2xl font-extrabold"
            :class="ch === currentHanzi ? 'bg-amber-500 text-white border-amber-500' : 'bg-amber-50 text-stone-800 border-amber-200'"
            @click="selectHanziChar(ch)"
          >
            {{ ch }}
          </button>
        </div>
        <div v-if="hanziPages > 1" class="flex items-center justify-between gap-2 text-[11px] sm:text-xs font-bold text-stone-600">
          <button
            class="btn-bounce px-2.5 py-1.5 rounded-xl border-2 border-amber-200 bg-amber-50 text-amber-700 disabled:opacity-40"
            :disabled="hanziPageIdx === 0"
            @click="changeHanziPage(-1)"
          >
            ⬅️ 上一页
          </button>
          <span>第 {{ hanziPageIdx + 1 }} / {{ hanziPages }} 页（每页 {{ HANZI_PAGE_SIZE }} 字）</span>
          <button
            class="btn-bounce px-2.5 py-1.5 rounded-xl border-2 border-amber-200 bg-amber-50 text-amber-700 disabled:opacity-40"
            :disabled="hanziPageIdx >= hanziPages - 1"
            @click="changeHanziPage(1)"
          >
            下一页 ➡️
          </button>
        </div>
      </div>
    </div>

    <!-- ==================== 3. 拼音拼装台（声调小车）+ 听音选字 ==================== -->
    <div v-show="ui.sub.chinese === 'pinyin'" class="space-y-3">
      <div class="flex items-center justify-center gap-2">
        <button
          type="button"
          class="btn-bounce px-4 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold border-2"
          :class="pinyinView === 'lab' ? 'bg-pink-500 text-white border-pink-500' : 'bg-white text-pink-700 border-pink-200'"
          @click="pinyinView = 'lab'"
        >
          🚂 声调小车拼装
        </button>
        <button
          type="button"
          class="btn-bounce px-4 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold border-2"
          :class="pinyinView === 'quiz' ? 'bg-pink-500 text-white border-pink-500' : 'bg-white text-pink-700 border-pink-200'"
          @click="pinyinView = 'quiz'"
        >
          🎧 听音选字
        </button>
      </div>

      <PinyinLab v-if="pinyinView === 'lab'" />

      <div v-show="pinyinView === 'quiz'" class="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
        <div class="bg-white border-4 border-pink-200 rounded-3xl p-6 text-center shadow-sm">
          <div class="text-xs font-bold text-pink-500 mb-2">听声音选汉字 (+2⭐ · 错超过1次不给星)</div>
          <button
            class="btn-bounce mx-auto w-24 h-24 rounded-full bg-gradient-to-br from-pink-400 to-rose-500 text-white text-4xl shadow-md flex items-center justify-center my-3 border-4 border-pink-200"
            @click="playPinyinAudio"
          >
            🔊
          </button>
          <div class="text-sm font-bold text-stone-600">点击大喇叭再听一遍</div>
          <div class="min-h-[28px] text-base font-extrabold mt-2" :class="pinyinFeedback.cls">{{ pinyinFeedback.text }}</div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <button
            v-for="opt in pinyinOptions"
            :key="opt"
            class="btn-bounce bg-white border-2 border-pink-200 rounded-3xl py-6 text-4xl font-extrabold text-stone-800 shadow-sm"
            @click="answerPinyin(opt)"
          >
            {{ opt }}
          </button>
        </div>
      </div>
    </div>

    <!-- ==================== 4. 古诗打卡 + 全部年级古诗宝库 + 跟读录音回放 ==================== -->
    <div v-show="ui.sub.chinese === 'poem'" class="space-y-4">
      <!-- 按年级学期自由切换（盘活仓库全部 12 学期古诗） -->
      <div class="bg-orange-50/70 border-2 border-orange-200 rounded-2xl p-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <button
          type="button"
          class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border"
          :class="poemTermFilter === 'current' ? 'bg-orange-500 text-white border-orange-500' : 'bg-white text-orange-700 border-orange-200'"
          @click="selectPoemTerm('current')"
        >
          本学期
        </button>
        <button
          v-for="t in ALL_POEM_TERMS"
          :key="t.id"
          type="button"
          class="btn-bounce shrink-0 px-2.5 py-1.5 rounded-xl text-xs font-bold border"
          :class="poemTermFilter === t.id ? 'bg-orange-500 text-white border-orange-500' : 'bg-white text-orange-700 border-orange-200'"
          @click="selectPoemTerm(t.id)"
        >
          {{ t.label }}
        </button>
      </div>

      <div v-if="poemLoading" class="text-center text-xs font-bold text-orange-600 py-4">古诗加载中...</div>

      <div v-else class="flex gap-2 justify-center flex-wrap">
        <button
          v-for="(p, i) in poems"
          :key="p.title"
          class="btn-bounce px-4 py-1.5 rounded-xl font-bold text-sm border-2"
          :class="i === currentPoemIdx ? 'bg-orange-500 text-white border-orange-500' : 'bg-white text-orange-700 border-orange-200'"
          @click="selectPoem(i)"
        >
          《{{ p.title }}》
        </button>
      </div>

      <div v-if="poem" class="bg-white border-4 border-orange-200 rounded-3xl p-5 sm:p-6 text-center shadow-sm">
        <div class="text-2xl font-extrabold text-stone-800">{{ poem.title }}</div>
        <div class="text-sm font-bold text-stone-500 mt-1 mb-4">{{ poem.author }}</div>
        <div class="space-y-3 text-2xl sm:text-3xl font-extrabold text-stone-800 leading-loose">
          <div v-for="(line, li) in poem.lines" :key="li">
            <template v-for="([ch, py], ci) in line" :key="ci">
              <span v-if="!py">{{ ch }}</span>
              <button
                v-else-if="poemBlankMode && ci % 2 === 1 && !revealed.has(li + '-' + ci)"
                class="inline-block bg-amber-100 text-amber-500 px-2 rounded-lg mx-0.5 border border-amber-300"
                @click="revealPoemChar(li, ci)"
              >
                ?
              </button>
              <ruby v-else>{{ ch }}<rt>{{ py }}</rt></ruby>
            </template>
          </div>
        </div>
        <div class="mt-6 flex flex-wrap justify-center gap-2.5">
          <button class="btn-bounce bg-orange-500 text-white font-extrabold px-4 py-3 rounded-2xl shadow-sm text-sm" @click="readCurrentPoem">
            🔊 整首朗读
          </button>
          <button
            class="btn-bounce font-extrabold px-4 py-3 rounded-2xl text-sm border-2"
            :class="poemBlankMode ? 'bg-orange-100 text-orange-800 border-orange-300' : 'bg-amber-100 text-amber-800 border-amber-300'"
            @click="togglePoemBlankMode"
          >
            {{ poemBlankMode ? '📖 显示全文' : '🧩 挖空背诵' }}
          </button>
          <button
            class="btn-bounce font-extrabold px-4 py-3 rounded-2xl text-sm border-2"
            :class="
              poemRec.state.recording
                ? 'animate-pulse bg-rose-500 text-white border-rose-500'
                : 'bg-rose-50 text-rose-700 border-rose-300'
            "
            @click="poemRec.toggle"
          >
            {{ poemRec.state.recording ? '⏹️ 停止录音' : '🎙️ 跟读录音' }}
          </button>
          <button
            v-show="poemRec.state.hasUrl"
            class="btn-bounce bg-sky-50 text-sky-700 border-2 border-sky-300 font-extrabold px-4 py-3 rounded-2xl text-sm"
            @click="poemRec.play"
          >
            ▶️ 听我读的
          </button>
          <button class="btn-bounce bg-emerald-500 text-white font-extrabold px-4 py-3 rounded-2xl shadow-sm text-sm" @click="completePoemCheckin">
            ✅ 打卡 (+2⭐)
          </button>
        </div>

        <div class="mt-4 flex flex-wrap justify-center gap-2.5">
          <button
            class="btn-bounce font-extrabold px-4 py-2 rounded-2xl text-sm border-2"
            :class="poemNoteOpen ? 'bg-sky-100 text-sky-800 border-sky-300' : 'bg-white text-sky-700 border-sky-200'"
            @click="poemNoteOpen = !poemNoteOpen"
          >
            {{ poemNoteOpen ? '📕 收起讲解' : '📖 看讲解' }}
          </button>
          <button
            class="btn-bounce font-extrabold px-4 py-2 rounded-2xl text-sm border-2"
            :class="poemRetellOpen ? 'bg-rose-100 text-rose-800 border-rose-300' : 'bg-white text-rose-700 border-rose-200'"
            @click="poemRetellOpen = !poemRetellOpen"
          >
            {{ poemRetellOpen ? '🙈 收起提示' : '🗣️ 我讲给你听' }}
          </button>
        </div>

        <div v-if="poemNoteOpen" class="mt-4 text-left bg-sky-50/60 border-2 border-sky-100 rounded-2xl p-4 sm:p-5 space-y-3">
          <template v-if="poemNote">
            <div v-if="poemNote.translation">
              <div class="text-sm font-extrabold text-sky-800 mb-1">这首诗在说什么</div>
              <p class="text-sm text-stone-700 leading-relaxed">{{ poemNote.translation }}</p>
            </div>
            <div v-if="poemNote.notes && poemNote.notes.length">
              <div class="text-sm font-extrabold text-sky-800 mb-1">词语小注释</div>
              <div class="flex flex-wrap gap-2">
                <span
                  v-for="(n, ni) in poemNote.notes"
                  :key="ni"
                  class="bg-white border border-sky-200 rounded-xl px-3 py-1.5 text-sm text-stone-700"
                >
                  <b class="text-sky-700">{{ n.word }}</b>：{{ n.meaning }}
                </span>
              </div>
            </div>
            <div v-if="poemNote.famousLines && poemNote.famousLines.length">
              <div class="text-sm font-extrabold text-sky-800 mb-1">记住这两句</div>
              <p class="text-base font-bold text-stone-800">{{ poemNote.famousLines.join('　') }}</p>
            </div>
            <div v-if="poemNote.appreciation">
              <div class="text-sm font-extrabold text-sky-800 mb-1">好在哪里</div>
              <p class="text-sm text-stone-700 leading-relaxed">{{ poemNote.appreciation }}</p>
            </div>
            <div v-if="poemNote.background">
              <div class="text-sm font-extrabold text-sky-800 mb-1">小故事</div>
              <p class="text-sm text-stone-700 leading-relaxed">{{ poemNote.background }}</p>
            </div>
            <p class="text-xs text-stone-400 pt-1">讲解数据来源：PoeMath（Apache-2.0），由 poem-viz 整理</p>
          </template>
          <p v-else class="text-sm text-stone-500">这首诗暂时还没有讲解，先大声读几遍吧！</p>
        </div>

        <div v-if="poemRetellOpen" class="mt-4 text-left bg-rose-50/60 border-2 border-rose-100 rounded-2xl p-4 sm:p-5">
          <div class="text-sm font-extrabold text-rose-800 mb-2">合上书，讲给爸爸妈妈听：</div>
          <ol class="list-decimal list-inside space-y-2 text-sm text-stone-700">
            <li v-for="(q, qi) in retellQuestions" :key="qi">{{ q }}</li>
          </ol>
          <p class="text-xs text-stone-400 mt-3">讲完再打卡，记得更牢哦</p>
        </div>
      </div>
    </div>

    <!-- ==================== 5. 语文课外趣味拓展 ==================== -->
    <ChineseFunModule v-if="ui.sub.chinese === 'fun'" />
  </section>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import HanziWriterLib from 'hanzi-writer'
import PinyinLab from './PinyinLab.vue'
import ChineseFunModule from './ChineseFunModule.vue'
import { loadTermPoems } from '../data/poems/builtin.js'
import { curriculum, store, gradeLabel, recordStat, rewardStars, addWrongQuestion, saveProfile } from '../store/app.js'
import { buildChineseUnits } from '../data/curriculum.js'
import { ui, switchSubTab, showToast, launchConfetti } from '../store/ui.js'
import {
  speak,
  playCorrectSound,
  playWrongSound,
  playCelebrateSound,
} from '../utils/audio.js'
import { useVoiceRecorder } from '../composables/useVoiceRecorder.js'

const HanziWriter = HanziWriterLib?.default || HanziWriterLib

const subTabs = [
  { id: 'dictation', label: '✍️ 报听写' },
  { id: 'hanzi', label: '🖌️ 笔顺描红' },
  { id: 'pinyin', label: '🚂 拼音拼装' },
  { id: 'poem', label: '🎋 古诗跟读' },
  { id: 'fun', label: '🎯 趣味拓展' },
]

const pinyinView = ref('lab')
const learningSteps = [
  { key: 'know', label: '认', sub: 'pinyin', pinyinView: 'quiz' },
  { key: 'read', label: '读', sub: 'poem' },
  { key: 'write', label: '写', sub: 'hanzi' },
  { key: 'spell', label: '拼', sub: 'pinyin', pinyinView: 'lab' },
  { key: 'practice', label: '练', sub: 'dictation' },
]

function isStepActive(step) {
  if (ui.sub.chinese !== step.sub) return false
  if (step.pinyinView) return pinyinView.value === step.pinyinView
  return true
}

function goLearningStep(step) {
  if (step.pinyinView) pinyinView.value = step.pinyinView
  switchSubTab('chinese', step.sub)
}

// =========================================================================
// 1. 报听写
// =========================================================================
const chineseUnits = computed(() => buildChineseUnits(curriculum.value, gradeLabel.value))

// ---- 听写：单元筛选 + 每组 10 个 ----
const DICTATION_GROUP_SIZE = 10
const selectedUnitId = ref('all')
const unitFilterOptions = computed(() => [
  { id: 'all', short: '全部' },
  ...chineseUnits.value.map((u) => ({ id: u.id, short: u.title.split('·')[0].trim() })),
])
const selectedUnit = computed(() => chineseUnits.value.find((u) => u.id === selectedUnitId.value) || null)
const currentUnitLabel = computed(() => selectedUnit.value?.title || gradeLabel.value)

const wrongSnapshot = ref([])
const dictationWrongOnly = ref(false)
const dictationPageIdx = ref(0)
const dictationPool = computed(() => {
  if (dictationWrongOnly.value) return wrongSnapshot.value
  if (selectedUnit.value) return selectedUnit.value.chars
  return chineseUnits.value.flatMap((u) => u.chars)
})
const dictationPages = computed(() => Math.max(1, Math.ceil(dictationPool.value.length / DICTATION_GROUP_SIZE)))
const dictationWords = computed(() => {
  const page = Math.min(dictationPageIdx.value, dictationPages.value - 1)
  return dictationPool.value.slice(page * DICTATION_GROUP_SIZE, (page + 1) * DICTATION_GROUP_SIZE)
})
const dictationIdx = ref(0)
const dictationIntervalSec = ref(5)
const dictationPlaying = ref(false)
const dictationHint = ref('点击“开始报”，孩子在纸上写完后在右侧自查')
const showAnswers = ref(false)
const marked = reactive({})
let dictationTimer = null

const dictationBadge = computed(() =>
  dictationWrongOnly.value
    ? `错词本 (${dictationPool.value.length}个)`
    : `${currentUnitLabel.value} (${dictationPool.value.length}字)`,
)

const dictationProgressText = computed(() => {
  const total = dictationWords.value.length
  if (!total) return '暂无可听写内容'
  const scope = dictationWrongOnly.value ? '错词本 · ' : selectedUnit.value ? '' : `${currentUnitLabel.value} · `
  const group = dictationPages.value > 1 ? `第 ${dictationPageIdx.value + 1} 组 · ` : ''
  return `${scope}${group}第 ${Math.min(dictationIdx.value + 1, total)} / ${total} 个`
})

function resetDictationProgress() {
  stopDictationPlay()
  dictationIdx.value = 0
  Object.keys(marked).forEach((k) => delete marked[k])
}

function initDictationForTerm() {
  if (selectedUnitId.value !== 'all' && !chineseUnits.value.some((u) => u.id === selectedUnitId.value)) {
    selectedUnitId.value = 'all'
  }
  dictationPageIdx.value = 0
  if (dictationWrongOnly.value) wrongSnapshot.value = [...(store.profile?.wrongDictationWords || [])]
  resetDictationProgress()
}

function selectDictationUnit(id) {
  selectedUnitId.value = id
  dictationWrongOnly.value = false
  dictationPageIdx.value = 0
  resetDictationProgress()
}

function changeDictationPage(step) {
  const next = dictationPageIdx.value + step
  if (next < 0 || next >= dictationPages.value) return
  dictationPageIdx.value = next
  resetDictationProgress()
}

function toggleDictationWrongOnly() {
  if (!dictationWrongOnly.value && (!store.profile.wrongDictationWords || !store.profile.wrongDictationWords.length)) {
    showToast('目前还没有听写错词，先正常听写吧！')
    return
  }
  dictationWrongOnly.value = !dictationWrongOnly.value
  if (dictationWrongOnly.value) wrongSnapshot.value = [...store.profile.wrongDictationWords]
  dictationPageIdx.value = 0
  resetDictationProgress()
}

function setDictationInterval(sec) {
  dictationIntervalSec.value = sec
}

function speakCurrentDictationWord() {
  const w = dictationWords.value[dictationIdx.value]
  if (!w) return
  dictationHint.value = `正在播报第 ${dictationIdx.value + 1} 个词...`
  speak(`${w}，${w}`, 'zh-CN', 0.8, `dict_${w}`)
}

function stopDictationPlay() {
  dictationPlaying.value = false
  clearTimeout(dictationTimer)
}

function scheduleNextDictation() {
  clearTimeout(dictationTimer)
  dictationTimer = setTimeout(() => {
    if (!dictationPlaying.value) return
    dictationIdx.value++
    if (dictationIdx.value >= dictationWords.value.length) {
      stopDictationPlay()
      playCelebrateSound()
      dictationHint.value = '🎉 全部报完啦！请在右侧核对答案！'
      rewardStars(2, 'chinese')
      showToast('听写完成！奖励 +2⭐')
    } else {
      speakCurrentDictationWord()
      scheduleNextDictation()
    }
  }, dictationIntervalSec.value * 1000 + 1800)
}

function toggleDictationPlay() {
  if (!dictationWords.value.length) return
  if (dictationPlaying.value) {
    stopDictationPlay()
    return
  }
  if (dictationIdx.value >= dictationWords.value.length) dictationIdx.value = 0
  dictationPlaying.value = true
  showToast('🎧 开始报听写啦！')
  speakCurrentDictationWord()
  scheduleNextDictation()
}

function stepDictationWord(d) {
  const len = dictationWords.value.length
  if (!len) return
  dictationIdx.value = Math.max(0, Math.min(len - 1, dictationIdx.value + d))
  speakCurrentDictationWord()
}

function markDictationWord(word, isRight) {
  recordStat('chinese', isRight)
  if (isRight) {
    playCorrectSound()
    store.profile.wrongDictationWords = (store.profile.wrongDictationWords || []).filter((w) => w !== word)
    marked[word] = 'right'
    saveProfile()
  } else {
    playWrongSound()
    if (!store.profile.wrongDictationWords) store.profile.wrongDictationWords = []
    if (!store.profile.wrongDictationWords.includes(word)) store.profile.wrongDictationWords.push(word)
    addWrongQuestion({
      type: '语文听写',
      prompt: `听写易错词：“${word}”`,
      answer: word,
      options: [word, '再写一遍', '已订正'],
    })
    saveProfile()
    marked[word] = 'wrong'
  }
}

// 离开听写模块时停止自动播报
watch(
  () => `${ui.tab}:${ui.sub.chinese}`,
  (v) => {
    if (v !== 'chinese:dictation') stopDictationPlay()
  },
)

// =========================================================================
// 2. 汉字笔顺描红（HanziWriter + 离线 Canvas 兜底）
// =========================================================================
const HANZI_PAGE_SIZE = 16
const allHanziChars = computed(() => [...new Set(curriculum.value.hanzi || [])])
const hanziUnits = computed(() =>
  chineseUnits.value
    .map((u) => ({
      id: u.id,
      title: u.title,
      short: u.title.split('·')[0].trim(),
      chars: [...new Set(u.chars.filter((ch) => Array.from(ch).length === 1 && /[\u4e00-\u9fa5]/.test(ch)))],
    }))
    .filter((u) => u.chars.length),
)
const hanziUnitOptions = computed(() => [{ id: 'all', short: '全部' }, ...hanziUnits.value])
const hanziUnitId = ref('all')
const hanziPageIdx = ref(0)
const hanziChars = computed(() => {
  const unit = hanziUnits.value.find((u) => u.id === hanziUnitId.value)
  return unit ? unit.chars : allHanziChars.value
})
const hanziPages = computed(() => Math.max(1, Math.ceil(hanziChars.value.length / HANZI_PAGE_SIZE)))
const hanziPageChars = computed(() => {
  const page = Math.min(hanziPageIdx.value, hanziPages.value - 1)
  return hanziChars.value.slice(page * HANZI_PAGE_SIZE, (page + 1) * HANZI_PAGE_SIZE)
})
const currentHanziUnitLabel = computed(() => {
  const unit = hanziUnits.value.find((u) => u.id === hanziUnitId.value)
  return unit ? unit.title : gradeLabel.value
})
const currentHanzi = ref('天')
const hanziStatus = ref('')
const hanziFallback = ref(false)
const hanziContainer = ref(null)
const canvasRef = ref(null)
let hanziWriter = null
let drawing = false

function syncCurrentHanziToPage(forceSelect = false) {
  const list = hanziPageChars.value
  if (!list.length) {
    currentHanzi.value = ''
    return
  }
  if (forceSelect || !list.includes(currentHanzi.value)) {
    currentHanzi.value = list[0]
    if (ui.sub.chinese === 'hanzi') nextTick(renderCurrentHanzi)
  }
}

function initHanziForTerm() {
  hanziUnitId.value = 'all'
  hanziPageIdx.value = 0
  currentHanzi.value = hanziChars.value[0] || ''
  if (ui.sub.chinese === 'hanzi') nextTick(renderCurrentHanzi)
}

function selectHanziUnit(id) {
  hanziUnitId.value = id
  hanziPageIdx.value = 0
  syncCurrentHanziToPage(true)
}

function changeHanziPage(step) {
  const next = hanziPageIdx.value + step
  if (next < 0 || next >= hanziPages.value) return
  hanziPageIdx.value = next
  syncCurrentHanziToPage(true)
}

function selectHanziChar(ch) {
  currentHanzi.value = ch
  renderCurrentHanzi()
  speakCurrentHanzi()
}

function speakCurrentHanzi() {
  speak(currentHanzi.value, 'zh-CN', 0.8, `hz_${currentHanzi.value}`)
}

function renderFallbackCanvas() {
  hanziWriter = null
  hanziFallback.value = true
  hanziStatus.value = `当前生字：“${currentHanzi.value}”，请直接用手指在田字格内描红`
}

function renderCurrentHanzi() {
  const container = hanziContainer.value
  hanziWriter = null
  if (!container) return
  container.innerHTML = ''
  if (!currentHanzi.value) {
    hanziStatus.value = '本单元暂无可描红的生字'
    return
  }
  hanziStatus.value = `当前生字：“${currentHanzi.value}”，点击“开始描红”练一练`
  hanziFallback.value = false

  if (HanziWriter && typeof HanziWriter.create === 'function' && container) {
    try {
      hanziWriter = HanziWriter.create(container, currentHanzi.value, {
        width: 232,
        height: 232,
        padding: 12,
        showOutline: true,
        strokeColor: '#4A3F35',
        outlineColor: '#E5D5C0',
        radicalColor: '#EA580C',
        drawingColor: '#10B981',
        drawingWidth: 16,
        onLoadCharDataError: () => {
          renderFallbackCanvas()
        },
      })
      return
    } catch {}
  }
  renderFallbackCanvas()
}

function animateCurrentHanzi() {
  if (hanziWriter) hanziWriter.animateCharacter()
  else showToast('当前为离线描红模式，请直接在田字格内手写')
}

function startHanziQuiz() {
  if (hanziWriter) {
    hanziStatus.value = '✍️ 请按正确笔顺一笔一划描红...'
    hanziWriter.quiz({
      onMistake: () => {
        playWrongSound()
        hanziStatus.value = '💡 这一笔顺序不对哦，跟着提示再写'
      },
      onComplete: () => {
        playCelebrateSound()
        launchConfetti()
        recordStat('chinese', true)
        rewardStars(2, 'chinese')
        hanziStatus.value = `🎉 太棒了！“${currentHanzi.value}”写完啦！+2⭐`
      },
    })
  } else {
    hanziFallback.value = true
    clearCanvas()
    hanziStatus.value = `✍️ 请在田字格内描红“${currentHanzi.value}”`
  }
}

// ---- 离线 Canvas 手写 ----
function getCanvasCtx() {
  const cv = canvasRef.value
  if (!cv) return null
  const ctx = cv.getContext('2d')
  ctx.strokeStyle = '#10B981'
  ctx.lineWidth = 10
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  return { cv, ctx }
}

function pointerPos(e, cv) {
  const r = cv.getBoundingClientRect()
  return {
    x: (e.clientX - r.left) * (cv.width / r.width),
    y: (e.clientY - r.top) * (cv.height / r.height),
  }
}

function startDraw(e) {
  const h = getCanvasCtx()
  if (!h) return
  drawing = true
  const p = pointerPos(e, h.cv)
  h.ctx.beginPath()
  h.ctx.moveTo(p.x, p.y)
  try {
    e.target.setPointerCapture(e.pointerId)
  } catch {}
}

function moveDraw(e) {
  if (!drawing) return
  const h = getCanvasCtx()
  if (!h) return
  const p = pointerPos(e, h.cv)
  h.ctx.lineTo(p.x, p.y)
  h.ctx.stroke()
}

function endDraw() {
  drawing = false
}

function clearCanvas() {
  nextTick(() => {
    const cv = canvasRef.value
    if (cv) cv.getContext('2d').clearRect(0, 0, cv.width, cv.height)
  })
}

watch(
  () => ui.sub.chinese,
  (sub) => {
    if (sub === 'hanzi') nextTick(renderCurrentHanzi)
  },
)

// =========================================================================
// 3. 拼音识字辨音（防瞎蒙锁定）
// =========================================================================
const pinyinQ = ref(null)
const pinyinOptions = ref([])
const pinyinFeedback = reactive({ text: '', cls: '' })
const pinyinWrongCount = ref(0)
const pinyinLocked = ref(false)
let pinyinNextTimer = null

function nextPinyinQuestion() {
  pinyinFeedback.text = ''
  pinyinFeedback.cls = ''
  pinyinWrongCount.value = 0
  pinyinLocked.value = false
  const bank = curriculum.value.pinyin || []
  if (bank.length) {
    pinyinQ.value = bank[Math.floor(Math.random() * bank.length)]
    pinyinOptions.value = [...(pinyinQ.value.options || [])].sort(() => Math.random() - 0.5)
    return
  }
  // 新版整学期题库：直接从写字表生字生成“听音选字”题目，干扰项优先取同单元生字
  const allChars = allHanziChars.value
  if (!allChars.length) {
    pinyinQ.value = null
    pinyinOptions.value = []
    return
  }
  const answer = allChars[Math.floor(Math.random() * allChars.length)]
  const unit = hanziUnits.value.find((u) => u.chars.includes(answer))
  let candidates = (unit && unit.chars.length >= 4 ? unit.chars : allChars).filter((c) => c !== answer)
  if (candidates.length < 3) candidates = allChars.filter((c) => c !== answer)
  const opts = new Set([answer])
  const wanted = Math.min(4, allChars.length)
  let guard = 0
  while (opts.size < wanted && guard++ < 200) {
    opts.add(candidates[Math.floor(Math.random() * candidates.length)])
  }
  const optionList = [...opts]
  pinyinQ.value = { audio: answer, answer, options: optionList, auto: true }
  pinyinOptions.value = [...optionList].sort(() => Math.random() - 0.5)
}

function playPinyinAudio() {
  if (!pinyinQ.value) return
  const q = pinyinQ.value
  const key = q.audio === q.answer ? `hz_${q.answer}` : `py_${q.answer}`
  speak(q.audio, 'zh-CN', 0.8, key)
}

function answerPinyin(opt) {
  if (pinyinLocked.value || !pinyinQ.value) return
  const cur = pinyinQ.value
  if (opt === cur.answer) {
    playCorrectSound()
    recordStat('chinese', true)
    if (pinyinWrongCount.value <= 1) {
      pinyinFeedback.text = '🎉 答对啦！+2⭐'
      rewardStars(2, 'chinese')
    } else {
      pinyinFeedback.text = '✅ 答对啦（本题错多次不给星，已入错题）'
    }
    pinyinFeedback.cls = 'text-emerald-600'
    clearTimeout(pinyinNextTimer)
    pinyinNextTimer = setTimeout(() => {
      nextPinyinQuestion()
      playPinyinAudio()
    }, 850)
  } else {
    pinyinWrongCount.value++
    pinyinLocked.value = true
    playWrongSound()
    recordStat('chinese', false)
    pinyinFeedback.text = '💡 别急着乱点哦，再听一遍想想（锁定1.5秒）'
    pinyinFeedback.cls = 'text-rose-500'
    addWrongQuestion({
      type: '语文识字',
      prompt: `听音选字：“${cur.audio}”`,
      answer: cur.answer,
      options: cur.options,
    })
    setTimeout(() => {
      pinyinLocked.value = false
    }, 1500)
  }
}

// =========================================================================
// 4. 古诗跟读（支持切换一上～六下全部 12 学期古诗）
// =========================================================================
const ALL_POEM_TERMS = [
  { id: 'g1_s1', label: '一上' }, { id: 'g1_s2', label: '一下' },
  { id: 'g2_s1', label: '二上' }, { id: 'g2_s2', label: '二下' },
  { id: 'g3_s1', label: '三上' }, { id: 'g3_s2', label: '三下' },
  { id: 'g4_s1', label: '四上' }, { id: 'g4_s2', label: '四下' },
  { id: 'g5_s1', label: '五上' }, { id: 'g5_s2', label: '五下' },
  { id: 'g6_s1', label: '六上' }, { id: 'g6_s2', label: '六下' },
]
const poemTermFilter = ref('current')
const extraPoems = ref([])
const poemLoading = ref(false)
const poems = computed(() => (poemTermFilter.value === 'current' ? curriculum.value.poems || [] : extraPoems.value))
const currentPoemIdx = ref(0)
const poemBlankMode = ref(false)
const revealed = ref(new Set())
const poemRec = useVoiceRecorder('poem')

async function selectPoemTerm(termId) {
  poemTermFilter.value = termId
  currentPoemIdx.value = 0
  poemBlankMode.value = false
  revealed.value = new Set()
  if (termId === 'current') {
    extraPoems.value = []
    return
  }
  poemLoading.value = true
  try {
    extraPoems.value = await loadTermPoems(termId)
  } finally {
    poemLoading.value = false
  }
}

const poem = computed(() => poems.value[currentPoemIdx.value] || null)
// 讲解与复述：数据独立存放，按标题匹配；无匹配时不影响原有功能
const poemNotesGetter = ref(null)
let poemNotesPromise = null
function ensurePoemNotesLoaded() {
  if (poemNotesGetter.value) return
  if (!poemNotesPromise) {
    poemNotesPromise = import('../data/poemNotes.js')
      .then((mod) => {
        poemNotesGetter.value = mod.getPoemNote
      })
      .catch(() => {})
  }
}
const poemNote = computed(() => {
  const title = poem.value?.title
  if (!title) return null
  if (!poemNotesGetter.value) {
    ensurePoemNotesLoaded()
    return null
  }
  return poemNotesGetter.value(title)
})
const poemNoteOpen = ref(false)
const poemRetellOpen = ref(false)
const retellQuestions = [
  '这首诗写了什么？用自己的话说说看',
  '你最喜欢哪一句？为什么？',
  '诗里你看到了什么画面？',
]

function initPoemsForTerm() {
  currentPoemIdx.value = 0
  poemBlankMode.value = false
  revealed.value = new Set()
  poemNoteOpen.value = false
  poemRetellOpen.value = false
}

function selectPoem(i) {
  currentPoemIdx.value = i
  poemBlankMode.value = false
  revealed.value = new Set()
  poemNoteOpen.value = false
  poemRetellOpen.value = false
}

function togglePoemBlankMode() {
  poemBlankMode.value = !poemBlankMode.value
  revealed.value = new Set()
}

function revealPoemChar(li, ci) {
  const next = new Set(revealed.value)
  next.add(`${li}-${ci}`)
  revealed.value = next
}

function readCurrentPoem() {
  if (!poem.value) return
  speak(poem.value.fullText, 'zh-CN', 0.78, `poem_${poem.value.title}`)
}

function completePoemCheckin() {
  playCelebrateSound()
  launchConfetti()
  recordStat('chinese', true)
  rewardStars(2, 'chinese')
  showToast('🎉 古诗打卡成功！+2⭐')
}

// =========================================================================
// 题库 / 学期变化时重置全部语文子模块
// =========================================================================
function resetAll() {
  initDictationForTerm()
  initHanziForTerm()
  nextPinyinQuestion()
  initPoemsForTerm()
}

watch(curriculum, () => resetAll())

onMounted(() => {
  resetAll()
  if (ui.sub.chinese === 'hanzi') nextTick(renderCurrentHanzi)
})

onBeforeUnmount(() => {
  stopDictationPlay()
  clearTimeout(pinyinNextTimer)
})
</script>
```

## File: components/DailyHub.vue
```vue
<template>
  <section class="space-y-4">
    <!-- 顶部：连续打卡 + 宠物养成 -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
      <div class="bg-white border-2 border-orange-200 rounded-3xl p-4 flex items-center justify-between">
        <div>
          <div class="text-xs font-bold text-orange-500">连续学习打卡</div>
          <div class="flex items-baseline gap-1 mt-1">
            <span class="text-4xl font-extrabold text-orange-600">{{ streakDays }}</span>
            <span class="text-sm font-extrabold text-orange-500">天</span>
          </div>
          <div class="text-[11px] text-stone-400 mt-1">连续打卡可解锁「坚持三天」「一周打卡王」徽章</div>
        </div>
        <div class="text-5xl">🔥</div>
      </div>

      <PetStatusCard />
    </div>

    <!-- 顶部新玩法快捷入口 -->
    <div class="bg-white border-2 border-violet-200 rounded-3xl p-4 space-y-2.5">
      <div class="flex items-center justify-between">
        <h3 class="font-extrabold text-violet-900">🎮 动手玩一玩</h3>
        <span class="text-[11px] font-bold text-violet-500">点一下直接开玩</span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <button
          type="button"
          class="btn-bounce text-left rounded-2xl border-2 border-sky-200 bg-sky-50 hover:bg-sky-100 p-3 flex items-center gap-3 shadow-2xs"
          @click="goQuick('math', 'interactive')"
        >
          <span class="w-11 h-11 rounded-2xl bg-white border border-sky-200 flex items-center justify-center text-2xl shrink-0">🍎</span>
          <div class="min-w-0">
            <div class="text-sm font-extrabold text-sky-900 truncate">凑十 / 破十操作台</div>
            <div class="text-[11px] font-bold text-sky-600 truncate">亲手凑满 10 变十棒</div>
          </div>
        </button>

        <button
          type="button"
          class="btn-bounce text-left rounded-2xl border-2 border-pink-200 bg-pink-50 hover:bg-pink-100 p-3 flex items-center gap-3 shadow-2xs"
          @click="goQuick('chinese', 'pinyin')"
        >
          <span class="w-11 h-11 rounded-2xl bg-white border border-pink-200 flex items-center justify-center text-2xl shrink-0">🚂</span>
          <div class="min-w-0">
            <div class="text-sm font-extrabold text-pink-900 truncate">声调小车拼装台</div>
            <div class="text-[11px] font-bold text-pink-600 truncate">认读写拼练 · 听音拼</div>
          </div>
        </button>

        <button
          type="button"
          class="btn-bounce text-left rounded-2xl border-2 border-emerald-200 bg-emerald-50 hover:bg-emerald-100 p-3 flex items-center gap-3 shadow-2xs"
          @click="goQuick('math', 'market')"
        >
          <span class="w-11 h-11 rounded-2xl bg-white border border-emerald-200 flex items-center justify-center text-2xl shrink-0">🏪</span>
          <div class="min-w-0">
            <div class="text-sm font-extrabold text-emerald-900 truncate">小步龙小店</div>
            <div class="text-[11px] font-bold text-emerald-600 truncate">接单算账 · 找零解锁</div>
          </div>
        </button>

        <button
          type="button"
          class="btn-bounce text-left rounded-2xl border-2 border-purple-200 bg-purple-50 hover:bg-purple-100 p-3 flex items-center gap-3 shadow-2xs"
          @click="goQuick('math', 'brain')"
        >
          <span class="w-11 h-11 rounded-2xl bg-white border border-purple-200 flex items-center justify-center text-2xl shrink-0">🧠</span>
          <div class="min-w-0">
            <div class="text-sm font-extrabold text-purple-900 truncate">数学思维拓展</div>
            <div class="text-[11px] font-bold text-purple-600 truncate">课外逻辑 · 无限出题</div>
          </div>
        </button>

        <button
          type="button"
          class="btn-bounce text-left rounded-2xl border-2 border-rose-200 bg-rose-50 hover:bg-rose-100 p-3 flex items-center gap-3 shadow-2xs"
          @click="goQuick('chinese', 'fun')"
        >
          <span class="w-11 h-11 rounded-2xl bg-white border border-rose-200 flex items-center justify-center text-2xl shrink-0">🎯</span>
          <div class="min-w-0">
            <div class="text-sm font-extrabold text-rose-900 truncate">语文趣味拓展</div>
            <div class="text-[11px] font-bold text-rose-600 truncate">反义词 · 成语歇后语</div>
          </div>
        </button>

        <button
          type="button"
          class="btn-bounce text-left rounded-2xl border-2 border-indigo-200 bg-indigo-50 hover:bg-indigo-100 p-3 flex items-center gap-3 shadow-2xs"
          @click="goQuick('english', 'dialog')"
        >
          <span class="w-11 h-11 rounded-2xl bg-white border border-indigo-200 flex items-center justify-center text-2xl shrink-0">💬</span>
          <div class="min-w-0">
            <div class="text-sm font-extrabold text-indigo-900 truncate">英语日常句型</div>
            <div class="text-[11px] font-bold text-indigo-600 truncate">点读发音 · 跟读录音</div>
          </div>
        </button>
      </div>
    </div>

    <!-- 每日任务 -->
    <div class="bg-white border-2 border-amber-200 rounded-3xl p-4 space-y-2.5">
      <div class="flex items-center justify-between">
        <h3 class="font-extrabold text-amber-900">📋 今日任务</h3>
        <span class="text-[11px] font-bold text-stone-400">每天 0 点刷新 · 完成领星星</span>
      </div>
      <div v-for="q in quests" :key="q.id" class="flex items-center gap-2.5 bg-amber-50/70 border border-amber-100 rounded-2xl px-3 py-2.5">
        <span class="text-xl">{{ q.icon }}</span>
        <div class="flex-1 min-w-0">
          <div class="text-sm font-extrabold text-stone-700">{{ q.name }}</div>
          <div class="flex items-center gap-2 mt-1">
            <div class="flex-1 h-2 bg-amber-100 rounded-full overflow-hidden max-w-[180px]">
              <div class="h-full bg-amber-500 rounded-full" :style="{ width: Math.min(100, (q.current / q.target) * 100) + '%' }"></div>
            </div>
            <span class="text-[11px] font-bold text-stone-400">{{ q.current }}/{{ q.target }}</span>
          </div>
        </div>
        <button
          class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold"
          :class="q.claimed ? 'bg-stone-100 text-stone-400' : q.done ? 'bg-amber-500 text-white shadow-sm' : 'bg-stone-100 text-stone-400'"
          @click="onClaimQuest(q.id)"
        >
          {{ q.claimed ? '已领取' : `+${q.reward}⭐` }}
        </button>
      </div>
    </div>

    <!-- 每日一练 + 错题变式练 -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
      <div class="bg-white border-2 border-sky-200 rounded-3xl p-4 flex flex-col justify-between gap-3">
        <div>
          <div class="flex items-center justify-between">
            <h3 class="font-extrabold text-sky-900">🎯 每日一练</h3>
            <span class="text-[10px] font-bold px-2 py-0.5 rounded-full" :class="dailyPack ? 'bg-emerald-100 text-emerald-700' : 'bg-sky-100 text-sky-700'">
              {{ dailyPack ? '后台精选' : '智能组题' }}
            </span>
          </div>
          <p class="text-xs text-stone-500 mt-1.5">{{ dailyTitle }}</p>
          <p class="text-[11px] text-stone-400 mt-0.5">{{ dailyQuestions.length }} 道题 · 语文 / 数学 / 英语混合</p>
          <div v-if="dailyRecord" class="mt-2 inline-flex items-center gap-1 text-xs font-extrabold text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-full px-2.5 py-1">
            ✅ 今日已完成 {{ dailyRecord.correct }}/{{ dailyRecord.total }} 题
          </div>
        </div>
        <button
          class="btn-bounce w-full py-3 rounded-2xl font-extrabold text-sm"
          :class="dailyRecord ? 'bg-sky-100 text-sky-700' : 'bg-sky-500 text-white shadow-sm'"
          @click="startQuiz('daily')"
        >
          {{ dailyRecord ? '再挑战一次' : '🚀 开始每日一练' }}
        </button>
      </div>

      <div class="bg-white border-2 border-rose-200 rounded-3xl p-4 flex flex-col justify-between gap-3">
        <div>
          <div class="flex items-center justify-between">
            <h3 class="font-extrabold text-rose-900">⚔️ 错题变式练</h3>
            <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">间隔复习</span>
          </div>
          <p class="text-xs text-stone-500 mt-1.5">根据错题自动生成同类新题，答对后按 1→3→7→15 天安排下次复习。</p>
          <p class="text-[11px] text-stone-400 mt-0.5">待复习 {{ dueCount }} 题 · 错题本共 {{ wrongTotal }} 题</p>
        </div>
        <button
          class="btn-bounce w-full py-3 rounded-2xl font-extrabold text-sm"
          :class="wrongTotal ? 'bg-rose-500 text-white shadow-sm' : 'bg-stone-100 text-stone-400'"
          :disabled="!wrongTotal"
          @click="startQuiz('review')"
        >
          {{ wrongTotal ? `🧠 开始复习 (${reviewQuestions.length} 题)` : '暂无错题，真棒！' }}
        </button>
      </div>
    </div>

    <!-- 折叠区：本周专题 / 徽章墙 / 家庭排行榜 / 内容同步（让首屏更清爽） -->
    <div class="bg-white border-2 border-stone-200 rounded-3xl overflow-hidden">
      <button
        type="button"
        class="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left hover:bg-stone-50 transition"
        @click="showMore = !showMore"
      >
        <div class="flex items-center gap-2 min-w-0">
          <span class="text-xl">🏅</span>
          <div class="min-w-0">
            <div class="text-sm font-extrabold text-stone-700 truncate">更多：我的成就、本周专题与同步</div>
            <div class="text-[11px] font-bold text-stone-400">
              徽章 {{ earnedCount }}/{{ BADGES.length }} · 题库 rev.{{ store.contentSync.revision ?? store.remoteRevision ?? '内置' }}
            </div>
          </div>
        </div>
        <span class="text-xs font-extrabold text-stone-500 bg-stone-100 px-2.5 py-1 rounded-full shrink-0">
          {{ showMore ? '收起 ▴' : '展开 ▾' }}
        </span>
      </button>

      <div v-if="showMore" class="p-3 sm:p-4 pt-1 space-y-3 border-t border-stone-100 bg-stone-50/40">
        <!-- 本周专题 -->
        <div class="bg-white border-2 border-violet-200 rounded-3xl p-4 space-y-2.5">
          <div class="flex items-center justify-between">
            <h3 class="font-extrabold text-violet-900">🌈 本周专题</h3>
            <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-100 text-violet-700">{{ weeklyPack ? '后台精选' : '本周主题' }}</span>
          </div>
          <template v-if="weeklyTheme">
            <div class="flex items-center gap-2">
              <span class="text-3xl">{{ weeklyTheme.emoji }}</span>
              <div>
                <div class="font-extrabold text-stone-800">{{ weeklyTheme.title }}</div>
                <div class="text-[11px] text-stone-400">{{ weeklyTheme.source === 'feed' ? '来自远程内容源' : '每周自动更新' }}</div>
              </div>
            </div>
            <p class="text-xs text-stone-600 leading-relaxed">{{ weeklyTheme.intro }}</p>
            <div v-if="weeklyTheme.words?.length" class="flex flex-wrap gap-1.5">
              <button
                v-for="w in weeklyTheme.words"
                :key="w.text"
                class="btn-bounce text-xs font-bold bg-violet-50 border border-violet-200 text-violet-800 rounded-full px-2.5 py-1"
                @click="speakWord(w)"
              >
                {{ w.text }} <span class="text-[10px] font-normal text-violet-500">{{ w.pinyin }}</span>
              </button>
            </div>
          </template>
          <div v-else class="text-xs text-stone-400">本周专题准备中，后台发布后会自动同步到这里～</div>
        </div>

        <!-- 徽章墙 -->
        <div class="bg-white border-2 border-stone-200 rounded-3xl p-4 space-y-2.5">
          <div class="flex items-center justify-between">
            <h3 class="font-extrabold text-stone-700">🏅 徽章墙</h3>
            <span class="text-[11px] font-bold text-stone-400">已获得 {{ earnedCount }}/{{ BADGES.length }}</span>
          </div>
          <div class="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-9 gap-2">
            <div
              v-for="b in badgeList"
              :key="b.id"
              class="rounded-2xl border-2 p-2 text-center"
              :class="b.earned ? 'bg-amber-50 border-amber-200' : 'bg-stone-50 border-stone-100 opacity-50'"
              :title="b.desc"
            >
              <div class="text-2xl">{{ b.icon }}</div>
              <div class="text-[10px] font-extrabold mt-1 leading-tight" :class="b.earned ? 'text-amber-800' : 'text-stone-400'">{{ b.name }}</div>
            </div>
          </div>
        </div>

        <!-- 排行榜 + 同步状态 -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div class="bg-white border-2 border-amber-200 rounded-3xl p-4 space-y-2">
            <h3 class="font-extrabold text-amber-900">👨‍👩‍👧 家庭共学足迹</h3>
            <div v-if="leaderboard.length" class="space-y-1.5">
              <div
                v-for="u in leaderboard"
                :key="u.username"
                class="flex items-center gap-2 rounded-xl px-2.5 py-1.5"
                :class="u.username === store.session?.username ? 'bg-amber-50 border border-amber-200' : 'bg-stone-50'"
              >
                <span class="text-lg">🦁</span>
                <span class="flex-1 text-sm font-extrabold text-stone-700 truncate">{{ u.nickname }}</span>
                <span class="text-[11px] font-bold text-emerald-600">已坚持 {{ u.streak }} 天</span>
                <span class="text-xs font-extrabold text-amber-600">⭐{{ u.stars }}</span>
              </div>
            </div>
            <p class="text-[11px] text-stone-400">每个小朋友都有自己的成长节奏，不作排名比较，只记录一起学习的足迹。</p>
          </div>

          <div class="bg-white border-2 border-sky-200 rounded-3xl p-4 space-y-2">
            <div class="flex items-center justify-between">
              <h3 class="font-extrabold text-sky-900">☁️ 内容自动同步</h3>
              <span class="inline-flex items-center gap-1 text-[11px] font-bold" :class="syncStatus.cls">
                <span class="w-2 h-2 rounded-full" :class="syncStatus.dot"></span>{{ syncStatus.text }}
              </span>
            </div>
            <div class="text-xs text-stone-600 space-y-1">
              <div>题库版本：<span class="font-extrabold">rev.{{ store.contentSync.revision ?? store.remoteRevision ?? '内置' }}</span></div>
              <div>上次检查：{{ lastCheckedText }}</div>
              <div class="text-[11px] text-stone-400">联网后自动比对版本，只下载变化内容；离线也能继续玩。</div>
            </div>
            <button
              class="btn-bounce w-full py-2 rounded-xl bg-sky-500 text-white font-extrabold text-xs"
              :disabled="store.contentSync.updating"
              @click="checkContentSync({ silent: false })"
            >
              {{ store.contentSync.updating ? '检查中...' : '🔄 立即检查更新' }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 答题弹窗 -->
    <div v-if="quiz" class="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4">
      <div class="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-xl border-4 border-amber-200 space-y-4 max-h-[90vh] overflow-y-auto">
        <template v-if="!quiz.finished">
          <div class="flex items-center justify-between">
            <span class="text-xs font-extrabold px-2.5 py-1 rounded-full" :class="quiz.mode === 'daily' ? 'bg-sky-100 text-sky-700' : 'bg-rose-100 text-rose-700'">
              {{ quiz.mode === 'daily' ? '🎯 每日一练' : '⚔️ 错题变式练' }}
            </span>
            <span class="text-xs font-bold text-stone-400">第 {{ quiz.index + 1 }} / {{ quiz.questions.length }} 题</span>
          </div>
          <div class="h-2 bg-stone-100 rounded-full overflow-hidden">
            <div class="h-full bg-amber-400 rounded-full transition-all" :style="{ width: (quiz.index / quiz.questions.length) * 100 + '%' }"></div>
          </div>
          <div class="flex items-center gap-2">
            <span class="text-[10px] font-extrabold bg-stone-100 text-stone-500 px-2 py-0.5 rounded-md">{{ currentQ.type }}</span>
            <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-md" :class="subjectBadgeCls">{{ subjectLabel(currentQ.subject) }}</span>
          </div>
          <div class="text-xl sm:text-2xl font-extrabold text-stone-800 text-center py-2">{{ currentQ.prompt }}</div>
          <div class="grid grid-cols-2 gap-2.5">
            <button
              v-for="(o, i) in currentQ.options"
              :key="i"
              class="btn-bounce rounded-2xl border-2 py-3.5 px-2 font-extrabold text-stone-800 break-all text-base"
              :class="optionClass(o)"
              :disabled="quiz.locked"
              @click="answerQuiz(o)"
            >
              {{ o }}
            </button>
          </div>
          <div v-if="quiz.feedback" class="text-center text-sm font-extrabold" :class="quiz.feedbackOk ? 'text-emerald-600' : 'text-rose-500'">{{ quiz.feedback }}</div>
          <div class="flex justify-between items-center">
            <button class="btn-bounce text-xs font-bold text-stone-400 px-3 py-2" @click="quiz = null">先退出</button>
            <button v-if="quiz.locked" class="btn-bounce px-5 py-2.5 rounded-2xl font-extrabold text-sm bg-amber-500 text-white" @click="nextQuestion">
              {{ quiz.index + 1 >= quiz.questions.length ? '查看成绩' : '下一题 →' }}
            </button>
          </div>
        </template>
        <template v-else>
          <div class="text-center space-y-3">
            <div class="text-6xl">{{ resultEmoji }}</div>
            <h3 class="text-2xl font-extrabold text-stone-800">{{ quiz.mode === 'daily' ? '每日一练完成！' : '错题复习完成！' }}</h3>
            <div class="text-lg font-extrabold text-amber-600">答对 {{ quiz.correct }} / {{ quiz.questions.length }} 题</div>
            <div class="text-sm font-extrabold text-emerald-600">奖励 +{{ quiz.reward }}⭐</div>
            <p v-if="quiz.mode === 'daily'" class="text-xs text-stone-400">明天再来挑战新的一套题吧！</p>
            <p v-else class="text-xs text-stone-400">答对的错题已按间隔重复安排下次复习。</p>
            <button class="btn-bounce w-full py-3 rounded-2xl bg-amber-500 text-white font-extrabold" @click="quiz = null">太棒了，继续加油！</button>
          </div>
        </template>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import PetStatusCard from './pet/PetStatusCard.vue'
import {
  store,
  curriculum,
  activeTerm,
  todayStr,
  streakDays,
  dailyQuests,
  claimQuest,
  checkContentSync,
  refreshPacks,
  recordStat,
  rewardStars,
  recordDailyPractice,
  applyReviewResult,
  getFamilyLeaderboard,
} from '../store/app.js'
import { switchTab, switchSubTab, showToast, launchConfetti } from '../store/ui.js'

function goQuick(tab, sub) {
  switchTab(tab)
  if (sub) switchSubTab(tab, sub)
}
import { speak, playCorrectSound, playWrongSound, playCelebrateSound } from '../utils/audio.js'
import { BADGES, hasBadge } from '../utils/game.js'
import { buildDailyQuestionsLocal, buildReviewQuestions, countDueWrong } from '../utils/daily.js'

const quests = dailyQuests
const showMore = ref(false)

const badgeList = computed(() => BADGES.map((b) => ({ ...b, earned: hasBadge(store.profile, b.id) })))
const earnedCount = computed(() => badgeList.value.filter((b) => b.earned).length)

const leaderboard = computed(() => getFamilyLeaderboard())

const dailyPack = computed(() => store.packs?.daily || null)
const dailyQuestions = computed(() => {
  const pack = dailyPack.value
  if (pack?.content?.questions?.length) return pack.content.questions
  return buildDailyQuestionsLocal(curriculum.value, todayStr(), activeTerm.value)
})
const dailyTitle = computed(() => dailyPack.value?.title || `今日智能组题 · ${todayStr().slice(5)}`)
const dailyRecord = computed(() => store.profile?.dailyPractice?.[todayStr()] || null)

const weeklyPack = computed(() => store.packs?.weekly || null)
const weeklyTheme = computed(() => weeklyPack.value?.content?.theme || null)

const wrongTotal = computed(() => (store.profile?.wrongQuestions || []).length)
const dueCount = computed(() => countDueWrong(store.profile?.wrongQuestions || [], todayStr()))
const reviewQuestions = computed(() => buildReviewQuestions(store.profile?.wrongQuestions || [], curriculum.value, 5, todayStr()))

const syncStatus = computed(() => {
  const s = store.contentSync
  if (!store.online) return { text: '离线模式', cls: 'text-amber-600', dot: 'bg-amber-500' }
  if (s.updating || s.status === 'checking') return { text: '同步中...', cls: 'text-sky-600', dot: 'bg-sky-500 animate-pulse' }
  if (s.status === 'error') return { text: '同步失败', cls: 'text-rose-600', dot: 'bg-rose-500' }
  if (s.status === 'synced') return { text: '已是最新', cls: 'text-emerald-600', dot: 'bg-emerald-500' }
  return { text: '待检查', cls: 'text-stone-500', dot: 'bg-stone-400' }
})

const lastCheckedText = computed(() => {
  const t = store.contentSync.lastCheckedAt
  if (!t) return '尚未检查'
  const d = new Date(t)
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
})

function onClaimQuest(id) {
  const ok = claimQuest(id)
  if (!ok) {
    const q = quests.value.find((x) => x.id === id)
    if (q && q.done && q.claimed) showToast('今天的奖励已经领过啦')
    else showToast('还没有完成这个任务哦，快去加油吧！')
  }
}

function speakWord(w) {
  speak(w.text, 'zh-CN', 0.9)
}

// -------------------------------------------------------------------------
// 答题流程（每日一练 / 错题变式练共用）
// -------------------------------------------------------------------------
const quiz = ref(null)

const currentQ = computed(() => quiz.value?.questions?.[quiz.value.index] || null)

const resultEmoji = computed(() => {
  if (!quiz.value) return '🎉'
  const { correct, questions } = quiz.value
  if (correct === questions.length) return '🏆'
  if (correct >= questions.length / 2) return '🎉'
  return '💪'
})

const subjectLabel = (s) => ({ math: '数学', chinese: '语文', english: '英语' }[s] || '综合')
const subjectBadgeCls = computed(() => {
  const s = currentQ.value?.subject
  if (s === 'math') return 'bg-sky-100 text-sky-700'
  if (s === 'chinese') return 'bg-rose-100 text-rose-700'
  return 'bg-violet-100 text-violet-700'
})

function optionClass(o) {
  const qz = quiz.value
  if (!qz || !qz.locked) return 'bg-amber-50 border-amber-200'
  const q = currentQ.value
  if (String(o) === String(q.answer)) return 'bg-emerald-100 border-emerald-400 text-emerald-800'
  if (String(o) === String(qz.selected)) return 'bg-rose-100 border-rose-400 text-rose-700'
  return 'bg-stone-50 border-stone-200 opacity-60'
}

function startQuiz(mode) {
  const questions =
    mode === 'daily'
      ? dailyQuestions.value.map((q) => ({ ...q }))
      : reviewQuestions.value.map((q) => ({ ...q }))
  if (!questions.length) {
    showToast(mode === 'review' ? '暂时没有需要复习的错题' : '题目准备中，请稍后再试')
    return
  }
  quiz.value = {
    mode,
    questions,
    index: 0,
    correct: 0,
    selected: null,
    locked: false,
    feedback: '',
    feedbackOk: false,
    finished: false,
    reward: 0,
  }
}

function answerQuiz(option) {
  const qz = quiz.value
  if (!qz || qz.locked) return
  const q = qz.questions[qz.index]
  const ok = String(option) === String(q.answer)
  qz.selected = option
  qz.locked = true
  qz.feedbackOk = ok
  if (ok) {
    qz.correct++
    playCorrectSound()
    qz.feedback = '🎉 答对啦！真棒！'
  } else {
    playWrongSound()
    qz.feedback = `💡 正确答案是：${q.answer}`
  }
  recordStat(q.subject, ok)
  if (qz.mode === 'review' && q.wrongId !== undefined) {
    applyReviewResult(q.wrongId, ok)
  }
}

function nextQuestion() {
  const qz = quiz.value
  if (!qz) return
  if (qz.index + 1 >= qz.questions.length) {
    finishQuiz()
    return
  }
  qz.index++
  qz.locked = false
  qz.selected = null
  qz.feedback = ''
  qz.feedbackOk = false
}

function finishQuiz() {
  const qz = quiz.value
  if (!qz || qz.finished) return
  qz.finished = true
  const total = qz.questions.length
  const correct = qz.correct
  if (qz.mode === 'daily') {
    const reward = Math.min(15, correct * 2)
    qz.reward = reward
    if (reward > 0) rewardStars(reward)
    recordDailyPractice(correct, total)
    if (correct === total) {
      playCelebrateSound()
      launchConfetti()
    }
  } else {
    qz.reward = correct
    if (correct > 0) {
      rewardStars(correct)
      playCelebrateSound()
    }
  }
}

onMounted(() => {
  refreshPacks({ silent: true })
})
</script>
```

## File: components/EnglishDialogModule.vue
```vue
<template>
  <section class="space-y-4">
    <!-- 顶部说明 + 场景切换 -->
    <div class="bg-white border-4 border-indigo-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="text-lg sm:text-xl font-extrabold text-indigo-900">💬 日常情景小句型</h3>
          <p class="text-xs text-stone-500 mt-1">点击听整句发音，跟着大声读出来（每句打卡 +1⭐）</p>
        </div>
        <button
          type="button"
          class="btn-bounce text-xs font-extrabold px-3 py-1.5 rounded-xl border-2"
          :class="showCn ? 'bg-indigo-500 border-indigo-500 text-white' : 'bg-white border-indigo-200 text-indigo-700'"
          @click="showCn = !showCn"
        >
          {{ showCn ? '隐藏中文' : '显示中文' }}
        </button>
      </div>

      <div class="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <button
          v-for="s in SCENES"
          :key="s.id"
          type="button"
          class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2"
          :class="activeScene === s.id ? 'bg-indigo-500 border-indigo-500 text-white shadow-2xs' : 'bg-white border-indigo-100 text-indigo-800 hover:bg-indigo-50'"
          @click="activeScene = s.id"
        >
          {{ s.icon }} {{ s.label }}
        </button>
      </div>
    </div>

    <!-- 句型列表 -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
      <div
        v-for="item in currentSentences"
        :key="item.en"
        class="bg-white border-2 rounded-3xl p-4 shadow-sm space-y-3"
        :class="practiced.includes(item.en) ? 'border-emerald-300 bg-emerald-50/30' : 'border-indigo-100'"
      >
        <div class="flex items-start justify-between gap-2">
          <div class="space-y-1 min-w-0">
            <div class="text-base sm:text-lg font-extrabold text-indigo-950 leading-snug">{{ item.en }}</div>
            <div v-show="showCn" class="text-xs font-bold text-stone-500">{{ item.cn }}</div>
          </div>
          <span class="text-2xl shrink-0">{{ item.emoji }}</span>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="btn-bounce bg-indigo-500 text-white font-extrabold px-3.5 py-2 rounded-xl text-xs"
            @click="playSentence(item)"
          >
            🔊 听发音
          </button>
          <button
            type="button"
            class="btn-bounce font-extrabold px-3.5 py-2 rounded-xl text-xs border-2"
            :class="practiced.includes(item.en) ? 'bg-emerald-100 border-emerald-300 text-emerald-700' : 'bg-amber-50 border-amber-200 text-amber-800'"
            @click="markPracticed(item)"
          >
            {{ practiced.includes(item.en) ? '✅ 已跟读' : '✓ 我读完啦 (+1⭐)' }}
          </button>
        </div>
      </div>
    </div>

    <!-- 底部录音练习工具栏 -->
    <div class="bg-rose-50/70 border-2 border-rose-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2">
      <div class="text-xs font-extrabold text-rose-800">🎙️ 想听听自己的英语发音？点右侧录音试一试</div>
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="btn-bounce font-extrabold px-4 py-2 rounded-xl text-xs border-2"
          :class="rec.state.recording ? 'animate-pulse bg-rose-500 text-white border-rose-500' : 'bg-white text-rose-700 border-rose-300'"
          @click="rec.toggle"
        >
          {{ rec.state.recording ? '⏹️ 停止录音' : '🎙️ 开始录音' }}
        </button>
        <button
          v-show="rec.state.hasUrl"
          type="button"
          class="btn-bounce bg-sky-50 text-sky-700 border-2 border-sky-300 font-extrabold px-3.5 py-2 rounded-xl text-xs"
          @click="rec.play"
        >
          ▶️ 回放
        </button>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, computed } from 'vue'
import { store, rewardStars } from '../store/app.js'
import { speak, playMagicMergeSound } from '../utils/audio.js'
import { useVoiceRecorder } from '../composables/useVoiceRecorder.js'

const SCENES = [
  { id: 'greet', icon: '👋', label: '问候与介绍' },
  { id: 'school', icon: '🎒', label: '校园与礼貌' },
  { id: 'food', icon: '🍎', label: '食物与喜好' },
  { id: 'life', icon: '🌈', label: '数字与颜色' },
]

const SENTENCES = {
  greet: [
    { en: 'Good morning!', cn: '早上好！', emoji: '🌅' },
    { en: 'How are you?', cn: '你好吗？', emoji: '😊' },
    { en: 'I am fine, thank you.', cn: '我很好，谢谢你。', emoji: '👍' },
    { en: 'What is your name?', cn: '你叫什么名字？', emoji: '🏷️' },
    { en: 'Nice to meet you!', cn: '很高兴认识你！', emoji: '🤝' },
  ],
  school: [
    { en: 'Stand up, please.', cn: '请起立。', emoji: '🧍' },
    { en: 'Sit down, please.', cn: '请坐下。', emoji: '🪑' },
    { en: 'Open your book.', cn: '打开你的书。', emoji: '📘' },
    { en: 'Thank you very much!', cn: '非常感谢你！', emoji: '🙏' },
    { en: 'You are welcome.', cn: '不客气。', emoji: '💛' },
  ],
  food: [
    { en: 'I like apples.', cn: '我喜欢苹果。', emoji: '🍎' },
    { en: 'Do you like bananas?', cn: '你喜欢香蕉吗？', emoji: '🍌' },
    { en: 'Yes, I do.', cn: '是的，我喜欢。', emoji: '😋' },
    { en: 'Can I have some water?', cn: '我能喝点水吗？', emoji: '💧' },
    { en: 'It is yummy!', cn: '真好吃！', emoji: '🍰' },
  ],
  life: [
    { en: 'What colour is it?', cn: '它是什么颜色？', emoji: '🎨' },
    { en: 'It is red and yellow.', cn: '它是红色和黄色的。', emoji: '🌈' },
    { en: 'How many ducks?', cn: '有多少只小鸭子？', emoji: '🦆' },
    { en: 'I have five books.', cn: '我有五本书。', emoji: '📚' },
    { en: 'See you tomorrow!', cn: '明天见！', emoji: '👋' },
  ],
}

const activeScene = ref('greet')
const showCn = ref(true)
const rec = useVoiceRecorder('en_dialog')

// 从档案幂等键读取已跟读句子：刷新不丢、按儿童隔离、零额外存储字段
const practiced = computed(() =>
  (store.profile?.rewardEventKeys || [])
    .filter((k) => typeof k === 'string' && k.startsWith('en_dialog:'))
    .map((k) => k.slice('en_dialog:'.length)),
)

const currentSentences = computed(() => SENTENCES[activeScene.value] || [])

function playSentence(item) {
  speak(item.en, 'en-US', 0.85)
}

function markPracticed(item) {
  if (practiced.value.includes(item.en)) {
    playSentence(item)
    return
  }
  playMagicMergeSound()
  rewardStars(1, 'english', {
    refKey: `en_dialog:${item.en}`,
    reason: `英语日常句型：${item.en}`,
    skillTrack: 'english',
  })
}
</script>
```

## File: components/EnglishModule.vue
```vue
<template>
  <section class="space-y-4">
    <div class="flex bg-violet-100/80 p-1.5 rounded-2xl gap-1 overflow-x-auto no-scrollbar">
      <button
        class="flex-1 min-w-[92px] py-2.5 rounded-xl font-bold text-xs sm:text-sm"
        :class="ui.sub.english === 'vocab' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
        @click="switchSubTab('english', 'vocab')"
      >
        📚 单词图卡
      </button>
      <button
        class="flex-1 min-w-[92px] py-2.5 rounded-xl font-bold text-xs sm:text-sm"
        :class="ui.sub.english === 'listen' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
        @click="switchSubTab('english', 'listen')"
      >
        🎧 听音选图
      </button>
      <button
        class="flex-1 min-w-[92px] py-2.5 rounded-xl font-bold text-xs sm:text-sm"
        :class="ui.sub.english === 'match' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
        @click="onSwitchEnglishTab('match')"
      >
        🎯 词义连连看
      </button>
      <button
        class="flex-1 min-w-[92px] py-2.5 rounded-xl font-bold text-xs sm:text-sm"
        :class="ui.sub.english === 'spell' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
        @click="onSwitchEnglishTab('spell')"
      >
        ✏️ 字母拼词
      </button>
      <button
        class="flex-1 min-w-[110px] py-2.5 rounded-xl font-bold text-xs sm:text-sm"
        :class="ui.sub.english === 'phonics' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
        @click="switchSubTab('english', 'phonics')"
      >
        🔤 自然拼读
      </button>
      <button
        class="flex-1 min-w-[104px] py-2.5 rounded-xl font-bold text-xs sm:text-sm"
        :class="ui.sub.english === 'dialog' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
        @click="switchSubTab('english', 'dialog')"
      >
        💬 日常句型
      </button>
    </div>

    <!-- ==================== 0. 常见英语单词图卡库（108 词） ==================== -->
    <EnglishVocabBank v-if="ui.sub.english === 'vocab'" />

    <!-- ==================== 1. 听音选图（防瞎蒙锁） ==================== -->
    <div v-show="ui.sub.english === 'listen'" class="space-y-3">
      <div v-if="englishUnitOptions.length > 2" class="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <button
          v-for="u in englishUnitOptions"
          :key="u.id"
          class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2"
          :class="
            selectedEngUnitId === u.id
              ? 'bg-violet-500 text-white border-violet-500'
              : 'bg-white text-violet-700 border-violet-200'
          "
          @click="selectEnglishUnit(u.id)"
        >
          {{ u.short }}
        </button>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
      <div class="bg-white border-4 border-violet-200 rounded-3xl p-5 text-center shadow-sm">
        <div class="flex justify-between items-center mb-2">
          <span class="text-xs font-bold text-violet-500">听英文选图 · {{ currentEngUnitLabel }} (+2⭐)</span>
          <button
            class="text-xs font-bold bg-violet-50 text-violet-700 px-3 py-1 rounded-full border border-violet-200"
            @click="showEngCn = !showEngCn"
          >
            {{ showEngCn ? '隐藏中文提示' : '显示中文提示' }}
          </button>
        </div>
        <button
          class="btn-bounce mx-auto w-20 h-20 rounded-full bg-gradient-to-br from-violet-400 to-purple-500 text-white text-3xl shadow-md flex items-center justify-center my-2 border-4 border-violet-200"
          @click="playEnglishAudio"
        >
          🔊
        </button>
        <div class="text-2xl font-extrabold text-violet-900 mt-1">{{ currentEngQ?.word || '—' }}</div>
        <div v-show="showEngCn" class="text-sm font-bold text-stone-500 h-5">{{ currentEngQ?.cn || '' }}</div>
        <div class="min-h-[24px] text-sm font-extrabold mt-2" :class="engFeedback.cls">{{ engFeedback.text }}</div>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <button
          v-for="opt in engOptions"
          :key="opt.word"
          class="btn-bounce bg-white border-2 border-violet-200 rounded-3xl py-6 text-6xl shadow-sm"
          @click="answerEnglish(opt)"
        >
          {{ opt.emoji || '🔤' }}
        </button>
      </div>
      </div>
    </div>

    <!-- ==================== 2. 自然拼读：CVC 拼词积木台 + 卡片跟读 ==================== -->
    <div v-show="ui.sub.english === 'phonics'" class="space-y-3">
      <div class="flex items-center justify-center gap-2">
        <button
          type="button"
          class="btn-bounce px-4 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold border-2"
          :class="phonicsView === 'lab' ? 'bg-indigo-500 text-white border-indigo-500' : 'bg-white text-indigo-700 border-indigo-200'"
          @click="phonicsView = 'lab'"
        >
          🧩 CVC 拼词台
        </button>
        <button
          type="button"
          class="btn-bounce px-4 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold border-2"
          :class="phonicsView === 'cards' ? 'bg-indigo-500 text-white border-indigo-500' : 'bg-white text-indigo-700 border-indigo-200'"
          @click="phonicsView = 'cards'"
        >
          🃏 拼读卡片 ({{ phonicsCards.length }})
        </button>
      </div>

      <PhonicsLab v-if="phonicsView === 'lab'" />

      <div v-show="phonicsView === 'cards'">
      <div v-if="phonicsCard" class="bg-white border-4 border-indigo-200 rounded-3xl p-6 text-center shadow-sm space-y-5 max-w-xl mx-auto">
        <div class="text-xs font-bold text-indigo-500">点击字母听自然拼读，点击麦克风跟读对比</div>
        <div class="text-7xl animate-float">{{ phonicsCard.emoji }}</div>
        <div class="flex items-center justify-center gap-2 sm:gap-3 flex-wrap">
          <template v-for="(l, i) in phonicsCard.letters" :key="l + i">
            <span v-if="i > 0" class="text-lg font-bold text-stone-300">-</span>
            <button
              class="btn-bounce w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border-2 font-extrabold text-2xl sm:text-3xl shadow-sm"
              :class="letterColors[i % letterColors.length]"
              @click="playLetter(l)"
            >
              {{ l }}
            </button>
          </template>
        </div>
        <div class="flex flex-wrap justify-center gap-2.5">
          <button
            class="btn-bounce bg-gradient-to-r from-indigo-500 to-violet-500 text-white font-extrabold text-2xl px-7 py-3.5 rounded-2xl shadow-md tracking-widest"
            @click="playPhonicsWhole"
          >
            {{ phonicsCard.word }} 🔊
          </button>
          <button
            class="btn-bounce font-extrabold px-4 py-3.5 rounded-2xl text-sm border-2"
            :class="
              phonicsRec.state.recording
                ? 'animate-pulse bg-rose-500 text-white border-rose-500'
                : 'bg-rose-50 text-rose-700 border-rose-300'
            "
            @click="phonicsRec.toggle"
          >
            {{ phonicsRec.state.recording ? '⏹️ 停止录音' : '🎙️ 跟读' }}
          </button>
          <button
            v-show="phonicsRec.state.hasUrl"
            class="btn-bounce bg-sky-50 text-sky-700 border-2 border-sky-300 font-extrabold px-4 py-3.5 rounded-2xl text-sm"
            @click="phonicsRec.play"
          >
            ▶️ 回放
          </button>
        </div>
        <div class="text-base font-bold text-stone-500">{{ phonicsCard.cn }}</div>
        <div class="flex justify-between pt-2">
          <button
            class="btn-bounce bg-indigo-50 text-indigo-700 font-bold px-5 py-3 rounded-2xl border-2 border-indigo-200"
            @click="changePhonicsCard(-1)"
          >
            ⬅️ 上一个
          </button>
          <span class="self-center font-bold text-stone-500 text-sm">{{ phonicsCounter }}</span>
          <button
            class="btn-bounce bg-indigo-50 text-indigo-700 font-bold px-5 py-3 rounded-2xl border-2 border-indigo-200"
            @click="changePhonicsCard(1)"
          >
            下一个 ➡️
          </button>
        </div>
      </div>
      <div v-else class="text-center text-sm font-bold text-stone-400 py-10">本学期暂无自然拼读卡片</div>
      </div>
    </div>

    <!-- ==================== 3. 词义连连看 ==================== -->
    <div v-show="ui.sub.english === 'match'" class="space-y-3">
      <div class="bg-white border-4 border-violet-200 rounded-3xl p-5 shadow-sm space-y-4">
        <div class="flex items-center justify-between flex-wrap gap-2">
          <div>
            <div class="font-extrabold text-violet-900">🎯 词义连连看</div>
            <div class="text-xs text-stone-500">先点左边英文，再点右边对应意思，全部消完 +3⭐</div>
          </div>
          <div class="flex items-center gap-2">
            <span v-if="matchCombo >= 2" class="bg-amber-100 text-amber-700 border border-amber-300 px-2.5 py-1 rounded-full text-xs font-extrabold animate-pop">
              🔥 连击 ×{{ matchCombo }}
            </span>
            <button class="btn-bounce bg-violet-100 text-violet-700 font-bold text-xs px-3 py-1.5 rounded-xl" @click="initMatchRound">
              🔄 换一组
            </button>
          </div>
        </div>

        <div v-if="matchLeft.length" class="grid grid-cols-2 gap-3">
          <div class="space-y-2.5">
            <button
              v-for="item in matchLeft"
              :key="'L-' + item.word"
              class="btn-bounce w-full py-3.5 px-3 rounded-2xl border-2 font-extrabold text-base sm:text-lg transition-all"
              :class="matchLeftClass(item)"
              :disabled="matchSolved.includes(item.word)"
              @click="pickMatchLeft(item)"
            >
              {{ item.word }}
            </button>
          </div>
          <div class="space-y-2.5">
            <button
              v-for="item in matchRight"
              :key="'R-' + item.word"
              class="btn-bounce w-full py-3.5 px-3 rounded-2xl border-2 font-extrabold text-sm sm:text-base transition-all flex items-center justify-center gap-1.5"
              :class="matchRightClass(item)"
              :disabled="matchSolved.includes(item.word)"
              @click="pickMatchRight(item)"
            >
              <span class="text-xl">{{ item.emoji || '🌟' }}</span>
              <span>{{ item.cn }}</span>
            </button>
          </div>
        </div>
        <div v-else class="text-center text-sm font-bold text-stone-400 py-8">词库数量不足，暂无法开启连连看</div>
        <div class="min-h-[24px] text-center text-sm font-extrabold" :class="matchFeedback.cls">{{ matchFeedback.text }}</div>
      </div>
    </div>

    <!-- ==================== 4. 字母拼词挑战 ==================== -->
    <div v-show="ui.sub.english === 'spell'" class="space-y-3">
      <div v-if="spellTarget" class="bg-white border-4 border-sky-200 rounded-3xl p-5 text-center shadow-sm space-y-4 max-w-xl mx-auto">
        <div class="flex items-center justify-between text-xs font-bold text-sky-600">
          <span>✏️ 看图听音拼单词 (+3⭐)</span>
          <button class="bg-sky-50 border border-sky-200 px-3 py-1 rounded-full" @click="nextSpellWord">换一个 ↻</button>
        </div>

        <div class="text-6xl animate-float">{{ spellTarget.emoji || '🔤' }}</div>
        <div class="text-lg font-extrabold text-stone-700">{{ spellTarget.cn }}</div>
        <button
          class="btn-bounce mx-auto px-5 py-2 rounded-2xl bg-sky-100 text-sky-700 font-extrabold text-sm border border-sky-200"
          @click="playSpellAudio"
        >
          🔊 听发音
        </button>

        <!-- 拼词槽位 -->
        <div class="flex items-center justify-center gap-2 flex-wrap py-2">
          <button
            v-for="(ch, idx) in spellChars"
            :key="idx"
            type="button"
            class="w-11 h-12 sm:w-12 sm:h-14 rounded-2xl border-2 font-extrabold text-xl sm:text-2xl flex items-center justify-center transition"
            :class="spellSlots[idx] ? 'bg-sky-500 text-white border-sky-600 shadow-sm' : 'bg-sky-50 text-sky-300 border-dashed border-sky-300'"
            @click="removeSpellSlot(idx)"
          >
            {{ spellSlots[idx] ? spellSlots[idx].ch : '_' }}
          </button>
        </div>

        <!-- 候选字母池 -->
        <div class="flex items-center justify-center gap-2 flex-wrap">
          <button
            v-for="tile in spellTiles"
            :key="tile.id"
            class="btn-bounce w-12 h-12 rounded-2xl border-2 font-extrabold text-xl shadow-xs"
            :class="tile.used ? 'bg-stone-100 border-stone-200 text-stone-300' : 'bg-white border-amber-300 text-stone-800 hover:bg-amber-50'"
            :disabled="tile.used || spellLocked"
            @click="pickSpellTile(tile)"
          >
            {{ tile.ch }}
          </button>
        </div>

        <div class="flex justify-center gap-2 pt-1">
          <button class="btn-bounce px-4 py-2 rounded-xl bg-stone-100 text-stone-600 text-xs font-bold" @click="clearSpellSlots">
            清空重拼
          </button>
        </div>
        <div class="min-h-[24px] text-sm font-extrabold" :class="spellFeedback.cls">{{ spellFeedback.text }}</div>
      </div>
      <div v-else class="text-center text-sm font-bold text-stone-400 py-10">暂无可拼写的单词</div>
    </div>
    <!-- ==================== 5. 日常情景小句型 ==================== -->
    <EnglishDialogModule v-if="ui.sub.english === 'dialog'" />
  </section>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { curriculum, recordStat, rewardStars, addWrongQuestion } from '../store/app.js'
import { buildEnglishUnits } from '../data/curriculum.js'
import { ui, switchSubTab } from '../store/ui.js'
import { speak, playCorrectSound, playComboSound, playWrongSound, playCelebrateSound } from '../utils/audio.js'
import { launchConfetti } from '../store/ui.js'
import { useVoiceRecorder } from '../composables/useVoiceRecorder.js'
import PhonicsLab from './PhonicsLab.vue'
import EnglishDialogModule from './EnglishDialogModule.vue'
import EnglishVocabBank from './EnglishVocabBank.vue'

const phonicsView = ref('lab')

// =========================================================================
// 1. 听音选图（防瞎蒙：答错锁定 1.5 秒；错超过 1 次不给星并收录错题）
// =========================================================================
const currentEngQ = ref(null)
const engOptions = ref([])
const engFeedback = reactive({ text: '', cls: '' })
const showEngCn = ref(false)
const engWrongCount = ref(0)
const engLocked = ref(false)
let engNextTimer = null

const englishUnits = computed(() => buildEnglishUnits(curriculum.value))
const englishUnitOptions = computed(() => [
  { id: 'all', short: '全部' },
  ...englishUnits.value.map((u) => ({ id: u.id, short: u.title.split('·')[0].trim() })),
])
const selectedEngUnitId = ref('all')
const selectedEngUnit = computed(() => englishUnits.value.find((u) => u.id === selectedEngUnitId.value) || null)
const currentEngUnitLabel = computed(() => selectedEngUnit.value?.title || '全部词汇')
const englishPool = computed(() =>
  selectedEngUnit.value ? selectedEngUnit.value.words : englishUnits.value.flatMap((u) => u.words),
)

function selectEnglishUnit(id) {
  selectedEngUnitId.value = id
  nextEnglishQuestion()
}

function nextEnglishQuestion() {
  engFeedback.text = ''
  engFeedback.cls = ''
  engWrongCount.value = 0
  engLocked.value = false
  const bank = englishPool.value
  if (!bank.length) {
    currentEngQ.value = null
    engOptions.value = []
    return
  }
  const q = bank[Math.floor(Math.random() * bank.length)]
  currentEngQ.value = q
  const allWords = englishUnits.value.flatMap((u) => u.words)
  const optionPool = bank.length >= 4 ? bank : allWords
  const opts = [q]
  const wanted = Math.min(4, optionPool.length)
  let guard = 0
  while (opts.length < wanted && guard++ < 200) {
    const r = optionPool[Math.floor(Math.random() * optionPool.length)]
    if (!opts.some((o) => o.word === r.word)) opts.push(r)
  }
  engOptions.value = opts.sort(() => Math.random() - 0.5)
}

function playEnglishAudio() {
  if (!currentEngQ.value) return
  speak(currentEngQ.value.word, 'en-US', 0.85, `en_${currentEngQ.value.word.toLowerCase()}`)
}

function answerEnglish(opt) {
  if (engLocked.value || !currentEngQ.value) return
  const q = currentEngQ.value
  if (opt.word === q.word) {
    playCorrectSound()
    recordStat('english', true)
    if (engWrongCount.value <= 1) {
      engFeedback.text = `🎉 Great! ${q.word} = ${q.cn} (+2⭐)`
      rewardStars(2, 'english')
    } else {
      engFeedback.text = '✅ 答对啦（错超过1次不给星，已入错题）'
    }
    engFeedback.cls = 'text-emerald-600'
    clearTimeout(engNextTimer)
    engNextTimer = setTimeout(() => {
      nextEnglishQuestion()
      playEnglishAudio()
    }, 850)
  } else {
    engWrongCount.value++
    engLocked.value = true
    playWrongSound()
    recordStat('english', false)
    engFeedback.text = '💡 别急着乱点哦，再听一遍（锁定1.5秒）'
    engFeedback.cls = 'text-rose-500'
    addWrongQuestion({
      type: '英语单词',
      prompt: `"${q.word}" 的意思是？`,
      answer: `${q.emoji} ${q.cn}`,
      options: engOptions.value.map((o) => `${o.emoji} ${o.cn}`),
    })
    setTimeout(() => {
      engLocked.value = false
    }, 1500)
  }
}

// =========================================================================
// 2. 自然拼读 + 跟读录音
// =========================================================================
const phonicsCards = computed(() => curriculum.value.phonics || [])
const phonicsIdx = ref(0)
const phonicsCard = computed(() => {
  const cards = phonicsCards.value
  return cards.length ? cards[phonicsIdx.value % cards.length] : null
})
const phonicsCounter = computed(() => {
  const len = phonicsCards.value.length
  return len ? `${(phonicsIdx.value % len) + 1} / ${len}` : '0 / 0'
})
const phonicsRec = useVoiceRecorder('phonics')
const letterColors = [
  'bg-rose-100 border-rose-300 text-rose-700',
  'bg-amber-100 border-amber-300 text-amber-700',
  'bg-sky-100 border-sky-300 text-sky-700',
  'bg-emerald-100 border-emerald-300 text-emerald-700',
]

function playLetter(l) {
  speak(l, 'en-US', 0.75, `ph_${l}`)
}

function playPhonicsWhole() {
  const c = phonicsCard.value
  if (c) speak(c.word, 'en-US', 0.8, `en_${c.word.toLowerCase()}`)
}

function changePhonicsCard(step) {
  const len = phonicsCards.value.length
  if (!len) return
  phonicsIdx.value = (phonicsIdx.value + step + len) % len
  playPhonicsWhole()
}

// =========================================================================
// 3. 词义连连看
// =========================================================================
const matchLeft = ref([])
const matchRight = ref([])
const matchSolved = ref([])
const matchPickedLeft = ref(null)
const matchWrongRight = ref('')
const matchCombo = ref(0)
const matchFeedback = reactive({ text: '', cls: '' })
let matchTimer = null

function initMatchRound() {
  clearTimeout(matchTimer)
  const bank = englishPool.value.filter((w) => w && w.word && w.cn)
  const pool = bank.length >= 4 ? bank : englishUnits.value.flatMap((u) => u.words).filter((w) => w && w.word && w.cn)
  if (pool.length < 2) {
    matchLeft.value = []
    matchRight.value = []
    return
  }
  const picked = [...pool].sort(() => Math.random() - 0.5).slice(0, Math.min(4, pool.length))
  matchLeft.value = [...picked].sort(() => Math.random() - 0.5)
  matchRight.value = [...picked].sort(() => Math.random() - 0.5)
  matchSolved.value = []
  matchPickedLeft.value = null
  matchWrongRight.value = ''
  matchCombo.value = 0
  matchFeedback.text = ''
  matchFeedback.cls = ''
}

function matchLeftClass(item) {
  if (matchSolved.value.includes(item.word)) return 'bg-emerald-50 border-emerald-200 text-emerald-500 opacity-60'
  if (matchPickedLeft.value?.word === item.word) return 'bg-violet-500 border-violet-600 text-white shadow-sm'
  return 'bg-white border-violet-200 text-violet-900'
}

function matchRightClass(item) {
  if (matchSolved.value.includes(item.word)) return 'bg-emerald-50 border-emerald-200 text-emerald-500 opacity-60'
  if (matchWrongRight.value === item.word) return 'bg-rose-100 border-rose-400 text-rose-700 animate-shake'
  return 'bg-amber-50/70 border-amber-200 text-stone-800'
}

function pickMatchLeft(item) {
  matchPickedLeft.value = item
  speak(item.word, 'en-US', 0.85, `en_${item.word.toLowerCase()}`)
}

function pickMatchRight(item) {
  if (!matchPickedLeft.value) {
    matchFeedback.text = '👆 请先点选左边的英文单词'
    matchFeedback.cls = 'text-amber-600'
    return
  }
  const target = matchPickedLeft.value
  if (target.word === item.word) {
    matchSolved.value.push(item.word)
    matchPickedLeft.value = null
    matchCombo.value++
    playComboSound(matchCombo.value)
    recordStat('english', true)
    if (matchSolved.value.length >= matchLeft.value.length) {
      rewardStars(3, 'english')
      playCelebrateSound()
      launchConfetti()
      matchFeedback.text = '🎉 全部配对成功！奖励 +3⭐，即将开始下一组'
      matchFeedback.cls = 'text-emerald-600'
      matchTimer = setTimeout(() => initMatchRound(), 1300)
    } else {
      matchFeedback.text = `✅ 配对成功！(${matchSolved.value.length}/${matchLeft.value.length})`
      matchFeedback.cls = 'text-emerald-600'
    }
  } else {
    matchCombo.value = 0
    matchWrongRight.value = item.word
    playWrongSound()
    recordStat('english', false)
    matchFeedback.text = '💡 再仔细看看，这个不是它的意思哦'
    matchFeedback.cls = 'text-rose-500'
    setTimeout(() => {
      if (matchWrongRight.value === item.word) matchWrongRight.value = ''
    }, 650)
  }
}

// =========================================================================
// 4. 字母拼词挑战
// =========================================================================
const spellTarget = ref(null)
const spellTiles = ref([])
const spellSlots = ref([])
const spellLocked = ref(false)
const spellFeedback = reactive({ text: '', cls: '' })
let spellTimer = null

const spellChars = computed(() =>
  String(spellTarget.value?.word || '')
    .replace(/[^a-zA-Z]/g, '')
    .toLowerCase()
    .split(''),
)

function playSpellAudio() {
  if (!spellTarget.value) return
  speak(spellTarget.value.word, 'en-US', 0.85, `en_${spellTarget.value.word.toLowerCase()}`)
}

function nextSpellWord() {
  clearTimeout(spellTimer)
  spellLocked.value = false
  spellFeedback.text = ''
  spellFeedback.cls = ''
  const bank = englishPool.value.filter((w) => /^[a-zA-Z]{2,12}$/.test(String(w?.word || '').trim()))
  const pool = bank.length ? bank : englishUnits.value.flatMap((u) => u.words).filter((w) => /^[a-zA-Z]{2,12}$/.test(String(w?.word || '').trim()))
  if (!pool.length) {
    spellTarget.value = null
    spellTiles.value = []
    spellSlots.value = []
    return
  }
  const picked = pool[Math.floor(Math.random() * pool.length)]
  spellTarget.value = picked
  const letters = picked.word.trim().toLowerCase().split('')
  spellSlots.value = letters.map(() => null)
  spellTiles.value = letters
    .map((ch, idx) => ({ id: `${idx}-${ch}`, ch, used: false }))
    .sort(() => Math.random() - 0.5)
}

function pickSpellTile(tile) {
  if (spellLocked.value || tile.used) return
  const emptyIdx = spellSlots.value.findIndex((s) => s === null)
  if (emptyIdx === -1) return
  tile.used = true
  spellSlots.value[emptyIdx] = tile
  speak(tile.ch, 'en-US', 0.85, `ph_${tile.ch}`)

  if (spellSlots.value.every((s) => s !== null)) {
    const attempt = spellSlots.value.map((s) => s.ch).join('')
    const expected = spellChars.value.join('')
    if (attempt === expected) {
      spellLocked.value = true
      playCorrectSound()
      recordStat('english', true)
      rewardStars(3, 'english')
      spellFeedback.text = `🎉 拼对啦！${spellTarget.value.word} (+3⭐)`
      spellFeedback.cls = 'text-emerald-600'
      playSpellAudio()
      spellTimer = setTimeout(() => nextSpellWord(), 1200)
    } else {
      playWrongSound()
      recordStat('english', false)
      spellFeedback.text = '💡 顺序不太对哦，点一下字母可以退回重拼'
      spellFeedback.cls = 'text-rose-500'
    }
  }
}

function removeSpellSlot(idx) {
  if (spellLocked.value) return
  const tile = spellSlots.value[idx]
  if (!tile) return
  tile.used = false
  spellSlots.value[idx] = null
  spellFeedback.text = ''
}

function clearSpellSlots() {
  if (spellLocked.value) return
  spellSlots.value = spellSlots.value.map(() => null)
  spellTiles.value.forEach((t) => {
    t.used = false
  })
  spellFeedback.text = ''
}

function onSwitchEnglishTab(tab) {
  switchSubTab('english', tab)
  if (tab === 'match' && !matchLeft.value.length) initMatchRound()
  if (tab === 'spell' && !spellTarget.value) nextSpellWord()
}

// =========================================================================
// 重置
// =========================================================================
function resetAll() {
  if (selectedEngUnitId.value !== 'all' && !englishUnits.value.some((u) => u.id === selectedEngUnitId.value)) {
    selectedEngUnitId.value = 'all'
  }
  nextEnglishQuestion()
  initMatchRound()
  nextSpellWord()
  phonicsIdx.value = 0
}

watch(curriculum, () => resetAll())

onMounted(() => resetAll())

onBeforeUnmount(() => {
  clearTimeout(engNextTimer)
  clearTimeout(matchTimer)
  clearTimeout(spellTimer)
})
</script>
```

## File: components/EnglishVocabBank.vue
```vue
<template>
  <section class="space-y-4">
    <!-- 顶部说明 + 搜索 + 小测入口 -->
    <div class="bg-gradient-to-r from-violet-50 via-purple-50 to-pink-50 border-3 border-violet-200 rounded-3xl p-4 space-y-3">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <h3 class="text-lg font-extrabold text-violet-950">📚 常见英语单词图卡（108 词）</h3>
          <p class="text-xs font-bold text-stone-500 mt-0.5">
            9 大生活高频主题 · 大图标 · 音标 · 双语例句 · 点击卡片即可听发音
          </p>
        </div>
        <button
          type="button"
          class="btn-bounce shrink-0 px-4 py-2.5 rounded-2xl bg-violet-600 text-white text-xs sm:text-sm font-extrabold shadow-xs"
          @click="startQuiz"
        >
          🎧 本主题小测 (掉英语糖果)
        </button>
      </div>

      <!-- 分类筛选胶囊 -->
      <div class="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <button
          v-for="c in VOCAB_CATEGORIES"
          :key="c.id"
          type="button"
          class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition"
          :class="activeCat === c.id ? 'bg-violet-600 text-white border-violet-600' : 'bg-white text-violet-700 border-violet-100'"
          @click="activeCat = c.id"
        >
          {{ c.emoji }} {{ c.label }}
        </button>
      </div>

      <!-- 搜索框 -->
      <div class="flex items-center gap-2">
        <input
          v-model="keyword"
          type="search"
          placeholder="搜索英文或中文，如 apple / 苹果..."
          class="flex-1 bg-white border-2 border-violet-200 rounded-2xl px-3.5 py-2 text-sm font-bold outline-none focus:border-violet-400"
        />
        <span class="text-xs font-extrabold text-violet-600 shrink-0">{{ filteredWords.length }} 个</span>
      </div>
    </div>

    <!-- 单词图卡网格 -->
    <div v-if="filteredWords.length" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
      <div
        v-for="w in filteredWords"
        :key="`${w.cat}-${w.word}`"
        class="bg-white border-2 rounded-3xl p-3.5 shadow-2xs transition flex flex-col justify-between gap-2 select-none"
        :class="playingKey === `${w.cat}-${w.word}` ? 'border-violet-500 ring-2 ring-violet-300/60 scale-[1.02]' : 'border-violet-100 hover:border-violet-300'"
      >
        <!-- 正面：点击读单词 -->
        <button
          type="button"
          class="btn-bounce w-full text-center space-y-1 focus:outline-none"
          @click="speakWord(w)"
        >
          <div class="text-5xl leading-none py-1">{{ w.emoji }}</div>
          <div class="text-lg font-extrabold text-violet-950 tracking-wide">{{ w.word }}</div>
          <div class="text-[11px] font-bold text-stone-400 font-mono">{{ w.ipa }}</div>
          <div class="text-sm font-extrabold text-violet-700">{{ w.cn }}</div>
        </button>

        <!-- 例句折叠展开 -->
        <div v-if="expandedKey === `${w.cat}-${w.word}`" class="bg-violet-50/80 border border-violet-100 rounded-2xl p-2 text-left space-y-1">
          <div class="text-[11px] font-extrabold text-violet-900 leading-snug">{{ w.ex }}</div>
          <div class="text-[10px] font-bold text-stone-500">{{ w.exCn }}</div>
          <button
            type="button"
            class="btn-bounce w-full mt-1 py-1 rounded-lg bg-white border border-violet-200 text-[10px] font-extrabold text-violet-700"
            @click="speakSentence(w)"
          >
            🔊 读例句
          </button>
        </div>

        <!-- 底部操作 -->
        <div class="grid grid-cols-2 gap-1.5 pt-1 border-t border-stone-100">
          <button
            type="button"
            class="btn-bounce py-1.5 rounded-xl bg-violet-100 text-violet-800 text-[11px] font-extrabold"
            @click="speakWord(w)"
          >
            🔊 发音
          </button>
          <button
            type="button"
            class="btn-bounce py-1.5 rounded-xl bg-stone-100 text-stone-600 text-[11px] font-extrabold"
            @click="toggleExpand(`${w.cat}-${w.word}`)"
          >
            {{ expandedKey === `${w.cat}-${w.word}` ? '收起' : '例句' }}
          </button>
        </div>
      </div>
    </div>
    <div v-else class="bg-white border-2 border-dashed border-stone-200 rounded-3xl p-8 text-center text-sm font-bold text-stone-400">
      没有找到匹配的单词，换个关键词试试吧～
    </div>

    <!-- 本主题 5 题听音小测弹窗 -->
    <div
      v-if="quiz"
      class="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      @click.self="closeQuiz"
    >
      <div class="bg-white border-4 border-violet-200 rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl space-y-4">
        <template v-if="!quiz.done">
          <div class="flex items-center justify-between text-xs font-extrabold text-violet-600">
            <span>听音小测 · 第 {{ quiz.idx + 1 }} / {{ quiz.items.length }} 题</span>
            <button type="button" class="text-stone-400 font-bold" @click="closeQuiz">关闭</button>
          </div>
          <div class="text-center space-y-2">
            <button
              type="button"
              class="btn-bounce w-20 h-20 rounded-full bg-violet-500 text-white text-3xl shadow-md mx-auto flex items-center justify-center"
              @click="speakWord(quiz.items[quiz.idx].target)"
            >
              🔊
            </button>
            <div class="text-xl font-extrabold text-violet-950">{{ quiz.items[quiz.idx].target.word }}</div>
            <div class="text-xs font-bold text-stone-400">{{ quiz.items[quiz.idx].target.ipa }}</div>
          </div>
          <div class="grid grid-cols-2 gap-2.5">
            <button
              v-for="opt in quiz.items[quiz.idx].options"
              :key="`${opt.cat}-${opt.word}`"
              type="button"
              class="btn-bounce rounded-2xl border-3 py-4 px-2 flex flex-col items-center gap-1 transition"
              :class="quizOptClass(opt)"
              @click="answerQuiz(opt)"
            >
              <span class="text-4xl">{{ opt.emoji }}</span>
              <span class="text-xs font-extrabold text-stone-700">{{ opt.cn }}</span>
            </button>
          </div>
        </template>

        <template v-else>
          <div class="text-center space-y-3">
            <div class="text-5xl">{{ quiz.correct >= 4 ? '🏆' : '🎉' }}</div>
            <h4 class="text-2xl font-extrabold text-stone-800">答对 {{ quiz.correct }} / {{ quiz.items.length }} 题！</h4>
            <div class="text-sm font-extrabold text-violet-700">奖励 +{{ quiz.reward }}⭐ · 掉落 1 颗 🍬 英语糖果</div>
            <button
              type="button"
              class="btn-bounce w-full h-12 rounded-2xl bg-violet-600 text-white font-extrabold"
              @click="quiz = null"
            >
              开心收下！
            </button>
          </div>
        </template>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, onBeforeUnmount } from 'vue'
import { VOCAB_CATEGORIES, ENGLISH_VOCAB_BANK } from '../data/englishBank.js'
import { recordStat, rewardStars, rewardPetFromActivity } from '../store/app.js'
import { launchConfetti } from '../store/ui.js'
import { speak, playCorrectSound, playWrongSound, playCelebrateSound } from '../utils/audio.js'

const activeCat = ref('all')
const keyword = ref('')
const expandedKey = ref('')
const playingKey = ref('')
let playTimer = null

const filteredWords = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return ENGLISH_VOCAB_BANK.filter((w) => {
    if (activeCat.value !== 'all' && w.cat !== activeCat.value) return false
    if (!kw) return true
    return w.word.toLowerCase().includes(kw) || w.cn.includes(kw)
  })
})

function speakWord(w) {
  if (!w) return
  playingKey.value = `${w.cat}-${w.word}`
  clearTimeout(playTimer)
  playTimer = setTimeout(() => {
    playingKey.value = ''
  }, 900)
  speak(w.word, 'en-US', 0.85, `en_${w.word.toLowerCase()}`)
}

function speakSentence(w) {
  if (!w?.ex) return
  speak(w.ex, 'en-US', 0.85)
}

function toggleExpand(key) {
  expandedKey.value = expandedKey.value === key ? '' : key
}

// ---- 本主题听音小测 ----
const quiz = ref(null)
let quizTimer = null

function closeQuiz() {
  clearTimeout(quizTimer)
  quiz.value = null
}

function shuffle(arr) {
  return [...arr].sort(() => Math.random() - 0.5)
}

function dedupeByWord(list) {
  const seen = new Set()
  const out = []
  for (const item of list) {
    const k = String(item.word || '').toLowerCase()
    if (!k || seen.has(k)) continue
    seen.add(k)
    out.push(item)
  }
  return out
}

function startQuiz() {
  clearTimeout(quizTimer)
  const rawPool = filteredWords.value.length >= 4 ? filteredWords.value : ENGLISH_VOCAB_BANK
  const pool = dedupeByWord(rawPool)
  const targets = shuffle(pool).slice(0, Math.min(5, pool.length))
  const items = targets.map((t) => {
    const distractors = shuffle(pool.filter((x) => x.word.toLowerCase() !== t.word.toLowerCase())).slice(0, 3)
    return { target: t, options: shuffle([t, ...distractors]) }
  })
  quiz.value = { idx: 0, items, correct: 0, locked: false, selected: null, done: false, reward: 0 }
  speakWord(items[0].target)
}

function quizOptClass(opt) {
  const qz = quiz.value
  if (!qz || !qz.locked) return 'bg-violet-50/50 border-violet-200 hover:border-violet-400'
  const t = qz.items[qz.idx].target
  if (opt.word === t.word) return 'bg-emerald-100 border-emerald-400'
  if (opt.word === qz.selected) return 'bg-rose-100 border-rose-400'
  return 'bg-stone-50 border-stone-200 opacity-50'
}

function answerQuiz(opt) {
  const qz = quiz.value
  if (!qz || qz.locked) return
  qz.locked = true
  qz.selected = opt.word
  const ok = opt.word === qz.items[qz.idx].target.word
  recordStat('english', ok)
  if (ok) {
    qz.correct++
    playCorrectSound()
  } else {
    playWrongSound()
  }
  clearTimeout(quizTimer)
  quizTimer = setTimeout(() => {
    if (!quiz.value) return
    if (qz.idx + 1 >= qz.items.length) {
      qz.done = true
      const stars = Math.max(2, qz.correct)
      qz.reward = stars
      rewardStars(stars, 'english', {
        refKey: `eng_vocab_quiz:${activeCat.value}:${Date.now()}`,
        reason: `英语单词图卡小测（${qz.correct}/${qz.items.length}）`,
        skillTrack: 'english',
        skipPetExp: true,
      })
      rewardPetFromActivity({
        rawExp: Math.max(10, qz.correct * 6),
        subject: 'english',
        moodDelta: 10,
      })
      playCelebrateSound()
      launchConfetti()
    } else {
      qz.idx++
      qz.locked = false
      qz.selected = null
      speakWord(qz.items[qz.idx].target)
    }
  }, 700)
}

onBeforeUnmount(() => {
  clearTimeout(playTimer)
  clearTimeout(quizTimer)
})
</script>
```

## File: components/ExploreModule.vue
```vue
<template>
  <section class="space-y-4">
    <!-- 顶部标题与筛选 -->
    <div class="bg-white border-4 border-teal-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-3">
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 class="text-xl font-extrabold text-teal-900">🧭 知识探索馆</h3>
          <p class="text-xs text-stone-500 mt-1">科学 · 宇宙 · 历史 · 地理 · 编程 · 阅读 · 艺术 · 生活</p>
        </div>
        <div class="bg-teal-50 border border-teal-200 rounded-2xl px-3 py-1.5 text-right">
          <div class="text-[11px] font-bold text-teal-600">已完成探索</div>
          <div class="text-sm font-extrabold text-teal-900">{{ doneIds.length }} / {{ EXPLORE_ITEMS.length }}</div>
        </div>
      </div>

      <!-- 八大分类切换 -->
      <div class="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <button
          v-for="cat in EXPLORE_CATEGORIES"
          :key="cat.id"
          type="button"
          class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 flex items-center gap-1"
          :class="
            activeCategory === cat.id
              ? 'bg-teal-500 border-teal-500 text-white shadow-2xs'
              : 'bg-white border-teal-100 text-teal-800 hover:bg-teal-50'
          "
          @click="activeCategory = cat.id"
        >
          <span>{{ cat.icon }}</span>
          <span>{{ cat.label }}</span>
        </button>
      </div>

      <!-- 年级范围 + 我的收藏筛选 -->
      <div class="flex flex-wrap items-center gap-1.5 pt-1 border-t border-teal-50">
        <button
          v-for="g in GRADE_FILTERS"
          :key="g.id"
          type="button"
          class="btn-bounce px-2.5 py-1 rounded-full text-[11px] font-extrabold border transition"
          :class="activeGrade === g.id ? 'bg-sky-500 border-sky-500 text-white' : 'bg-sky-50 border-sky-100 text-sky-700 hover:bg-sky-100'"
          @click="activeGrade = g.id"
        >
          {{ g.label }}
        </button>
        <button
          type="button"
          class="btn-bounce ml-auto px-3 py-1 rounded-full text-[11px] font-extrabold border transition"
          :class="onlyFav ? 'bg-amber-400 border-amber-500 text-amber-950' : 'bg-amber-50 border-amber-200 text-amber-800'"
          @click="onlyFav = !onlyFav"
        >
          {{ onlyFav ? '★ 只看收藏中' : '☆ 我的收藏' }} ({{ favIds.length }})
        </button>
      </div>
    </div>

    <!-- 详情视图 -->
    <div v-if="activeItem" class="bg-white border-4 border-teal-200 rounded-3xl p-5 shadow-sm space-y-4">
      <div class="flex items-center justify-between gap-2">
        <button
          type="button"
          class="btn-bounce bg-stone-100 text-stone-600 font-extrabold text-xs px-3 py-2 rounded-xl border border-stone-200"
          @click="closeDetail"
        >
          ← 返回探索馆
        </button>
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="btn-bounce text-xs font-extrabold px-3 py-1.5 rounded-xl border-2"
            :class="isFav(activeItem.id) ? 'bg-amber-100 border-amber-300 text-amber-800' : 'bg-white border-stone-200 text-stone-500'"
            @click="onToggleFav(activeItem.id)"
          >
            {{ isFav(activeItem.id) ? '★ 已收藏' : '☆ 收藏' }}
          </button>
          <span
            v-if="isDone(activeItem.id)"
            class="text-xs font-extrabold bg-emerald-100 text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded-full"
          >
            ✅ 已完成
          </span>
        </div>
      </div>

      <div class="flex items-center gap-3">
        <span class="w-16 h-16 rounded-2xl bg-teal-50 border-2 border-teal-200 flex items-center justify-center text-4xl shrink-0">
          {{ activeItem.icon }}
        </span>
        <div>
          <h4 class="text-xl font-extrabold text-stone-800">{{ activeItem.title }}</h4>
          <div class="text-xs font-bold text-stone-500 mt-1">
            {{ activeItem.grades }} · 约 {{ activeItem.durationMin }} 分钟 · {{ activeItem.difficulty }}
          </div>
        </div>
      </div>

      <!-- 知识要点 -->
      <div class="bg-teal-50/60 border-2 border-teal-100 rounded-2xl p-4 space-y-2">
        <div class="text-xs font-extrabold text-teal-800">📖 探索小卡片</div>
        <ul class="space-y-1.5 text-sm text-stone-700 font-bold leading-relaxed list-disc list-inside">
          <li v-for="(pt, idx) in activeItem.points" :key="idx">{{ pt }}</li>
        </ul>
      </div>

      <!-- 互动挑战 -->
      <div class="bg-amber-50/70 border-2 border-amber-200 rounded-2xl p-4 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <div class="text-sm font-extrabold text-amber-900">🎮 互动小挑战（首次完成 +{{ activeItem.rewardStars }}⭐）</div>
          <button
            v-if="activeItem.challenge.type === 'order'"
            type="button"
            class="text-xs font-bold text-amber-700 bg-white border border-amber-200 px-2.5 py-1 rounded-lg"
            @click="resetOrder"
          >
            重排
          </button>
        </div>
        <div class="text-sm font-bold text-stone-700">{{ activeItem.challenge.prompt }}</div>

        <!-- 排序题 -->
        <template v-if="activeItem.challenge.type === 'order'">
          <div class="min-h-[44px] bg-white rounded-xl border border-amber-200 p-2 flex flex-wrap gap-1.5 items-center">
            <span v-if="!pickedOrder.length" class="text-xs text-stone-400 font-bold">按顺序点击下面的卡片放到这里</span>
            <span
              v-for="(item, i) in pickedOrder"
              :key="item"
              class="bg-teal-500 text-white text-xs font-extrabold px-3 py-1 rounded-full"
            >
              {{ i + 1 }}. {{ item }}
            </span>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              v-for="item in shuffledOrderItems"
              :key="item"
              type="button"
              class="btn-bounce py-3 px-2 rounded-xl border-2 text-xs sm:text-sm font-extrabold transition"
              :class="pickedOrder.includes(item) ? 'bg-stone-100 border-stone-200 text-stone-300' : 'bg-white border-amber-300 text-stone-800 hover:bg-amber-100'"
              :disabled="pickedOrder.includes(item)"
              @click="pickOrderItem(item)"
            >
              {{ item }}
            </button>
          </div>
        </template>

        <!-- 选择题 -->
        <div v-else class="grid grid-cols-2 gap-2.5">
          <button
            v-for="opt in activeItem.challenge.options"
            :key="opt"
            type="button"
            class="btn-bounce py-3 px-2 rounded-xl border-2 text-sm font-extrabold bg-white border-amber-300 text-stone-800 hover:bg-amber-100"
            @click="answerQuiz(opt)"
          >
            {{ opt }}
          </button>
        </div>

        <div v-if="challengeFeedback" class="text-sm font-extrabold" :class="challengeOk ? 'text-emerald-600' : 'text-rose-500'">
          {{ challengeFeedback }}
        </div>
      </div>

      <!-- 线下观察任务 + 来源声明 -->
      <div class="bg-sky-50/70 border border-sky-200 rounded-2xl p-3.5 text-xs text-sky-900 space-y-1">
        <div class="font-extrabold">🌱 线下小实践（可选）：</div>
        <div class="leading-relaxed">{{ activeItem.offlineTask }}</div>
      </div>
      <div class="text-[11px] text-stone-400">来源说明：{{ activeItem.source }}</div>
    </div>

    <!-- 卡片列表 -->
    <div v-else-if="filteredItems.length" class="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <button
        v-for="item in filteredItems"
        :key="item.id"
        type="button"
        class="btn-bounce text-left bg-white border-2 rounded-3xl p-4 shadow-sm flex flex-col justify-between gap-3 transition"
        :class="isDone(item.id) ? 'border-emerald-300 bg-emerald-50/30' : 'border-teal-100 hover:border-teal-300'"
        @click="openDetail(item)"
      >
        <div class="flex items-start gap-3">
          <span class="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center text-3xl shrink-0">
            {{ item.icon }}
          </span>
          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between gap-1">
              <span class="text-sm font-extrabold text-stone-800 truncate">{{ item.title }}</span>
              <span v-if="isFav(item.id)" class="text-amber-500 text-xs shrink-0">★</span>
            </div>
            <p class="text-xs text-stone-500 mt-1 line-clamp-2">{{ item.summary }}</p>
          </div>
        </div>
        <div class="flex items-center justify-between text-[11px] font-bold">
          <span class="text-stone-400">{{ item.grades }} · {{ item.durationMin }} 分钟</span>
          <span
            class="px-2 py-0.5 rounded-full"
            :class="isDone(item.id) ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'"
          >
            {{ isDone(item.id) ? '✅ 已探索' : `+${item.rewardStars}⭐` }}
          </span>
        </div>
      </button>
    </div>
    <div v-else class="bg-white border-2 border-dashed border-teal-200 rounded-3xl p-8 text-center text-sm font-bold text-stone-400">
      {{ onlyFav ? '还没有收藏探索卡片，点开喜欢的卡片点右上角「☆ 收藏」吧！' : '该筛选条件下暂无探索卡片' }}
    </div>
  </section>
</template>

<script setup>
import { ref, computed } from 'vue'
import { EXPLORE_CATEGORIES, EXPLORE_ITEMS } from '../data/exploreCatalog.js'
import { store, completeExploreItem, toggleExploreFavorite } from '../store/app.js'
import { playClickSfx, playMagicMergeSound, playWrongSound } from '../utils/audio.js'

const GRADE_FILTERS = [
  { id: 'all', label: '全部年级' },
  { id: 'low', label: '1-2 年级' },
  { id: 'mid', label: '3-4 年级' },
  { id: 'high', label: '5-6 年级' },
]

const activeCategory = ref('all')
const activeGrade = ref('all')
const onlyFav = ref(false)
const activeItem = ref(null)
const pickedOrder = ref([])
const shuffledOrderItems = ref([])
const challengeFeedback = ref('')
const challengeOk = ref(false)

const doneIds = computed(() => store.profile?.exploreDone || [])
const favIds = computed(() => store.profile?.exploreFavorites || [])
const isDone = (id) => doneIds.value.includes(id)
const isFav = (id) => favIds.value.includes(id)

function gradeMatches(gradesStr = '', filterId = 'all') {
  if (filterId === 'all') return true
  const nums = String(gradesStr).match(/\d+/g)?.map(Number) || []
  if (nums.length < 2) return true
  const [minG, maxG] = nums
  if (filterId === 'low') return minG <= 2
  if (filterId === 'mid') return minG <= 4 && maxG >= 3
  if (filterId === 'high') return maxG >= 5
  return true
}

const filteredItems = computed(() =>
  EXPLORE_ITEMS.filter((it) => {
    if (activeCategory.value !== 'all' && it.category !== activeCategory.value) return false
    if (!gradeMatches(it.grades, activeGrade.value)) return false
    if (onlyFav.value && !favIds.value.includes(it.id)) return false
    return true
  }),
)

function shuffle(arr) {
  return [...arr].sort(() => Math.random() - 0.5)
}

function openDetail(item) {
  activeItem.value = item
  pickedOrder.value = []
  challengeFeedback.value = ''
  challengeOk.value = false
  if (item.challenge.type === 'order') {
    shuffledOrderItems.value = shuffle(item.challenge.items)
  }
}

function closeDetail() {
  activeItem.value = null
}

function onToggleFav(id) {
  playClickSfx()
  toggleExploreFavorite(id)
}

function resetOrder() {
  pickedOrder.value = []
  challengeFeedback.value = ''
}

function pickOrderItem(item) {
  if (!activeItem.value || pickedOrder.value.includes(item)) return
  playClickSfx()
  pickedOrder.value.push(item)
  const expected = activeItem.value.challenge.items
  if (pickedOrder.value.length === expected.length) {
    const ok = expected.every((v, idx) => pickedOrder.value[idx] === v)
    if (ok) {
      challengeOk.value = true
      playMagicMergeSound()
      const res = completeExploreItem(activeItem.value)
      challengeFeedback.value = res.duplicate
        ? '🎉 顺序全对！你之前已经领过星星啦'
        : `🎉 顺序全对！获得 +${res.reward}⭐`
    } else {
      challengeOk.value = false
      playWrongSound()
      challengeFeedback.value = '💡 顺序有一点不对哦，点右上角「重排」再试一次！'
    }
  }
}

function answerQuiz(opt) {
  if (!activeItem.value) return
  if (opt === activeItem.value.challenge.answer) {
    challengeOk.value = true
    playMagicMergeSound()
    const res = completeExploreItem(activeItem.value)
    challengeFeedback.value = `${activeItem.value.challenge.explain} ${res.duplicate ? '（已领过奖励）' : `+${res.reward}⭐`}`
  } else {
    challengeOk.value = false
    playWrongSound()
    challengeFeedback.value = '💡 再看看上面的探索小卡片哦！'
  }
}
</script>
```

## File: components/EyeLockModal.vue
```vue
<template>
  <div
    v-if="ui.eyeLock.visible"
    class="fixed inset-0 z-[100] bg-[#FAF6ED]/98 backdrop-blur-md flex items-center justify-center p-5"
  >
    <div class="bg-white border-4 border-emerald-300 rounded-3xl max-w-sm w-full p-6 text-center shadow-2xl space-y-4 animate-pop">
      <div class="text-6xl animate-float">🌿</div>
      <h2 class="text-2xl font-extrabold text-emerald-800">眼睛累啦，休息一下吧！</h2>
      <p class="text-sm font-bold text-stone-600">
        护眼时间到啦，快看看窗外绿树、喝口水哦！如需继续学习，请家长输入乘法答案解锁：
      </p>
      <div class="text-3xl font-extrabold text-amber-600">{{ ui.eyeLock.a }} × {{ ui.eyeLock.b }} = ?</div>
      <div class="flex justify-center gap-2">
        <input
          v-model="inputVal"
          type="number"
          placeholder="答案"
          class="w-28 text-center text-xl font-bold border-2 border-emerald-300 rounded-xl px-3 py-2 outline-none focus:border-emerald-500"
          @keyup.enter="verify"
        />
        <button class="btn-bounce bg-emerald-500 text-white font-extrabold px-5 py-2 rounded-xl" @click="verify">解锁续时</button>
      </div>
      <div class="text-xs font-bold text-rose-500 min-h-[16px]">{{ msg }}</div>
      <div class="pt-1 border-t border-stone-100">
        <button
          type="button"
          class="text-xs font-bold text-stone-400 hover:text-stone-600 underline underline-offset-2"
          @click="skipRemind"
        >
          紧急情况，先跳过本次休息提醒
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'
import { ui, closeEyeLock } from '../store/ui.js'
import { playWrongSound } from '../utils/audio.js'

const emit = defineEmits(['unlocked'])
const inputVal = ref('')
const msg = ref('')

watch(
  () => ui.eyeLock.visible,
  (v) => {
    if (v) {
      inputVal.value = ''
      msg.value = ''
    }
  },
)

function verify() {
  if (parseInt(inputVal.value, 10) === ui.eyeLock.answer) {
    closeEyeLock()
    emit('unlocked')
  } else {
    playWrongSound()
    msg.value = '答案不对哦，请家长来输入'
  }
}

function skipRemind() {
  closeEyeLock()
  emit('unlocked')
}
</script>
```

## File: components/FocusModule.vue
```vue
<template>
  <section class="space-y-4">
    <div class="bg-white border-4 border-teal-200 rounded-3xl p-5 sm:p-7 text-center shadow-sm">
      <div class="text-4xl mb-2">⏱️</div>
      <h3 class="text-xl font-extrabold text-teal-900">专注时刻</h3>
      <p class="text-xs text-stone-500 mt-1">安安静静学一会儿，结束说一说学会了什么</p>

      <div class="my-5">
        <div class="text-6xl sm:text-7xl font-extrabold tabular-nums text-teal-700">{{ formatted }}</div>
        <div class="text-xs font-bold text-stone-400 mt-1">目标 {{ focusMinutes }} 分钟</div>
      </div>

      <div class="flex flex-wrap justify-center gap-2.5">
        <button
          v-if="!running && !reviewOpen && remaining === totalSeconds"
          class="btn-bounce bg-teal-500 text-white font-extrabold px-6 py-3 rounded-2xl shadow-sm"
          @click="startTimer"
        >
          ▶️ 开始专注
        </button>
        <button
          v-else-if="!running && !reviewOpen"
          class="btn-bounce bg-amber-500 text-white font-extrabold px-6 py-3 rounded-2xl shadow-sm"
          @click="resumeTimer"
        >
          ▶️ 继续
        </button>
        <button
          v-if="running"
          class="btn-bounce bg-amber-100 text-amber-800 font-extrabold px-6 py-3 rounded-2xl border-2 border-amber-300"
          @click="pauseTimer"
        >
          ⏸️ 暂停一下
        </button>
        <button
          v-if="!running && !reviewOpen && remaining !== totalSeconds"
          class="btn-bounce bg-stone-100 text-stone-600 font-extrabold px-5 py-3 rounded-2xl border-2 border-stone-200"
          @click="resetTimer"
        >
          🔄 重新开始
        </button>
      </div>

      <div class="mt-5 flex items-center justify-center gap-1.5 text-xs font-bold text-stone-500">
        <span>时长</span>
        <select
          v-model.number="focusMinutes"
          class="border-2 border-stone-200 rounded-lg px-2 py-1 text-xs font-bold bg-white outline-none focus:border-teal-400"
          @change="onDurationChange"
        >
          <option v-for="m in [5, 10, 15, 20, 30]" :key="m" :value="m">{{ m }} 分钟</option>
        </select>
        <span class="text-stone-400">（改时长会重置计时）</span>
      </div>
    </div>

    <!-- 结束复盘 -->
    <div v-if="reviewOpen" class="bg-teal-50 border-4 border-teal-300 rounded-3xl p-5 space-y-3">
      <div class="text-center">
        <div class="text-4xl">🎉</div>
        <h4 class="text-lg font-extrabold text-teal-900 mt-1">专注完成！今天学会了什么？</h4>
        <p class="text-xs text-teal-700 mt-1">用自己的话说一说，记得更牢</p>
      </div>
      <textarea
        v-model="reflection"
        rows="3"
        placeholder="例如：我学会了 8 加 7 等于 15，还背了《咏鹅》"
        class="w-full border-2 border-teal-200 rounded-2xl px-4 py-3 text-sm font-bold text-stone-800 bg-white outline-none focus:border-teal-400 resize-none user-select-text"
      ></textarea>
      <div class="flex flex-wrap justify-center gap-2">
        <button
          class="btn-bounce bg-teal-500 text-white font-extrabold px-6 py-2.5 rounded-2xl text-sm"
          @click="finishReview"
        >
          ✅ 保存复盘 (+5⭐)
        </button>
        <button
          class="btn-bounce bg-white text-stone-600 font-extrabold px-5 py-2.5 rounded-2xl text-sm border-2 border-stone-200"
          @click="skipReview"
        >
          先不写
        </button>
      </div>
    </div>

    <!-- 最近专注记录 -->
    <div class="bg-white border-2 border-stone-200 rounded-2xl p-4">
      <h4 class="font-extrabold text-stone-700 text-sm mb-2">📖 最近的专注</h4>
      <div v-if="recentSessions.length" class="space-y-2">
        <div
          v-for="s in recentSessions"
          :key="s.date"
          class="bg-stone-50 border border-stone-100 rounded-xl px-3 py-2"
        >
          <div class="flex justify-between text-[11px] font-bold text-stone-400">
            <span>{{ s.date.slice(5) }}</span>
            <span>专注 {{ s.minutes }} 分钟</span>
          </div>
          <div class="text-sm font-bold text-stone-700 mt-0.5">{{ s.reflection || '（没有写复盘）' }}</div>
        </div>
      </div>
      <div v-else class="text-xs text-stone-400">还没有专注记录，开始一次试试吧！</div>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import { store, saveProfile, rewardStars, todayStr } from '../store/app.js'
import { showToast } from '../store/ui.js'
import { playCelebrateSound } from '../utils/audio.js'

const focusMinutes = ref(store.profile?.focusMinutes || 15)
const totalSeconds = computed(() => focusMinutes.value * 60)
const remaining = ref(totalSeconds.value)
const running = ref(false)
const reviewOpen = ref(false)
const reflection = ref('')

let timer = null
let endsAt = 0
let startedAt = 0
let rewardedForSession = false
const FOCUS_SESSION_LIMIT = 120

const formatted = computed(() => {
  const s = Math.max(0, remaining.value)
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
})

const recentSessions = computed(() => {
  const all = store.profile?.focusSessions || {}
  return Object.entries(all)
    .sort(([a], [b]) => String(b).localeCompare(String(a)))
    .slice(0, 5)
    .map(([date, v]) => ({ date, ...(v || {}) }))
})

function clearTimer() {
  if (timer) clearInterval(timer)
  timer = null
}

function startTimer() {
  if (running.value) return
  rewardedForSession = false
  startedAt = Date.now()
  remaining.value = totalSeconds.value
  endsAt = Date.now() + totalSeconds.value * 1000
  running.value = true
  clearTimer()
  timer = setInterval(tick, 250)
  showToast('⏱️ 开始专注，加油！')
}

function resumeTimer() {
  if (running.value || reviewOpen.value) return
  endsAt = Date.now() + remaining.value * 1000
  running.value = true
  clearTimer()
  timer = setInterval(tick, 250)
}

function pauseTimer() {
  if (!running.value) return
  running.value = false
  clearTimer()
  showToast('已暂停，休息一下再继续')
}

function resetTimer() {
  clearTimer()
  running.value = false
  reviewOpen.value = false
  reflection.value = ''
  remaining.value = totalSeconds.value
}

function onDurationChange() {
  if (!store.profile) return
  store.profile.focusMinutes = focusMinutes.value
  saveProfile(false)
  resetTimer()
}

function tick() {
  const left = Math.ceil((endsAt - Date.now()) / 1000)
  remaining.value = Math.max(0, left)
  if (left <= 0) {
    clearTimer()
    running.value = false
    reviewOpen.value = true
    playCelebrateSound()
    showToast('🎉 专注完成！说说学会了什么吧')
  }
}

function persistSession() {
  const p = store.profile
  if (!p) return
  if (!p.focusSessions || typeof p.focusSessions !== 'object') p.focusSessions = {}
  // 跨零点时归属到「开始专注」那天，避免 23:50 开始的 15 分钟记到第二天
  const start = startedAt ? new Date(startedAt) : new Date()
  const dateKey = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`
  p.focusSessions[dateKey] = {
    minutes: focusMinutes.value,
    reflection: String(reflection.value || '').trim(),
    finishedAt: new Date().toISOString(),
  }
  const dates = Object.keys(p.focusSessions).sort()
  while (dates.length > FOCUS_SESSION_LIMIT) delete p.focusSessions[dates.shift()]
  saveProfile(false)
}

function finishReview() {
  persistSession()
  if (!rewardedForSession) {
    rewardStars(5)
    rewardedForSession = true
  }
  reviewOpen.value = false
  reflection.value = ''
  remaining.value = totalSeconds.value
  playCelebrateSound()
}

function skipReview() {
  persistSession()
  if (!rewardedForSession) {
    rewardStars(3)
    rewardedForSession = true
  }
  reviewOpen.value = false
  reflection.value = ''
  remaining.value = totalSeconds.value
  showToast('已记录本次专注，+3⭐')
}

watch(
  () => [store.profile?.childId, store.profile?.gradeTerm],
  () => resetTimer(),
)

onBeforeUnmount(() => {
  clearTimer()
})
</script>
```

## File: components/GrowthCenter.vue
```vue
<template>
  <section class="space-y-4">
    <!-- 角色等级与经验总览 -->
    <div class="bg-white border-4 border-emerald-200 rounded-3xl p-5 shadow-sm">
      <div class="flex items-center gap-4">
        <div class="w-16 h-16 rounded-2xl bg-gradient-to-b from-amber-50 to-emerald-50 border-2 border-emerald-200 flex items-center justify-center p-1 shrink-0">
          <img :src="pet.assetUrl" :alt="pet.title" class="w-full h-full object-contain pet-idle-float" draggable="false" />
        </div>
        <div class="flex-1 min-w-0">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-lg font-extrabold text-emerald-900 truncate">{{ store.profile?.pet?.name || '小步龙' }} · {{ pet.title }}</h3>
            <div class="flex items-center gap-1.5 shrink-0">
              <span class="bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-extrabold px-2.5 py-0.5 rounded-full">
                Lv.{{ pet.level }}
              </span>
              <button
                type="button"
                class="btn-bounce bg-amber-100 text-amber-800 border border-amber-300 text-xs font-extrabold px-2.5 py-0.5 rounded-full"
                @click="showPetGallery = true"
              >
                进化图鉴
              </button>
            </div>
          </div>
          <div class="h-3 bg-emerald-100 rounded-full overflow-hidden mt-2">
            <div class="h-full bg-emerald-500 rounded-full transition-all" :style="{ width: pet.progress + '%' }"></div>
          </div>
          <div class="flex items-center justify-between text-[11px] font-bold text-stone-500 mt-1.5">
            <span>累计经验 {{ pet.exp }} EXP</span>
            <span>{{ pet.isMax ? '已达最高阶段' : `距离下一级还差 ${pet.nextExp} EXP` }}</span>
          </div>
        </div>
      </div>
      <p class="text-[11px] text-stone-400 mt-3">
        经验只记录你的参与和探索过程，不会因为休息或没打卡而减少。
      </p>
      <div class="grid grid-cols-3 gap-2 mt-3">
        <div class="bg-amber-50 border border-amber-100 rounded-2xl p-2.5 text-center">
          <div class="text-lg font-extrabold text-amber-700">⭐ {{ store.profile?.stars ?? 0 }}</div>
          <div class="text-[10px] font-bold text-stone-400">当前星星</div>
        </div>
        <div class="bg-teal-50 border border-teal-100 rounded-2xl p-2.5 text-center">
          <div class="text-lg font-extrabold text-teal-700">🧭 {{ (store.profile?.exploreDone || []).length }}</div>
          <div class="text-[10px] font-bold text-stone-400">已探索主题</div>
        </div>
        <div class="bg-violet-50 border border-violet-100 rounded-2xl p-2.5 text-center">
          <div class="text-lg font-extrabold text-violet-700">🏅 {{ earnedCount }}</div>
          <div class="text-[10px] font-bold text-stone-400">已获勋章</div>
        </div>
      </div>
    </div>

    <!-- 五条成长路线（技能树轨迹） -->
    <div class="bg-white border-2 border-sky-200 rounded-3xl p-4 sm:p-5 space-y-3">
      <div class="flex items-center justify-between">
        <h4 class="font-extrabold text-sky-900">🌳 成长路线（技能树）</h4>
        <span class="text-[11px] font-bold text-stone-400">仅作学习轨迹记录</span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div
          v-for="t in skillTracks"
          :key="t.key"
          class="rounded-2xl border-2 p-3 flex items-center gap-3"
          :class="t.cardCls"
        >
          <span class="w-11 h-11 rounded-2xl bg-white border flex items-center justify-center text-2xl shrink-0" :class="t.iconBorder">
            {{ t.icon }}
          </span>
          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between text-xs font-extrabold">
              <span :class="t.textCls">{{ t.name }}</span>
              <span class="text-stone-500">{{ t.points }} 点 · Lv.{{ t.nodeLv }}</span>
            </div>
            <div class="h-2 bg-white/80 rounded-full overflow-hidden mt-1.5">
              <div class="h-full rounded-full transition-all" :class="t.barCls" :style="{ width: t.pct + '%' }"></div>
            </div>
            <div class="text-[10px] font-bold text-stone-400 mt-1 truncate">{{ t.desc }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- 成就勋章 -->
    <div class="bg-white border-2 border-amber-200 rounded-3xl p-4 sm:p-5 space-y-3">
      <div class="flex items-center justify-between">
        <h4 class="font-extrabold text-amber-900">🏅 成就勋章</h4>
        <span class="text-[11px] font-bold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
          已解锁 {{ earnedCount }} / {{ BADGES.length }}
        </span>
      </div>
      <div class="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
        <div
          v-for="b in badgeList"
          :key="b.id"
          class="rounded-2xl border-2 p-2.5 text-center"
          :class="b.earned ? 'bg-amber-50 border-amber-200' : 'bg-stone-50 border-stone-100 opacity-50'"
          :title="b.desc"
        >
          <div class="text-2xl">{{ b.icon }}</div>
          <div class="text-[11px] font-extrabold mt-1 leading-tight" :class="b.earned ? 'text-amber-800' : 'text-stone-400'">
            {{ b.name }}
          </div>
          <div class="text-[9px] text-stone-400 mt-0.5 leading-tight">{{ b.desc }}</div>
        </div>
      </div>
    </div>

    <!-- 成长纪念册（最近事件时间线，仅本家庭可见） -->
    <div class="bg-white border-2 border-violet-200 rounded-3xl p-4 sm:p-5 space-y-3">
      <div class="flex items-center justify-between">
        <h4 class="font-extrabold text-violet-900">📖 成长纪念册</h4>
        <span class="text-[11px] font-bold text-stone-400">仅本人与家长可见</span>
      </div>
      <div v-if="memories.length" class="space-y-2">
        <div
          v-for="m in memories"
          :key="m.id"
          class="flex items-center gap-3 bg-violet-50/60 border border-violet-100 rounded-2xl px-3 py-2.5"
        >
          <span class="text-xl shrink-0">{{ m.icon }}</span>
          <div class="flex-1 min-w-0">
            <div class="text-xs sm:text-sm font-extrabold text-stone-800 truncate">{{ m.title }}</div>
            <div class="text-[10px] font-bold text-stone-400">{{ m.time }}</div>
          </div>
          <span v-if="m.tag" class="text-[11px] font-extrabold px-2 py-0.5 rounded-full shrink-0" :class="m.tagCls">
            {{ m.tag }}
          </span>
        </div>
      </div>
      <div v-else class="text-center text-xs font-bold text-stone-400 py-6">
        还没有成长记录，去课程冒险或知识探索完成第一个任务吧！
      </div>
    </div>

    <EvolutionGalleryModal :visible="showPetGallery" :pet="pet" @close="showPetGallery = false" />
  </section>
</template>

<script setup>
import { ref, computed } from 'vue'
import './pet/petAnimations.css'
import EvolutionGalleryModal from './pet/EvolutionGalleryModal.vue'
import { store, petState } from '../store/app.js'
import { BADGES, hasBadge } from '../utils/game.js'

const pet = petState
const showPetGallery = ref(false)

const TRACK_DEFS = [
  { key: 'math', name: '数学探索', icon: '🧮', desc: '口算、算理、小店与逻辑', cardCls: 'bg-sky-50/70 border-sky-200', iconBorder: 'border-sky-200', textCls: 'text-sky-900', barCls: 'bg-sky-500' },
  { key: 'language', name: '语言表达', icon: '📖', desc: '识字、拼音、古诗与故事', cardCls: 'bg-rose-50/70 border-rose-200', iconBorder: 'border-rose-200', textCls: 'text-rose-900', barCls: 'bg-rose-500' },
  { key: 'english', name: '英语探索', icon: '🔤', desc: '词汇、听力与拼读', cardCls: 'bg-indigo-50/70 border-indigo-200', iconBorder: 'border-indigo-200', textCls: 'text-indigo-900', barCls: 'bg-indigo-500' },
  { key: 'science', name: '科学探索', icon: '🔬', desc: '自然、天文、地理与生活', cardCls: 'bg-teal-50/70 border-teal-200', iconBorder: 'border-teal-200', textCls: 'text-teal-900', barCls: 'bg-teal-500' },
  { key: 'creative', name: '创意实践', icon: '🎨', desc: '编程、艺术与动手实践', cardCls: 'bg-amber-50/70 border-amber-200', iconBorder: 'border-amber-200', textCls: 'text-amber-900', barCls: 'bg-amber-500' },
]

const skillTracks = computed(() => {
  const sp = store.profile?.skillPoints || {}
  return TRACK_DEFS.map((d) => {
    const points = Math.max(0, Number(sp[d.key]) || 0)
    const nodeLv = Math.floor(points / 10) + 1
    const pct = Math.min(100, Math.round(((points % 10) / 10) * 100))
    return { ...d, points, nodeLv, pct }
  })
})

const badgeList = computed(() =>
  BADGES.map((b) => ({
    ...b,
    earned: hasBadge(store.profile, b.id),
  })),
)
const earnedCount = computed(() => badgeList.value.filter((b) => b.earned).length)

function memoryIcon(reason = '') {
  if (reason.includes('探索')) return '🧭'
  if (reason.includes('思维')) return '🧠'
  if (reason.includes('趣味')) return '🎯'
  if (reason.includes('句型') || reason.includes('英语')) return '💬'
  if (reason.includes('古诗')) return '🏮'
  if (reason.includes('数学')) return '🧮'
  if (reason.includes('语文')) return '📖'
  if (reason.includes('任务')) return '📋'
  if (reason.includes('家长')) return '👨‍👩‍👧'
  return '⭐'
}

const memories = computed(() => {
  const out = []
  for (const l of (store.profile?.starLedger || []).slice(0, 15)) {
    if (l.delta > 0) {
      out.push({
        id: l.id,
        icon: memoryIcon(l.reason),
        title: l.reason,
        time: String(l.time || '').slice(0, 16).replace('T', ' '),
        tag: `+${l.delta}⭐`,
        tagCls: 'bg-amber-100 text-amber-800',
      })
    }
  }
  return out
})
</script>
```

## File: components/MathBrainModule.vue
```vue
<template>
  <section class="space-y-4">
    <!-- 顶部说明 + 难度 & 题型筛选 -->
    <div class="bg-white border-4 border-purple-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-3">
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 class="text-lg sm:text-xl font-extrabold text-purple-900">🧠 课外思维拓展</h3>
          <p class="text-xs text-stone-500 mt-1">课本之外的趣味逻辑题 · 算法无限出题，每题都有解题思路</p>
        </div>
        <div class="flex bg-purple-50 p-1 rounded-2xl border border-purple-100 gap-1">
          <button
            type="button"
            class="px-3 py-1 rounded-xl text-xs font-extrabold transition"
            :class="level === 'easy' ? 'bg-purple-500 text-white shadow-2xs' : 'text-purple-700'"
            @click="setLevel('easy')"
          >
            轻松 1-2年级
          </button>
          <button
            type="button"
            class="px-3 py-1 rounded-xl text-xs font-extrabold transition"
            :class="level === 'hard' ? 'bg-purple-500 text-white shadow-2xs' : 'text-purple-700'"
            @click="setLevel('hard')"
          >
            进阶 3-6年级
          </button>
        </div>
      </div>

      <div class="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <button
          v-for="cat in CATEGORIES"
          :key="cat.id"
          type="button"
          class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2"
          :class="
            category === cat.id
              ? 'bg-purple-500 border-purple-500 text-white shadow-2xs'
              : 'bg-white border-purple-100 text-purple-800 hover:bg-purple-50'
          "
          @click="setCategory(cat.id)"
        >
          {{ cat.icon }} {{ cat.label }}
        </button>
      </div>
    </div>

    <!-- 主答题区 -->
    <div v-if="q" class="bg-white border-4 border-purple-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
      <div class="flex items-center justify-between text-xs font-extrabold">
        <span class="bg-purple-50 text-purple-700 border border-purple-200 px-3 py-1 rounded-full">
          {{ q.tag }}
        </span>
        <span class="text-amber-600">已解对 {{ solved }} 题 · 答对 +3⭐</span>
      </div>

      <div class="bg-purple-50/60 border-2 border-purple-100 rounded-2xl p-5 text-center space-y-2">
        <div class="text-lg sm:text-2xl font-extrabold text-stone-800 leading-relaxed whitespace-pre-line">
          {{ q.prompt }}
        </div>
        <button
          type="button"
          class="text-xs font-bold text-purple-600 hover:underline"
          @click="speakPrompt"
        >
          🔊 读一读题目
        </button>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <button
          v-for="opt in q.options"
          :key="String(opt)"
          type="button"
          class="btn-bounce py-4 rounded-2xl border-2 text-2xl font-extrabold transition"
          :class="optionClass(opt)"
          :disabled="answered && isRight"
          @click="pickOption(opt)"
        >
          {{ opt }}
        </button>
      </div>

      <!-- 反馈与大白话解题思路 -->
      <div
        v-if="answered"
        class="rounded-2xl border-2 p-4 space-y-1.5"
        :class="isRight ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'"
      >
        <div class="text-sm font-extrabold">
          {{ isRight ? '🎉 思路太棒了！答对啦 (+3⭐)' : '💡 再想一想，给你一个小提示：' }}
        </div>
        <div class="text-xs sm:text-sm font-bold leading-relaxed">{{ q.explain }}</div>
      </div>

      <div class="flex justify-center gap-3 pt-1">
        <button
          type="button"
          class="btn-bounce bg-purple-500 text-white font-extrabold px-6 py-3 rounded-2xl text-sm shadow-sm"
          @click="nextQuestion"
        >
          {{ isRight ? '🚀 挑战下一题' : '🎲 换一道新题' }}
        </button>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { recordStat, rewardStars, addWrongQuestion } from '../store/app.js'
import { speak, playMagicMergeSound, playWrongSound } from '../utils/audio.js'

const CATEGORIES = [
  { id: 'all', icon: '🎲', label: '综合随机' },
  { id: 'pattern', icon: '🔢', label: '找规律' },
  { id: 'symbol', icon: '🍎', label: '图形代换' },
  { id: 'queue', icon: '🧍', label: '排队问题' },
  { id: 'cut', icon: '🪵', label: '间隔锯木' },
  { id: 'reverse', icon: '🔄', label: '逆向猜数' },
]

const level = ref('easy') // easy | hard
const category = ref('all')
const q = ref(null)
const answered = ref(false)
const picked = ref(null)
const isRight = ref(false)
const solved = ref(0)

const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5)

function makeNumOptions(ans, spread = 4) {
  const set = new Set([ans])
  let guard = 0
  while (set.size < 4 && guard++ < 40) {
    const d = randInt(-spread, spread)
    const cand = ans + d
    if (d !== 0 && cand >= 0) set.add(cand)
  }
  return shuffle([...set])
}

// ---------------- 5 大课外算法出题器 ----------------
function genPattern(hard) {
  if (!hard || Math.random() < 0.5) {
    const start = randInt(1, hard ? 15 : 6)
    const step = randInt(2, hard ? 8 : 4)
    const seq = [start, start + step, start + step * 2, start + step * 3]
    const ans = start + step * 4
    return {
      tag: '🔢 找规律填数',
      prompt: `${seq.join(' , ')} , ( ? )`,
      answer: ans,
      options: makeNumOptions(ans, step + 2),
      explain: `观察相邻两个数，每次都加 ${step}！所以 ${seq[3]} + ${step} = ${ans}。`,
    }
  }
  // 进阶：步长每次多 1（+1, +2, +3, +4）
  const start = randInt(1, 5)
  const seq = [start, start + 1, start + 3, start + 6]
  const ans = start + 10
  return {
    tag: '🔢 找规律填数',
    prompt: `${seq.join(' , ')} , ( ? )`,
    answer: ans,
    options: makeNumOptions(ans, 5),
    explain: `步长在慢慢变大：依次 +1、+2、+3，下一步要 +4，所以 ${seq[3]} + 4 = ${ans}！`,
  }
}

function genSymbol(hard) {
  const pairs = [
    ['🍎', '🍌'],
    ['⭐', '🌙'],
    ['🐱', '🐶'],
    ['🍓', '🍊'],
  ]
  const [aIcon, bIcon] = pick(pairs)
  const aVal = randInt(2, hard ? 9 : 6)
  const bVal = randInt(1, hard ? 9 : 5)
  const sum1 = aVal * 2
  const sum2 = aVal + bVal
  return {
    tag: '🍎 图形代换',
    prompt: `${aIcon} + ${aIcon} = ${sum1}\n${aIcon} + ${bIcon} = ${sum2}\n请问 ${bIcon} = ( ? )`,
    answer: bVal,
    options: makeNumOptions(bVal, 4),
    explain: `两个 ${aIcon} 加起来是 ${sum1}，所以一个 ${aIcon} = ${aVal}；再用 ${sum2} - ${aVal} = ${bVal}，得到 ${bIcon} = ${bVal}！`,
  }
}

function genQueue(hard) {
  if (!hard || Math.random() < 0.6) {
    const front = randInt(2, hard ? 12 : 6)
    const back = randInt(2, hard ? 12 : 6)
    const ans = front + back + 1
    return {
      tag: '🧍 排队问题',
      prompt: `小朋友排成一排做操。\n小明前面有 ${front} 人，后面有 ${back} 人。\n这一排一共有多少人？`,
      answer: ans,
      options: makeNumOptions(ans, 4),
      explain: `前面的 ${front} 人 + 后面的 ${back} 人 + 小明自己 1 人 = ${ans} 人！（别忘了加上小明自己哦）`,
    }
  }
  const fromFront = randInt(3, 12)
  const fromBack = randInt(3, 12)
  const ans = fromFront + fromBack - 1
  return {
    tag: '🧍 排队问题',
    prompt: `小朋友排成一队买票。\n从前往后数小红排第 ${fromFront} 个，\n从后往前数她排第 ${fromBack} 个。\n这一队共有多少人？`,
    answer: ans,
    options: makeNumOptions(ans, 4),
    explain: `小红被数了两次，要减掉重复的 1 次：${fromFront} + ${fromBack} - 1 = ${ans} 人！`,
  }
}

function genCut(hard) {
  if (Math.random() < 0.55) {
    const parts = randInt(3, hard ? 10 : 6)
    const ans = parts - 1
    return {
      tag: '🪵 间隔锯木',
      prompt: `把一根木头锯成 ${parts} 段，\n一共需要锯几次？`,
      answer: ans,
      options: makeNumOptions(ans, 3),
      explain: `锯 1 次分成 2 段，所以“锯的次数 = 段数 - 1”：${parts} - 1 = ${ans} 次！`,
    }
  }
  const trees = randInt(3, hard ? 10 : 6)
  const gap = hard ? randInt(2, 5) : 2
  const ans = (trees - 1) * gap
  return {
    tag: '🪵 植树间隔',
    prompt: `路边种了 ${trees} 棵树，\n每相邻两棵树之间隔 ${gap} 米。\n从第 1 棵到最后一棵有多远？`,
    answer: ans,
    options: makeNumOptions(ans, gap + 2),
    explain: `${trees} 棵树之间有 ${trees - 1} 个间隔，每个间隔 ${gap} 米，所以 (${trees} - 1) × ${gap} = ${ans} 米！`,
  }
}

function genReverse(hard) {
  if (!hard) {
    const x = randInt(2, 10)
    const add = randInt(2, 8)
    const res = x + add
    return {
      tag: '🔄 逆向猜数',
      prompt: `我心里想了一个数，\n把它加上 ${add} 等于 ${res}。\n我想的数是几？`,
      answer: x,
      options: makeNumOptions(x, 4),
      explain: `倒过来算就行！原来加上 ${add} 得到 ${res}，就用 ${res} - ${add} = ${x}。`,
    }
  }
  const x = randInt(3, 12)
  const add = randInt(2, 8)
  const sub = randInt(1, 5)
  const res = x + add - sub
  return {
    tag: '🔄 逆向猜数',
    prompt: `我心里想了一个数，\n先加 ${add}，再减 ${sub}，最后等于 ${res}。\n我想的数是几？`,
    answer: x,
    options: makeNumOptions(x, 4),
    explain: `从后往前倒推：${res} + ${sub} = ${res + sub}，再 ${res + sub} - ${add} = ${x}！`,
  }
}

function buildQuestion() {
  const hard = level.value === 'hard'
  const pickCat =
    category.value === 'all'
      ? pick(['pattern', 'symbol', 'queue', 'cut', 'reverse'])
      : category.value
  if (pickCat === 'pattern') return genPattern(hard)
  if (pickCat === 'symbol') return genSymbol(hard)
  if (pickCat === 'queue') return genQueue(hard)
  if (pickCat === 'cut') return genCut(hard)
  return genReverse(hard)
}

function nextQuestion() {
  q.value = buildQuestion()
  answered.value = false
  picked.value = null
  isRight.value = false
}

function setLevel(next) {
  level.value = next
  nextQuestion()
}

function setCategory(next) {
  category.value = next
  nextQuestion()
}

function speakPrompt() {
  if (!q.value) return
  speak(q.value.prompt.replace(/\n/g, '，'), 'zh-CN', 0.9)
}

function optionClass(opt) {
  if (!answered.value) return 'bg-purple-50 hover:bg-purple-100 border-purple-200 text-purple-900'
  if (opt === q.value.answer && isRight.value) return 'bg-emerald-100 border-emerald-400 text-emerald-800'
  if (opt === picked.value && !isRight.value) return 'bg-rose-100 border-rose-400 text-rose-700 animate-shake'
  return 'bg-stone-50 border-stone-200 text-stone-400'
}

function pickOption(opt) {
  if (!q.value || (answered.value && isRight.value)) return
  picked.value = opt
  answered.value = true
  if (opt === q.value.answer) {
    isRight.value = true
    solved.value += 1
    playMagicMergeSound()
    recordStat('math', true)
    rewardStars(3, 'math', { reason: `思维拓展：${q.value.tag}`, skillTrack: 'math' })
  } else {
    isRight.value = false
    playWrongSound()
    recordStat('math', false)
    addWrongQuestion({
      type: '数学思维',
      subject: 'math',
      prompt: q.value.prompt.replace(/\n/g, ' '),
      answer: String(q.value.answer),
      options: q.value.options.map(String),
    })
  }
}

onMounted(() => {
  nextQuestion()
})
</script>
```

## File: components/MathInteractive.vue
```vue
<template>
  <div class="space-y-4">
    <!-- 顶部课程选择器 + 语音开关 -->
    <div class="flex flex-wrap items-center justify-between gap-2 bg-white border-2 border-indigo-200 rounded-2xl p-3 shadow-xs">
      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="t in TOPICS"
          :key="t.id"
          class="btn-bounce px-3 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold border-2 transition"
          :class="topic === t.id ? 'bg-indigo-500 text-white border-indigo-500 shadow-xs' : 'bg-indigo-50/60 text-indigo-700 border-indigo-100'"
          @click="selectTopic(t.id)"
        >
          {{ t.icon }} {{ t.label }}
        </button>
      </div>
      <div class="flex items-center gap-2">
        <button
          class="btn-bounce px-3 py-1.5 rounded-xl text-xs font-bold border-2"
          :class="autoVoice ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-stone-100 text-stone-500 border-stone-200'"
          @click="toggleAutoVoice"
        >
          {{ autoVoice ? '🔊 语音讲解开' : '🔇 语音讲解关' }}
        </button>
        <button
          class="btn-bounce px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-50 text-amber-700 border-2 border-amber-200"
          @click="replayScene"
        >
          🔄 换一题 / 重播
        </button>
      </div>
    </div>

    <!-- 主舞台：左动画演示区 / 右互动问答区（平板横屏双栏） -->
    <div class="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
      <!-- 动画演示舞台 (7 cols) -->
      <div class="md:col-span-7 bg-gradient-to-b from-sky-50 via-white to-amber-50/40 border-4 border-indigo-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
        <!-- 小步龙老师对话气泡 -->
        <div class="flex items-start gap-3 bg-white border-2 border-indigo-100 rounded-2xl p-3 shadow-2xs">
          <button
            class="btn-bounce w-12 h-12 rounded-2xl bg-gradient-to-b from-amber-50 to-emerald-50 border border-emerald-200 flex items-center justify-center p-1 shrink-0"
            :class="{ 'animate-bounce': speakingNow }"
            title="点击重听语音"
            @click="speakCurrentPrompt"
          >
            <img :src="petAssetUrl" alt="小步龙" class="w-full h-full object-contain pointer-events-none" draggable="false" />
          </button>
          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between gap-2">
              <span class="text-[11px] font-extrabold text-indigo-500">小步龙老师 · 我问你答</span>
              <button class="text-[11px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full" @click="speakCurrentPrompt">
                🔊 再听一遍
              </button>
            </div>
            <p class="text-sm sm:text-base font-extrabold text-stone-800 mt-1 leading-snug">
              {{ teacherLine }}
            </p>
          </div>
        </div>

        <!-- ========== 场景 1：凑十法亲手操作台（DragonBox 思路：不凑满 10 无法推进） ========== -->
        <div v-if="topic === 'make10'" class="space-y-4">
          <div class="text-center flex items-center justify-center gap-3 flex-wrap">
            <span class="inline-block bg-white border-2 border-sky-200 rounded-2xl px-5 py-2 text-2xl sm:text-3xl font-extrabold text-stone-800 shadow-2xs">
              {{ make10.a }} + {{ make10.b }} = <span class="text-indigo-600">{{ stage === 'done' ? make10.sum : '?' }}</span>
            </span>
            <span
              v-if="stage === 'step1'"
              class="inline-flex items-center gap-1 bg-amber-100 text-amber-800 border border-amber-300 rounded-full px-3 py-1 text-xs font-extrabold"
            >
              👆 还差 {{ make10Remaining }} 个满 10
            </span>
            <span
              v-else
              class="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-full px-3 py-1 text-xs font-extrabold animate-pop"
            >
              ✨ 已合成 1 根十棒！
            </span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-stretch">
            <!-- 左边：10格魔法框（凑满 10 自动发光变身十棒） -->
            <div
              class="rounded-2xl border-3 p-3 transition-all duration-500 flex flex-col justify-between"
              :class="stage === 'step1' ? 'border-sky-300 bg-sky-50/70' : 'border-amber-400 bg-gradient-to-br from-amber-50 to-yellow-100 shadow-md'"
            >
              <div class="flex items-center justify-between text-xs font-extrabold mb-2">
                <span :class="stage === 'step1' ? 'text-sky-700' : 'text-amber-800'">
                  {{ stage === 'step1' ? '10 格魔法框' : '✨ 满 10 变身「十棒」' }}
                </span>
                <span class="px-2 py-0.5 rounded-full tabular-nums" :class="stage === 'step1' ? 'bg-sky-100 text-sky-700' : 'bg-amber-300 text-amber-900'">
                  {{ make10.a + make10Added }} / 10
                </span>
              </div>

              <!-- 凑满 10 前：10 个真实槽位 -->
              <div v-if="stage === 'step1'" class="grid grid-cols-5 gap-1.5">
                <button
                  v-for="idx in 10"
                  :key="'slot-' + idx"
                  type="button"
                  class="h-11 rounded-xl border-2 flex items-center justify-center transition-all duration-300"
                  :class="
                    idx <= make10.a
                      ? 'bg-sky-100 border-sky-300 cursor-default'
                      : idx <= make10.a + make10Added
                        ? 'bg-rose-100 border-rose-400 scale-105 animate-pop cursor-pointer'
                        : 'bg-white/90 border-dashed border-sky-300 hover:bg-sky-50 cursor-pointer'
                  "
                  :title="idx > make10.a + make10Added ? '点苹果或点空格凑满 10' : idx > make10.a ? '点一下放回' : '原有积木'"
                  @click="onSlotClick(idx)"
                >
                  <svg v-if="idx <= make10.a" viewBox="0 0 28 28" class="w-7 h-7">
                    <circle cx="14" cy="14" r="11" fill="#38BDF8" stroke="#0284C7" stroke-width="2" />
                    <circle cx="10.5" cy="10.5" r="3" fill="#E0F2FE" />
                  </svg>
                  <svg v-else-if="idx <= make10.a + make10Added" viewBox="0 0 28 28" class="w-7 h-7">
                    <circle cx="14" cy="15" r="10" fill="#FB7185" stroke="#E11D48" stroke-width="2" />
                    <path d="M14 5 C16 2, 20 3, 19 6 C17 7, 15 6, 14 5Z" fill="#22C55E" />
                    <circle cx="10.5" cy="12" r="2.5" fill="#FFE4E6" />
                  </svg>
                  <span v-else class="w-2.5 h-2.5 rounded-full bg-sky-200"></span>
                </button>
              </div>

              <!-- 凑满 10 后：合体为高亮十棒 -->
              <div v-else class="flex flex-col items-center justify-center py-4 gap-2 animate-pop">
                <div class="w-full h-12 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 border-2 border-amber-500 shadow-inner flex items-center justify-center gap-1 px-2">
                  <span
                    v-for="n in 10"
                    :key="'rod-' + n"
                    class="flex-1 h-7 rounded-lg"
                    :class="n <= make10.a ? 'bg-sky-500/90' : 'bg-rose-500/90'"
                  ></span>
                </div>
                <div class="text-xs font-extrabold text-amber-800">
                  {{ make10.a }} + {{ make10.need }} = 10（已合成 1 个十）
                </div>
              </div>
            </div>

            <!-- 右边：可亲手点击飞入框里的糖豆/苹果 -->
            <div class="rounded-2xl border-2 border-rose-200 bg-rose-50/60 p-3 flex flex-col justify-between">
              <div class="flex items-center justify-between text-xs font-extrabold mb-2">
                <span class="text-rose-700">{{ stage === 'step1' ? `点苹果放进框里（${make10.b} 个）` : `剩下的 ${make10.rem} 个` }}</span>
                <span v-if="make10Added > 0 && stage === 'step1'" class="text-rose-600 bg-white px-2 py-0.5 rounded-full border border-rose-200">
                  已放 {{ make10Added }}
                </span>
              </div>
              <div class="flex flex-wrap gap-2 min-h-[92px] items-center justify-center bg-white/90 rounded-xl p-2.5 border border-rose-100">
                <button
                  v-for="i in make10.b"
                  :key="'apple-' + i"
                  type="button"
                  class="btn-bounce w-11 h-11 rounded-2xl flex items-center justify-center transition-all duration-300 border-2"
                  :class="
                    i <= make10Added
                      ? 'bg-stone-50 border-dashed border-stone-200 opacity-30 scale-90'
                      : 'bg-rose-50 border-rose-300 hover:bg-rose-100 shadow-2xs scale-100'
                  "
                  :disabled="stage !== 'step1' || i <= make10Added"
                  @click="addOneToTenFrame"
                >
                  <svg viewBox="0 0 28 28" class="w-7 h-7">
                    <circle cx="14" cy="15" r="10" fill="#FB7185" stroke="#E11D48" stroke-width="2" />
                    <path d="M14 5 C16 2, 20 3, 19 6 C17 7, 15 6, 14 5Z" fill="#22C55E" />
                    <circle cx="10.5" cy="12" r="2.5" fill="#FFE4E6" />
                  </svg>
                </button>
              </div>
              <div v-if="stage === 'step1'" class="mt-2 flex items-center justify-center gap-2">
                <button
                  type="button"
                  class="btn-bounce bg-rose-500 text-white text-xs font-extrabold px-4 py-1.5 rounded-xl shadow-2xs"
                  @click="addOneToTenFrame"
                >
                  放 1 个进去 ⬅
                </button>
                <button
                  v-if="make10Added > 0"
                  type="button"
                  class="btn-bounce bg-white text-stone-600 border border-stone-200 text-xs font-bold px-3 py-1.5 rounded-xl"
                  @click="removeOneFromTenFrame"
                >
                  退回 1 个
                </button>
              </div>
            </div>
          </div>

          <!-- 算理步骤条 -->
          <div class="bg-white/90 border border-indigo-100 rounded-2xl px-4 py-2 text-xs sm:text-sm font-bold text-stone-600 flex flex-wrap items-center justify-center gap-2">
            <span :class="stage !== 'step1' ? 'text-indigo-600 font-extrabold' : 'text-stone-400'">
              ① {{ make10.b }} → {{ stage === 'step1' ? make10Added || '?' : make10.need }} + {{ stage === 'step1' ? make10.b - make10Added : make10.rem }}
            </span>
            <span>➔</span>
            <span :class="stage !== 'step1' ? 'text-amber-600 font-extrabold' : 'text-stone-400'">
              ② {{ make10.a }} + {{ stage === 'step1' ? '?' : make10.need }} = 10
            </span>
            <span>➔</span>
            <span :class="stage === 'done' ? 'text-emerald-600 font-extrabold' : 'text-stone-400'">
              ③ 10 + {{ stage === 'done' ? make10.rem : '?' }} = {{ stage === 'done' ? make10.sum : '?' }}
            </span>
          </div>
        </div>

        <!-- ========== 场景 2：破十法亲手拿走气球（不拿走够 b 个无法推进） ========== -->
        <div v-else-if="topic === 'break10'" class="space-y-4">
          <div class="text-center flex items-center justify-center gap-3 flex-wrap">
            <span class="inline-block bg-white border-2 border-rose-200 rounded-2xl px-5 py-2 text-2xl sm:text-3xl font-extrabold text-stone-800 shadow-2xs">
              {{ break10.a }} - {{ break10.b }} = <span class="text-rose-600">{{ stage === 'done' ? break10.ans : '?' }}</span>
            </span>
            <span
              v-if="stage === 'step1'"
              class="inline-flex items-center gap-1 bg-rose-100 text-rose-800 border border-rose-300 rounded-full px-3 py-1 text-xs font-extrabold"
            >
              👆 还需拿走 {{ break10NeedMore }} 个气球
            </span>
            <span
              v-else
              class="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-full px-3 py-1 text-xs font-extrabold animate-pop"
            >
              ✨ 10 - {{ break10.b }} = {{ break10.left }}
            </span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-stretch">
            <!-- 整十气球束（可点击拿走） -->
            <div class="rounded-2xl border-3 border-sky-300 bg-sky-50/70 p-3 flex flex-col justify-between">
              <div class="flex items-center justify-between text-xs font-extrabold mb-2">
                <span class="text-sky-700">{{ stage === 'step1' ? `点气球拿走 ${break10.b} 个` : '整十气球束' }}</span>
                <span class="px-2 py-0.5 rounded-full bg-white text-sky-700 border border-sky-200 tabular-nums">
                  已拿 {{ break10Removed }} / {{ break10.b }}
                </span>
              </div>
              <div class="grid grid-cols-5 gap-1.5 bg-white/90 rounded-xl p-2 border border-sky-100">
                <button
                  v-for="i in 10"
                  :key="'b10-' + i"
                  type="button"
                  class="btn-bounce h-11 rounded-xl border-2 flex items-center justify-center transition-all duration-300"
                  :class="
                    i <= break10Removed
                      ? 'bg-stone-50 border-dashed border-stone-200 opacity-35 scale-90'
                      : 'bg-sky-50 border-sky-300 hover:bg-sky-100 cursor-pointer'
                  "
                  :disabled="stage !== 'step1'"
                  @click="onBalloonClick(i)"
                >
                  <svg v-if="i > break10Removed" viewBox="0 0 28 32" class="w-7 h-8">
                    <ellipse cx="14" cy="12" rx="9" ry="10.5" fill="#38BDF8" stroke="#0284C7" stroke-width="2" />
                    <path d="M11 8 C11 6, 13 5, 14 5" stroke="#E0F2FE" stroke-width="2" stroke-linecap="round" fill="none" />
                    <path d="M14 22.5 L12 25 L16 25 Z" fill="#0284C7" />
                    <path d="M14 25 C12 28, 16 29, 14 31" stroke="#64748B" stroke-width="1.5" fill="none" />
                  </svg>
                  <span v-else class="w-2.5 h-2.5 rounded-full bg-stone-200"></span>
                </button>
              </div>
              <div v-if="stage === 'step1'" class="mt-2 flex items-center justify-center gap-2">
                <button
                  type="button"
                  class="btn-bounce bg-sky-500 text-white text-xs font-extrabold px-4 py-1.5 rounded-xl shadow-2xs"
                  @click="removeOneBalloon"
                >
                  拿走 1 个 💨
                </button>
                <button
                  v-if="break10Removed > 0"
                  type="button"
                  class="btn-bounce bg-white text-stone-600 border border-stone-200 text-xs font-bold px-3 py-1.5 rounded-xl"
                  @click="restoreOneBalloon"
                >
                  放回 1 个
                </button>
              </div>
            </div>

            <!-- 散落个位气球 -->
            <div class="rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 p-3 flex flex-col justify-between">
              <div class="flex items-center justify-between text-xs font-extrabold mb-2">
                <span class="text-emerald-700">散落的 {{ break10.ones }} 个</span>
                <span v-if="stage !== 'step1'" class="text-emerald-800 bg-emerald-200 px-2 py-0.5 rounded-full">
                  合并：{{ break10.left }} + {{ break10.ones }}
                </span>
              </div>
              <div class="flex flex-wrap gap-2 min-h-[96px] items-center justify-center bg-white/90 rounded-xl p-2.5 border border-emerald-100">
                <span
                  v-for="i in break10.ones"
                  :key="'ones-' + i"
                  class="w-10 h-10 rounded-xl bg-emerald-50 border-2 border-emerald-300 flex items-center justify-center"
                  :class="{ 'animate-bounce': stage === 'done' }"
                >
                  <svg viewBox="0 0 28 32" class="w-7 h-8">
                    <ellipse cx="14" cy="12" rx="9" ry="10.5" fill="#34D399" stroke="#059669" stroke-width="2" />
                    <path d="M11 8 C11 6, 13 5, 14 5" stroke="#ECFDF5" stroke-width="2" stroke-linecap="round" fill="none" />
                    <path d="M14 22.5 L12 25 L16 25 Z" fill="#059669" />
                    <path d="M14 25 C12 28, 16 29, 14 31" stroke="#64748B" stroke-width="1.5" fill="none" />
                  </svg>
                </span>
              </div>
            </div>
          </div>

          <div class="bg-white/90 border border-rose-100 rounded-2xl px-4 py-2 text-xs sm:text-sm font-bold text-stone-600 flex flex-wrap items-center justify-center gap-2">
            <span>① 拆成 10 和 {{ break10.ones }}</span>
            <span>➔</span>
            <span :class="stage !== 'step1' ? 'text-sky-600 font-extrabold' : 'text-stone-400'">
              ② 10 - {{ stage === 'step1' ? break10Removed || '?' : break10.b }} = {{ stage === 'step1' ? 10 - break10Removed : break10.left }}
            </span>
            <span>➔</span>
            <span :class="stage === 'done' ? 'text-emerald-600 font-extrabold' : 'text-stone-400'">
              ③ {{ stage === 'step1' ? '?' : break10.left }} + {{ break10.ones }} = {{ stage === 'done' ? break10.ans : '?' }}
            </span>
          </div>
        </div>

        <!-- ========== 场景 4：天平比大小（DragonBox 思路：亲手放积木看天平倾斜/平衡） ========== -->
        <div v-else-if="topic === 'balance'" class="space-y-4">
          <div class="text-center flex items-center justify-center gap-3 flex-wrap">
            <span class="inline-block bg-white border-2 border-emerald-200 rounded-2xl px-5 py-2 text-2xl sm:text-3xl font-extrabold text-stone-800 shadow-2xs tabular-nums">
              {{ balance.left }}
              <span class="mx-2 text-emerald-600">{{ stage === 'done' ? balanceSign : '?' }}</span>
              {{ balance.right }}
            </span>
            <span
              class="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold border"
              :class="
                balance.left === balance.right
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                  : balance.left > balance.right
                    ? 'bg-sky-100 text-sky-800 border-sky-300'
                    : 'bg-rose-100 text-rose-800 border-rose-300'
              "
            >
              {{ balance.left === balance.right ? '平衡一样重' : balance.left > balance.right ? '左边更重' : '右边更重' }}
            </span>
          </div>

          <!-- SVG 动态天平 -->
          <div class="bg-white/90 border-2 border-emerald-100 rounded-2xl p-3">
            <svg viewBox="0 0 320 140" class="w-full h-36 overflow-visible">
              <!-- 底座与立柱 -->
              <rect x="115" y="122" width="90" height="12" rx="6" fill="#D6D3D1" stroke="#78716C" stroke-width="2" />
              <rect x="154" y="42" width="12" height="82" rx="4" fill="#A8A29E" stroke="#57534E" stroke-width="2" />
              <circle cx="160" cy="42" r="9" fill="#F59E0B" stroke="#B45309" stroke-width="2" />

              <!-- 旋转横梁 -->
              <g
                :style="{
                  transform: `rotate(${balanceTilt}deg)`,
                  transformOrigin: '160px 42px',
                  transition: 'transform 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)',
                }"
              >
                <rect x="50" y="37" width="220" height="10" rx="5" fill="#FBBF24" stroke="#B45309" stroke-width="2" />
                <!-- 左托盘 -->
                <line x1="68" y1="47" x2="68" y2="86" stroke="#78716C" stroke-width="2.5" />
                <path d="M 32 86 Q 68 102 104 86 Z" fill="#BAE6FD" stroke="#0284C7" stroke-width="2" />
                <text x="68" y="80" text-anchor="middle" font-size="18" font-weight="800" fill="#0369A1">{{ balance.left }}</text>
                <!-- 右托盘 -->
                <line x1="252" y1="47" x2="252" y2="86" stroke="#78716C" stroke-width="2.5" />
                <path d="M 216 86 Q 252 102 288 86 Z" fill="#FECDD3" stroke="#E11D48" stroke-width="2" />
                <text x="252" y="80" text-anchor="middle" font-size="18" font-weight="800" fill="#BE123C">{{ balance.right }}</text>
              </g>
            </svg>
          </div>

          <!-- 亲手增减积木 -->
          <div class="grid grid-cols-2 gap-3">
            <div class="bg-sky-50 border-2 border-sky-200 rounded-2xl p-2.5 text-center space-y-1.5">
              <div class="text-xs font-extrabold text-sky-800">左边放积木（{{ balance.left }}）</div>
              <div class="flex items-center justify-center gap-2">
                <button type="button" class="btn-bounce w-9 h-9 rounded-xl bg-white border border-sky-300 font-extrabold text-sky-700" @click="adjustBalance('left', -1)">−</button>
                <button type="button" class="btn-bounce w-9 h-9 rounded-xl bg-sky-500 text-white font-extrabold" @click="adjustBalance('left', 1)">+</button>
              </div>
            </div>
            <div class="bg-rose-50 border-2 border-rose-200 rounded-2xl p-2.5 text-center space-y-1.5">
              <div class="text-xs font-extrabold text-rose-800">右边放积木（{{ balance.right }}）</div>
              <div class="flex items-center justify-center gap-2">
                <button type="button" class="btn-bounce w-9 h-9 rounded-xl bg-white border border-rose-300 font-extrabold text-rose-700" @click="adjustBalance('right', -1)">−</button>
                <button type="button" class="btn-bounce w-9 h-9 rounded-xl bg-rose-500 text-white font-extrabold" @click="adjustBalance('right', 1)">+</button>
              </div>
            </div>
          </div>
        </div>

        <!-- ========== 场景 3：乘法积木点一点 ========== -->
        <div v-else class="space-y-4">
          <div class="text-center">
            <span class="inline-block bg-white border-2 border-amber-200 rounded-2xl px-5 py-2 text-2xl sm:text-3xl font-extrabold text-stone-800 shadow-2xs">
              {{ mul.rows }} × {{ mul.cols }} = <span class="text-amber-600">{{ stage === 'done' ? mul.ans : '?' }}</span>
            </span>
          </div>

          <div class="bg-white/90 border-2 border-amber-200 rounded-2xl p-4 space-y-3">
            <div class="flex items-center justify-between text-xs font-extrabold">
              <span class="text-amber-800">🧱 已摆出 {{ mulBuiltRows }} / {{ mul.rows }} 排（每排 {{ mul.cols }} 个）</span>
              <span class="text-sky-700">当前共 {{ mulBuiltRows * mul.cols }} 个</span>
            </div>

            <div class="space-y-2 min-h-[120px] flex flex-col justify-center">
              <div
                v-for="r in mul.rows"
                :key="'row-' + r"
                class="flex items-center justify-center gap-2 transition-all duration-300"
                :class="r <= mulBuiltRows ? 'opacity-100 scale-100' : 'opacity-25 scale-95'"
              >
                <span class="text-[11px] font-bold text-stone-400 w-10 text-right">第{{ r }}排</span>
                <div class="flex gap-1.5">
                  <span
                    v-for="c in mul.cols"
                    :key="'c-' + r + '-' + c"
                    class="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border-2 flex items-center justify-center transition-all"
                    :class="r <= mulBuiltRows ? 'bg-amber-200 border-amber-400 shadow-2xs animate-pop' : 'bg-stone-100 border-dashed border-stone-300'"
                  >
                    <svg v-if="r <= mulBuiltRows" viewBox="0 0 24 24" class="w-5 h-5">
                      <rect x="3" y="5" width="18" height="14" rx="4" fill="#F59E0B" stroke="#B45309" stroke-width="1.8" />
                      <rect x="6" y="7.5" width="5" height="3" rx="1.5" fill="#FEF3C7" />
                    </svg>
                  </span>
                </div>
              </div>
            </div>

            <div v-if="stage === 'step1'" class="flex items-center justify-center gap-2 pt-1">
              <button
                class="btn-bounce bg-amber-500 text-white font-extrabold px-6 py-2.5 rounded-2xl text-sm shadow-sm"
                @click="addMulRow"
              >
                ➕ 再摆一排（+{{ mul.cols }}）
              </button>
              <button
                v-if="mulBuiltRows > 0"
                type="button"
                class="btn-bounce bg-white border border-stone-200 text-stone-600 font-bold px-3.5 py-2.5 rounded-2xl text-xs"
                @click="mulBuiltRows = Math.max(0, mulBuiltRows - 1)"
              >
                退回 1 排
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- 右侧：我问你答互动操作台 (5 cols) -->
      <div class="md:col-span-5 bg-white border-4 border-sky-200 rounded-3xl p-5 shadow-sm space-y-4">
        <div class="flex items-center justify-between">
          <span class="text-xs font-extrabold text-sky-600 bg-sky-50 px-3 py-1 rounded-full">
            {{ stage === 'done' ? '🎉 本题通关' : stage === 'step1' ? '第 1 步 · 动手想一想' : '第 2 步 · 算出最后结果' }}
          </span>
          <span class="text-xs font-bold text-amber-600">通关 +3⭐</span>
        </div>

        <template v-if="stage !== 'done'">
          <div class="text-base font-extrabold text-stone-800 leading-snug">
            {{ questionText }}
          </div>

          <div v-if="topic === 'make10' && stage === 'step1'" class="bg-amber-50 border-2 border-amber-200 rounded-2xl p-4 text-center space-y-2">
            <div class="text-3xl">👈</div>
            <div class="text-sm font-extrabold text-amber-800">
              先点左边的红苹果，把 10 格框凑满！
            </div>
            <div class="text-xs font-bold text-amber-700 tabular-nums">
              进度：{{ make10.a + make10Added }} / 10（还差 {{ make10Remaining }} 个）
            </div>
          </div>

          <div v-else-if="topic === 'break10' && stage === 'step1'" class="bg-sky-50 border-2 border-sky-200 rounded-2xl p-4 text-center space-y-2">
            <div class="text-3xl">👈</div>
            <div class="text-sm font-extrabold text-sky-800">
              先从左边 10 个气球里拿走 {{ break10.b }} 个！
            </div>
            <div class="text-xs font-bold text-sky-700 tabular-nums">
              进度：已拿走 {{ break10Removed }} / {{ break10.b }} 个
            </div>
          </div>

          <div v-else-if="topic === 'mul' && stage === 'step1'" class="bg-amber-50 border-2 border-amber-200 rounded-2xl p-4 text-center space-y-2">
            <div class="text-3xl">👆</div>
            <div class="text-sm font-extrabold text-amber-800">先在左边点「➕ 再摆一排」，把 {{ mul.rows }} 排全部摆出来！</div>
          </div>

          <div v-else-if="topic === 'balance'" class="grid grid-cols-3 gap-3">
            <button
              v-for="s in ['>', '=', '<']"
              :key="s"
              type="button"
              class="btn-bounce py-5 rounded-2xl border-2 text-3xl font-extrabold transition"
              :class="wrongOption === s ? 'bg-rose-100 border-rose-400 text-rose-700 animate-shake' : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-900'"
              @click="answerBalance(s)"
            >
              {{ s }}
            </button>
          </div>

          <div v-else class="grid grid-cols-2 gap-3">
            <button
              v-for="opt in currentOptions"
              :key="opt"
              class="btn-bounce py-4 rounded-2xl border-2 text-2xl font-extrabold transition"
              :class="wrongOption === opt ? 'bg-rose-100 border-rose-400 text-rose-700 animate-shake' : 'bg-sky-50 hover:bg-sky-100 border-sky-200 text-sky-900'"
              @click="answerStep(opt)"
            >
              {{ opt }}
            </button>
          </div>
        </template>

        <template v-else>
          <div class="text-center py-3 space-y-3">
            <div class="text-5xl animate-bounce">🏆</div>
            <div class="text-xl font-extrabold text-emerald-700">太棒了！完全听懂啦！</div>
            <p class="text-xs text-stone-500">奖励 +3⭐，小步龙又长经验啦！</p>
            <button
              class="btn-bounce w-full py-3.5 rounded-2xl bg-gradient-to-r from-indigo-500 to-sky-500 text-white font-extrabold text-base shadow-md"
              @click="replayScene"
            >
              🚀 再来一题新动画
            </button>
          </div>
        </template>

        <div class="min-h-[24px] text-center text-sm font-extrabold" :class="feedbackCls">{{ feedbackText }}</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { store, recordStat, rewardStars } from '../store/app.js'
import { ui } from '../store/ui.js'
import { petInfo } from '../utils/game.js'
import { launchConfetti } from '../store/ui.js'
import { speak, stopSpeaking, playCorrectSound, playWrongSound, playCelebrateSound, playClickSfx, playMagicMergeSound } from '../utils/audio.js'

const TOPICS = [
  { id: 'make10', icon: '🍎', label: '凑十法' },
  { id: 'break10', icon: '🎈', label: '破十法' },
  { id: 'balance', icon: '⚖️', label: '天平比大小' },
  { id: 'mul', icon: '🧱', label: '乘法积木' },
]

const topic = ref('make10')
const stage = ref('step1') // step1 | step2 | done
const autoVoice = ref(true)
const speakingNow = ref(false)
const wrongOption = ref(null)
const feedbackText = ref('')
const feedbackCls = ref('')

const petAssetUrl = computed(() => petInfo(store.profile?.pet || {}).assetUrl)

// 题目数据
const make10 = ref({ a: 8, b: 5, need: 2, rem: 3, sum: 13 })
const make10Added = ref(0)
const make10Remaining = computed(() => Math.max(0, 10 - (make10.value.a + make10Added.value)))
const break10 = ref({ a: 13, b: 5, ones: 3, left: 5, ans: 8 })
const break10Removed = ref(0)
const break10NeedMore = computed(() => Math.max(0, break10.value.b - break10Removed.value))
const mul = ref({ rows: 3, cols: 4, ans: 12 })
const mulBuiltRows = ref(0)
const balance = ref({ left: 7, right: 4 })
const balanceSign = computed(() =>
  balance.value.left > balance.value.right ? '>' : balance.value.left < balance.value.right ? '<' : '=',
)
const balanceTilt = computed(() => {
  const diff = balance.value.right - balance.value.left
  return Math.max(-14, Math.min(14, diff * 3))
})

let voiceTimer = null

function say(text) {
  if (!autoVoice.value || !text) return
  speakingNow.value = true
  speak(text, 'zh-CN', 0.92)
  clearTimeout(voiceTimer)
  voiceTimer = setTimeout(() => {
    speakingNow.value = false
  }, Math.min(5000, Math.max(1500, text.length * 180)))
}

function toggleAutoVoice() {
  autoVoice.value = !autoVoice.value
  if (!autoVoice.value) {
    stopSpeaking()
    speakingNow.value = false
  } else {
    speakCurrentPrompt()
  }
}

function genMake10() {
  const a = [9, 8, 7, 6][Math.floor(Math.random() * 4)]
  const need = 10 - a
  const rem = Math.floor(Math.random() * 5) + 1
  const b = need + rem
  make10.value = { a, b, need, rem, sum: 10 + rem }
  make10Added.value = 0
}

function addOneToTenFrame() {
  if (topic.value !== 'make10' || stage.value !== 'step1') return
  if (make10.value.a + make10Added.value >= 10) return
  if (make10Added.value >= make10.value.b) return
  playClickSfx()
  make10Added.value++
  const cur = make10.value.a + make10Added.value
  if (cur === 10) {
    playMagicMergeSound()
    recordStat('math', true)
    stage.value = 'step2'
    feedbackText.value = '✨ 满 10 啦！合体变成一根十棒！'
    feedbackCls.value = 'text-amber-600'
    say(`凑满十啦！旁边还剩 ${make10.value.rem} 个，十加 ${make10.value.rem} 等于几？`)
  } else {
    say(`${cur}`)
  }
}

function removeOneFromTenFrame() {
  if (topic.value !== 'make10' || stage.value !== 'step1' || make10Added.value <= 0) return
  playClickSfx()
  make10Added.value--
}

function onSlotClick(idx) {
  if (stage.value !== 'step1') return
  const cur = make10.value.a + make10Added.value
  if (idx > cur) addOneToTenFrame()
  else if (idx > make10.value.a) removeOneFromTenFrame()
}

function genBreak10() {
  const ones = Math.floor(Math.random() * 6) + 1
  const b = Math.min(9, ones + Math.floor(Math.random() * 4) + 2)
  const a = 10 + ones
  break10.value = { a, b, ones, left: 10 - b, ans: a - b }
  break10Removed.value = 0
}

function removeOneBalloon() {
  if (topic.value !== 'break10' || stage.value !== 'step1') return
  if (break10Removed.value >= break10.value.b) return
  playClickSfx()
  break10Removed.value++
  if (break10Removed.value === break10.value.b) {
    playMagicMergeSound()
    recordStat('math', true)
    stage.value = 'step2'
    feedbackText.value = `✨ 拿走 ${break10.value.b} 个啦！还剩 ${break10.value.left} 个！`
    feedbackCls.value = 'text-sky-600'
    say(`拿走 ${break10.value.b} 个啦！剩下 ${break10.value.left} 加 ${break10.value.ones} 等于几？`)
  } else {
    say(`拿走${break10Removed.value}个`)
  }
}

function restoreOneBalloon() {
  if (topic.value !== 'break10' || stage.value !== 'step1' || break10Removed.value <= 0) return
  playClickSfx()
  break10Removed.value--
}

function onBalloonClick(i) {
  if (stage.value !== 'step1') return
  if (i > break10Removed.value) removeOneBalloon()
  else restoreOneBalloon()
}

function genMul() {
  const rows = Math.floor(Math.random() * 3) + 2 // 2~4 排，屏幕展示清楚
  const cols = Math.floor(Math.random() * 4) + 2 // 2~5 个
  mul.value = { rows, cols, ans: rows * cols }
  mulBuiltRows.value = 0
}

function selectTopic(id) {
  topic.value = id
  ui.sub.mathTopic = id
  replayScene()
}

function genBalance() {
  balance.value = {
    left: Math.floor(Math.random() * 12) + 1,
    right: Math.floor(Math.random() * 12) + 1,
  }
}

function adjustBalance(side, delta) {
  playClickSfx()
  const next = Math.max(0, Math.min(20, balance.value[side] + delta))
  balance.value = { ...balance.value, [side]: next }
}

function answerBalance(sign) {
  if (sign === balanceSign.value) {
    stage.value = 'done'
    playMagicMergeSound()
    recordStat('math', true)
    rewardStars(3, 'math')
    feedbackText.value = `🎉 答对啦！${balance.value.left} ${sign} ${balance.value.right} (+3⭐)`
    feedbackCls.value = 'text-emerald-600'
    playCelebrateSound()
    launchConfetti()
    speakCurrentPrompt()
  } else {
    wrongOption.value = sign
    playWrongSound()
    recordStat('math', false)
    feedbackText.value = '💡 看看左边还是右边沉下去啦'
    feedbackCls.value = 'text-rose-500'
    setTimeout(() => {
      if (wrongOption.value === sign) wrongOption.value = null
    }, 600)
  }
}

function replayScene() {
  stage.value = 'step1'
  wrongOption.value = null
  feedbackText.value = ''
  if (topic.value === 'make10') genMake10()
  else if (topic.value === 'break10') genBreak10()
  else if (topic.value === 'balance') genBalance()
  else genMul()
  speakCurrentPrompt()
}

const teacherLine = computed(() => {
  if (topic.value === 'make10') {
    const m = make10.value
    if (stage.value === 'step1') return `点右边的苹果，放进 10 格框里凑满 10！`
    if (stage.value === 'step2') return `满 10 啦！旁边还剩 ${m.rem} 个，10 加 ${m.rem} 等于几？`
    return `${m.a} + ${m.b} = ${m.sum}！凑十完成！`
  }
  if (topic.value === 'break10') {
    const k = break10.value
    if (stage.value === 'step1') return `点左边 10 个气球，拿走 ${k.b} 个！`
    if (stage.value === 'step2') return `拿走 ${k.b} 个剩 ${k.left} 个，加上散落的 ${k.ones} 个等于几？`
    return `${k.a} - ${k.b} = ${k.ans}！破十完成！`
  }
  if (topic.value === 'balance') {
    if (stage.value === 'done') return `${balance.value.left} ${balanceSign.value} ${balance.value.right}，你真棒！`
    return `看一看天平哪边更沉？你也可以自己点加减放积木！`
  }
  const x = mul.value
  if (stage.value === 'step1') return `我们要算 ${x.rows} 乘 ${x.cols}，请你点一点“再摆一排”，摆出 ${x.rows} 排小鸡！`
  if (stage.value === 'step2') return `摆好啦！一共有 ${x.rows} 排，每排有 ${x.cols} 只小鸡，一共有多少只小鸡呢？`
  return `太厉害了！${x.rows} 个 ${x.cols} 相加就是 ${x.rows} 乘 ${x.cols} 等于 ${x.ans}！`
})

const questionText = computed(() => {
  if (topic.value === 'make10') {
    return stage.value === 'step1'
      ? `问：${make10.value.a} 还需要几个才能凑成 10？`
      : `问：凑成 10 后，10 + ${make10.value.rem} = ?`
  }
  if (topic.value === 'break10') {
    return stage.value === 'step1'
      ? `问：先算 10 - ${break10.value.b} = ?`
      : `问：剩下的 ${break10.value.left} 加上散落的 ${break10.value.ones}，等于多少？`
  }
  if (topic.value === 'balance') {
    return `问：${balance.value.left} 和 ${balance.value.right} 比，中间填哪个符号？`
  }
  return `问：${mul.value.rows} × ${mul.value.cols} 一共有多少块积木？`
})

const currentOptions = computed(() => {
  let ans = 0
  if (topic.value === 'make10') {
    ans = stage.value === 'step1' ? make10.value.need : make10.value.sum
  } else if (topic.value === 'break10') {
    ans = stage.value === 'step1' ? break10.value.left : break10.value.ans
  } else {
    ans = mul.value.ans
  }
  const set = new Set([ans])
  let guard = 0
  while (set.size < 4 && guard++ < 30) {
    const d = Math.floor(Math.random() * 7) - 3
    if (d !== 0 && ans + d > 0) set.add(ans + d)
  }
  return [...set].sort((a, b) => a - b)
})

function speakCurrentPrompt() {
  say(teacherLine.value)
}

function addMulRow() {
  if (mulBuiltRows.value >= mul.value.rows) return
  playClickSfx()
  mulBuiltRows.value++
  const curTotal = mulBuiltRows.value * mul.value.cols
  say(`${mulBuiltRows.value} 个 ${mul.value.cols} 是 ${curTotal}`)
  if (mulBuiltRows.value >= mul.value.rows) {
    stage.value = 'step2'
    setTimeout(() => speakCurrentPrompt(), 900)
  }
}

function answerStep(opt) {
  let expected = 0
  if (topic.value === 'make10') {
    expected = stage.value === 'step1' ? make10.value.need : make10.value.sum
  } else if (topic.value === 'break10') {
    expected = stage.value === 'step1' ? break10.value.left : break10.value.ans
  } else {
    expected = mul.value.ans
  }

  if (opt === expected) {
    playCorrectSound()
    recordStat('math', true)
    if (stage.value === 'step1') {
      stage.value = 'step2'
      feedbackText.value = '✅ 太棒了！看左边动画变化~'
      feedbackCls.value = 'text-emerald-600'
      speakCurrentPrompt()
    } else {
      stage.value = 'done'
      feedbackText.value = '🎉 回答正确！+3⭐'
      feedbackCls.value = 'text-emerald-600'
      rewardStars(3, 'math')
      playCelebrateSound()
      launchConfetti()
      speakCurrentPrompt()
    }
  } else {
    wrongOption.value = opt
    playWrongSound()
    recordStat('math', false)
    feedbackText.value = '💡 再数一数左边的魔法框/气球哦'
    feedbackCls.value = 'text-rose-500'
    say('再仔细数一数左边的画面哦')
    setTimeout(() => {
      if (wrongOption.value === opt) wrongOption.value = null
    }, 600)
  }
}

watch(
  () => ui.sub.mathTopic,
  (next) => {
    if (next && TOPICS.some((t) => t.id === next) && topic.value !== next) {
      topic.value = next
      replayScene()
    }
  },
)

onMounted(() => {
  if (ui.sub.mathTopic && TOPICS.some((t) => t.id === ui.sub.mathTopic)) {
    topic.value = ui.sub.mathTopic
  }
  replayScene()
})

onBeforeUnmount(() => {
  clearTimeout(voiceTimer)
  stopSpeaking()
})
</script>
```

## File: components/MathModule.vue
```vue
<template>
  <section class="space-y-4">
    <!-- 顶部信息条 -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-gradient-to-r from-sky-100 to-blue-50 border-2 border-sky-200 rounded-3xl px-4 py-3">
      <div>
        <div class="text-xs font-bold text-sky-600">{{ store.profile?.nickname }} · {{ gradeLabel }}数学</div>
        <div class="text-base sm:text-lg font-extrabold text-sky-900">
          今日数学打卡：<span>{{ store.profile?.dailyTasks?.math || 0 }}</span> / 5
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <div class="flex bg-white/85 p-1 rounded-2xl gap-1 shadow-xs border border-sky-100">
          <button
            v-for="t in playTabs"
            :key="t.id"
            class="px-2.5 sm:px-3 py-1.5 rounded-xl font-extrabold text-xs sm:text-sm transition"
            :class="ui.sub.math === t.id ? 'bg-amber-500 text-white shadow-xs' : 'text-amber-800/80 hover:bg-amber-50'"
            @click="switchSubTab('math', t.id)"
          >
            {{ t.label }}
          </button>
        </div>
        <div class="flex bg-white/85 p-1 rounded-2xl gap-1 shadow-xs border border-sky-100">
          <button
            v-for="t in drillTabs"
            :key="t.id"
            class="px-2.5 sm:px-3 py-1.5 rounded-xl font-extrabold text-xs sm:text-sm transition"
            :class="ui.sub.math === t.id ? 'bg-sky-500 text-white shadow-xs' : 'text-sky-800/80 hover:bg-sky-50'"
            @click="switchSubTab('math', t.id)"
          >
            {{ t.label }}
          </button>
        </div>
      </div>
    </div>

    <!-- 子模块 1：口算天天练（平板横屏双栏：左题干+算理图解 / 右大号键盘） -->
    <div v-show="ui.sub.math === 'calc'" class="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
      <div class="space-y-3">
        <div class="flex flex-wrap items-center gap-2">
          <button
            v-for="m in modes"
            :key="m.id"
            class="btn-bounce px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold border-2"
            :class="mode === m.id ? 'bg-sky-500 text-white border-sky-500' : 'bg-white text-sky-700 border-sky-200'"
            @click="setMode(m.id)"
          >
            {{ m.label }}
          </button>
          <button
            class="btn-bounce ml-auto px-3 py-1.5 rounded-xl text-xs font-bold border-2"
            :class="showScratch ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-amber-700 border-amber-200'"
            @click="toggleScratch"
          >
            ✏️ {{ showScratch ? '收起草稿' : '草稿板' }}
          </button>
        </div>

        <div
          class="bg-white border-4 border-sky-200 rounded-3xl p-6 text-center shadow-sm"
          :class="{ 'animate-shake': shaking }"
        >
          <div class="text-xs font-bold text-sky-500 mb-1">答对 +2⭐ · 答错展示算理图解并收录错题</div>
          <div class="text-4xl sm:text-5xl font-extrabold text-stone-800 tracking-wider py-5 flex items-center justify-center gap-2 flex-wrap">
            <template v-if="q.mode === 'normal'">
              <span>{{ q.a }}</span>
              <span>{{ q.op }}</span>
              <span>{{ q.b }}</span>
              <span>=</span>
              <span class="inline-block min-w-[68px] px-3 py-1 bg-sky-50 border-b-4 border-sky-400 rounded-xl text-sky-600">
                {{ mathInputVal === '' ? '?' : mathInputVal }}
              </span>
            </template>
            <template v-else-if="q.mode === 'expr'">
              <span>{{ q.exprText }}</span>
              <span>=</span>
              <span class="inline-block min-w-[68px] px-3 py-1 bg-sky-50 border-b-4 border-sky-400 rounded-xl text-sky-600">
                {{ mathInputVal === '' ? '?' : mathInputVal }}
              </span>
            </template>
            <template v-else>
              <span>{{ q.a }}</span>
              <span>+</span>
              <span>(</span>
              <span class="inline-block min-w-[68px] px-3 py-1 bg-sky-50 border-b-4 border-sky-400 rounded-xl text-sky-600">
                {{ mathInputVal === '' ? '?' : mathInputVal }}
              </span>
              <span>)</span>
              <span>=</span>
              <span>{{ q.sum }}</span>
            </template>
          </div>
          <div class="min-h-[28px] text-base font-extrabold mt-1" :class="feedback.cls">{{ feedback.text }}</div>
        </div>

        <!-- 平板手写草稿板（可折叠） -->
        <div v-if="showScratch" class="bg-amber-50/70 border-2 border-amber-200 rounded-3xl p-3 space-y-2">
          <div class="flex items-center justify-between text-xs font-bold text-amber-800 px-1">
            <span>✏️ 手写草稿区（支持手指 / 电容笔）</span>
            <button type="button" class="px-2.5 py-1 rounded-lg bg-white border border-amber-200 text-amber-700 hover:bg-amber-100" @click="clearScratch">清空草稿</button>
          </div>
          <canvas
            ref="scratchCanvas"
            width="480"
            height="180"
            class="w-full h-40 bg-white rounded-2xl border border-amber-200 touch-none cursor-crosshair"
            @pointerdown="onScratchDown"
            @pointermove="onScratchMove"
            @pointerup="onScratchUp"
            @pointercancel="onScratchUp"
          ></canvas>
        </div>

        <!-- 算理可视化卡片（凑十法 / 破十法，答错时自动展开） -->
        <div v-if="aid" class="bg-amber-50 border-2 border-amber-300 rounded-3xl p-4 space-y-2 animate-pop">
          <div class="flex items-center justify-between">
            <span class="text-sm font-extrabold text-amber-800">
              {{ aid.type === 'make10' ? '💡 凑十法小帮手' : '💡 破十法小帮手' }}
            </span>
            <span class="text-xs font-bold text-amber-600">跟着小圆点一起数一数</span>
          </div>

          <div v-if="aid.type === 'make10'" class="space-y-2 text-sm font-bold text-stone-700">
            <div>
              把 <b class="text-sky-600">{{ aid.b }}</b> 拆成 <b class="text-rose-500">{{ aid.need }}</b> 和
              <b class="text-emerald-600">{{ aid.rem }}</b>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 bg-white p-2.5 rounded-xl border border-amber-200">
              <span class="flex gap-1">
                <span v-for="n in aid.a" :key="'a' + n" class="inline-block w-3.5 h-3.5 rounded-full bg-sky-400"></span>
              </span>
              <span>+</span>
              <span class="flex gap-1">
                <span v-for="n in aid.need" :key="'n' + n" class="inline-block w-3.5 h-3.5 rounded-full bg-rose-400"></span>
              </span>
              <span class="text-amber-600 font-extrabold">= 10</span>
              <span>，再加上</span>
              <span class="flex gap-1">
                <span v-for="n in aid.rem" :key="'r' + n" class="inline-block w-3.5 h-3.5 rounded-full bg-emerald-400"></span>
              </span>
            </div>
            <div class="text-amber-800">
              步骤：{{ aid.a }} + {{ aid.need }} = 10 ➔ 10 + {{ aid.rem }} = <b>{{ aid.answer }}</b>
            </div>
          </div>

          <div v-else class="space-y-2 text-sm font-bold text-stone-700">
            <div>
              把 <b class="text-sky-600">{{ aid.a }}</b> 拆成 <b class="text-rose-500">10</b> 和
              <b class="text-emerald-600">{{ aid.ones }}</b>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 bg-white p-2.5 rounded-xl border border-amber-200">
              <span>先算 10 - {{ aid.b }} =</span>
              <span class="flex gap-1">
                <span v-for="n in aid.left" :key="'l' + n" class="inline-block w-3.5 h-3.5 rounded-full bg-rose-400"></span>
              </span>
              <span>，再加</span>
              <span class="flex gap-1">
                <span v-for="n in aid.ones" :key="'o' + n" class="inline-block w-3.5 h-3.5 rounded-full bg-emerald-400"></span>
              </span>
            </div>
            <div class="text-amber-800">
              步骤：10 - {{ aid.b }} = {{ aid.left }} ➔ {{ aid.left }} + {{ aid.ones }} = <b>{{ aid.answer }}</b>
            </div>
          </div>
        </div>
      </div>

      <!-- 右侧：大号自定义数字键盘 -->
      <div class="bg-white/80 border-2 border-sky-100 rounded-3xl p-3 sm:p-4">
        <div class="grid grid-cols-3 gap-2.5">
          <button
            v-for="n in ['1', '2', '3', '4', '5', '6', '7', '8', '9']"
            :key="n"
            class="btn-bounce bg-white border-2 border-sky-100 shadow-sm rounded-2xl py-4 sm:py-5 text-2xl sm:text-3xl font-extrabold text-stone-700 active:bg-sky-100"
            @click="keyInput(n)"
          >
            {{ n }}
          </button>
          <button
            class="btn-bounce bg-rose-50 border-2 border-rose-200 shadow-sm rounded-2xl py-4 sm:py-5 text-xl font-extrabold text-rose-600 active:bg-rose-100"
            @click="keyDelete"
          >
            ⌫ 删除
          </button>
          <button
            class="btn-bounce bg-white border-2 border-sky-100 shadow-sm rounded-2xl py-4 sm:py-5 text-2xl sm:text-3xl font-extrabold text-stone-700 active:bg-sky-100"
            @click="keyInput('0')"
          >
            0
          </button>
          <button
            class="btn-bounce bg-emerald-500 border-2 border-emerald-600 shadow-sm rounded-2xl py-4 sm:py-5 text-xl font-extrabold text-white active:bg-emerald-600"
            @click="keySubmit"
          >
            ✓ 确定
          </button>
        </div>
      </div>
    </div>

    <!-- 子模块 2：认识钟表（平板双栏） -->
    <div v-show="ui.sub.math === 'clock'" class="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
      <div class="bg-white border-4 border-amber-200 rounded-3xl p-5 flex flex-col items-center shadow-sm">
        <div class="flex gap-2 mb-3">
          <button
            class="btn-bounce px-3.5 py-1.5 rounded-xl font-bold text-xs sm:text-sm border-2"
            :class="clockMode === 'quiz' ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-amber-700 border-amber-200'"
            @click="setClockMode('quiz')"
          >
            🎯 看表选时间
          </button>
          <button
            class="btn-bounce px-3.5 py-1.5 rounded-xl font-bold text-xs sm:text-sm border-2"
            :class="clockMode === 'free' ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-amber-700 border-amber-200'"
            @click="setClockMode('free')"
          >
            🖐️ 自由拨一拨
          </button>
        </div>
        <svg viewBox="0 0 220 220" class="w-56 h-56 sm:w-64 sm:h-64 drop-shadow-sm">
          <circle cx="110" cy="110" r="102" fill="#FFFBEB" stroke="#F59E0B" stroke-width="8" />
          <circle cx="110" cy="110" r="94" fill="#FFFFFF" stroke="#FEF3C7" stroke-width="2" />
          <g>
            <template v-for="m in clockMarks" :key="m.i">
              <text
                :x="m.numX"
                :y="m.numY"
                text-anchor="middle"
                dominant-baseline="central"
                font-size="16"
                font-weight="800"
                fill="#4A3F35"
              >
                {{ m.i }}
              </text>
              <line
                :x1="m.tx1"
                :y1="m.ty1"
                :x2="m.tx2"
                :y2="m.ty2"
                stroke="#F59E0B"
                stroke-width="3"
                stroke-linecap="round"
              />
            </template>
          </g>
          <line
            x1="110"
            y1="110"
            x2="110"
            y2="55"
            stroke="#EF4444"
            stroke-width="8"
            stroke-linecap="round"
            :transform="`rotate(${hourAngle} 110 110)`"
          />
          <line
            x1="110"
            y1="110"
            x2="110"
            y2="32"
            stroke="#3B82F6"
            stroke-width="5"
            stroke-linecap="round"
            :transform="`rotate(${minuteAngle} 110 110)`"
          />
          <circle cx="110" cy="110" r="7" fill="#F59E0B" stroke="#FFFFFF" stroke-width="2" />
        </svg>
        <div class="flex items-center gap-4 text-xs font-bold mt-2">
          <span class="flex items-center gap-1 text-red-500">
            <span class="w-3 h-1.5 bg-red-500 rounded-full inline-block"></span> 短针时针
          </span>
          <span class="flex items-center gap-1 text-blue-500">
            <span class="w-3 h-1.5 bg-blue-500 rounded-full inline-block"></span> 长针分针
          </span>
        </div>
      </div>

      <div>
        <div v-show="clockMode === 'quiz'" class="space-y-3">
          <div class="text-center font-bold min-h-[24px] text-base" :class="clockFeedback.cls">{{ clockFeedback.text }}</div>
          <div class="grid grid-cols-2 gap-3">
            <button
              v-for="opt in clockOptions"
              :key="opt"
              class="btn-bounce bg-white border-2 border-amber-200 rounded-2xl py-4 text-xl font-extrabold text-stone-700 shadow-sm"
              @click="answerClock(opt)"
            >
              {{ opt }}
            </button>
          </div>
        </div>

        <div v-show="clockMode === 'free'" class="space-y-4 text-center">
          <div class="text-2xl font-extrabold text-amber-700 bg-amber-50 py-4 rounded-2xl border-2 border-amber-200">
            现在是：{{ clockFreeText }}
          </div>
          <div class="grid grid-cols-2 gap-3">
            <button
              class="btn-bounce bg-blue-500 text-white font-extrabold py-4 rounded-2xl text-lg shadow-sm"
              @click="adjustFreeClock(30)"
            >
              + 30 分钟
            </button>
            <button
              class="btn-bounce bg-red-500 text-white font-extrabold py-4 rounded-2xl text-lg shadow-sm"
              @click="adjustFreeClock(60)"
            >
              + 1 小时
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 子模块 3：小步龙小店（接单 → 算总价 → 收款凑钱 / 顾客找零 → 赚金币解锁新商品） -->
    <div v-show="ui.sub.math === 'market'" class="space-y-4">
      <!-- 模式切换 + 解锁货架 -->
      <div class="bg-white border-2 border-emerald-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="btn-bounce px-3.5 py-1.5 rounded-xl text-xs font-extrabold border-2"
            :class="shopMode === 'pay' ? 'bg-emerald-500 text-white border-emerald-500' : 'bg-white text-emerald-700 border-emerald-200'"
            @click="setShopMode('pay')"
          >
            💰 收款凑钱
          </button>
          <button
            type="button"
            class="btn-bounce px-3.5 py-1.5 rounded-xl text-xs font-extrabold border-2"
            :class="shopMode === 'change' ? 'bg-sky-500 text-white border-sky-500' : 'bg-white text-sky-700 border-sky-200'"
            @click="setShopMode('change')"
          >
            🔄 顾客找零
          </button>
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <button
            v-for="item in UNLOCKABLE_ITEMS"
            :key="item.name"
            type="button"
            class="btn-bounce px-2.5 py-1 rounded-xl text-[11px] font-extrabold border-2"
            :class="
              unlockedNames.includes(item.name)
                ? 'bg-amber-50 border-amber-300 text-amber-800 cursor-default'
                : shopGold >= item.unlockCost
                  ? 'bg-emerald-100 border-emerald-400 text-emerald-900 animate-pulse'
                  : 'bg-stone-50 border-stone-200 text-stone-400'
            "
            @click="unlockShopItem(item)"
          >
            {{ item.emoji }} {{ item.name }}
            <span v-if="unlockedNames.includes(item.name)">✓</span>
            <span v-else>({{ item.unlockCost }}🪙)</span>
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        <div class="bg-white border-4 border-emerald-200 rounded-3xl p-5 shadow-sm space-y-4">
          <!-- 顶部小店状态栏 -->
          <div class="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-2xl px-3.5 py-2">
            <div class="flex items-center gap-2">
              <span class="text-xl">🏪</span>
              <div class="text-left leading-tight">
                <div class="text-xs font-extrabold text-emerald-900">
                  小步龙小店
                  <span v-if="shopGold >= 20" class="ml-1 inline-block bg-amber-200 text-amber-900 text-[10px] px-1.5 py-0.5 rounded-full">⭐ 金星店长</span>
                </div>
                <div class="text-[11px] font-bold text-emerald-700">已接待 {{ shopCustomers }} 位客人</div>
              </div>
            </div>
            <div class="flex items-center gap-1 bg-amber-100 border border-amber-300 text-amber-800 px-3 py-1 rounded-full text-sm font-extrabold tabular-nums">
              <span>🪙</span>
              <span>{{ shopGold }}</span>
            </div>
          </div>

          <!-- 顾客订单区 -->
          <div class="bg-amber-50/70 border-2 border-amber-200 rounded-2xl p-4 space-y-3">
            <div class="flex items-center gap-2.5">
              <span class="w-11 h-11 rounded-2xl bg-white border-2 border-amber-200 flex items-center justify-center text-2xl shrink-0">
                {{ shopCustomer.emoji }}
              </span>
              <div class="flex-1 min-w-0">
                <div class="text-xs font-extrabold text-amber-800">{{ shopCustomer.name }} 来买东西啦</div>
                <button
                  type="button"
                  class="text-[11px] font-bold text-emerald-700 hover:underline"
                  @click="speakShopOrder"
                >
                  🔊 听订单
                </button>
              </div>
              <button
                type="button"
                class="btn-bounce text-xs font-bold bg-white border border-amber-200 text-amber-700 px-2.5 py-1 rounded-xl"
                @click="nextMarketItem"
              >
                换一单
              </button>
            </div>

            <div class="grid gap-2" :class="marketOrder.length > 1 ? 'grid-cols-2' : 'grid-cols-1'">
              <div
                v-for="(item, idx) in marketOrder"
                :key="item.name + '-' + idx"
                class="bg-white border-2 border-emerald-100 rounded-2xl p-3 text-center"
              >
                <div class="text-4xl my-1">{{ item.emoji }}</div>
                <div class="text-sm font-extrabold text-stone-800">{{ item.name }}</div>
                <div class="text-xs font-extrabold text-amber-700 mt-0.5">{{ formatJiao(item.priceJiao) }}</div>
              </div>
            </div>

            <div v-if="shopMode === 'pay'" class="text-center pt-1">
              <span class="inline-block bg-amber-200 text-amber-900 font-extrabold text-xl px-5 py-1.5 rounded-full border-2 border-amber-400">
                应收：{{ formatJiao(marketTotalJiao) }}
              </span>
            </div>
            <div v-else class="bg-sky-50 border-2 border-sky-200 rounded-2xl p-3 text-center space-y-1">
              <div class="text-xs font-extrabold text-sky-800">
                商品总价 <span class="text-amber-700">{{ formatJiao(marketTotalJiao) }}</span>，{{ shopCustomer.name }} 付了：
              </div>
              <div class="text-2xl font-extrabold text-sky-900">{{ formatJiao(customerPaidJiao) }}</div>
              <div class="text-[11px] font-bold text-sky-600">请在右侧凑出要找给客人的钱</div>
            </div>
          </div>

          <div class="min-h-[24px] text-center text-sm font-extrabold" :class="marketFeedback.cls">{{ marketFeedback.text }}</div>
        </div>

        <!-- 右侧收银台 -->
        <div class="space-y-3">
          <div class="bg-emerald-50 rounded-3xl p-4 border-2 border-emerald-200 text-center">
            <div class="flex items-center justify-between text-xs font-bold text-emerald-700">
              <span>{{ shopMode === 'change' ? '找零盘（点钱币可退回）' : '收银盘（点钱币可退回）' }}</span>
              <span class="tabular-nums">{{ paidJiao > 0 ? `已放 ${coins.length} 枚` : '还没放钱' }}</span>
            </div>
            <div class="text-3xl font-extrabold text-emerald-700 mt-1 tabular-nums">{{ formatJiao(paidJiao) }}</div>
            <div class="flex flex-wrap justify-center gap-1.5 mt-2.5 min-h-[34px]">
              <button
                v-for="(c, i) in coins"
                :key="i"
                type="button"
                class="btn-bounce text-xs font-extrabold px-2.5 py-1 rounded-full border shadow-2xs"
                :class="
                  c === 50
                    ? 'bg-purple-200 border-purple-400 text-purple-900'
                    : c === 10
                      ? 'bg-emerald-200 border-emerald-400 text-emerald-900'
                      : c === 5
                        ? 'bg-amber-200 border-amber-400 text-amber-900'
                        : 'bg-slate-200 border-slate-400 text-slate-800'
                "
                title="点击退回这张钱"
                @click="removeCoinAt(i)"
              >
                {{ c >= 10 ? `${c / 10}元` : c + '角' }} ×
              </button>
            </div>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              class="btn-bounce bg-purple-50 border-2 border-purple-400 rounded-2xl py-3 px-1.5 flex flex-col items-center gap-1 shadow-sm"
              @click="addMoney(50)"
            >
              <svg viewBox="0 0 64 36" class="w-12 h-7">
                <rect x="2" y="2" width="60" height="32" rx="6" fill="#DDD6FE" stroke="#7C3AED" stroke-width="2.5" />
                <circle cx="32" cy="18" r="9" fill="#F5F3FF" stroke="#8B5CF6" stroke-width="2" />
                <text x="32" y="22" text-anchor="middle" font-size="11" font-weight="800" fill="#5B21B6">5元</text>
              </svg>
              <span class="text-[11px] font-extrabold text-purple-800">纸币 5元</span>
            </button>
            <button
              type="button"
              class="btn-bounce bg-emerald-50 border-2 border-emerald-400 rounded-2xl py-3 px-1.5 flex flex-col items-center gap-1 shadow-sm"
              @click="addMoney(10)"
            >
              <svg viewBox="0 0 64 36" class="w-12 h-7">
                <rect x="2" y="2" width="60" height="32" rx="6" fill="#A7F3D0" stroke="#059669" stroke-width="2.5" />
                <circle cx="32" cy="18" r="9" fill="#ECFDF5" stroke="#10B981" stroke-width="2" />
                <text x="32" y="22" text-anchor="middle" font-size="11" font-weight="800" fill="#065F46">1元</text>
              </svg>
              <span class="text-[11px] font-extrabold text-emerald-800">纸币 1元</span>
            </button>
            <button
              type="button"
              class="btn-bounce bg-amber-50 border-2 border-amber-400 rounded-2xl py-3 px-1.5 flex flex-col items-center gap-1 shadow-sm"
              @click="addMoney(5)"
            >
              <svg viewBox="0 0 40 40" class="w-8 h-8">
                <circle cx="20" cy="20" r="17" fill="#FDE68A" stroke="#D97706" stroke-width="2.5" />
                <circle cx="20" cy="20" r="12" fill="none" stroke="#F59E0B" stroke-width="1.5" stroke-dasharray="3 2" />
                <text x="20" y="24" text-anchor="middle" font-size="11" font-weight="800" fill="#92400E">5角</text>
              </svg>
              <span class="text-[11px] font-extrabold text-amber-800">硬币 5角</span>
            </button>
            <button
              type="button"
              class="btn-bounce bg-slate-50 border-2 border-slate-300 rounded-2xl py-3 px-1.5 flex flex-col items-center gap-1 shadow-sm"
              @click="addMoney(1)"
            >
              <svg viewBox="0 0 40 40" class="w-8 h-8">
                <circle cx="20" cy="20" r="17" fill="#E2E8F0" stroke="#64748B" stroke-width="2.5" />
                <circle cx="20" cy="20" r="12" fill="none" stroke="#94A3B8" stroke-width="1.5" />
                <text x="20" y="24" text-anchor="middle" font-size="11" font-weight="800" fill="#334155">1角</text>
              </svg>
              <span class="text-[11px] font-extrabold text-slate-700">硬币 1角</span>
            </button>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <button
              type="button"
              class="btn-bounce bg-rose-100 text-rose-700 border-2 border-rose-200 font-extrabold py-3.5 rounded-2xl text-base"
              @click="clearMoney"
            >
              🔄 清空重选
            </button>
            <button
              type="button"
              class="btn-bounce bg-emerald-500 text-white border-2 border-emerald-600 font-extrabold py-3.5 rounded-2xl text-base shadow-sm"
              @click="payMarket"
            >
              {{ shopMode === 'change' ? '🔄 找零结账' : '💰 结账收钱' }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 子模块 4：60秒闪电口算挑战 -->
    <div v-show="ui.sub.math === 'sprint'" class="space-y-4">
      <div class="bg-white border-4 border-amber-200 rounded-3xl p-5 sm:p-6 shadow-sm max-w-xl mx-auto text-center space-y-4">
        <div class="flex items-center justify-between text-xs font-extrabold">
          <span class="bg-amber-100 text-amber-800 px-3 py-1 rounded-full">⚡ 60秒闪电冲刺</span>
          <span class="text-stone-500">最高纪录：{{ sprintBest }} 题</span>
        </div>

        <template v-if="sprintState === 'idle'">
          <div class="text-6xl py-2 animate-float">🚀</div>
          <h3 class="text-xl font-extrabold text-stone-800">准备好挑战手速和脑速了吗？</h3>
          <p class="text-xs text-stone-500">60 秒内连续答对越多，连击越高，结算按成绩奖励星星（最高 +8⭐）！</p>
          <button
            class="btn-bounce w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-extrabold text-base shadow-md"
            @click="startSprint"
          >
            🔥 开始 60 秒挑战
          </button>
        </template>

        <template v-else-if="sprintState === 'running'">
          <div class="flex items-center justify-between bg-sky-50 border border-sky-200 rounded-2xl px-4 py-2.5">
            <span class="text-base font-extrabold tabular-nums" :class="sprintTime <= 10 ? 'text-rose-600 animate-pulse' : 'text-sky-700'">
              ⏱️ {{ sprintTime }}s
            </span>
            <span v-if="sprintCombo >= 2" class="bg-amber-100 text-amber-700 border border-amber-300 px-2.5 py-0.5 rounded-full text-xs font-extrabold animate-pop">
              🔥 连击 ×{{ sprintCombo }}
            </span>
            <span class="text-base font-extrabold text-emerald-700">✅ {{ sprintScore }} 题</span>
          </div>

          <div class="text-4xl sm:text-5xl font-extrabold text-stone-800 py-4">{{ sprintQ.prompt }}</div>

          <div class="grid grid-cols-2 gap-3">
            <button
              v-for="opt in sprintQ.options"
              :key="opt"
              class="btn-bounce bg-sky-50 hover:bg-sky-100 border-2 border-sky-200 rounded-2xl py-4 text-2xl font-extrabold text-sky-900"
              @click="answerSprint(opt)"
            >
              {{ opt }}
            </button>
          </div>
          <div class="min-h-[22px] text-xs font-extrabold" :class="sprintFeedbackCls">{{ sprintFeedback }}</div>
        </template>

        <template v-else>
          <div class="text-6xl py-2">{{ sprintScore >= 10 ? '🏆' : '🎉' }}</div>
          <h3 class="text-2xl font-extrabold text-stone-800">时间到！答对 {{ sprintScore }} 题</h3>
          <div class="text-sm font-bold text-amber-600">
            最高连击 ×{{ sprintMaxCombo }} · 奖励 +{{ sprintReward }}⭐
          </div>
          <button
            class="btn-bounce w-full py-3.5 rounded-2xl bg-amber-500 text-white font-extrabold text-base shadow-sm"
            @click="startSprint"
          >
            🔄 再来一局
          </button>
        </template>
      </div>
    </div>
    <!-- 子模块 5：互动动画课（我问你答 + 动画演示 + 语音讲解） -->
    <MathInteractive v-if="ui.sub.math === 'interactive'" />
    <!-- 子模块 6：课外思维拓展（算法无限出题） -->
    <MathBrainModule v-if="ui.sub.math === 'brain'" />
    <!-- 子模块 7：一上数学平板交互试卷 -->
    <MathPaperModule v-if="ui.sub.math === 'paper'" />
  </section>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount, nextTick, defineAsyncComponent } from 'vue'
import MathInteractive from './MathInteractive.vue'
import MathBrainModule from './MathBrainModule.vue'
const MathPaperModule = defineAsyncComponent(() => import('./MathPaperModule.vue'))
import { MARKET_ITEMS } from '../data/curriculum.js'
import { store, gradeLabel, activeCapabilities, recordStat, rewardStars, addWrongQuestion, saveProfile } from '../store/app.js'
import { ui, switchSubTab, launchConfetti } from '../store/ui.js'
import { speak, playClickSfx, playCorrectSound, playComboSound, playWrongSound, playCelebrateSound, playCashRegisterSound } from '../utils/audio.js'

const playTabs = [
  { id: 'paper', label: '📝 互动卷' },
  { id: 'interactive', label: '🍎 玩算理' },
  { id: 'brain', label: '🧠 思维拓展' },
  { id: 'market', label: '🏪 小店' },
  { id: 'clock', label: '⏰ 钟表' },
]
const drillTabs = [
  { id: 'calc', label: '🔢 口算' },
  { id: 'sprint', label: '⚡ 冲刺' },
]

// =========================================================================
// 1. 口算天天练
// =========================================================================
const SKILL_MODE_MAP = {
  add_sub_20: { id: '20', label: '20以内加减' },
  fill_blank_20: { id: 'blank', label: '填括号 ( )' },
  add_sub_100: { id: '100', label: '100以内加减' },
  fill_blank_100: { id: 'blank', label: '填括号 ( )' },
  mul_table: { id: 'mul', label: '九九乘法表' },
  div_table: { id: 'div', label: '表内除法' },
  mixed_ops: { id: 'mixed', label: '乘加乘减混合' },
  within_10000: { id: '10000', label: '千以内加减' },
}

const modes = computed(() => {
  const skills = activeCapabilities.value?.math || ['add_sub_20', 'fill_blank_20']
  const list = []
  const seen = new Set()
  for (const s of skills) {
    const m = SKILL_MODE_MAP[s]
    if (m && !seen.has(m.id)) {
      seen.add(m.id)
      list.push(m)
    }
  }
  return list.length ? list : [{ id: '20', label: '20以内加减' }, { id: 'blank', label: '填括号 ( )' }]
})

const mode = ref('20')
const mathInputVal = ref('')
const q = reactive({ mode: 'normal', a: 0, b: 0, op: '+', sum: 0, answer: 0, exprText: '', rawPrompt: '' })
const feedback = reactive({ text: '', cls: '' })
const aid = ref(null)
const shaking = ref(false)
let mathNextTimer = null

// 手写草稿板状态
const showScratch = ref(false)
const scratchCanvas = ref(null)
let drawingScratch = false

function toggleScratch() {
  showScratch.value = !showScratch.value
  if (showScratch.value) nextTick(() => clearScratch())
}

function clearScratch() {
  const c = scratchCanvas.value
  if (!c) return
  const ctx = c.getContext('2d')
  ctx.clearRect(0, 0, c.width, c.height)
}

function scratchPos(e) {
  const c = scratchCanvas.value
  const rect = c.getBoundingClientRect()
  return {
    x: ((e.clientX - rect.left) / rect.width) * c.width,
    y: ((e.clientY - rect.top) / rect.height) * c.height,
  }
}

function onScratchDown(e) {
  const c = scratchCanvas.value
  if (!c) return
  drawingScratch = true
  c.setPointerCapture?.(e.pointerId)
  const ctx = c.getContext('2d')
  const { x, y } = scratchPos(e)
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#1e293b'
  ctx.beginPath()
  ctx.moveTo(x, y)
}

function onScratchMove(e) {
  if (!drawingScratch || !scratchCanvas.value) return
  const ctx = scratchCanvas.value.getContext('2d')
  const { x, y } = scratchPos(e)
  ctx.lineTo(x, y)
  ctx.stroke()
}

function onScratchUp() {
  drawingScratch = false
}

function setMode(id) {
  mode.value = id
  generateQuestion()
}

function setupMathForTerm() {
  mode.value = modes.value[0].id
  generateQuestion()
}

function generateQuestion() {
  mathInputVal.value = ''
  feedback.text = ''
  feedback.cls = ''
  aid.value = null
  let a, b, ans, op
  if (mode.value === '20') {
    op = Math.random() > 0.5 ? '+' : '-'
    if (op === '+') {
      a = Math.floor(Math.random() * 5) + 5
      b = Math.floor(Math.random() * 6) + 4
      ans = a + b
    } else {
      a = Math.floor(Math.random() * 8) + 11
      b = Math.floor(Math.random() * 6) + 4
      if (b >= a) b = a - 3
      ans = a - b
    }
    Object.assign(q, { mode: 'normal', a, b, op, sum: 0, answer: ans, rawPrompt: `${a} ${op} ${b} = ?` })
  } else if (mode.value === '100') {
    op = Math.random() > 0.5 ? '+' : '-'
    if (op === '+') {
      a = Math.floor(Math.random() * 60) + 10
      b = Math.floor(Math.random() * 35) + 5
      ans = a + b
    } else {
      a = Math.floor(Math.random() * 60) + 35
      b = Math.floor(Math.random() * 30) + 5
      ans = a - b
    }
    Object.assign(q, { mode: 'normal', a, b, op, sum: 0, answer: ans, rawPrompt: `${a} ${op} ${b} = ?` })
  } else if (mode.value === 'mul') {
    a = Math.floor(Math.random() * 8) + 2
    b = Math.floor(Math.random() * 8) + 2
    ans = a * b
    Object.assign(q, { mode: 'normal', a, b, op: '×', sum: 0, answer: ans, exprText: '', rawPrompt: `${a} × ${b} = ?` })
  } else if (mode.value === 'div') {
    b = Math.floor(Math.random() * 8) + 2
    ans = Math.floor(Math.random() * 8) + 2
    a = b * ans
    Object.assign(q, { mode: 'normal', a, b, op: '÷', sum: 0, answer: ans, exprText: '', rawPrompt: `${a} ÷ ${b} = ?` })
  } else if (mode.value === 'mixed') {
    a = Math.floor(Math.random() * 8) + 2
    b = Math.floor(Math.random() * 8) + 2
    const c = Math.floor(Math.random() * 15) + 1
    if (Math.random() > 0.45) {
      ans = a * b + c
      Object.assign(q, { mode: 'expr', a, b, op: '×', sum: 0, answer: ans, exprText: `${a} × ${b} + ${c}`, rawPrompt: `${a} × ${b} + ${c} = ?` })
    } else {
      const prod = a * b
      const sub = Math.min(prod - 1, c)
      ans = prod - sub
      Object.assign(q, { mode: 'expr', a, b, op: '×', sum: 0, answer: ans, exprText: `${a} × ${b} - ${sub}`, rawPrompt: `${a} × ${b} - ${sub} = ?` })
    }
  } else if (mode.value === '10000') {
    op = Math.random() > 0.5 ? '+' : '-'
    if (op === '+') {
      a = Math.floor(Math.random() * 500) + 100
      b = Math.floor(Math.random() * 400) + 50
      ans = a + b
    } else {
      a = Math.floor(Math.random() * 500) + 400
      b = Math.floor(Math.random() * 350) + 50
      ans = a - b
    }
    Object.assign(q, { mode: 'normal', a, b, op, sum: 0, answer: ans, exprText: '', rawPrompt: `${a} ${op} ${b} = ?` })
  } else {
    a = Math.floor(Math.random() * 9) + 2
    ans = Math.floor(Math.random() * 9) + 2
    Object.assign(q, { mode: 'blank', a, b: 0, op: '+', sum: a + ans, answer: ans, exprText: '', rawPrompt: `${a} + ( ) = ${a + ans}` })
  }
}

/** 答错时生成凑十法 / 破十法算理图解数据 */
function buildVisualAid(question) {
  if (
    question.mode === 'normal' &&
    question.op === '+' &&
    question.a < 10 &&
    question.b < 10 &&
    question.a + question.b > 10
  ) {
    const need = 10 - question.a
    const rem = question.b - need
    return { type: 'make10', a: question.a, b: question.b, need, rem, answer: question.answer }
  }
  if (
    question.mode === 'normal' &&
    question.op === '-' &&
    question.a > 10 &&
    question.a < 20 &&
    question.a % 10 < question.b
  ) {
    const ones = question.a - 10
    const left = 10 - question.b
    return { type: 'break10', a: question.a, b: question.b, ones, left, answer: question.answer }
  }
  return null
}

function keyInput(n) {
  playClickSfx()
  if (mathInputVal.value.length < 4) mathInputVal.value += n
}

function keyDelete() {
  playClickSfx()
  mathInputVal.value = mathInputVal.value.slice(0, -1)
}

function keySubmit() {
  if (mathInputVal.value === '') return
  if (parseInt(mathInputVal.value, 10) === q.answer) {
    playCorrectSound()
    recordStat('math', true)
    feedback.text = '🎉 答对啦！真棒！+2⭐'
    feedback.cls = 'text-emerald-600'
    rewardStars(2, 'math')
    clearTimeout(mathNextTimer)
    mathNextTimer = setTimeout(generateQuestion, 700)
  } else {
    playWrongSound()
    recordStat('math', false)
    shaking.value = true
    setTimeout(() => (shaking.value = false), 350)
    feedback.text = '💡 再算一算哦，看看下方小帮手！'
    feedback.cls = 'text-rose-500'
    aid.value = buildVisualAid(q)
    const opts = new Set([q.answer])
    while (opts.size < 4) opts.add(Math.max(0, q.answer + Math.floor(Math.random() * 9) - 4))
    addWrongQuestion({
      type: '数学口算',
      prompt: q.rawPrompt,
      answer: String(q.answer),
      options: Array.from(opts)
        .sort(() => Math.random() - 0.5)
        .map(String),
    })
    mathInputVal.value = ''
  }
}

// =========================================================================
// 2. 认识钟表
// =========================================================================
const clockMode = ref('quiz')
const clockHour = ref(3)
const clockMinute = ref(0)
const clockOptions = ref([])
const clockFeedback = reactive({ text: '', cls: '' })
let clockNextTimer = null

const clockMarks = computed(() =>
  Array.from({ length: 12 }, (_, idx) => {
    const i = idx + 1
    const rad = ((i * 30 - 90) * Math.PI) / 180
    return {
      i,
      numX: 110 + 74 * Math.cos(rad),
      numY: 110 + 74 * Math.sin(rad),
      tx1: 110 + 88 * Math.cos(rad),
      ty1: 110 + 88 * Math.sin(rad),
      tx2: 110 + 94 * Math.cos(rad),
      ty2: 110 + 94 * Math.sin(rad),
    }
  })
)

const minuteAngle = computed(() => clockMinute.value * 6)
const hourAngle = computed(() => ((clockHour.value % 12) + clockMinute.value / 60) * 30)

const formatClockText = (h, m) => (m === 0 ? `${h}点整` : `${h}点半`)
const clockFreeText = computed(
  () =>
    `现在是：${formatClockText(clockHour.value, clockMinute.value)} (${String(clockHour.value).padStart(2, '0')}:${String(
      clockMinute.value,
    ).padStart(2, '0')})`,
)

function setClockMode(m) {
  clockMode.value = m
  if (m === 'quiz') generateClockQuiz()
}

function generateClockQuiz() {
  clockFeedback.text = ''
  clockFeedback.cls = ''
  clockHour.value = Math.floor(Math.random() * 12) + 1
  clockMinute.value = Math.random() > 0.5 ? 0 : 30
  const ans = formatClockText(clockHour.value, clockMinute.value)
  const opts = new Set([ans])
  while (opts.size < 4) {
    opts.add(formatClockText(Math.floor(Math.random() * 12) + 1, Math.random() > 0.5 ? 0 : 30))
  }
  clockOptions.value = Array.from(opts).sort(() => Math.random() - 0.5)
}

function answerClock(opt) {
  const ans = formatClockText(clockHour.value, clockMinute.value)
  if (opt === ans) {
    playCorrectSound()
    recordStat('math', true)
    speak(`答对啦，现在是${ans}`)
    clockFeedback.text = '🎉 答对啦！+2⭐'
    clockFeedback.cls = 'text-emerald-600'
    rewardStars(2, 'math')
    clearTimeout(clockNextTimer)
    clockNextTimer = setTimeout(generateClockQuiz, 850)
  } else {
    playWrongSound()
    recordStat('math', false)
    clockFeedback.text = '💡 再看看短针和长针哦'
    clockFeedback.cls = 'text-rose-500'
  }
}

function adjustFreeClock(addMins) {
  const total = clockHour.value * 60 + clockMinute.value + addMins
  clockHour.value = Math.floor(total / 60) % 12 || 12
  clockMinute.value = total % 60
  speak(`现在是${formatClockText(clockHour.value, clockMinute.value)}`)
}

// =========================================================================
// 3. 小步龙小店（收款凑钱 + 顾客找零 + 赚金币解锁新商品）
// =========================================================================
const SHOP_CUSTOMERS = [
  { emoji: '🐻', name: '小熊' },
  { emoji: '🐰', name: '小兔' },
  { emoji: '🐱', name: '小猫' },
  { emoji: '🦆', name: '小鸭' },
  { emoji: '🐼', name: '熊猫' },
  { emoji: '🦊', name: '小狐狸' },
]
const UNLOCKABLE_ITEMS = [
  { emoji: '🧁', name: '草莓蛋糕', priceJiao: 35, unlockCost: 8 },
  { emoji: '🎁', name: '惊喜盲盒', priceJiao: 45, unlockCost: 15 },
  { emoji: '🧸', name: '毛绒小熊', priceJiao: 60, unlockCost: 25 },
]
const SHOP_STORAGE_PREFIX = 'xiaobu_shop_progress_v1'
function shopStorageKey() {
  const cid = store.profile?.childId || 'default'
  return `${SHOP_STORAGE_PREFIX}::${cid}`
}
function loadShopProgress() {
  try {
    const key = shopStorageKey()
    let raw = localStorage.getItem(key)
    // 无损兼容旧版全局 key：仅在默认孩子档案首次读取时迁移
    if (!raw && (store.profile?.childId || 'default') === 'default') {
      raw = localStorage.getItem(SHOP_STORAGE_PREFIX)
    }
    const parsed = raw ? JSON.parse(raw) : null
    return {
      gold: Number(parsed?.gold) || 0,
      customers: Number(parsed?.customers) || 0,
      unlocked: Array.isArray(parsed?.unlocked) ? parsed.unlocked : [],
    }
  } catch {
    return { gold: 0, customers: 0, unlocked: [] }
  }
}
const initShop = loadShopProgress()
const shopMode = ref('pay') // pay | change
const shopGold = ref(initShop.gold)
const shopCustomers = ref(initShop.customers)
const unlockedNames = ref(initShop.unlocked)
const shopCustomer = ref({ ...SHOP_CUSTOMERS[0] })
const marketOrder = ref([{ ...MARKET_ITEMS[0] }])
const marketTotalJiao = computed(() => marketOrder.value.reduce((sum, it) => sum + it.priceJiao, 0))
const customerPaidJiao = ref(50)
const paidJiao = ref(0)
const coins = ref([])
const marketFeedback = reactive({ text: '', cls: '' })
let marketNextTimer = null

const shopCatalog = computed(() => [
  ...MARKET_ITEMS,
  ...UNLOCKABLE_ITEMS.filter((it) => unlockedNames.value.includes(it.name)),
])

function saveShopProgress() {
  try {
    localStorage.setItem(
      shopStorageKey(),
      JSON.stringify({
        gold: shopGold.value,
        customers: shopCustomers.value,
        unlocked: unlockedNames.value,
      }),
    )
  } catch {
    // ignore storage errors
  }
}

watch(
  () => store.profile?.childId,
  () => {
    const next = loadShopProgress()
    shopGold.value = next.gold
    shopCustomers.value = next.customers
    unlockedNames.value = next.unlocked
  },
)

const formatJiao = (j) => {
  const y = Math.floor(j / 10)
  const r = j % 10
  return y && r ? `${y}元${r}角` : y ? `${y}元` : `${r}角`
}

function setShopMode(next) {
  shopMode.value = next
  nextMarketItem()
}

function unlockShopItem(item) {
  if (unlockedNames.value.includes(item.name)) return
  if (shopGold.value < item.unlockCost) {
    marketFeedback.text = `💡 解锁「${item.name}」还需要 ${item.unlockCost - shopGold.value} 金币`
    marketFeedback.cls = 'text-amber-700'
    return
  }
  shopGold.value -= item.unlockCost
  unlockedNames.value = [...unlockedNames.value, item.name]
  saveShopProgress()
  playCelebrateSound()
  marketFeedback.text = `🎉 解锁新商品：${item.emoji} ${item.name}！`
  marketFeedback.cls = 'text-emerald-600'
}

function speakShopOrder() {
  const names = marketOrder.value.map((it) => it.name).join('和')
  if (shopMode.value === 'change') {
    speak(`${shopCustomer.value.name}买了${names}，一共${formatJiao(marketTotalJiao.value)}，付了${formatJiao(customerPaidJiao.value)}，要找多少钱呢？`)
  } else {
    speak(`${shopCustomer.value.name}想买${names}，一共${formatJiao(marketTotalJiao.value)}`)
  }
}

function nextMarketItem() {
  shopCustomer.value = { ...SHOP_CUSTOMERS[Math.floor(Math.random() * SHOP_CUSTOMERS.length)] }
  const pool = shopCatalog.value
  const count = shopMode.value === 'pay' && shopCustomers.value >= 1 && Math.random() > 0.4 ? 2 : 1
  const picks = []
  for (let i = 0; i < count; i++) {
    picks.push({ ...pool[Math.floor(Math.random() * pool.length)] })
  }
  marketOrder.value = picks
  const total = picks.reduce((sum, it) => sum + it.priceJiao, 0)
  // 找零模式：顾客付一张更大的整钱（2元 / 5元 / 10元）
  const billChoices = [20, 50, 100].filter((b) => b > total)
  customerPaidJiao.value = billChoices.length ? billChoices[0] : Math.ceil((total + 10) / 10) * 10
  paidJiao.value = 0
  coins.value = []
  marketFeedback.text = ''
  marketFeedback.cls = ''
}

function addMoney(j) {
  playClickSfx()
  paidJiao.value += j
  coins.value.push(j)
}

function removeCoinAt(idx) {
  if (idx < 0 || idx >= coins.value.length) return
  playClickSfx()
  const [removed] = coins.value.splice(idx, 1)
  paidJiao.value = Math.max(0, paidJiao.value - removed)
}

function clearMoney() {
  paidJiao.value = 0
  coins.value = []
  marketFeedback.text = ''
}

function payMarket() {
  const target =
    shopMode.value === 'change'
      ? Math.max(0, customerPaidJiao.value - marketTotalJiao.value)
      : marketTotalJiao.value
  if (paidJiao.value === target) {
    const earnedGold = shopMode.value === 'change' ? 6 : marketOrder.value.length >= 2 ? 5 : 3
    shopGold.value += earnedGold
    shopCustomers.value += 1
    saveShopProgress()
    playCashRegisterSound()
    recordStat('math', true)
    const names = marketOrder.value.map((it) => it.name).join('和')
    speak(
      shopMode.value === 'change'
        ? `找零正好！应找${formatJiao(target)}`
        : `结账成功！${shopCustomer.value.name}开心地拿走了${names}`,
    )
    marketFeedback.text = `🎉 ${shopMode.value === 'change' ? '找零正好' : '结账成功'}！赚到 +${earnedGold} 金币、+2⭐`
    marketFeedback.cls = 'text-emerald-600'
    rewardStars(2, 'math')
    clearTimeout(marketNextTimer)
    marketNextTimer = setTimeout(nextMarketItem, 1100)
  } else {
    playWrongSound()
    recordStat('math', false)
    const diff = Math.abs(target - paidJiao.value)
    marketFeedback.text =
      paidJiao.value < target ? `💡 还差 ${formatJiao(diff)} 哦！` : `💡 多了 ${formatJiao(diff)}，点钱币退回吧！`
    marketFeedback.cls = 'text-rose-500'
  }
}

// =========================================================================
// 学期切换时重置全部数学子模块
// =========================================================================
function resetAll() {
  setupMathForTerm()
  generateClockQuiz()
  nextMarketItem()
}

watch(
  () => store.profile?.gradeTerm,
  () => resetAll(),
)

// =========================================================================
// 4. 60秒闪电口算冲刺
// =========================================================================
const sprintState = ref('idle') // idle | running | done
const sprintTime = ref(60)
const sprintScore = ref(0)
const sprintCombo = ref(0)
const sprintMaxCombo = ref(0)
const sprintReward = ref(0)
const sprintFeedback = ref('')
const sprintFeedbackCls = ref('')
const sprintQ = reactive({ prompt: '', answer: 0, options: [] })
const sprintBest = computed(() => store.profile?.counters?.mathSprintBest || 0)
let sprintTimer = null

function genSprintQuestion() {
  const caps = activeCapabilities.value?.math || ['add_sub_20']
  let a, b, ans, op
  if (caps.includes('div_table') && Math.random() < 0.35) {
    b = Math.floor(Math.random() * 8) + 2
    ans = Math.floor(Math.random() * 8) + 2
    a = b * ans
    op = '÷'
  } else if (caps.includes('mul_table') && Math.random() < 0.5) {
    a = Math.floor(Math.random() * 8) + 2
    b = Math.floor(Math.random() * 8) + 2
    ans = a * b
    op = '×'
  } else {
    const max = caps.includes('add_sub_100') || caps.includes('within_10000') ? 99 : 20
    if (Math.random() > 0.45) {
      a = Math.floor(Math.random() * (max - 2)) + 1
      b = Math.floor(Math.random() * (max - a)) + 1
      ans = a + b
      op = '+'
    } else {
      a = Math.floor(Math.random() * (max - 2)) + 3
      b = Math.floor(Math.random() * (a - 1)) + 1
      ans = a - b
      op = '-'
    }
  }
  const opts = new Set([ans])
  let guard = 0
  while (opts.size < 4 && guard++ < 40) {
    const delta = Math.floor(Math.random() * 11) - 5
    if (delta !== 0 && ans + delta >= 0) opts.add(ans + delta)
  }
  sprintQ.prompt = `${a} ${op} ${b} = ?`
  sprintQ.answer = ans
  sprintQ.options = [...opts].sort(() => Math.random() - 0.5)
}

function startSprint() {
  clearInterval(sprintTimer)
  sprintState.value = 'running'
  sprintTime.value = 60
  sprintScore.value = 0
  sprintCombo.value = 0
  sprintMaxCombo.value = 0
  sprintReward.value = 0
  sprintFeedback.value = ''
  genSprintQuestion()
  sprintTimer = setInterval(() => {
    sprintTime.value--
    if (sprintTime.value <= 0) {
      finishSprint()
    }
  }, 1000)
}

function answerSprint(opt) {
  if (sprintState.value !== 'running') return
  if (opt === sprintQ.answer) {
    sprintScore.value++
    sprintCombo.value++
    if (sprintCombo.value > sprintMaxCombo.value) sprintMaxCombo.value = sprintCombo.value
    playComboSound(sprintCombo.value)
    recordStat('math', true)
    sprintFeedback.value = '⚡ 漂亮！'
    sprintFeedbackCls.value = 'text-emerald-600'
    genSprintQuestion()
  } else {
    sprintCombo.value = 0
    playWrongSound()
    recordStat('math', false)
    sprintFeedback.value = `💡 正确答案是 ${sprintQ.answer}`
    sprintFeedbackCls.value = 'text-rose-500'
    genSprintQuestion()
  }
}

function finishSprint() {
  clearInterval(sprintTimer)
  sprintState.value = 'done'
  const stars = Math.min(8, Math.max(sprintScore.value > 0 ? 1 : 0, Math.floor(sprintScore.value / 2)))
  sprintReward.value = stars
  if (stars > 0) rewardStars(stars, 'math')
  if (store.profile) {
    if (!store.profile.counters) store.profile.counters = {}
    if (sprintScore.value > (store.profile.counters.mathSprintBest || 0)) {
      store.profile.counters.mathSprintBest = sprintScore.value
      saveProfile()
    }
  }
  if (sprintScore.value >= 10) {
    playCelebrateSound()
    launchConfetti()
  }
}

onMounted(() => {
  resetAll()
})

onBeforeUnmount(() => {
  clearTimeout(mathNextTimer)
  clearInterval(sprintTimer)
})
</script>
```

## File: components/MathPaperModule.vue
```vue
<template>
  <section class="space-y-4">
    <!-- 根目录级参数化矢量图标库 -->
    <SpriteDefs />

    <!-- ==================== 视图 A：单元 / 模拟卷选择首页 ==================== -->
    <template v-if="phase === 'lobby'">
      <div class="bg-gradient-to-r from-indigo-50 via-sky-50 to-amber-50 border-3 border-indigo-200 rounded-3xl p-4 sm:p-5 space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div class="text-xs font-extrabold text-indigo-600">人教版小学数学（1~6 年级全册）· 平板触控专属</div>
            <h3 class="text-lg sm:text-xl font-extrabold text-indigo-950 mt-0.5">📝 交互试卷 · {{ currentTermLabel }}</h3>
            <p class="text-xs font-bold text-stone-500 mt-1">
              {{ selectedTerm === 'g1_s1' ? '参数化精确图形 · 自动拼音标注 · 点击小喇叭读题 · 内置大按键键盘不遮挡' : '按人教版真实单元出题 · 分步解析 · 内置大按键键盘支持小数与负数' }}
            </p>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button
              v-if="selectedTerm === 'g1_s1'"
              type="button"
              class="btn-bounce px-3 py-2 rounded-xl text-xs font-extrabold border-2"
              :class="showRuby ? 'bg-indigo-500 text-white border-indigo-500' : 'bg-white text-indigo-700 border-indigo-200'"
              @click="showRuby = !showRuby"
            >
              {{ showRuby ? '🔤 拼音开' : '🔤 拼音关' }}
            </button>
          </div>
        </div>

        <!-- 1~6 年级上下册切换栏 -->
        <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            v-for="t in ALL_PAPER_TERMS"
            :key="t.id"
            type="button"
            class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition"
            :class="selectedTerm === t.id ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs' : 'bg-white/90 text-stone-600 border-indigo-100 hover:border-indigo-300'"
            @click="selectedTerm = t.id"
          >
            {{ t.label }}
          </button>
        </div>
      </div>

      <!-- 综合模拟卷 + 我的错题本 -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          v-for="m in activeModes"
          :key="m.id"
          type="button"
          class="btn-bounce text-left bg-white border-3 border-amber-300 rounded-3xl p-4 shadow-sm hover:border-amber-400 flex items-center gap-3"
          @click="startPaper(m.id)"
        >
          <div class="w-12 h-12 rounded-2xl bg-amber-50 border-2 border-amber-200 flex items-center justify-center text-2xl shrink-0">
            {{ m.icon }}
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between gap-1">
              <span class="font-extrabold text-amber-950 text-sm sm:text-base truncate">{{ m.title }}</span>
              <span v-if="masteryOf(m.id).attempts" class="text-[11px] font-extrabold text-amber-600 shrink-0">
                {{ '⭐'.repeat(masteryOf(m.id).bestStars || 0) || '已练' }}
              </span>
            </div>
            <div class="text-[11px] font-bold text-stone-500 mt-0.5 truncate">{{ m.desc }}</div>
            <div v-if="masteryOf(m.id).attempts" class="text-[10px] font-bold text-emerald-600 mt-0.5">
              最高 {{ masteryOf(m.id).bestPct }}% · 已练 {{ masteryOf(m.id).attempts }} 次
            </div>
          </div>
        </button>

        <button
          type="button"
          class="btn-bounce text-left bg-white border-3 border-rose-200 rounded-3xl p-4 shadow-sm hover:border-rose-300 flex items-center gap-3"
          @click="openMistakeVault"
        >
          <div class="w-12 h-12 rounded-2xl bg-rose-50 border-2 border-rose-200 flex items-center justify-center text-2xl shrink-0">
            👾
          </div>
          <div class="flex-1 min-w-0">
            <div class="font-extrabold text-rose-900 text-sm sm:text-base">我的错题本</div>
            <div class="text-[11px] font-bold text-stone-500 mt-0.5">
              {{ paperMistakeCount > 0 ? `共有 ${paperMistakeCount} 道错题待消灭` : '暂无错题，保持很棒！' }}
            </div>
          </div>
        </button>
      </div>

      <!-- 单元专项练习 -->
      <div class="space-y-2">
        <h4 class="font-extrabold text-stone-700 text-sm px-1">{{ currentTermLabel }} · 按单元专项练习</h4>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <button
            v-for="u in activeUnits"
            :key="u.id"
            type="button"
            class="btn-bounce text-left bg-white border-2 border-stone-200 hover:border-indigo-300 rounded-2xl p-3.5 shadow-2xs flex flex-col justify-between gap-2"
            @click="startPaper(u.id)"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="flex items-center gap-2 min-w-0">
                <span class="text-2xl shrink-0">{{ u.icon }}</span>
                <div class="min-w-0">
                  <div class="text-[10px] font-extrabold text-stone-400">第 {{ u.unit }} 单元</div>
                  <div class="text-sm font-extrabold text-stone-800 truncate">{{ u.title }}</div>
                </div>
              </div>
              <span v-if="masteryOf(u.id).bestStars" class="text-xs shrink-0">
                {{ '⭐'.repeat(masteryOf(u.id).bestStars) }}
              </span>
            </div>
            <div class="text-[11px] font-bold text-stone-500 leading-snug">{{ u.desc }}</div>
            <div class="h-1.5 bg-stone-100 rounded-full overflow-hidden">
              <div
                class="h-full bg-emerald-400 rounded-full transition-all"
                :style="{ width: (masteryOf(u.id).bestPct || 0) + '%' }"
              ></div>
            </div>
          </button>
        </div>
      </div>
    </template>

    <!-- ==================== 视图 B：单题聚焦做题流 ==================== -->
    <template v-else-if="phase === 'quiz' && currentQ">
      <!-- 顶部导航条 -->
      <div class="bg-white border-2 border-indigo-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0">
          <button
            type="button"
            class="btn-bounce px-3 py-1.5 rounded-xl bg-stone-100 text-stone-700 text-xs font-extrabold shrink-0"
            @click="phase = 'lobby'"
          >
            ← 返回
          </button>
          <span class="font-extrabold text-indigo-900 text-sm truncate">{{ paperTitle }}</span>
        </div>
        <div class="flex items-center gap-1.5">
          <button
            type="button"
            class="btn-bounce px-2.5 py-1.5 rounded-xl text-xs font-bold border"
            :class="showRuby ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 'bg-stone-50 text-stone-500 border-stone-200'"
            @click="showRuby = !showRuby"
          >
            {{ showRuby ? '拼音开' : '拼音关' }}
          </button>
          <button
            type="button"
            class="btn-bounce px-3.5 py-1.5 rounded-xl bg-emerald-500 text-white text-xs font-extrabold shadow-xs"
            @click="submitPaper"
          >
            交卷 ✓
          </button>
        </div>
      </div>

      <!-- 题号胶囊导航 -->
      <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <button
          v-for="(qItem, idx) in questions"
          :key="qItem.id"
          type="button"
          class="btn-bounce shrink-0 min-w-[44px] h-11 rounded-xl font-extrabold text-sm border-2 transition"
          :class="navCapsuleClass(idx)"
          @click="goTo(idx)"
        >
          {{ idx + 1 }}
        </button>
      </div>

      <!-- 单题卡片 -->
      <div class="bg-white border-4 border-indigo-200 rounded-3xl p-4 sm:p-6 shadow-sm space-y-5">
        <!-- 题干与小喇叭朗读 -->
        <div class="flex items-start gap-3">
          <button
            type="button"
            class="btn-bounce w-12 h-12 rounded-2xl bg-indigo-100 border-2 border-indigo-200 flex items-center justify-center text-2xl shrink-0"
            title="点击朗读题目"
            @click="readCurrentQuestion"
          >
            🔊
          </button>
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-2 text-[11px] font-extrabold text-indigo-500">
              <span>第 {{ currentIndex + 1 }} / {{ questions.length }} 题</span>
              <span class="bg-indigo-50 px-2 py-0.5 rounded-full">第{{ currentQ.unit }}单元</span>
            </div>
            <h4 class="text-lg sm:text-xl font-extrabold text-stone-800 mt-1">
              <RubyText v-if="showRuby" :text="currentQ.title" />
              <span v-else>{{ currentQ.title }}</span>
            </h4>
          </div>
        </div>

        <!-- 参数化图形展示区 -->
        <div v-if="currentQ.visual" class="bg-[#FAF6ED] border-2 border-amber-100 rounded-2xl p-3 sm:p-4">
          <BraceEquationSVG
            v-if="currentQ.visual.component === 'BraceEquationSVG'"
            v-bind="currentQ.visual.props"
          />
          <ClockSVG
            v-else-if="currentQ.visual.component === 'ClockSVG'"
            v-bind="currentQ.visual.props"
          />
          <CounterSVG
            v-else-if="currentQ.visual.component === 'CounterSVG'"
            v-bind="currentQ.visual.props"
          />
          <NumberBondSVG
            v-else-if="currentQ.visual.component === 'NumberBondSVG'"
            v-bind="currentQ.visual.props"
            :slot-values="getCurrentSlots()"
          />
          <IsometricCubesSVG
            v-else-if="currentQ.visual.component === 'IsometricCubesSVG'"
            v-bind="currentQ.visual.props"
          />
          <SceneVisuals
            v-else
            :component="currentQ.visual.component"
            :props-data="currentQ.visual.props"
          />
        </div>

        <!-- ==================== 交互区（按 kind 切换） ==================== -->
        <!-- 1. 槽位填空（内置大键盘输入，绝不唤起系统软键盘） -->
        <div v-if="currentQ.interaction.kind === 'slots'" class="space-y-4">
          <div class="flex flex-wrap items-center justify-center gap-2.5">
            <template v-for="(slot, sIdx) in currentQ.interaction.slots" :key="slot.id">
              <span
                v-if="slot.fixedValue !== undefined"
                class="text-2xl sm:text-3xl font-extrabold text-stone-700 px-1.5"
              >
                {{ slot.fixedValue }}
              </span>
              <div v-else class="flex flex-col items-center gap-1">
                <span v-if="currentQ.interaction.slotLabels?.[sIdx]" class="text-[11px] font-bold text-stone-500">
                  {{ currentQ.interaction.slotLabels[sIdx] }}
                </span>
                <button
                  type="button"
                  class="btn-bounce min-w-[60px] h-14 px-3 rounded-2xl border-3 text-2xl font-extrabold transition tabular-nums"
                  :class="
                    activeSlotIdx === sIdx
                      ? 'bg-amber-100 border-amber-500 text-amber-900 scale-105 shadow-sm'
                      : 'bg-sky-50 border-sky-300 text-sky-900'
                  "
                  @click="activeSlotIdx = sIdx"
                >
                  {{ getCurrentSlots()[sIdx] || (slot.placeholder || '?') }}
                </button>
              </div>
            </template>
            <span v-if="currentQ.interaction.unitSuffix" class="text-lg font-extrabold text-stone-500">
              （{{ currentQ.interaction.unitSuffix }}）
            </span>
          </div>

          <MathKeypad
            :keyboard-type="currentQ.interaction.keyboardType || 'digits'"
            @input="onKeypadInput"
            @backspace="onKeypadBackspace"
            @clear="onKeypadClear"
            @next-slot="focusNextSlot"
          />
        </div>

        <!-- 2. 大圆角选择题 -->
        <div v-else-if="currentQ.interaction.kind === 'choice'" class="grid grid-cols-2 gap-3 max-w-md mx-auto">
          <button
            v-for="opt in currentQ.interaction.options"
            :key="opt.value"
            type="button"
            class="btn-bounce min-h-[64px] px-4 py-3 rounded-2xl border-3 text-xl font-extrabold transition"
            :class="
              answers[currentQ.id] === opt.value
                ? 'bg-indigo-500 border-indigo-600 text-white shadow-sm scale-[1.02]'
                : 'bg-stone-50 border-stone-200 text-stone-800 hover:border-indigo-300'
            "
            @click="setAnswer(opt.value)"
          >
            {{ opt.label }}
          </button>
        </div>

        <!-- 3. 点击配对连线题 -->
        <MatchPairsBoard
          v-else-if="currentQ.interaction.kind === 'match_pairs'"
          :left-items="currentQ.interaction.leftItems"
          :right-items="currentQ.interaction.rightItems"
          :model-value="Array.isArray(answers[currentQ.id]) ? answers[currentQ.id] : []"
          @update:model-value="setAnswer($event)"
        />

        <!-- 4. 画一画（+ 添一个 / - 减一个） -->
        <div v-else-if="currentQ.interaction.kind === 'draw_count'" class="space-y-4 max-w-md mx-auto text-center">
          <div class="bg-emerald-50/70 border-2 border-emerald-200 rounded-2xl p-4 min-h-[84px] flex items-center justify-center flex-wrap gap-2">
            <svg
              v-for="i in drawCurrentCount"
              :key="i"
              viewBox="0 0 40 40"
              class="w-10 h-10 animate-pop"
            >
              <use :href="`#mp-icon-${currentQ.interaction.shape}`" />
            </svg>
            <span v-if="drawCurrentCount === 0" class="text-xs font-bold text-stone-400">还没有画，点下面「添一个」</span>
          </div>
          <div class="flex items-center justify-center gap-4">
            <button
              type="button"
              class="btn-bounce h-14 px-6 rounded-2xl bg-white border-2 border-stone-300 text-base font-extrabold text-stone-700"
              @click="updateDrawCount(-1)"
            >
              − 减一个
            </button>
            <span class="text-2xl font-extrabold text-emerald-800 tabular-nums min-w-[40px]">{{ drawCurrentCount }}</span>
            <button
              type="button"
              class="btn-bounce h-14 px-6 rounded-2xl bg-emerald-500 text-white text-base font-extrabold shadow-xs"
              @click="updateDrawCount(1)"
            >
              ＋ 添一个
            </button>
          </div>
        </div>

        <!-- 5. 涂一涂 / 圈一圈（几和第几） -->
        <div v-else-if="currentQ.interaction.kind === 'paint_ordinal'" class="space-y-3 max-w-md mx-auto text-center">
          <div class="flex items-center justify-center gap-3 flex-wrap bg-amber-50/60 border-2 border-amber-200 rounded-2xl p-4">
            <button
              v-for="idx in currentQ.interaction.count"
              :key="idx"
              type="button"
              class="btn-bounce w-14 h-14 rounded-2xl border-3 flex items-center justify-center transition"
              :class="
                String(answers[currentQ.id]) === String(idx - 1)
                  ? 'bg-amber-300 border-amber-500 scale-110 shadow-sm'
                  : 'bg-white border-stone-200 opacity-50 hover:opacity-80'
              "
              @click="setAnswer(String(idx - 1))"
            >
              <svg viewBox="0 0 40 40" class="w-10 h-10">
                <use :href="`#mp-icon-${currentQ.interaction.asset || 'star'}`" />
              </svg>
            </button>
          </div>
          <div class="flex justify-between text-[11px] font-bold text-stone-400 px-2">
            <span>← 左边</span>
            <span class="text-stone-500">从{{ currentQ.interaction.direction === 'left' ? '左' : '右' }}边数，点选那一颗</span>
            <span>右边 →</span>
          </div>
        </div>

        <!-- 6. 计数器拨珠 -->
        <div v-else-if="currentQ.interaction.kind === 'counter_build'" class="max-w-md mx-auto">
          <CounterSVG
            :tens="getCounterVal()[0]"
            :ones="getCounterVal()[1]"
            :interactive="true"
            @update:tens="setCounterVal($event, getCounterVal()[1])"
            @update:ones="setCounterVal(getCounterVal()[0], $event)"
          />
        </div>

        <!-- 上一题 / 下一题 -->
        <div class="flex items-center justify-between gap-3 pt-2 border-t border-stone-100">
          <button
            type="button"
            class="btn-bounce px-5 h-12 rounded-2xl bg-stone-100 text-stone-700 font-extrabold text-sm disabled:opacity-40"
            :disabled="currentIndex === 0"
            @click="goTo(currentIndex - 1)"
          >
            ← 上一题
          </button>
          <button
            v-if="currentIndex < questions.length - 1"
            type="button"
            class="btn-bounce px-6 h-12 rounded-2xl bg-indigo-500 text-white font-extrabold text-sm shadow-xs"
            @click="goTo(currentIndex + 1)"
          >
            下一题 →
          </button>
          <button
            v-else
            type="button"
            class="btn-bounce px-6 h-12 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm shadow-xs"
            @click="submitPaper"
          >
            完成并交卷 🎉
          </button>
        </div>
      </div>
    </template>

    <!-- ==================== 视图 C：交卷结算与错题解析 ==================== -->
    <template v-else-if="phase === 'result'">
      <div class="bg-white border-4 border-amber-300 rounded-3xl p-5 sm:p-6 text-center space-y-3 shadow-sm">
        <div class="text-5xl">{{ resultStars >= 2 ? '🎉' : '💪' }}</div>
        <h3 class="text-2xl font-extrabold text-stone-800">{{ paperTitle }} · 成绩单</h3>
        <div class="text-4xl font-extrabold text-amber-500 tracking-wider">
          {{ '⭐'.repeat(resultStars) }}{{ '☆'.repeat(3 - resultStars) }}
        </div>
        <div class="flex items-center justify-center gap-4 text-sm font-extrabold">
          <span class="bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 rounded-full">
            答对 {{ resultCorrect }} / {{ questions.length }} 题
          </span>
          <span class="bg-amber-50 text-amber-700 border border-amber-200 px-3 py-1 rounded-full">
            {{ resultPct }} 分
          </span>
          <span v-if="resultReward > 0" class="bg-indigo-50 text-indigo-700 border border-indigo-200 px-3 py-1 rounded-full">
            奖励 +{{ resultReward }}⭐
          </span>
        </div>
        <p class="text-sm font-bold text-stone-500">{{ resultMessage }}</p>
        <div class="flex flex-wrap justify-center gap-2.5 pt-2">
          <button
            v-if="wrongQuestionsList.length"
            type="button"
            class="btn-bounce px-5 h-12 rounded-2xl bg-rose-500 text-white font-extrabold text-sm shadow-xs"
            @click="retryWrongOnly"
          >
            🔁 只重做错题（{{ wrongQuestionsList.length }}）
          </button>
          <button
            type="button"
            class="btn-bounce px-5 h-12 rounded-2xl bg-indigo-500 text-white font-extrabold text-sm shadow-xs"
            @click="startPaper(currentModeId)"
          >
            🔄 再来一套新题
          </button>
          <button
            type="button"
            class="btn-bounce px-5 h-12 rounded-2xl bg-stone-100 text-stone-700 font-extrabold text-sm"
            @click="phase = 'lobby'"
          >
            返回选题
          </button>
        </div>
      </div>

      <!-- 逐题解析（支持切换“只看错题” + 作答对比） -->
      <div class="flex items-center justify-between px-1">
        <span class="text-sm font-extrabold text-stone-700">
          逐题解析（{{ onlyWrongReview ? `错题 ${wrongQuestionsList.length}` : `全部 ${resultDetails.length}` }}）
        </span>
        <button
          v-if="wrongQuestionsList.length"
          type="button"
          class="btn-bounce px-3 py-1.5 rounded-xl text-xs font-extrabold border-2"
          :class="onlyWrongReview ? 'bg-rose-500 text-white border-rose-500' : 'bg-white text-rose-600 border-rose-200'"
          @click="onlyWrongReview = !onlyWrongReview"
        >
          {{ onlyWrongReview ? '显示全部' : '只看错题' }}
        </button>
      </div>
      <div class="space-y-2.5">
        <div
          v-for="(r, idx) in filteredResultDetails"
          :key="r.q.id"
          class="bg-white rounded-2xl border-2 p-4 space-y-2"
          :class="r.ok ? 'border-emerald-200' : 'border-rose-200'"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="font-extrabold text-sm text-stone-800">
              <span class="mr-1.5">{{ r.ok ? '✅' : '❌' }}</span>
              <span>第 {{ r.index + 1 }} 题：{{ r.q.title }}</span>
            </div>
            <span
              class="shrink-0 text-[11px] font-extrabold px-2 py-0.5 rounded-full"
              :class="r.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'"
            >
              {{ r.ok ? '答对啦' : '再看看' }}
            </span>
          </div>
          <div v-if="!r.ok" class="flex flex-wrap gap-2 text-xs font-bold">
            <span class="bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-1 rounded-lg">
              你的作答：{{ formatUserAnswer(r.q, r.userVal) }}
            </span>
            <span class="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded-lg">
              正确答案：{{ formatCorrectAnswer(r.q) }}
            </span>
          </div>
          <div class="text-xs font-bold text-stone-600 bg-stone-50 border border-stone-100 rounded-xl px-3 py-2 leading-relaxed">
            💡 {{ r.q.explanation }}
          </div>
        </div>
      </div>
    </template>
  </section>
</template>

<script setup>
import { ref, reactive, computed, watch } from 'vue'
import SpriteDefs from './math-paper/SpriteDefs.vue'
import RubyText from './math-paper/RubyText.vue'
import ClockSVG from './math-paper/ClockSVG.vue'
import BraceEquationSVG from './math-paper/BraceEquationSVG.vue'
import CounterSVG from './math-paper/CounterSVG.vue'
import NumberBondSVG from './math-paper/NumberBondSVG.vue'
import IsometricCubesSVG from './math-paper/IsometricCubesSVG.vue'
import SceneVisuals from './math-paper/SceneVisuals.vue'
import MathKeypad from './math-paper/MathKeypad.vue'
import MatchPairsBoard from './math-paper/MatchPairsBoard.vue'
import {
  PAPER_UNITS,
  PAPER_MODES,
  generatePaper,
  gradeQuestion,
  formatPaperStarRating,
  formatUserAnswer,
  formatCorrectAnswer,
} from '../utils/mathPaper.js'
import {
  ALL_PAPER_TERMS,
  getHigherTermUnits,
  getHigherTermModes,
  generateHigherPaper,
} from '../utils/mathPaperHigher.js'
import {
  store,
  recordStat,
  rewardStars,
  addWrongQuestion,
  recordMathPaperResult,
  rewardPetFromActivity,
} from '../store/app.js'
import { launchConfetti, showToast, switchTab } from '../store/ui.js'
import { speak, playClickSfx, playCelebrateSound, playCorrectSound, playWrongSound } from '../utils/audio.js'

const phase = ref('lobby') // lobby | quiz | result
const initialTerm = ALL_PAPER_TERMS.some((t) => t.id === store.profile?.gradeTerm) ? store.profile.gradeTerm : 'g1_s1'
const selectedTerm = ref(initialTerm)
watch(
  () => store.profile?.gradeTerm,
  (nextTerm) => {
    if (phase.value === 'lobby' && nextTerm && ALL_PAPER_TERMS.some((t) => t.id === nextTerm)) {
      selectedTerm.value = nextTerm
    }
  },
)
const showRuby = ref(true)
const currentModeId = ref('u1')

const currentTermLabel = computed(() => ALL_PAPER_TERMS.find((t) => t.id === selectedTerm.value)?.label || '一年级上')
const activeUnits = computed(() =>
  selectedTerm.value === 'g1_s1' ? PAPER_UNITS : getHigherTermUnits(selectedTerm.value),
)
const activeModes = computed(() =>
  selectedTerm.value === 'g1_s1' ? PAPER_MODES : getHigherTermModes(selectedTerm.value),
)
const paperTitle = ref('')
const paperAttemptId = ref('')
const questions = ref([])
const currentIndex = ref(0)
const answers = reactive({})
const activeSlotIdx = ref(0)
const resultDetails = ref([])
const resultReward = ref(0)
const onlyWrongReview = ref(false)

const currentQ = computed(() => questions.value[currentIndex.value] || null)

const paperMistakeCount = computed(() =>
  (store.profile?.wrongQuestions || []).filter((q) => q.subject === 'math').length,
)

const filteredResultDetails = computed(() => {
  const withIdx = resultDetails.value.map((d, index) => ({ ...d, index }))
  return onlyWrongReview.value ? withIdx.filter((d) => !d.ok) : withIdx
})

function openMistakeVault() {
  switchTab('vault', 'monsters')
}

const resultCorrect = computed(() => resultDetails.value.filter((d) => d.ok).length)
const resultPct = computed(() =>
  questions.value.length ? Math.round((resultCorrect.value / questions.value.length) * 100) : 0,
)
const resultStars = computed(() => formatPaperStarRating(questions.value.length ? resultCorrect.value / questions.value.length : 0))
const wrongQuestionsList = computed(() => resultDetails.value.filter((d) => !d.ok).map((d) => d.q))

const resultMessage = computed(() => {
  if (resultStars.value === 3) return '太厉害了！全盘思路清晰，继续保持！'
  if (resultStars.value === 2) return '很棒的进步！看看下面几道解析就满分啦！'
  if (resultStars.value === 1) return '敢于动手挑战就很赞，再试一次会更好！'
  return '没关系，先听听小喇叭讲解，我们一起再练一次！'
})

function masteryOf(modeId) {
  return store.profile?.mathPaperMastery?.[modeId] || { bestPct: 0, bestStars: 0, attempts: 0 }
}

function initQuestionAnswer(q) {
  if (!q) return
  if (q.interaction.kind === 'slots') {
    answers[q.id] = q.interaction.slots.map((s) => (s.fixedValue !== undefined ? s.fixedValue : ''))
  } else if (q.interaction.kind === 'draw_count') {
    answers[q.id] = String(q.interaction.initialCount ?? 0)
  } else if (q.interaction.kind === 'counter_build') {
    answers[q.id] = [1, 0]
  } else if (q.interaction.kind === 'match_pairs') {
    answers[q.id] = []
  } else {
    answers[q.id] = ''
  }
}

function focusFirstEditableSlot(q) {
  if (!q || q.interaction.kind !== 'slots') return
  const idx = q.interaction.slots.findIndex((s) => s.fixedValue === undefined)
  activeSlotIdx.value = idx >= 0 ? idx : 0
}

function startPaper(modeId) {
  playClickSfx()
  const paper = selectedTerm.value === 'g1_s1'
    ? generatePaper(modeId)
    : generateHigherPaper(selectedTerm.value, modeId)
  currentModeId.value = modeId
  paperTitle.value = paper.title
  paperAttemptId.value = `${modeId}_${Date.now()}`
  questions.value = paper.questions
  for (const k of Object.keys(answers)) delete answers[k]
  for (const q of paper.questions) initQuestionAnswer(q)
  currentIndex.value = 0
  focusFirstEditableSlot(paper.questions[0])
  phase.value = 'quiz'
}

function retryWrongOnly() {
  const list = wrongQuestionsList.value
  if (!list.length) return
  questions.value = list
  paperAttemptId.value = `${currentModeId.value}_retry_${Date.now()}`
  for (const k of Object.keys(answers)) delete answers[k]
  for (const q of list) initQuestionAnswer(q)
  currentIndex.value = 0
  focusFirstEditableSlot(list[0])
  phase.value = 'quiz'
}

function goTo(idx) {
  if (idx < 0 || idx >= questions.value.length) return
  currentIndex.value = idx
  focusFirstEditableSlot(questions.value[idx])
}

function isAnswered(q) {
  const v = answers[q.id]
  if (q.interaction.kind === 'slots') {
    return q.interaction.slots.every((s, i) => s.fixedValue !== undefined || (Array.isArray(v) && v[i] !== ''))
  }
  if (q.interaction.kind === 'match_pairs') {
    return Array.isArray(v) && v.length === q.interaction.leftItems.length
  }
  if (q.interaction.kind === 'counter_build') {
    return Array.isArray(v) && (v[0] > 0 || v[1] > 0)
  }
  return v !== '' && v !== undefined
}

function navCapsuleClass(idx) {
  const q = questions.value[idx]
  if (idx === currentIndex.value) return 'bg-indigo-500 text-white border-indigo-600 shadow-xs'
  if (q && isAnswered(q)) return 'bg-emerald-50 text-emerald-700 border-emerald-300'
  return 'bg-white text-stone-500 border-stone-200'
}

function readCurrentQuestion() {
  if (!currentQ.value) return
  speak(currentQ.value.ttsText || currentQ.value.title, 'zh-CN', 0.85)
}

function getCurrentSlots() {
  if (!currentQ.value) return []
  if (!Array.isArray(answers[currentQ.value.id])) initQuestionAnswer(currentQ.value)
  return answers[currentQ.value.id]
}

function setAnswer(val) {
  if (!currentQ.value) return
  playClickSfx()
  answers[currentQ.value.id] = val
}

// 槽位内置键盘输入（输入运算符或满 2 位自动跳下一个空位）
function onKeypadInput(ch) {
  const q = currentQ.value
  if (!q || q.interaction.kind !== 'slots') return
  const slots = q.interaction.slots
  const arr = [...getCurrentSlots()]
  let idx = activeSlotIdx.value
  if (slots[idx]?.fixedValue !== undefined) {
    idx = slots.findIndex((s) => s.fixedValue === undefined)
    if (idx < 0) return
    activeSlotIdx.value = idx
  }
  const slot = slots[idx]
  if (['+', '-', '>', '<', '='].includes(ch) && q.interaction.keyboardType !== 'decimal') {
    arr[idx] = ch
  } else if (q.interaction.keyboardType === 'decimal') {
    const cur = String(arr[idx] || '')
    if (ch === '-') {
      arr[idx] = cur.startsWith('-') ? cur.slice(1) : `-${cur}`
    } else if (ch === '.') {
      arr[idx] = cur.includes('.') ? cur : `${cur || '0'}.`
    } else {
      arr[idx] = cur.length >= 6 ? ch : cur + ch
    }
  } else {
    // 大按键数字输入（高年级最多支持 6 位整数）
    const cur = slot.slotType === 'operator' ? '' : String(arr[idx] || '')
    const maxLen = selectedTerm.value === 'g1_s1' ? 2 : 6
    arr[idx] = cur.length >= maxLen ? ch : cur + ch
  }
  answers[q.id] = arr
  playClickSfx()

  // 自动跳转下一个空位（仅当填了运算符或比大小）
  if (q.interaction.keyboardType !== 'decimal' && (slot.slotType === 'operator' || ['+', '-', '>', '<', '='].includes(ch))) {
    const nextIdx = slots.findIndex((s, i) => i > idx && s.fixedValue === undefined)
    if (nextIdx >= 0) activeSlotIdx.value = nextIdx
  }
}

function onKeypadBackspace() {
  const q = currentQ.value
  if (!q || q.interaction.kind !== 'slots') return
  const arr = [...getCurrentSlots()]
  const cur = String(arr[activeSlotIdx.value] || '')
  arr[activeSlotIdx.value] = cur.slice(0, -1)
  answers[q.id] = arr
}

function onKeypadClear() {
  const q = currentQ.value
  if (!q || q.interaction.kind !== 'slots') return
  const arr = [...getCurrentSlots()]
  arr[activeSlotIdx.value] = ''
  answers[q.id] = arr
}

function focusNextSlot() {
  const q = currentQ.value
  if (!q || q.interaction.kind !== 'slots') return
  const slots = q.interaction.slots
  let next = slots.findIndex((s, i) => i > activeSlotIdx.value && s.fixedValue === undefined)
  if (next < 0) next = slots.findIndex((s) => s.fixedValue === undefined)
  if (next >= 0) activeSlotIdx.value = next
}

// 画一画
const drawCurrentCount = computed(() => {
  if (!currentQ.value) return 0
  return Math.max(0, Number(answers[currentQ.value.id]) || 0)
})
function updateDrawCount(delta) {
  const q = currentQ.value
  if (!q) return
  const next = Math.max(q.interaction.min ?? 0, Math.min(q.interaction.max ?? 12, drawCurrentCount.value + delta))
  answers[q.id] = String(next)
  playClickSfx()
}

// 计数器拨珠
function getCounterVal() {
  if (!currentQ.value) return [1, 0]
  const v = answers[currentQ.value.id]
  return Array.isArray(v) ? v : [1, 0]
}
function setCounterVal(tens, ones) {
  if (!currentQ.value) return
  answers[currentQ.value.id] = [tens, ones]
  playClickSfx()
}

// 交卷与统一结算（走现有 store/app.js 幂等发奖 + 错题怪兽本）
function submitPaper() {
  const details = questions.value.map((q) => {
    const ok = gradeQuestion(q, answers[q.id])
    recordStat('math', ok)
    if (!ok) {
      addWrongQuestion({
        type: '数学互动卷',
        subject: 'math',
        prompt: q.title,
        answer: (q.answer?.validSets?.[0] || []).join(' '),
      })
    }
    return { q, ok, userVal: answers[q.id] }
  })
  resultDetails.value = details
  onlyWrongReview.value = false
  const correct = details.filter((d) => d.ok).length
  const pct = questions.value.length ? Math.round((correct / questions.value.length) * 100) : 0
  const stars = formatPaperStarRating(questions.value.length ? correct / questions.value.length : 0)

  // 记录各单元/模拟卷掌握度
  recordMathPaperResult(currentModeId.value, pct, stars, questions.value.length)

  // 幂等发放星星奖励（每答对 1 题 1⭐，至少 1⭐，封顶 10⭐）
  const reward = correct > 0 ? Math.min(10, Math.max(2, correct)) : 0
  resultReward.value = reward
  if (reward > 0) {
    rewardStars(reward, 'math', {
      refKey: `math_paper:${paperAttemptId.value}`,
      reason: `数学互动卷：${paperTitle.value}（${correct}/${questions.value.length}）`,
      skillTrack: 'math',
      skipPetExp: true,
    })
  }
  // 联动小步龙：发放经验（保底 10 EXP）并掉落 1 个数学小果
  rewardPetFromActivity({
    rawExp: Math.max(10, Math.round(pct * 0.4)),
    subject: 'math',
    moodDelta: 10,
  })

  phase.value = 'result'
  if (stars >= 2) {
    playCelebrateSound()
    launchConfetti()
  } else if (correct > 0) {
    playCorrectSound()
  } else {
    playWrongSound()
  }
  showToast(`交卷成功！得分 ${pct} 分`)
}
</script>
```

## File: components/OnboardingView.vue
```vue
<template>
  <div class="fixed inset-0 z-50 bg-[#FAF6ED] overflow-y-auto flex items-center justify-center p-4">
    <div class="w-full max-w-md bg-white border-4 border-sky-200 rounded-3xl p-6 sm:p-8 shadow-lg space-y-5 animate-pop my-auto">
      <div class="text-center">
        <div class="text-5xl mb-2">🎒</div>
        <h2 class="text-2xl font-extrabold text-sky-900">欢迎来到小步成长乐园！</h2>
        <p class="text-xs font-bold text-stone-500 mt-1">设置小朋友昵称和当前学期，全科内容自动匹配</p>
      </div>
      <div class="space-y-4">
        <div>
          <label class="block text-xs font-bold text-stone-600 mb-1.5">小朋友昵称</label>
          <input
            v-model="nickname"
            type="text"
            placeholder="输入昵称"
            class="w-full border-2 border-sky-200 rounded-2xl px-4 py-3 text-base font-extrabold text-stone-800 outline-none focus:border-sky-400"
          />
        </div>
        <div>
          <label class="block text-xs font-bold text-stone-600 mb-1.5">选择当前年级与学期</label>
          <div class="grid grid-cols-1 gap-2.5">
            <button
              v-for="g in termOptions"
              :key="g.id"
              class="btn-bounce text-left p-3.5 rounded-2xl border-2 flex items-center justify-between"
              :class="selected === g.id ? 'border-sky-500 bg-sky-50' : 'border-stone-200 bg-white'"
              @click="selected = g.id"
            >
              <div>
                <div class="font-extrabold" :class="selected === g.id ? 'text-sky-900' : 'text-stone-800'">{{ g.title }}</div>
                <div class="text-xs mt-0.5" :class="selected === g.id ? 'text-sky-700' : 'text-stone-500'">{{ g.desc }}</div>
              </div>
              <span class="text-xl" :class="selected === g.id ? '' : 'opacity-0'">✅</span>
            </button>
          </div>
        </div>
        <button
          class="w-full btn-bounce bg-sky-500 text-white font-extrabold py-3.5 rounded-2xl text-base shadow-sm"
          @click="finish"
        >
          开启学习之旅 🚀
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { completeOnboarding, store, termOptions } from '../store/app.js'

const nickname = ref(store.profile?.nickname || '乐乐')
const selected = ref(store.profile?.gradeTerm || 'g1_s1')

function finish() {
  completeOnboarding(nickname.value, selected.value)
}
</script>
```

## File: components/ParentDashboard.vue
```vue
<template>
  <section class="space-y-4">
    <!-- 乘法锁 -->
    <div v-if="!ui.parentUnlocked" class="bg-white border-4 border-stone-200 rounded-3xl p-6 text-center space-y-4 shadow-sm max-w-md mx-auto">
      <div class="text-5xl">🔒</div>
      <h3 class="text-xl font-extrabold text-stone-800">家长专属后台</h3>
      <p class="text-sm text-stone-500">请回答下面这道乘法题解锁管理功能：</p>
      <div class="text-3xl font-extrabold text-amber-600">{{ lockQuestion.a }} × {{ lockQuestion.b }} = ?</div>
      <div class="flex justify-center gap-2 max-w-xs mx-auto">
        <input
          v-model="lockInput"
          type="number"
          placeholder="输入答案"
          class="w-32 text-center text-xl font-bold border-2 border-stone-300 rounded-xl px-3 py-2 outline-none focus:border-amber-500"
          @keyup.enter="verifyLock"
        />
        <button class="btn-bounce bg-amber-500 text-white font-extrabold px-5 py-2 rounded-xl" @click="verifyLock">解锁</button>
      </div>
      <div class="text-sm font-bold text-red-500 h-5">{{ lockMsg }}</div>
    </div>

    <!-- 家长面板 -->
    <div v-else class="space-y-4">
      <div class="flex justify-between items-center bg-stone-800 text-white px-4 py-3 rounded-2xl">
        <span class="font-bold text-sm">🔓 家长模式 ({{ accountBadge }})</span>
        <button class="text-xs bg-stone-600 px-3 py-1.5 rounded-lg font-bold" @click="lockPanel">重新锁定</button>
      </div>

      <!-- 1. 学情小看板 -->
      <div class="bg-white border-2 border-sky-200 rounded-2xl p-4 space-y-4">
        <h4 class="font-extrabold text-sky-900">📊 学情小看板</h4>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <!-- 最近7天打卡日历 -->
          <div class="bg-sky-50/70 rounded-2xl p-3 border border-sky-100">
            <div class="text-xs font-bold text-sky-700 mb-2">最近 7 天学习打卡</div>
            <div class="grid grid-cols-7 gap-1.5 text-center">
              <div
                v-for="d in last7Days"
                :key="d.ds"
                class="p-1.5 rounded-xl border"
                :class="d.checked ? 'bg-emerald-500 text-white border-emerald-600' : 'bg-white text-stone-400 border-stone-200'"
              >
                <div class="text-[10px]">{{ d.label }}</div>
                <div class="text-sm font-extrabold mt-0.5">{{ d.checked ? '✓' : '·' }}</div>
              </div>
            </div>
          </div>
          <!-- 各科正确率 -->
          <div class="bg-stone-50 rounded-2xl p-3 border border-stone-200 space-y-2">
            <div class="text-xs font-bold text-stone-600">各科答题正确率</div>
            <div class="space-y-1.5 text-xs font-bold">
              <div v-for="s in accuracyRows" :key="s.k" class="flex items-center gap-2">
                <span class="w-8">{{ s.name }}</span>
                <div class="flex-1 bg-stone-200 h-2.5 rounded-full overflow-hidden">
                  <div class="h-full rounded-full" :class="s.color" :style="{ width: s.pct + '%' }"></div>
                </div>
                <span class="w-16 text-right text-stone-600">{{ s.total ? s.pct + '%' : '暂无' }}</span>
              </div>
            </div>
          </div>
        </div>
        <!-- 高频薄弱点标签 -->
        <div>
          <div class="text-xs font-bold text-stone-500 mb-1.5">高频错题薄弱点：</div>
          <div class="flex flex-wrap gap-1.5">
            <template v-if="weakTags.length">
              <span
                v-for="t in weakTags"
                :key="t.type"
                class="bg-rose-50 border border-rose-200 text-rose-700 text-xs font-extrabold px-3 py-1 rounded-full"
              >
                {{ t.type }} ({{ t.count }}题待消灭)
              </span>
            </template>
            <span v-else class="text-xs font-bold text-emerald-600">🎉 目前暂无高频错题，表现很棒！</span>
          </div>
        </div>

        <!-- 数学互动卷·单元掌握度（覆盖 1~6 年级，有作答记录时展示） -->
        <div v-if="mathPaperRows.length" class="bg-indigo-50/70 rounded-2xl p-3 border border-indigo-100 space-y-2">
          <div class="flex items-center justify-between">
            <div class="text-xs font-extrabold text-indigo-800">📝 数学互动卷 · 单元掌握度</div>
            <span class="text-[10px] font-bold text-indigo-500">按最高得分记录</span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div
              v-for="row in mathPaperRows"
              :key="row.id"
              class="bg-white border border-indigo-100 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs"
            >
              <div class="min-w-0">
                <div class="font-extrabold text-stone-700 truncate">{{ row.icon }} {{ row.title }}</div>
                <div class="text-[10px] text-stone-400">已练 {{ row.attempts }} 次</div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <span class="font-extrabold text-emerald-600 tabular-nums">{{ row.bestPct }}%</span>
                <span v-if="row.bestStars" class="text-[11px]">{{ '⭐'.repeat(row.bestStars) }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 1.5 本周学习报告 -->
      <div class="bg-white border-2 border-violet-200 rounded-2xl p-4 space-y-3">
        <div class="flex items-center justify-between">
          <h4 class="font-extrabold text-violet-900">📅 本周学习报告（最近 7 天）</h4>
          <span class="text-[11px] font-bold text-violet-500">🔥 连续打卡 {{ weeklyReport.streak }} 天</span>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div class="bg-violet-50 border border-violet-100 rounded-2xl p-3">
            <div class="text-[11px] font-bold text-violet-500">学习天数</div>
            <div class="text-2xl font-extrabold text-violet-700 mt-0.5">{{ weeklyReport.daysLearned }}<span class="text-xs font-bold"> / 7 天</span></div>
          </div>
          <div class="bg-sky-50 border border-sky-100 rounded-2xl p-3">
            <div class="text-[11px] font-bold text-sky-500">答题总数</div>
            <div class="text-2xl font-extrabold text-sky-700 mt-0.5">{{ weeklyReport.total }}<span class="text-xs font-bold"> 题</span></div>
          </div>
          <div class="bg-emerald-50 border border-emerald-100 rounded-2xl p-3">
            <div class="text-[11px] font-bold text-emerald-500">正确率</div>
            <div class="text-2xl font-extrabold text-emerald-700 mt-0.5">{{ weeklyReport.total ? weeklyReport.accuracy + '%' : '—' }}</div>
          </div>
          <div class="bg-amber-50 border border-amber-100 rounded-2xl p-3">
            <div class="text-[11px] font-bold text-amber-500">每日一练</div>
            <div class="text-2xl font-extrabold text-amber-700 mt-0.5">{{ weeklyReport.practiceDays }}<span class="text-xs font-bold"> 天</span></div>
          </div>
        </div>
        <div class="flex flex-wrap gap-1.5 text-[11px] font-bold">
          <span class="bg-amber-50 border border-amber-200 text-amber-700 px-2.5 py-1 rounded-full">本周新徽章 {{ weeklyReport.badgeCount }} 枚</span>
          <span class="bg-sky-50 border border-sky-200 text-sky-700 px-2.5 py-1 rounded-full">宠物 Lv.{{ weeklyReport.petLevel }}</span>
          <span class="bg-rose-50 border border-rose-200 text-rose-700 px-2.5 py-1 rounded-full">待复习错题 {{ weeklyReport.dueReview }} 题</span>
          <span class="bg-stone-50 border border-stone-200 text-stone-600 px-2.5 py-1 rounded-full">答对 {{ weeklyReport.correct }} · 答错 {{ weeklyReport.wrong }}</span>
          <span class="bg-teal-50 border border-teal-200 text-teal-700 px-2.5 py-1 rounded-full">专注 {{ weeklyReport.focusDays }} 天 · {{ weeklyReport.focusMinutes }} 分钟</span>
        </div>
        <div v-if="weeklyReport.focusReflections.length" class="bg-teal-50/60 border border-teal-100 rounded-xl p-3 space-y-1.5">
          <div class="text-[11px] font-bold text-teal-700">孩子写的专注复盘</div>
          <div v-for="f in weeklyReport.focusReflections" :key="f.date" class="text-xs text-stone-700">
            <b class="text-teal-600">{{ f.date.slice(5) }}</b> · {{ f.minutes }} 分钟：{{ f.reflection }}
          </div>
        </div>
      </div>

      <!-- 1.9 星星积分流水核对与兑换审批 -->
      <div class="bg-white border-2 border-amber-200 rounded-2xl p-4 space-y-3">
        <div class="flex items-center justify-between">
          <h4 class="font-extrabold text-amber-900">📜 星星流水与兑换审批</h4>
          <span class="text-xs font-extrabold text-amber-700">当前余额 ⭐{{ store.profile?.stars ?? 0 }}</span>
        </div>

        <!-- 待审批兑换申请 -->
        <div v-if="pendingRedeems.length" class="bg-amber-50/80 border border-amber-200 rounded-xl p-3 space-y-2">
          <div class="text-xs font-extrabold text-amber-900">⏳ 待家长确认的兑换申请（{{ pendingRedeems.length }} 笔）</div>
          <div
            v-for="r in pendingRedeems"
            :key="r.id"
            class="bg-white border border-amber-100 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs"
          >
            <div class="min-w-0">
              <div class="font-extrabold text-stone-800 truncate">🎁 {{ r.name }}（{{ r.cost }}⭐）</div>
              <div class="text-[10px] text-stone-400">{{ r.time }}</div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                class="btn-bounce bg-emerald-500 text-white font-bold px-2.5 py-1 rounded-lg"
                @click="onApproveRedeem(r.id)"
              >
                确认兑现
              </button>
              <button
                type="button"
                class="btn-bounce bg-rose-50 border border-rose-200 text-rose-600 font-bold px-2.5 py-1 rounded-lg"
                @click="onRejectRedeem(r.id)"
              >
                驳回退星
              </button>
            </div>
          </div>
        </div>

        <div v-if="(store.profile?.starLedger || []).length" class="max-h-56 overflow-y-auto divide-y divide-stone-100 border border-stone-100 rounded-xl">
          <div v-for="l in (store.profile?.starLedger || []).slice(0, 20)" :key="l.id" class="px-3 py-2 flex items-center justify-between gap-2 text-xs">
            <div class="min-w-0">
              <div class="font-bold text-stone-700 truncate">{{ l.reason }}</div>
              <div class="text-[10px] text-stone-400">{{ String(l.time || '').slice(0, 16).replace('T', ' ') }} · 结余 ⭐{{ l.balanceAfter }}</div>
            </div>
            <span class="font-extrabold shrink-0" :class="l.delta >= 0 ? 'text-emerald-600' : 'text-rose-500'">
              {{ l.delta >= 0 ? `+${l.delta}` : l.delta }}⭐
            </span>
          </div>
        </div>
        <div v-else class="text-xs text-stone-400">暂无流水记录</div>
      </div>

      <!-- 1.8 讲题录音回放 -->
      <div class="bg-white border-2 border-sky-200 rounded-2xl p-4 space-y-3">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <h4 class="font-extrabold text-sky-900">🗣️ 讲题录音（孩子讲思路）</h4>
          <div class="flex items-center gap-2">
            <span class="text-[11px] font-bold text-sky-500">{{ retellList.length }} 条</span>
            <button
              v-if="retellList.length"
              class="btn-bounce bg-sky-50 border border-sky-200 text-sky-700 font-bold px-2.5 py-1 rounded-lg text-[11px]"
              @click="exportRetells"
            >
              📤 导出备份
            </button>
            <button
              class="btn-bounce bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold px-2.5 py-1 rounded-lg text-[11px]"
              @click="importRetells"
            >
              📥 导入备份
            </button>
          </div>
        </div>
        <div v-if="retellList.length" class="space-y-2">
          <div
            v-for="r in retellList"
            :key="r.id"
            class="bg-sky-50/70 border border-sky-100 rounded-xl px-3 py-2 flex items-start justify-between gap-2"
          >
            <div class="min-w-0 flex-1">
              <div class="text-xs font-bold text-sky-600">{{ r.createdAt.slice(5, 16).replace('T', ' ') }} · {{ r.seconds || 0 }} 秒</div>
              <div class="text-sm font-extrabold text-stone-800 break-words">{{ r.prompt }}</div>
              <div class="text-[11px] text-stone-500 mt-0.5">正确答案：{{ r.answer }}</div>
            </div>
            <div class="flex shrink-0 flex-col gap-1.5">
              <button
                class="btn-bounce bg-sky-500 text-white font-extrabold text-xs px-3 py-1.5 rounded-lg"
                @click="playRetellClip(r)"
              >
                ▶️ 播放
              </button>
              <button
                class="btn-bounce bg-stone-100 text-stone-500 font-extrabold text-xs px-3 py-1.5 rounded-lg"
                @click="removeRetellClip(r)"
              >
                删除
              </button>
            </div>
          </div>
        </div>
        <div v-else class="text-xs text-stone-400">孩子还没有讲题录音。让他在「成长宝库」对错题点「🗣️ 讲思路」吧。</div>
        <p class="text-[11px] text-stone-400">录音存本机浏览器（IndexedDB），不随学习档案 JSON 或云端同步；可用上方「导出/导入备份」在两台平板间迁移。</p>
      </div>

      <!-- 2. 孩子信息、年级学期与护眼设置 -->
      <div class="bg-white border-2 border-stone-200 rounded-2xl p-4 space-y-3">
        <h4 class="font-extrabold text-stone-700">🎒 孩子信息与学期切换</h4>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label class="text-xs font-bold text-stone-500">孩子昵称</label>
            <input v-model="form.nickname" type="text" class="w-full mt-1 border-2 border-stone-200 rounded-xl px-3 py-2 text-sm font-bold outline-none focus:border-sky-400" />
          </div>
          <div>
            <label class="text-xs font-bold text-stone-500">当前年级学期</label>
            <select v-model="form.gradeTerm" class="w-full mt-1 border-2 border-stone-200 rounded-xl px-3 py-2 text-sm font-bold bg-white outline-none focus:border-sky-400">
              <option v-for="t in termOptions" :key="t.id" :value="t.id">{{ t.title }} ({{ t.id }})</option>
            </select>
          </div>
          <div>
            <label class="text-xs font-bold text-stone-500">护眼时长 (分钟)</label>
            <input v-model="form.eyeLimitMin" type="number" min="1" max="60" class="w-full mt-1 border-2 border-stone-200 rounded-xl px-3 py-2 text-sm font-bold outline-none focus:border-sky-400" />
          </div>
        </div>
        <div class="flex flex-wrap gap-2 pt-1">
          <button class="btn-bounce bg-sky-500 text-white font-bold px-4 py-2 rounded-xl text-sm" @click="saveSettings">💾 保存设置</button>
          <button class="btn-bounce bg-emerald-100 text-emerald-700 font-bold px-3 py-2 rounded-xl text-sm" @click="adjustStars(10)">+10 星星</button>
          <button class="btn-bounce bg-rose-100 text-rose-700 font-bold px-3 py-2 rounded-xl text-sm" @click="adjustStars(-5)">-5 星星</button>
          <button class="btn-bounce bg-amber-100 text-amber-800 font-bold px-3 py-2 rounded-xl text-sm" @click="onArchiveMastered">🧹 归档已掌握错题</button>
        </div>
      </div>

      <!-- 3. 去 JSON 化极简题库录入 -->
      <div class="bg-white border-2 border-emerald-200 rounded-2xl p-4 space-y-3">
        <h4 class="font-extrabold text-emerald-800">📝 极简题库录入（免手写 JSON）</h4>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div class="space-y-2">
            <label class="text-xs font-bold text-stone-600">批量追加听写词（每行一个词）</label>
            <textarea
              v-model="quickDictation"
              rows="3"
              class="w-full border-2 border-stone-200 rounded-xl p-2.5 text-xs font-bold outline-none focus:border-emerald-400"
              placeholder="例如：
开心
阳光
小草"
            ></textarea>
            <button class="btn-bounce bg-emerald-500 text-white font-bold px-3.5 py-2 rounded-xl text-xs" @click="submitDictationWords">
              ➕ 追加到本学期听写
            </button>
          </div>
          <div class="space-y-2">
            <label class="text-xs font-bold text-stone-600">批量追加英语单词（每行格式：英文=中文）</label>
            <textarea
              v-model="quickEnglish"
              rows="3"
              class="w-full border-2 border-stone-200 rounded-xl p-2.5 text-xs font-bold outline-none focus:border-emerald-400"
              placeholder="例如：
Moon=月亮
Star=星星"
            ></textarea>
            <button class="btn-bounce bg-violet-500 text-white font-bold px-3.5 py-2 rounded-xl text-xs" @click="submitEnglishWords">
              ➕ 追加到本学期英语
            </button>
          </div>
        </div>
      </div>

      <!-- 4. 自定义积分商城 -->
      <div class="bg-white border-2 border-stone-200 rounded-2xl p-4 space-y-3">
        <h4 class="font-extrabold text-stone-700">🎁 自定义家庭积分商城</h4>
        <div class="flex flex-col sm:flex-row gap-2">
          <input
            v-model="newShopName"
            type="text"
            placeholder="奖励名称 (如: 吃冰淇淋)"
            class="flex-1 border-2 border-stone-200 rounded-xl px-3 py-2 text-sm font-bold outline-none focus:border-amber-400"
          />
          <input
            v-model="newShopCost"
            type="number"
            placeholder="所需星星"
            class="w-full sm:w-28 border-2 border-stone-200 rounded-xl px-3 py-2 text-sm font-bold outline-none focus:border-amber-400"
          />
          <button class="btn-bounce bg-amber-500 text-white font-bold px-4 py-2 rounded-xl text-sm" @click="addShopItem">添加奖励</button>
        </div>
        <div class="space-y-1.5 pt-1">
          <div
            v-for="i in shopItems"
            :key="i.id"
            class="flex justify-between items-center bg-stone-50 px-3 py-2 rounded-xl text-sm"
          >
            <span class="font-bold">{{ i.name }} ({{ i.cost }}⭐)</span>
            <button class="text-xs text-rose-500 font-bold" @click="deleteShopItem(i.id)">删除</button>
          </div>
        </div>
      </div>

      <!-- 5. 自建音频服务器 + PocketBase + JSON 备份 -->
      <div class="bg-white border-2 border-stone-200 rounded-2xl p-4 space-y-3">
        <h4 class="font-extrabold text-stone-700">☁️ 音频服务器、PocketBase 与档案备份</h4>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          <div>
            <label class="text-xs font-bold text-stone-500">自托管 MP3 音频基础 URL（默认 /audio/，留空则用系统 TTS）</label>
            <input
              v-model="form.audioUrl"
              type="text"
              placeholder="/audio/"
              class="w-full mt-1 border-2 border-stone-200 rounded-xl px-3 py-2 text-xs font-bold outline-none focus:border-amber-400"
            />
          </div>
          <div>
            <label class="text-xs font-bold text-stone-500">PocketBase 后端域名（留空为本地模式）</label>
            <input
              v-model="form.pbUrl"
              type="url"
              placeholder="https://study.yourdomain.com"
              class="w-full mt-1 border-2 border-stone-200 rounded-xl px-3 py-2 text-xs font-bold outline-none focus:border-amber-400"
            />
          </div>
        </div>
        <div class="flex flex-wrap gap-2 pt-1">
          <button class="btn-bounce bg-stone-700 text-white font-bold px-4 py-2 rounded-xl text-xs" @click="saveServer">💾 保存服务器配置</button>
          <button class="btn-bounce bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold px-3.5 py-2 rounded-xl text-xs" @click="copyBackup">
            📋 复制档案备份
          </button>
          <button class="btn-bounce bg-amber-50 border border-amber-200 text-amber-700 font-bold px-3.5 py-2 rounded-xl text-xs" @click="openRestore">
            🔄 恢复档案
          </button>
          <button class="btn-bounce bg-rose-500 text-white font-bold px-3.5 py-2 rounded-xl text-xs ml-auto" @click="logout">🚪 退出登录</button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { GRADE_LABELS } from '../data/curriculum.js'
import {
  store,
  termOptions,
  gradeLabel,
  localDateStr,
  saveParentSettings,
  archiveMasteredWrongQuestions,
  parentAdjustStars,
  addCustomDictation,
  addCustomEnglish,
  saveServerSettings,
  restoreProfile,
  backupProfileJson,
  handleLogout,
  saveProfile,
  approveRedeem,
  rejectRedeem,
} from '../store/app.js'

const pendingRedeems = computed(() =>
  (store.profile?.redeemHistory || []).filter((r) => r.status === 'pending'),
)

const mathPaperRows = computed(() => {
  const m = store.profile?.mathPaperMastery || {}
  const defs = [
    ...PAPER_UNITS.map((u) => ({ id: u.id, icon: u.icon, title: `一上·第${u.unit}单元·${u.title}` })),
    ...PAPER_MODES.map((p) => ({ id: p.id, icon: p.icon, title: `一上·${p.title}` })),
    ...ALL_PAPER_TERMS.filter((t) => t.id !== 'g1_s1').flatMap((t) => [
      ...getHigherTermUnits(t.id).map((u) => ({ id: u.id, icon: u.icon, title: `${t.label}·${u.title}` })),
      ...getHigherTermModes(t.id).map((p) => ({ id: p.id, icon: p.icon, title: `${t.label}·${p.title}` })),
    ]),
  ]
  return defs
    .filter((d) => m[d.id]?.attempts > 0)
    .map((d) => ({ ...d, ...m[d.id] }))
})

function onApproveRedeem(id) {
  if (approveRedeem(id)) showToast('✅ 已确认兑现')
}

function onRejectRedeem(id) {
  if (rejectRedeem(id, '家长驳回退星')) showToast('↩️ 已驳回并退回星星（已写反向流水）')
}
import { ui, showToast, showModal } from '../store/ui.js'
import { playWrongSound } from '../utils/audio.js'
import { calcStreak } from '../utils/game.js'
import { PAPER_UNITS, PAPER_MODES } from '../utils/mathPaper.js'
import { ALL_PAPER_TERMS, getHigherTermUnits, getHigherTermModes } from '../utils/mathPaperHigher.js'
import {
  listRecordings,
  getRecordingBlob,
  deleteRecording,
  exportRecordingBackup,
  importRecordingBackup,
} from '../utils/recordingStore.js'

// =========================================================================
// 讲题录音回放（IndexedDB）
// =========================================================================
const retellList = ref([])

async function refreshRetells() {
  try {
    retellList.value = await listRecordings(store.profile?.childId || 'default')
  } catch {
    retellList.value = []
  }
}

async function playRetellClip(r) {
  try {
    const blob = await getRecordingBlob(r.id)
    if (!blob) {
      showToast('这条录音已丢失')
      return
    }
    const url = URL.createObjectURL(blob)
    const audio = new Audio(url)
    audio.onended = () => URL.revokeObjectURL(url)
    await audio.play()
  } catch {
    showToast('播放失败，请检查浏览器是否支持')
  }
}

async function exportRetells() {
  try {
    const payload = await exportRecordingBackup(store.profile?.childId || 'default')
    const json = JSON.stringify(payload)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `讲题录音备份-${store.profile?.childId || 'default'}-${localDateStr()}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    showToast(`📤 已导出 ${payload.clips.length} 条录音`)
  } catch (e) {
    showToast('导出失败：' + (e?.message || '请检查浏览器设置'))
  }
}

function importRetells() {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json,application/json'
  input.onchange = async () => {
    const file = input.files?.[0]
    if (!file) return
    try {
      const payload = JSON.parse(await file.text())
      const added = await importRecordingBackup(payload)
      await refreshRetells()
      showToast(added ? `📥 已导入 ${added} 条录音` : '备份中的录音都已存在，无需重复导入')
    } catch (e) {
      showToast('导入失败：' + (e?.message || '文件格式不正确'))
    }
  }
  input.click()
}

function removeRetellClip(r) {
  showModal({
    emoji: '🗑️',
    title: '删除这条讲题录音？',
    bodyHtml: `“<b>${r.prompt || '这道题'}</b>”的录音将被永久删除。`,
    buttons: [
      { text: '取消', cls: 'bg-stone-200 text-stone-700' },
      {
        text: '确认删除',
        cls: 'bg-rose-500 text-white',
        onClick: async () => {
          try {
            await deleteRecording(r.id)
            if (Array.isArray(store.profile?.retellRecords)) {
              store.profile.retellRecords = store.profile.retellRecords.filter((x) => x.id !== r.id)
              saveProfile(false)
            }
            await refreshRetells()
            showToast('已删除')
          } catch {
            showToast('删除失败')
          }
        },
      },
    ],
  })
}

watch(
  () => [ui.parentUnlocked, store.profile?.childId],
  ([unlocked]) => {
    if (unlocked) refreshRetells()
  },
  { immediate: true },
)

// =========================================================================
// 乘法锁
// =========================================================================
const lockQuestion = reactive({ a: 6, b: 8, answer: 48 })
const lockInput = ref('')
const lockMsg = ref('')

function genLock() {
  lockQuestion.a = Math.floor(Math.random() * 4) + 6
  lockQuestion.b = Math.floor(Math.random() * 4) + 6
  lockQuestion.answer = lockQuestion.a * lockQuestion.b
  lockInput.value = ''
  lockMsg.value = ''
}

function verifyLock() {
  if (parseInt(lockInput.value, 10) === lockQuestion.answer) {
    ui.parentUnlocked = true
    populate()
  } else {
    playWrongSound()
    lockMsg.value = '答案不对哦，请家长来输入'
  }
}

function lockPanel() {
  ui.parentUnlocked = false
  genLock()
  lockInput.value = ''
  lockMsg.value = ''
}

watch(
  () => ui.tab,
  (tab) => {
    if (tab === 'parent' && !ui.parentUnlocked) genLock()
  },
)

// =========================================================================
// 家长面板表单
// =========================================================================
const form = reactive({ nickname: '', gradeTerm: 'g1_s1', eyeLimitMin: 15, pbUrl: '', audioUrl: '' })
const quickDictation = ref('')
const quickEnglish = ref('')
const newShopName = ref('')
const newShopCost = ref('')

const accountBadge = computed(() => {
  const s = store.session
  if (!s) return ''
  return s.mode === 'pocketbase' ? `云端: ${s.username}` : `本地: ${s.username}`
})

const shopItems = computed(() => store.profile?.shopItems || [])

function populate() {
  const p = store.profile
  if (!p) return
  form.nickname = p.nickname || '乐乐'
  form.gradeTerm = p.gradeTerm || 'g1_s1'
  form.eyeLimitMin = p.eyeLimitMin || 15
  form.pbUrl = store.pbUrl || ''
  form.audioUrl = store.audioUrl || ''
}

watch(
  () => ui.parentUnlocked,
  (unlocked) => {
    if (unlocked) populate()
  },
)

// =========================================================================
// 学情看板
// =========================================================================
const last7Days = computed(() => {
  const dates = store.profile?.historyDates || []
  const out = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const ds = localDateStr(d)
    out.push({ ds, label: ds.slice(5), checked: dates.includes(ds) })
  }
  return out
})

const accuracyRows = computed(() => {
  const st = store.profile?.stats || {}
  return [
    { k: 'math', name: '数学', color: 'bg-sky-500' },
    { k: 'chinese', name: '语文', color: 'bg-rose-500' },
    { k: 'english', name: '英语', color: 'bg-violet-500' },
  ].map((s) => {
    const cur = st[s.k] || { right: 0, total: 0 }
    const pct = cur.total ? Math.round((cur.right / cur.total) * 100) : 0
    return { ...s, pct, total: cur.total }
  })
})

const weakTags = computed(() => {
  const counts = {}
  ;(store.profile?.wrongQuestions || []).forEach((q) => {
    counts[q.type] = (counts[q.type] || 0) + 1
  })
  return Object.keys(counts).map((type) => ({ type, count: counts[type] }))
})

// 本周学习报告（最近 7 天）
const weeklyReport = computed(() => {
  const p = store.profile
  const today = localDateStr()
  const dates = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    dates.push(localDateStr(d))
  }
  const history = new Set(p?.historyDates || [])
  const daysLearned = dates.filter((d) => history.has(d)).length
  const dr = p?.dailyRecords || {}
  let correct = 0
  let wrong = 0
  for (const d of dates) {
    for (const s of Object.values(dr[d] || {})) {
      correct += s?.correct_count || 0
      wrong += s?.wrong_count || 0
    }
  }
  const total = correct + wrong
  const accuracy = total ? Math.round((correct / total) * 100) : 0
  const practiceDays = dates.filter((d) => p?.dailyPractice?.[d]?.completed).length
  const weekAgo = Date.now() - 7 * 24 * 3600 * 1000
  const badgeCount = (p?.badges || []).filter((b) => {
    const t = new Date(typeof b === 'string' ? 0 : b.time || 0).getTime()
    return Number.isFinite(t) && t >= weekAgo
  }).length
  const petLevel = Math.min(5, Math.floor((p?.pet?.exp || 0) / 60) + 1)
  const dueReview = (p?.wrongQuestions || []).filter((q) => {
    const rv = q.review || {}
    return !rv.mastered && (!rv.dueDate || rv.dueDate <= today)
  }).length
  const focusEntries = dates
    .filter((d) => p?.focusSessions?.[d])
    .map((d) => ({ date: d, ...p.focusSessions[d] }))
  return {
    daysLearned,
    total,
    correct,
    wrong,
    accuracy,
    practiceDays,
    badgeCount,
    petLevel,
    dueReview,
    focusDays: focusEntries.length,
    focusMinutes: focusEntries.reduce((sum, f) => sum + (Number(f.minutes) || 0), 0),
    focusReflections: focusEntries.filter((f) => f.reflection).slice(-3).reverse(),
    streak: calcStreak(p?.historyDates || [], today),
  }
})

// =========================================================================
// 设置 / 星星 / 题库 / 商城
// =========================================================================
function saveSettings() {
  const changed = saveParentSettings({
    nickname: form.nickname,
    gradeTerm: form.gradeTerm,
    eyeLimitMin: form.eyeLimitMin,
  })
  const picked = termOptions.value.find((t) => t.id === form.gradeTerm)
  showToast(changed ? `已切换至 ${picked?.label || GRADE_LABELS[form.gradeTerm] || form.gradeTerm}` : '孩子设置已保存')
  populate()
}

function onArchiveMastered() {
  const count = archiveMasteredWrongQuestions()
  showToast(count > 0 ? `🧹 已归档清理 ${count} 道已掌握的旧错题` : '暂无已掌握的错题需要归档')
}

function adjustStars(d) {
  parentAdjustStars(d)
  showToast(`当前星星：${store.profile?.stars || 0} ⭐`)
}

function submitDictationWords() {
  const lines = quickDictation.value
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
  if (!lines.length) {
    showToast('请先输入词语，每行一个')
    return
  }
  const n = addCustomDictation(lines)
  quickDictation.value = ''
  showToast(`✅ 成功追加 ${n} 个听写词！`)
}

function submitEnglishWords() {
  const lines = quickEnglish.value
    .split('\n')
    .map((s) => s.trim())
    .filter((s) => s.includes('='))
  if (!lines.length) {
    showToast('请按“英文=中文”格式输入，每行一个')
    return
  }
  const pairs = lines
    .map((line) => {
      const [w, cn] = line.split('=').map((s) => s.trim())
      return { word: w, cn }
    })
    .filter((x) => x.word && x.cn)
  if (!pairs.length) {
    showToast('请按“英文=中文”格式输入，每行一个')
    return
  }
  const n = addCustomEnglish(pairs)
  quickEnglish.value = ''
  showToast(`✅ 成功追加 ${n} 个英语单词！`)
}

function addShopItem() {
  const name = newShopName.value.trim()
  const cost = parseInt(newShopCost.value, 10)
  if (!name || isNaN(cost) || cost <= 0) {
    showToast('请输入有效名称和星星数')
    return
  }
  store.profile.shopItems.push({ id: Date.now(), name, cost, emoji: '🎁' })
  newShopName.value = ''
  newShopCost.value = ''
  saveProfile()
  showToast('已添加新奖励')
}

function deleteShopItem(id) {
  store.profile.shopItems = store.profile.shopItems.filter((i) => i.id !== id)
  saveProfile()
}

// =========================================================================
// 服务器配置 / 备份恢复 / 退出
// =========================================================================
function saveServer() {
  saveServerSettings(form.pbUrl, form.audioUrl)
  form.pbUrl = store.pbUrl
  form.audioUrl = store.audioUrl
  showToast('☁️ 服务器与音频地址已保存')
}

async function copyBackup() {
  const text = backupProfileJson()
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text)
      showToast('📋 学习档案 JSON 已复制到剪贴板！')
      return
    }
    throw new Error('no clipboard')
  } catch {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(ta)
      showToast(ok ? '📋 学习档案 JSON 已复制到剪贴板！' : '复制失败，请检查浏览器权限')
    } catch {
      showToast('复制失败，请检查浏览器权限')
    }
  }
}

function openRestore() {
  showModal({
    emoji: '🔄',
    title: '恢复学习档案',
    bodyHtml: `<textarea id="restore-json-input" rows="4" class="w-full border-2 border-stone-200 rounded-xl p-2 text-xs font-mono" placeholder="粘贴备份的档案 JSON..."></textarea>`,
    buttons: [
      { text: '取消', cls: 'bg-stone-200 text-stone-700' },
      {
        text: '确认恢复',
        cls: 'bg-emerald-500 text-white',
        onClick: () => {
          try {
            const el = document.getElementById('restore-json-input')
            const data = JSON.parse(el ? el.value : '')
            if (!restoreProfile(data)) throw new Error('invalid')
            populate()
            showToast('🎉 学习档案恢复成功！')
          } catch {
            showToast('恢复失败：JSON 格式不正确')
          }
        },
      },
    ],
  })
}

function logout() {
  handleLogout()
  ui.parentUnlocked = false
  ui.tab = 'math'
  ui.sub = { math: 'calc', chinese: 'dictation', english: 'listen', vault: 'monsters' }
  showToast('已退出登录')
}

onMounted(() => {
  if (ui.parentUnlocked) populate()
  else genLock()
})
</script>
```

## File: components/PhonicsLab.vue
```vue
<template>
  <div class="bg-white border-4 border-indigo-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
    <!-- 模式切换 -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="btn-bounce px-3.5 py-1.5 rounded-xl text-xs font-extrabold border-2"
          :class="mode === 'free' ? 'bg-indigo-500 text-white border-indigo-500' : 'bg-white text-indigo-700 border-indigo-200'"
          @click="switchMode('free')"
        >
          🧩 自由拼词
        </button>
        <button
          type="button"
          class="btn-bounce px-3.5 py-1.5 rounded-xl text-xs font-extrabold border-2"
          :class="mode === 'quiz' ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-amber-700 border-amber-200'"
          @click="switchMode('quiz')"
        >
          🎯 听音拼词
        </button>
      </div>
      <div v-if="mode === 'quiz'" class="text-xs font-extrabold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full">
        已拼对 {{ wins }} 词 · 每词 +2⭐
      </div>
    </div>

    <!-- 听音拼词目标条 -->
    <div
      v-if="mode === 'quiz' && target"
      class="bg-amber-50 border-2 border-amber-300 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3"
    >
      <div class="flex items-center gap-3">
        <button
          type="button"
          class="btn-bounce w-12 h-12 rounded-2xl bg-amber-500 text-white text-2xl shadow-sm flex items-center justify-center shrink-0"
          @click="playTarget"
        >
          🔊
        </button>
        <div>
          <div class="text-sm font-extrabold text-amber-900">{{ target.emoji }} {{ target.cn }}</div>
          <div class="text-[11px] font-bold text-amber-700">选对首字母 + 词尾，拼出这个单词</div>
        </div>
      </div>
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="btn-bounce bg-emerald-500 text-white font-extrabold px-4 py-2 rounded-xl text-xs sm:text-sm"
          @click="checkQuiz"
        >
          ✅ 提交检验
        </button>
        <button
          type="button"
          class="btn-bounce bg-white border border-amber-300 text-amber-800 font-bold px-3 py-2 rounded-xl text-xs"
          @click="nextQuiz"
        >
          换一词
        </button>
      </div>
    </div>

    <!-- 拼词展示台 -->
    <div class="bg-gradient-to-b from-indigo-50/70 to-violet-50/40 border-2 border-indigo-100 rounded-2xl p-5 text-center space-y-3">
      <div class="flex items-center justify-center gap-2 sm:gap-3 text-3xl sm:text-4xl font-extrabold">
        <button
          type="button"
          class="btn-bounce w-16 h-16 rounded-2xl bg-sky-100 border-2 border-sky-300 text-sky-800 flex items-center justify-center"
          @click="speakLetter(onset)"
        >
          {{ onset }}
        </button>
        <span class="text-stone-400">+</span>
        <button
          type="button"
          class="btn-bounce min-w-[72px] h-16 px-3 rounded-2xl bg-emerald-100 border-2 border-emerald-300 text-emerald-800 flex items-center justify-center"
          @click="speakLetter(rime)"
        >
          {{ rime }}
        </button>
        <span class="text-stone-400">=</span>
        <button
          type="button"
          class="btn-bounce min-w-[104px] h-16 px-4 rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-500 text-white border-2 border-indigo-600 shadow-md flex items-center justify-center tracking-wide"
          :class="{ 'animate-pop': popKey }"
          @click="playCombined"
        >
          {{ combined }}
        </button>
      </div>

      <div v-if="mode === 'free' && matched" class="inline-flex items-center gap-2 bg-white border-2 border-emerald-200 rounded-full px-4 py-1.5 text-sm font-extrabold text-emerald-800">
        <span class="text-2xl">{{ matched.emoji }}</span>
        <span>{{ matched.cn }}</span>
      </div>
      <div v-else-if="feedback" class="text-sm font-extrabold" :class="feedbackCls">{{ feedback }}</div>
      <div v-else class="text-xs font-bold text-stone-400">
        {{ mode === 'free' ? '换个字母试试，拼出真单词！' : '拼好后点上方「提交检验」' }}
      </div>

      <div class="flex items-center justify-center gap-2">
        <button
          type="button"
          class="btn-bounce bg-indigo-500 text-white font-extrabold px-5 py-2 rounded-2xl text-sm shadow-sm"
          @click="playCombined"
        >
          🔊 读出单词
        </button>
        <button
          v-if="mode === 'free'"
          type="button"
          class="btn-bounce bg-white border-2 border-indigo-200 text-indigo-700 font-extrabold px-4 py-2 rounded-2xl text-sm"
          @click="randomWord"
        >
          🎲 随机一词
        </button>
      </div>
    </div>

    <!-- 下方：首字母 & 词尾积木盘 -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
      <div class="bg-sky-50/70 border-2 border-sky-200 rounded-2xl p-3 space-y-2">
        <div class="text-xs font-extrabold text-sky-800">① 选首字母</div>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="o in ONSETS"
            :key="o"
            type="button"
            class="btn-bounce w-11 h-11 rounded-2xl border-2 text-lg font-extrabold"
            :class="onset === o ? 'bg-sky-500 border-sky-500 text-white shadow-xs' : 'bg-white border-sky-200 text-sky-800 hover:bg-sky-100'"
            @click="pickOnset(o)"
          >
            {{ o }}
          </button>
        </div>
      </div>

      <div class="bg-emerald-50/70 border-2 border-emerald-200 rounded-2xl p-3 space-y-2">
        <div class="text-xs font-extrabold text-emerald-800">② 选词尾（Word Family）</div>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="r in RIMES"
            :key="r"
            type="button"
            class="btn-bounce min-w-[56px] h-11 px-3 rounded-2xl border-2 text-base font-extrabold"
            :class="rime === r ? 'bg-emerald-500 border-emerald-500 text-white shadow-xs' : 'bg-white border-emerald-200 text-emerald-800 hover:bg-emerald-100'"
            @click="pickRime(r)"
          >
            -{{ r }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { recordStat, rewardStars } from '../store/app.js'
import { speak, playClickSfx, playMagicMergeSound, playWrongSound } from '../utils/audio.js'

const ONSETS = ['b', 'c', 'd', 'f', 'h', 'j', 'l', 'm', 'n', 'p', 'r', 's', 't', 'w']
const RIMES = ['at', 'an', 'ap', 'ag', 'ad', 'en', 'et', 'ig', 'in', 'ip', 'og', 'op', 'ot', 'ug', 'un', 'ut']

const WORD_ENTRIES = [
  // -at
  { o: 'c', r: 'at', emoji: '🐱', cn: '小猫' },
  { o: 'h', r: 'at', emoji: '🎩', cn: '帽子' },
  { o: 'b', r: 'at', emoji: '🦇', cn: '球棒/蝙蝠' },
  { o: 'm', r: 'at', emoji: '🧘', cn: '垫子' },
  { o: 'r', r: 'at', emoji: '🐀', cn: '老鼠' },
  { o: 'f', r: 'at', emoji: '🐻', cn: '胖胖的' },
  { o: 's', r: 'at', emoji: '🪑', cn: '坐下(过去式)' },
  // -an
  { o: 'f', r: 'an', emoji: '🪭', cn: '风扇' },
  { o: 'm', r: 'an', emoji: '👨', cn: '男人' },
  { o: 'c', r: 'an', emoji: '🥫', cn: '易拉罐/能' },
  { o: 'p', r: 'an', emoji: '🍳', cn: '平底锅' },
  { o: 'r', r: 'an', emoji: '🏃', cn: '跑(过去式)' },
  // -ap
  { o: 'c', r: 'ap', emoji: '🧢', cn: '鸭舌帽' },
  { o: 'm', r: 'ap', emoji: '🗺️', cn: '地图' },
  { o: 't', r: 'ap', emoji: '🚰', cn: '水龙头' },
  { o: 'n', r: 'ap', emoji: '😴', cn: '打盹' },
  // -ag
  { o: 'b', r: 'ag', emoji: '👜', cn: '书包/袋子' },
  { o: 't', r: 'ag', emoji: '🏷️', cn: '标签' },
  { o: 'r', r: 'ag', emoji: '🧻', cn: '抹布' },
  // -ad
  { o: 'd', r: 'ad', emoji: '👨', cn: '爸爸' },
  { o: 's', r: 'ad', emoji: '😢', cn: '难过' },
  { o: 'b', r: 'ad', emoji: '👎', cn: '坏的' },
  { o: 'm', r: 'ad', emoji: '😠', cn: '生气的' },
  // -en
  { o: 'h', r: 'en', emoji: '🐔', cn: '母鸡' },
  { o: 'p', r: 'en', emoji: '🖊️', cn: '钢笔' },
  { o: 'm', r: 'en', emoji: '👥', cn: '男人们' },
  { o: 't', r: 'en', emoji: '🔟', cn: '十' },
  // -et
  { o: 'p', r: 'et', emoji: '🐾', cn: '宠物' },
  { o: 'n', r: 'et', emoji: '🥅', cn: '网' },
  { o: 'w', r: 'et', emoji: '💧', cn: '湿的' },
  { o: 'j', r: 'et', emoji: '✈️', cn: '喷气机' },
  // -ig
  { o: 'p', r: 'ig', emoji: '🐷', cn: '小猪' },
  { o: 'b', r: 'ig', emoji: '🐘', cn: '大的' },
  { o: 'd', r: 'ig', emoji: '⛏️', cn: '挖' },
  { o: 'w', r: 'ig', emoji: '💇', cn: '假发' },
  // -in
  { o: 'p', r: 'in', emoji: '📌', cn: '大头针' },
  { o: 'f', r: 'in', emoji: '🦈', cn: '鱼鳍' },
  { o: 'w', r: 'in', emoji: '🏆', cn: '赢' },
  { o: 't', r: 'in', emoji: '🥫', cn: '铁罐' },
  // -ip
  { o: 'l', r: 'ip', emoji: '👄', cn: '嘴唇' },
  { o: 't', r: 'ip', emoji: '💡', cn: '小提示' },
  { o: 's', r: 'ip', emoji: '🥤', cn: '小口喝' },
  // -og
  { o: 'd', r: 'og', emoji: '🐶', cn: '小狗' },
  { o: 'f', r: 'og', emoji: '🌫️', cn: '大雾' },
  { o: 'l', r: 'og', emoji: '🪵', cn: '原木' },
  { o: 'j', r: 'og', emoji: '🏃', cn: '慢跑' },
  // -op
  { o: 'h', r: 'op', emoji: '🐇', cn: '单脚跳' },
  { o: 'm', r: 'op', emoji: '🧹', cn: '拖把' },
  { o: 't', r: 'op', emoji: '🔝', cn: '陀螺/顶部' },
  { o: 'p', r: 'op', emoji: '🎈', cn: '砰地爆开' },
  // -ot
  { o: 'h', r: 'ot', emoji: '🔥', cn: '热的' },
  { o: 'p', r: 'ot', emoji: '🍲', cn: '锅' },
  { o: 'd', r: 'ot', emoji: '⚫', cn: '圆点' },
  { o: 'l', r: 'ot', emoji: '✨', cn: '很多' },
  // -ug
  { o: 'b', r: 'ug', emoji: '🐞', cn: '小虫子' },
  { o: 'm', r: 'ug', emoji: '☕', cn: '马克杯' },
  { o: 'r', r: 'ug', emoji: '🧶', cn: '地毯' },
  { o: 'h', r: 'ug', emoji: '🤗', cn: '拥抱' },
  // -un
  { o: 's', r: 'un', emoji: '☀️', cn: '太阳' },
  { o: 'r', r: 'un', emoji: '🏃', cn: '跑步' },
  { o: 'f', r: 'un', emoji: '🎉', cn: '乐趣' },
  { o: 'b', r: 'un', emoji: '🥯', cn: '小面包' },
  // -ut
  { o: 'c', r: 'ut', emoji: '✂️', cn: '剪开' },
  { o: 'n', r: 'ut', emoji: '🥜', cn: '坚果' },
  { o: 'h', r: 'ut', emoji: '🛖', cn: '小屋' },
]

const WORD_MAP = Object.fromEntries(WORD_ENTRIES.map((e) => [`${e.o}${e.r}`, e]))

const mode = ref('free') // free | quiz
const onset = ref('c')
const rime = ref('at')
const popKey = ref(0)
const target = ref(null)
const wins = ref(0)
const feedback = ref('')
const feedbackCls = ref('')

const combined = computed(() => `${onset.value}${rime.value}`)
const matched = computed(() => WORD_MAP[combined.value] || null)

function triggerPop() {
  popKey.value = 0
  requestAnimationFrame(() => {
    popKey.value = 1
  })
}

function speakLetter(txt) {
  playClickSfx()
  speak(txt, 'en-US', 0.8)
}

function playCombined() {
  triggerPop()
  speak(combined.value, 'en-US', 0.82, `en_${combined.value}`)
}

function pickOnset(o) {
  playClickSfx()
  onset.value = o
  if (mode.value === 'free') playCombined()
}

function pickRime(r) {
  playClickSfx()
  rime.value = r
  if (mode.value === 'free') playCombined()
}

function randomWord() {
  const e = WORD_ENTRIES[Math.floor(Math.random() * WORD_ENTRIES.length)]
  onset.value = e.o
  rime.value = e.r
  playClickSfx()
  playCombined()
}

function switchMode(next) {
  mode.value = next
  feedback.value = ''
  if (next === 'quiz') nextQuiz()
}

function nextQuiz() {
  target.value = WORD_ENTRIES[Math.floor(Math.random() * WORD_ENTRIES.length)]
  feedback.value = ''
  playTarget()
}

function playTarget() {
  if (!target.value) return
  const w = `${target.value.o}${target.value.r}`
  speak(w, 'en-US', 0.82, `en_${w}`)
}

function checkQuiz() {
  if (!target.value) return
  const ok = onset.value === target.value.o && rime.value === target.value.r
  if (ok) {
    wins.value += 1
    playMagicMergeSound()
    recordStat('english', true)
    rewardStars(2, 'english')
    feedback.value = `🎉 拼对啦！${target.value.o}${target.value.r} = ${target.value.cn} (+2⭐)`
    feedbackCls.value = 'text-emerald-600'
    setTimeout(() => {
      if (mode.value === 'quiz') nextQuiz()
    }, 1050)
  } else {
    playWrongSound()
    recordStat('english', false)
    const hints = []
    if (onset.value !== target.value.o) hints.push('首字母')
    if (rime.value !== target.value.r) hints.push('词尾')
    feedback.value = `💡 再听听，检查一下：${hints.join('、')}`
    feedbackCls.value = 'text-rose-500'
    playTarget()
  }
}
</script>
```

## File: components/PinyinLab.vue
```vue
<template>
  <div class="bg-white border-4 border-pink-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
    <!-- 模式切换：自由拼装 / 听音拼一拼 -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="btn-bounce px-3.5 py-1.5 rounded-xl text-xs font-extrabold border-2"
          :class="mode === 'free' ? 'bg-pink-500 text-white border-pink-500' : 'bg-white text-pink-700 border-pink-200'"
          @click="switchMode('free')"
        >
          🚂 自由拼装
        </button>
        <button
          type="button"
          class="btn-bounce px-3.5 py-1.5 rounded-xl text-xs font-extrabold border-2"
          :class="mode === 'challenge' ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-amber-700 border-amber-200'"
          @click="switchMode('challenge')"
        >
          🎯 听音拼一拼
        </button>
      </div>
      <div v-if="mode === 'challenge'" class="text-xs font-extrabold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full">
        已拼对 {{ challengeWins }} 题 · 每题 +2⭐
      </div>
    </div>

    <!-- 听音拼一拼目标条 -->
    <div
      v-if="mode === 'challenge' && target"
      class="bg-amber-50 border-2 border-amber-300 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3"
    >
      <div class="flex items-center gap-3">
        <button
          type="button"
          class="btn-bounce w-12 h-12 rounded-2xl bg-amber-500 text-white text-2xl shadow-sm flex items-center justify-center shrink-0"
          @click="playTarget"
        >
          🔊
        </button>
        <div>
          <div class="text-xs font-extrabold text-amber-900">请拼出「{{ target.char }}」的拼音</div>
          <div class="text-[11px] font-bold text-amber-700 mt-0.5">选好声母、韵母、声调，点「提交检验」</div>
        </div>
      </div>
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="btn-bounce bg-emerald-500 text-white font-extrabold px-4 py-2 rounded-xl text-xs sm:text-sm shadow-2xs"
          @click="checkChallenge"
        >
          ✅ 提交检验
        </button>
        <button
          type="button"
          class="btn-bounce bg-white border border-amber-300 text-amber-800 font-bold px-3 py-2 rounded-xl text-xs"
          @click="nextChallenge"
        >
          换一题
        </button>
      </div>
    </div>

    <!-- 顶部：声调小车滑轨 + 拼装结果 -->
    <div class="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
      <!-- 左侧：声调小车滑轨（SVG 可视化四声走向） -->
      <div class="md:col-span-6 bg-gradient-to-b from-sky-50 to-pink-50/50 border-2 border-pink-100 rounded-2xl p-4 space-y-3">
        <div class="flex items-center justify-between text-xs font-extrabold">
          <span class="text-pink-700">🚂 声调小车滑轨</span>
          <span class="bg-white border border-pink-200 text-pink-700 px-2.5 py-0.5 rounded-full">
            {{ TONES[toneIdx].short }} · {{ TONES[toneIdx].desc }}
          </span>
        </div>

        <svg viewBox="0 0 260 110" class="w-full h-28 overflow-visible">
          <line x1="20" y1="30" x2="240" y2="30" stroke="#FBCFE8" stroke-width="2" stroke-dasharray="5 5" />
          <line x1="20" y1="60" x2="240" y2="60" stroke="#FBCFE8" stroke-width="2" stroke-dasharray="5 5" />
          <line x1="20" y1="90" x2="240" y2="90" stroke="#FBCFE8" stroke-width="2" stroke-dasharray="5 5" />
          <path
            :d="TONES[toneIdx].path"
            fill="none"
            stroke="#EC4899"
            stroke-width="6"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <circle :cx="TONES[toneIdx].start.x" :cy="TONES[toneIdx].start.y" r="5" fill="#F472B6" />
          <circle :cx="TONES[toneIdx].end.x" :cy="TONES[toneIdx].end.y" r="5" fill="#DB2777" />
          <g
            :style="{
              transform: `translate(${carPos.x}px, ${carPos.y - 14}px)`,
              transition: 'transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1)',
            }"
          >
            <rect x="-18" y="-12" width="36" height="18" rx="6" fill="#0EA5E9" stroke="#0369A1" stroke-width="2" />
            <rect x="-10" y="-18" width="20" height="9" rx="4" fill="#38BDF8" stroke="#0369A1" stroke-width="1.5" />
            <circle cx="-10" cy="7" r="4.5" fill="#334155" />
            <circle cx="10" cy="7" r="4.5" fill="#334155" />
          </g>
        </svg>

        <!-- 四声选择按钮 -->
        <div class="grid grid-cols-4 gap-2">
          <button
            v-for="(t, i) in TONES"
            :key="t.id"
            type="button"
            class="btn-bounce py-2 rounded-xl border-2 text-center transition"
            :class="
              toneIdx === i
                ? 'bg-pink-500 border-pink-500 text-white shadow-xs'
                : 'bg-white border-pink-200 text-pink-700 hover:bg-pink-50'
            "
            @click="selectTone(i)"
          >
            <div class="text-lg font-extrabold leading-none">{{ t.mark }}</div>
            <div class="text-[11px] font-bold mt-1">{{ t.short }}</div>
          </button>
        </div>
      </div>

      <!-- 右侧：拼装结果与朗读 -->
      <div class="md:col-span-6 text-center space-y-3 bg-amber-50/60 border-2 border-amber-200 rounded-2xl p-5">
        <div class="text-xs font-extrabold text-amber-800">
          {{ mode === 'challenge' ? '当前拼出的音节' : '拼一拼，点喇叭听发音' }}
        </div>
        <div class="flex items-center justify-center gap-2 sm:gap-3 text-2xl sm:text-4xl font-extrabold">
          <span class="min-w-[56px] h-16 px-2 rounded-2xl bg-sky-100 border-2 border-sky-300 text-sky-800 flex items-center justify-center">
            {{ initial }}
          </span>
          <span class="text-stone-400">+</span>
          <span class="min-w-[64px] h-16 px-2 rounded-2xl bg-emerald-100 border-2 border-emerald-300 text-emerald-800 flex items-center justify-center">
            {{ tonedFinal }}
          </span>
          <span class="text-stone-400">=</span>
          <button
            type="button"
            class="btn-bounce min-w-[88px] h-16 px-4 rounded-2xl bg-gradient-to-br from-pink-500 to-rose-500 text-white border-2 border-rose-600 shadow-md flex items-center justify-center"
            :class="{ 'animate-pop': popKey }"
            @click="playCombined"
          >
            {{ combinedSyllable }}
          </button>
        </div>

        <div v-if="mode === 'free' && sampleChar" class="inline-flex items-center gap-2 bg-white border border-amber-200 rounded-full px-4 py-1.5 text-sm font-extrabold text-stone-700">
          <span>例字：</span>
          <span class="text-xl text-rose-600">{{ sampleChar }}</span>
        </div>
        <div v-else-if="challengeFeedback" class="text-sm font-extrabold" :class="challengeFeedbackCls">
          {{ challengeFeedback }}
        </div>
        <div v-else class="text-xs font-bold text-stone-400">
          听听「{{ combinedSyllable }}」的读音
        </div>

        <div class="flex items-center justify-center gap-2 pt-1">
          <button
            type="button"
            class="btn-bounce bg-pink-500 text-white font-extrabold px-5 py-2.5 rounded-2xl text-sm shadow-sm"
            @click="playCombined"
          >
            🔊 拼读发音
          </button>
          <button
            v-if="mode === 'free'"
            type="button"
            class="btn-bounce bg-white border-2 border-amber-300 text-amber-800 font-extrabold px-4 py-2.5 rounded-2xl text-sm"
            @click="randomCombo"
          >
            🎲 随机拼一个
          </button>
        </div>
      </div>
    </div>

    <!-- 下方：声母 & 韵母积木盘（支持复韵母） -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
      <div class="bg-sky-50/70 border-2 border-sky-200 rounded-2xl p-3 space-y-2">
        <div class="text-xs font-extrabold text-sky-800">① 选声母</div>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="ch in INITIALS"
            :key="ch"
            type="button"
            class="btn-bounce w-11 h-11 rounded-2xl border-2 text-lg font-extrabold"
            :class="
              initial === ch
                ? 'bg-sky-500 border-sky-500 text-white shadow-xs'
                : 'bg-white border-sky-200 text-sky-800 hover:bg-sky-100'
            "
            @click="selectInitial(ch)"
          >
            {{ ch }}
          </button>
        </div>
      </div>

      <div class="bg-emerald-50/70 border-2 border-emerald-200 rounded-2xl p-3 space-y-2">
        <div class="flex items-center justify-between">
          <div class="text-xs font-extrabold text-emerald-800">② 选韵母</div>
          <span class="text-[11px] font-bold text-emerald-700">单韵母 + 常用复韵母</span>
        </div>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="v in FINALS"
            :key="v"
            type="button"
            class="btn-bounce min-w-[46px] h-11 px-2.5 rounded-2xl border-2 text-base font-extrabold"
            :class="
              finalVowel === v
                ? 'bg-emerald-500 border-emerald-500 text-white shadow-xs'
                : 'bg-white border-emerald-200 text-emerald-800 hover:bg-emerald-100'
            "
            @click="selectFinal(v)"
          >
            {{ v }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { recordStat, rewardStars } from '../store/app.js'
import { speak, playClickSfx, playCorrectSound, playWrongSound, playMagicMergeSound } from '../utils/audio.js'

const INITIALS = ['b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h']
const FINALS = ['a', 'o', 'e', 'i', 'u', 'ai', 'ei', 'ui', 'ao', 'ou', 'iu']

const TONE_MARKS = {
  a: ['ā', 'á', 'ǎ', 'à'],
  o: ['ō', 'ó', 'ǒ', 'ò'],
  e: ['ē', 'é', 'ě', 'è'],
  i: ['ī', 'í', 'ǐ', 'ì'],
  u: ['ū', 'ú', 'ǔ', 'ù'],
}

function applyTone(vowel, tIdx) {
  if (vowel.length === 1) return TONE_MARKS[vowel]?.[tIdx] || vowel
  // 复韵母标调规则：有 a/o/e 标在上面；ui/iu 标在后一个字母
  if (vowel.includes('a')) return vowel.replace('a', TONE_MARKS.a[tIdx])
  if (vowel.includes('o')) return vowel.replace('o', TONE_MARKS.o[tIdx])
  if (vowel.includes('e')) return vowel.replace('e', TONE_MARKS.e[tIdx])
  if (vowel === 'ui') return `u${TONE_MARKS.i[tIdx]}`
  if (vowel === 'iu') return `i${TONE_MARKS.u[tIdx]}`
  return vowel
}

const TONES = [
  { id: 1, mark: 'ˉ', short: '一声', desc: '平平走', path: 'M 26 30 L 234 30', start: { x: 26, y: 30 }, end: { x: 234, y: 30 } },
  { id: 2, mark: 'ˊ', short: '二声', desc: '往上爬', path: 'M 26 84 L 234 26', start: { x: 26, y: 84 }, end: { x: 234, y: 26 } },
  { id: 3, mark: 'ˇ', short: '三声', desc: '先降再升', path: 'M 26 54 L 130 92 L 234 38', start: { x: 26, y: 54 }, end: { x: 234, y: 38 } },
  { id: 4, mark: 'ˋ', short: '四声', desc: '往下冲', path: 'M 26 26 L 234 88', start: { x: 26, y: 26 }, end: { x: 234, y: 88 } },
]

// 常见单韵母 + 复韵母例字表
const ENTRIES = [
  { i: 'b', f: 'a', t: 0, ch: '八' }, { i: 'b', f: 'a', t: 1, ch: '拔' }, { i: 'b', f: 'a', t: 2, ch: '把' }, { i: 'b', f: 'a', t: 3, ch: '爸' },
  { i: 'b', f: 'o', t: 0, ch: '波' }, { i: 'b', f: 'i', t: 2, ch: '笔' }, { i: 'b', f: 'u', t: 3, ch: '不' },
  { i: 'b', f: 'ai', t: 1, ch: '白' }, { i: 'b', f: 'ai', t: 2, ch: '百' }, { i: 'b', f: 'ei', t: 0, ch: '杯' }, { i: 'b', f: 'ao', t: 0, ch: '包' },
  { i: 'p', f: 'a', t: 1, ch: '爬' }, { i: 'p', f: 'o', t: 0, ch: '坡' }, { i: 'p', f: 'i', t: 1, ch: '皮' },
  { i: 'p', f: 'ai', t: 1, ch: '排' }, { i: 'p', f: 'ao', t: 2, ch: '跑' },
  { i: 'm', f: 'a', t: 0, ch: '妈' }, { i: 'm', f: 'a', t: 2, ch: '马' }, { i: 'm', f: 'i', t: 2, ch: '米' }, { i: 'm', f: 'u', t: 3, ch: '木' },
  { i: 'm', f: 'ai', t: 2, ch: '买' }, { i: 'm', f: 'ei', t: 2, ch: '美' }, { i: 'm', f: 'ao', t: 0, ch: '猫' }, { i: 'm', f: 'ao', t: 1, ch: '毛' },
  { i: 'f', f: 'a', t: 0, ch: '发' }, { i: 'f', f: 'u', t: 3, ch: '父' }, { i: 'f', f: 'ei', t: 0, ch: '飞' },
  { i: 'd', f: 'a', t: 2, ch: '打' }, { i: 'd', f: 'a', t: 3, ch: '大' }, { i: 'd', f: 'i', t: 3, ch: '地' }, { i: 'd', f: 'u', t: 1, ch: '读' },
  { i: 'd', f: 'ai', t: 3, ch: '带' }, { i: 'd', f: 'ao', t: 0, ch: '刀' }, { i: 'd', f: 'ui', t: 3, ch: '对' },
  { i: 't', f: 'a', t: 0, ch: '他' }, { i: 't', f: 'u', t: 2, ch: '土' }, { i: 't', f: 'u', t: 3, ch: '兔' },
  { i: 't', f: 'ao', t: 1, ch: '桃' }, { i: 't', f: 'ou', t: 1, ch: '头' },
  { i: 'n', f: 'i', t: 2, ch: '你' }, { i: 'n', f: 'a', t: 1, ch: '拿' }, { i: 'n', f: 'ai', t: 2, ch: '奶' }, { i: 'n', f: 'iu', t: 1, ch: '牛' },
  { i: 'l', f: 'e', t: 3, ch: '乐' }, { i: 'l', f: 'i', t: 1, ch: '梨' }, { i: 'l', f: 'u', t: 3, ch: '路' },
  { i: 'l', f: 'ai', t: 1, ch: '来' }, { i: 'l', f: 'ao', t: 2, ch: '老' }, { i: 'l', f: 'iu', t: 3, ch: '六' },
  { i: 'g', f: 'e', t: 0, ch: '歌' }, { i: 'g', f: 'e', t: 3, ch: '个' }, { i: 'g', f: 'u', t: 2, ch: '鼓' },
  { i: 'g', f: 'ao', t: 0, ch: '高' }, { i: 'g', f: 'ou', t: 2, ch: '狗' },
  { i: 'k', f: 'e', t: 2, ch: '可' }, { i: 'k', f: 'e', t: 3, ch: '课' }, { i: 'k', f: 'u', t: 0, ch: '哭' },
  { i: 'k', f: 'ai', t: 0, ch: '开' }, { i: 'k', f: 'ou', t: 2, ch: '口' },
  { i: 'h', f: 'e', t: 1, ch: '河' }, { i: 'h', f: 'u', t: 2, ch: '虎' },
  { i: 'h', f: 'ai', t: 2, ch: '海' }, { i: 'h', f: 'ao', t: 2, ch: '好' }, { i: 'h', f: 'ui', t: 3, ch: '会' },
]

const SAMPLE_MAP = Object.fromEntries(ENTRIES.map((e) => [`${e.i}${applyTone(e.f, e.t)}`, e.ch]))

const mode = ref('free') // free | challenge
const initial = ref('b')
const finalVowel = ref('a')
const toneIdx = ref(0)
const popKey = ref(0)

const target = ref(null)
const challengeWins = ref(0)
const challengeFeedback = ref('')
const challengeFeedbackCls = ref('')

const tonedFinal = computed(() => applyTone(finalVowel.value, toneIdx.value))
const combinedSyllable = computed(() => `${initial.value}${tonedFinal.value}`)
const sampleChar = computed(() => SAMPLE_MAP[combinedSyllable.value] || '')
const carPos = computed(() => TONES[toneIdx.value].end)

function triggerPop() {
  popKey.value = 0
  requestAnimationFrame(() => {
    popKey.value = 1
  })
}

function playCombined() {
  triggerPop()
  const text = sampleChar.value || combinedSyllable.value
  speak(text, 'zh-CN', 0.85, sampleChar.value ? `hz_${sampleChar.value}` : undefined)
}

function selectInitial(ch) {
  playClickSfx()
  initial.value = ch
  if (mode.value === 'free') playCombined()
}

function selectFinal(v) {
  playClickSfx()
  finalVowel.value = v
  if (mode.value === 'free') playCombined()
}

function selectTone(i) {
  playClickSfx()
  toneIdx.value = i
  if (mode.value === 'free') playCombined()
}

function randomCombo() {
  const pick = ENTRIES[Math.floor(Math.random() * ENTRIES.length)]
  initial.value = pick.i
  finalVowel.value = pick.f
  toneIdx.value = pick.t
  playClickSfx()
  playCombined()
}

function switchMode(next) {
  mode.value = next
  challengeFeedback.value = ''
  if (next === 'challenge') nextChallenge()
}

function nextChallenge() {
  const pick = ENTRIES[Math.floor(Math.random() * ENTRIES.length)]
  target.value = { ...pick, syllable: `${pick.i}${applyTone(pick.f, pick.t)}` }
  challengeFeedback.value = ''
  playTarget()
}

function playTarget() {
  if (!target.value) return
  speak(target.value.ch, 'zh-CN', 0.85, `hz_${target.value.ch}`)
}

function checkChallenge() {
  if (!target.value) return
  const ok =
    initial.value === target.value.i &&
    finalVowel.value === target.value.f &&
    toneIdx.value === target.value.t
  if (ok) {
    challengeWins.value += 1
    playMagicMergeSound()
    recordStat('chinese', true)
    rewardStars(2, 'chinese')
    challengeFeedback.value = `🎉 拼对啦！${target.value.ch} = ${target.value.syllable} (+2⭐)`
    challengeFeedbackCls.value = 'text-emerald-600'
    setTimeout(() => {
      if (mode.value === 'challenge') nextChallenge()
    }, 1050)
  } else {
    playWrongSound()
    recordStat('chinese', false)
    const hints = []
    if (initial.value !== target.value.i) hints.push('声母')
    if (finalVowel.value !== target.value.f) hints.push('韵母')
    if (toneIdx.value !== target.value.t) hints.push('声调')
    challengeFeedback.value = `💡 再检查一下：${hints.join('、')}`
    challengeFeedbackCls.value = 'text-rose-500'
    playTarget()
  }
}
</script>
```

## File: components/StudyHub.vue
```vue
<template>
  <section class="space-y-4">
    <!-- 顶部学科切换条（含返回课程冒险按钮） -->
    <div class="bg-white border-2 border-amber-200 rounded-2xl p-1.5 flex items-center gap-1.5 shadow-2xs">
      <button
        type="button"
        class="btn-bounce shrink-0 py-2.5 px-2.5 rounded-xl font-extrabold text-xs text-violet-700 bg-violet-50 border border-violet-200 hover:bg-violet-100"
        title="返回课程冒险地图"
        @click="backToAdventure"
      >
        ← 冒险
      </button>
      <button
        v-for="s in SUBJECTS"
        :key="s.id"
        type="button"
        class="btn-bounce flex-1 py-2.5 px-2 rounded-xl font-extrabold text-sm flex items-center justify-center gap-1.5 transition"
        :class="
          activeSubject === s.id
            ? s.activeCls
            : 'text-stone-500 hover:bg-stone-50'
        "
        @click="selectSubject(s.id)"
      >
        <span class="text-base leading-none">{{ s.icon }}</span>
        <span>{{ s.label }}</span>
      </button>
    </div>

    <KeepAlive>
      <component :is="currentComponent" :key="activeSubject" />
    </KeepAlive>
  </section>
</template>

<script setup>
import { computed, defineAsyncComponent } from 'vue'
import { ui, switchSubTab, switchTab } from '../store/ui.js'
import { stopSpeaking } from '../utils/audio.js'

function backToAdventure() {
  stopSpeaking()
  switchTab('challenge')
}

const SUBJECTS = [
  { id: 'math', icon: '🧮', label: '数学', activeCls: 'bg-sky-500 text-white shadow-sm' },
  { id: 'chinese', icon: '📖', label: '语文', activeCls: 'bg-rose-500 text-white shadow-sm' },
  { id: 'english', icon: '🔤', label: '英语', activeCls: 'bg-indigo-500 text-white shadow-sm' },
]

const COMPONENTS = {
  math: defineAsyncComponent(() => import('./MathModule.vue')),
  chinese: defineAsyncComponent(() => import('./ChineseModule.vue')),
  english: defineAsyncComponent(() => import('./EnglishModule.vue')),
}

const activeSubject = computed(() => ui.sub.study || 'math')
const currentComponent = computed(() => COMPONENTS[activeSubject.value] || COMPONENTS.math)

function selectSubject(id) {
  if (id === activeSubject.value) return
  stopSpeaking()
  switchSubTab('study', id)
}
</script>
```

## File: components/ToastHost.vue
```vue
<template>
  <div
    class="fixed top-16 left-1/2 -translate-x-1/2 bg-stone-800/90 text-white font-bold text-xs sm:text-sm px-5 py-2.5 rounded-full shadow-lg z-[110] whitespace-nowrap transition-opacity"
    :class="ui.toast.visible ? 'opacity-100' : 'opacity-0 pointer-events-none'"
  >
    {{ ui.toast.msg }}
  </div>
</template>

<script setup>
import { ui } from '../store/ui.js'
</script>
```

## File: components/VaultModule.vue
```vue
<template>
  <section class="space-y-4">
    <div class="flex bg-amber-100/80 p-1.5 rounded-2xl gap-1 overflow-x-auto no-scrollbar">
      <button
        class="flex-1 min-w-[74px] py-2.5 rounded-xl font-bold text-xs sm:text-sm"
        :class="ui.sub.vault === 'monsters' ? 'bg-white text-amber-800 shadow-sm' : 'text-amber-800/70'"
        @click="switchSubTab('vault', 'monsters')"
      >
        👾 错题
      </button>
      <button
        class="flex-1 min-w-[74px] py-2.5 rounded-xl font-bold text-xs sm:text-sm"
        :class="ui.sub.vault === 'shop' ? 'bg-white text-amber-800 shadow-sm' : 'text-amber-800/70'"
        @click="switchSubTab('vault', 'shop')"
      >
        🎁 商城
      </button>
      <button
        class="flex-1 min-w-[74px] py-2.5 rounded-xl font-bold text-xs sm:text-sm"
        :class="ui.sub.vault === 'ledger' ? 'bg-white text-amber-800 shadow-sm' : 'text-amber-800/70'"
        @click="switchSubTab('vault', 'ledger')"
      >
        📜 流水
      </button>
      <button
        class="flex-1 min-w-[74px] py-2.5 rounded-xl font-bold text-xs sm:text-sm"
        :class="ui.sub.vault === 'focus' ? 'bg-white text-amber-800 shadow-sm' : 'text-amber-800/70'"
        @click="switchSubTab('vault', 'focus')"
      >
        ⏱️ 专注
      </button>
    </div>

    <!-- ==================== 错题怪兽 ==================== -->
    <div v-show="ui.sub.vault === 'monsters'" class="space-y-3">
      <div class="bg-red-50 border-2 border-red-200 rounded-2xl p-3.5 flex items-center justify-between">
        <div>
          <h3 class="font-extrabold text-red-800">消灭错题怪兽，赢双倍星星！</h3>
          <p class="text-xs text-red-600 mt-0.5">每重新答对一道错题，奖励 +4⭐</p>
        </div>
        <span class="text-3xl">⚔️</span>
      </div>

      <div v-if="!wrongQuestions.length" class="col-span-full bg-white border-2 border-dashed border-emerald-200 rounded-3xl p-8 text-center">
        <div class="text-5xl mb-2">🛡️</div>
        <div class="font-extrabold text-emerald-700">太棒了！目前没有错题怪兽！</div>
      </div>

      <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        <div
          v-for="q in wrongQuestions"
          :key="q.id"
          class="bg-white border-2 border-red-100 rounded-2xl p-4 flex items-center justify-between shadow-sm"
        >
          <div class="min-w-0">
            <span class="text-xs font-bold bg-red-50 text-red-600 px-2 py-0.5 rounded-md">{{ q.type }}</span>
            <div class="font-extrabold text-stone-800 text-sm sm:text-base mt-1 break-words">{{ q.prompt }}</div>
          </div>
          <div class="flex shrink-0 flex-col sm:flex-row gap-1.5 ml-2">
            <button
              class="btn-bounce bg-sky-100 text-sky-700 font-extrabold text-xs px-3 py-2.5 rounded-xl border-2 border-sky-200"
              @click="openRetell(q)"
            >
              🗣️ 讲思路
            </button>
            <button
              class="btn-bounce bg-red-500 text-white font-extrabold text-xs px-3.5 py-2.5 rounded-xl shadow-sm"
              @click="fighting = q"
            >
              ⚔️ 消灭 (+4⭐)
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- ==================== 积分商城 ==================== -->
    <div v-show="ui.sub.vault === 'shop'" class="space-y-4">
      <div class="bg-gradient-to-r from-amber-100 to-yellow-100 border-2 border-amber-300 rounded-2xl p-4 flex items-center justify-between">
        <div>
          <div class="text-xs font-bold text-amber-700">当前可用星星</div>
          <div class="text-3xl font-extrabold text-amber-600 flex items-center gap-1 mt-0.5">
            <span>⭐</span> <span>{{ store.profile?.stars || 0 }}</span>
          </div>
        </div>
        <div class="text-4xl">🏪</div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div
          v-for="item in shopItems"
          :key="item.id"
          class="bg-white border-2 border-amber-200 rounded-3xl p-4 flex items-center justify-between shadow-sm"
        >
          <div class="flex items-center gap-3">
            <span class="text-4xl">{{ item.emoji || '🎁' }}</span>
            <div>
              <div class="font-extrabold text-stone-800">{{ item.name }}</div>
              <div class="text-sm font-extrabold text-amber-600 mt-0.5">⭐ {{ item.cost }} 颗星</div>
            </div>
          </div>
          <button
            class="btn-bounce px-4 py-2.5 rounded-2xl font-extrabold text-sm"
            :class="(store.profile?.stars || 0) >= item.cost ? 'bg-amber-500 text-white shadow-sm' : 'bg-stone-100 text-stone-400'"
            @click="redeemShopItem(item)"
          >
            兑换
          </button>
        </div>
      </div>

      <div class="bg-white border-2 border-stone-200 rounded-2xl p-4">
        <h3 class="font-extrabold text-stone-700 text-sm mb-2">📜 最近兑换记录</h3>
        <div v-if="redeemHistory.length" class="space-y-1.5 text-sm text-stone-600">
          <div
            v-for="h in redeemHistory"
            :key="h.id || h.time + h.name"
            class="flex items-center justify-between gap-2 bg-stone-50 border border-stone-100 rounded-xl px-3 py-2"
          >
            <div class="min-w-0">
              <div class="text-sm font-bold text-stone-700 truncate">🎁 {{ h.name }}</div>
              <div class="text-[11px] text-stone-400">{{ h.time }} (-{{ h.cost }}⭐)</div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <span
                class="text-[10px] font-extrabold px-2 py-0.5 rounded-full"
                :class="
                  h.status === 'pending'
                    ? 'bg-amber-100 text-amber-800'
                    : h.status === 'rejected'
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-emerald-100 text-emerald-700'
                "
              >
                {{ h.status === 'pending' ? '待家长确认' : h.status === 'rejected' ? '已退回' : '已完成' }}
              </span>
              <button
                v-if="h.status === 'pending'"
                type="button"
                class="text-[10px] font-bold text-rose-600 bg-white border border-rose-200 px-2 py-0.5 rounded-lg"
                @click="onCancelRedeem(h.id)"
              >
                取消
              </button>
            </div>
          </div>
        </div>
        <div v-else class="text-stone-400 text-xs">还没有兑换记录，快去攒星星吧！</div>
      </div>
    </div>

    <!-- ==================== 积分流水账本 ==================== -->
    <div v-show="ui.sub.vault === 'ledger'" class="space-y-3">
      <div class="bg-amber-50 border-2 border-amber-200 rounded-2xl p-4 flex items-center justify-between">
        <div>
          <div class="text-xs font-bold text-amber-700">当前星星余额</div>
          <div class="text-3xl font-extrabold text-amber-600 mt-0.5">⭐ {{ store.profile?.stars ?? 0 }}</div>
        </div>
        <div class="text-right text-[11px] font-bold text-stone-500">
          <div>共 {{ starLedger.length }} 笔记录</div>
          <div class="mt-0.5">只增不改 · 可追溯</div>
        </div>
      </div>

      <div v-if="!starLedger.length" class="bg-white border-2 border-dashed border-stone-200 rounded-3xl p-8 text-center text-sm font-bold text-stone-400">
        还没有星星流水记录
      </div>
      <div v-else class="bg-white border-2 border-stone-200 rounded-3xl divide-y divide-stone-100 overflow-hidden">
        <div v-for="l in starLedger" :key="l.id" class="px-4 py-3 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="text-sm font-extrabold text-stone-800 truncate">{{ l.reason }}</div>
            <div class="text-[11px] font-bold text-stone-400 mt-0.5">
              {{ String(l.time || '').slice(0, 16).replace('T', ' ') }} · 余额 ⭐{{ l.balanceAfter }}
            </div>
          </div>
          <span
            class="shrink-0 font-extrabold text-sm px-2.5 py-1 rounded-full"
            :class="l.delta >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'"
          >
            {{ l.delta >= 0 ? `+${l.delta}` : l.delta }}⭐
          </span>
        </div>
      </div>
    </div>

    <!-- ==================== 专注时刻 ==================== -->
    <FocusModule v-if="ui.sub.vault === 'focus'" />

    <!-- 讲题录音弹窗：孩子口头讲思路，家长后台可回放 -->
    <div
      v-if="retelling"
      class="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      @click.self="closeRetell"
    >
      <div class="bg-white rounded-3xl max-w-sm w-full p-6 text-center shadow-xl border-4 border-sky-200 animate-pop space-y-4">
        <div class="text-5xl">🗣️</div>
        <h3 class="text-xl font-extrabold text-stone-800">讲讲这道题</h3>
        <div class="bg-sky-50 border border-sky-100 rounded-2xl p-3 text-left">
          <div class="text-xs font-bold text-sky-600">{{ retelling.type }}</div>
          <div class="text-sm font-extrabold text-stone-800 mt-1 break-words">{{ retelling.prompt }}</div>
          <div class="text-xs text-stone-500 mt-1">正确答案：{{ retelling.answer }}</div>
        </div>
        <p class="text-xs text-stone-500">先自己想一想，再对着平板说出你的思路</p>

        <div class="flex flex-wrap justify-center gap-2">
          <button
            class="btn-bounce font-extrabold px-4 py-2.5 rounded-2xl text-sm border-2"
            :class="retellRecording ? 'animate-pulse bg-rose-500 text-white border-rose-500' : 'bg-rose-50 text-rose-700 border-rose-300'"
            @click="toggleRetellRecord"
          >
            {{ retellRecording ? '⏹️ 停止录音' : '🎙️ 开始录音' }}
          </button>
          <button
            v-if="retellUrl"
            class="btn-bounce bg-sky-50 text-sky-700 border-2 border-sky-300 font-extrabold px-4 py-2.5 rounded-2xl text-sm"
            @click="playRetell"
          >
            ▶️ 听我讲的
          </button>
        </div>
        <div v-if="retellSeconds" class="text-xs font-bold text-stone-400">已录 {{ retellSeconds }} 秒</div>

        <div class="flex flex-wrap justify-center gap-2">
          <button
            v-if="retellUrl"
            class="btn-bounce bg-teal-500 text-white font-extrabold px-5 py-2.5 rounded-2xl text-sm"
            @click="saveRetell"
          >
            ✅ 保存 (+3⭐)
          </button>
          <button
            class="btn-bounce bg-stone-200 text-stone-700 font-extrabold px-5 py-2.5 rounded-2xl text-sm"
            @click="closeRetell"
          >
            关闭
          </button>
        </div>
      </div>
    </div>

    <!-- 战斗弹窗（选择正确选项消灭错题怪兽） -->
    <div
      v-if="fighting"
      class="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      @click.self="fighting = null"
    >
      <div class="bg-white rounded-3xl max-w-sm w-full p-6 text-center shadow-xl border-4 border-amber-200 animate-pop space-y-4">
        <div class="text-5xl">👾</div>
        <h3 class="text-xl font-extrabold text-stone-800">消灭错题怪兽！</h3>
        <div class="text-lg font-extrabold text-stone-800 mb-1">{{ fighting.prompt }}</div>
        <div class="grid grid-cols-2 gap-2.5">
          <button
            v-for="(o, i) in fighting.options || []"
            :key="i"
            class="btn-bounce bg-amber-50 border-2 border-amber-200 rounded-xl py-3 font-extrabold text-stone-800 break-all"
            @click="resolveMonster(o)"
          >
            {{ o }}
          </button>
        </div>
        <button class="btn-bounce font-extrabold px-5 py-2.5 rounded-2xl text-sm bg-stone-200 text-stone-700" @click="fighting = null">
          先撤退
        </button>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, onBeforeUnmount, defineAsyncComponent } from 'vue'
import { store, saveProfile, rewardStars, redeemStarItem, rejectRedeem, noteMonsterDefeated } from '../store/app.js'
import { ui, switchSubTab, showModal, showToast, launchConfetti } from '../store/ui.js'
import { playCelebrateSound, playWrongSound } from '../utils/audio.js'
import { saveRecording } from '../utils/recordingStore.js'

const FocusModule = defineAsyncComponent(() => import('./FocusModule.vue'))

const fighting = ref(null)
const wrongQuestions = computed(() => store.profile?.wrongQuestions || [])
const shopItems = computed(() => store.profile?.shopItems || [])
const redeemHistory = computed(() => store.profile?.redeemHistory || [])
const starLedger = computed(() => store.profile?.starLedger || [])

// ---- 讲题录音 ----
const retelling = ref(null)
const retellRecording = ref(false)
const retellUrl = ref('')
const retellSeconds = ref(0)
let retellRec = null
let retellStream = null
let retellChunks = []
let retellTimer = null
let retellBlob = null

function openRetell(q) {
  stopRetellStream()
  retelling.value = q
  retellRecording.value = false
  retellUrl.value = ''
  retellBlob = null
  retellSeconds.value = 0
}

function closeRetell() {
  stopRetellStream()
  clearInterval(retellTimer)
  if (retellUrl.value) URL.revokeObjectURL(retellUrl.value)
  retellUrl.value = ''
  retelling.value = null
  retellRecording.value = false
  retellBlob = null
}

function stopRetellStream() {
  try {
    if (retellRec && retellRec.state === 'recording') retellRec.stop()
  } catch {}
  if (retellStream) retellStream.getTracks().forEach((t) => t.stop())
  retellStream = null
  retellRecording.value = false
}

async function toggleRetellRecord() {
  if (retellRecording.value) {
    stopRetellStream()
    return
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    showToast('当前浏览器不支持录音，请在 HTTPS 或安卓端使用')
    return
  }
  try {
    retellStream = await navigator.mediaDevices.getUserMedia({ audio: true })
    retellChunks = []
    retellBlob = null
    retellSeconds.value = 0
    retellRec = new MediaRecorder(retellStream)
    retellRec.ondataavailable = (e) => {
      if (e.data.size > 0) retellChunks.push(e.data)
    }
    retellRec.onstop = () => {
      if (retellUrl.value) URL.revokeObjectURL(retellUrl.value)
      retellBlob = new Blob(retellChunks, { type: retellChunks[0]?.type || 'audio/webm' })
      retellUrl.value = URL.createObjectURL(retellBlob)
      retellRecording.value = false
      clearInterval(retellTimer)
      showToast('🎙️ 录好啦，点“听我讲的”检查一下')
    }
    retellRec.start()
    retellRecording.value = true
    clearInterval(retellTimer)
    retellTimer = setInterval(() => { retellSeconds.value++ }, 1000)
  } catch {
    showToast('未获取到麦克风权限，请在浏览器设置中允许')
  }
}

function playRetell() {
  if (!retellUrl.value) return
  new Audio(retellUrl.value).play().catch(() => showToast('播放失败，请再试一次'))
}

async function saveRetell() {
  if (!retellBlob || !retelling.value) return
  try {
    const q = retelling.value
    const meta = await saveRecording(
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        childId: store.profile?.childId || 'default',
        wrongId: q.id,
        prompt: q.prompt,
        answer: q.answer,
        subject: q.subject || '',
        seconds: retellSeconds.value,
      },
      retellBlob,
    )
    if (!Array.isArray(store.profile.retellRecords)) store.profile.retellRecords = []
    store.profile.retellRecords.unshift(meta)
    store.profile.retellRecords = store.profile.retellRecords.slice(0, 100)
    rewardStars(3)
    closeRetell()
    playCelebrateSound()
    showToast('🎉 讲题录音已保存，+3⭐ 爸爸妈妈可以在家长后台听到')
  } catch (e) {
    showToast('录音保存失败：' + (e?.message || '请检查浏览器存储设置'))
  }
}

onBeforeUnmount(() => {
  stopRetellStream()
  clearInterval(retellTimer)
  if (retellUrl.value) URL.revokeObjectURL(retellUrl.value)
})

function resolveMonster(sel) {
  const q = fighting.value
  if (!q) return
  const list = store.profile.wrongQuestions
  const idx = list.findIndex((i) => i.id === q.id)
  if (idx === -1) {
    fighting.value = null
    return
  }
  if (sel === q.answer) {
    fighting.value = null
    playCelebrateSound()
    launchConfetti()
    list.splice(idx, 1)
    rewardStars(4)
    noteMonsterDefeated()
    showToast('⚔️ 怪兽被消灭啦！+4⭐')
  } else {
    playWrongSound()
    showToast('💡 还没打中哦，再想想！')
  }
}

function redeemShopItem(item) {
  const p = store.profile
  if (p.stars < item.cost) {
    playWrongSound()
    showToast(`还差 ${item.cost - p.stars} 颗星哦`)
    return
  }
  showModal({
    emoji: item.emoji || '🎁',
    title: '确认兑换奖励？',
    bodyHtml: `确定花 <b>${item.cost} ⭐</b> 兑换“<b>${item.name}</b>”吗？`,
    buttons: [
      { text: '取消', cls: 'bg-stone-200 text-stone-700' },
      {
        text: '确定兑换',
        cls: 'bg-amber-500 text-white',
        onClick: () => {
          const res = redeemStarItem(item)
          if (!res.ok) {
            playWrongSound()
            showToast(res.reason || '兑换失败')
            return
          }
          playCelebrateSound()
          launchConfetti()
          showToast('🎉 已提交兑换申请！请找爸爸妈妈确认兑现吧！')
        },
      },
    ],
  })
}

function onCancelRedeem(id) {
  if (rejectRedeem(id, '取消兑换退星')) {
    showToast('已取消申请，星星已退回')
  }
}
</script>
```

## File: composables/useVoiceRecorder.js
```javascript
// =========================================================================
// 跟读录音回放（MediaRecorder），每个场景（古诗 / 自然拼读）独立实例
// =========================================================================
import { reactive, onBeforeUnmount } from 'vue'
import { showToast } from '../store/ui.js'

export function useVoiceRecorder(key) {
  const state = reactive({ recording: false, hasUrl: false, url: '' })
  let rec = null
  let chunks = []
  let stream = null

  async function toggle() {
    if (rec && rec.state === 'recording') {
      rec.stop()
      return
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast('当前浏览器不支持录音，请在 HTTPS 或安卓端使用')
      return
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      chunks = []
      rec = new MediaRecorder(stream)
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data)
      }
      rec.onstop = () => {
        if (stream) stream.getTracks().forEach((t) => t.stop())
        const blob = new Blob(chunks, { type: 'audio/webm' })
        if (state.url) URL.revokeObjectURL(state.url)
        state.url = URL.createObjectURL(blob)
        state.hasUrl = true
        state.recording = false
        showToast(key === 'poem' ? '🎙️ 录音完成，点击“听我读的”听听吧！' : '🎙️ 录音完成，点击“回放”听听吧！')
      }
      rec.start()
      state.recording = true
    } catch {
      showToast('未获取到麦克风权限，请在浏览器设置中允许麦克风')
    }
  }

  function play() {
    if (!state.url) return
    new Audio(state.url).play().catch(() => showToast('播放失败，请再试一次'))
  }

  function stop() {
    try {
      if (rec && rec.state === 'recording') rec.stop()
    } catch {}
  }

  onBeforeUnmount(() => {
    stop()
    if (state.url) URL.revokeObjectURL(state.url)
  })

  return { state, toggle, play, stop }
}
```

## File: data/curriculum.js
```javascript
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

export const GRADE_LABELS = {
  g1_s1: '一年级·上册',
  g1_s2: '一年级·下册',
  g2_s1: '二年级·上册',
}

export const GRADE_OPTIONS = [
  {
    id: 'g1_s1',
    title: '一年级 · 上册',
    desc: '统编语文 100 写字生字(8单元) · 人教英语 1A 词汇 · 6 首古诗 · 自然拼读',
  },
  {
    id: 'g1_s2',
    title: '一年级 · 下册',
    desc: '统编语文 200 写字生字(8单元) · 人教英语 1B 词汇 · 7 首古诗 · 自然拼读',
  },
  {
    id: 'g2_s1',
    title: '二年级 · 上册',
    desc: '统编语文 250 写字生字(8单元) · 人教英语 2A 词汇 · 6 首古诗 · 新教材表内乘除法',
  },
]

/** 把按单元组织的新版题库展开成旧的扁平字段，供现有模块与备份兼容 */
function buildTermFromUnits(term) {
  const hanzi = term.chineseUnits.flatMap((u) => u.lessons.flatMap((l) => l.chars))
  const english = term.englishUnits.flatMap((u) => u.words)
  return {
    chineseUnits: term.chineseUnits,
    englishUnits: term.englishUnits,
    dictation: [...hanzi],
    hanzi,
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
    const lessons = (u.lessons || []).map((l) => ({ title: l.title, chars: [...l.chars] }))
    const chars = lessons.flatMap((l) => l.chars)
    chars.forEach((c) => listed.add(c))
    units.push({ id: u.id, title: u.title, lessons, chars })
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
    words.forEach((w) => listed.add(w.word))
    units.push({ id: u.id, title: u.title, words })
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

const GRADE_CN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九']

export function parseTermId(id) {
  const m = /^g(\d+)_s(\d+)$/i.exec(String(id || ''))
  if (m) return { grade: Number(m[1]), semester: Number(m[2]) }
  return { grade: 99, semester: 99 }
}

export function defaultCapabilitiesForTerm(id, grade, semester) {
  const g = Number(grade) || parseTermId(id).grade
  const s = Number(semester) || parseTermId(id).semester
  let math = ['add_sub_20', 'fill_blank_20', 'clock', 'rmb']
  if (g === 1 && s === 2) math = ['add_sub_100', 'fill_blank_100', 'clock', 'rmb']
  else if (g === 2 && s === 1) math = ['mul_table', 'add_sub_100', 'clock', 'rmb']
  else if (g === 2 && s >= 2) math = ['mul_table', 'div_table', 'mixed_ops', 'add_sub_100']
  else if (g >= 3 && g < 99) math = ['within_10000', 'mul_table', 'div_table', 'mixed_ops']
  const chinese = ['hanzi', 'dictation', 'poem']
  if (g >= 2 && g < 99) chinese.push('words')
  const english = ['vocab', 'phonics']
  if (g >= 2 && g < 99) english.push('spelling')
  return { math, chinese, english }
}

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
```

## File: data/exploreCatalog.js
```javascript
// =========================================================================
// 知识探索中心 · 课外知识配置数据（8 大分类 × 3 篇 = 24 篇）
// 原则：原创适龄摘要、明确来源与版权声明、无未审核外链、每条含互动挑战
// =========================================================================

export const EXPLORE_CATEGORIES = [
  { id: 'all', label: '全部', icon: '🧭' },
  { id: 'science', label: '科学探索', icon: '🔬' },
  { id: 'space', label: '宇宙天文', icon: '🚀' },
  { id: 'history', label: '历史文化', icon: '🏛️' },
  { id: 'geo', label: '地理世界', icon: '🌍' },
  { id: 'coding', label: '编程创造', icon: '💻' },
  { id: 'reading', label: '阅读故事', icon: '📚' },
  { id: 'art', label: '艺术创意', icon: '🎨' },
  { id: 'life', label: '生活百科', icon: '🏠' },
]

export const EXPLORE_ITEMS = [
  // ==================== 1. 科学探索 (3) ====================
  {
    id: 'science_plant_growth',
    category: 'science',
    title: '一粒小种子是怎么长大的？',
    icon: '🌱',
    summary: '只要有水、空气和合适的温度，小种子就会醒过来发芽。',
    grades: '1-3 年级',
    durationMin: 3,
    difficulty: '轻松',
    skillTrack: 'science',
    rewardStars: 3,
    source: '小步成长乐园原创科普编写',
    points: [
      '种子先喝饱水，种皮变软，小根向下钻进土里找水和养分。',
      '接着小芽顶开泥土向上长，长出嫩绿的叶子。',
      '叶子靠阳光进行光合作用，为植物制造“食物”。',
      '植物长大后会开花、结果，再结出新的种子。',
    ],
    offlineTask: '在纸杯里放一颗湿纸巾裹住的绿豆，每天观察并记录它的变化。',
    challenge: {
      type: 'order',
      prompt: '请按植物生长的先后顺序，依次点选：',
      items: ['播种浇水', '生根发芽', '长出叶子', '开花结果'],
    },
  },
  {
    id: 'science_water_cycle',
    category: 'science',
    title: '小水滴的旅行：水循环',
    icon: '💧',
    summary: '雨是从哪里来的？水会在液体、气体和冰之间不停变身。',
    grades: '2-5 年级',
    durationMin: 4,
    difficulty: '轻松',
    skillTrack: 'science',
    rewardStars: 3,
    source: '小步成长乐园原创科普编写',
    points: [
      '太阳晒暖河水和大海，水会变成看不见的水蒸气飞上天空（蒸发）。',
      '水蒸气在高空遇冷，变成无数小水滴聚在一起，这就是云。',
      '云里的小水滴越聚越重，就会变成雨或雪落回地面。',
    ],
    offlineTask: '洗澡时看看镜子上的小水珠，那就是水蒸气遇冷变回小水滴啦！',
    challenge: {
      type: 'order',
      prompt: '帮小水滴排出正确的旅行顺序：',
      items: ['晒暖蒸发', '高空成云', '下雨落下', '流回大海'],
    },
  },
  {
    id: 'science_magnet',
    category: 'science',
    title: '磁铁的秘密：同极相斥，异极相吸',
    icon: '🧲',
    summary: '每块磁铁都有南极（S）和北极（N），它们有的相爱、有的推开。',
    grades: '1-4 年级',
    durationMin: 3,
    difficulty: '轻松',
    skillTrack: 'science',
    rewardStars: 3,
    source: '小步成长乐园原创科普编写',
    points: [
      '磁铁能吸住铁、镍、钴等金属，但吸不住塑料、木头和纸。',
      '两块磁铁的 N 极和 S 极靠近时会紧紧吸在一起。',
      '两个相同的磁极（比如 N 极对 N 极）靠近时会互相推开。',
    ],
    offlineTask: '如果家里有冰箱贴，试试看它能不能吸在木门和铁门上。',
    challenge: {
      type: 'quiz',
      prompt: '下面哪样东西能被磁铁吸起来？',
      options: ['铁钉', '橡皮擦', '木铅笔', '塑料尺'],
      answer: '铁钉',
      explain: '铁钉是铁做的，能被磁铁牢牢吸住！',
    },
  },

  // ==================== 2. 宇宙天文 (3) ====================
  {
    id: 'space_solar_system',
    category: 'space',
    title: '太阳系八大行星排队啦',
    icon: '🪐',
    summary: '离太阳从近到远，八颗行星各自有不同的大小和颜色。',
    grades: '1-6 年级',
    durationMin: 4,
    difficulty: '轻松',
    skillTrack: 'science',
    rewardStars: 3,
    source: '小步成长乐园原创科普编写（公有领域天文常识）',
    points: [
      '太阳系中心是一颗会发光发热的恒星——太阳。',
      '离太阳最近的是水星，最远的是海王星。',
      '我们居住的地球排在第三位，有液态水和大气层。',
      '土星周围有一圈非常漂亮的光环，由冰块和碎石组成。',
    ],
    offlineTask: '晚上和爸爸妈妈一起抬头看看月亮和最亮的星星，画一幅你心中的太阳系。',
    challenge: {
      type: 'order',
      prompt: '请按「离太阳从近到远」的顺序，依次点选这 4 颗行星：',
      items: ['水星', '金星', '地球', '火星'],
    },
  },
  {
    id: 'space_moon_phases',
    category: 'space',
    title: '月亮为什么会圆了又弯？',
    icon: '🌙',
    summary: '月亮本身不发光，它反射太阳光，随着绕地球旋转呈现出不同月相。',
    grades: '2-5 年级',
    durationMin: 3,
    difficulty: '适中',
    skillTrack: 'science',
    rewardStars: 3,
    source: '小步成长乐园原创科普编写',
    points: [
      '月球绕地球转一圈大约需要一个月。',
      '月亮没有变成真弯钩，只是我们看到的被太阳照亮的部分在变化。',
      '农历十五左右通常能看到又大又圆的满月。',
    ],
    offlineTask: '连续一周每晚画下月亮的形状，看看它变胖了还是变瘦了。',
    challenge: {
      type: 'quiz',
      prompt: '月亮看起来这么亮，它的光其实是从哪里来的？',
      options: ['反射太阳的光', '月亮自己会燃烧', '地球给它打手电', '星星掉在上面'],
      answer: '反射太阳的光',
      explain: '月球自己不发光，像一面大镜子一样反射太阳的光！',
    },
  },
  {
    id: 'space_day_night',
    category: 'space',
    title: '白天和黑夜是怎么交替的？',
    icon: '☀️',
    summary: '地球像陀螺一样不停自转，转到面对太阳的一边就是白天。',
    grades: '1-4 年级',
    durationMin: 3,
    difficulty: '轻松',
    skillTrack: 'science',
    rewardStars: 3,
    source: '小步成长乐园原创科普编写',
    points: [
      '地球自转一圈大约需要 24 小时，也就是一天。',
      '对着太阳的一面被照亮，是白天；背着太阳的一面是黑夜。',
      '因为地球不停自转，所以我们每天都能看到太阳东升西落。',
    ],
    offlineTask: '拿手电筒照着苹果慢慢转动，看看苹果的亮面和暗面是怎么换位的。',
    challenge: {
      type: 'quiz',
      prompt: '地球自转一圈大约需要多长时间？',
      options: ['24 小时（一天）', '1 小时', '7 天', '1 年'],
      answer: '24 小时（一天）',
      explain: '地球自转一圈是 24 小时，带来白天与黑夜的交替！',
    },
  },

  // ==================== 3. 历史文化 (3) ====================
  {
    id: 'history_four_inventions',
    category: 'history',
    title: '古代中国四大发明',
    icon: '📜',
    summary: '造纸术、印刷术、火药、指南针改变了世界知识传播和航海。',
    grades: '2-6 年级',
    durationMin: 4,
    difficulty: '适中',
    skillTrack: 'language',
    rewardStars: 3,
    source: '小步成长乐园原创整理（公有领域历史常识）',
    points: [
      '造纸术让写字变得轻便便宜，不用再背着沉重的竹简。',
      '活字印刷术让书本能印很多份，更多人可以读书学习。',
      '指南针利用地球磁场指方向，帮助古代船只远航。',
      '火药最初是古代方士炼丹时偶然发现的。',
    ],
    offlineTask: '观察家里的一本书，想想如果没有纸和印刷术，古代小朋友怎么读书？',
    challenge: {
      type: 'quiz',
      prompt: '古代航海时，人们主要靠哪一项发明来辨别方向？',
      options: ['指南针', '造纸术', '印刷术', '竹简'],
      answer: '指南针',
      explain: '指南针的指针会受地球磁场影响指向南北方，是航海的好帮手！',
    },
  },
  {
    id: 'history_oracle_bone',
    category: 'history',
    title: '汉字的老祖宗：甲骨文',
    icon: '🐢',
    summary: '三千多年前，古人把像图画一样的文字刻在龟甲和兽骨上。',
    grades: '1-5 年级',
    durationMin: 3,
    difficulty: '轻松',
    skillTrack: 'language',
    rewardStars: 3,
    source: '小步成长乐园原创整理（公有领域文化常识）',
    points: [
      '最早的“日”字画成一个圆圈，中间加一点代表太阳。',
      '“山”字像三座连在一起的山峰，“水”字像流动的波浪。',
      '经过几千年的演变，图画慢慢变成了今天整齐的方块字。',
    ],
    offlineTask: '试着把“日、月、山、水”画成你自己的小图画，看看像不像古人的字！',
    challenge: {
      type: 'quiz',
      prompt: '古代人最早把甲骨文刻在哪里？',
      options: ['龟甲和兽骨上', '塑料板上', '玻璃窗上', '笔记本里'],
      answer: '龟甲和兽骨上',
      explain: '甲骨文就是刻在龟甲和动物骨头上的古老文字！',
    },
  },
  {
    id: 'history_24_solar_terms',
    category: 'history',
    title: '老祖宗的日历：二十四节气',
    icon: '🌾',
    summary: '古人观察太阳和四季变化，把一年分成 24 个节气来指导农耕。',
    grades: '2-6 年级',
    durationMin: 4,
    difficulty: '适中',
    skillTrack: 'language',
    rewardStars: 3,
    source: '小步成长乐园原创整理（公有领域文化常识）',
    points: [
      '四季的开头分别是：立春、立夏、立秋、立冬。',
      '春分和秋分这两天，白天和黑夜差不多一样长。',
      '冬至这一天，北半球白天最短、黑夜最长，很多地方会吃饺子或汤圆。',
    ],
    offlineTask: '问问爸爸妈妈最近的一个节气是什么，有什么有趣的习俗？',
    challenge: {
      type: 'order',
      prompt: '按一年四季的先后顺序，排列四个“立”字节气：',
      items: ['立春', '立夏', '立秋', '立冬'],
    },
  },

  // ==================== 4. 地理世界 (3) ====================
  {
    id: 'geo_seven_continents',
    category: 'geo',
    title: '地球上的七大洲',
    icon: '🗺️',
    summary: '地球表面大部分是海洋，陆地分成七大块，叫做七大洲。',
    grades: '2-6 年级',
    durationMin: 3,
    difficulty: '轻松',
    skillTrack: 'science',
    rewardStars: 3,
    source: '小步成长乐园原创整理',
    points: [
      '地球约 71% 是海洋，约 29% 是陆地，从太空看像一颗蓝色弹珠。',
      '面积最大的大洲是亚洲，我们中国就位于亚洲。',
      '南极洲常年覆盖着厚厚的冰雪，是企鹅的家园。',
    ],
    offlineTask: '如果你有地球仪或世界地图，找一找中国和南极洲分别在哪里。',
    challenge: {
      type: 'quiz',
      prompt: '中国位于下面哪一个大洲？',
      options: ['亚洲', '非洲', '南极洲', '南美洲'],
      answer: '亚洲',
      explain: '中国位于面积最大的亚洲东部！',
    },
  },
  {
    id: 'geo_four_oceans',
    category: 'geo',
    title: '蓝色大口袋：四大洋',
    icon: '🌊',
    summary: '地球上有四个主要大洋：太平洋、大西洋、印度洋和北冰洋。',
    grades: '2-6 年级',
    durationMin: 3,
    difficulty: '适中',
    skillTrack: 'science',
    rewardStars: 3,
    source: '小步成长乐园原创整理',
    points: [
      '太平洋是地球上面积最大、也最深的大洋。',
      '北冰洋位于地球最北边，天气非常寒冷，海面上有很多浮冰。',
      '海水含有大量盐分，所以喝起来又咸又苦。',
    ],
    offlineTask: '在地图上用手指找一找我国东边紧挨着的是哪一个大洋？',
    challenge: {
      type: 'quiz',
      prompt: '地球上面积最大的大洋是哪一个？',
      options: ['太平洋', '北冰洋', '印度洋', '大西洋'],
      answer: '太平洋',
      explain: '太平洋面积最大，几乎占了地球所有海洋面积的一半！',
    },
  },
  {
    id: 'geo_compass_directions',
    category: 'geo',
    title: '看地图口诀：上北下南，左西右东',
    icon: '🧭',
    summary: '只要认准一个方向，就能在地图和大自然里找到东、南、西、北。',
    grades: '1-4 年级',
    durationMin: 3,
    difficulty: '轻松',
    skillTrack: 'science',
    rewardStars: 3,
    source: '小步成长乐园原创整理',
    points: [
      '普通地图默认按照“上北、下南、左西、右东”来画。',
      '早晨面向太阳，前面是东，后面是西，左边是北，右边是南。',
      '北极星挂在北方的夜空，晚上也能帮人认路。',
    ],
    offlineTask: '站在客厅中间，指一指太阳早上从哪边升起，判断一下家里哪面朝南。',
    challenge: {
      type: 'quiz',
      prompt: '在普通地图上，最右边通常代表哪个方向？',
      options: ['东', '西', '南', '北'],
      answer: '东',
      explain: '记住口诀“上北下南，左西右东”，右边就是东！',
    },
  },

  // ==================== 5. 编程创造 (3) ====================
  {
    id: 'coding_algorithm_steps',
    category: 'coding',
    title: '什么是“算法”？像做三明治一样',
    icon: '🤖',
    summary: '算法不是神秘魔法，就是把一件事情拆成清楚的步骤。',
    grades: '1-6 年级',
    durationMin: 3,
    difficulty: '轻松',
    skillTrack: 'creative',
    rewardStars: 3,
    source: '小步成长乐园原创编写',
    points: [
      '电脑不懂含糊的话，必须给它一步一步清楚的指令。',
      '如果顺序错了，比如先穿鞋再穿袜子，结果就会出错！',
      '这种“按顺序完成任务的步骤清单”，在编程里就叫做算法。',
    ],
    offlineTask: '试着用 4 句话口头指挥家长“画一个笑脸”，看看他是否能一次画对。',
    challenge: {
      type: 'order',
      prompt: '帮小机器人规划“刷牙算法”，按正确顺序点选：',
      items: ['挤牙膏', '刷牙齿', '漱口吐水', '洗干净牙刷'],
    },
  },
  {
    id: 'coding_loop_magic',
    category: 'coding',
    title: '循环魔法：偷懒又聪明的小指令',
    icon: '🔁',
    summary: '如果要做 10 次相同的动作，写“重复 10 次”就又短又清楚！',
    grades: '2-6 年级',
    durationMin: 3,
    difficulty: '轻松',
    skillTrack: 'creative',
    rewardStars: 3,
    source: '小步成长乐园原创编写',
    points: [
      '如果画一个正方形，不用写 4 遍“向前走+右转”，只要写“重复 4 次”就行。',
      '这种重复执行同一组步骤的方法，在编程里叫做“循环”。',
      '循环能让程序更简短，也更不容易写错。',
    ],
    offlineTask: '用拍手游戏设计一个循环：“拍手 2 下 → 跺脚 1 下”，重复 3 次试试看！',
    challenge: {
      type: 'quiz',
      prompt: '画一个正方形时，“往前画一条边并右转”这个动作需要重复几次？',
      options: ['4 次', '2 次', '3 次', '6 次'],
      answer: '4 次',
      explain: '正方形有 4 条相等的边和 4 个直角，所以重复 4 次！',
    },
  },
  {
    id: 'coding_if_else',
    category: 'coding',
    title: '条件判断：如果下雨，就带雨伞',
    icon: '🔀',
    summary: '电脑也会像人一样根据情况做选择，这就是“如果……否则……”。',
    grades: '2-6 年级',
    durationMin: 3,
    difficulty: '适中',
    skillTrack: 'creative',
    rewardStars: 3,
    source: '小步成长乐园原创编写',
    points: [
      '生活里处处都有判断：如果天黑了，就开灯；如果是红灯，就停下。',
      '编程里用“如果（条件成立）→ 做 A，否则 → 做 B”来做决定。',
      '有了条件判断，机器人就能变得很聪明！',
    ],
    offlineTask: '说出你今天早上用到的 2 个“如果……就……”规则。',
    challenge: {
      type: 'quiz',
      prompt: '按规则“如果下雨就打伞，否则戴太阳帽”，今天是大晴天，应该怎么做？',
      options: ['戴太阳帽', '打雨伞', '待在原地不动', '穿雨衣'],
      answer: '戴太阳帽',
      explain: '因为“下雨”条件不成立，所以执行“否则”后面的动作——戴太阳帽！',
    },
  },

  // ==================== 6. 阅读故事 (3) ====================
  {
    id: 'reading_fable_tortoise',
    category: 'reading',
    title: '寓言小故事：龟兔赛跑',
    icon: '🐢',
    summary: '跑得快的小兔子中途睡着了，坚持不懈的小乌龟先到了终点。',
    grades: '1-3 年级',
    durationMin: 3,
    difficulty: '轻松',
    skillTrack: 'language',
    rewardStars: 3,
    source: '公有领域经典寓言（小步成长乐园儿童简写版）',
    points: [
      '小兔子跑得飞快，但因为骄傲在树下睡了一觉。',
      '小乌龟虽然走得慢，却一步一步不停下。',
      '遇到难题时，稳稳坚持往往比只靠天赋跑得更远。',
    ],
    offlineTask: '把这个故事用自己的话讲给家人听，再想想你最近坚持完成的一件小事。',
    challenge: {
      type: 'quiz',
      prompt: '小乌龟能赢下比赛，最关键的原因是什么？',
      options: ['一步一步坚持不停', '它比兔子跑得更快', '它骑了自行车', '它走了近路'],
      answer: '一步一步坚持不停',
      explain: '坚持不懈、不骄傲，就是小乌龟赢的秘诀！',
    },
  },
  {
    id: 'reading_crow_water',
    category: 'reading',
    title: '寓言小故事：乌鸦喝水',
    icon: '🐦',
    summary: '瓶子里的水太低喝不到，小乌鸦用小石子让水位慢慢升高。',
    grades: '1-3 年级',
    durationMin: 3,
    difficulty: '轻松',
    skillTrack: 'language',
    rewardStars: 3,
    source: '公有领域经典寓言（小步成长乐园儿童简写版）',
    points: [
      '瓶口小、水又少，乌鸦的嘴够不着。',
      '乌鸦一颗一颗衔来小石子放进瓶子里，水面就慢慢升起来了。',
      '遇到困难不要慌，多动脑筋总能找到好办法。',
    ],
    offlineTask: '用透明水杯装半杯水，放几颗干净的小石头或弹珠，亲眼看看水面是不是升高了！',
    challenge: {
      type: 'order',
      prompt: '按故事先后顺序排列乌鸦喝水的步骤：',
      items: ['发现水太浅喝不到', '衔来小石子', '放进瓶子里', '水位升高喝到水'],
    },
  },
  {
    id: 'reading_idiom_frog',
    category: 'reading',
    title: '成语小故事：坐井观天',
    icon: '🐸',
    summary: '青蛙坐在井底以为天只有井口那么大，其实外面的世界宽广极了。',
    grades: '1-4 年级',
    durationMin: 3,
    difficulty: '轻松',
    skillTrack: 'language',
    rewardStars: 3,
    source: '公有领域传统成语故事（小步成长乐园简写版）',
    points: [
      '小青蛙天天待在井底，只看得到头顶圆圆的一小片天空。',
      '小鸟告诉它天无边无际，青蛙一开始根本不相信。',
      '这个成语提醒我们：看问题要看得全面，不能只看到一小部分。',
    ],
    offlineTask: '用双手卷成望远镜放在眼睛前看房间，再拿开双手看看视野有什么不同。',
    challenge: {
      type: 'quiz',
      prompt: '“坐井观天”告诉我们一个什么道理？',
      options: ['看问题要全面，多出去看看', '井里的水更好喝', '天空真的只有井口大', '小鸟不会飞'],
      answer: '看问题要全面，多出去看看',
      explain: '跳出小井口，才能看到无边无际的大世界！',
    },
  },

  // ==================== 7. 艺术创意 (3) ====================
  {
    id: 'art_primary_colors',
    category: 'art',
    title: '三原色魔法调色盘',
    icon: '🎨',
    summary: '红、黄、蓝三种颜色可以调配出橙、绿、紫等很多新颜色。',
    grades: '1-4 年级',
    durationMin: 3,
    difficulty: '轻松',
    skillTrack: 'creative',
    rewardStars: 3,
    source: '小步成长乐园原创整理',
    points: [
      '红色 + 黄色 = 橙色（像熟透的橘子）。',
      '黄色 + 蓝色 = 绿色（像春天的小草）。',
      '红色 + 蓝色 = 紫色（像甜甜的葡萄）。',
    ],
    offlineTask: '如果家里有水彩或彩笔，试着用黄色和蓝色叠涂在一起看看变成什么颜色！',
    challenge: {
      type: 'quiz',
      prompt: '黄色和蓝色混在一起，会变成什么颜色？',
      options: ['绿色', '橙色', '紫色', '黑色'],
      answer: '绿色',
      explain: '黄色 + 蓝色 = 绿色，这就是调色的魔法！',
    },
  },
  {
    id: 'art_warm_cool_colors',
    category: 'art',
    title: '温暖的颜色和凉快的颜色',
    icon: '🔥',
    summary: '看到红橙黄会想到太阳和火苗，看到蓝绿紫会想到大海和冰雪。',
    grades: '2-6 年级',
    durationMin: 3,
    difficulty: '轻松',
    skillTrack: 'creative',
    rewardStars: 3,
    source: '小步成长乐园原创整理',
    points: [
      '暖色系包括红、橙、黄，给人温暖、热闹、开心的感觉。',
      '冷色系包括蓝、青、绿，给人凉爽、安静、宽广的感觉。',
      '画画时把冷暖色搭配起来，画面会特别立体好看！',
    ],
    offlineTask: '环顾你的房间，找找哪样东西是暖色的，哪样东西是冷色的。',
    challenge: {
      type: 'quiz',
      prompt: '想画一张凉爽安静的“海底世界”，最适合多用哪种颜色？',
      options: ['蓝色', '大红色', '亮橙色', '金黄色'],
      answer: '蓝色',
      explain: '蓝色是典型的冷色，能很好地表现凉爽安静的海底！',
    },
  },
  {
    id: 'art_music_rhythm',
    category: 'art',
    title: '音乐里的节拍：强、弱、次强、弱',
    icon: '🎵',
    summary: '好听的音乐像心跳一样有规律地跳动，这就是节拍。',
    grades: '1-5 年级',
    durationMin: 3,
    difficulty: '轻松',
    skillTrack: 'creative',
    rewardStars: 3,
    source: '小步成长乐园原创整理',
    points: [
      '常见的基本音符有 7 个：do、re、mi、fa、sol、la、si。',
      '二拍子像走路一样“强、弱、强、弱”。',
      '三拍子像跳圆舞曲一样“强、弱、弱”。',
    ],
    offlineTask: '唱一首你喜欢的儿歌，边唱边用手轻轻拍腿打拍子！',
    challenge: {
      type: 'order',
      prompt: '把前四个音符按从低到高的顺序排好：',
      items: ['do (1)', 're (2)', 'mi (3)', 'fa (4)'],
    },
  },

  // ==================== 8. 生活百科 (3) ====================
  {
    id: 'life_safety_fire',
    category: 'life',
    title: '生活安全：遇到火情怎么办？',
    icon: '🧯',
    summary: '记住冷静求救、捂住口鼻、低姿逃生、不坐电梯四个要点。',
    grades: '1-6 年级',
    durationMin: 3,
    difficulty: '轻松',
    skillTrack: 'science',
    rewardStars: 3,
    source: '小步成长乐园原创整理（基础消防安全常识）',
    points: [
      '发生火灾不要坐电梯，要走安全楼梯通道。',
      '浓烟向上升，逃生时要弯腰低头，用湿毛巾捂住口鼻。',
      '到安全地方后再请大人拨打火警电话 119。',
    ],
    offlineTask: '和爸爸妈妈一起认识家里的安全出口位置和逃生路线。',
    challenge: {
      type: 'quiz',
      prompt: '遇到火灾需要报警时，我国的火警电话是多少？',
      options: ['119', '110', '120', '122'],
      answer: '119',
      explain: '119 是火警电话，110 是报警电话，120 是急救电话。',
    },
  },
  {
    id: 'life_trash_sorting',
    category: 'life',
    title: '环保小卫士：垃圾分类',
    icon: '♻️',
    summary: '把可回收物、厨余垃圾、有害垃圾和其他垃圾分开，地球更干净。',
    grades: '1-5 年级',
    durationMin: 3,
    difficulty: '轻松',
    skillTrack: 'science',
    rewardStars: 3,
    source: '小步成长乐园原创整理',
    points: [
      '干净的纸箱、塑料瓶、玻璃瓶属于“可回收物”，可以变废为宝。',
      '果皮、菜叶、剩饭剩菜属于“厨余垃圾”。',
      '废旧电池、过期药品属于“有害垃圾”，要放进专门的红色垃圾桶。',
    ],
    offlineTask: '今天晚上帮家里把喝完的干净塑料瓶放进可回收物袋子里。',
    challenge: {
      type: 'quiz',
      prompt: '下面哪一样属于“有害垃圾”？',
      options: ['过期药品', '苹果核', '干净报纸', '鸡蛋壳'],
      answer: '过期药品',
      explain: '过期药品和废电池等对环境有害，要单独放进有害垃圾桶！',
    },
  },
  {
    id: 'life_healthy_eyes',
    category: 'life',
    title: '爱护小眼睛：20-20-20 护眼法',
    icon: '👀',
    summary: '每看近处屏幕 20 分钟，抬头看看远处 20 秒，眼睛就不容易累。',
    grades: '1-6 年级',
    durationMin: 3,
    difficulty: '轻松',
    skillTrack: 'science',
    rewardStars: 3,
    source: '小步成长乐园原创整理（日常用眼卫生常识）',
    points: [
      '读书写字时保持充足明亮的光线，不要躺着看书。',
      '眼睛离书本约一尺远，胸口离桌子一拳远。',
      '每天多到户外活动，远眺绿色植物对眼睛特别好。',
    ],
    offlineTask: '读完这篇卡片，现在就抬头看看窗外最远的地方，数到 20 吧！',
    challenge: {
      type: 'quiz',
      prompt: '看书或看屏幕一会儿后，怎样做最能帮眼睛放松？',
      options: ['抬头看远处 20 秒', '凑得更近继续看', '关灯在黑暗里看', '揉揉眼睛'],
      answer: '抬头看远处 20 秒',
      explain: '定时远眺能让眼睛的睫状肌放松，是最好的护眼习惯！',
    },
  },
]
```

## File: data/textbookToc.js
```javascript
// =========================================================================
// 教材目录（TOC）：闯关地图的唯一结构依据
// - 结构对照官方电子课本目录（2026-12-19 核对），手工维护、随课本修订更新
// - 这里只管「有哪些章节、什么顺序、什么类型」；出题素材默认由 curriculum 提供
// - 没有写字表素材的条目（我上学了 / 快乐读书吧 / 天地人）在条目上直接带 chars，
//   由 TOC 自带认读字出题，保证课本目录里每一关都可玩（2026-12-20 R-03）
//
// item.kind 约定：
//   语文：lesson 课文 | garden 语文园地 | pinyin 汉语拼音课 | prose/reading 认读板块（自带 chars）
//   数学：章节 kind 对应 utils/challenge.js 的出题器
//   英语：unit 单元 | revision 复习关（from 列出混合的单元 id）
// =========================================================================

export const TEXTBOOK_TOC = {
  g1_s1: {
    chinese: {
      groups: [
        {
          id: 'pre',
          title: '我上学了',
          items: [
            { id: 'pre_l1', title: '我是中国人', kind: 'prose', chars: ['我', '是', '中', '国', '人'] },
            { id: 'pre_l2', title: '我爱我们的祖国', kind: 'prose', chars: ['我', '爱', '们', '的', '祖', '国'] },
            { id: 'pre_l3', title: '我是小学生', kind: 'prose', chars: ['我', '是', '小', '学', '生'] },
            { id: 'pre_l4', title: '我爱学语文', kind: 'prose', chars: ['我', '爱', '学', '语', '文'] },
          ],
        },
        {
          id: 'u1',
          title: '第一单元 · 识字',
          items: [
            { id: 'u1_l1', title: '1 天地人', kind: 'lesson', chars: ['天', '地', '人', '你', '我', '他'] },
            { id: 'u1_l2', title: '2 金木水火土', kind: 'lesson' },
            { id: 'u1_l3', title: '3 口耳目手足', kind: 'lesson' },
            { id: 'u1_l4', title: '4 日月山川', kind: 'lesson' },
            { id: 'u1_garden', title: '语文园地一', kind: 'garden' },
            { id: 'u1_reading', title: '快乐读书吧', kind: 'reading', chars: ['快', '乐', '读', '书', '吧'] },
          ],
        },
        {
          id: 'u2',
          title: '第二单元 · 汉语拼音',
          items: [
            { id: 'u2_l1', title: '1 a o e', kind: 'pinyin', letters: ['a', 'o', 'e'], category: '韵母' },
            { id: 'u2_l2', title: '2 i u ü', kind: 'pinyin', letters: ['i', 'u', 'ü'], category: '韵母' },
            { id: 'u2_l3', title: '3 b p m f', kind: 'pinyin', letters: ['b', 'p', 'm', 'f'], category: '声母' },
            { id: 'u2_l4', title: '4 d t n l', kind: 'pinyin', letters: ['d', 't', 'n', 'l'], category: '声母' },
            { id: 'u2_garden', title: '语文园地二', kind: 'garden' },
          ],
        },
        {
          id: 'u3',
          title: '第三单元 · 汉语拼音',
          items: [
            { id: 'u3_l1', title: '5 g k h', kind: 'pinyin', letters: ['g', 'k', 'h'], category: '声母' },
            { id: 'u3_l2', title: '6 j q x', kind: 'pinyin', letters: ['j', 'q', 'x'], category: '声母' },
            { id: 'u3_l3', title: '7 z c s', kind: 'pinyin', letters: ['z', 'c', 's'], category: '声母' },
            { id: 'u3_l4', title: '8 zh ch sh r', kind: 'pinyin', letters: ['zh', 'ch', 'sh', 'r'], category: '声母' },
            { id: 'u3_l5', title: '9 y w', kind: 'pinyin', letters: ['y', 'w'], category: '声母' },
            { id: 'u3_garden', title: '语文园地三', kind: 'garden' },
          ],
        },
        {
          id: 'u4',
          title: '第四单元 · 汉语拼音',
          items: [
            { id: 'u4_l1', title: '10 ai ei ui', kind: 'pinyin', letters: ['ai', 'ei', 'ui'], category: '韵母' },
            { id: 'u4_l2', title: '11 ao ou iu', kind: 'pinyin', letters: ['ao', 'ou', 'iu'], category: '韵母' },
            { id: 'u4_l3', title: '12 ie üe er', kind: 'pinyin', letters: ['ie', 'üe', 'er'], category: '韵母' },
            { id: 'u4_l4', title: '13 an en in un ün', kind: 'pinyin', letters: ['an', 'en', 'in', 'un', 'ün'], category: '韵母' },
            { id: 'u4_l5', title: '14 ang eng ing ong', kind: 'pinyin', letters: ['ang', 'eng', 'ing', 'ong'], category: '韵母' },
            { id: 'u4_garden', title: '语文园地四', kind: 'garden' },
          ],
        },
        {
          id: 'u5',
          title: '第五单元 · 阅读',
          items: [
            { id: 'u5_l1', title: '1 秋天', kind: 'lesson' },
            { id: 'u5_l2', title: '2 江南', kind: 'lesson' },
            { id: 'u5_l3', title: '3 雪地里的小画家', kind: 'lesson' },
            { id: 'u5_l4', title: '4 四季', kind: 'lesson' },
            { id: 'u5_garden', title: '语文园地五', kind: 'garden' },
          ],
        },
        {
          id: 'u6',
          title: '第六单元 · 识字',
          items: [
            { id: 'u6_l1', title: '5 对韵歌', kind: 'lesson' },
            { id: 'u6_l2', title: '6 日月明', kind: 'lesson' },
            { id: 'u6_l3', title: '7 小书包', kind: 'lesson' },
            { id: 'u6_l4', title: '8 升国旗', kind: 'lesson' },
            { id: 'u6_garden', title: '语文园地六', kind: 'garden' },
          ],
        },
        {
          id: 'u7',
          title: '第七单元 · 阅读',
          items: [
            { id: 'u7_l1', title: '5 小小的船', kind: 'lesson' },
            { id: 'u7_l2', title: '6 影子', kind: 'lesson' },
            { id: 'u7_l3', title: '7 两件宝', kind: 'lesson' },
            { id: 'u7_garden', title: '语文园地七', kind: 'garden' },
          ],
        },
        {
          id: 'u8',
          title: '第八单元 · 阅读',
          items: [
            { id: 'u8_l1', title: '8 比尾巴', kind: 'lesson' },
            { id: 'u8_l2', title: '9 乌鸦喝水', kind: 'lesson' },
            { id: 'u8_l3', title: '10 雨点儿', kind: 'lesson' },
            { id: 'u8_garden', title: '语文园地八', kind: 'garden' },
          ],
        },
      ],
    },
    math: {
      title: '人教版 · 一年级上册',
      chapters: [
        { id: 'm0', group: '数学游戏', title: '数一数与比多少', kind: 'math_game' },

        { id: 'm1', group: '第一单元 5以内数的认识和加、减法', title: '1~5 的认识与比大小', kind: 'add5_compare' },
        { id: 'm1_2', group: '第一单元 5以内数的认识和加、减法', title: '第几与分与合', kind: 'add5_split' },
        { id: 'm1_3', group: '第一单元 5以内数的认识和加、减法', title: '5 以内加法', kind: 'add5_plus' },
        { id: 'm1_4', group: '第一单元 5以内数的认识和加、减法', title: '5 以内减法与 0', kind: 'add5_minus' },

        { id: 'm2', group: '第二单元 6~10的认识和加、减法', title: '6~10 的认识与顺序', kind: 'add10_compare' },
        { id: 'm2_2', group: '第二单元 6~10的认识和加、减法', title: '6~10 的分与合', kind: 'add10_split' },
        { id: 'm2_3', group: '第二单元 6~10的认识和加、减法', title: '10 以内加减法', kind: 'add10' },
        { id: 'm2_4', group: '第二单元 6~10的认识和加、减法', title: '连加、连减与混合', kind: 'add10_chain' },

        { id: 'm3', group: '第三单元 认识立体图形', title: '认识立体图形', kind: 'shape3d' },
        { id: 'm3_2', group: '第三单元 认识立体图形', title: '滚动与叠放小挑战', kind: 'shape3d_roll' },

        { id: 'm4', group: '第四单元 11~20的认识', title: '11~20 的数数与组成', kind: 'count20' },
        { id: 'm4_2', group: '第四单元 11~20的认识', title: '数序与比大小', kind: 'count20_order' },
        { id: 'm4_3', group: '第四单元 11~20的认识', title: '10 加几与十几加减', kind: 'count20_add' },

        { id: 'm5', group: '第五单元 20以内的进位加法', title: '9 加几（凑十法）', kind: 'carry9' },
        { id: 'm5_2', group: '第五单元 20以内的进位加法', title: '8、7、6 加几', kind: 'carry876' },
        { id: 'm5_3', group: '第五单元 20以内的进位加法', title: '5、4、3、2 加几', kind: 'carry5432' },
        { id: 'm5_4', group: '第五单元 20以内的进位加法', title: '20 以内进位综合练', kind: 'carry20' },

        { id: 'm6', group: '总复习', title: '复习与关联（一）', kind: 'math_review1' },
        { id: 'm6_2', group: '总复习', title: '复习与关联（二）', kind: 'math_review1' },
        { id: 'm6_3', group: '总复习', title: '复习与关联（综合）', kind: 'math_review1' },
      ],
    },
    english: {
      title: '人教新起点 1A',
      units: [
        { id: 'starter', title: 'Starter', kind: 'unit' },
        { id: 'u1', title: 'Unit 1 School', kind: 'unit' },
        { id: 'u2', title: 'Unit 2 Face', kind: 'unit' },
        { id: 'u3', title: 'Unit 3 Animals', kind: 'unit' },
        { id: 'r1', title: 'Revision 1', kind: 'revision', from: ['starter', 'u1', 'u2', 'u3'] },
        { id: 'u4', title: 'Unit 4 Numbers', kind: 'unit' },
        { id: 'u5', title: 'Unit 5 Colours', kind: 'unit' },
        { id: 'u6', title: 'Unit 6 Fruit', kind: 'unit' },
        { id: 'r2', title: 'Revision 2', kind: 'revision', from: ['u4', 'u5', 'u6'] },
      ],
    },
    poemRefs: {
      江南: '第五单元 第 2 课',
    },
  },

  g1_s2: {
    chinese: {
      groups: [
        {
          id: 'u1',
          title: '第一单元 · 识字',
          items: [
            { id: 'u1_l1', title: '1 春夏秋冬', kind: 'lesson' },
            { id: 'u1_l2', title: '2 姓氏歌', kind: 'lesson' },
            { id: 'u1_l3', title: '3 小青蛙', kind: 'lesson' },
            { id: 'u1_l4', title: '4 猜字谜', kind: 'lesson' },
            { id: 'u1_garden', title: '语文园地一', kind: 'garden' },
            { id: 'u1_reading', title: '快乐读书吧', kind: 'reading', chars: ['快', '乐', '读', '书', '吧'] },
          ],
        },
        {
          id: 'u2',
          title: '第二单元 · 阅读',
          items: [
            { id: 'u2_l1', title: '1 热爱中国共产党', kind: 'lesson' },
            { id: 'u2_l2', title: '2 吃水不忘挖井人', kind: 'lesson' },
            { id: 'u2_l3', title: '3 我多想去看看', kind: 'lesson' },
            { id: 'u2_garden', title: '语文园地二', kind: 'garden' },
          ],
        },
        {
          id: 'u3',
          title: '第三单元 · 阅读',
          items: [
            { id: 'u3_l1', title: '4 小公鸡和小鸭子', kind: 'lesson' },
            { id: 'u3_l2', title: '5 树和喜鹊', kind: 'lesson' },
            { id: 'u3_l3', title: '6 怎么都快乐', kind: 'lesson' },
            { id: 'u3_garden', title: '语文园地三', kind: 'garden' },
          ],
        },
        {
          id: 'u4',
          title: '第四单元 · 阅读',
          items: [
            { id: 'u4_l1', title: '7 静夜思', kind: 'lesson' },
            { id: 'u4_l2', title: '8 夜色', kind: 'lesson' },
            { id: 'u4_l3', title: '9 端午粽', kind: 'lesson' },
            { id: 'u4_garden', title: '语文园地四', kind: 'garden' },
          ],
        },
        {
          id: 'u5',
          title: '第五单元 · 识字',
          items: [
            { id: 'u5_l1', title: '5 动物儿歌', kind: 'lesson' },
            { id: 'u5_l2', title: '6 古对今', kind: 'lesson' },
            { id: 'u5_l3', title: '7 操场上', kind: 'lesson' },
            { id: 'u5_l4', title: '8 人之初', kind: 'lesson' },
            { id: 'u5_garden', title: '语文园地五', kind: 'garden' },
          ],
        },
        {
          id: 'u6',
          title: '第六单元 · 阅读',
          items: [
            { id: 'u6_l1', title: '10 古诗二首（池上·小池）', kind: 'lesson' },
            { id: 'u6_l2', title: '11 浪花', kind: 'lesson' },
            { id: 'u6_l3', title: '12 荷叶圆圆', kind: 'lesson' },
            { id: 'u6_l4', title: '13 要下雨了', kind: 'lesson' },
            { id: 'u6_garden', title: '语文园地六', kind: 'garden' },
          ],
        },
        {
          id: 'u7',
          title: '第七单元 · 阅读',
          items: [
            { id: 'u7_l1', title: '14 文具的家', kind: 'lesson' },
            { id: 'u7_l2', title: '15 一分钟', kind: 'lesson' },
            { id: 'u7_l3', title: '16 动物王国开大会', kind: 'lesson' },
            { id: 'u7_l4', title: '17 小猴子下山', kind: 'lesson' },
            { id: 'u7_garden', title: '语文园地七', kind: 'garden' },
          ],
        },
        {
          id: 'u8',
          title: '第八单元 · 阅读',
          items: [
            { id: 'u8_l1', title: '18 棉花姑娘', kind: 'lesson' },
            { id: 'u8_l2', title: '19 咕咚', kind: 'lesson' },
            { id: 'u8_l3', title: '20 小壁虎借尾巴', kind: 'lesson' },
            { id: 'u8_garden', title: '语文园地八', kind: 'garden' },
          ],
        },
      ],
    },
    math: {
      title: '人教版 · 一年级下册',
      chapters: [
        { id: 'm1', group: '第一单元 认识平面图形', title: '认识长方形/正方形/圆/三角', kind: 'shape2d' },
        { id: 'm1_2', group: '第一单元 认识平面图形', title: '图形拼一拼挑战', kind: 'shape2d' },

        { id: 'm2', group: '第二单元 20以内的退位减法', title: '十几减 9（破十法）', kind: 'borrow20' },
        { id: 'm2_2', group: '第二单元 20以内的退位减法', title: '十几减 8、7、6', kind: 'borrow20' },
        { id: 'm2_3', group: '第二单元 20以内的退位减法', title: '退位减法综合练', kind: 'borrow20' },

        { id: 'm3', group: '第三单元 100以内数的认识', title: '数数与数的组成', kind: 'count100' },
        { id: 'm3_2', group: '第三单元 100以内数的认识', title: '数的顺序与比大小', kind: 'count100' },

        { id: 'm4', group: '第四单元 100以内的口算加、减法', title: '整十数加减整十数', kind: 'oral100' },
        { id: 'm4_2', group: '第四单元 100以内的口算加、减法', title: '两位数加减一位数', kind: 'oral100' },
        { id: 'm4_3', group: '第四单元 100以内的口算加、减法', title: '100 以内口算综合', kind: 'oral100' },

        { id: 'm5', group: '第五单元 100以内的笔算加、减法', title: '不进位加法与不退位减法', kind: 'written100' },
        { id: 'm5_2', group: '第五单元 100以内的笔算加、减法', title: '进位与退位笔算挑战', kind: 'written100' },

        { id: 'm6', group: '第六单元 数量间的加减关系', title: '比多比少问题', kind: 'relation' },
        { id: 'm6_2', group: '第六单元 数量间的加减关系', title: '解决实际应用题', kind: 'relation' },

        { id: 'm7', group: '欢乐购物街（认识人民币）', title: '认识元、角、分', kind: 'rmb' },
        { id: 'm7_2', group: '欢乐购物街（认识人民币）', title: '小小购物算账', kind: 'rmb' },

        { id: 'm8', group: '第七单元 复习与关联', title: '复习与关联（一）', kind: 'math_review2' },
        { id: 'm8_2', group: '第七单元 复习与关联', title: '复习与关联（综合）', kind: 'math_review2' },
      ],
    },
    english: {
      title: '人教新起点 1B',
      units: [
        { id: 'u1', title: 'Unit 1 Classroom', kind: 'unit' },
        { id: 'u2', title: 'Unit 2 Room', kind: 'unit' },
        { id: 'u3', title: 'Unit 3 Toys', kind: 'unit' },
        { id: 'r1', title: 'Revision 1', kind: 'revision', from: ['u1', 'u2', 'u3'] },
        { id: 'u4', title: 'Unit 4 Food', kind: 'unit' },
        { id: 'u5', title: 'Unit 5 Drink', kind: 'unit' },
        { id: 'u6', title: 'Unit 6 Clothes', kind: 'unit' },
        { id: 'r2', title: 'Revision 2', kind: 'revision', from: ['u4', 'u5', 'u6'] },
      ],
    },
    poemRefs: {
      静夜思: '第四单元 第 7 课',
      池上: '第六单元 第 10 课 古诗二首',
      小池: '第六单元 第 10 课 古诗二首',
    },
  },

  // 二年级上册：语文统编版 2024/2025 秋修订版（第 4 课彩虹 / 第 5 课去外婆家 / 第 6 课数星星的孩子，
  // 第六单元刘胡兰、第七单元江雪、第八单元称赞·快乐的小河）；数学人教版 2025 秋新版
  // （分类与整理 / 1~6 表内乘除法 / 厘米和米 / 7~9 表内乘除法，删除旧版 100 以内加减、角、认识时间）；
  // 英语人教新起点 2A。目录来源见 scripts/build_g2_data.mjs 头部注释（2026-12-21 核对）。
  g2_s1: {
    chinese: {
      groups: [
        {
          id: 'u1', title: '第一单元 · 阅读', items: [
            { id: 'u1_l1', title: '1 小蝌蚪找妈妈', kind: 'lesson' },
            { id: 'u1_l2', title: '2 我是什么', kind: 'lesson' },
            { id: 'u1_l3', title: '3 植物妈妈有办法', kind: 'lesson' },
            { id: 'u1_garden', title: '语文园地一', kind: 'garden' },
            { id: 'u1_reading', title: '快乐读书吧·读读童话故事', kind: 'reading', chars: ['快', '乐', '读', '童', '话', '书'] },
          ],
        },
        {
          id: 'u2', title: '第二单元 · 识字', items: [
            { id: 'u2_l1', title: '1 场景歌', kind: 'lesson' },
            { id: 'u2_l2', title: '2 树之歌', kind: 'lesson' },
            { id: 'u2_l3', title: '3 拍手歌', kind: 'lesson' },
            { id: 'u2_l4', title: '4 田家四季歌', kind: 'lesson' },
            { id: 'u2_garden', title: '语文园地二', kind: 'garden' },
          ],
        },
        {
          id: 'u3', title: '第三单元 · 阅读', items: [
            { id: 'u3_l1', title: '4 彩虹', kind: 'lesson' },
            { id: 'u3_l2', title: '5 去外婆家', kind: 'lesson' },
            { id: 'u3_l3', title: '6 数星星的孩子', kind: 'lesson' },
            { id: 'u3_garden', title: '语文园地三', kind: 'garden' },
          ],
        },
        {
          id: 'u4', title: '第四单元 · 阅读', items: [
            { id: 'u4_l1', title: '7 古诗二首（登鹳雀楼·望庐山瀑布）', kind: 'lesson' },
            { id: 'u4_l2', title: '8 黄山奇石', kind: 'lesson' },
            { id: 'u4_l3', title: '9 日月潭', kind: 'lesson' },
            { id: 'u4_l4', title: '10 葡萄沟', kind: 'lesson' },
            { id: 'u4_garden', title: '语文园地四', kind: 'garden' },
          ],
        },
        {
          id: 'u5', title: '第五单元 · 阅读', items: [
            { id: 'u5_l1', title: '11 坐井观天', kind: 'lesson' },
            { id: 'u5_l2', title: '12 寒号鸟', kind: 'lesson' },
            { id: 'u5_l3', title: '13 我要的是葫芦', kind: 'lesson' },
            { id: 'u5_garden', title: '语文园地五', kind: 'garden' },
          ],
        },
        {
          id: 'u6', title: '第六单元 · 阅读', items: [
            { id: 'u6_l1', title: '14 八角楼上', kind: 'lesson' },
            { id: 'u6_l2', title: '15 朱德的扁担', kind: 'lesson' },
            { id: 'u6_l3', title: '16 难忘的泼水节', kind: 'lesson' },
            { id: 'u6_l4', title: '17 刘胡兰', kind: 'lesson' },
            { id: 'u6_garden', title: '语文园地六', kind: 'garden' },
          ],
        },
        {
          id: 'u7', title: '第七单元 · 阅读', items: [
            { id: 'u7_l1', title: '18 古诗二首（江雪·敕勒歌）', kind: 'lesson' },
            { id: 'u7_l2', title: '19 雾在哪里', kind: 'lesson' },
            { id: 'u7_l3', title: '20 雪孩子', kind: 'lesson' },
            { id: 'u7_garden', title: '语文园地七', kind: 'garden' },
          ],
        },
        {
          id: 'u8', title: '第八单元 · 阅读', items: [
            { id: 'u8_l1', title: '21 称赞', kind: 'lesson' },
            { id: 'u8_l2', title: '22 纸船和风筝', kind: 'lesson' },
            { id: 'u8_l3', title: '23 快乐的小河', kind: 'lesson' },
            { id: 'u8_garden', title: '语文园地八', kind: 'garden' },
          ],
        },
      ],
    },
    math: {
      title: '人教版 · 二年级上册（2025 秋新版）',
      chapters: [
        { id: 'm1', group: '第一单元 分类与整理', title: '按标准分类', kind: 'classify' },
        { id: 'm1_2', group: '第一单元 分类与整理', title: '逐层分类与统计', kind: 'classify' },

        { id: 'm2', group: '第二单元 1~6的表内乘法', title: '乘法的初步认识', kind: 'mul16' },
        { id: 'm2_2', group: '第二单元 1~6的表内乘法', title: '2、3、4 的乘法口诀', kind: 'mul16' },
        { id: 'm2_3', group: '第二单元 1~6的表内乘法', title: '5、6 的乘法口诀', kind: 'mul16' },

        { id: 'm3', group: '第三单元 1~6的表内除法', title: '平均分与除法认识', kind: 'div16' },
        { id: 'm3_2', group: '第三单元 1~6的表内除法', title: '用 2~6 口诀求商', kind: 'div16' },
        { id: 'm3_3', group: '第三单元 1~6的表内除法', title: '除法应用小挑战', kind: 'div16' },

        { id: 'm4', group: '第四单元 厘米和米', title: '认识厘米和米', kind: 'length' },
        { id: 'm4_2', group: '第四单元 厘米和米', title: '长度估测与换算', kind: 'length' },

        { id: 'm5', group: '综合与实践 校园小导游', title: '认识东、南、西、北', kind: 'direction' },
        { id: 'm5_2', group: '综合与实践 校园小导游', title: '路线与方向小挑战', kind: 'direction' },

        { id: 'm6', group: '综合与实践 身体上的尺子', title: '拃、步、庹的测量', kind: 'bodyruler' },

        { id: 'm7', group: '第五单元 7~9的表内乘、除法', title: '7、8 的乘除法', kind: 'muldiv79' },
        { id: 'm7_2', group: '第五单元 7~9的表内乘、除法', title: '9 的乘除法', kind: 'muldiv79' },
        { id: 'm7_3', group: '第五单元 7~9的表内乘、除法', title: '乘除法综合练', kind: 'muldiv79' },

        { id: 'm8', group: '第六单元 复习与关联', title: '复习与关联（一）', kind: 'math_review3' },
        { id: 'm8_2', group: '第六单元 复习与关联', title: '复习与关联（综合）', kind: 'math_review3' },
      ],
    },
    english: {
      title: '人教新起点 2A',
      units: [
        { id: 'u1', title: 'Unit 1 My family', kind: 'unit' },
        { id: 'u2', title: 'Unit 2 Boys and Girls', kind: 'unit' },
        { id: 'u3', title: 'Unit 3 My friends', kind: 'unit' },
        { id: 'u4', title: 'Unit 4 In the community', kind: 'unit' },
        { id: 'u5', title: 'Unit 5 In the park', kind: 'unit' },
        { id: 'u6', title: 'Unit 6 Happy holidays', kind: 'unit' },
      ],
    },
    poemRefs: {
      登鹳雀楼: '第四单元 第 7 课 古诗二首',
      望庐山瀑布: '第四单元 第 7 课 古诗二首',
      江雪: '第七单元 第 18 课 古诗二首',
      敕勒歌: '第七单元 第 18 课 古诗二首',
      梅花: '第一单元 语文园地一 日积月累',
      小儿垂钓: '第三单元 语文园地三 日积月累',
      夜宿山寺: '第七单元 语文园地七 日积月累',
    },
  },
}

export function getTextbookToc(termId) {
  return TEXTBOOK_TOC[termId] || null
}
```

## File: store/app.js
```javascript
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
    // 当日额外计数（错题怪兽 / 每日一练）
    dailyExtra: { date: today, monsters: 0, practice: false },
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
  merged.dailyExtra = { date: today, monsters: 0, practice: false, ...(incoming?.dailyExtra || {}) }
  if (merged.dailyExtra.date !== today) merged.dailyExtra = { date: today, monsters: 0, practice: false }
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
  merged.mathPaperMastery = incoming?.mathPaperMastery && typeof incoming.mathPaperMastery === 'object'
    ? incoming.mathPaperMastery
    : {}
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
  const res = await pb.flushQueue()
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
  const today = todayStr()
  if (!p.dailyExtra || p.dailyExtra.date !== today) p.dailyExtra = { date: today, monsters: 0, practice: false }
  p.dailyExtra.monsters = (p.dailyExtra.monsters || 0) + 1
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
  if (!p.dailyExtra || p.dailyExtra.date !== today) p.dailyExtra = { date: today, monsters: 0, practice: false }
  p.dailyExtra.practice = true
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

/** 喂养小步龙：优先消耗背包学科食物（+20 EXP, +15 心情），否则使用每日免费喂食（+15 EXP, +10 心情） */
export function feedPet() {
  const p = store.profile
  if (!p) return { ok: false, reason: '未登录' }
  const today = todayStr()
  p.pet = normalizePetState(p.pet || {})
  const avail = PET_FOOD_DEFS.find((f) => (p.pet.inventory?.[f.code] || 0) > 0)
  if (avail) {
    p.pet.inventory[avail.code] -= 1
    const res = gainPetExp(avail.exp, avail.mood)
    checkBadges()
    saveProfile()
    return { ok: true, mode: 'food', food: avail, expGained: res?.expGained || avail.exp, moodBonus: !!res?.moodBonusApplied }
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
```

## File: store/profileUtils.js
```javascript
// =========================================================================
// 档案与题库覆盖层工具函数（纯函数，便于单元测试）
// - 自定义题库增量 Overlay：家长追加的听写词/英语词仅保存增量，不覆盖远程题库更新
// - 自动兼容旧版全量 customCurriculum 快照并无损迁移提取增量
// - 本地账号密码加盐 SHA-256 哈希（支持旧版明文密码登录时无感升级）
// =========================================================================

/** 将旧版整套题库快照提取为轻量增量 overlay，避免锁死远程更新与存储膨胀 */
export function extractCustomOverlay(rawCustom, baseTerm) {
  if (!rawCustom || typeof rawCustom !== 'object') return null
  if (rawCustom._overlay === true) {
    return {
      _overlay: true,
      dictation: Array.isArray(rawCustom.dictation) ? [...new Set(rawCustom.dictation.map((s) => String(s || '').trim()).filter(Boolean))] : [],
      english: Array.isArray(rawCustom.english)
        ? rawCustom.english.filter((w) => w && w.word && w.cn).map((w) => ({ word: String(w.word).trim(), cn: String(w.cn).trim(), emoji: w.emoji || '🌟' }))
        : [],
    }
  }
  // 兼容旧版全量快照：仅提取不在内置题库中的自定义词
  const baseDict = new Set([...(baseTerm?.dictation || []), ...(baseTerm?.hanzi || [])])
  const baseEng = new Set((baseTerm?.english || []).map((w) => String(w?.word || '').toLowerCase()))
  const extraDict = Array.isArray(rawCustom.dictation)
    ? [...new Set(rawCustom.dictation.map((s) => String(s || '').trim()).filter((s) => s && !baseDict.has(s)))]
    : []
  const extraEng = Array.isArray(rawCustom.english)
    ? rawCustom.english
        .filter((w) => w && w.word && w.cn && !baseEng.has(String(w.word).toLowerCase()))
        .map((w) => ({ word: String(w.word).trim(), cn: String(w.cn).trim(), emoji: w.emoji || '🌟' }))
    : []
  if (!extraDict.length && !extraEng.length) return null
  return { _overlay: true, dictation: extraDict, english: extraEng }
}

/** 将家长增量 overlay 合并到基础题库（远程题库 > 内置题库），返回合并后的只读视图对象 */
export function mergeCurriculumWithOverlay(baseTerm, rawCustom) {
  if (!baseTerm || typeof baseTerm !== 'object') return baseTerm
  const overlay = extractCustomOverlay(rawCustom, baseTerm)
  if (!overlay || (!overlay.dictation.length && !overlay.english.length)) {
    return baseTerm
  }
  const mergedDictation = overlay.dictation.length
    ? Array.from(new Set([...(baseTerm.dictation || []), ...overlay.dictation]))
    : baseTerm.dictation || []

  let mergedEnglish = baseTerm.english || []
  if (overlay.english.length) {
    const existingWords = new Set(mergedEnglish.map((w) => String(w?.word || '').toLowerCase()))
    const added = overlay.english.filter((w) => !existingWords.has(w.word.toLowerCase()))
    if (added.length) mergedEnglish = [...mergedEnglish, ...added]
  }

  return {
    ...baseTerm,
    dictation: mergedDictation,
    english: mergedEnglish,
  }
}

/** 批量清洗档案里的 customCurriculum，兼容老版本备份 */
export function normalizeCustomCurriculumMap(rawMap, defaultCurriculum) {
  if (!rawMap || typeof rawMap !== 'object') return {}
  const out = {}
  for (const [termId, val] of Object.entries(rawMap)) {
    const overlay = extractCustomOverlay(val, defaultCurriculum?.[termId])
    if (overlay && (overlay.dictation.length || overlay.english.length)) {
      out[termId] = overlay
    }
  }
  return out
}

// -------------------------------------------------------------------------
// 本地账号密码加盐 SHA-256 哈希（兼容无 WebCrypto 环境与旧版明文密码）
// 格式：sha256$<hexSalt>$<hexDigest>
// -------------------------------------------------------------------------
function randomHex(bytes = 8) {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    const arr = new Uint8Array(bytes)
    globalThis.crypto.getRandomValues(arr)
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('')
  }
  return Math.random().toString(16).slice(2) + Date.now().toString(16)
}

// 纯 JS SHA-256 兜底（局域网 HTTP 非安全上下文或旧环境无 crypto.subtle 时使用）
function sha256FallbackHex(ascii) {
  const bytes = new TextEncoder().encode(String(ascii))
  const l = bytes.length * 8
  const k = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]
  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64
  const buf = new Uint8Array(paddedLen)
  buf.set(bytes)
  buf[bytes.length] = 0x80
  const dv = new DataView(buf.buffer)
  dv.setUint32(paddedLen - 8, Math.floor(l / 0x100000000), false)
  dv.setUint32(paddedLen - 4, l >>> 0, false)
  const w = new Uint32Array(64)
  const rotr = (x, n) => (x >>> n) | (x << (32 - n))
  for (let i = 0; i < paddedLen; i += 64) {
    for (let j = 0; j < 16; j++) w[j] = dv.getUint32(i + j * 4, false)
    for (let j = 16; j < 64; j++) {
      const s0 = rotr(w[j - 15], 7) ^ rotr(w[j - 15], 18) ^ (w[j - 15] >>> 3)
      const s1 = rotr(w[j - 2], 17) ^ rotr(w[j - 2], 19) ^ (w[j - 2] >>> 10)
      w[j] = (w[j - 16] + s0 + w[j - 7] + s1) >>> 0
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7
    for (let j = 0; j < 64; j++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)
      const ch = (e & f) ^ (~e & g)
      const t1 = (h + S1 + ch + k[j] + w[j]) >>> 0
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)
      const maj = (a & b) ^ (a & c) ^ (b & c)
      const t2 = (S0 + maj) >>> 0
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0
  }
  return [h0, h1, h2, h3, h4, h5, h6, h7].map((v) => v.toString(16).padStart(8, '0')).join('')
}

async function sha256Hex(text) {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    const data = new TextEncoder().encode(String(text))
    const buf = await globalThis.crypto.subtle.digest('SHA-256', data)
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')
  }
  return sha256FallbackHex(text)
}

export async function hashLocalPassword(password) {
  const salt = randomHex(8)
  const digest = await sha256Hex(`${salt}:${password}`)
  if (!digest) return String(password)
  return `sha256$${salt}$${digest}`
}

export async function verifyLocalPassword(stored, input) {
  const s = String(stored || '')
  const inp = String(input || '')
  if (s.startsWith('sha256$')) {
    const parts = s.split('$')
    if (parts.length !== 3) return { ok: false, needsUpgrade: false }
    const digest = await sha256Hex(`${parts[1]}:${inp}`)
    return { ok: !!digest && digest === parts[2], needsUpgrade: false }
  }
  // 兼容旧版明文密码，验证通过后通知调用方升级为哈希存储
  return { ok: s === inp, needsUpgrade: s === inp }
}
```

## File: store/ui.js
```javascript
// =========================================================================
// 轻量 UI 状态：导航、Toast、通用弹窗、彩带、护眼硬锁屏、家长后台解锁标记
// =========================================================================
import { reactive } from 'vue'

export const ui = reactive({
  tab: 'today',
  sub: {
    today: 'hub',
    study: 'math',
    math: 'calc',
    mathTopic: 'make10',
    chinese: 'dictation',
    english: 'listen',
    vault: 'monsters',
  },
  parentUnlocked: false,
  toast: { visible: false, msg: '' },
  modal: { visible: false, emoji: '🎉', title: '', bodyHtml: '', buttons: [] },
  eyeLock: { visible: false, a: 8, b: 7, answer: 56 },
})

// -------------------------------------------------------------------------
// Toast
// -------------------------------------------------------------------------
let toastTimer = null
export function showToast(msg) {
  ui.toast.msg = msg
  ui.toast.visible = true
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    ui.toast.visible = false
  }, 2200)
}

// -------------------------------------------------------------------------
// 通用弹窗（bodyHtml 支持富文本；按钮可携带 onClick 回调）
// -------------------------------------------------------------------------
export function showModal({ emoji = '🎉', title = '', bodyHtml = '', buttons = [] }) {
  ui.modal.emoji = emoji
  ui.modal.title = title
  ui.modal.bodyHtml = bodyHtml
  ui.modal.buttons = buttons
  ui.modal.visible = true
}

export function closeModal() {
  ui.modal.visible = false
}

// -------------------------------------------------------------------------
// 彩带庆祝
// -------------------------------------------------------------------------
export function launchConfetti() {
  const colors = ['#F59E0B', '#EF4444', '#10B981', '#3B82F6', '#EC4899', '#8B5CF6']
  for (let i = 0; i < 20; i++) {
    const el = document.createElement('div')
    el.className = 'confetti-piece'
    el.style.left = 20 + Math.random() * 60 + 'vw'
    el.style.top = 20 + Math.random() * 20 + 'vh'
    el.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)]
    document.body.appendChild(el)
    setTimeout(() => el.remove(), 1200)
  }
}

// -------------------------------------------------------------------------
// 导航
// -------------------------------------------------------------------------
export function switchTab(tabName, subTabName = null) {
  // 兼容旧的学科直达调用：math / chinese / english 统一归入 study 聚合页
  if (tabName === 'math' || tabName === 'chinese' || tabName === 'english') {
    ui.tab = 'study'
    ui.sub.study = tabName
    if (subTabName && ui.sub[tabName] !== undefined) ui.sub[tabName] = subTabName
  } else if (tabName === 'focus') {
    ui.tab = 'vault'
    ui.sub.vault = 'focus'
  } else {
    ui.tab = tabName
    if (subTabName && ui.sub[tabName] !== undefined) ui.sub[tabName] = subTabName
  }
  const main = document.getElementById('main-content')
  if (main) main.scrollTop = 0
}

export function switchSubTab(parent, sub) {
  ui.sub[parent] = sub
}

// -------------------------------------------------------------------------
// 护眼硬锁屏（乘法题由家长解答）
// -------------------------------------------------------------------------
export function openEyeLock() {
  const a = Math.floor(Math.random() * 4) + 6
  const b = Math.floor(Math.random() * 4) + 6
  ui.eyeLock = { visible: true, a, b, answer: a * b }
}

export function closeEyeLock() {
  ui.eyeLock.visible = false
}
```

## File: utils/audio.js
```javascript
// =========================================================================
// 音频引擎：自托管 MP3 优先（LRU 缓存 + 失败自动降级） -> Web Speech TTS 兜底
// 内置 Web Audio 交互音效（点击 / 答对 / 答错 / 庆祝）与全局静音
// =========================================================================
import { reactive } from 'vue'

const AUDIO_URL_KEY = 'xiaobu_v2_audio_url'
const MAX_MP3_CACHE = 50
const FAIL_COOLDOWN = 60 * 1000

const storedAudioUrl = typeof localStorage !== 'undefined' ? localStorage.getItem(AUDIO_URL_KEY) : null
// 默认走同源 /audio/：线上由 Caddy 托管 backend/audio，本地由 vite 中间件托管同一目录
let audioBaseUrl = storedAudioUrl === null ? '/audio/' : storedAudioUrl
let audioCtx = null
let activeAudio = null

export const audioState = reactive({
  muted: false,
})

export function getAudioBaseUrl() {
  return audioBaseUrl
}

export function setAudioBaseUrl(url) {
  audioBaseUrl = (url || '').trim()
  try {
    localStorage.setItem(AUDIO_URL_KEY, audioBaseUrl)
  } catch {}
}

export function toggleMute() {
  audioState.muted = !audioState.muted
  if (audioState.muted) stopSpeaking()
  return audioState.muted
}

function getAudioCtx() {
  if (typeof window === 'undefined') return null
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (AC) audioCtx = new AC()
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume()
  return audioCtx
}

/** 平台初始化时调用一次，解锁移动端 / WebView 的音频播放权限 */
export function unlockAudio() {
  try {
    getAudioCtx()
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && !window.__xiaobuPrimed) {
      window.__xiaobuPrimed = true
      const u = new SpeechSynthesisUtterance('')
      u.volume = 0
      window.speechSynthesis.speak(u)
    }
  } catch {}
}

export function playTone(freqs, type = 'sine', dur = 0.22, vol = 0.14) {
  if (audioState.muted) return
  const ctx = getAudioCtx()
  if (!ctx) return
  const now = ctx.currentTime
  freqs.forEach((f, i) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(f, now + i * 0.08)
    gain.gain.setValueAtTime(vol, now + i * 0.08)
    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + dur)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now + i * 0.08)
    osc.stop(now + i * 0.08 + dur + 0.02)
  })
}

export const playClickSfx = () => playTone([720], 'sine', 0.05, 0.07)

/** 凑十满 10 变十棒 / 拼装成功：清脆的上升和弦 */
export const playMagicMergeSound = () => playTone([523.25, 659.25, 783.99, 1046.5], 'triangle', 0.24, 0.14)

/** 小步龙小店收银叮咚双音 */
export const playCashRegisterSound = () => playTone([987.77, 1318.51], 'sine', 0.28, 0.16)
export const playCorrectSound = () => playTone([523.25, 659.25, 783.99], 'sine', 0.24)
/** 连击答对：每级升约一个半音（封顶 6 级），仍受全局静音控制 */
export const playComboSound = (combo = 1) => {
  const step = Math.min(Math.max(0, (Number(combo) || 1) - 1), 6)
  const base = 523.25 * Math.pow(1.05946, step)
  playTone([base, base * 1.26, base * 1.5], 'sine', 0.22)
}
export const playWrongSound = () => playTone([290, 220], 'triangle', 0.22)
export const playCelebrateSound = () => playTone([523.25, 659.25, 783.99, 1046.5], 'sine', 0.35)

// -------------------------------------------------------------------------
// MP3 LRU 缓存：复用实例、上限 50 条防内存泄漏；加载失败的 URL 在冷却期内不重复请求
// -------------------------------------------------------------------------
const mp3Cache = new Map()

function touchCache(url, entry) {
  mp3Cache.delete(url)
  mp3Cache.set(url, entry)
  if (mp3Cache.size > MAX_MP3_CACHE) {
    const oldestKey = mp3Cache.keys().next().value
    const oldest = mp3Cache.get(oldestKey)
    mp3Cache.delete(oldestKey)
    if (oldest?.audio && oldest.audio !== activeAudio) {
      try {
        oldest.audio.pause()
        oldest.audio.removeAttribute?.('src')
        oldest.audio.load?.()
      } catch {}
    }
  }
}

export function getMp3CacheSize() {
  return mp3Cache.size
}

function stopActiveMp3() {
  if (!activeAudio) return
  try {
    activeAudio.pause()
    activeAudio.currentTime = 0
  } catch {}
  activeAudio = null
}

function resolveMp3Url(audioKey) {
  if (!audioBaseUrl || !audioKey) return null
  const base = audioBaseUrl.endsWith('/') ? audioBaseUrl : audioBaseUrl + '/'
  return `${base}${encodeURIComponent(audioKey)}.mp3`
}

function playMp3(url, onFail) {
  const cached = mp3Cache.get(url)
  if (cached && cached.failedAt && Date.now() - cached.failedAt < FAIL_COOLDOWN) {
    onFail()
    return
  }
  let entry = cached
  if (!entry || entry.failedAt) {
    const audio = new Audio(url)
    audio.preload = 'metadata'
    entry = { audio, failedAt: 0 }
  }
  touchCache(url, entry)

  const { audio } = entry
  // 先停止上一段正在播放的 MP3 或 TTS，防止连点叠音
  stopSpeaking()
  activeAudio = audio

  const markFail = () => {
    entry.failedAt = Date.now()
    if (activeAudio === audio) activeAudio = null
    onFail()
  }
  try {
    audio.currentTime = 0
    const p = audio.play()
    if (p && typeof p.catch === 'function') p.catch(markFail)
  } catch {
    markFail()
  }
}

export function stopSpeaking() {
  stopActiveMp3()
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel()
  } catch {}
}

function fallbackTTS(text, lang, rate) {
  stopActiveMp3()
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  try {
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = lang
    u.rate = rate
    u.pitch = 1.05
    window.speechSynthesis.speak(u)
  } catch {}
}

/**
 * 朗读一段文字：
 * 1. 若配置了音频服务器且传入 audioKey，优先播放服务器 MP3（带 LRU 缓存与失败降级）
 * 2. 否则 / 播放失败时降级为 Web Speech API TTS
 */
export function speak(text, lang = 'zh-CN', rate = 0.85, audioKey = null) {
  if (audioState.muted) return
  const url = resolveMp3Url(audioKey)
  if (url) {
    playMp3(url, () => fallbackTTS(text, lang, rate))
    return
  }
  fallbackTTS(text, lang, rate)
}
```

## File: utils/challenge.js
```javascript
// =========================================================================
// 闯关小游戏：纯函数（教材目录 → 关卡，关卡 → 题目）
// - 不依赖 Vue / store，可直接用 node 做数据校验
// - 关卡结构完全由 textbookToc 决定；curriculum 只提供出题素材
// =========================================================================

// -------------------------------------------------------------------------
// 基础工具
// -------------------------------------------------------------------------
function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)]
}

function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** 去重、含答案、最多 count 个选项（按 pools 优先级补齐） */
function makeOptions(answer, pools, count = 4) {
  const ans = String(answer)
  const out = [ans]
  outer: for (const pool of pools || []) {
    for (const c of pool || []) {
      if (out.length >= count) break outer
      const s = String(c)
      if (!s || s === ans || out.includes(s)) continue
      out.push(s)
    }
  }
  return shuffle(out)
}

function nearbyNumbers(ans, { min = 0, max = 100, spread = 5, count = 10 } = {}) {
  const out = []
  for (let d = 1; out.length < count && d <= spread + 6; d++) {
    const up = ans + d
    const down = ans - d
    if (up <= max) out.push(up)
    if (down >= min) out.push(down)
  }
  return shuffle(out)
}

function numOptions(answer, opts = {}) {
  const ans = Number(answer)
  return makeOptions(ans, [nearbyNumbers(ans, opts)], 4)
}

// -------------------------------------------------------------------------
// 星级与奖励（按错题数，适配 2~7 题不同题数）
// -------------------------------------------------------------------------
export function rateLevel(correct, total) {
  if (!total || correct <= 0) return 0
  const wrong = total - correct
  if (wrong === 0) return 3
  if (wrong === 1) return 2
  if (wrong === 2) return 1
  return 0
}

export function levelReward(stars) {
  if (stars >= 3) return 6
  if (stars === 2) return 4
  if (stars === 1) return 2
  return 0
}

/** 闯关科目 → 学习统计/错题本使用的学科字段（古诗归语文） */
export function statSubject(subject) {
  if (subject === 'math') return 'math'
  if (subject === 'english') return 'english'
  return 'chinese'
}

export function levelKey(termId, subject, itemId) {
  return `${termId}::${subject}::${itemId}`
}

/**
 * 关卡 → 玩法模板（只决定渲染皮肤与交互，不改变题目内容）
 * - math_bridge：数学过河搭桥
 * - chinese_orchard：语文课文/园地听音摘字
 * - poem_scroll：古诗补卷
 * - quiz：拼音课 / 英语等标准答题
 */
export function resolveLevelMode(level) {
  if (!level) return 'quiz'
  if (level.subject === 'math') return 'math_bridge'
  if (
    level.subject === 'chinese' &&
    (level.kind === 'lesson' || level.kind === 'garden' || level.kind === 'prose' || level.kind === 'reading')
  ) {
    return 'chinese_orchard'
  }
  if (level.subject === 'poem') return 'poem_scroll'
  return 'quiz'
}

// -------------------------------------------------------------------------
// 目录 → 关卡
// -------------------------------------------------------------------------
function stripNumber(title) {
  return String(title || '').replace(/^\s*\d+\s*[.、]?\s*/, '').trim()
}

function titleKey(title) {
  return stripNumber(title)
    .replace(/[（(].*?[)）]/g, '')
    .replace(/\s+/g, '')
}

function findLesson(lessonMap, rawTitle) {
  const raw = String(rawTitle || '').trim()
  if (!raw) return null
  return lessonMap.get(raw) || lessonMap.get('#' + titleKey(raw)) || null
}

/**
 * 依据教材目录生成当前学期的闯关科目/分组/关卡
 * @returns {{ termId: string, subjects: Array }}
 */
export function buildChallengeSubjects(cur, toc, termId) {
  if (!cur || !toc) return { termId, subjects: [] }
  const subjects = []

  // ---------------- 语文 ----------------
  const lessonMap = new Map()
  for (const u of cur.chineseUnits || []) {
    for (const l of u.lessons || []) {
      const entry = {
        title: l.title,
        chars: Array.isArray(l.chars) ? l.chars.filter(Boolean) : [],
        unitId: u.id,
        unitTitle: u.title,
      }
      lessonMap.set(String(l.title || '').trim(), entry)
      const tk = titleKey(l.title)
      if (tk && !lessonMap.has('#' + tk)) lessonMap.set('#' + tk, entry)
    }
  }
  const termHanzi = Array.isArray(cur.hanzi) ? cur.hanzi : cur.dictation || []

  const pinyinPool = []
  for (const g of toc.chinese?.groups || []) {
    for (const it of g.items || []) {
      if (it.kind === 'pinyin') {
        pinyinPool.push({
          id: it.id,
          letters: Array.isArray(it.letters) ? [...it.letters] : [],
          category: it.category || '韵母',
        })
      }
    }
  }

  // 目录条目自带 chars 的（我上学了 / 快乐读书吧 / 天地人）优先用 TOC 认读字，
  // 其余课文/园地仍从写字表素材取字；取不到字的条目直接不生成关卡（不进地图）
  const cnGroups = (toc.chinese?.groups || [])
    .map((g) => {
      const unitChars = (cur.chineseUnits || [])
        .find((u) => u.id === g.id)
        ?.lessons?.flatMap((l) => l.chars || []) || []
      const items = (g.items || [])
        .map((it) => {
          const base = {
            key: levelKey(termId, 'chinese', it.id),
            itemId: it.id,
            subject: 'chinese',
            title: it.title,
            kind: it.kind,
            groupId: g.id,
            groupTitle: g.title,
          }
          if (it.kind === 'pinyin') {
            const letters = Array.isArray(it.letters) ? [...it.letters] : []
            return {
              ...base,
              playable: letters.length > 0,
              placeholder: letters.length === 0,
              letters,
              category: it.category || '韵母',
              allPinyin: pinyinPool,
            }
          }
          if (it.kind === 'lesson' || it.kind === 'garden' || it.kind === 'prose' || it.kind === 'reading') {
            const tocChars = Array.isArray(it.chars) ? it.chars.filter(Boolean) : []
            const found = tocChars.length ? null : findLesson(lessonMap, it.matchTitle || it.title)
            const chars = tocChars.length ? [...tocChars] : found ? [...found.chars] : []
            const playable = chars.length > 0
            return {
              ...base,
              playable,
              placeholder: !playable,
              chars,
              unitChars: playable ? unitChars : [],
              termChars: termHanzi,
            }
          }
          return { ...base, playable: false, placeholder: true }
        })
        .filter((lv) => lv.playable)
      return { id: g.id, title: g.title, items }
    })
    .filter((g) => g.items.length)
  subjects.push({ id: 'chinese', label: '语文', icon: '📖', groups: cnGroups })

  // ---------------- 数学 ----------------
  const mathItems = (toc.math?.chapters || []).map((ch) => ({
    key: levelKey(termId, 'math', ch.id),
    itemId: ch.id,
    subject: 'math',
    title: ch.title,
    kind: ch.kind || 'math_game',
    groupTitle: ch.group || '',
    playable: true,
    placeholder: false,
  }))
  // 若目录带 group 字段，按单元自动分组展示；否则保持单组兼容
  const hasMathGroups = mathItems.some((it) => it.groupTitle)
  let mathGroups
  if (hasMathGroups) {
    const map = new Map()
    for (const it of mathItems) {
      const gName = it.groupTitle || toc.math?.title || '数学章节'
      if (!map.has(gName)) map.set(gName, { id: `mg_${map.size}`, title: gName, items: [] })
      map.get(gName).items.push(it)
    }
    mathGroups = Array.from(map.values())
  } else {
    mathGroups = [{ id: 'math', title: toc.math?.title || '数学章节', items: mathItems }]
  }
  subjects.push({
    id: 'math',
    label: '数学',
    icon: '🧮',
    groups: mathGroups,
  })

  // ---------------- 英语 ----------------
  const enUnitMap = new Map((cur.englishUnits || []).map((u) => [u.id, u]))
  const enItems = []
  for (const un of toc.english?.units || []) {
    const ids = un.kind === 'revision' ? un.from || [] : [un.id]
    const seen = new Set()
    const words = []
    for (const uid of ids) {
      for (const w of enUnitMap.get(uid)?.words || []) {
        const k = String(w.word || '').toLowerCase()
        if (!k || seen.has(k)) continue
        seen.add(k)
        words.push({ ...w })
      }
    }
    // 单元词数为 0 的条目不生成关卡（文档 4.3）
    if (!words.length) continue
    enItems.push({
      key: levelKey(termId, 'english', un.id),
      itemId: un.id,
      subject: 'english',
      title: un.title,
      kind: un.kind || 'unit',
      unitIds: ids,
      words,
      playable: true,
      placeholder: false,
    })
  }
  subjects.push({
    id: 'english',
    label: '英语',
    icon: '🔤',
    groups: [{ id: 'english', title: toc.english?.title || '英语单元', items: enItems }],
  })

  // ---------------- 古诗 ----------------
  const poemItems = (cur.poems || [])
    .filter((p) => p && Array.isArray(p.lines) && p.lines.length)
    .map((p) => ({
      key: levelKey(termId, 'poem', p.title),
      itemId: p.title,
      subject: 'poem',
      title: p.title,
      poemTitle: p.title,
      subtitle: toc.poemRefs?.[p.title] || '',
      kind: 'poem',
      playable: true,
      placeholder: false,
    }))
  subjects.push({
    id: 'poem',
    label: '古诗',
    icon: '🏮',
    groups: [{ id: 'poem', title: '本学期古诗（按册内顺序）', items: poemItems }],
  })

  return { termId, subjects }
}

// -------------------------------------------------------------------------
// 关卡 → 题目
// -------------------------------------------------------------------------
export function buildLevelQuestions(level, cur) {
  if (!level || !level.playable || !cur) return []
  switch (level.subject) {
    case 'chinese':
      return level.kind === 'pinyin' ? buildPinyinQuestions(level) : buildChineseQuestions(level)
    case 'math':
      return buildMathQuestions(level)
    case 'english':
      return buildEnglishQuestions(level, cur)
    case 'poem':
      return buildPoemQuestions(level, cur)
    default:
      return []
  }
}

// ---------------- 语文：听音选字 ----------------
function buildChineseQuestions(level) {
  const chars = (level.chars || []).filter(Boolean)
  if (!chars.length) return []
  const sameLesson = chars
  const unitChars = level.unitChars || []
  const termChars = level.termChars || []
  return chars.map((ch) => {
    const others = sameLesson.filter((c) => c !== ch)
    const options = makeOptions(
      ch,
      [shuffle(others), shuffle(unitChars), shuffle(termChars), '一二三四五六七八九十'.split('')],
      4,
    )
    return {
      subject: 'chinese',
      type: '语文识字',
      prompt: '🔊 点喇叭听一听，选出你听到的字',
      audioText: ch,
      audioKey: `hz_${ch}`,
      lang: 'zh-CN',
      rate: 0.8,
      answer: ch,
      options,
      wrongPrompt: `听音选字：${level.title}`,
    }
  })
}

// ---------------- 语文：汉语拼音课 ----------------
function buildPinyinQuestions(level) {
  const letters = (level.letters || []).slice()
  if (!letters.length) return []
  const category = level.category || '韵母'
  const allPinyin = level.allPinyin || []
  const sameCatOther = allPinyin
    .filter((p) => p.id !== level.itemId && p.category === category)
    .flatMap((p) => p.letters || [])
  const otherCatAll = allPinyin
    .filter((p) => p.category !== category)
    .flatMap((p) => p.letters || [])
  const allOther = allPinyin.filter((p) => p.id !== level.itemId).flatMap((p) => p.letters || [])

  const consonants = [...new Set(allPinyin.filter((p) => p.category === '声母').flatMap((p) => p.letters || []))]
  const vowels = [...new Set(allPinyin.filter((p) => p.category === '韵母').flatMap((p) => p.letters || []))]

  const qs = []

  // 题型①：听音找出本课新学的字母（最多 3 题）
  const heard = shuffle(letters).slice(0, 3)
  for (const letter of heard) {
    const options = makeOptions(letter, [shuffle(sameCatOther), shuffle(allOther), shuffle(otherCatAll)], 4)
    qs.push({
      subject: 'chinese',
      type: '语文拼音',
      prompt: '🔊 听一听，找出本课新学的字母',
      audioText: letter,
      audioKey: null,
      lang: 'zh-CN',
      rate: 0.75,
      answer: letter,
      options,
      wrongPrompt: `拼音课「${level.title}」：找出听到的字母`,
    })
  }

  // 题型②：声母 / 韵母归类（补足每关 5 题；声母、韵母交替，答案不重复）
  const needClassify = Math.max(0, 5 - qs.length)
  if (needClassify && consonants.length >= 3 && vowels.length >= 3) {
    const used = new Set(qs.map((q) => q.answer))
    const cnQueue = shuffle(consonants.filter((c) => !used.has(c)))
    const vQueue = shuffle(vowels.filter((v) => !used.has(v)))
    for (let i = 0; i < needClassify; i++) {
      const isConsonant = i % 2 === 0
      const queue = isConsonant ? cnQueue : vQueue
      const opposite = isConsonant ? vowels : consonants
      const answer = queue.shift() || pick(isConsonant ? consonants : vowels)
      used.add(answer)
      const label = isConsonant ? '声母' : '韵母'
      const prompt = `哪一个字母是${label}？`
      qs.push({
        subject: 'chinese',
        type: '语文拼音',
        prompt,
        answer,
        options: makeOptions(answer, [shuffle(opposite)], 4),
        wrongPrompt: `拼音课「${level.title}」：${prompt}`,
      })
    }
  }

  return shuffle(qs)
}

// ---------------- 数学：章节出题器 ----------------
function mathQuestion(prompt, answer, options) {
  const ans = String(answer)
  return {
    subject: 'math',
    type: '数学口算',
    prompt,
    answer: ans,
    options: options.map(String),
    wrongPrompt: prompt,
  }
}

function arithmeticQuestion(expr, answer, opts = {}) {
  const ans = Number(answer)
  return mathQuestion(
    `${expr} = ?`,
    ans,
    numOptions(ans, {
      min: opts.min ?? 0,
      max: opts.max ?? Math.max(ans + 10, 20),
      spread: opts.spread ?? 4,
    }),
  )
}

const CN_DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九']

function toCnNumber(n) {
  if (n < 10) return CN_DIGITS[n]
  if (n === 10) return '十'
  if (n < 20) return '十' + CN_DIGITS[n - 10]
  const tens = Math.floor(n / 10)
  const ones = n % 10
  return (tens > 1 ? CN_DIGITS[tens] : '') + '十' + (ones ? CN_DIGITS[ones] : '')
}

const SHAPES_3D = [
  { name: '长方体', emoji: '🧱' },
  { name: '正方体', emoji: '🎲' },
  { name: '圆柱', emoji: '🥫' },
  { name: '球', emoji: '⚽' },
]

const SHAPES_2D = [
  { name: '长方形', sym: '▭' },
  { name: '正方形', sym: '◼' },
  { name: '三角形', sym: '△' },
  { name: '圆', sym: '◯' },
  { name: '平行四边形', sym: '▱' },
]

const MATH_GENS = {
  // 一年级上册 · 数学游戏（数一数 / 比多少）
  math_game() {
    if (Math.random() < 0.5) {
      const emoji = pick(['🍎', '🍌', '🐟', '⭐', '🌸', '🚗', '🍓', '🐤', '🎈'])
      const n = randInt(2, 6)
      return mathQuestion(`${emoji.repeat(n)} 一共有几个？`, n, numOptions(n, { min: 0, max: 12, spread: 2 }))
    }
    const [ea, eb] = pick([
      ['🍎', '🍌'],
      ['🐰', '🥕'],
      ['🐟', '🦆'],
      ['🌸', '🐝'],
      ['🚗', '🚲'],
    ])
    const a = randInt(3, 6)
    const b = randInt(1, a - 1)
    const ans = a - b
    return mathQuestion(
      `${ea.repeat(a)} 和 ${eb.repeat(b)}，${ea} 比 ${eb} 多几个？`,
      ans,
      numOptions(ans, { min: 0, max: 8, spread: 2 }),
    )
  },

  // 一上 · 第一单元：5 以内数的认识和加、减法
  add5(i) {
    const roll = Math.random()
    if (roll < 0.45) {
      const a = randInt(0, 5)
      const b = randInt(0, 5 - a)
      return arithmeticQuestion(`${a} + ${b}`, a + b, { min: 0, max: 10, spread: 3 })
    }
    if (roll < 0.75) {
      const a = randInt(1, 5)
      const b = randInt(0, a)
      return arithmeticQuestion(`${a} - ${b}`, a - b, { min: 0, max: 8, spread: 3 })
    }
    if (roll < 0.9) {
      const a = randInt(2, 5)
      const ans = randInt(a + 1, Math.min(9, a + 3))
      const below = shuffle(Array.from({ length: a + 1 }, (_, k) => k))
      return mathQuestion(`哪个数比 ${a} 大？`, ans, makeOptions(ans, [below], 4))
    }
    const animals = ['🐭', '🐰', '🐻', '🐼']
    const k = (Number(i) % 4) + 1
    return mathQuestion(`排队：${animals.join('')}，从前面数第 ${k} 个是谁？`, animals[k - 1], shuffle([...animals]))
  },

  // 一上 · 第二单元：6~10 的认识和加、减法（纯算式，便于自动化验证）
  add10() {
    const roll = Math.random()
    if (roll < 0.4) {
      const a = randInt(1, 9)
      const b = randInt(1, 10 - a)
      return arithmeticQuestion(`${a} + ${b}`, a + b, { min: 0, max: 16, spread: 3 })
    }
    if (roll < 0.7) {
      const a = randInt(2, 10)
      const b = randInt(1, a)
      return arithmeticQuestion(`${a} - ${b}`, a - b, { min: 0, max: 12, spread: 3 })
    }
    if (roll < 0.85) {
      const a = randInt(1, 4)
      const b = randInt(1, 3)
      const c = randInt(1, 10 - a - b)
      return arithmeticQuestion(`${a} + ${b} + ${c}`, a + b + c, { min: 0, max: 15, spread: 3 })
    }
    const a = randInt(1, 5)
    const b = randInt(1, 4)
    const c = randInt(1, a + b)
    return arithmeticQuestion(`${a} + ${b} - ${c}`, a + b - c, { min: 0, max: 12, spread: 3 })
  },

  // 一上 · 第三单元：认识立体图形
  shape3d(i) {
    const shape = SHAPES_3D[Number(i) % SHAPES_3D.length]
    return mathQuestion(
      `${shape.emoji} 是哪种立体图形？`,
      shape.name,
      shuffle(SHAPES_3D.map((s) => s.name)),
    )
  },

  // 一上 · 第四单元：11~20 的认识
  count20() {
    const roll = Math.random()
    if (roll < 0.4) {
      const ones = randInt(1, 9)
      const ans = 10 + ones
      return mathQuestion(`1 个十和 ${ones} 个一合起来是多少？`, ans, numOptions(ans, { min: 0, max: 30, spread: 3 }))
    }
    if (roll < 0.75) {
      const n = randInt(10, 19)
      const ans = n + 1
      return mathQuestion(`比 ${n} 大 1 的数是几？`, ans, numOptions(ans, { min: 0, max: 25, spread: 3 }))
    }
    const a = randInt(11, 15)
    const ans = randInt(a + 1, a + 3)
    const below = shuffle(Array.from({ length: a + 1 }, (_, k) => k))
    return mathQuestion(`哪个数比 ${a} 大？`, ans, makeOptions(ans, [below], 4))
  },

  // 一上 · 第五单元：20 以内的进位加法
  carry20() {
    let a
    let b
    do {
      a = randInt(5, 9)
      b = randInt(2, 9)
    } while (a + b <= 10 || a + b > 20)
    return arithmeticQuestion(`${a} + ${b}`, a + b, { min: 0, max: 24, spread: 4 })
  },

  // ---- 一上细化小节出题器 ----
  add5_compare() {
    const a = randInt(1, 5)
    let b = randInt(1, 5)
    if (Math.random() < 0.25) b = a
    const ans = a > b ? '>' : a < b ? '<' : '='
    return mathQuestion(`${a} ○ ${b}，圆圈里填什么？`, ans, shuffle(['>', '<', '=', '+']))
  },
  add5_split() {
    const whole = randInt(2, 5)
    const part = randInt(1, whole - 1)
    return mathQuestion(`${whole} 可以分成 ${part} 和几？`, whole - part, numOptions(whole - part, { min: 0, max: 6, spread: 3 }))
  },
  add5_plus() {
    const a = randInt(0, 5)
    const b = randInt(0, 5 - a)
    return arithmeticQuestion(`${a} + ${b}`, a + b, { min: 0, max: 8, spread: 3 })
  },
  add5_minus() {
    const a = randInt(1, 5)
    const b = randInt(0, a)
    return arithmeticQuestion(`${a} - ${b}`, a - b, { min: 0, max: 6, spread: 3 })
  },
  add10_compare() {
    const a = randInt(6, 10)
    const b = randInt(3, 10)
    const ans = a > b ? '>' : a < b ? '<' : '='
    return mathQuestion(`${a} ○ ${b}，填哪个符号？`, ans, shuffle(['>', '<', '=', '×']))
  },
  add10_split() {
    const whole = randInt(6, 10)
    const part = randInt(1, whole - 1)
    return mathQuestion(`${whole} 可以分成 ${part} 和几？`, whole - part, numOptions(whole - part, { min: 0, max: 10, spread: 3 }))
  },
  add10_chain() {
    const a = randInt(2, 6)
    const b = randInt(1, 4)
    const c = randInt(1, 3)
    if (Math.random() < 0.5 && a + b + c <= 10) {
      return arithmeticQuestion(`${a} + ${b} + ${c}`, a + b + c, { min: 0, max: 12, spread: 3 })
    }
    const start = randInt(6, 10)
    const d1 = randInt(1, 3)
    const d2 = randInt(1, start - d1)
    return arithmeticQuestion(`${start} - ${d1} - ${d2}`, start - d1 - d2, { min: 0, max: 10, spread: 3 })
  },
  shape3d_roll(i) {
    const bank = [
      { p: '哪种图形放在斜坡上滚得最快？', a: '球', o: ['球', '长方体', '正方体', '三棱柱'] },
      { p: '哪种图形的 6 个面都是完全一样的正方形？', a: '正方体', o: ['正方体', '长方体', '圆柱', '球'] },
      { p: '哪种图形像易拉罐一样，立着能叠高、躺着能滚动？', a: '圆柱', o: ['圆柱', '球', '正方体', '长方体'] },
      { p: '哪种图形像鞋盒一样，稳稳当当不容易滚？', a: '长方体', o: ['长方体', '球', '圆柱', '圆锥'] },
      { p: '搭高楼时，放在最底下的积木最好选什么？', a: '长方体', o: ['长方体', '球', '圆球', '滚珠'] },
    ]
    const it = bank[Number(i) % bank.length]
    return mathQuestion(it.p, it.a, shuffle(it.o))
  },
  count20_order() {
    const n = randInt(11, 19)
    if (Math.random() < 0.5) {
      return mathQuestion(`${n} 前面的一个数是几？`, n - 1, numOptions(n - 1, { min: 9, max: 21, spread: 3 }))
    }
    return mathQuestion(`${n} 后面的一个数是几？`, n + 1, numOptions(n + 1, { min: 10, max: 22, spread: 3 }))
  },
  count20_add() {
    const ones = randInt(1, 9)
    if (Math.random() < 0.5) {
      return arithmeticQuestion(`10 + ${ones}`, 10 + ones, { min: 10, max: 20, spread: 4 })
    }
    const a = randInt(11, 16)
    const b = randInt(1, 19 - a)
    return arithmeticQuestion(`${a} + ${b}`, a + b, { min: 10, max: 22, spread: 4 })
  },
  carry9() {
    const b = randInt(2, 9)
    return arithmeticQuestion(`9 + ${b}`, 9 + b, { min: 10, max: 20, spread: 4 })
  },
  carry876() {
    const a = pick([8, 7, 6])
    const b = randInt(Math.max(2, 11 - a), 9)
    return arithmeticQuestion(`${a} + ${b}`, a + b, { min: 10, max: 20, spread: 4 })
  },
  carry5432() {
    const a = pick([5, 4, 3, 2])
    const b = randInt(Math.max(6, 11 - a), 9)
    return arithmeticQuestion(`${a} + ${b}`, a + b, { min: 10, max: 20, spread: 4 })
  },

  // 一下 · 第一单元：认识平面图形
  shape2d(i) {
    const shape = SHAPES_2D[Number(i) % SHAPES_2D.length]
    const others = shuffle(SHAPES_2D.filter((s) => s.name !== shape.name).map((s) => s.name))
    return mathQuestion(`${shape.sym} 是什么图形？`, shape.name, shuffle([shape.name, ...others.slice(0, 3)]))
  },

  // 一下 · 第二单元：20 以内的退位减法
  borrow20() {
    const a = randInt(11, 18)
    const ones = a % 10
    const b = randInt(ones + 1, 9)
    return arithmeticQuestion(`${a} - ${b}`, a - b, { min: 0, max: 20, spread: 3 })
  },

  // 一下 · 第三单元：100 以内数的认识
  count100() {
    const roll = Math.random()
    if (roll < 0.35) {
      const tens = randInt(2, 9)
      const ones = randInt(0, 9)
      const ans = tens * 10 + ones
      const prompt = ones === 0 ? `${tens} 个十是多少？` : `${tens} 个十和 ${ones} 个一合起来是多少？`
      return mathQuestion(prompt, ans, numOptions(ans, { min: 0, max: 100, spread: 6 }))
    }
    if (roll < 0.6) {
      const n = randInt(11, 96)
      const ans = n + 3
      return mathQuestion(`从 ${n} 往后数 3 个数是多少？`, ans, numOptions(ans, { min: 0, max: 100, spread: 5 }))
    }
    if (roll < 0.8) {
      const n = randInt(15, 85)
      const ans = randInt(n + 1, Math.min(99, n + 9))
      const below = shuffle(Array.from({ length: n }, (_, k) => k))
      return mathQuestion(`哪个数比 ${n} 大？`, ans, makeOptions(ans, [below], 4))
    }
    const n = randInt(11, 99)
    return mathQuestion(`“${toCnNumber(n)}” 写作哪个数？`, n, numOptions(n, { min: 0, max: 105, spread: 8 }))
  },

  // 一下 · 第四单元：100 以内的口算加、减法
  oral100() {
    const roll = randInt(0, 4)
    if (roll === 0) {
      const a = randInt(1, 5) * 10
      const b = randInt(1, 4) * 10
      return arithmeticQuestion(`${a} + ${b}`, a + b, { min: 0, max: 120, spread: 10 })
    }
    if (roll === 1) {
      const a = randInt(4, 10) * 10
      const b = randInt(1, a / 10 - 1) * 10
      return arithmeticQuestion(`${a} - ${b}`, a - b, { min: 0, max: 100, spread: 10 })
    }
    if (roll === 2) {
      let a
      do {
        a = randInt(11, 88)
      } while (a % 10 === 9)
      const b = randInt(1, 9 - (a % 10))
      return arithmeticQuestion(`${a} + ${b}`, a + b, { min: 0, max: 110, spread: 4 })
    }
    if (roll === 3) {
      let a
      do {
        a = randInt(12, 99)
      } while (a % 10 === 0)
      const b = randInt(1, a % 10)
      return arithmeticQuestion(`${a} - ${b}`, a - b, { min: 0, max: 100, spread: 4 })
    }
    if (Math.random() < 0.5) {
      const a = randInt(11, 59)
      const b = randInt(1, 4) * 10
      return arithmeticQuestion(`${a} + ${b}`, a + b, { min: 0, max: 100, spread: 5 })
    }
    const a = randInt(31, 99)
    const b = randInt(1, 3) * 10
    return arithmeticQuestion(`${a} - ${b}`, a - b, { min: 0, max: 100, spread: 5 })
  },

  // 一下 · 第五单元：100 以内的笔算加、减法
  written100() {
    if (Math.random() < 0.5) {
      const a = randInt(11, 88)
      const b = randInt(11, 99 - a)
      return arithmeticQuestion(`${a} + ${b}`, a + b, { min: 0, max: 110, spread: 5 })
    }
    const a = randInt(31, 99)
    const b = randInt(11, a)
    return arithmeticQuestion(`${a} - ${b}`, a - b, { min: 0, max: 100, spread: 5 })
  },

  // 一下 · 第六单元：数量间的加减关系（文字题）
  relation() {
    const t = randInt(0, 3)
    if (t === 0) {
      const a = randInt(11, 40)
      const b = randInt(2, a - 1)
      return mathQuestion(
        `小明有 ${a} 本书，小红有 ${b} 本书，小明比小红多几本？`,
        a - b,
        numOptions(a - b, { min: 0, max: 40, spread: 4 }),
      )
    }
    if (t === 1) {
      const a = randInt(11, 30)
      const b = randInt(2, a - 1)
      return mathQuestion(
        `树上有 ${a} 只小鸟，飞走了 ${b} 只，还剩几只？`,
        a - b,
        numOptions(a - b, { min: 0, max: 30, spread: 4 }),
      )
    }
    if (t === 2) {
      const a = randInt(10, 50)
      const b = randInt(5, 99 - a)
      return mathQuestion(
        `停车场有 ${a} 辆车，又开来 ${b} 辆，现在一共有几辆？`,
        a + b,
        numOptions(a + b, { min: 0, max: 105, spread: 5 }),
      )
    }
    const a = randInt(10, 40)
    const b = randInt(10, 99 - a)
    return mathQuestion(
      `小红做了 ${a} 朵花，小明做了 ${b} 朵，两人一共做了几朵？`,
      a + b,
      numOptions(a + b, { min: 0, max: 105, spread: 5 }),
    )
  },

  // 一下 · 欢乐购物街（认识人民币）
  rmb() {
    const t = randInt(0, 3)
    if (t === 0) {
      if (Math.random() < 0.5) {
        const y = randInt(1, 9)
        return mathQuestion(`${y} 元 = 几角？`, y * 10, numOptions(y * 10, { min: 0, max: 100, spread: 8 }))
      }
      const j = randInt(2, 9) * 10
      return mathQuestion(`${j} 角 = 几元？`, j / 10, numOptions(j / 10, { min: 0, max: 12, spread: 3 }))
    }
    if (t === 1) {
      const a = randInt(1, 5)
      const b = randInt(1, 8)
      const ans = `${a}元${b}角`
      const cands = [
        `${a}元${b + 1}角`,
        `${a + 1}元${b}角`,
        `${a}元${Math.max(1, b - 1)}角`,
        `${Math.max(1, a - 1)}元${b}角`,
        `${a}元${10 - b}角`,
      ]
      return mathQuestion(`${a} 元和 ${b} 角合起来是几元几角？`, ans, makeOptions(ans, [shuffle(cands)], 4))
    }
    if (t === 2) {
      const price = randInt(1, 4)
      const pay = randInt(5, 10)
      return mathQuestion(
        `买一支铅笔要 ${price} 元，付了 ${pay} 元，应找回几元？`,
        pay - price,
        numOptions(pay - price, { min: 0, max: 12, spread: 3 }),
      )
    }
    const p = pick([2, 5, 10])
    return mathQuestion(`1 张 ${p} 元可以换几张 1 元？`, p, numOptions(p, { min: 0, max: 15, spread: 3 }))
  },

  // ---- 二上 · 人教版 2025 秋新版 ----
  // 第一单元 分类与整理：按给定标准分类 / 自选标准分类 / 逐层分类
  classify() {
    const groups = [
      { items: ['🍎', '🍌', '🍇'], name: '水果' },
      { items: ['🐶', '🐱', '🐰'], name: '动物' },
      { items: ['🚗', '🚲', '🚌'], name: '交通工具' },
      { items: ['⚽', '🏀', '🏓'], name: '球类' },
      { items: ['🌸', '🌻', '🌷'], name: '花' },
    ]
    const roll = Math.random()
    if (roll < 0.5) {
      const a = pick(groups)
      const b = pick(groups.filter((g) => g !== a))
      const mix = shuffle([...a.items.slice(0, 2), ...b.items.slice(0, 2)])
      const target = Math.random() < 0.5 ? a : b
      const answer = target.items.length
      return mathQuestion(`${mix.join(' ')} 中，属于「${target.name}」的有几个？`, answer, numOptions(answer, { min: 0, max: 6, spread: 2 }))
    }
    const g = pick(groups)
    const other = pick(groups.filter((x) => x !== g))
    const answer = pick(g.items)
    const pool = shuffle([...g.items, other.items[0], '🎈', '⭐'])
    return mathQuestion(`下面哪个属于「${g.name}」？`, answer, makeOptions(answer, [pool], 4))
  },

  // 第二单元 1~6 的表内乘法
  mul16() {
    const a = randInt(2, 6)
    const b = randInt(2, 6)
    const roll = Math.random()
    if (roll < 0.5) return arithmeticQuestion(`${a} × ${b}`, a * b, { min: 0, max: 40, spread: 6 })
    if (roll < 0.8) {
      const ans = a * b
      return mathQuestion(`口诀「${toCnNumber(a)}${toCnNumber(b)}」得几？`, ans, numOptions(ans, { min: 0, max: 40, spread: 6 }))
    }
    const ans = pick([a, b])
    return mathQuestion(`${a} × ${b} 表示 ${b} 个 ${a} 相加，其中一个因数是几？（选一个答案）`, ans, makeOptions(ans, [nearbyNumbers(ans, { min: 1, max: 9, spread: 2 })], 4))
  },

  // 第三单元 1~6 的表内除法（平均分 / 用乘法口诀求商）
  div16() {
    const b = randInt(2, 6)
    const q = randInt(2, 6)
    const a = b * q
    const roll = Math.random()
    if (roll < 0.45) return arithmeticQuestion(`${a} ÷ ${b}`, q, { min: 1, max: 9, spread: 3 })
    if (roll < 0.75) {
      const emoji = pick(['🍎', '🐤', '⭐', '🍓'])
      return mathQuestion(`${emoji.repeat(a)} 平均分成 ${b} 份，每份几个？`, q, numOptions(q, { min: 1, max: 9, spread: 3 }))
    }
    const groups = randInt(2, 6)
    const each = randInt(2, 6)
    return mathQuestion(`把 ${groups * each} 个苹果，每 ${each} 个分一组，可以分几组？`, groups, numOptions(groups, { min: 1, max: 9, spread: 3 }))
  },

  // 第四单元 厘米和米
  length() {
    const roll = Math.random()
    if (roll < 0.4) {
      const m = randInt(1, 9)
      return mathQuestion(`${m} 米 = 几厘米？`, m * 100, numOptions(m * 100, { min: 0, max: 1000, spread: 100 }))
    }
    if (roll < 0.7) {
      const cm = randInt(2, 9) * 10
      return mathQuestion(`${cm} 厘米 = 几分米？`, cm / 10, numOptions(cm / 10, { min: 1, max: 10, spread: 3 }))
    }
    const ans = pick(['厘米', '米'])
    const obj = ans === '厘米' ? pick(['铅笔', '橡皮', '数学书', '手指宽']) : pick(['教室长', '旗杆高', '操场长', '门高'])
    return mathQuestion(`量「${obj}」的长度，用哪个单位更合适？`, ans, makeOptions(ans, [['厘米', '米', '分米', '千米']], 4))
  },

  // 综合与实践 · 校园小导游（认识东南西北）
  direction() {
    const dirs = ['东', '南', '西', '北']
    const roll = Math.random()
    if (roll < 0.5) {
      const a = pick(dirs)
      const idx = dirs.indexOf(a)
      const ans = dirs[(idx + 2) % 4]
      return mathQuestion(`面向${a}，你的背后是哪个方向？`, ans, makeOptions(ans, [dirs], 4))
    }
    const a = pick(dirs)
    const idx = dirs.indexOf(a)
    const ans = dirs[(idx + 1) % 4]
    return mathQuestion(`面向${a}，你的右手边是哪个方向？`, ans, makeOptions(ans, [dirs], 4))
  },

  // 综合与实践 · 身体上的尺子（估测与测量）
  bodyruler() {
    const roll = Math.random()
    if (roll < 0.5) {
      const ans = pick(['拃', '步', '庹'])
      const what = ans === '拃' ? '课本宽' : ans === '步' ? '教室长' : '黑板长'
      return mathQuestion(`量「${what}」，用身体上的哪把「尺子」更合适？`, ans, makeOptions(ans, [['拃', '步', '庹', '米']], 4))
    }
    const a = randInt(2, 6)
    const each = randInt(10, 15)
    const ans = a * each
    return mathQuestion(`一步约 ${each} 厘米，走 ${a} 步约多少厘米？`, ans, numOptions(ans, { min: 0, max: 100, spread: 15 }))
  },

  // 第五单元 7~9 的表内乘、除法
  muldiv79() {
    const a = randInt(7, 9)
    const b = randInt(2, 9)
    const roll = Math.random()
    if (roll < 0.4) return arithmeticQuestion(`${a} × ${b}`, a * b, { min: 0, max: 90, spread: 9 })
    if (roll < 0.7) return arithmeticQuestion(`${a * b} ÷ ${a}`, b, { min: 1, max: 10, spread: 3 })
    const ans = a * b
    return mathQuestion(`${toCnNumber(a)}${toCnNumber(b)}得几？`, ans, numOptions(ans, { min: 0, max: 90, spread: 9 }))
  },
}

function buildMathQuestions(level) {
  const kind = level.kind
  let genIds
  if (kind === 'math_review1') genIds = ['math_game', 'add5', 'add10', 'shape3d', 'count20', 'carry20']
  else if (kind === 'math_review2') genIds = ['shape2d', 'borrow20', 'count100', 'oral100', 'written100', 'relation', 'rmb']
  else if (kind === 'math_review3') genIds = ['classify', 'mul16', 'div16', 'length', 'muldiv79']
  else genIds = [kind]

  const qs = []
  if (genIds.length === 1) {
    const gen = MATH_GENS[genIds[0]]
    if (!gen) return []
    for (let i = 0; i < 5; i++) qs.push(gen(i))
  } else {
    const order = shuffle(genIds)
    for (let i = 0; i < 5; i++) {
      const gen = MATH_GENS[order[i % order.length]]
      if (gen) qs.push(gen(i))
    }
  }
  return qs.map((q) => ({ ...q, subject: 'math', type: q.type || '数学口算' }))
}

// ---------------- 英语：单元 / Revision ----------------
function buildEnglishQuestions(level, cur) {
  const words = level.words || []
  if (!words.length) return []

  const allWords = []
  const seen = new Set()
  for (const u of cur.englishUnits || []) {
    for (const w of u.words || []) {
      const k = String(w.word || '').toLowerCase()
      if (!k || seen.has(k)) continue
      seen.add(k)
      allWords.push(w)
    }
  }

  const shuffled = shuffle(words)
  const picks = []
  for (let i = 0; i < 5; i++) picks.push(shuffled[i % shuffled.length])

  return picks.map((w, idx) => {
    const kind = idx % 2 === 0 ? 'cn2en' : 'en2cn'
    if (kind === 'cn2en') {
      const answer = String(w.word || '')
      const pool = shuffle([...words.map((x) => x.word), ...allWords.map((x) => x.word)])
      const prompt = `${w.emoji || '🔤'} ${w.cn || ''}`.trim()
      return {
        subject: 'english',
        type: '英语单词',
        prompt,
        answer,
        options: makeOptions(answer, [pool], 4),
        wrongPrompt: `看中文选英文：${prompt}`,
      }
    }
    const answer = `${w.emoji || ''} ${w.cn || ''}`.trim()
    const pool = shuffle([...words, ...allWords]).map((x) => `${x.emoji || ''} ${x.cn || ''}`.trim())
    return {
      subject: 'english',
      type: '英语单词',
      prompt: String(w.word || ''),
      audioText: String(w.word || ''),
      audioKey: `en_${String(w.word || '').toLowerCase()}`,
      lang: 'en-US',
      rate: 0.85,
      answer,
      options: makeOptions(answer, [pool], 4),
      wrongPrompt: `“${w.word}” 的意思是？`,
    }
  })
}

// ---------------- 古诗：接句 + 补字 ----------------
function lineText(line) {
  if (!Array.isArray(line)) return ''
  return line.map((pair) => (Array.isArray(pair) ? pair[0] : pair)).join('')
}

function lineChars(line) {
  if (!Array.isArray(line)) return []
  return line
    .map((pair) => (Array.isArray(pair) ? pair[0] : pair))
    .filter((ch) => /[\u4e00-\u9fa5]/.test(ch))
}

function buildPoemQuestions(level, cur) {
  const poems = cur.poems || []
  const poem = poems.find((p) => p.title === (level.poemTitle || level.title))
  if (!poem || !Array.isArray(poem.lines)) return []

  const lines = poem.lines.map(lineText).filter((s) => s.trim())
  const allChars = [...new Set(poem.lines.flatMap(lineChars))]
  const otherPoemLines = []
  const otherPoemChars = []
  for (const p of poems) {
    if (p === poem || p.title === poem.title) continue
    for (const line of p.lines || []) {
      const t = lineText(line)
      if (t) otherPoemLines.push(t)
      otherPoemChars.push(...lineChars(line))
    }
  }
  const termChars = cur.hanzi || cur.dictation || []
  const qs = []

  // 题型 A · 接句（短诗 ≤2 句不出接句，全部出补字）
  if (lines.length > 2) {
    const pairs = []
    for (let i = 0; i < lines.length - 1; i++) pairs.push(i)
    for (const i of shuffle(pairs).slice(0, 2)) {
      const answer = lines[i + 1]
      const samePoemOthers = lines.filter((t, idx) => idx !== i && idx !== i + 1 && t !== answer)
      qs.push({
        subject: 'poem',
        type: '古诗接句',
        variant: 'join',
        prompt: `“${lines[i]}” 的下一句是？`,
        answer,
        options: makeOptions(answer, [shuffle(samePoemOthers), shuffle(otherPoemLines)], 4),
        wrongPrompt: `古诗接句《${poem.title}》：${lines[i]}`,
      })
    }
  }

  // 题型 B · 补字（常规 3 题，短诗按可用字补足）
  const blankCount = lines.length > 2 ? 3 : 5
  for (const ch of shuffle(allChars).slice(0, Math.min(blankCount, allChars.length))) {
    const line = lines.find((t) => t.includes(ch)) || ''
    const blanked = line.replace(ch, '__')
    const options = makeOptions(
      ch,
      [shuffle(allChars.filter((c) => c !== ch)), shuffle(otherPoemChars), shuffle(termChars), '一二三四五六七八九十'.split('')],
      4,
    )
    qs.push({
      subject: 'poem',
      type: '古诗接句',
      variant: 'fill',
      prompt: `补全诗句：${blanked}`,
      answer: ch,
      options,
      wrongPrompt: `古诗填字《${poem.title}》：${blanked}`,
    })
  }

  return shuffle(qs)
}
```

## File: utils/daily.js
```javascript
// =========================================================================
// 每日一练 & 错题变式题生成（本地兜底：离线 / 后台未发布内容包时也能玩）
// - 每日一练：按日期 + 学段确定性生成（同一天同一学段同一套题）
// - 错题变式题：根据错题类型生成「换数字 / 换干扰项」的同类新题
// =========================================================================

import { getTermMeta } from '../data/curriculum.js'

function hashSeed(str) {
  let h = 2166136261 >>> 0
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffle(arr, rnd) {
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

function pickN(arr, rnd, n) {
  return shuffle(arr, rnd).slice(0, n)
}

function randInt(rnd, min, max) {
  return Math.floor(rnd() * (max - min + 1)) + min
}

function makeOptions(answer, rnd, distractorPool = []) {
  const ans = String(answer)
  const opts = new Set([ans])
  const pool = shuffle(distractorPool.map(String).filter((x) => x !== ans), rnd)
  for (const p of pool) {
    if (opts.size >= 4) break
    opts.add(p)
  }
  let guard = 0
  while (opts.size < 4 && guard++ < 60) {
    const n = Number(ans)
    if (Number.isFinite(n)) {
      const delta = randInt(rnd, 1, Math.max(3, Math.ceil(Math.abs(n) * 0.3) + 2)) * (rnd() < 0.5 ? -1 : 1)
      const cand = n + delta
      if (cand >= 0 && cand !== n) opts.add(String(cand))
      else opts.add(String(n + opts.size + 1))
    } else {
      opts.add(`${ans}${'·'.repeat(opts.size)}`)
    }
  }
  return shuffle([...opts], rnd)
}

function genMathQuestion(termId, rnd, capabilities = null) {
  const caps = Array.isArray(capabilities) && capabilities.length ? capabilities : getTermMeta(termId).capabilities.math
  let a, b, ans, op
  if (caps.includes('div_table') && rnd() < 0.4) {
    b = randInt(rnd, 2, 9)
    ans = randInt(rnd, 2, 9)
    a = b * ans
    op = '÷'
  } else if (caps.includes('mul_table') && (termId === 'g2_s1' || rnd() < 0.5)) {
    a = randInt(rnd, 2, 9)
    b = randInt(rnd, 2, 9)
    ans = a * b
    op = '×'
  } else {
    const max = caps.includes('within_10000') ? 1000 : (caps.includes('add_sub_100') || caps.includes('fill_blank_100') || termId === 'g1_s2' ? 100 : 20)
    if (rnd() < 0.55) {
      a = randInt(rnd, 1, max - 1)
      b = randInt(rnd, 1, max - a)
      ans = a + b
      op = '+'
    } else {
      a = randInt(rnd, 2, max)
      b = randInt(rnd, 1, a)
      ans = a - b
      op = '-'
    }
  }
  const pool = []
  for (let d = -6; d <= 6; d++) {
    if (d !== 0 && ans + d >= 0) pool.push(ans + d)
  }
  return {
    subject: 'math',
    type: '每日口算',
    prompt: `${a} ${op} ${b} = ?`,
    answer: String(ans),
    options: makeOptions(String(ans), rnd, pool),
  }
}

function genChineseQuestions(cur, rnd, count = 3) {
  const pairs = []
  const seen = new Set()
  for (const poem of cur.poems || []) {
    for (const line of poem.lines || []) {
      for (const pair of line || []) {
        const ch = pair?.[0]
        const py = pair?.[1]
        if (ch && py && /[\u4e00-\u9fa5]/.test(ch) && !seen.has(ch)) {
          seen.add(ch)
          pairs.push({ ch, py })
        }
      }
    }
  }
  const hanziPool = [...new Set([...(cur.hanzi || []), ...pairs.map((p) => p.ch)])].filter((c) => /[\u4e00-\u9fa5]/.test(c))
  const out = []
  if (pairs.length >= 4) {
    const chosen = pickN(pairs, rnd, Math.min(count, pairs.length))
    for (const item of chosen) {
      const distractors = pickN(hanziPool.filter((c) => c !== item.ch), rnd, 6)
      out.push({
        subject: 'chinese',
        type: '看拼音选字',
        prompt: `“${item.py}” 是哪个字的读音？`,
        answer: item.ch,
        options: makeOptions(item.ch, rnd, distractors),
      })
    }
  }
  if (out.length < count) {
    const words = [...new Set(cur.dictation || [])].filter((w) => typeof w === 'string' && w.length >= 1)
    const chosen = pickN(words, rnd, count - out.length)
    for (const word of chosen) {
      const distractors = pickN(words.filter((w) => w !== word), rnd, 6)
      out.push({
        subject: 'chinese',
        type: '听写易错词',
        prompt: `“${word}” 的正确写法是？`,
        answer: word,
        options: makeOptions(word, rnd, distractors),
      })
    }
  }
  return out
}

function genEnglishQuestions(cur, rnd, count = 3) {
  const words = (cur.english || []).filter((w) => w && w.word && w.cn)
  if (words.length < 2) return []
  const chosen = pickN(words, rnd, Math.min(count, words.length))
  const label = (x) => `${x.emoji || '🌟'} ${x.cn}`
  return chosen.map((w) => {
    const answer = label(w)
    const distractors = words.filter((x) => x.word !== w.word).map(label)
    return {
      subject: 'english',
      type: '英语单词',
      prompt: `“${w.word}” 的中文意思是？`,
      answer,
      options: makeOptions(answer, rnd, distractors),
    }
  })
}

/** 本地生成每日一练（与后端 content-pipeline 的规则保持一致，但各自独立可用） */
export function buildDailyQuestionsLocal(cur, dateStr, termId = 'g1_s1') {
  const rnd = mulberry32(hashSeed(`daily:${dateStr}:${termId}`))
  const questions = [
    ...Array.from({ length: 4 }, () => genMathQuestion(termId, rnd, cur?.capabilities?.math)),
    ...genChineseQuestions(cur || {}, rnd, 3),
    ...genEnglishQuestions(cur || {}, rnd, 3),
  ]
  return questions.map((q, i) => ({ id: `q${i + 1}`, ...q }))
}

// -------------------------------------------------------------------------
// 错题变式题
// -------------------------------------------------------------------------
function isChinese(ch) {
  return /[\u4e00-\u9fa5]/.test(ch || '')
}

function variantMath(item, rnd) {
  const m = /(\d+)\s*([+\-×x*÷/])\s*(\d+)/.exec(item.prompt || '')
  if (!m) return null
  let op = m[2] === 'x' || m[2] === '*' ? '×' : m[2] === '/' ? '÷' : m[2]
  const origA = Number(m[1])
  const origB = Number(m[3])
  let a, b
  let guard = 0
  do {
    if (op === '×') {
      a = randInt(rnd, 2, 9)
      b = randInt(rnd, 2, 9)
    } else if (op === '÷') {
      b = randInt(rnd, 2, 9)
      const q = randInt(rnd, 2, 9)
      a = b * q
    } else {
      const max = Math.max(20, origA, origB) >= 50 ? 100 : 20
      if (op === '+') {
        a = randInt(rnd, 1, max - 1)
        b = randInt(rnd, 1, max - a)
      } else {
        a = randInt(rnd, 2, max)
        b = randInt(rnd, 1, a)
      }
    }
    guard++
  } while (guard < 20 && a === origA && b === origB)
  const ans = op === '×' ? a * b : op === '÷' ? Math.round(a / b) : op === '+' ? a + b : a - b
  const pool = []
  for (let d = -6; d <= 6; d++) {
    if (d !== 0 && ans + d >= 0) pool.push(ans + d)
  }
  return {
    subject: 'math',
    type: '数学变式题',
    prompt: `${a} ${op} ${b} = ?`,
    answer: String(ans),
    options: makeOptions(String(ans), rnd, pool),
  }
}

function variantEnglish(item, cur, rnd) {
  const m = /["“]([^"”]+)["”]/.exec(item.prompt || '')
  const word = m?.[1]?.trim().toLowerCase()
  const words = (cur.english || []).filter((w) => w && w.word && w.cn)
  const target = word ? words.find((w) => String(w.word).toLowerCase() === word) : null
  if (!target || words.length < 2) return null
  const label = (x) => `${x.emoji || '🌟'} ${x.cn}`
  const answer = label(target)
  const distractors = words.filter((x) => x.word !== target.word).map(label)
  return {
    subject: 'english',
    type: '英语变式题',
    prompt: `“${target.word}” 的中文意思是？`,
    answer,
    options: makeOptions(answer, rnd, distractors),
  }
}

function variantChinese(item, cur, rnd) {
  if (item.type === '语文听写') {
    const m = /“([^”]+)”/.exec(item.prompt || '')
    const word = m?.[1] || item.answer
    const words = [...new Set([...(cur.dictation || []), word])].filter((w) => typeof w === 'string' && w)
    if (words.length >= 2) {
      const distractors = words.filter((w) => w !== word)
      return {
        subject: 'chinese',
        type: '听写变式题',
        prompt: `“${word}” 的正确写法是？`,
        answer: word,
        options: makeOptions(word, rnd, distractors),
      }
    }
  }
  // 识字类：沿用原题但打乱选项，保证仍然可练
  if (Array.isArray(item.options) && item.options.length >= 2 && item.answer) {
    return {
      subject: 'chinese',
      type: `${item.type || '语文'} · 再练`,
      prompt: item.prompt,
      answer: item.answer,
      options: shuffle([...new Set([item.answer, ...item.options])], rnd).slice(0, 4),
    }
  }
  return null
}

/**
 * 根据错题列表生成变式题（最多 limit 题）
 * @param {Array} wrongQuestions store.profile.wrongQuestions
 * @param {Object} cur 当前学段题库（扁平结构）
 * @param {number} limit
 */
export function buildReviewQuestions(wrongQuestions = [], cur = {}, limit = 5, dateStr = '') {
  const today = dateStr || new Date().toISOString().slice(0, 10)
  const rnd = mulberry32(hashSeed(`review:${today}:${wrongQuestions.length}`))
  const list = Array.isArray(wrongQuestions) ? wrongQuestions : []
  const due = list.filter((q) => {
    const rv = q.review || {}
    if (rv.mastered) return false
    return !rv.dueDate || rv.dueDate <= today
  })
  const source = due.length ? due : list.filter((q) => !q.review?.mastered)
  const chosen = pickN(source, rnd, Math.min(limit, source.length))
  const out = []
  for (const item of chosen) {
    let q = null
    const subject = item.subject || (String(item.type || '').includes('数学') ? 'math' : String(item.type || '').includes('英语') ? 'english' : 'chinese')
    if (subject === 'math') q = variantMath(item, rnd)
    else if (subject === 'english') q = variantEnglish(item, cur, rnd)
    else q = variantChinese(item, cur, rnd)
    if (!q && Array.isArray(item.options) && item.options.length >= 2) {
      q = {
        subject,
        type: `${item.type || '错题'} · 再练`,
        prompt: item.prompt,
        answer: item.answer,
        options: shuffle([...new Set([item.answer, ...item.options])], rnd).slice(0, 4),
      }
    }
    if (!q) continue
    out.push({ id: `rv-${item.id}`, wrongId: item.id, sourcePrompt: item.prompt, ...q })
  }
  return out
}

export function countDueWrong(wrongQuestions = [], dateStr = '') {
  const today = dateStr || new Date().toISOString().slice(0, 10)
  return (wrongQuestions || []).filter((q) => {
    const rv = q.review || {}
    if (rv.mastered) return false
    return !rv.dueDate || rv.dueDate <= today
  }).length
}

export function addDaysStr(dateStr, n) {
  const d = new Date(`${dateStr}T00:00:00`)
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
```

## File: utils/game.js
```javascript
// =========================================================================
// 游戏化辅助：连续打卡、宠物成长、徽章体系、每日任务定义
// 纯函数，不依赖 Vue / store，便于在任意模块复用
// =========================================================================

export function gameDateStr(d = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** 连续学习天数：从今天（或昨天，若今天还没学）往前数连续打卡的日期 */
export function calcStreak(historyDates = [], today = gameDateStr()) {
  const set = new Set(Array.isArray(historyDates) ? historyDates : [])
  const d = new Date(`${today}T00:00:00`)
  if (!set.has(today)) d.setDate(d.getDate() - 1)
  let count = 0
  let guard = 0
  while (guard++ < 400) {
    const key = gameDateStr(d)
    if (!set.has(key)) break
    count++
    d.setDate(d.getDate() - 1)
  }
  return count
}

// -------------------------------------------------------------------------
// 宠物「小步龙」：委托至 petEngine.js（保留旧导出名兼容全部调用方）
// -------------------------------------------------------------------------
import { PET_STAGE_CONFIGS, buildPetView } from './petEngine.js'
export const PET_STAGES = PET_STAGE_CONFIGS

export function petInfo(expOrState = 0) {
  if (expOrState && typeof expOrState === 'object') {
    return buildPetView(expOrState)
  }
  return buildPetView({ totalExp: Number(expOrState) || 0 })
}

// -------------------------------------------------------------------------
// 徽章体系
// -------------------------------------------------------------------------
export const BADGES = [
  { id: 'first_day', name: '启程之星', icon: '🌟', desc: '完成第一次学习' },
  { id: 'daily_first', name: '每日一练达人', icon: '🎯', desc: '完成一次每日一练' },
  { id: 'streak3', name: '坚持三天', icon: '🔥', desc: '连续学习 3 天' },
  { id: 'streak7', name: '一周打卡王', icon: '🏆', desc: '连续学习 7 天' },
  { id: 'daily_5', name: '小试牛刀', icon: '📅', desc: '累计完成 5 次每日一练' },
  { id: 'monster_5', name: '怪兽克星', icon: '⚔️', desc: '累计消灭 5 只错题怪兽' },
  { id: 'review_master', name: '复习小能手', icon: '🧠', desc: '完成 10 次错题复习' },
  { id: 'stars_100', name: '星星收藏家', icon: '💎', desc: '累计获得 100 颗星' },
  { id: 'pet_lv3', name: '宠物好朋友', icon: '🦕', desc: '把宠物养到 3 级' },
  { id: 'challenge_1', name: '初露锋芒', icon: '🎮', desc: '在闯关乐园通过第 1 关' },
  { id: 'challenge_10', name: '闯关小达人', icon: '🚩', desc: '累计通过 10 个闯关关卡' },
]

export function hasBadge(profile, badgeId) {
  const list = profile?.badges
  if (!Array.isArray(list)) return false
  return list.some((b) => (typeof b === 'string' ? b === badgeId : b?.id === badgeId))
}

function badgeSatisfied(id, profile, streak) {
  const c = profile?.counters || {}
  const stats = profile?.stats || {}
  const totalAnswered = (stats.math?.total || 0) + (stats.chinese?.total || 0) + (stats.english?.total || 0)
  switch (id) {
    case 'first_day':
      return totalAnswered > 0 || (c.practiceDone || 0) > 0 || (profile?.historyDates || []).length > 0
    case 'daily_first':
      return (c.practiceDone || 0) >= 1
    case 'streak3':
      return streak >= 3
    case 'streak7':
      return streak >= 7
    case 'daily_5':
      return (c.practiceDone || 0) >= 5
    case 'monster_5':
      return (c.monsters || 0) >= 5
    case 'review_master':
      return (c.reviews || 0) >= 10
    case 'stars_100':
      return (c.totalStars || 0) >= 100
    case 'pet_lv3':
      return petInfo(profile?.pet || {}).level >= 3
    case 'challenge_1': {
      const cleared = Object.values(profile?.challengeProgress || {}).filter((v) => (v?.stars || 0) >= 1).length
      return cleared >= 1
    }
    case 'challenge_10': {
      const cleared = Object.values(profile?.challengeProgress || {}).filter((v) => (v?.stars || 0) >= 1).length
      return cleared >= 10
    }
    default:
      return false
  }
}

/** 返回当前已满足条件但尚未拥有的徽章定义列表 */
export function newlyEarnedBadges(profile, streak) {
  const out = []
  for (const b of BADGES) {
    if (hasBadge(profile, b.id)) continue
    if (badgeSatisfied(b.id, profile, streak)) out.push(b)
  }
  return out
}

// -------------------------------------------------------------------------
// 每日任务定义（进度计算在 store 中完成）
// -------------------------------------------------------------------------
export const DAILY_QUESTS = [
  { id: 'practice', name: '完成今日一练', desc: '做完每日一练全部题目', icon: '🎯', reward: 5, target: 1 },
  { id: 'right10', name: '今日答对 10 题', desc: '任何模块答对都计数', icon: '✅', reward: 5, target: 10 },
  { id: 'monster', name: '消灭 1 只错题怪兽', desc: '去成长宝库打败一只错题怪兽', icon: '⚔️', reward: 5, target: 1 },
]
```

## File: utils/kvStore.js
```javascript
// =========================================================================
// 轻量 IndexedDB KV 存储：用于存放较大体积的远端题库与内容包缓存，
// 避免撑爆 localStorage 5MB 配额；无 IndexedDB 环境自动回退 localStorage
// =========================================================================
const DB_NAME = 'xiaobu-kv-cache'
const STORE_NAME = 'kv'
const DB_VERSION = 1

let dbPromise = null

function openDb() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME)
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => {
        dbPromise = null
        resolve(null)
      }
    } catch {
      dbPromise = null
      resolve(null)
    }
  })
  return dbPromise
}

export async function kvGet(key) {
  const db = await openDb()
  if (db) {
    try {
      return await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly')
        const req = tx.objectStore(STORE_NAME).get(key)
        req.onsuccess = () => resolve(req.result ?? null)
        req.onerror = () => resolve(null)
      })
    } catch {}
  }
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export async function kvSet(key, value) {
  const db = await openDb()
  if (db) {
    try {
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite')
        tx.objectStore(STORE_NAME).put(value, key)
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error)
      })
      return true
    } catch {}
  }
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export async function kvRemove(key) {
  const db = await openDb()
  if (db) {
    try {
      await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite')
        tx.objectStore(STORE_NAME).delete(key)
        tx.oncomplete = () => resolve()
        tx.onerror = () => resolve()
      })
    } catch {}
  }
  try {
    localStorage.removeItem(key)
  } catch {}
}
```

## File: utils/mathPaper.js
```javascript
// =========================================================================
// 一年级数学（人教版上册）平板交互试卷：生成器、校验器与判分引擎（纯 JS）
// - 按知识主题/单元解耦，支持专项练习与期中/期末综合模拟卷
// - 所有算式经过防超纲校验（无负数、中间结果不越界、被减数 >= 减数）
// - 3D 积木矩阵严格遵守重力规则（上层下方必有支撑）
// - 加法交换律等等价解法通过 validSets 全量兼容，避免误判
// =========================================================================

export const PAPER_UNITS = [
  { id: 'u1', unit: 1, icon: '🍎', title: '准备课', desc: '数一数、比多少、画一画', color: 'rose' },
  { id: 'u2', unit: 2, icon: '🧸', title: '位置', desc: '上下前后、左右站位', color: 'amber' },
  { id: 'u3', unit: 3, icon: '✋', title: '1~5的认识', desc: '比大小、第几、分与合、看图列式', color: 'emerald' },
  { id: 'u4', unit: 4, icon: '🧊', title: '认识图形', desc: '立体图形分类、3D 积木计数', color: 'cyan' },
  { id: 'u5', unit: 5, icon: '🚩', title: '6~10加减法', desc: '连加连减、划掉减法、凑十连线', color: 'sky' },
  { id: 'u6', unit: 6, icon: '🧮', title: '11~20认识', desc: '计数器拨珠、数的组成、排队之间', color: 'indigo' },
  { id: 'u7', unit: 7, icon: '⏰', title: '认识钟表', desc: '整时、快几时、刚过、再过1小时', color: 'violet' },
  { id: 'u8', unit: 8, icon: '💡', title: '20以内进位加', desc: '凑十法分步填空、图文应用题', color: 'orange' },
]

export const PAPER_MODES = [
  { id: 'midterm', icon: '📘', title: '期中模拟卷', desc: '覆盖第 1~5 单元（10 题）', units: [1, 2, 3, 4, 5], count: 10 },
  { id: 'final', icon: '🏆', title: '期末模拟卷', desc: '覆盖第 1~8 单元（16 题）', units: [1, 2, 3, 4, 5, 6, 7, 8], count: 16 },
]

const ASSETS = [
  { id: 'apple', name: '苹果', unit: '个' },
  { id: 'peach', name: '桃子', unit: '个' },
  { id: 'duck', name: '小鸭', unit: '只' },
  { id: 'pencil', name: '铅笔', unit: '支' },
  { id: 'star', name: '星星', unit: '颗' },
  { id: 'ball', name: '篮球', unit: '个' },
]

const ANIMALS = [
  { id: 'cat', name: '小猫', emoji: '🐱' },
  { id: 'dog', name: '小狗', emoji: '🐶' },
  { id: 'rabbit', name: '小兔', emoji: '🐰' },
  { id: 'duck', name: '小鸭', emoji: '🦆' },
  { id: 'panda', name: '熊猫', emoji: '🐼' },
  { id: 'bird', name: '小鸟', emoji: '🐦' },
  { id: 'bear', name: '小熊', emoji: '🐻' },
  { id: 'fox', name: '狐狸', emoji: '🦊' },
  { id: 'frog', name: '青蛙', emoji: '🐸' },
]

const SHAPE_DEFS = [
  { id: 'cuboid', name: '长方体' },
  { id: 'cube', name: '正方体' },
  { id: 'cylinder', name: '圆柱' },
  { id: 'ball', name: '球' },
]

function randInt(min, max, rng = Math.random) {
  return min + Math.floor(rng() * (max - min + 1))
}

function pick(arr, rng = Math.random) {
  return arr[randInt(0, arr.length - 1, rng)]
}

function shuffle(arr, rng = Math.random) {
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

function uniqueId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

// =========================================================================
// 校验工具（可供单元测试与生成器内部共同调用）
// =========================================================================

/** 校验连加连减/加减混合步骤是否全程在 [min, max] 内（无负数、不超纲） */
export function isValidStepSequence(start, steps, min = 0, max = 20) {
  if (start < min || start > max) return false
  let cur = start
  for (const s of steps) {
    if (s.op === '+') cur += s.n
    else if (s.op === '-') cur -= s.n
    else return false
    if (cur < min || cur > max) return false
  }
  return true
}

/** 校验 3D 积木矩阵是否遵守重力规则（上层下方必须有支撑） */
export function isValidCubeGrid(grid) {
  if (!Array.isArray(grid) || !grid.length) return false
  const height = grid.length
  const rows = grid[0].length
  const cols = grid[0][0].length
  for (let z = 0; z < height; z++) {
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const v = grid[z]?.[y]?.[x]
        if (v !== 0 && v !== 1) return false
        if (v === 1 && z > 0 && grid[z - 1]?.[y]?.[x] !== 1) return false
      }
    }
  }
  return true
}

export function sumCubeGrid(grid) {
  let total = 0
  for (const layer of grid) {
    for (const row of layer) {
      for (const cell of row) total += cell ? 1 : 0
    }
  }
  return total
}

/** 检查是否存在至少 1 块被上层压住的底层积木 */
export function hasHiddenBaseCube(grid) {
  if (!Array.isArray(grid) || grid.length < 2) return false
  for (let z = 1; z < grid.length; z++) {
    for (let y = 0; y < grid[z].length; y++) {
      for (let x = 0; x < grid[z][y].length; x++) {
        if (grid[z][y][x] === 1 && grid[z - 1]?.[y]?.[x] === 1) return true
      }
    }
  }
  return false
}

/** 规范化比较答案槽位数组 */
function normalizeToken(val) {
  const s = String(val ?? '').trim()
  if (s === '＞') return '>'
  if (s === '＜') return '<'
  if (s === '＝') return '='
  if (s === '＋') return '+'
  if (s === '－' || s === '−') return '-'
  return s
}

// =========================================================================
// 各单元题目生成器
// =========================================================================

// U1: 数一数选数
function genU1CountMatch(rng) {
  const asset = pick(ASSETS, rng)
  const count = randInt(3, 10, rng)
  const opts = new Set([count])
  while (opts.size < 4) {
    const cand = Math.max(1, Math.min(10, count + randInt(-3, 3, rng)))
    opts.add(cand)
  }
  const options = shuffle([...opts], rng).map((n) => ({ value: String(n), label: `${n}` }))
  return {
    id: uniqueId('u1_cnt'),
    unit: 1,
    type: 'count_match',
    score: 10,
    title: `数一数，图里有多少个${asset.name}？`,
    ttsText: `数一数，图里有多少${asset.unit}${asset.name}？`,
    visual: {
      component: 'BraceEquationSVG',
      props: {
        asset: asset.id,
        mode: 'count_only',
        leftCount: count,
        rightCount: 0,
        bracePosition: 'none',
      },
    },
    interaction: {
      kind: 'choice',
      options,
    },
    answer: {
      validSets: [[String(count)]],
    },
    explanation: `按顺序一个一个地数，一共有 ${count} ${asset.unit}${asset.name}。`,
  }
}

// U1: 画一画（按要求添/减图形）
function genU1DrawCount(rng) {
  const shape = rng() > 0.5 ? 'circle' : 'triangle'
  const shapeName = shape === 'circle' ? '○' : '△'
  const shapeRead = shape === 'circle' ? '圆圈' : '三角形'
  const baseCount = randInt(2, 6, rng)
  const more = rng() > 0.4
  const delta = randInt(1, 3, rng)
  const target = more ? baseCount + delta : Math.max(1, baseCount - delta)
  const relation = more ? `多 ${delta} 个` : `少 ${baseCount - target} 个`
  return {
    id: uniqueId('u1_draw'),
    unit: 1,
    type: 'draw_count',
    score: 10,
    title: `画一画：${shapeName} 比苹果${relation}`,
    ttsText: `看一看左边有${baseCount}个苹果，请你画${shapeRead}，要比苹果${relation}。`,
    visual: {
      component: 'CompareRowSVG',
      props: {
        topAsset: 'apple',
        topCount: baseCount,
        bottomShape: shape,
        mode: 'draw',
      },
    },
    interaction: {
      kind: 'draw_count',
      shape,
      initialCount: 1,
      min: 0,
      max: 12,
    },
    answer: {
      validSets: [[String(target)]],
    },
    explanation: `苹果有 ${baseCount} 个，${shapeRead}比苹果${relation}，所以要画 ${target} 个${shapeRead}。`,
  }
}

// U1: 一一对应比多少
function genU1CompareQty(rng) {
  const a1 = pick(ASSETS, rng)
  let a2 = pick(ASSETS, rng)
  while (a2.id === a1.id) a2 = pick(ASSETS, rng)
  const c1 = randInt(2, 7, rng)
  let c2 = randInt(2, 7, rng)
  if (rng() > 0.25 && c1 === c2) c2 = c1 < 7 ? c1 + 1 : c1 - 1
  const correct = c1 > c2 ? a1.name : c2 > c1 ? a2.name : '同样多'
  return {
    id: uniqueId('u1_cmp'),
    unit: 1,
    type: 'compare_qty',
    score: 10,
    title: '比一比，谁多谁少？',
    ttsText: `比一比，上面的${a1.name}和下面的${a2.name}，哪个多，还是同样多？`,
    visual: {
      component: 'CompareRowSVG',
      props: {
        topAsset: a1.id,
        topCount: c1,
        bottomAsset: a2.id,
        bottomCount: c2,
        mode: 'compare',
      },
    },
    interaction: {
      kind: 'choice',
      options: [
        { value: a1.name, label: `${a1.name}多` },
        { value: a2.name, label: `${a2.name}多` },
        { value: '同样多', label: '同样多' },
      ],
    },
    answer: {
      validSets: [[correct]],
    },
    explanation: `${a1.name}有 ${c1} ${a1.unit}，${a2.name}有 ${c2} ${a2.unit}，一一对应后可知：${correct === '同样多' ? '一样多' : `${correct}多`}。`,
  }
}

// U2: 2D 储物柜/动物站位（3×3，统一观察者视角）
function genU2PositionGrid(rng) {
  const items = shuffle(ANIMALS, rng).slice(0, 9)
  const grid = [
    items.slice(0, 3),
    items.slice(3, 6),
    items.slice(6, 9),
  ]
  const dirs = [
    { key: 'left', dr: 0, dc: -1, label: '左边' },
    { key: 'right', dr: 0, dc: 1, label: '右边' },
    { key: 'up', dr: -1, dc: 0, label: '上面' },
    { key: 'down', dr: 1, dc: 0, label: '下面' },
  ]
  // 选取一个中间或有邻居的基准格
  const dir = pick(dirs, rng)
  const candidates = []
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const nr = r + dir.dr
      const nc = c + dir.dc
      if (nr >= 0 && nr < 3 && nc >= 0 && nc < 3) {
        candidates.push({ r, c, nr, nc })
      }
    }
  }
  const chosen = pick(candidates, rng)
  const base = grid[chosen.r][chosen.c]
  const target = grid[chosen.nr][chosen.nc]
  const distractors = shuffle(items.filter((it) => it.id !== target.id && it.id !== base.id), rng).slice(0, 3)
  const options = shuffle([target, ...distractors], rng).map((it) => ({
    value: it.id,
    label: `${it.emoji} ${it.name}`,
  }))
  return {
    id: uniqueId('u2_pos'),
    unit: 2,
    type: 'position_grid',
    score: 10,
    title: `（按看图方向）${base.name}的${dir.label}是谁？`,
    ttsText: `按你看图的方向，找到${base.name}，它的${dir.label}住着谁？`,
    visual: {
      component: 'PositionGridSVG',
      props: { grid, highlightPos: { r: chosen.r, c: chosen.c } },
    },
    interaction: {
      kind: 'choice',
      options,
    },
    answer: {
      validSets: [[target.id]],
    },
    explanation: `先找到高亮的${base.name}（第 ${chosen.r + 1} 行第 ${chosen.c + 1} 列），它的${dir.label}是${target.name}。`,
  }
}

// U2: 1D 排队前后
function genU2QueueOrder(rng) {
  const line = shuffle(ANIMALS, rng)
  const idx = randInt(1, 2, rng)
  const askFront = rng() > 0.5
  const target = askFront ? line[idx - 1] : line[idx + 1]
  return {
    id: uniqueId('u2_q'),
    unit: 2,
    type: 'queue_order',
    score: 10,
    title: `队伍从左往右排，${line[idx].name}的${askFront ? '前面' : '后面'}是谁？`,
    ttsText: `小动物们从左往右排成一队，最左边是第一，${line[idx].name}的${askFront ? '前面' : '后面'}是谁？`,
    visual: {
      component: 'QueueStripSVG',
      props: {
        mode: 'order',
        line,
        highlightIdx: idx,
      },
    },
    interaction: {
      kind: 'choice',
      options: line.map((it) => ({ value: it.id, label: `${it.emoji} ${it.name}` })),
    },
    answer: {
      validSets: [[target.id]],
    },
    explanation: `最左边是队伍前面，所以${line[idx].name}的${askFront ? '前面' : '后面'}是${target.name}。`,
  }
}

// U3: 0~5 比大小（> < =）
function genU3CompareNum(rng) {
  const a = randInt(0, 5, rng)
  const b = randInt(0, 5, rng)
  const sym = a > b ? '>' : a < b ? '<' : '='
  return {
    id: uniqueId('u3_cmp'),
    unit: 3,
    type: 'compare_num',
    score: 10,
    title: '比大小，填入 >、< 或 =',
    ttsText: `比一比，${a}和${b}谁大谁小？请在中间填大于、小于或等于。`,
    visual: null,
    interaction: {
      kind: 'slots',
      keyboardType: 'compare',
      slots: [
        { id: 'n1', slotType: 'number', fixedValue: String(a) },
        { id: 'op', slotType: 'operator' },
        { id: 'n2', slotType: 'number', fixedValue: String(b) },
      ],
    },
    answer: {
      validSets: [[String(a), sym, String(b)]],
    },
    explanation: a === b ? `${a} 和 ${b} 一样大，填 = 。` : `${a} ${a > b ? '大于' : '小于'} ${b}，填 ${sym} 。`,
  }
}

// U3: 几和第几（涂一涂）
function genU3Ordinal(rng) {
  const total = 5
  const pos = randInt(1, total, rng)
  const fromLeft = rng() > 0.35
  return {
    id: uniqueId('u3_ord'),
    unit: 3,
    type: 'paint_ordinal',
    score: 10,
    title: `从${fromLeft ? '左' : '右'}边数，把第 ${pos} 颗星星涂上颜色`,
    ttsText: `请你从${fromLeft ? '左' : '右'}边开始数，点一点第${pos}颗星星，把它涂上颜色。`,
    visual: null,
    interaction: {
      kind: 'paint_ordinal',
      asset: 'star',
      count: total,
      direction: fromLeft ? 'left' : 'right',
      maxSelect: 1,
    },
    answer: {
      validSets: [[String(fromLeft ? pos - 1 : total - pos)]],
    },
    explanation: `从${fromLeft ? '左' : '右'}边往${fromLeft ? '右' : '左'}边数：第 1、第 2……第 ${pos} 颗只有一个，点中它就好啦！`,
  }
}

// U3: 0~5 分与合（三节点 NumberBondSVG）
function genU3NumberBond(rng) {
  const whole = randInt(2, 5, rng)
  const left = randInt(1, whole - 1, rng)
  const right = whole - left
  const blankPos = pick(['whole', 'left', 'right'], rng)
  const answer = blankPos === 'whole' ? whole : blankPos === 'left' ? left : right
  return {
    id: uniqueId('u3_bond'),
    unit: 3,
    type: 'number_bond',
    score: 10,
    title: '分与合，填出空缺的数',
    ttsText:
      blankPos === 'whole'
        ? `${left}和${right}合起来是几？`
        : `${whole}可以分成${blankPos === 'left' ? `几和${right}` : `${left}和几`}？`,
    visual: {
      component: 'NumberBondSVG',
      props: {
        variant: 'tri',
        whole,
        left,
        right,
        blankPos,
      },
    },
    interaction: {
      kind: 'slots',
      keyboardType: 'digits',
      slots: [{ id: 's1', slotType: 'number' }],
    },
    answer: {
      validSets: [[String(answer)]],
    },
    explanation: `${whole} 可以分成 ${left} 和 ${right}，${left} 和 ${right} 合起来是 ${whole}。`,
  }
}

// U3/U5: 大括号看图列式
function genBraceEquation(rng, unit = 3) {
  const asset = pick(ASSETS, rng)
  const maxSum = unit === 3 ? 5 : 10
  const mode = unit === 3 ? (rng() > 0.35 ? 'add_total' : 'sub_cross') : pick(['add_total', 'sub_part', 'sub_cross'], rng)
  const total = randInt(unit === 3 ? 2 : 5, maxSum, rng)
  const leftCount = randInt(1, total - 1, rng)
  const rightCount = total - leftCount

  if (mode === 'add_total') {
    return {
      id: uniqueId(`u${unit}_brace_add`),
      unit,
      type: 'equation_fill',
      score: 10,
      title: '看图列式计算',
      ttsText: `看图列式计算，左边有${leftCount}${asset.unit}${asset.name}，右边有${rightCount}${asset.unit}${asset.name}，合起来一共有多少${asset.unit}？`,
      visual: {
        component: 'BraceEquationSVG',
        props: {
          asset: asset.id,
          mode: 'add_total',
          leftCount,
          rightCount,
          bracePosition: 'bottom',
          totalLabel: `?${asset.unit}`,
        },
      },
      interaction: {
        kind: 'slots',
        keyboardType: 'math_full',
        slots: [
          { id: 's1', slotType: 'number' },
          { id: 's2', slotType: 'operator' },
          { id: 's3', slotType: 'number' },
          { id: 's4', slotType: 'equals', fixedValue: '=' },
          { id: 's5', slotType: 'number' },
        ],
        unitSuffix: asset.unit,
      },
      answer: {
        validSets: [
          [String(leftCount), '+', String(rightCount), '=', String(total)],
          [String(rightCount), '+', String(leftCount), '=', String(total)],
        ],
      },
      explanation: `大括号在下面表示求总数，把两部分合起来用加法：${leftCount} + ${rightCount} = ${total}（${asset.unit}）。`,
    }
  }

  if (mode === 'sub_part') {
    return {
      id: uniqueId(`u${unit}_brace_part`),
      unit,
      type: 'equation_fill',
      score: 10,
      title: '看图列式计算（求部分）',
      ttsText: `一共有${total}${asset.unit}${asset.name}，左边有${leftCount}${asset.unit}，右边篮子里有几${asset.unit}？`,
      visual: {
        component: 'BraceEquationSVG',
        props: {
          asset: asset.id,
          mode: 'sub_part',
          leftCount,
          rightCount,
          bracePosition: 'bottom',
          totalLabel: `${total}${asset.unit}`,
          rightLabel: `?${asset.unit}`,
        },
      },
      interaction: {
        kind: 'slots',
        keyboardType: 'math_full',
        slots: [
          { id: 's1', slotType: 'number' },
          { id: 's2', slotType: 'operator' },
          { id: 's3', slotType: 'number' },
          { id: 's4', slotType: 'equals', fixedValue: '=' },
          { id: 's5', slotType: 'number' },
        ],
        unitSuffix: asset.unit,
      },
      answer: {
        validSets: [[String(total), '-', String(leftCount), '=', String(rightCount)]],
      },
      explanation: `知道总数是 ${total}，去掉左边的 ${leftCount}，求右边部分用减法：${total} - ${leftCount} = ${rightCount}（${asset.unit}）。`,
    }
  }

  // sub_cross 划掉减法
  return {
    id: uniqueId(`u${unit}_brace_cross`),
    unit,
    type: 'equation_fill',
    score: 10,
    title: '看图列式计算（划掉表示去掉）',
    ttsText: `原来有${total}${asset.unit}${asset.name}，划掉了${rightCount}${asset.unit}，还剩几${asset.unit}？`,
    visual: {
      component: 'BraceEquationSVG',
      props: {
        asset: asset.id,
        mode: 'sub_cross',
        leftCount,
        rightCount,
        bracePosition: 'none',
      },
    },
    interaction: {
      kind: 'slots',
      keyboardType: 'math_full',
      slots: [
        { id: 's1', slotType: 'number' },
        { id: 's2', slotType: 'operator' },
        { id: 's3', slotType: 'number' },
        { id: 's4', slotType: 'equals', fixedValue: '=' },
        { id: 's5', slotType: 'number' },
      ],
      unitSuffix: asset.unit,
    },
    answer: {
      validSets: [[String(total), '-', String(rightCount), '=', String(leftCount)]],
    },
    explanation: `原来一共有 ${total} ${asset.unit}，斜线划掉 ${rightCount} ${asset.unit}表示去掉，用减法：${total} - ${rightCount} = ${leftCount}（${asset.unit}）。`,
  }
}

// U4: 立体图形分类计数
function genU4ShapeClassify(rng) {
  const counts = {
    cuboid: randInt(1, 3, rng),
    cube: randInt(1, 3, rng),
    cylinder: randInt(1, 3, rng),
    ball: randInt(1, 3, rng),
  }
  const shapes = shuffle(
    SHAPE_DEFS.flatMap((s) => Array.from({ length: counts[s.id] }, () => s.id)),
    rng,
  )
  const target = pick(SHAPE_DEFS, rng)
  const ans = counts[target.id]
  return {
    id: uniqueId('u4_shape'),
    unit: 4,
    type: 'shape_classify',
    score: 10,
    title: `数一数，图中有几个${target.name}？`,
    ttsText: `看一看这些积木图形，数一数一共有几个${target.name}？`,
    visual: {
      component: 'ShapeGroupSVG',
      props: { shapes },
    },
    interaction: {
      kind: 'choice',
      options: [1, 2, 3, 4].map((n) => ({ value: String(n), label: `${n} 个` })),
    },
    answer: {
      validSets: [[String(ans)]],
    },
    explanation: `仔细辨认形状，图中的${target.name}一共有 ${ans} 个。`,
  }
}

// U4: 3D 等轴测积木计数（严格重力校验 + 4~9 块 + 至少 1 块被压住的底层块）
function genU4IsometricCubes(rng) {
  const size = 2
  const maxH = 2
  let grid = null
  for (let tries = 0; tries < 50; tries++) {
    const g = Array.from({ length: maxH }, () =>
      Array.from({ length: size }, () => Array.from({ length: size }, () => 0)),
    )
    // 随机填充底层 3~4 块
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        g[0][y][x] = 1
      }
    }
    if (rng() > 0.35) g[0][1][1] = 0 // 前角偶尔留空，增加立体变化
    // 上层在有支撑处放置 1~3 块，确保有被压住的底层积木
    const supportCoords = []
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (g[0][y][x] === 1) supportCoords.push([y, x])
      }
    }
    const upperCount = randInt(1, Math.min(3, supportCoords.length), rng)
    for (const [y, x] of shuffle(supportCoords, rng).slice(0, upperCount)) {
      g[1][y][x] = 1
    }
    const total = sumCubeGrid(g)
    if (total >= 4 && total <= 9 && isValidCubeGrid(g) && hasHiddenBaseCube(g)) {
      grid = g
      break
    }
  }
  if (!grid) {
    grid = [
      [
        [1, 1],
        [1, 0],
      ],
      [
        [1, 0],
        [0, 0],
      ],
    ]
  }
  const ans = sumCubeGrid(grid)
  const l1 = grid[0].flat().reduce((a, b) => a + b, 0)
  const l2 = grid[1].flat().reduce((a, b) => a + b, 0)
  return {
    id: uniqueId('u4_cube3d'),
    unit: 4,
    type: 'isometric_cubes',
    score: 10,
    title: '数一数，一共有几个小正方体？',
    ttsText: '仔细观察积木，别忘了下面被挡住的小正方体，一共有几个？',
    visual: {
      component: 'IsometricCubesSVG',
      props: { grid },
    },
    interaction: {
      kind: 'slots',
      keyboardType: 'digits',
      slots: [{ id: 's1', slotType: 'number' }],
      unitSuffix: '个',
    },
    answer: {
      validSets: [[String(ans)]],
    },
    explanation: `分层来数最不容易漏：第 1 层（底层）有 ${l1} 个，第 2 层有 ${l2} 个，合起来一共 ${ans} 个。`,
  }
}

// U5: 6~10 口算 / 填未知数
function genU5Equation(rng) {
  const sum = randInt(6, 10, rng)
  const a = randInt(1, sum - 1, rng)
  const b = sum - a
  const fillUnknown = rng() > 0.45
  if (fillUnknown) {
    return {
      id: uniqueId('u5_eq'),
      unit: 5,
      type: 'equation_fill',
      score: 10,
      title: '填一填，括号里是几？',
      ttsText: `${a}加几等于${sum}？`,
      visual: null,
      interaction: {
        kind: 'slots',
        keyboardType: 'digits',
        slots: [
          { id: 's1', slotType: 'number', fixedValue: String(a) },
          { id: 's2', slotType: 'operator', fixedValue: '+' },
          { id: 's3', slotType: 'number' },
          { id: 's4', slotType: 'equals', fixedValue: '=' },
          { id: 's5', slotType: 'number', fixedValue: String(sum) },
        ],
      },
      answer: {
        validSets: [[String(a), '+', String(b), '=', String(sum)]],
      },
      explanation: `想 ${sum} 可以分成 ${a} 和几：${a} + ${b} = ${sum}。`,
    }
  }
  return {
    id: uniqueId('u5_sub'),
    unit: 5,
    type: 'equation_fill',
    score: 10,
    title: '算一算，填出得数',
    ttsText: `${sum}减${a}等于几？`,
    visual: null,
    interaction: {
      kind: 'slots',
      keyboardType: 'digits',
      slots: [
        { id: 's1', slotType: 'number', fixedValue: String(sum) },
        { id: 's2', slotType: 'operator', fixedValue: '-' },
        { id: 's3', slotType: 'number', fixedValue: String(a) },
        { id: 's4', slotType: 'equals', fixedValue: '=' },
        { id: 's5', slotType: 'number' },
      ],
    },
    answer: {
      validSets: [[String(sum), '-', String(a), '=', String(b)]],
    },
    explanation: `因为 ${a} + ${b} = ${sum}，所以 ${sum} - ${a} = ${b}。`,
  }
}

// U5: 连加连减 / 加减混合夺旗接力（全程 0~10）
function genU5ChainCalc(rng) {
  let start = 0
  let steps = []
  let attempts = 0
  while (attempts < 40) {
    attempts++
    start = randInt(2, 9, rng)
    const op1 = pick(['+', '-'], rng)
    const n1 = randInt(1, 4, rng)
    const op2 = pick(['+', '-'], rng)
    const n2 = randInt(1, 4, rng)
    steps = [
      { op: op1, n: n1 },
      { op: op2, n: n2 },
    ]
    if (isValidStepSequence(start, steps, 0, 10)) break
  }
  const mid = steps[0].op === '+' ? start + steps[0].n : start - steps[0].n
  const end = steps[1].op === '+' ? mid + steps[1].n : mid - steps[1].n
  const expr = `${start} ${steps[0].op} ${steps[0].n} ${steps[1].op} ${steps[1].n}`
  return {
    id: uniqueId('u5_chain'),
    unit: 5,
    type: 'chain_calc',
    score: 10,
    title: '夺旗接力算一算',
    ttsText: `从左往右一步一步算：${start}${steps[0].op === '+' ? '加' : '减'}${steps[0].n}，再${steps[1].op === '+' ? '加' : '减'}${steps[1].n}，等于几？`,
    visual: null,
    interaction: {
      kind: 'slots',
      keyboardType: 'digits',
      slots: [
        { id: 's1', slotType: 'number', fixedValue: String(start) },
        { id: 'op1', slotType: 'operator', fixedValue: steps[0].op },
        { id: 's2', slotType: 'number', fixedValue: String(steps[0].n) },
        { id: 'op2', slotType: 'operator', fixedValue: steps[1].op },
        { id: 's3', slotType: 'number', fixedValue: String(steps[1].n) },
        { id: 'eq', slotType: 'equals', fixedValue: '=' },
        { id: 'ans', slotType: 'number' },
      ],
    },
    answer: {
      validSets: [[String(start), steps[0].op, String(steps[0].n), steps[1].op, String(steps[1].n), '=', String(end)]],
    },
    explanation: `按从左到右的顺序计算：先算 ${start} ${steps[0].op} ${steps[0].n} = ${mid}，再算 ${mid} ${steps[1].op} ${steps[1].n} = ${end}。`,
    meta: { expr, mid, end },
  }
}

// U5: 找朋友（凑 10 连线）
function genU5MatchPairs(rng) {
  const leftNums = shuffle([1, 2, 3, 4, 6, 7, 8, 9], rng).slice(0, 3)
  const pairs = leftNums.map((n) => ({
    key: `p_${n}`,
    leftLabel: `${n}`,
    rightLabel: `${10 - n}`,
  }))
  const rightItems = shuffle(
    pairs.map((p) => ({ id: p.key, label: p.rightLabel })),
    rng,
  )
  return {
    id: uniqueId('u5_match'),
    unit: 5,
    type: 'match_pairs',
    score: 10,
    title: '找朋友连线：把合起来是 10 的数连在一起',
    ttsText: '找朋友，点左边一个数，再点右边一个数，把合起来等于10的两个好朋友连在一起。',
    visual: null,
    interaction: {
      kind: 'match_pairs',
      leftItems: pairs.map((p) => ({ id: p.key, label: p.leftLabel })),
      rightItems,
    },
    answer: {
      validSets: [pairs.map((p) => `${p.key}:${p.key}`)],
    },
    explanation: pairs.map((p) => `${p.leftLabel} + ${p.rightLabel} = 10`).join('；') + '。',
  }
}

// U6: 计数器看图写数 / 交互拨珠
function genU6Counter(rng) {
  const tens = rng() > 0.2 ? 1 : 2
  const ones = tens === 2 ? 0 : randInt(1, 9, rng)
  const num = tens * 10 + ones
  const isBuild = rng() > 0.5
  if (isBuild) {
    return {
      id: uniqueId('u6_cnt_build'),
      unit: 6,
      type: 'counter_build',
      score: 10,
      title: `在计数器上拨出 ${num}`,
      ttsText: `请你在计数器上点击十位和个位的按钮，拨出数字${num}。`,
      visual: null,
      interaction: {
        kind: 'counter_build',
        targetTens: tens,
        targetOnes: ones,
      },
      answer: {
        validSets: [[String(tens), String(ones)]],
      },
      explanation: `${num} 里面有 ${tens} 个十和 ${ones} 个一，所以十位拨 ${tens} 颗珠子，个位拨 ${ones} 颗珠子。`,
    }
  }
  return {
    id: uniqueId('u6_cnt_read'),
    unit: 6,
    type: 'counter_read',
    score: 10,
    title: '看计数器写出它表示的数',
    ttsText: `看一看计数器的十位和个位上有几颗珠子，写出它表示的数。`,
    visual: {
      component: 'CounterSVG',
      props: { tens, ones, interactive: false },
    },
    interaction: {
      kind: 'slots',
      keyboardType: 'digits',
      slots: [{ id: 's1', slotType: 'number' }],
    },
    answer: {
      validSets: [[String(num)]],
    },
    explanation: `十位有 ${tens} 颗珠子表示 ${tens * 10}，个位有 ${ones} 颗珠子表示 ${ones}，合起来是 ${num}。`,
  }
}

// U6: 数的组成（1个十和几个一）
function genU6PlaceValue(rng) {
  const ones = randInt(1, 9, rng)
  const num = 10 + ones
  return {
    id: uniqueId('u6_pv'),
    unit: 6,
    type: 'place_value',
    score: 10,
    title: `1 个十和 ${ones} 个一合起来是（  ）`,
    ttsText: `1个十和${ones}个一合起来是多少？`,
    visual: {
      component: 'CounterSVG',
      props: { tens: 1, ones, interactive: false },
    },
    interaction: {
      kind: 'slots',
      keyboardType: 'digits',
      slots: [{ id: 's1', slotType: 'number' }],
    },
    answer: {
      validSets: [[String(num)]],
    },
    explanation: `1 个十是 10，再加上 ${ones} 个一就是 ${num}。`,
  }
}

// U6: 排队之间问题（公式 b - a - 1）
function genU6BetweenQueue(rng) {
  const a = randInt(2, 6, rng)
  const gap = randInt(2, 5, rng)
  const b = a + gap + 1
  return {
    id: uniqueId('u6_between'),
    unit: 6,
    type: 'between_queue',
    score: 10,
    title: `排队时，小美排第 ${a}，小明排第 ${b}，他们之间有几人？`,
    ttsText: `小朋友们排队，小美排第${a}，小明排第${b}，不算他们两个人，他们之间有几人？`,
    visual: {
      component: 'QueueStripSVG',
      props: {
        mode: 'between',
        startPos: a,
        endPos: b,
      },
    },
    interaction: {
      kind: 'slots',
      keyboardType: 'digits',
      slots: [{ id: 's1', slotType: 'number' }],
      unitSuffix: '人',
    },
    answer: {
      validSets: [[String(gap)]],
    },
    explanation: `“之间”不包括小美和小明本人：从第 ${a} 数到第 ${b}，中间有 ${gap} 个小圆点（${b} - ${a} - 1 = ${gap}）。`,
  }
}

// U7: 认钟表（整时 / 快几时了 / 几时刚过）
function genU7ClockRead(rng) {
  const hour = randInt(1, 11, rng)
  const kind = pick(['exact', 'almost', 'past'], rng)
  let minute = 0
  let label = `${hour}时`
  let explain = `分针指向 12，时针指向 ${hour}，是 ${hour} 时。`
  if (kind === 'almost') {
    minute = 55
    label = `快${hour}时了`
    const showHour = hour === 1 ? 12 : hour - 1
    explain = `分针快走到 12（在 11 附近），时针快到 ${hour}，所以是“快 ${hour} 时了”。`
    return buildClockRead(showHour, minute, label, explain, hour, rng)
  }
  if (kind === 'past') {
    minute = 5
    label = `${hour}时刚过`
    explain = `分针刚走过 12（在 1 附近），时针刚过 ${hour}，所以是“${hour} 时刚过”。`
  }
  return buildClockRead(hour, minute, label, explain, hour, rng)
}

function buildClockRead(hour, minute, correctLabel, explain, targetHour, rng) {
  const alt = targetHour === 12 ? 1 : targetHour + 1
  const rawOpts = [
    `${targetHour}时`,
    `快${targetHour}时了`,
    `${targetHour}时刚过`,
    `${alt}时`,
  ]
  const options = shuffle([...new Set(rawOpts)], rng).map((s) => ({ value: s, label: s }))
  return {
    id: uniqueId('u7_clk'),
    unit: 7,
    type: 'clock_read',
    score: 10,
    title: '看钟面，现在是什么时间？',
    ttsText: '看一看钟表上的时针和分针，现在是什么时间？',
    visual: {
      component: 'ClockSVG',
      props: { hour, minute },
    },
    interaction: {
      kind: 'choice',
      options,
    },
    answer: {
      validSets: [[correctLabel]],
    },
    explanation: explain,
  }
}

// U7: 再过 1 小时 / 1 小时前（含 12+1 -> 1 与 1-1 -> 12 循环）
function genU7ClockCalc(rng) {
  const hour = randInt(1, 12, rng)
  const isPlus = rng() > 0.3
  const ans = isPlus ? (hour % 12) + 1 : hour === 1 ? 12 : hour - 1
  return {
    id: uniqueId('u7_clk_calc'),
    unit: 7,
    type: 'clock_calc',
    score: 10,
    title: `${isPlus ? '再过 1 小时' : '1 小时前'}是几时？`,
    ttsText: `现在钟面上是${hour}时，${isPlus ? '再过1小时' : '1小时前'}是几时？`,
    visual: {
      component: 'ClockSVG',
      props: { hour, minute: 0 },
    },
    interaction: {
      kind: 'slots',
      keyboardType: 'digits',
      slots: [{ id: 's1', slotType: 'number' }],
      unitSuffix: '时',
    },
    answer: {
      validSets: [[String(ans)]],
    },
    explanation: `现在是 ${hour} 时，${isPlus ? '往后走 1 格' : '往前走 1 格'}（12 时再过 1 小时是 1 时），所以是 ${ans} 时。`,
  }
}

// U7: 认钟表连线
function genU7ClockMatch(rng) {
  const hours = shuffle([2, 4, 6, 8, 9, 10, 11], rng).slice(0, 3)
  const pairs = hours.map((h) => ({
    key: `clk_${h}`,
    hour: h,
    label: `${h}:00`,
  }))
  return {
    id: uniqueId('u7_match'),
    unit: 7,
    type: 'match_pairs',
    score: 10,
    title: '连一连：把钟面和对应的时间连起来',
    ttsText: '点左边的小钟表，再点右边对应的时间，把它们连起来。',
    visual: null,
    interaction: {
      kind: 'match_pairs',
      leftItems: pairs.map((p) => ({ id: p.key, label: `${p.hour}时钟`, clock: { hour: p.hour, minute: 0 } })),
      rightItems: shuffle(pairs.map((p) => ({ id: p.key, label: p.label })), rng),
    },
    answer: {
      validSets: [pairs.map((p) => `${p.key}:${p.key}`)],
    },
    explanation: pairs.map((p) => `时针指 ${p.hour}、分针指 12 是 ${p.label}`).join('；') + '。',
  }
}

// U8: 凑十法五节点分步填空（默认“拆小数、凑大数”）
function genU8MakeTen(rng) {
  const x = randInt(5, 9, rng)
  const y = randInt(11 - x, 9, rng)
  const a = Math.max(x, y)
  const b = Math.min(x, y)
  const need = 10 - a
  const rest = b - need
  const sum = a + b
  return {
    id: uniqueId('u8_m10'),
    unit: 8,
    type: 'make_ten',
    score: 10,
    title: `用“凑十法”算一算：${a} + ${b} = ?`,
    ttsText: `用凑十法算一算${a}加${b}，把${b}分成几和几，凑成十再相加？`,
    visual: {
      component: 'NumberBondSVG',
      props: {
        variant: 'make10',
        a,
        b,
        need,
        rest,
        sum,
      },
    },
    interaction: {
      kind: 'slots',
      keyboardType: 'digits',
      slots: [
        { id: 'need', slotType: 'number', placeholder: '拆' },
        { id: 'rest', slotType: 'number', placeholder: '剩' },
        { id: 'sum', slotType: 'number', placeholder: '得' },
      ],
      slotLabels: [`先把 ${b} 拆出`, '还剩下', `${a} + ${b} =`],
    },
    answer: {
      validSets: [[String(need), String(rest), String(sum)]],
    },
    explanation: `想 ${a} 加 ${need} 等于 10，所以把 ${b} 分成 ${need} 和 ${rest}；10 + ${rest} = ${sum}。`,
  }
}

// U8: 图文应用题（20以内进位加）
function genU8WordProblem(rng) {
  const asset = pick(ASSETS, rng)
  const a = randInt(6, 9, rng)
  const b = randInt(11 - a, 9, rng)
  const sum = a + b
  return {
    id: uniqueId('u8_wp'),
    unit: 8,
    type: 'word_problem',
    score: 10,
    title: `原来有 ${a} ${asset.unit}${asset.name}，又拿来 ${b} ${asset.unit}，现在一共有多少${asset.unit}？`,
    ttsText: `原来有${a}${asset.unit}${asset.name}，又拿来${b}${asset.unit}，现在一共有多少${asset.unit}？请你列算式。`,
    visual: {
      component: 'BraceEquationSVG',
      props: {
        asset: asset.id,
        mode: 'add_total',
        leftCount: a,
        rightCount: b,
        bracePosition: 'bottom',
        totalLabel: `?${asset.unit}`,
      },
    },
    interaction: {
      kind: 'slots',
      keyboardType: 'math_full',
      slots: [
        { id: 's1', slotType: 'number' },
        { id: 's2', slotType: 'operator' },
        { id: 's3', slotType: 'number' },
        { id: 's4', slotType: 'equals', fixedValue: '=' },
        { id: 's5', slotType: 'number' },
      ],
      unitSuffix: asset.unit,
    },
    answer: {
      validSets: [
        [String(a), '+', String(b), '=', String(sum)],
        [String(b), '+', String(a), '=', String(sum)],
      ],
    },
    explanation: `把原来的 ${a} 和又拿来的 ${b} 合起来，用加法：${a} + ${b} = ${sum}（${asset.unit}）。`,
  }
}

const UNIT_GENERATORS = {
  1: [genU1CountMatch, genU1CompareQty, genU1DrawCount],
  2: [genU2PositionGrid, genU2QueueOrder],
  3: [genU3CompareNum, genU3Ordinal, genU3NumberBond, (r) => genBraceEquation(r, 3)],
  4: [genU4ShapeClassify, genU4IsometricCubes],
  5: [genU5Equation, genU5ChainCalc, (r) => genBraceEquation(r, 5), genU5MatchPairs],
  6: [genU6Counter, genU6PlaceValue, genU6BetweenQueue],
  7: [genU7ClockRead, genU7ClockCalc, genU7ClockMatch],
  8: [genU8MakeTen, genU8WordProblem],
}

/**
 * 生成一套专项练习或模拟试卷
 * @param {string} modeId 'u1'..'u8' | 'midterm' | 'final'
 */
export function generatePaper(modeId, rng = Math.random) {
  if (modeId === 'midterm' || modeId === 'final') {
    const mode = PAPER_MODES.find((m) => m.id === modeId)
    const questions = []
    for (const u of mode.units) {
      const gens = UNIT_GENERATORS[u] || []
      const q = pick(gens, rng)(rng)
      questions.push(q)
    }
    while (questions.length < mode.count) {
      const u = pick(mode.units, rng)
      const gens = UNIT_GENERATORS[u] || []
      questions.push(pick(gens, rng)(rng))
    }
    return {
      modeId,
      title: mode.title,
      questions: questions.slice(0, mode.count),
    }
  }

  const unitDef = PAPER_UNITS.find((u) => u.id === modeId) || PAPER_UNITS[0]
  const gens = UNIT_GENERATORS[unitDef.unit] || UNIT_GENERATORS[1]
  const count = 6
  const questions = []
  // 先每类出 1 题保证覆盖全面，再随机补足
  for (let i = 0; i < gens.length && questions.length < count; i++) {
    questions.push(gens[i](rng))
  }
  while (questions.length < count) {
    questions.push(pick(gens, rng)(rng))
  }
  return {
    modeId: unitDef.id,
    title: `第${unitDef.unit}单元 · ${unitDef.title}`,
    questions,
  }
}

// =========================================================================
// 判分引擎
// =========================================================================

export function gradeQuestion(question, userVal) {
  if (!question) return false
  const validSets = question.answer?.validSets || []
  const kind = question.interaction?.kind

  if (kind === 'draw_count') {
    const n = Number(Array.isArray(userVal) ? userVal[0] : userVal)
    if (!Number.isFinite(n)) return false
    const tc = question.answer?.targetCount
    if (tc && typeof tc === 'object') {
      if (tc.exact !== undefined) return n === tc.exact
      const okMin = tc.min === undefined || n >= tc.min
      const okMax = tc.max === undefined || n <= tc.max
      return okMin && okMax
    }
    return validSets.some((set) => Number(set[0]) === n)
  }

  if (kind === 'choice' || kind === 'paint_ordinal') {
    const actual = normalizeToken(Array.isArray(userVal) ? userVal[0] : userVal)
    return validSets.some((set) => normalizeToken(set[0]) === actual)
  }

  if (kind === 'counter_build') {
    const arr = Array.isArray(userVal) ? userVal : [0, 0]
    const t = String(Number(arr[0]) || 0)
    const o = String(Number(arr[1]) || 0)
    return validSets.some((set) => set[0] === t && set[1] === o)
  }

  if (kind === 'match_pairs') {
    const pairs = Array.isArray(userVal) ? userVal.slice().sort() : []
    return validSets.some((set) => {
      const target = set.slice().sort()
      return pairs.length === target.length && pairs.every((p, i) => p === target[i])
    })
  }

  if (kind === 'slots') {
    const slots = question.interaction.slots || []
    const actual = slots.map((s, idx) => {
      if (s.fixedValue !== undefined) return normalizeToken(s.fixedValue)
      return normalizeToken(Array.isArray(userVal) ? userVal[idx] : '')
    })
    return validSets.some((set) => {
      if (set.length === actual.length) {
        return set.every((v, i) => normalizeToken(v) === actual[i])
      }
      // 兼容只存了可填槽位答案的写法
      const editableOnly = slots
        .map((s, idx) => (s.fixedValue !== undefined ? null : actual[idx]))
        .filter((v) => v !== null)
      return set.length === editableOnly.length && set.every((v, i) => normalizeToken(v) === editableOnly[i])
    })
  }

  return false
}

export function formatPaperStarRating(ratio) {
  if (ratio >= 0.9) return 3
  if (ratio >= 0.75) return 2
  if (ratio >= 0.4) return 1
  return 0
}

/** 格式化学生作答用于解析页对比展示 */
export function formatUserAnswer(question, userVal) {
  if (!question) return '未作答'
  const kind = question.interaction?.kind
  if (kind === 'choice') {
    const opt = question.interaction.options?.find((o) => o.value === userVal)
    return opt ? opt.label : userVal ? String(userVal) : '未作答'
  }
  if (kind === 'slots') {
    const arr = Array.isArray(userVal) ? userVal : []
    const text = arr.map((v) => (v === '' || v === undefined ? '□' : v)).join(' ')
    return text.trim() || '未作答'
  }
  if (kind === 'counter_build') {
    const arr = Array.isArray(userVal) ? userVal : [0, 0]
    return `十位 ${arr[0] ?? 0} · 个位 ${arr[1] ?? 0}`
  }
  if (kind === 'match_pairs') {
    const arr = Array.isArray(userVal) ? userVal : []
    return arr.length ? `已连 ${arr.length} 对` : '未连线'
  }
  if (kind === 'draw_count') {
    return `${userVal ?? 0} 个`
  }
  if (kind === 'paint_ordinal') {
    return userVal === '' || userVal === undefined ? '未涂色' : `第 ${Number(userVal) + 1} 颗`
  }
  return String(userVal ?? '未作答')
}

/** 格式化标准答案用于解析页对比展示 */
export function formatCorrectAnswer(question) {
  if (!question) return ''
  const kind = question.interaction?.kind
  const first = question.answer?.validSets?.[0] || []
  if (kind === 'choice') {
    const opt = question.interaction.options?.find((o) => o.value === first[0])
    return opt ? opt.label : String(first[0] ?? '')
  }
  if (kind === 'counter_build') {
    return `十位 ${first[0]} · 个位 ${first[1]}`
  }
  if (kind === 'match_pairs') {
    return first.length ? `全部 ${first.length} 对正确配对` : ''
  }
  if (kind === 'draw_count') {
    const tc = question.answer?.targetCount
    if (tc?.min !== undefined || tc?.max !== undefined) return `${tc.min ?? 0} ~ ${tc.max ?? '不限'} 个`
    return `${first[0]} 个`
  }
  if (kind === 'paint_ordinal') {
    const idx = Number(first[0])
    const total = question.interaction?.count || 0
    if (question.interaction?.direction === 'right' && total > 0) {
      return `从右数第 ${total - idx} 颗（从左数第 ${idx + 1} 颗）`
    }
    return `从左数第 ${idx + 1} 颗`
  }
  return first.join(' ')
}
```

## File: utils/mathPaperHigher.js
```javascript
// =========================================================================
// 小学 1~6 年级（人教版一下 ~ 六下）数学原创题库与参数化出题引擎
// - 100% 原创自制题库 + 参数化随机出题（零版权风险、零外链依赖）
// - 每个单元内置 2~3 种不同题型变体（计算、概念辨析、逆向填空、生活应用题）
// - 生成一套试卷时优先覆盖不同变体，保证每次练习丰富不单调
// =========================================================================

export const ALL_PAPER_TERMS = [
  { id: 'g1_s1', label: '一年级上', grade: 1, sem: 1 },
  { id: 'g1_s2', label: '一年级下', grade: 1, sem: 2 },
  { id: 'g2_s1', label: '二年级上', grade: 2, sem: 1 },
  { id: 'g2_s2', label: '二年级下', grade: 2, sem: 2 },
  { id: 'g3_s1', label: '三年级上', grade: 3, sem: 1 },
  { id: 'g3_s2', label: '三年级下', grade: 3, sem: 2 },
  { id: 'g4_s1', label: '四年级上', grade: 4, sem: 1 },
  { id: 'g4_s2', label: '四年级下', grade: 4, sem: 2 },
  { id: 'g5_s1', label: '五年级上', grade: 5, sem: 1 },
  { id: 'g5_s2', label: '五年级下', grade: 5, sem: 2 },
  { id: 'g6_s1', label: '六年级上', grade: 6, sem: 1 },
  { id: 'g6_s2', label: '六年级下', grade: 6, sem: 2 },
]

function ri(min, max, rng = Math.random) {
  return min + Math.floor(rng() * (max - min + 1))
}
function pk(arr, rng = Math.random) {
  return arr[ri(0, arr.length - 1, rng)]
}
function uid(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
}

function makeSlotQ({ termId, unit, type, title, ttsText, ans, unitSuffix = '', explanation, keyboardType = 'digits' }) {
  return {
    id: uid(`${termId}_u${unit}_${type}`),
    termId,
    unit,
    type,
    score: 10,
    title,
    ttsText: ttsText || title,
    visual: null,
    interaction: {
      kind: 'slots',
      keyboardType,
      slots: [{ id: 's1', slotType: 'number' }],
      unitSuffix,
    },
    answer: {
      validSets: [[String(ans)]],
    },
    explanation,
  }
}

function makeChoiceQ({ termId, unit, type, title, ttsText, options, correct, explanation }) {
  return {
    id: uid(`${termId}_u${unit}_${type}`),
    termId,
    unit,
    type,
    score: 10,
    title,
    ttsText: ttsText || title,
    visual: null,
    interaction: {
      kind: 'choice',
      options: options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o)),
    },
    answer: {
      validSets: [[String(correct)]],
    },
    explanation,
  }
}

function gcd(a, b) {
  let x = Math.abs(a)
  let y = Math.abs(b)
  while (y) {
    const t = x % y
    x = y
    y = t
  }
  return x || 1
}

function lcm(a, b) {
  return Math.abs(a * b) / gcd(a, b)
}

function runVariant(entry, rng) {
  return Array.isArray(entry) ? pk(entry, rng)(rng) : entry(rng)
}

// =========================================================================
// 各学期单元定义与多变体原创题库（g1_s2 ~ g6_s2）
// =========================================================================
export const HIGHER_TERM_CONFIGS = {
  // ---------------- 一年级下册 ----------------
  g1_s2: {
    label: '一年级下',
    units: [
      { id: 'g1_s2_u1', unit: 1, icon: '🔷', title: '认识平面图形', desc: '图形辨认、拼组与七巧板' },
      { id: 'g1_s2_u2', unit: 2, icon: '➖', title: '20以内退位减', desc: '破十法、填未知数、应用题' },
      { id: 'g1_s2_u3', unit: 3, icon: '💯', title: '100以内数的认识', desc: '数的组成、相邻数、比大小' },
      { id: 'g1_s2_u4', unit: 4, icon: '➕', title: '100以内加减法', desc: '口算、笔算与生活应用题' },
      { id: 'g1_s2_u5', unit: 5, icon: '💰', title: '人民币与购物', desc: '元角分换算、总价与找零' },
    ],
    gens: {
      1: [
        (rng) => {
          const q = pk([
            { t: '手帕的形状通常是哪种平面图形？', o: ['正方形', '圆', '三角形', '平行四边形'], a: '正方形', e: '手帕四条边一样长，四个角都是直角，是正方形。' },
            { t: '红领巾的形状是哪种平面图形？', o: ['三角形', '长方形', '正方形', '圆'], a: '三角形', e: '红领巾有三条边、三个角，是三角形。' },
            { t: '硬币的正面是什么形状？', o: ['圆', '正方形', '长方形', '三角形'], a: '圆', e: '硬币正面没有棱角，是圆形。' },
            { t: '书本封面的形状通常是？', o: ['长方形', '三角形', '圆', '平行四边形'], a: '长方形', e: '书本封面对边相等、四个直角，是长方形。' },
            { t: '一副七巧板里一共有多少块图形？', o: ['7 块', '5 块', '6 块', '8 块'], a: '7 块', e: '七巧板由 5 个三角形、1 个正方形和 1 个平行四边形共 7 块组成。' },
          ], rng)
          return makeChoiceQ({ termId: 'g1_s2', unit: 1, type: 'plane_shape', title: q.t, options: q.o, correct: q.a, explanation: q.e })
        },
        (rng) => {
          const q = pk([
            { t: '最少用几个相同的正方形可以拼成一个大正方形？', o: ['4 个', '2 个', '3 个', '5 个'], a: '4 个', e: '2×2 排列，最少 4 个小正方形可以拼成一个大正方形。' },
            { t: '用两个完全一样的三角形一定可以拼成？', o: ['平行四边形', '圆', '正方体', '圆柱'], a: '平行四边形', e: '两个完全一样的三角形拼在一起可以拼成平行四边形（特殊时也能拼成长方形或正方形）。' },
          ], rng)
          return makeChoiceQ({ termId: 'g1_s2', unit: 1, type: 'shape_join', title: q.t, options: q.o, correct: q.a, explanation: q.e })
        },
      ],
      2: [
        (rng) => {
          const sub = ri(2, 9, rng)
          const ans = ri(11 - sub, 9, rng)
          const total = ans + sub
          return makeSlotQ({
            termId: 'g1_s2', unit: 2, type: 'sub20',
            title: `算一算：${total} − ${sub} = ?`,
            ans,
            explanation: `破十法：把 ${total} 分成 10 和 ${total - 10}，10 − ${sub} = ${10 - sub}，${10 - sub} + ${total - 10} = ${ans}。`,
          })
        },
        (rng) => {
          const sub = ri(3, 9, rng)
          const ans = ri(11 - sub, 9, rng)
          const total = ans + sub
          return makeSlotQ({
            termId: 'g1_s2', unit: 2, type: 'sub20_wp',
            title: `树上有 ${total} 只小鸟，飞走了 ${sub} 只，还剩几只？`,
            ans,
            unitSuffix: '只',
            explanation: `求还剩多少用减法：${total} − ${sub} = ${ans}（只）。`,
          })
        },
        (rng) => {
          const a = ri(6, 9, rng)
          const b = ri(11 - a, 9, rng)
          return makeSlotQ({
            termId: 'g1_s2', unit: 2, type: 'sub20_blank',
            title: `想加算减：${a} + （  ） = ${a + b}`,
            ans: b,
            explanation: `因为 ${a + b} − ${a} = ${b}，所以括号里填 ${b}。`,
          })
        },
      ],
      3: [
        (rng) => {
          const tens = ri(2, 9, rng)
          const ones = ri(0, 9, rng)
          const n = tens * 10 + ones
          return makeSlotQ({
            termId: 'g1_s2', unit: 3, type: 'num100',
            title: `${tens} 个十和 ${ones} 个一合起来是（  ）`,
            ans: n,
            explanation: `${tens} 个十是 ${tens * 10}，再加上 ${ones} 个一是 ${n}。`,
          })
        },
        (rng) => {
          const n = ri(21, 98, rng)
          const askNext = rng() > 0.5
          return makeSlotQ({
            termId: 'g1_s2', unit: 3, type: 'neighbor',
            title: `与 ${n} 相邻的${askNext ? '后面' : '前面'}一个数是（  ）`,
            ans: askNext ? n + 1 : n - 1,
            explanation: `相邻的两个数相差 1，所以 ${n} 的${askNext ? '后面' : '前面'}是 ${askNext ? n + 1 : n - 1}。`,
          })
        },
      ],
      4: [
        (rng) => {
          const isAdd = rng() > 0.45
          if (isAdd) {
            const a = ri(15, 65, rng)
            const b = ri(12, 98 - a, rng)
            return makeSlotQ({ termId: 'g1_s2', unit: 4, type: 'add100', title: `算一算：${a} + ${b} = ?`, ans: a + b, explanation: `个位相加、十位相加，${a} + ${b} = ${a + b}。` })
          }
          const a = ri(40, 96, rng)
          const b = ri(12, a - 10, rng)
          return makeSlotQ({ termId: 'g1_s2', unit: 4, type: 'sub100', title: `算一算：${a} − ${b} = ?`, ans: a - b, explanation: `相同数位对齐从个位减起，${a} − ${b} = ${a - b}。` })
        },
        (rng) => {
          const a = ri(20, 45, rng)
          const b = ri(10, 30, rng)
          return makeSlotQ({
            termId: 'g1_s2', unit: 4, type: 'wp100',
            title: `小美折了 ${a} 只纸鹤，小明比她多折 ${b} 只，小明折了几只？`,
            ans: a + b,
            unitSuffix: '只',
            explanation: `比 ${a} 多 ${b} 用加法：${a} + ${b} = ${a + b}（只）。`,
          })
        },
      ],
      5: [
        (rng) => {
          const yuan = ri(1, 9, rng)
          return makeSlotQ({ termId: 'g1_s2', unit: 5, type: 'rmb', title: `${yuan} 元 = （  ）角`, ans: yuan * 10, unitSuffix: '角', explanation: `1 元 = 10 角，所以 ${yuan} 元 = ${yuan * 10} 角。` })
        },
        (rng) => {
          const price = ri(2, 8, rng)
          return makeSlotQ({ termId: 'g1_s2', unit: 5, type: 'rmb_change', title: `买一本 ${price} 元的本子，付了 10 元，应找回（  ）元`, ans: 10 - price, unitSuffix: '元', explanation: `找回的钱 = 10 − ${price} = ${10 - price}（元）。` })
        },
        (rng) => {
          const a = ri(2, 12, rng)
          const b = ri(3, 15, rng)
          return makeSlotQ({ termId: 'g1_s2', unit: 5, type: 'rmb_sum', title: `铅笔 ${a} 元，橡皮 ${b} 元，一共需要多少钱？`, ans: a + b, unitSuffix: '元', explanation: `${a} + ${b} = ${a + b}（元）。` })
        },
      ],
    },
  },

  // ---------------- 二年级上册 ----------------
  g2_s1: {
    label: '二年级上',
    units: [
      { id: 'g2_s1_u1', unit: 1, icon: '📏', title: '长度单位', desc: '厘米和米换算、单位选择' },
      { id: 'g2_s1_u2', unit: 2, icon: '🔢', title: '100以内笔算', desc: '进位加法、退位减法、应用题' },
      { id: 'g2_s1_u3', unit: 3, icon: '📐', title: '角的初步认识', desc: '锐角、直角、钝角辨认' },
      { id: 'g2_s1_u4', unit: 4, icon: '✖️', title: '表内乘法', desc: '乘法口诀、乘加乘减、应用题' },
      { id: 'g2_s1_u5', unit: 5, icon: '🧩', title: '数学广角·搭配', desc: '穿衣搭配、握手问题' },
    ],
    gens: {
      1: [
        (rng) => {
          const m = ri(1, 9, rng)
          return makeSlotQ({ termId: 'g2_s1', unit: 1, type: 'len_conv', title: `${m} 米 = （  ）厘米`, ans: m * 100, unitSuffix: '厘米', explanation: `1 米 = 100 厘米，所以 ${m} 米 = ${m * 100} 厘米。` })
        },
        (rng) => {
          const q = pk([
            { t: '教室的门大约高 2（  ）？', o: ['米', '厘米'], a: '米', e: '教室门很高，用“米”作单位合适。' },
            { t: '一支新铅笔大约长 18（  ）？', o: ['厘米', '米'], a: '厘米', e: '铅笔比较短，用“厘米”作单位合适。' },
            { t: '小朋友的大拇指宽大约 1（  ）？', o: ['厘米', '米'], a: '厘米', e: '1 厘米大约是一个指甲盖的宽度。' },
          ], rng)
          return makeChoiceQ({ termId: 'g2_s1', unit: 1, type: 'len_unit', title: q.t, options: q.o, correct: q.a, explanation: q.e })
        },
      ],
      2: [
        (rng) => {
          const a = ri(28, 69, rng)
          const b = ri(19, 99 - a, rng)
          return makeSlotQ({ termId: 'g2_s1', unit: 2, type: 'pen_add', title: `算一算：${a} + ${b} = ?`, ans: a + b, explanation: `笔算个位满十向十位进 1：${a} + ${b} = ${a + b}。` })
        },
        (rng) => {
          const a = ri(52, 95, rng)
          const b = ri(17, a - 12, rng)
          return makeSlotQ({ termId: 'g2_s1', unit: 2, type: 'pen_sub', title: `算一算：${a} − ${b} = ?`, ans: a - b, explanation: `个位不够减从十位退 1 当 10：${a} − ${b} = ${a - b}。` })
        },
      ],
      3: [
        (rng) => {
          const q = pk([
            { t: '三角尺上最大的那个角是什么角？', o: ['直角', '锐角', '钝角', '平角'], a: '直角', e: '三角尺上有一个标准直角，另外两个是锐角。' },
            { t: '比直角小的角叫什么角？', o: ['锐角', '钝角', '直角', '周角'], a: '锐角', e: '锐角比直角小，钝角比直角大。' },
            { t: '比直角大的角叫什么角？', o: ['钝角', '锐角', '直角', '直线'], a: '钝角', e: '开口比直角大、比平角小的角是钝角。' },
            { t: '3 时整，钟面上的时针和分针形成什么角？', o: ['直角', '锐角', '钝角', '平角'], a: '直角', e: '3 时整时针指 3、分针指 12，夹角是 90° 直角。' },
          ], rng)
          return makeChoiceQ({ termId: 'g2_s1', unit: 3, type: 'angle', title: q.t, options: q.o, correct: q.a, explanation: q.e })
        },
      ],
      4: [
        (rng) => {
          const a = ri(2, 9, rng)
          const b = ri(2, 9, rng)
          return makeSlotQ({ termId: 'g2_s1', unit: 4, type: 'mul', title: `乘法口诀：${a} × ${b} = ?`, ans: a * b, explanation: `想口诀，${a} 个 ${b} 相加等于 ${a * b}。` })
        },
        (rng) => {
          const a = ri(2, 6, rng)
          const b = ri(3, 8, rng)
          const c = ri(1, 9, rng)
          return makeSlotQ({ termId: 'g2_s1', unit: 4, type: 'mul_add', title: `乘加算一算：${a} × ${b} + ${c} = ?`, ans: a * b + c, explanation: `先算乘法 ${a} × ${b} = ${a * b}，再加 ${c} 得 ${a * b + c}。` })
        },
        (rng) => {
          const packs = ri(3, 8, rng)
          const each = ri(4, 9, rng)
          return makeSlotQ({ termId: 'g2_s1', unit: 4, type: 'mul_wp', title: `每盒有 ${each} 支彩笔，买 ${packs} 盒一共有多少支？`, ans: packs * each, unitSuffix: '支', explanation: `求 ${packs} 个 ${each} 是多少：${packs} × ${each} = ${packs * each}（支）。` })
        },
      ],
      5: [
        (rng) => {
          const shirts = ri(2, 4, rng)
          const pants = ri(2, 3, rng)
          return makeSlotQ({ termId: 'g2_s1', unit: 5, type: 'combo', title: `有 ${shirts} 件上衣和 ${pants} 条裤子，一共有多少种穿法？`, ans: shirts * pants, unitSuffix: '种', explanation: `每件上衣都可以搭配 ${pants} 条裤子，共 ${shirts} × ${pants} = ${shirts * pants}（种）。` })
        },
        (rng) => {
          const n = pk([3, 4, 5], rng)
          const ans = (n * (n - 1)) / 2
          return makeSlotQ({ termId: 'g2_s1', unit: 5, type: 'handshake', title: `${n} 个小朋友，每两个人握一次手，一共要握几次手？`, ans, unitSuffix: '次', explanation: `有序握手：(${n} − 1) + ... + 1 = ${ans}（次）。` })
        },
      ],
    },
  },

  // ---------------- 二年级下册 ----------------
  g2_s2: {
    label: '二年级下',
    units: [
      { id: 'g2_s2_u1', unit: 1, icon: '➗', title: '表内除法', desc: '平均分、用口诀求商与生活应用' },
      { id: 'g2_s2_u2', unit: 2, icon: '🔁', title: '图形的运动', desc: '轴对称、平移、旋转' },
      { id: 'g2_s2_u3', unit: 3, icon: '⚖️', title: '克和千克', desc: '质量单位换算与估重' },
      { id: 'g2_s2_u4', unit: 4, icon: '🧮', title: '混合运算', desc: '先乘除后加减、带小括号' },
      { id: 'g2_s2_u5', unit: 5, icon: '📦', title: '有余数的除法', desc: '求余数与“余数最大是几”' },
    ],
    gens: {
      1: [
        (rng) => {
          const b = ri(2, 9, rng)
          const q = ri(2, 9, rng)
          return makeSlotQ({ termId: 'g2_s2', unit: 1, type: 'div', title: `算一算：${b * q} ÷ ${b} = ?`, ans: q, explanation: `想乘法口诀 ${b} × ${q} = ${b * q}，所以商是 ${q}。` })
        },
        (rng) => {
          const kids = ri(3, 8, rng)
          const each = ri(2, 7, rng)
          return makeSlotQ({ termId: 'g2_s2', unit: 1, type: 'div_wp', title: `把 ${kids * each} 颗糖平均分给 ${kids} 个小朋友，每人分到几颗？`, ans: each, unitSuffix: '颗', explanation: `平均分用除法：${kids * each} ÷ ${kids} = ${each}（颗）。` })
        },
      ],
      2: [
        (rng) => {
          const q = pk([
            { t: '电风扇扇叶的转动属于哪种现象？', o: ['旋转', '平移', '轴对称', '翻转'], a: '旋转', e: '绕着中心点转动是旋转现象。' },
            { t: '电梯上下移动属于哪种现象？', o: ['平移', '旋转', '缩放', '弯曲'], a: '平移', e: '沿直线移动且方向不变是平移现象。' },
            { t: '下列图形中哪个不是轴对称图形？', o: ['平行四边形', '正方形', '长方形', '圆'], a: '平行四边形', e: '一般的平行四边形对折后不能完全重合。' },
          ], rng)
          return makeChoiceQ({ termId: 'g2_s2', unit: 2, type: 'motion', title: q.t, options: q.o, correct: q.a, explanation: q.e })
        },
      ],
      3: [
        (rng) => {
          const kg = ri(1, 8, rng)
          return makeSlotQ({ termId: 'g2_s2', unit: 3, type: 'mass', title: `${kg} 千克 = （  ）克`, ans: kg * 1000, unitSuffix: '克', explanation: `1 千克 = 1000 克，所以 ${kg} 千克 = ${kg * 1000} 克。` })
        },
        (rng) => {
          const q = pk([
            { t: '一个鸡蛋大约重 50（  ）？', o: ['克', '千克'], a: '克', e: '较轻的物品通常用“克”作单位。' },
            { t: '一个大西瓜大约重 4（  ）？', o: ['千克', '克'], a: '千克', e: '较重的物品通常用“千克”作单位。' },
          ], rng)
          return makeChoiceQ({ termId: 'g2_s2', unit: 3, type: 'mass_unit', title: q.t, options: q.o, correct: q.a, explanation: q.e })
        },
      ],
      4: [
        (rng) => {
          const a = ri(2, 6, rng)
          const b = ri(2, 6, rng)
          const c = ri(5, 20, rng)
          return makeSlotQ({ termId: 'g2_s2', unit: 4, type: 'mixed', title: `算一算：${c} + ${a} × ${b} = ?`, ans: c + a * b, explanation: `两级运算先算乘除：${a} × ${b} = ${a * b}，再加 ${c} 得 ${c + a * b}。` })
        },
        (rng) => {
          const a = ri(3, 8, rng)
          const b = ri(2, 6, rng)
          const c = ri(2, 5, rng)
          return makeSlotQ({ termId: 'g2_s2', unit: 4, type: 'paren', title: `算一算：(${a} + ${b}) × ${c} = ?`, ans: (a + b) * c, explanation: `有小括号先算括号里：${a} + ${b} = ${a + b}，再乘 ${c} 得 ${(a + b) * c}。` })
        },
      ],
      5: [
        (rng) => {
          const div = ri(3, 8, rng)
          const quo = ri(2, 6, rng)
          const rem = ri(1, div - 1, rng)
          const total = div * quo + rem
          return makeSlotQ({ termId: 'g2_s2', unit: 5, type: 'rem_div', title: `${total} ÷ ${div} = ${quo} …… （  ）`, ans: rem, explanation: `${div} × ${quo} = ${div * quo}，${total} − ${div * quo} = ${rem}，余数 ${rem} < 除数 ${div}。` })
        },
        (rng) => {
          const div = ri(4, 9, rng)
          return makeSlotQ({ termId: 'g2_s2', unit: 5, type: 'rem_max', title: `在 □ ÷ ${div} = 5 …… △ 中，余数 △ 最大是几？`, ans: div - 1, explanation: `余数必须小于除数，所以余数最大是 ${div} − 1 = ${div - 1}。` })
        },
      ],
    },
  },

  // ---------------- 三年级上册 ----------------
  g3_s1: {
    label: '三年级上',
    units: [
      { id: 'g3_s1_u1', unit: 1, icon: '⏱️', title: '时、分、秒', desc: '单位换算与经过时间' },
      { id: 'g3_s1_u2', unit: 2, icon: '📏', title: '测量与吨', desc: '毫米、分米、千米、吨' },
      { id: 'g3_s1_u3', unit: 3, icon: '✖️', title: '多位数乘一位数', desc: '笔算乘法与生活应用' },
      { id: 'g3_s1_u4', unit: 4, icon: '▢', title: '长方形和正方形周长', desc: '周长公式与逆向求边' },
      { id: 'g3_s1_u5', unit: 5, icon: '🍰', title: '分数的初步认识', desc: '同分母分数加减法' },
    ],
    gens: {
      1: [
        (rng) => {
          const m = ri(2, 5, rng)
          return makeSlotQ({ termId: 'g3_s1', unit: 1, type: 'sec', title: `${m} 分 = （  ）秒`, ans: m * 60, unitSuffix: '秒', explanation: `1 分 = 60 秒，${m} × 60 = ${m * 60} 秒。` })
        },
        (rng) => {
          const start = ri(10, 35, rng)
          const dur = ri(15, 25, rng)
          return makeSlotQ({ termId: 'g3_s1', unit: 1, type: 'elapsed', title: `小明 8:${start} 开始写作业，8:${start + dur} 写完，一共用了几分钟？`, ans: dur, unitSuffix: '分钟', explanation: `${start + dur} − ${start} = ${dur}（分钟）。` })
        },
      ],
      2: [
        (rng) => {
          const t = ri(2, 7, rng)
          return makeSlotQ({ termId: 'g3_s1', unit: 2, type: 'ton', title: `${t} 吨 = （  ）千克`, ans: t * 1000, unitSuffix: '千克', explanation: `1 吨 = 1000 千克，${t} 吨 = ${t * 1000} 千克。` })
        },
        (rng) => {
          const km = ri(2, 8, rng)
          return makeSlotQ({ termId: 'g3_s1', unit: 2, type: 'km', title: `${km} 千米 = （  ）米`, ans: km * 1000, unitSuffix: '米', explanation: `1 千米 = 1000 米，${km} 千米 = ${km * 1000} 米。` })
        },
      ],
      3: [
        (rng) => {
          const a = ri(12, 48, rng)
          const b = ri(3, 9, rng)
          return makeSlotQ({ termId: 'g3_s1', unit: 3, type: 'mul_1', title: `算一算：${a} × ${b} = ?`, ans: a * b, explanation: `${a} × ${b} = ${a * b}。` })
        },
        (rng) => {
          const a = ri(102, 198, rng)
          const b = ri(2, 5, rng)
          return makeSlotQ({ termId: 'g3_s1', unit: 3, type: 'mul_3x1', title: `算一算：${a} × ${b} = ?`, ans: a * b, explanation: `从个位乘起注意进位：${a} × ${b} = ${a * b}。` })
        },
      ],
      4: [
        (rng) => {
          const l = ri(5, 14, rng)
          const w = ri(3, l - 1, rng)
          return makeSlotQ({ termId: 'g3_s1', unit: 4, type: 'peri', title: `一个长方形长 ${l} 厘米、宽 ${w} 厘米，它的周长是多少厘米？`, ans: 2 * (l + w), unitSuffix: '厘米', explanation: `长方形周长 = (${l} + ${w}) × 2 = ${2 * (l + w)}（厘米）。` })
        },
        (rng) => {
          const s = ri(4, 15, rng)
          return makeSlotQ({ termId: 'g3_s1', unit: 4, type: 'peri_sq', title: `一个正方形周长是 ${s * 4} 厘米，它的边长是多少厘米？`, ans: s, unitSuffix: '厘米', explanation: `正方形边长 = 周长 ÷ 4 = ${s * 4} ÷ 4 = ${s}（厘米）。` })
        },
      ],
      5: [
        (rng) => {
          const d = pk([5, 6, 7, 8, 9], rng)
          const a = ri(1, d - 2, rng)
          const b = ri(1, d - a - 1, rng)
          return makeChoiceQ({
            termId: 'g3_s1', unit: 5, type: 'frac_add',
            title: `同分母分数相加：${a}/${d} + ${b}/${d} = ?`,
            options: [`${a + b}/${d}`, `${a + b}/${d * 2}`, `${a}/${d}`, `${Math.max(1, a + b - 1)}/${d}`],
            correct: `${a + b}/${d}`,
            explanation: `同分母分数相加，分母不变，分子相加：${a + b}/${d}。`,
          })
        },
        (rng) => {
          const d = pk([5, 6, 7, 8], rng)
          const a = ri(2, d - 1, rng)
          const b = ri(1, a - 1, rng)
          return makeChoiceQ({
            termId: 'g3_s1', unit: 5, type: 'frac_sub',
            title: `同分母分数相减：${a}/${d} − ${b}/${d} = ?`,
            options: [`${a - b}/${d}`, `${a - b}/${d * 2}`, `${a + b}/${d}`, `${a}/${d}`],
            correct: `${a - b}/${d}`,
            explanation: `同分母分数相减，分母不变，分子相减：${a - b}/${d}。`,
          })
        },
      ],
    },
  },

  // ---------------- 三年级下册 ----------------
  g3_s2: {
    label: '三年级下',
    units: [
      { id: 'g3_s2_u1', unit: 1, icon: '🧭', title: '位置与方向', desc: '八个方向与相对方位' },
      { id: 'g3_s2_u2', unit: 2, icon: '➗', title: '除数是一位数的除法', desc: '口算笔算与商的位数' },
      { id: 'g3_s2_u3', unit: 3, icon: '✖️', title: '两位数乘两位数', desc: '竖式计算与连乘应用' },
      { id: 'g3_s2_u4', unit: 4, icon: '🟩', title: '面积', desc: '面积公式与单位换算' },
      { id: 'g3_s2_u5', unit: 5, icon: '📅', title: '年、月、日', desc: '大小月、平闰年与24时计时' },
    ],
    gens: {
      1: [
        (rng) => {
          const q = pk([
            { t: '面向太阳升起的东方时，你的右边是什么方向？', o: ['南', '北', '西', '东'], a: '南', e: '口诀：面东背西，左北右南。' },
            { t: '面向北方站立时，你的后面是什么方向？', o: ['南', '西', '东', '西北'], a: '南', e: '北和南相对，东和西相对。' },
            { t: '指南针的指针一端指北，另一端指向？', o: ['南', '东', '西', '东北'], a: '南', e: '南北相对。' },
          ], rng)
          return makeChoiceQ({ termId: 'g3_s2', unit: 1, type: 'dir', title: q.t, options: q.o, correct: q.a, explanation: q.e })
        },
      ],
      2: [
        (rng) => {
          const d = ri(3, 9, rng)
          const q = ri(12, 35, rng)
          return makeSlotQ({ termId: 'g3_s2', unit: 2, type: 'div_1', title: `算一算：${d * q} ÷ ${d} = ?`, ans: q, explanation: `从最高位除起，${d * q} ÷ ${d} = ${q}。` })
        },
        (rng) => {
          const d = ri(4, 8, rng)
          const q = ri(15, 25, rng)
          return makeSlotQ({ termId: 'g3_s2', unit: 2, type: 'div_1_wp', title: `有 ${d * q} 本书平均放在 ${d} 个书架上，每个书架放多少本？`, ans: q, unitSuffix: '本', explanation: `${d * q} ÷ ${d} = ${q}（本）。` })
        },
      ],
      3: [
        (rng) => {
          const a = ri(11, 29, rng)
          const b = ri(11, 24, rng)
          return makeSlotQ({ termId: 'g3_s2', unit: 3, type: 'mul_2x2', title: `算一算：${a} × ${b} = ?`, ans: a * b, explanation: `${a} × ${b} = ${a * b}。` })
        },
      ],
      4: [
        (rng) => {
          const s = ri(4, 15, rng)
          return makeSlotQ({ termId: 'g3_s2', unit: 4, type: 'area_sq', title: `一个正方形边长是 ${s} 米，面积是多少平方米？`, ans: s * s, unitSuffix: '㎡', explanation: `正方形面积 = 边长 × 边长 = ${s * s}（㎡）。` })
        },
        (rng) => {
          const l = ri(6, 15, rng)
          const w = ri(3, 9, rng)
          return makeSlotQ({ termId: 'g3_s2', unit: 4, type: 'area_rect', title: `长方形长 ${l} 厘米、宽 ${w} 厘米，面积是多少平方厘米？`, ans: l * w, unitSuffix: 'c㎡', explanation: `长方形面积 = 长 × 宽 = ${l} × ${w} = ${l * w}（c㎡）。` })
        },
      ],
      5: [
        (rng) => {
          const q = pk([
            { t: '2024 年是闰年还是平年？', o: ['闰年', '平年'], a: '闰年', e: '2024 能被 4 整除，是闰年，2 月有 29 天。' },
            { t: '一年中 7 月有多少天？', o: ['31 天', '30 天', '28 天', '29 天'], a: '31 天', e: '7 月是大月，有 31 天。' },
            { t: '下午 3 时用 24 时计时法怎么表示？', o: ['15 时', '13 时', '14 时', '16 时'], a: '15 时', e: '3 + 12 = 15 时。' },
          ], rng)
          return makeChoiceQ({ termId: 'g3_s2', unit: 5, type: 'cal', title: q.t, options: q.o, correct: q.a, explanation: q.e })
        },
      ],
    },
  },

  // ---------------- 四年级上册 ----------------
  g4_s1: {
    label: '四年级上',
    units: [
      { id: 'g4_s1_u1', unit: 1, icon: '🌌', title: '大数的认识', desc: '计数单位与四舍五入' },
      { id: 'g4_s1_u2', unit: 2, icon: '🏞️', title: '公顷和平方千米', desc: '土地面积单位换算' },
      { id: 'g4_s1_u3', unit: 3, icon: '📐', title: '角的度量', desc: '平角、周角与角度计算' },
      { id: 'g4_s1_u4', unit: 4, icon: '✖️', title: '三位数乘两位数', desc: '总价与行程问题' },
      { id: 'g4_s1_u5', unit: 5, icon: '➗', title: '除数是两位数的除法', desc: '整除计算与商的变化' },
    ],
    gens: {
      1: [
        (rng) => {
          const k = ri(12, 95, rng)
          return makeSlotQ({ termId: 'g4_s1', unit: 1, type: 'big_num', title: `${k} 万 = （  ）千`, ans: k * 10, unitSuffix: '千', explanation: `1 万 = 10 千，${k} 万 = ${k * 10} 千。` })
        },
        (rng) => {
          const n = ri(1234, 9876, rng)
          const rounded = Math.round(n / 1000) * 1000
          return makeSlotQ({ termId: 'g4_s1', unit: 1, type: 'round_k', title: `用“四舍五入”法把 ${n} 省略千位后面的尾数是（  ）`, ans: rounded, explanation: `看百位数字四舍五入到千位，结果是 ${rounded}。` })
        },
      ],
      2: [
        (rng) => {
          const ha = ri(2, 12, rng)
          return makeSlotQ({ termId: 'g4_s1', unit: 2, type: 'hectare', title: `${ha} 公顷 = （  ）平方米`, ans: ha * 10000, unitSuffix: '㎡', explanation: `1 公顷 = 10000 平方米。` })
        },
        (rng) => {
          const km2 = ri(2, 9, rng)
          return makeSlotQ({ termId: 'g4_s1', unit: 2, type: 'km2_ha', title: `${km2} 平方千米 = （  ）公顷`, ans: km2 * 100, unitSuffix: '公顷', explanation: `1 平方千米 = 100 公顷。` })
        },
      ],
      3: [
        (rng) => {
          const a = ri(25, 140, rng)
          return makeSlotQ({ termId: 'g4_s1', unit: 3, type: 'supp_ang', title: `已知 ∠1 和 ∠2 组成一个平角（180°），若 ∠1 = ${a}°，∠2 = （  ）°`, ans: 180 - a, unitSuffix: '°', explanation: `∠2 = 180° − ${a}° = ${180 - a}°。` })
        },
      ],
      4: [
        (rng) => {
          const price = ri(120, 240, rng)
          const qty = ri(11, 15, rng)
          return makeSlotQ({ termId: 'g4_s1', unit: 4, type: 'price', title: `每套书 ${price} 元，买 ${qty} 套一共需要多少元？`, ans: price * qty, unitSuffix: '元', explanation: `总价 = 单价 × 数量 = ${price * qty}（元）。` })
        },
        (rng) => {
          const speed = pk([60, 70, 80, 90, 120], rng)
          const hours = ri(3, 8, rng)
          return makeSlotQ({ termId: 'g4_s1', unit: 4, type: 'dist', title: `汽车每小时行 ${speed} 千米，行驶 ${hours} 小时一共行了多少千米？`, ans: speed * hours, unitSuffix: '千米', explanation: `路程 = 速度 × 时间 = ${speed} × ${hours} = ${speed * hours}（千米）。` })
        },
      ],
      5: [
        (rng) => {
          const d = pk([12, 15, 20, 25, 30], rng)
          const q = ri(4, 18, rng)
          return makeSlotQ({ termId: 'g4_s1', unit: 5, type: 'div_2', title: `算一算：${d * q} ÷ ${d} = ?`, ans: q, explanation: `因为 ${d} × ${q} = ${d * q}，所以商是 ${q}。` })
        },
      ],
    },
  },

  // ---------------- 四年级下册 ----------------
  g4_s2: {
    label: '四年级下',
    units: [
      { id: 'g4_s2_u1', unit: 1, icon: '🧮', title: '运算定律', desc: '乘法结合律、分配律简算' },
      { id: 'g4_s2_u2', unit: 2, icon: '🔺', title: '三角形', desc: '内角和 180° 与三边关系' },
      { id: 'g4_s2_u3', unit: 3, icon: '🔹', title: '小数加减法', desc: '小数点对齐精确计算' },
      { id: 'g4_s2_u4', unit: 4, icon: '📊', title: '平均数', desc: '求平均数与总数量' },
      { id: 'g4_s2_u5', unit: 5, icon: '🐔', title: '鸡兔同笼', desc: '假设法求鸡或求兔' },
    ],
    gens: {
      1: [
        (rng) => {
          const c = pk([25, 125], rng)
          const a = ri(2, 6, rng)
          const b = c === 25 ? 4 * a : 8 * a
          return makeSlotQ({ termId: 'g4_s2', unit: 1, type: 'law', title: `简算：${c} × ${b} = ?`, ans: c * b, explanation: `拆数简算：${c} × ${b} = ${c * b}。` })
        },
        (rng) => {
          const a = ri(15, 35, rng)
          const b = ri(15, 35, rng)
          const c = 100 - b
          return makeSlotQ({ termId: 'g4_s2', unit: 1, type: 'law_add', title: `简算：${a} + ${b} + ${c} = ?`, ans: a + 100, explanation: `加法结合律：${b} + ${c} = 100，再加 ${a} 得 ${a + 100}。` })
        },
      ],
      2: [
        (rng) => {
          const a = ri(35, 80, rng)
          const b = ri(35, 145 - a, rng)
          return makeSlotQ({ termId: 'g4_s2', unit: 2, type: 'tri_ang', title: `一个三角形的两个角是 ${a}° 和 ${b}°，第三个角是多少度？`, ans: 180 - a - b, unitSuffix: '°', explanation: `180° − ${a}° − ${b}° = ${180 - a - b}°。` })
        },
        (rng) => {
          const q = pk([
            { t: '下面哪组长度的小棒能围成一个三角形？', o: ['3cm、4cm、5cm', '1cm、2cm、3cm', '2cm、2cm、5cm', '1cm、3cm、6cm'], a: '3cm、4cm、5cm', e: '三角形任意两边之和大于第三边：3 + 4 > 5。' },
          ], rng)
          return makeChoiceQ({ termId: 'g4_s2', unit: 2, type: 'tri_side', title: q.t, options: q.o, correct: q.a, explanation: q.e })
        },
      ],
      3: [
        (rng) => {
          const a = ri(11, 59, rng)
          const b = ri(11, 39, rng)
          const ans = Number(((a + b) / 10).toFixed(1))
          return makeSlotQ({ termId: 'g4_s2', unit: 3, type: 'dec_add', title: `算一算：${(a / 10).toFixed(1)} + ${(b / 10).toFixed(1)} = ?`, ans, keyboardType: 'decimal', explanation: `小数点对齐相加：${ans}。` })
        },
        (rng) => {
          const a = ri(45, 95, rng)
          const b = ri(11, a - 10, rng)
          const ans = Number(((a - b) / 10).toFixed(1))
          return makeSlotQ({ termId: 'g4_s2', unit: 3, type: 'dec_sub', title: `算一算：${(a / 10).toFixed(1)} − ${(b / 10).toFixed(1)} = ?`, ans, keyboardType: 'decimal', explanation: `小数点对齐相减：${ans}。` })
        },
      ],
      4: [
        (rng) => {
          const avg = ri(10, 25, rng)
          const d = ri(1, 4, rng)
          const nums = [avg - d, avg, avg + d]
          return makeSlotQ({ termId: 'g4_s2', unit: 4, type: 'avg', title: `求 ${nums.join('、')} 这三个数的平均数`, ans: avg, explanation: `(${nums.join('+')}) ÷ 3 = ${avg}。` })
        },
      ],
      5: [
        (rng) => {
          const ch = ri(2, 6, rng)
          const rb = ri(2, 6, rng)
          const heads = ch + rb
          const legs = ch * 2 + rb * 4
          return makeSlotQ({ termId: 'g4_s2', unit: 5, type: 'chicken_rabbit', title: `笼子里有鸡和兔共 ${heads} 个头、${legs} 条腿，请问兔有几只？`, ans: rb, unitSuffix: '只', explanation: `假设全是鸡：兔 = (${legs} − ${heads * 2}) ÷ 2 = ${rb}（只）。` })
        },
      ],
    },
  },

  // ---------------- 五年级上册 ----------------
  g5_s1: {
    label: '五年级上',
    units: [
      { id: 'g5_s1_u1', unit: 1, icon: '🔸', title: '小数乘除法', desc: '小数点定位与精确计算' },
      { id: 'g5_s1_u2', unit: 2, icon: '📍', title: '位置与数对', desc: '（列，行）表示位置' },
      { id: 'g5_s1_u3', unit: 3, icon: '✖️', title: '简易方程', desc: '解一元一次方程' },
      { id: 'g5_s1_u4', unit: 4, icon: '⏢', title: '多边形的面积', desc: '三角形、平行四边形、梯形' },
      { id: 'g5_s1_u5', unit: 5, icon: '🌳', title: '植树问题', desc: '两端都栽 / 锯木头' },
    ],
    gens: {
      1: [
        (rng) => {
          const a = ri(2, 9, rng)
          const b = ri(2, 8, rng)
          const ans = Number(((a * b) / 10).toFixed(1))
          return makeSlotQ({ termId: 'g5_s1', unit: 1, type: 'dec_mul', title: `算一算：${(a / 10).toFixed(1)} × ${b} = ?`, ans, keyboardType: 'decimal', explanation: `先按整数算 ${a} × ${b} = ${a * b}，因数有 1 位小数，得 ${ans}。` })
        },
      ],
      2: [
        (rng) => {
          const col = ri(1, 6, rng)
          const row = ri(1, 6, rng)
          return makeChoiceQ({
            termId: 'g5_s1', unit: 2, type: 'pair_pos',
            title: `小明坐在第 ${col} 列第 ${row} 行，用数对怎么表示？`,
            options: [`(${col}, ${row})`, `(${row}, ${col})`, `(${col + 1}, ${row})`, `(${col}, ${row + 1})`],
            correct: `(${col}, ${row})`,
            explanation: `数对规定“先列后行”，写作 (${col}, ${row})。`,
          })
        },
      ],
      3: [
        (rng) => {
          const k = ri(2, 6, rng)
          const x = ri(3, 12, rng)
          const b = ri(2, 15, rng)
          return makeSlotQ({ termId: 'g5_s1', unit: 3, type: 'eq', title: `解方程：${k}x + ${b} = ${k * x + b}，x = ?`, ans: x, explanation: `${k}x = ${k * x}，所以 x = ${x}。` })
        },
        (rng) => {
          const k = ri(2, 5, rng)
          const x = ri(4, 14, rng)
          const b = ri(2, 10, rng)
          return makeSlotQ({ termId: 'g5_s1', unit: 3, type: 'eq_sub', title: `解方程：${k}x − ${b} = ${k * x - b}，x = ?`, ans: x, explanation: `${k}x = ${k * x}，所以 x = ${x}。` })
        },
      ],
      4: [
        (rng) => {
          const base = ri(4, 14, rng) * 2
          const h = ri(3, 10, rng)
          return makeSlotQ({ termId: 'g5_s1', unit: 4, type: 'tri_area', title: `一个三角形底是 ${base} 厘米、高是 ${h} 厘米，面积是多少平方厘米？`, ans: (base * h) / 2, unitSuffix: 'c㎡', explanation: `三角形面积 = 底 × 高 ÷ 2 = ${(base * h) / 2}。` })
        },
        (rng) => {
          const top = ri(3, 8, rng)
          const bot = top + ri(2, 6, rng)
          const h = ri(2, 5, rng) * 2
          return makeSlotQ({ termId: 'g5_s1', unit: 4, type: 'trap_area', title: `一个梯形上底 ${top}cm、下底 ${bot}cm、高 ${h}cm，面积是多少 cm²？`, ans: ((top + bot) * h) / 2, unitSuffix: 'c㎡', explanation: `梯形面积 = (上底 + 下底) × 高 ÷ 2 = (${top}+${bot})×${h}÷2 = ${((top + bot) * h) / 2}。` })
        },
      ],
      5: [
        (rng) => {
          const gap = pk([5, 10, 20], rng)
          const segs = ri(4, 10, rng)
          return makeSlotQ({ termId: 'g5_s1', unit: 5, type: 'tree', title: `在长 ${gap * segs} 米的路一侧每隔 ${gap} 米栽 1 棵树（两端都栽），共栽多少棵？`, ans: segs + 1, unitSuffix: '棵', explanation: `间隔数 = ${segs}，两端都栽：棵数 = ${segs} + 1 = ${segs + 1}。` })
        },
        (rng) => {
          const segs = ri(3, 7, rng)
          return makeSlotQ({ termId: 'g5_s1', unit: 5, type: 'saw', title: `把一根木头锯成 ${segs} 段，一共需要锯几次？`, ans: segs - 1, unitSuffix: '次', explanation: `锯木头次数 = 段数 − 1 = ${segs - 1}（次）。` })
        },
      ],
    },
  },

  // ---------------- 五年级下册 ----------------
  g5_s2: {
    label: '五年级下',
    units: [
      { id: 'g5_s2_u1', unit: 1, icon: '🔢', title: '因数与倍数', desc: '最大公因数与最小公倍数' },
      { id: 'g5_s2_u2', unit: 2, icon: '🧊', title: '长方体和正方体', desc: '体积与表面积计算' },
      { id: 'g5_s2_u3', unit: 3, icon: '🍰', title: '分数的意义与性质', desc: '约分与分数小数互化' },
      { id: 'g5_s2_u4', unit: 4, icon: '⚖️', title: '找次品', desc: '天平称量最优策略' },
    ],
    gens: {
      1: [
        (rng) => {
          const pair = pk([[6, 9], [8, 12], [12, 18], [4, 6], [10, 15]], rng)
          return makeSlotQ({ termId: 'g5_s2', unit: 1, type: 'gcd', title: `${pair[0]} 和 ${pair[1]} 的最大公因数是（  ）`, ans: gcd(pair[0], pair[1]), explanation: `最大公因数是 ${gcd(pair[0], pair[1])}。` })
        },
        (rng) => {
          const pair = pk([[4, 6], [6, 8], [6, 9], [3, 5], [8, 12]], rng)
          return makeSlotQ({ termId: 'g5_s2', unit: 1, type: 'lcm', title: `${pair[0]} 和 ${pair[1]} 的最小公倍数是（  ）`, ans: lcm(pair[0], pair[1]), explanation: `最小公倍数是 ${lcm(pair[0], pair[1])}。` })
        },
      ],
      2: [
        (rng) => {
          const a = ri(2, 6, rng)
          return makeSlotQ({ termId: 'g5_s2', unit: 2, type: 'cube_vol', title: `正方体棱长是 ${a} 厘米，体积是多少立方厘米？`, ans: a * a * a, unitSuffix: 'cm³', explanation: `体积 = ${a} × ${a} × ${a} = ${a * a * a}。` })
        },
        (rng) => {
          const a = ri(2, 5, rng)
          return makeSlotQ({ termId: 'g5_s2', unit: 2, type: 'cube_sa', title: `正方体棱长是 ${a} 厘米，表面积是多少平方厘米？`, ans: 6 * a * a, unitSuffix: 'cm²', explanation: `表面积 = 6 × 棱长² = 6 × ${a * a} = ${6 * a * a}。` })
        },
      ],
      3: [
        (rng) => {
          const q = pk([
            { t: '把分数 6/8 约成最简分数是？', o: ['3/4', '2/3', '6/4', '1/2'], a: '3/4', e: '分子分母同时除以 2，得 3/4。' },
            { t: '分数 1/4 化成小数是多少？', o: ['0.25', '0.4', '0.5', '0.2'], a: '0.25', e: '1 ÷ 4 = 0.25。' },
            { t: '分数 3/5 化成小数是多少？', o: ['0.6', '0.5', '0.3', '0.75'], a: '0.6', e: '3 ÷ 5 = 0.6。' },
          ], rng)
          return makeChoiceQ({ termId: 'g5_s2', unit: 3, type: 'frac_simp', title: q.t, options: q.o, correct: q.a, explanation: q.e })
        },
      ],
      4: [
        (rng) => {
          const q = pk([
            { t: '有 3 袋饼干（1 袋偏轻），天平至少称几次保证找出？', o: ['1 次', '2 次', '3 次', '4 次'], a: '1 次', e: '两端各放 1 袋即可确定。' },
            { t: '有 9 个零件（1 个较重），天平至少称几次保证找出？', o: ['2 次', '3 次', '4 次', '1 次'], a: '2 次', e: '分成 (3, 3, 3) 三组，最多 2 次保证找出。' },
            { t: '有 27 个小球（1 个较轻），天平至少称几次保证找出？', o: ['3 次', '4 次', '5 次', '2 次'], a: '3 次', e: '3³ = 27，每次三等分，至少 3 次。' },
          ], rng)
          return makeChoiceQ({ termId: 'g5_s2', unit: 4, type: 'defective', title: q.t, options: q.o, correct: q.a, explanation: q.e })
        },
      ],
    },
  },

  // ---------------- 六年级上册 ----------------
  g6_s1: {
    label: '六年级上',
    units: [
      { id: 'g6_s1_u1', unit: 1, icon: '✖️', title: '分数乘除法', desc: '求一个数的几分之几与倒数' },
      { id: 'g6_s1_u2', unit: 2, icon: '⭕', title: '圆的周长与面积', desc: 'C = 2πr，S = πr²' },
      { id: 'g6_s1_u3', unit: 3, icon: '💯', title: '百分数（一）', desc: '百分率与实际应用' },
      { id: 'g6_s1_u4', unit: 4, icon: '🔷', title: '数与形', desc: '连续奇数和与平方数' },
    ],
    gens: {
      1: [
        (rng) => {
          const d = pk([2, 3, 4, 5], rng)
          const n = ri(1, d - 1, rng)
          const base = d * ri(3, 12, rng)
          return makeSlotQ({ termId: 'g6_s1', unit: 1, type: 'frac_of', title: `${base} 的 ${n}/${d} 是多少？`, ans: (base / d) * n, explanation: `${base} ÷ ${d} × ${n} = ${(base / d) * n}。` })
        },
        (rng) => {
          const a = pk([2, 3, 4, 5, 7], rng)
          return makeChoiceQ({ termId: 'g6_s1', unit: 1, type: 'recip', title: `分数 ${a}/3 的倒数是？`, options: [`3/${a}`, `${a}/3`, `1/${a}`, '1'], correct: `3/${a}`, explanation: `乘积为 1 的两个数互为倒数。` })
        },
      ],
      2: [
        (rng) => {
          const r = ri(1, 5, rng)
          const c = Number((2 * 3.14 * r).toFixed(2))
          return makeSlotQ({ termId: 'g6_s1', unit: 2, type: 'circle_c', title: `圆的半径是 ${r} 厘米（π取3.14），周长是多少厘米？`, ans: c, keyboardType: 'decimal', unitSuffix: '厘米', explanation: `C = 2πr = 2 × 3.14 × ${r} = ${c}。` })
        },
        (rng) => {
          const r = ri(1, 5, rng)
          const s = Number((3.14 * r * r).toFixed(2))
          return makeSlotQ({ termId: 'g6_s1', unit: 2, type: 'circle_s', title: `圆的半径是 ${r} 厘米（π取3.14），面积是多少平方厘米？`, ans: s, keyboardType: 'decimal', unitSuffix: 'c㎡', explanation: `S = πr² = 3.14 × ${r * r} = ${s}。` })
        },
      ],
      3: [
        (rng) => {
          const pct = pk([20, 25, 40, 50, 75, 80], rng)
          const base = pk([40, 60, 80, 100, 200], rng)
          return makeSlotQ({ termId: 'g6_s1', unit: 3, type: 'pct', title: `${base} 的 ${pct}% 是多少？`, ans: (base * pct) / 100, explanation: `${base} × ${pct / 100} = ${(base * pct) / 100}。` })
        },
      ],
      4: [
        (rng) => {
          const k = ri(3, 9, rng)
          const seq = Array.from({ length: k }, (_, i) => 2 * i + 1).join(' + ')
          return makeSlotQ({ termId: 'g6_s1', unit: 4, type: 'odd_sum', title: `数与形规律：${seq} = ?`, ans: k * k, explanation: `从 1 开始连续 ${k} 个奇数的和等于 ${k}² = ${k * k}。` })
        },
      ],
    },
  },

  // ---------------- 六年级下册 ----------------
  g6_s2: {
    label: '六年级下',
    units: [
      { id: 'g6_s2_u1', unit: 1, icon: '🌡️', title: '负数', desc: '正负数温度与相反意义的量' },
      { id: 'g6_s2_u2', unit: 2, icon: '🏷️', title: '百分数（二）', desc: '折扣与成数实际应用' },
      { id: 'g6_s2_u3', unit: 3, icon: '🥫', title: '圆柱与圆锥', desc: '圆柱与圆锥体积公式' },
      { id: 'g6_s2_u4', unit: 4, icon: '⚖️', title: '比例', desc: '解比例与比例基本性质' },
      { id: 'g6_s2_u5', unit: 5, icon: '🕊️', title: '鸽巢问题', desc: '抽屉原理推理' },
    ],
    gens: {
      1: [
        (rng) => {
          const drop = ri(3, 9, rng)
          return makeSlotQ({ termId: 'g6_s2', unit: 1, type: 'neg', title: `气温原来是 2℃，下降了 ${drop}℃ 后是多少℃？`, ans: 2 - drop, keyboardType: 'decimal', unitSuffix: '℃', explanation: `2 − ${drop} = ${2 - drop}℃。` })
        },
      ],
      2: [
        (rng) => {
          const price = pk([100, 200, 300, 400, 500], rng)
          const disc = pk([7, 8, 9], rng)
          return makeSlotQ({ termId: 'g6_s2', unit: 2, type: 'discount', title: `原价 ${price} 元，打 ${disc} 折出售，现价是多少元？`, ans: (price * disc) / 10, unitSuffix: '元', explanation: `${price} × ${disc * 10}% = ${(price * disc) / 10}（元）。` })
        },
      ],
      3: [
        (rng) => {
          const s = ri(6, 15, rng)
          const h = ri(2, 5, rng) * 3
          return makeSlotQ({ termId: 'g6_s2', unit: 3, type: 'cone_vol', title: `圆锥底面积 ${s} c㎡、高 ${h} cm，体积是多少 cm³？`, ans: (s * h) / 3, unitSuffix: 'cm³', explanation: `V = 1/3 × S × h = ${(s * h) / 3}。` })
        },
        (rng) => {
          const s = ri(8, 20, rng)
          const h = ri(3, 10, rng)
          return makeSlotQ({ termId: 'g6_s2', unit: 3, type: 'cyl_vol', title: `圆柱底面积 ${s} c㎡、高 ${h} cm，体积是多少 cm³？`, ans: s * h, unitSuffix: 'cm³', explanation: `V = S × h = ${s} × ${h} = ${s * h}。` })
        },
      ],
      4: [
        (rng) => {
          const a = ri(2, 5, rng)
          const k = ri(2, 6, rng)
          const b = ri(3, 7, rng)
          return makeSlotQ({ termId: 'g6_s2', unit: 4, type: 'ratio', title: `解比例：${a} : ${b} = ${a * k} : x，x = ?`, ans: b * k, explanation: `${a}x = ${b} × ${a * k}，解得 x = ${b * k}。` })
        },
      ],
      5: [
        (rng) => {
          const holes = ri(2, 4, rng)
          return makeSlotQ({ termId: 'g6_s2', unit: 5, type: 'pigeon', title: `把 ${holes + 1} 只鸽子飞进 ${holes} 个鸽笼，总有一个鸽笼至少飞进了几只？`, ans: 2, unitSuffix: '只', explanation: `鸽巢原理：每笼先放 1 只，多出 1 只必放入其中一笼，至少 2 只。` })
        },
      ],
    },
  },
}

export function getHigherTermUnits(termId) {
  return HIGHER_TERM_CONFIGS[termId]?.units || []
}

export function getHigherTermModes(termId) {
  const cfg = HIGHER_TERM_CONFIGS[termId]
  if (!cfg) return []
  const midUnits = cfg.units.slice(0, Math.ceil(cfg.units.length / 2)).map((u) => u.unit)
  const allUnits = cfg.units.map((u) => u.unit)
  return [
    { id: `${termId}_midterm`, icon: '📘', title: '期中模拟卷', desc: `${cfg.label}前半学期综合（8 题）`, units: midUnits, count: 8 },
    { id: `${termId}_final`, icon: '🏆', title: '期末模拟卷', desc: `${cfg.label}全学期综合（10 题）`, units: allUnits, count: 10 },
  ]
}

export function generateHigherPaper(termId, modeId, rng = Math.random) {
  const cfg = HIGHER_TERM_CONFIGS[termId]
  if (!cfg) return { modeId, title: '数学练习', questions: [] }

  const modes = getHigherTermModes(termId)
  const foundMode = modes.find((m) => m.id === modeId)
  if (foundMode) {
    const questions = []
    for (const u of foundMode.units) {
      questions.push(runVariant(cfg.gens[u], rng))
    }
    while (questions.length < foundMode.count) {
      const u = pk(foundMode.units, rng)
      questions.push(runVariant(cfg.gens[u], rng))
    }
    return {
      modeId,
      title: `${cfg.label} · ${foundMode.title}`,
      questions: questions.slice(0, foundMode.count),
    }
  }

  const unitDef = cfg.units.find((u) => u.id === modeId) || cfg.units[0]
  const entry = cfg.gens[unitDef.unit]
  const questions = []
  // 优先轮询不同变体保证一套 6 题丰富不单调
  if (Array.isArray(entry)) {
    for (let i = 0; i < 6; i++) {
      questions.push(entry[i % entry.length](rng))
    }
  } else {
    for (let i = 0; i < 6; i++) questions.push(entry(rng))
  }
  return {
    modeId: unitDef.id,
    title: `${cfg.label} · ${unitDef.title}`,
    questions,
  }
}
```

## File: utils/petEngine.js
```javascript
// =========================================================================
// 小步龙（XiaoBuLong）成长进化数值引擎（纯函数，无副作用）
// - 5 阶段进化图鉴（Lv.1~5 / 6~15 / 16~30 / 31~50 / 51+）
// - 分段线性递增经验公式 + 一次性跨多级循环
// - 心情惰性衰减（超过 24h 每天 -10，最低保底 40，绝不生病/掉级）
// - 心情 >= 80 触发经验 ×1.2 加成
// - 食物背包定义与兼容旧档案 pet.exp 的无损迁移
// =========================================================================

export const PET_STAGE_CONFIGS = [
  {
    stage: 1,
    emoji: '🐣',
    title: '破壳龙宝',
    periodLabel: '破壳萌芽期',
    minLevel: 1,
    maxLevel: 5,
    tagline: '初生萌动',
    description: '破壳而出，对世界充满好奇',
    quote: '龙宝出生啦！继续学习帮它长大',
    assetUrl: '/assets/pets/dino_stage_1.png',
  },
  {
    stage: 2,
    emoji: '🦕',
    title: '学步幼龙',
    periodLabel: '学步探索期',
    minLevel: 6,
    maxLevel: 15,
    tagline: '步步为营',
    description: '迈出第一步，开始学习新知识',
    quote: '迈出第一步，每天进步一点点！',
    assetUrl: '/assets/pets/dino_stage_2.png',
  },
  {
    stage: 3,
    emoji: '🔍',
    title: '探索少年龙',
    periodLabel: '活力少年期',
    minLevel: 16,
    maxLevel: 30,
    tagline: '智慧初显',
    description: '求知若渴，探索广阔天地',
    quote: '拿上放大镜，一起去解开难题吧！',
    assetUrl: '/assets/pets/dino_stage_3.png',
  },
  {
    stage: 4,
    emoji: '📚',
    title: '博学青年龙',
    periodLabel: '博学进阶期',
    minLevel: 31,
    maxLevel: 50,
    tagline: '博学笃行',
    description: '才思敏捷，成为学习小能手',
    quote: '戴上小眼镜，今天也要认真学习哦！',
    assetUrl: '/assets/pets/dino_stage_4.png',
  },
  {
    stage: 5,
    emoji: '🐉',
    title: '星光守护神龙',
    periodLabel: '终极守护期',
    minLevel: 51,
    maxLevel: 999,
    tagline: '终极形态',
    description: '智慧守护，见证知识奇迹',
    quote: '太厉害啦！我会一直守护你的成长！',
    assetUrl: '/assets/pets/dino_stage_5.png',
  },
]

export const PET_FOOD_DEFS = [
  { code: 'math_fruit', name: '数学小果', emoji: '🍎', exp: 20, mood: 15 },
  { code: 'chinese_leaf', name: '语文嫩叶', emoji: '🌿', exp: 20, mood: 15 },
  { code: 'english_candy', name: '英语糖果', emoji: '🍬', exp: 20, mood: 15 },
]

export const PET_TOUCH_QUOTES = [
  '今天做题太棒啦！',
  '摸摸头，充满能量啦！',
  '我们一起冲刺 100 分吧！',
  '你是我最喜欢的学习伙伴！',
  '每天进步一点点就超厉害！',
]

/** 升级所需经验公式（分段线性递增） */
export function getNextLevelExp(level = 1) {
  const lv = Math.max(1, Number(level) || 1)
  if (lv <= 5) return 50 + (lv - 1) * 20
  if (lv <= 30) return 150 + (lv - 6) * 15
  return 550 + (lv - 31) * 25
}

/** 由等级映射进化阶段 1~5 */
export function getStageByLevel(level = 1) {
  const lv = Math.max(1, Number(level) || 1)
  const found = PET_STAGE_CONFIGS.find((s) => lv >= s.minLevel && lv <= s.maxLevel)
  return found ? found.stage : 5
}

export function getStageConfig(stageId = 1) {
  return PET_STAGE_CONFIGS.find((s) => s.stage === stageId) || PET_STAGE_CONFIGS[0]
}

/** 由总经验推导当前 level、currentExp、stage 与已解锁阶段 */
export function derivePetFromTotalExp(totalExp = 0) {
  let rem = Math.max(0, Number(totalExp) || 0)
  let level = 1
  while (rem >= getNextLevelExp(level) && level < 999) {
    rem -= getNextLevelExp(level)
    level += 1
  }
  const stage = getStageByLevel(level)
  const unlockedStages = Array.from({ length: stage }, (_, i) => i + 1)
  return { level, currentExp: rem, totalExp: Math.max(0, Number(totalExp) || 0), stage, unlockedStages }
}

/** 惰性计算心情衰减：超过 24 小时未互动，每天 -10，最低保底 40 */
export function calculateMoodDecay(state, now = new Date()) {
  const baseMood = Math.min(100, Math.max(40, Number(state?.mood ?? 80)))
  const lastMs = state?.lastInteractAt ? new Date(state.lastInteractAt).getTime() : NaN
  if (!Number.isFinite(lastMs)) return baseMood
  const diffDays = Math.floor((now.getTime() - lastMs) / (1000 * 60 * 60 * 24))
  if (diffDays <= 0) return baseMood
  return Math.max(40, baseMood - diffDays * 10)
}

/** 生成默认/规范化后的宠物状态（无损兼容老版本 { name, exp, mood, lastFedDate }） */
export function normalizePetState(raw = {}, now = new Date()) {
  const totalExp = Math.max(0, Number(raw?.totalExp ?? raw?.exp ?? 0))
  const derived = derivePetFromTotalExp(totalExp)
  const prevUnlocked = Array.isArray(raw?.unlockedStages) ? raw.unlockedStages : []
  const unlockedStages = Array.from(new Set([...derived.unlockedStages, ...prevUnlocked.filter((n) => n >= 1 && n <= 5)])).sort(
    (a, b) => a - b,
  )
  const invRaw = raw?.inventory && typeof raw.inventory === 'object' ? raw.inventory : {}
  const baseState = {
    petCode: String(raw?.petCode || 'xiaobulong'),
    name: String(raw?.name || raw?.nickname || '小步龙'),
    exp: derived.totalExp, // 保持兼容旧字段
    totalExp: derived.totalExp,
    currentExp: derived.currentExp,
    level: derived.level,
    stage: derived.stage,
    mood: Math.min(100, Math.max(40, Number(raw?.mood ?? 80))),
    lastFedDate: String(raw?.lastFedDate || ''),
    lastPettedDate: String(raw?.lastPettedDate || ''),
    lastInteractAt: String(raw?.lastInteractAt || now.toISOString()),
    unlockedStages,
    inventory: {
      math_fruit: Math.max(0, Number(invRaw.math_fruit) || 0),
      chinese_leaf: Math.max(0, Number(invRaw.chinese_leaf) || 0),
      english_candy: Math.max(0, Number(invRaw.english_candy) || 0),
    },
  }
  baseState.mood = calculateMoodDecay(baseState, now)
  return baseState
}

/** 发放经验并处理跨级升级与阶段进化（纯函数） */
export function applyExpGain(state, rawExp, moodDelta = 0, now = new Date()) {
  const safeState = normalizePetState(state, now)
  const moodBonusApplied = safeState.mood >= 80
  const baseGain = Math.max(0, Number(rawExp) || 0)
  const expGained = moodBonusApplied ? Math.round(baseGain * 1.2) : baseGain

  let level = safeState.level
  let currentExp = safeState.currentExp + expGained
  const totalExp = safeState.totalExp + expGained
  const fromLevel = safeState.level
  const fromStage = safeState.stage

  while (currentExp >= getNextLevelExp(level) && level < 999) {
    currentExp -= getNextLevelExp(level)
    level += 1
  }

  const toStage = getStageByLevel(level)
  const unlockedStages = Array.from(new Set([...safeState.unlockedStages, toStage])).sort((a, b) => a - b)

  const nextState = {
    ...safeState,
    exp: totalExp,
    totalExp,
    currentExp,
    level,
    stage: toStage,
    mood: Math.min(100, Math.max(40, safeState.mood + (Number(moodDelta) || 0))),
    lastInteractAt: now.toISOString(),
    unlockedStages,
  }

  return {
    expGained,
    moodBonusApplied,
    didLevelUp: level > fromLevel,
    fromLevel,
    toLevel: level,
    didEvolve: toStage > fromStage,
    fromStage,
    toStage,
    nextState,
  }
}

/** 生成用于卡片展示的宠物派生视图信息 */
export function buildPetView(rawState, now = new Date()) {
  const st = normalizePetState(rawState, now)
  const cfg = getStageConfig(st.stage)
  const needTotal = getNextLevelExp(st.level)
  const progress = Math.min(100, Math.round((st.currentExp / Math.max(1, needTotal)) * 100))
  const nextExp = Math.max(0, needTotal - st.currentExp)
  const totalFood = st.inventory.math_fruit + st.inventory.chinese_leaf + st.inventory.english_candy
  return {
    ...st,
    ...cfg,
    desc: cfg.description,
    needTotal,
    progress,
    nextExp,
    isMax: st.level >= 999,
    moodBonus: st.mood >= 80,
    totalFood,
  }
}
```

## File: utils/recordingStore.js
```javascript
// =========================================================================
// 讲题录音存储：元数据与音频 Blob 分表存 IndexedDB（DB v2）
// - clips_meta 仅存轻量元数据（建 childId / createdAt 索引），列表/角标零 Blob 读取
// - clips_blob 仅按 id 存二进制 Blob，点击播放或导出备份时才读取
// - 自动兼容并迁移 v1（clips 单表）历史录音，不丢失任何用户数据
// =========================================================================
const DB_NAME = 'xiaobu-retell-recordings'
const LEGACY_STORE = 'clips'
const META_STORE = 'clips_meta'
const BLOB_STORE = 'clips_blob'
const DB_VERSION = 2

let dbPromise = null

function openDb() {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('当前浏览器不支持 IndexedDB'))
      return
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = (event) => {
      const db = req.result
      const tx = req.transaction
      if (!db.objectStoreNames.contains(META_STORE)) {
        const metaOs = db.createObjectStore(META_STORE, { keyPath: 'id' })
        metaOs.createIndex('childId', 'childId', { unique: false })
        metaOs.createIndex('createdAt', 'createdAt', { unique: false })
      }
      if (!db.objectStoreNames.contains(BLOB_STORE)) {
        db.createObjectStore(BLOB_STORE, { keyPath: 'id' })
      }
      // v1 -> v2 无损迁移：把旧 clips 表拆分到 clips_meta + clips_blob
      if (event.oldVersion > 0 && event.oldVersion < 2 && db.objectStoreNames.contains(LEGACY_STORE)) {
        const legacyOs = tx.objectStore(LEGACY_STORE)
        const metaOs = tx.objectStore(META_STORE)
        const blobOs = tx.objectStore(BLOB_STORE)
        legacyOs.openCursor().onsuccess = (e) => {
          const cursor = e.target.result
          if (!cursor) {
            try {
              db.deleteObjectStore(LEGACY_STORE)
            } catch {}
            return
          }
          const { blob, ...meta } = cursor.value || {}
          if (meta.id) {
            metaOs.put({ ...meta, childId: String(meta.childId || 'default') })
            if (blob) blobOs.put({ id: String(meta.id), blob })
          }
          cursor.continue()
        }
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => {
      dbPromise = null
      reject(req.error || new Error('打开录音库失败'))
    }
  })
  return dbPromise
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error || new Error('录音库操作失败'))
    tx.onabort = () => reject(tx.error || new Error('录音库操作中断'))
  })
}

/** 保存一段录音，返回元数据（不含 blob） */
export async function saveRecording({ id, childId, wrongId, prompt, answer, subject, seconds }, blob) {
  const db = await openDb()
  const meta = {
    id: String(id),
    childId: String(childId || 'default'),
    wrongId: wrongId == null ? '' : String(wrongId),
    prompt: String(prompt || ''),
    answer: String(answer || ''),
    subject: String(subject || ''),
    seconds: Number(seconds) || 0,
    createdAt: new Date().toISOString(),
  }
  const tx = db.transaction([META_STORE, BLOB_STORE], 'readwrite')
  tx.objectStore(META_STORE).put(meta)
  tx.objectStore(BLOB_STORE).put({ id: meta.id, blob })
  await txDone(tx)
  return meta
}

/** 按孩子列出录音元数据（新→旧），利用 childId 索引，零 Blob 读取 */
export async function listRecordings(childId) {
  const db = await openDb()
  const cid = String(childId || 'default')
  return new Promise((resolve, reject) => {
    const tx = db.transaction(META_STORE, 'readonly')
    const req = tx.objectStore(META_STORE).index('childId').getAll(cid)
    req.onsuccess = () => {
      const rows = (req.result || []).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      resolve(rows)
    }
    req.onerror = () => reject(req.error || new Error('读取录音列表失败'))
  })
}

/** 取录音 Blob */
export async function getRecordingBlob(id) {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BLOB_STORE, 'readonly')
    const req = tx.objectStore(BLOB_STORE).get(String(id))
    req.onsuccess = () => resolve(req.result?.blob || null)
    req.onerror = () => reject(req.error || new Error('读取录音失败'))
  })
}

/** 删除录音（同步清理元数据与二进制表） */
export async function deleteRecording(id) {
  const db = await openDb()
  const key = String(id)
  const tx = db.transaction([META_STORE, BLOB_STORE], 'readwrite')
  tx.objectStore(META_STORE).delete(key)
  tx.objectStore(BLOB_STORE).delete(key)
  await txDone(tx)
}

/** 录音条数（直接走 childId 索引 count，不读取任何数据体） */
export async function countRecordings(childId) {
  const db = await openDb()
  const cid = String(childId || 'default')
  return new Promise((resolve, reject) => {
    const tx = db.transaction(META_STORE, 'readonly')
    const req = tx.objectStore(META_STORE).index('childId').count(cid)
    req.onsuccess = () => resolve(Number(req.result) || 0)
    req.onerror = () => reject(req.error || new Error('统计录音失败'))
  })
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '')
    reader.onerror = () => reject(new Error('读取录音失败'))
    reader.readAsDataURL(blob)
  })
}

function base64ToBlob(b64, type) {
  const bin = atob(b64 || '')
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: type || 'audio/webm' })
}

/**
 * 把某个孩子的全部录音导出为可下载的 JSON 备份（含音频 base64）。
 * 用于两台平板间手动迁移 / 长期归档；恢复用 importRecordingBackup。
 */
export async function exportRecordingBackup(childId) {
  const metas = await listRecordings(childId)
  const clips = []
  for (const meta of metas) {
    const blob = await getRecordingBlob(meta.id)
    if (!blob) continue
    clips.push({ ...meta, data: await blobToBase64(blob), mime: blob.type || 'audio/webm' })
  }
  return { format: 'xiaobu-retell-backup', version: 1, childId: String(childId || 'default'), exportedAt: new Date().toISOString(), clips }
}

/** 从备份 JSON 恢复录音；按 id 去重（已存在则跳过），返回新增条数 */
export async function importRecordingBackup(payload) {
  if (!payload || payload.format !== 'xiaobu-retell-backup' || !Array.isArray(payload.clips)) {
    throw new Error('不是有效的讲题录音备份文件')
  }
  const db = await openDb()
  const existing = new Set(
    await new Promise((resolve, reject) => {
      const tx = db.transaction(META_STORE, 'readonly')
      const req = tx.objectStore(META_STORE).getAllKeys()
      req.onsuccess = () => resolve((req.result || []).map(String))
      req.onerror = () => reject(req.error || new Error('读取录音索引失败'))
    }),
  )
  let added = 0
  const tx = db.transaction([META_STORE, BLOB_STORE], 'readwrite')
  const metaOs = tx.objectStore(META_STORE)
  const blobOs = tx.objectStore(BLOB_STORE)
  for (const clip of payload.clips) {
    const id = String(clip.id || '')
    if (!id || existing.has(id) || !clip.data) continue
    metaOs.put({
      id,
      childId: String(clip.childId || payload.childId || 'default'),
      wrongId: String(clip.wrongId || ''),
      prompt: String(clip.prompt || ''),
      answer: String(clip.answer || ''),
      subject: String(clip.subject || ''),
      seconds: Number(clip.seconds) || 0,
      createdAt: String(clip.createdAt || new Date().toISOString()),
    })
    blobOs.put({ id, blob: base64ToBlob(clip.data, clip.mime) })
    existing.add(id)
    added++
  }
  await txDone(tx)
  return added
}
```

## File: App.vue
```vue
<template>
  <!-- 启动加载 -->
  <div v-if="view === 'loading'" class="h-full w-full flex flex-col items-center justify-center bg-[#FAF6ED] text-stone-500 gap-3">
    <div class="text-5xl animate-float">🦁</div>
    <div class="text-sm font-extrabold">小步成长乐园 加载中...</div>
  </div>

  <!-- 视图 1：登录 / 注册 -->
  <AuthView v-else-if="view === 'auth'" />

  <!-- 视图 2：首次登录引导 -->
  <OnboardingView v-else-if="view === 'onboarding'" />

  <!-- 视图 3：主应用（手机竖屏底部导航 / 平板横屏左侧固定侧边栏） -->
  <div v-else class="app-root h-screen w-screen overflow-hidden flex flex-col bg-[#FAF6ED]">
    <div class="flex-1 flex flex-col md:flex-row h-full overflow-hidden">
      <AppNav />

      <!-- 右侧主容器（顶部状态栏 + 滚动内容区） -->
      <div class="flex-1 flex flex-col h-full overflow-hidden min-w-0">
        <AppHeader :eye-formatted="eyeFormatted" :eye-running="eyeRunning" @toggle-eye="toggleEye" @hard-lock="triggerHardLock" />

        <main
          id="main-content"
          class="flex-1 overflow-y-auto no-scrollbar p-3 sm:p-5 pb-24 md:pb-8 max-w-5xl w-full mx-auto"
        >
          <KeepAlive :max="4">
            <component :is="activeTabComponent" :key="ui.tab" />
          </KeepAlive>
        </main>
      </div>
    </div>
  </div>

  <!-- 全屏护眼硬锁屏 / 通用弹窗 / 小步龙进化庆典 / 顶部 Toast -->
  <EyeLockModal @unlocked="onEyeUnlocked" />
  <AppModal />
  <EvolutionCelebrationModal />
  <ToastHost />
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, defineAsyncComponent } from 'vue'
import AuthView from './components/AuthView.vue'
import OnboardingView from './components/OnboardingView.vue'
import AppNav from './components/AppNav.vue'
import AppHeader from './components/AppHeader.vue'
import DailyHub from './components/DailyHub.vue'
import EyeLockModal from './components/EyeLockModal.vue'
import AppModal from './components/AppModal.vue'
import EvolutionCelebrationModal from './components/pet/EvolutionCelebrationModal.vue'
import ToastHost from './components/ToastHost.vue'

import { store, initStore } from './store/app.js'
import { ui, openEyeLock, showToast } from './store/ui.js'
import { speak, stopSpeaking, unlockAudio } from './utils/audio.js'

// 首屏仅静态加载 DailyHub，其余重型模块按需异步加载，配合 KeepAlive 兼顾首屏速度与切换状态
const TAB_COMPONENTS = {
  today: DailyHub,
  challenge: defineAsyncComponent(() => import('./components/ChallengeModule.vue')),
  explore: defineAsyncComponent(() => import('./components/ExploreModule.vue')),
  growth: defineAsyncComponent(() => import('./components/GrowthCenter.vue')),
  study: defineAsyncComponent(() => import('./components/StudyHub.vue')),
  math: defineAsyncComponent(() => import('./components/MathModule.vue')),
  chinese: defineAsyncComponent(() => import('./components/ChineseModule.vue')),
  english: defineAsyncComponent(() => import('./components/EnglishModule.vue')),
  focus: defineAsyncComponent(() => import('./components/FocusModule.vue')),
  vault: defineAsyncComponent(() => import('./components/VaultModule.vue')),
  parent: defineAsyncComponent(() => import('./components/ParentDashboard.vue')),
}

const activeTabComponent = computed(() => TAB_COMPONENTS[ui.tab] || DailyHub)

const view = computed(() => {
  if (!store.booted) return 'loading'
  if (!store.session || !store.profile) return 'auth'
  if (!store.profile.onboarded) return 'onboarding'
  return 'app'
})

// =========================================================================
// 护眼倒计时与硬锁屏
// =========================================================================
const eyeSecondsLeft = ref(15 * 60)
const eyeRunning = ref(false)
let eyeTimer = null

const eyeFormatted = computed(() => {
  const m = String(Math.floor(eyeSecondsLeft.value / 60)).padStart(2, '0')
  const s = String(eyeSecondsLeft.value % 60).padStart(2, '0')
  return `${m}:${s}`
})

function resetEyeTimer() {
  eyeSecondsLeft.value = (store.profile?.eyeLimitMin || 15) * 60
  eyeRunning.value = true
}

function toggleEye() {
  eyeRunning.value = !eyeRunning.value
}

function triggerHardLock() {
  eyeRunning.value = false
  openEyeLock()
  speak('小朋友，眼睛累啦，休息一下吧！')
}

function onEyeUnlocked() {
  resetEyeTimer()
  showToast('已解锁并续时')
}

watch(view, (v) => {
  if (v === 'app') {
    resetEyeTimer()
  } else {
    eyeRunning.value = false
    stopSpeaking()
  }
})

// 切换功能模块时立即停止上一个模块的朗读/音频
watch(() => ui.tab, () => {
  stopSpeaking()
})

// =========================================================================
// 生命周期
// =========================================================================
function onFirstGesture() {
  unlockAudio()
  window.removeEventListener('pointerdown', onFirstGesture)
}

onMounted(() => {
  initStore()
  window.addEventListener('pointerdown', onFirstGesture)
  eyeTimer = setInterval(() => {
    if (view.value !== 'app' || !eyeRunning.value || ui.eyeLock.visible) return
    if (eyeSecondsLeft.value > 0) {
      eyeSecondsLeft.value--
      if (eyeSecondsLeft.value === 0) triggerHardLock()
    }
  }, 1000)
})

onBeforeUnmount(() => {
  clearInterval(eyeTimer)
  window.removeEventListener('pointerdown', onFirstGesture)
})
</script>
```

## File: main.js
```javascript
import { createApp } from 'vue'
import App from './App.vue'
import './style.css'

createApp(App).mount('#app')
```

## File: style.css
```css
@import "tailwindcss";

@theme {
  --breakpoint-xs: 420px;
  --font-sans: "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Rounded Mplus 1c", sans-serif;
}

html,
body,
#app {
  height: 100%;
  height: 100dvh;
}

body {
  margin: 0;
  font-family: var(--font-sans);
  background-color: #faf6ed; /* 温暖护眼纸质米黄色 */
  color: #4a3f35;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
  overscroll-behavior-y: none;
}

input,
textarea {
  user-select: text;
}

.no-scrollbar::-webkit-scrollbar {
  display: none;
}
.no-scrollbar {
  -ms-overflow-style: none;
  scrollbar-width: none;
}

.btn-bounce {
  transition:
    transform 0.12s cubic-bezier(0.34, 1.56, 0.64, 1),
    box-shadow 0.12s ease,
    opacity 0.15s ease;
}
.btn-bounce:active:not(:disabled) {
  transform: scale(0.94);
}

ruby {
  ruby-align: center;
  margin: 0 3px;
}
rt {
  font-size: 0.52em;
  color: #ea580c;
  font-weight: 700;
}

/* 田字格背景 */
.tianzige {
  background-color: #fffdf8;
  background-image:
    linear-gradient(to right, transparent 49.5%, #f5d0a9 49.5%, #f5d0a9 50.5%, transparent 50.5%),
    linear-gradient(to bottom, transparent 49.5%, #f5d0a9 49.5%, #f5d0a9 50.5%, transparent 50.5%);
}

@keyframes popIn {
  0% {
    transform: scale(0.88);
    opacity: 0;
  }
  70% {
    transform: scale(1.02);
    opacity: 1;
  }
  100% {
    transform: scale(1);
    opacity: 1;
  }
}
.animate-pop {
  animation: popIn 0.25s ease-out forwards;
}

@keyframes shake {
  0%,
  100% {
    transform: translateX(0);
  }
  20%,
  60% {
    transform: translateX(-6px);
  }
  40%,
  80% {
    transform: translateX(6px);
  }
}
.animate-shake {
  animation: shake 0.35s ease-in-out;
}

@keyframes float {
  0%,
  100% {
    transform: translateY(0px);
  }
  50% {
    transform: translateY(-5px);
  }
}
.animate-float {
  animation: float 2.6s ease-in-out infinite;
}

.confetti-piece {
  position: fixed;
  width: 10px;
  height: 10px;
  border-radius: 3px;
  pointer-events: none;
  z-index: 9999;
  animation: confettiFall 1.1s ease-out forwards;
}
@keyframes confettiFall {
  0% {
    transform: translateY(0) rotate(0deg) scale(1);
    opacity: 1;
  }
  100% {
    transform: translateY(180px) rotate(540deg) scale(0.5);
    opacity: 0;
  }
}

/* 安全区适配（Android WebView / iOS 刘海屏 / 平板） */
.app-root {
  padding-left: env(safe-area-inset-left, 0px);
  padding-right: env(safe-area-inset-right, 0px);
}
.safe-bottom-nav {
  padding-bottom: calc(0.375rem + env(safe-area-inset-bottom, 0px));
}
@media (min-width: 768px) {
  .safe-bottom-nav {
    padding-bottom: 1.25rem;
    padding-left: calc(0.25rem + env(safe-area-inset-left, 0px));
  }
}
```
