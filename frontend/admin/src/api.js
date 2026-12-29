// 管理后台 API 客户端：统一附带 Bearer 令牌、处理 401 与错误信息
import { localDateStr } from '../../../shared/date-rng.mjs'

const TOKEN_KEY = 'xiaobu_admin_token'
const REQUEST_TIMEOUT_MS = 15000

function isTimeoutError(err, ctrl) {
  return err?.name === 'AbortError' || ctrl.signal.aborted
}

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || ''
  } catch {
    return ''
  }
}

export function setToken(token) {
  try {
    localStorage.setItem(TOKEN_KEY, token || '')
  } catch {}
}

export function clearToken() {
  try {
    localStorage.removeItem(TOKEN_KEY)
  } catch {}
}

function emitUnauthorized() {
  clearToken()
  window.dispatchEvent(new Event('xiaobu-admin-unauthorized'))
}

/**
 * @param {string} path 以 / 开头，如 /admin/curriculum
 * @param {{method?: string, body?: any, auth?: boolean}} options
 */
export async function api(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = getToken()
  if (auth && token) headers.Authorization = `Bearer ${token}`

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS)
  try {
    let res
    try {
      res = await fetch(`/manage-api${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        cache: 'no-store',
        signal: ctrl.signal,
      })
    } catch (err) {
      if (isTimeoutError(err, ctrl)) {
        throw Object.assign(new Error('网络超时，请稍后重试'), { network: true, timeout: true })
      }
      throw Object.assign(new Error('无法连接到后台服务，请稍后重试'), { network: true })
    }

    const text = await res.text()
    let data = null
    if (text) {
      try {
        data = JSON.parse(text)
      } catch {}
    }

    if (res.status === 401 && auth) {
      emitUnauthorized()
      throw Object.assign(new Error(data?.error || '登录已过期，请重新登录'), { status: 401, data })
    }
    if (!res.ok) {
      throw Object.assign(new Error(data?.error || `请求失败（${res.status}）`), { status: res.status, data })
    }
    return data
  } catch (err) {
    if (isTimeoutError(err, ctrl)) {
      throw Object.assign(new Error('网络超时，请稍后重试'), { network: true, timeout: true })
    }
    throw err
  } finally {
    clearTimeout(timer)
  }
}

/** 下载题库导出 JSON（需要令牌，因此用 fetch 取 Blob） */
export async function downloadExport() {
  const token = getToken()
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS)
  try {
    let res
    try {
      res = await fetch('/manage-api/admin/export', {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        cache: 'no-store',
        signal: ctrl.signal,
      })
    } catch (err) {
      if (isTimeoutError(err, ctrl)) throw new Error('网络超时，请稍后重试')
      throw new Error('无法连接到后台服务')
    }
    if (res.status === 401) {
      emitUnauthorized()
      throw new Error('登录已过期，请重新登录')
    }
    if (!res.ok) {
      let msg = `导出失败（${res.status}）`
      try {
        const data = await res.json()
        if (data?.error) msg = data.error
      } catch {}
      throw new Error(msg)
    }
    const blob = await res.blob()
    const disposition = res.headers.get('Content-Disposition') || ''
    const match = /filename="?([^";]+)"?/.exec(disposition)
    const filename = match ? match[1] : `xiaobu-curriculum-${localDateStr()}.json`
    return { blob, filename }
  } catch (err) {
    if (isTimeoutError(err, ctrl)) throw new Error('网络超时，请稍后重试')
    throw err
  } finally {
    clearTimeout(timer)
  }
}
