// =========================================================================
// api/aiTutor.js —— 可选 AI 辅学适配层（默认关闭，零外部请求）
// 仅当家长主动在设置中配置兼容 OpenAI/Gemini 格式的 Endpoint 与 Key 时激活，
// 任何失败均静默回退传统解析，绝不阻塞学生端核心学习流程。
// =========================================================================

const CONFIG_KEY = 'xiaobu_ai_tutor_cfg'

export function getAiTutorConfig() {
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
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify({
      enabled: !!cfg?.enabled,
      endpoint: String(cfg?.endpoint || '').trim(),
      apiKey: String(cfg?.apiKey || '').trim(),
      model: String(cfg?.model || '').trim(),
    }))
  } catch {}
}

export function isAiTutorEnabled() {
  const cfg = getAiTutorConfig()
  return cfg.enabled && /^https?:\/\//i.test(cfg.endpoint)
}

/**
 * 评估孩子费曼讲题录音/文字表达（未启用时直接返回 null，不发起任何网络请求）
 * @param {{ question: string, transcript?: string, audioBlob?: Blob }} params
 */
export async function evaluateRetell({ question, transcript = '' } = {}) {
  if (!isAiTutorEnabled() || !transcript) return null
  const cfg = getAiTutorConfig()
  try {
    const res = await fetch(cfg.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: cfg.model || undefined,
        messages: [
          { role: 'system', content: '你是一位温柔鼓励的小学老师，用简短友好的中文点评孩子的讲题思路，最多两句话。' },
          { role: 'user', content: `题目：${question}\n孩子讲解：${transcript}` },
        ],
      }),
    })
    if (!res.ok) return null
    const data = await res.json()
    return data?.choices?.[0]?.message?.content || data?.text || null
  } catch {
    return null
  }
}

/**
 * 用儿童友好语气生成错题分步引导（未启用时直接返回 null，不发起任何网络请求）
 * @param {{ question: string, userAnswer?: string }} params
 */
export async function explainMistake({ question, userAnswer = '' } = {}) {
  if (!isAiTutorEnabled() || !question) return null
  const cfg = getAiTutorConfig()
  try {
    const res = await fetch(cfg.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: cfg.model || undefined,
        messages: [
          { role: 'system', content: '你是一位耐心的小学老师，用3步以内简单易懂的语言引导孩子自己找出答案，不要直接批评。' },
          { role: 'user', content: `题目：${question}\n孩子回答：${userAnswer || '未作答'}` },
        ],
      }),
    })
    if (!res.ok) return null
    const data = await res.json()
    return data?.choices?.[0]?.message?.content || data?.text || null
  } catch {
    return null
  }
}
