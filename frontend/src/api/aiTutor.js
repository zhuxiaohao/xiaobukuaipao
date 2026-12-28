// =========================================================================
// api/aiTutor.js —— 可选 AI 辅学适配层（默认关闭，零外部请求）
// 云端部署（window.__XIAOBU_REMOTE_API__）时一律走同源 /manage-api/ai/* 代理：
// 100% 满足严格 CSP，且绝不在孩子平板的 localStorage 中存放 API Key。
// 若服务端未开启 XIAOBU_AI_ENABLED，静默回退传统静态解析，零报错。
// =========================================================================

const CONFIG_KEY = 'xiaobu_ai_tutor_cfg'
const REMOTE_PREFIX = '/manage-api/ai'
let remoteStatusCache = null // { enabled, remainingToday, at }
const STATUS_TTL_MS = 60 * 1000

function isRemoteMode() {
  return typeof window !== 'undefined' && !!window.__XIAOBU_REMOTE_API__
}

/** 云端模式下清除历史遗留的明文密钥配置，避免平板 localStorage 落盘 API Key */
export function purgeLegacyAiKey() {
  if (!isRemoteMode()) return
  try {
    if (localStorage.getItem(CONFIG_KEY)) localStorage.removeItem(CONFIG_KEY)
  } catch {}
}

export function getAiTutorConfig() {
  if (isRemoteMode()) {
    purgeLegacyAiKey()
    return { enabled: false, endpoint: '', apiKey: '', model: '' }
  }
  try {
    const raw = localStorage.getItem(CONFIG_KEY)
    if (!raw) return { enabled: false, endpoint: '', apiKey: '', model: '' }
    const parsed = JSON.parse(raw)
    return {
      enabled: !!parsed.enabled && !!parsed.endpoint,
      endpoint: String(parsed.endpoint || '').trim(),
      apiKey: String(parsed.apiKey || '').trim(),
      model: String(parsed.model || '').trim(),
    }
  } catch {
    return { enabled: false, endpoint: '', apiKey: '', model: '' }
  }
}

export function setAiTutorConfig(cfg) {
  if (isRemoteMode()) return // 云端模式由服务端托管密钥，禁止前端写入
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify({
      enabled: !!cfg?.enabled,
      endpoint: String(cfg?.endpoint || '').trim(),
      apiKey: String(cfg?.apiKey || '').trim(),
      model: String(cfg?.model || '').trim(),
    }))
  } catch {}
}

function isSafeAiEndpoint(endpoint) {
  const url = String(endpoint || '').trim()
  if (/^https:\/\//i.test(url)) return true
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(url)) return true
  return false
}

function createTimeoutSignal(ms = 12000) {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return { signal: AbortSignal.timeout(ms), cancel: () => {} }
  }
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), ms)
  return { signal: ctrl.signal, cancel: () => clearTimeout(timer) }
}

/** 探测服务端 AI 代理状态；仅返回 enabled/remainingToday，失败静默降级 */
export async function getAiProxyStatus({ force = false } = {}) {
  if (!isRemoteMode()) return { enabled: false, remainingToday: 0 }
  const now = Date.now()
  if (!force && remoteStatusCache && now - remoteStatusCache.at < STATUS_TTL_MS) {
    return remoteStatusCache
  }
  const timeout = createTimeoutSignal(4000)
  try {
    const res = await fetch(`${REMOTE_PREFIX}/status`, { signal: timeout.signal })
    if (!res.ok) throw new Error('status failed')
    const data = await res.json()
    remoteStatusCache = {
      enabled: !!data?.enabled,
      remainingToday: Number(data?.remainingToday) || 0,
      at: now,
    }
    if (remoteStatusCache.enabled) purgeLegacyAiKey()
    return remoteStatusCache
  } catch {
    return { enabled: false, remainingToday: 0 }
  } finally {
    timeout.cancel()
  }
}

export function isAiTutorEnabled() {
  if (isRemoteMode()) return !!remoteStatusCache?.enabled
  const cfg = getAiTutorConfig()
  return cfg.enabled && isSafeAiEndpoint(cfg.endpoint)
}

async function callProxy(path, payload) {
  const status = await getAiProxyStatus()
  if (!status.enabled || status.remainingToday <= 0) return null
  const timeout = createTimeoutSignal(12000)
  try {
    const res = await fetch(`${REMOTE_PREFIX}/${path}`, {
      method: 'POST',
      signal: timeout.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (res.status === 429) {
      let detail = ''
      try {
        const errData = await res.json()
        detail = String(errData?.error || '')
      } catch {}
      if (detail.includes('额度已用完')) {
        remoteStatusCache = { enabled: true, remainingToday: 0, at: Date.now() }
      }
      return null
    }
    if (!res.ok) return null
    const data = await res.json()
    const text = data?.text || null
    if (text && remoteStatusCache) {
      remoteStatusCache.remainingToday = Math.max(0, Number(remoteStatusCache.remainingToday || 0) - 1)
    }
    return text
  } catch {
    return null
  } finally {
    timeout.cancel()
  }
}

async function callLegacy(cfg, systemContent, userContent) {
  const timeout = createTimeoutSignal(12000)
  try {
    const res = await fetch(cfg.endpoint, {
      method: 'POST',
      signal: timeout.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: cfg.model || undefined,
        messages: [
          { role: 'system', content: systemContent },
          { role: 'user', content: userContent },
        ],
      }),
    })
    if (!res.ok) return null
    const data = await res.json()
    return data?.choices?.[0]?.message?.content || data?.text || null
  } catch {
    return null
  } finally {
    timeout.cancel()
  }
}

/**
 * 评估孩子费曼讲题录音/文字表达（未启用时直接返回 null，不发起任何外部请求）
 * @param {{ question: string, transcript?: string, audioBlob?: Blob }} params
 */
export async function evaluateRetell({ question, transcript = '' } = {}) {
  if (!transcript) return null
  if (isRemoteMode()) {
    return callProxy('evaluate-retell', { question: String(question || '').slice(0, 600), transcript: String(transcript).slice(0, 600) })
  }
  if (!isAiTutorEnabled()) return null
  return callLegacy(
    getAiTutorConfig(),
    '你是一位温柔鼓励的小学老师，用简短友好的中文点评孩子的讲题思路，最多两句话。',
    `题目：${question}\n孩子讲解：${transcript}`,
  )
}

/**
 * 用儿童友好语气生成错题分步引导（未启用时直接返回 null，不发起任何外部请求）
 * @param {{ question: string, userAnswer?: string }} params
 */
export async function explainMistake({ question, userAnswer = '' } = {}) {
  if (!question) return null
  if (isRemoteMode()) {
    return callProxy('explain-mistake', { question: String(question).slice(0, 600), userAnswer: String(userAnswer || '').slice(0, 600) })
  }
  if (!isAiTutorEnabled()) return null
  return callLegacy(
    getAiTutorConfig(),
    '你是一位耐心的小学老师，用3步以内简单易懂的语言引导孩子自己找出答案，不要直接批评。',
    `题目：${question}\n孩子回答：${userAnswer || '未作答'}`,
  )
}
