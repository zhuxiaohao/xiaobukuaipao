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
let remoteUnavailableUntil = 0
let inflightSyncPromise = null

export function isRemoteEnabled() {
  if (typeof window === 'undefined') return false
  if (window.__XIAOBU_REMOTE_API__ === true || import.meta.env.DEV) return true
  if (Date.now() < remoteUnavailableUntil) return false
  return window.location.protocol === 'http:' || window.location.protocol === 'https:'
}

export function markRemoteUnavailable(cooldownMs = 5 * 60 * 1000) {
  remoteUnavailableUntil = Date.now() + cooldownMs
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
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' }, cache: 'no-cache' })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}

export async function fetchManifest() {
  try {
    return await fetchJson('/manage-api/sync/manifest')
  } catch (err) {
    // 静态部署无后端 API 时（非 DEV 且未显式注入标记），本会话静默降级不再重复探测
    if (
      typeof window !== 'undefined' &&
      window.__XIAOBU_REMOTE_API__ !== true &&
      !import.meta.env.DEV &&
      /HTTP 404|HTTP 5\d\d|SyntaxError|JSON/i.test(String(err?.message || err))
    ) {
      markRemoteUnavailable()
    }
    throw err
  }
}

/**
 * 同步题库内容：
 * - 无变化：直接返回本地缓存
 * - 有变化：按学段增量拉取；变化过多或首次同步则拉取全量
 */
export function syncContent() {
  if (inflightSyncPromise) return inflightSyncPromise
  inflightSyncPromise = runSyncContent().finally(() => {
    inflightSyncPromise = null
  })
  return inflightSyncPromise
}

async function runSyncContent() {
  if (!isRemoteEnabled()) return { updated: false, terms: null, meta: null, manifest: null, hadPrevious: false, changedCount: 0, reason: 'disabled' }

  const manifest = await fetchManifest()
  const cache = await readTermsCacheAsync()
  const localHashes = cache.meta?.termHashes || {}
  const needFull = !cache.terms || !Object.keys(cache.terms).length
  const hasManifestTerms = Boolean(manifest?.terms && typeof manifest.terms === 'object' && !Array.isArray(manifest.terms))
  const manifestTerms = hasManifestTerms ? manifest.terms : {}
  const manifestTermIds = Object.keys(manifestTerms)
  const changedIds = manifestTermIds.filter((id) => needFull || localHashes[id] !== manifestTerms[id]?.hash)
  const removedIds = hasManifestTerms && manifestTermIds.length > 0 && cache.terms
    ? Object.keys(cache.terms).filter((id) => !Object.prototype.hasOwnProperty.call(manifestTerms, id))
    : []
  const revisionChanged = !cache.meta || cache.meta.revision !== manifest.revision

  if (!changedIds.length && !removedIds.length && !revisionChanged && cache.terms) {
    return { updated: false, terms: cache.terms, meta: cache.meta, manifest, hadPrevious: true, changedCount: 0 }
  }

  // 灰度发布：未命中灰度的设备继续使用本地缓存
  const pct = Number(manifest?.rolloutPercent ?? 100)
  if (cache.meta && cache.terms && pct < 100 && deviceBucket() >= pct) {
    return { updated: false, terms: cache.terms, meta: cache.meta, manifest, hadPrevious: true, changedCount: 0, reason: 'rollout' }
  }

  let nextTerms = { ...(cache.terms || {}) }
  let changedCount = 0
  let usedFullCurriculum = false

  if (needFull || changedIds.length > 2) {
    const full = await fetchJson('/manage-api/curriculum')
    if (!full || !full.terms || typeof full.terms !== 'object') throw new Error('题库数据格式异常')
    nextTerms = full.terms
    changedCount = Object.keys(full.terms).length
    usedFullCurriculum = true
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
      usedFullCurriculum = true
    } else {
      for (const { id, r } of results) {
        nextTerms[id] = r.term
        changedCount++
      }
    }
  }

  if (!usedFullCurriculum && hasManifestTerms && manifestTermIds.length > 0) {
    for (const id of Object.keys(nextTerms)) {
      if (!Object.prototype.hasOwnProperty.call(manifestTerms, id)) {
        delete nextTerms[id]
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
