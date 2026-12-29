// =========================================================================
// store/sync.js —— 本地持久化、云端防抖队列回放、题库与内容包自动同步
// DAG 层级：仅依赖 store/state.js
// =========================================================================
import { watch } from 'vue'
import * as pb from '../api/pb.js'
import { readTermsCache, readTermsCacheAsync, readPacksCache, syncContent, syncPacks, isRemoteEnabled } from '../api/contentSync.js'
import { showToast } from './ui.js'
import { mergeChildState } from '../api/pb.js'
import { store, activeTerm, isCloudMode, todayStr, createEmptyProfile, normalizeProfile, ensureDailyExtra } from './state.js'

export const ACCOUNTS_KEY = 'xiaobu_v2_accounts'
export const SESSION_KEY = 'xiaobu_v2_session'

// -------------------------------------------------------------------------
// 本地账号存储工具
// -------------------------------------------------------------------------
let accountsCache = { raw: null, data: null }

export function getLocalAccounts() {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY) || '{}'
    if (accountsCache.raw === raw && accountsCache.data) return accountsCache.data
    const parsed = JSON.parse(raw)
    const safe = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
    accountsCache = { raw, data: safe }
    return safe
  } catch {
    return {}
  }
}

let lastQuotaToastAt = 0
export function saveLocalAccounts(acc) {
  try {
    const raw = JSON.stringify(acc)
    localStorage.setItem(ACCOUNTS_KEY, raw)
    accountsCache = { raw, data: acc }
    return { ok: true }
  } catch (err) {
    const isQuota = err?.name === 'QuotaExceededError' || err?.code === 22
    if (isQuota && Date.now() - lastQuotaToastAt > 30000) {
      lastQuotaToastAt = Date.now()
      showToast('⚠️ 浏览器本地存储空间已满，请先到家长后台导出档案备份并清理旧录音')
    }
    return { ok: false, error: err }
  }
}

export function ensureAccountChildren(accEntry, username) {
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

export function syncChildrenListFromLocal(accEntry) {
  const children = accEntry?.children || {}
  store.childrenList = Object.entries(children).map(([id, c]) => ({
    id,
    nickname: c.nickname || '小朋友',
    avatar: c.avatar || '🦁',
    gradeTerm: c.gradeTerm || 'g1_s1',
    stars: c.stars ?? 0,
  }))
}

// -------------------------------------------------------------------------
// 跨标签页 localStorage 并发覆写保护
// -------------------------------------------------------------------------
/** 监听其他标签页写入账号库，自动无损合入当前孩子档案（不回写 localStorage，避免事件死循环） */
export function installCrossTabStorageSync() {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return () => {}
  }

  function onStorage(e) {
    if (e.key !== ACCOUNTS_KEY || !e.newValue || !store.profile || !store.session) return
    let accounts
    try {
      accounts = JSON.parse(e.newValue)
    } catch {
      return
    }
    const acc = accounts?.[store.session.username]
    if (!acc || typeof acc !== 'object') return
    const children = acc.children && typeof acc.children === 'object' ? acc.children : {}
    const cid = store.profile.childId || acc.activeChildId || 'default'
    const incoming = children[cid] || (acc.profile && acc.profile.childId === cid ? acc.profile : null)
    if (!incoming || typeof incoming !== 'object') return
    if (Number(incoming.stateVersion || 0) <= Number(store.profile.stateVersion || 0)) return

    const merged = mergeChildState(store.profile, incoming)
    const normalized = normalizeProfile(createEmptyProfile(store.profile.username || ''), merged)
    normalized.childId = cid
    store.profile = normalized
    const idx = store.childrenList.findIndex((c) => c.id === cid)
    const summary = {
      id: cid,
      nickname: normalized.nickname,
      avatar: normalized.avatar || '🦁',
      gradeTerm: normalized.gradeTerm,
      stars: normalized.stars ?? 0,
    }
    if (idx >= 0) store.childrenList[idx] = summary
    else store.childrenList.push(summary)
  }

  window.addEventListener('storage', onStorage)
  return () => window.removeEventListener('storage', onStorage)
}

// -------------------------------------------------------------------------
// 同步队列自动回放（防抖）
// -------------------------------------------------------------------------
let autoFlushTimer = null

export function scheduleAutoFlush() {
  if (!store.online || !isCloudMode.value) return
  clearTimeout(autoFlushTimer)
  autoFlushTimer = setTimeout(() => {
    if (store.pendingSync > 0) syncNow(true)
  }, 1500)
}

export function clearAutoFlushTimer() {
  clearTimeout(autoFlushTimer)
}

/** 持久化当前档案到本地账号库；云端模式下同时加入同步队列 */
export function saveProfile(markPending = true, { bumpVersion = true } = {}) {
  if (!store.session || !store.profile) return
  const p = store.profile
  if (bumpVersion) {
    p.stateVersion = (Number(p.stateVersion) || 0) + 1
  }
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
    // 消除双份全量深拷贝冗余：新写入仅保留 acc.children[cid]
    delete acc.profile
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
  if (store.syncing) return false
  store.syncing = true
  let res
  try {
    res = await pb.flushQueue(null, ({ childId, mergedState, syncedVersion }) => {
      if (mergedState && store.profile && (store.profile.childId || 'default') === (childId || 'default')) {
        const combined = mergeChildState(mergedState, store.profile)
        const normalized = normalizeProfile(createEmptyProfile(store.profile.username || ''), combined)
        normalized.childId = childId
        store.profile = normalized
        pb.setLastSyncedVersion(childId, syncedVersion)
        saveProfile(false, { bumpVersion: false })
      }
    })
  } finally {
    store.syncing = false
  }
  if (res.ok) {
    store.pendingSync = Number(res.remaining) || 0
    if (store.pendingSync > 0) {
      scheduleAutoFlush()
    } else if (!silent) {
      if (Number(res.droppedCount) > 0) {
        showToast(`⚠️ 已同步到云端，但跳过 ${res.droppedCount} 条无法恢复的异常记录，请检查学习数据`)
      } else {
        showToast('☁️ 学习进度已同步到云端')
      }
    }
    return true
  }
  store.pendingSync = res.remaining
  if (!silent) showToast(`同步失败：${res.error}`)
  return false
}

// -------------------------------------------------------------------------
// 远程题库与内容包自动同步
// -------------------------------------------------------------------------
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

const SILENT_CONTENT_SYNC_COOLDOWN_MS = 30 * 1000
let lastSilentSyncAt = 0

export async function checkContentSync({ silent = true } = {}) {
  if (!isRemoteEnabled()) return { updated: false }
  if (!store.online) {
    store.contentSync.status = 'offline'
    return { updated: false }
  }
  if (store.contentSync.updating) return { updated: false, reason: 'busy' }
  if (silent && Date.now() - lastSilentSyncAt < SILENT_CONTENT_SYNC_COOLDOWN_MS) {
    return { updated: false, reason: 'cooldown' }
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
    lastSilentSyncAt = Date.now()
    store.contentSync.updating = false
  }
}

let packsReqSeq = 0

export async function refreshPacks({ silent = true } = {}) {
  const seq = ++packsReqSeq
  const termId = activeTerm.value
  const date = todayStr()
  const cached = readPacksCache(termId, date)
  if (cached && seq === packsReqSeq && activeTerm.value === termId && todayStr() === date) {
    store.packs = { daily: cached.daily || null, weekly: cached.weekly || null }
  }
  const data = await syncPacks(termId, date)
  if (data && seq === packsReqSeq && activeTerm.value === termId && todayStr() === date) {
    store.packs = { daily: data.daily || null, weekly: data.weekly || null }
  }
  return store.packs
}

/** 跨日自动翻篇：检测到日期变化时重置今日任务与额外进度，并刷新当日内容包 */
export function checkDayRollover(nowDate = todayStr()) {
  const p = store.profile
  if (!p) return false
  if (p.lastDate === nowDate) return false
  p.lastDate = nowDate
  p.dailyTasks = { math: 0, chinese: 0, english: 0 }
  p.dailyExtra = null
  ensureDailyExtra(p, nowDate)
  p.claimedQuests = { date: nowDate, ids: [], bonusClaimed: false }
  if (!Array.isArray(p.historyDates)) p.historyDates = []
  if (!p.historyDates.includes(nowDate)) p.historyDates.push(nowDate)
  saveProfile(true)
  refreshPacks({ silent: true })
  return true
}

// 切换年级学期时自动刷新该学段的内容包
watch(activeTerm, () => {
  if (store.session) refreshPacks({ silent: true })
})
