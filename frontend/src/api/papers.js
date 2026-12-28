// =========================================================================
// 后端固定真题卷库公开客户端（/manage-api/papers，带 localStorage 离线缓存）
// =========================================================================

const CACHE_PREFIX = 'xiaobu_remote_papers_v1_'

function cacheKey(subject, termId) {
  return `${CACHE_PREFIX}${subject || 'all'}_${termId || 'all'}`
}

function readCache(subject, termId) {
  try {
    const raw = localStorage.getItem(cacheKey(subject, termId))
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return parsed && Array.isArray(parsed.papers) ? parsed : null
  } catch {
    return null
  }
}

function writeCache(subject, termId, data) {
  try {
    localStorage.setItem(cacheKey(subject, termId), JSON.stringify(data))
  } catch {}
}

/**
 * 拉取已发布的固定真题卷；离线或接口未启动时平滑回退本地缓存或空数组
 * @returns {Promise<{ revision: number, papers: Array, offline: boolean }>}
 */
export async function fetchPublishedPapers({ subject = '', termId = '', timeoutMs = 6000, signal: extSignal } = {}) {
  const cached = readCache(subject, termId)
  if (typeof window === 'undefined' || (window.location.protocol !== 'http:' && window.location.protocol !== 'https:')) {
    return { revision: cached?.revision || 0, papers: cached?.papers || [], offline: true }
  }
  const params = new URLSearchParams()
  if (subject) params.set('subject', subject)
  if (termId) params.set('termId', termId)
  if (cached?.revision) params.set('sinceRevision', String(cached.revision))

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  const onExtAbort = () => ctrl.abort()
  if (extSignal) {
    if (extSignal.aborted) {
      clearTimeout(timer)
      return { revision: cached?.revision || 0, papers: cached?.papers || [], offline: false, aborted: true }
    }
    extSignal.addEventListener('abort', onExtAbort, { once: true })
  }
  try {
    const res = await fetch(`/manage-api/papers?${params.toString()}`, {
      signal: ctrl.signal,
      headers: { Accept: 'application/json' },
      cache: 'no-cache',
    })
    if (!res.ok) return { revision: cached?.revision || 0, papers: cached?.papers || [], offline: true }
    const data = await res.json()
    if (data?.unchanged && cached) {
      return { revision: cached.revision, papers: cached.papers, offline: false }
    }
    const normalized = {
      revision: Number(data?.revision) || 0,
      papers: Array.isArray(data?.papers) ? data.papers : [],
    }
    writeCache(subject, termId, normalized)
    return { ...normalized, offline: false }
  } catch (err) {
    if (extSignal?.aborted) {
      return { revision: cached?.revision || 0, papers: cached?.papers || [], offline: false, aborted: true }
    }
    return { revision: cached?.revision || 0, papers: cached?.papers || [], offline: true }
  } finally {
    clearTimeout(timer)
    if (extSignal) extSignal.removeEventListener('abort', onExtAbort)
  }
}
