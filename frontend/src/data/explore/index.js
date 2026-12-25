// =========================================================================
// 知识探索馆统一数据门面：8 大分类按需懒加载 + 双源合并 + 离线缓存降级
// =========================================================================
import { ref } from 'vue'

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

export const EXPLORE_CATEGORY_IDS = EXPLORE_CATEGORIES.filter((c) => c.id !== 'all').map((c) => c.id)
export const EXPLORE_TOTAL_BUILTIN = 160
const REMOTE_CACHE_KEY = 'xbkp_explore_remote_cache_v1'
const FETCH_TIMEOUT_MS = 3500

const CATEGORY_LOADERS = {
  science: () => import('./science.js'),
  space: () => import('./space.js'),
  history: () => import('./history.js'),
  geo: () => import('./geo.js'),
  coding: () => import('./coding.js'),
  reading: () => import('./reading.js'),
  art: () => import('./art.js'),
  life: () => import('./life.js'),
}

const categoryCache = new Map()
const remoteState = ref(loadRemoteCache())

function loadRemoteCache() {
  try {
    if (typeof localStorage === 'undefined') return { revision: 0, updatedAt: '', items: [], hiddenIds: [] }
    const raw = localStorage.getItem(REMOTE_CACHE_KEY)
    if (!raw) return { revision: 0, updatedAt: '', items: [], hiddenIds: [] }
    const parsed = JSON.parse(raw)
    return {
      revision: Number(parsed?.revision) || 0,
      updatedAt: typeof parsed?.updatedAt === 'string' ? parsed.updatedAt : '',
      items: Array.isArray(parsed?.items) ? parsed.items : [],
      hiddenIds: Array.isArray(parsed?.hiddenIds) ? parsed.hiddenIds : [],
    }
  } catch {
    return { revision: 0, updatedAt: '', items: [], hiddenIds: [] }
  }
}

function saveRemoteCache(next) {
  remoteState.value = next
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(REMOTE_CACHE_KEY, JSON.stringify(next))
  } catch {}
}

/** 加载单个分类分包（命中内存缓存直接返回） */
export async function loadExploreCategory(catId) {
  if (!CATEGORY_LOADERS[catId]) return []
  if (categoryCache.has(catId)) return categoryCache.get(catId)
  const mod = await CATEGORY_LOADERS[catId]()
  const list = Array.isArray(mod.default) ? mod.default : Object.values(mod).find(Array.isArray) || []
  categoryCache.set(catId, list)
  return list
}

/** 并行加载全部尚未缓存的分类分包 */
export async function loadAllExploreCategories() {
  await Promise.all(EXPLORE_CATEGORY_IDS.map((id) => loadExploreCategory(id)))
  return EXPLORE_CATEGORY_IDS.flatMap((id) => categoryCache.get(id) || [])
}

/** 获取当前内存里已加载的内置条目（同步） */
export function getLoadedBuiltinItems(catId = 'all') {
  if (catId && catId !== 'all') return categoryCache.get(catId) || []
  return EXPLORE_CATEGORY_IDS.flatMap((id) => categoryCache.get(id) || [])
}

/** 双源合并：builtin + remote（覆盖或追加），过滤 hiddenIds，pinned 优先排前 */
export function mergeExploreItems(builtinItems = [], remoteItems = [], hiddenIds = []) {
  const hiddenSet = new Set(hiddenIds || [])
  const map = new Map()
  for (const it of builtinItems || []) {
    if (it?.id && !hiddenSet.has(it.id)) map.set(it.id, it)
  }
  for (const it of remoteItems || []) {
    if (!it?.id || hiddenSet.has(it.id)) continue
    if (it.status && it.status !== 'published') continue
    map.set(it.id, it)
  }
  const merged = [...map.values()]
  return merged.sort((a, b) => {
    if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1
    return 0
  })
}

export function getRemoteExploreState() {
  return remoteState
}

/** 计算包含远端新增与屏蔽 ID 后的动态总篇数 */
export function getMergedTotalCount() {
  const hiddenSet = new Set(remoteState.value.hiddenIds || [])
  const builtinIds = new Set(EXPLORE_CATEGORY_IDS.flatMap((id) => (categoryCache.get(id) || []).map((x) => x.id)))
  let base = builtinIds.size ? [...builtinIds].filter((id) => !hiddenSet.has(id)).length : EXPLORE_TOTAL_BUILTIN
  if (!builtinIds.size) {
    // 未全量加载时粗略减去已屏蔽数，待加载完成精确刷新
    base = Math.max(0, EXPLORE_TOTAL_BUILTIN - hiddenSet.size)
    for (const r of remoteState.value.items || []) {
      if (r?.id && !hiddenSet.has(r.id) && r.status === 'published') base += 1
    }
    return base
  }
  for (const r of remoteState.value.items || []) {
    if (r?.id && !hiddenSet.has(r.id) && r.status === 'published' && !builtinIds.has(r.id)) base += 1
  }
  return base
}

function fetchWithTimeout(url, timeoutMs = FETCH_TIMEOUT_MS) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  return fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } }).finally(() => clearTimeout(timer))
}

/** 静默增量拉取后台已发布扩展条目（失败自动降级本地缓存） */
export async function syncRemoteExplore() {
  try {
    const rev = remoteState.value.revision || 0
    const res = await fetchWithTimeout(`/manage-api/explore?sinceRevision=${rev}`)
    if (!res.ok) return remoteState.value
    const ct = res.headers.get('content-type') || ''
    if (!ct.includes('application/json')) return remoteState.value
    const data = await res.json()
    if (data?.unchanged) {
      // 仅更新 hiddenIds 防止有变更
      if (Array.isArray(data.hiddenIds)) {
        saveRemoteCache({ ...remoteState.value, hiddenIds: data.hiddenIds })
      }
      return remoteState.value
    }
    const next = {
      revision: Number(data?.revision) || 0,
      updatedAt: typeof data?.updatedAt === 'string' ? data.updatedAt : '',
      items: Array.isArray(data?.items) ? data.items : [],
      hiddenIds: Array.isArray(data?.hiddenIds) ? data.hiddenIds : [],
    }
    saveRemoteCache(next)
    return next
  } catch {
    return remoteState.value
  }
}

/** 离线时令兜底：按当前月份从已加载条目中挑 1 篇作为今日好奇一问 */
export function pickOfflineSpotlight(items = [], date = new Date()) {
  const list = items.length ? items : getLoadedBuiltinItems('all')
  if (!list.length) return null
  const seed = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate()
  return list[seed % list.length]
}

/** 拉取当季/今日好奇一问（失败静默返回 null，由前端回退离线推荐） */
export async function fetchSeasonalSpotlight() {
  try {
    const res = await fetchWithTimeout('/manage-api/explore/seasonal')
    if (!res.ok) return null
    const ct = res.headers.get('content-type') || ''
    if (!ct.includes('application/json')) return null
    const data = await res.json()
    if (!data?.spotlightItem && !data?.dailyPickId) return null
    return data
  } catch {
    return null
  }
}
