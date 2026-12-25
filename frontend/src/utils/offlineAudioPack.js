// =========================================================================
// 按学期一键预缓存离线音频包（Offline Audio Pack Manager）
// 与 Workbox xiaobu-audio-v1 共用 Cache Storage；4 路并发、可随时取消
// =========================================================================
import { gardenAudioKey, sentenceAudioKey } from '../../../shared/audio-keys.mjs'
import { loadBuiltinTerm } from '../data/curriculum.js'
import { store } from '../store/state.js'

export const CACHE_NAME = 'xiaobu-audio-v1'
export const cacheSupported = typeof window !== 'undefined' && 'caches' in window
const CONCURRENCY = 4
const AVG_MP3_KB = 32

let manifestCache = null
let activeController = null

async function loadManifest() {
  if (manifestCache) return manifestCache
  const res = await fetch('/audio/manifest.json', { cache: 'no-store' })
  if (!res.ok) throw new Error('音频清单加载失败')
  manifestCache = await res.json()
  return manifestCache
}

/** 根据当前学期题库与音频清单推导该学期全部必需 MP3 URL */
export function buildTermAudioUrls(termData, manifestFiles = null) {
  const keys = new Set()
  const add = (k) => { if (k) keys.add(String(k).trim()) }
  for (const w of termData?.dictation || []) add(`dict_${w}`)
  for (const ch of termData?.hanzi || []) add(`hz_${ch}`)
  for (const u of termData?.chineseUnits || []) {
    for (const l of u.lessons || []) {
      for (const ch of l.chars || []) add(`hz_${ch}`)
      for (const ch of l.recognizeChars || []) add(`hz_${ch}`)
    }
    for (const g of u.garden || []) add(gardenAudioKey(g?.text || ''))
  }
  for (const p of termData?.pinyin || []) if (p?.answer) add(`py_${p.answer}`)
  for (const e of termData?.english || []) add(`en_${String(e.word || '').toLowerCase()}`)
  for (const u of termData?.englishUnits || []) {
    for (const s of u.keySentences || []) add(sentenceAudioKey(s?.en || ''))
  }
  for (const ph of termData?.phonics || []) {
    for (const l of ph.letters || []) add(`ph_${l}`)
    add(`en_${String(ph.word || '').toLowerCase()}`)
  }
  for (const poem of termData?.poems || []) add(`poem_${poem.title}`)

  const fileMap = manifestFiles && typeof manifestFiles === 'object' ? manifestFiles : null
  const urls = new Set()
  for (const key of keys) {
    const entry = fileMap ? fileMap[key] : null
    if (fileMap && !entry) continue
    urls.add(`/audio/${entry?.file || `${key}.mp3`}`)
  }
  return [...urls]
}

async function resolveTermUrls(termKey) {
  const manifest = await loadManifest()
  const termData = store.remoteTerms?.[termKey]
    || store.builtinTerms?.[termKey]
    || await loadBuiltinTerm(termKey)
    || {}
  return buildTermAudioUrls(termData, manifest.files)
}

/** 已缓存音频数 / 估算占用 MB / 百分比 */
export async function getAudioCacheStats(termKey = 'g1_s1') {
  if (!cacheSupported) return { cached: 0, total: 0, pct: 0, mb: 0 }
  const urls = await resolveTermUrls(termKey)
  const cache = await caches.open(CACHE_NAME)
  let cached = 0
  let bytes = 0
  for (const url of urls) {
    const hit = await cache.match(url)
    if (!hit) continue
    cached++
    const len = Number(hit.headers.get('content-length'))
    bytes += Number.isFinite(len) && len > 0 ? len : AVG_MP3_KB * 1024
  }
  return {
    cached,
    total: urls.length,
    pct: urls.length ? Math.round((cached / urls.length) * 100) : 0,
    mb: Math.round((bytes / 1024 / 1024) * 10) / 10,
  }
}

export function cancelAudioPackDownload() {
  activeController?.abort()
  activeController = null
}

/** 4 路并发缓存当前学期全部音频；返回 { cached, total, cancelled } */
export async function startAudioPackDownload(termKey = 'g1_s1', onProgress = null) {
  if (!cacheSupported) throw new Error('当前浏览器不支持离线缓存')
  cancelAudioPackDownload()
  const ctrl = new AbortController()
  activeController = ctrl
  const urls = await resolveTermUrls(termKey)
  const cache = await caches.open(CACHE_NAME)
  let done = 0
  let cachedCount = 0
  let cursor = 0
  let cancelled = false

  async function worker() {
    while (cursor < urls.length) {
      if (ctrl.signal.aborted) { cancelled = true; return }
      const url = urls[cursor++]
      try {
        if (!(await cache.match(url))) {
          const res = await fetch(url, { signal: ctrl.signal })
          if (res.ok) {
            await cache.put(url, res.clone())
            cachedCount++
          }
        } else {
          cachedCount++
        }
      } catch (err) {
        if (ctrl.signal.aborted) { cancelled = true; return }
        // 单条失败不中断整包，下次可重试补齐
      }
      done++
      onProgress?.(done, urls.length)
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, urls.length) }, () => worker()))
  if (activeController === ctrl) activeController = null
  return { cached: cachedCount, total: urls.length, cancelled }
}

/** 清空音频缓存释放平板空间，返回被清理的条数 */
export async function clearAudioCache() {
  if (!cacheSupported) return 0
  const cache = await caches.open(CACHE_NAME)
  const keys = await cache.keys()
  await caches.delete(CACHE_NAME)
  return keys.length
}
