// =========================================================================
// 管理后台鉴权与限流中间件
// - 无状态 HMAC-SHA256 签名会话令牌（容器重启不掉线 + 内存注销黑名单）
// - 支持 TRUST_PROXY=1 安全解析反代客户端真实 IP，避免 Caddy/Nginx 下全员误锁
// - 登录失败计数自动过期清理与容量上限保护，防内存泄漏
// =========================================================================
import crypto from 'node:crypto'
import net from 'node:net'
import { isPrivateOrReservedIp } from '../lib/ssrf.mjs'

const MAX_RATE_ENTRIES = 2000

function normalizeIp(raw) {
  const clean = String(raw || '').trim().replace(/^\[|\]$/g, '')
  const v4Mapped = clean.toLowerCase().startsWith('::ffff:') ? clean.slice(7) : clean
  return net.isIP(v4Mapped) ? v4Mapped : ''
}

/** 仅内网/回环地址可作为可信反向代理；公网直连一律不采信代理头 */
export function isTrustedProxyAddress(raw) {
  const ip = normalizeIp(raw)
  return !!ip && isPrivateOrReservedIp(ip)
}

function sha256Buf(text) {
  return crypto.createHash('sha256').update(String(text), 'utf8').digest()
}

export function createAuthService({
  adminPassword,
  sessionTtlMs = 12 * 60 * 60 * 1000,
  sessionSecret = process.env.XIAOBU_SESSION_SECRET || '',
  trustProxy = process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true',
} = {}) {
  const password = String(adminPassword ?? '').trim() || 'admin123'
  const isDefaultPassword = password === 'admin123'
  // 派生稳定的签名密钥：重启容器只要管理密码/密钥不变，已签发且未过期的 Token 依然有效
  const signingKey = crypto
    .createHash('sha256')
    .update(`xiaobu-session-v1:${password}:${sessionSecret}`, 'utf8')
    .digest()

  const revokedTokens = new Map() // tokenId -> expMs
  const loginAttempts = new Map() // ip -> { count, resetAt }

  function pruneMaps() {
    const now = Date.now()
    for (const [k, exp] of revokedTokens) {
      if (exp <= now) revokedTokens.delete(k)
    }
    for (const [ip, rec] of loginAttempts) {
      if (rec.resetAt <= now) loginAttempts.delete(ip)
    }
    if (loginAttempts.size > MAX_RATE_ENTRIES) {
      const overflow = loginAttempts.size - MAX_RATE_ENTRIES
      let i = 0
      for (const key of loginAttempts.keys()) {
        loginAttempts.delete(key)
        if (++i >= overflow) break
      }
    }
  }

  function passwordMatches(input) {
    try {
      return crypto.timingSafeEqual(sha256Buf(input), sha256Buf(password))
    } catch {
      return false
    }
  }

  function signPayload(payloadB64) {
    return crypto.createHmac('sha256', signingKey).update(payloadB64).digest('base64url')
  }

  function issueToken() {
    pruneMaps()
    const payload = {
      jti: crypto.randomBytes(12).toString('hex'),
      iat: Date.now(),
      exp: Date.now() + sessionTtlMs,
    }
    const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
    const sig = signPayload(payloadB64)
    return `${payloadB64}.${sig}`
  }

  function verifyToken(token) {
    if (!token || typeof token !== 'string') return null
    const dot = token.indexOf('.')
    if (dot <= 0) return null
    const payloadB64 = token.slice(0, dot)
    const sig = token.slice(dot + 1)
    const expected = signPayload(payloadB64)
    try {
      const a = Buffer.from(sig, 'utf8')
      const b = Buffer.from(expected, 'utf8')
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null
    } catch {
      return null
    }
    let payload
    try {
      payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'))
    } catch {
      return null
    }
    if (!payload?.jti || !Number.isFinite(payload.exp) || payload.exp <= Date.now()) return null
    if (revokedTokens.has(payload.jti)) return null
    return payload
  }

  function revokeToken(token) {
    const payload = verifyToken(token)
    if (payload) {
      revokedTokens.set(payload.jti, payload.exp)
    }
  }

  function authenticate(req) {
    const header = req.headers.authorization || ''
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
    if (!token) return { ok: false, error: '未登录，请先登录管理后台' }
    const payload = verifyToken(token)
    if (!payload) return { ok: false, error: '登录已过期，请重新登录' }
    return { ok: true, token, payload }
  }

  function clientIp(req) {
    const remote = normalizeIp(req.socket?.remoteAddress) || 'unknown'
    if (!trustProxy || !isTrustedProxyAddress(remote)) return remote
    // 仅当直连来自可信内网/回环反代时采信代理头（与 Nginx X-Real-IP $remote_addr 契约一致）
    const realIp = normalizeIp(req.headers['x-real-ip'])
    if (realIp && !isPrivateOrReservedIp(realIp)) return realIp
    // X-Forwarded-For 取最右侧的非内网 IP，避免客户端伪造首项绕过限流
    const xff = String(req.headers['x-forwarded-for'] || '').trim()
    if (xff) {
      const chain = xff.split(',').map((s) => normalizeIp(s)).filter(Boolean)
      for (let i = chain.length - 1; i >= 0; i--) {
        if (!isPrivateOrReservedIp(chain[i])) return chain[i]
      }
    }
    return remote
  }

  function checkLoginRate(ip) {
    const now = Date.now()
    const record = loginAttempts.get(ip)
    if (!record || record.resetAt <= now) {
      if (record) loginAttempts.delete(ip)
      return { blocked: false }
    }
    loginAttempts.delete(ip)
    loginAttempts.set(ip, record)
    return { blocked: record.count >= 8, retryAfter: Math.ceil((record.resetAt - now) / 1000) }
  }

  function recordLoginFailure(ip) {
    pruneMaps()
    const now = Date.now()
    const record = loginAttempts.get(ip)
    if (!record || record.resetAt <= now) {
      loginAttempts.delete(ip)
      loginAttempts.set(ip, { count: 1, resetAt: now + 5 * 60 * 1000 })
    } else {
      record.count++
      loginAttempts.delete(ip)
      loginAttempts.set(ip, record)
    }
  }

  function clearLoginFailure(ip) {
    loginAttempts.delete(ip)
  }

  return {
    isDefaultPassword,
    sessionTtlMs,
    passwordMatches,
    issueToken,
    verifyToken,
    revokeToken,
    authenticate,
    clientIp,
    checkLoginRate,
    recordLoginFailure,
    clearLoginFailure,
  }
}
