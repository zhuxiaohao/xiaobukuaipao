// =========================================================================
// AI 辅学同源安全代理（消除浏览器 CSP 拦截与平板 localStorage 明文密钥）
// - 仅在服务端环境变量 XIAOBU_AI_ENABLED=1 时启用，默认完全关闭
// - 所有外部大模型请求经 SSRF 校验、IP 频控与全局日配额后才转发
// - 对外仅暴露 enabled / remainingToday，绝不泄露 API Key 与完整 Endpoint
// =========================================================================
import { assertSafeFeedUrl } from '../lib/ssrf.mjs'
import { readJsonBody, sendJson } from '../lib/http.mjs'
import { localDateStr } from '../../../shared/date-rng.mjs'

const MAX_INPUT_CHARS = 600
const MAX_OUTPUT_CHARS = 600
const IP_WINDOW_MS = 60 * 1000
const IP_MAX_REQUESTS = 10
const REQUEST_TIMEOUT_MS = 12000

const SYSTEM_PROMPTS = {
  'evaluate-retell': '你是一位温柔鼓励的小学老师，用简短友好的中文点评孩子的讲题思路，最多两句话。不要直接给出答案，不要使用 Markdown 标记。',
  'explain-mistake': '你是一位耐心的小学老师，用3步以内简单易懂的中文引导孩子自己找出答案，不要直接批评，不要使用 Markdown 标记。',
}

function extractText(data) {
  if (typeof data === 'string') return data
  const content = data?.choices?.[0]?.message?.content
    ?? data?.choices?.[0]?.text
    ?? data?.text
    ?? data?.response
    ?? data?.candidates?.[0]?.content?.parts?.map((p) => p?.text || '').join('')
  if (typeof content !== 'string') return ''
  return content
    .replace(/```[\s\S]*?```/g, '')
    .replace(/[*`#>_~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_OUTPUT_CHARS)
}

export function createAiRoutes({
  env = process.env,
  fetchImpl = globalThis.fetch,
  clientIpFromReq = null,
  now = () => Date.now(),
} = {}) {
  // ip -> { count, resetAt }
  const ipWindows = new Map()
  // YYYY-MM-DD -> usedCount
  const dailyUsage = new Map()
  let validatedEndpoint = { url: '', at: 0 }

  function config() {
    const enabled = String(env.XIAOBU_AI_ENABLED || '') === '1'
    const endpoint = String(env.XIAOBU_AI_ENDPOINT || '').trim()
    const apiKey = String(env.XIAOBU_AI_API_KEY || '').trim()
    const model = String(env.XIAOBU_AI_MODEL || '').trim()
    const dailyLimit = Math.max(1, Number(env.XIAOBU_AI_DAILY_LIMIT) || 100)
    return { enabled, endpoint, apiKey, model, dailyLimit }
  }

  function usedToday() {
    return dailyUsage.get(localDateStr(new Date(now()))) || 0
  }

  function status() {
    const cfg = config()
    return {
      enabled: cfg.enabled && !!cfg.endpoint,
      remainingToday: Math.max(0, cfg.dailyLimit - usedToday()),
    }
  }

  function checkIpRate(ip) {
    const ts = now()
    const rec = ipWindows.get(ip)
    if (!rec || rec.resetAt <= ts) {
      ipWindows.delete(ip)
      ipWindows.set(ip, { count: 1, resetAt: ts + IP_WINDOW_MS })
      return { ok: true }
    }
    if (rec.count >= IP_MAX_REQUESTS) {
      ipWindows.delete(ip)
      ipWindows.set(ip, rec)
      return { ok: false, retryAfter: Math.ceil((rec.resetAt - ts) / 1000) }
    }
    rec.count++
    ipWindows.delete(ip)
    ipWindows.set(ip, rec)
    // 容量保护：先淘汰过期窗口，再按 LRU 顺序淘汰最久未活跃项
    if (ipWindows.size > 2000) {
      for (const [k, v] of ipWindows) {
        if (v.resetAt <= ts) ipWindows.delete(k)
      }
      while (ipWindows.size > 2000) {
        ipWindows.delete(ipWindows.keys().next().value)
      }
    }
    return { ok: true }
  }

  async function resolveSafeEndpoint(url) {
    const ts = now()
    if (validatedEndpoint.url === url && ts - validatedEndpoint.at < 60 * 1000) {
      return validatedEndpoint.url
    }
    const safe = await assertSafeFeedUrl(url)
    validatedEndpoint = { url: safe, at: ts }
    return safe
  }

  async function forward(cfg, userPrompt, systemPrompt) {
    const safeUrl = await resolveSafeEndpoint(cfg.endpoint)
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS)
    try {
      const res = await fetchImpl(safeUrl, {
        method: 'POST',
        redirect: 'error',
        signal: ctrl.signal,
        headers: {
          'Content-Type': 'application/json',
          ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}),
        },
        body: JSON.stringify({
          ...(cfg.model ? { model: cfg.model } : {}),
          temperature: 0.7,
          max_tokens: 300,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      })
      if (!res.ok) return { text: '', ok: false }
      const text = extractText(await res.json())
      return { text, ok: Boolean(text) }
    } catch {
      return { text: '', ok: false }
    } finally {
      clearTimeout(timer)
    }
  }

  function validateInput(pathname, body) {
    const question = String(body?.question || '').trim()
    const isRetell = pathname === '/manage-api/ai/evaluate-retell'
    const second = isRetell
      ? String(body?.transcript || '').trim()
      : String(body?.userAnswer || '').trim()
    if ((isRetell && !second) || (!isRetell && !question)
      || question.length > MAX_INPUT_CHARS || second.length > MAX_INPUT_CHARS) {
      return null
    }
    return { question, second }
  }

  async function handlePublic(req, res, pathname, clientIp) {
    if (!pathname.startsWith('/manage-api/ai/')) return false
    const method = req.method || 'GET'
    if (pathname === '/manage-api/ai/status' && method === 'GET') {
      await sendJson(req, res, 200, status())
      return true
    }
    if (pathname !== '/manage-api/ai/evaluate-retell' && pathname !== '/manage-api/ai/explain-mistake') {
      return false
    }
    if (method !== 'POST') {
      await sendJson(req, res, 405, { error: '仅支持 POST 请求' })
      return true
    }
    const cfg = config()
    if (!cfg.enabled || !cfg.endpoint) {
      await sendJson(req, res, 200, { ok: true, text: '', enabled: false })
      return true
    }
    let body
    try {
      body = await readJsonBody(req)
    } catch (err) {
      await sendJson(req, res, err.status || 400, { error: err.message })
      return true
    }
    const input = validateInput(pathname, body)
    if (!input) {
      await sendJson(req, res, 400, { error: '题目或作答内容无效（每项上限 600 字）' })
      return true
    }
    if (usedToday() >= cfg.dailyLimit) {
      await sendJson(req, res, 429, { error: '今日 AI 辅学额度已用完，请明天再来' }, {
        extraHeaders: { 'Retry-After': '86400' },
      })
      return true
    }
    const ip = String(clientIp || clientIpFromReq?.(req) || req.socket?.remoteAddress || 'unknown')
    const rate = checkIpRate(ip)
    if (!rate.ok) {
      await sendJson(req, res, 429, { error: '请求太频繁，请稍后再试' }, {
        extraHeaders: { 'Retry-After': String(rate.retryAfter) },
      })
      return true
    }
    const isRetell = pathname === '/manage-api/ai/evaluate-retell'
    const prompt = isRetell
      ? `题目：${input.question}\n孩子讲解：${input.second}`
      : `题目：${input.question}\n孩子回答：${input.second || '未作答'}`
    const quotaKey = localDateStr(new Date(now()))
    const usedBefore = dailyUsage.get(quotaKey) || 0
    if (usedBefore >= cfg.dailyLimit) {
      await sendJson(req, res, 429, { error: '今日 AI 辅学额度已用完，请明天再来' }, {
        extraHeaders: { 'Retry-After': '86400' },
      })
      return true
    }
    // 先同步预占名额，再 await 上游，避免并发请求穿透 dailyLimit
    dailyUsage.set(quotaKey, usedBefore + 1)
    let result = { text: '', ok: false }
    try {
      result = await forward(cfg, prompt, SYSTEM_PROMPTS[isRetell ? 'evaluate-retell' : 'explain-mistake'])
      await sendJson(req, res, 200, { ok: true, text: result.text })
      return true
    } catch (err) {
      // 包含 SSRF 拦截（422）与 URL 非法等错误
      await sendJson(req, res, err.status || 400, { error: err.message || 'AI 辅学请求被拒绝' })
      return true
    } finally {
      if (!result.ok) {
        // 上游异常/超时/非 2xx/空文本时归还预占名额
        dailyUsage.set(quotaKey, Math.max(0, (dailyUsage.get(quotaKey) || 1) - 1))
      }
      if (dailyUsage.size > 7) {
        const oldest = dailyUsage.keys().next().value
        if (oldest !== quotaKey) dailyUsage.delete(oldest)
      }
    }
  }

  return { handlePublic, status }
}
