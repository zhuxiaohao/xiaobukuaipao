// =========================================================================
// SSRF 防护：校验远程内容源 URL，禁止探测内网、回环、链路本地及云厂商元数据地址
// =========================================================================
import dns from 'node:dns/promises'
import net from 'node:net'

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
])

export function isPrivateOrReservedIp(ip) {
  const clean = String(ip || '').trim().toLowerCase()
  if (!clean) return true
  // 处理 IPv4-mapped IPv6（如 ::ffff:127.0.0.1）
  const v4Mapped = clean.startsWith('::ffff:') ? clean.slice(7) : clean
  if (net.isIPv4(v4Mapped)) {
    const parts = v4Mapped.split('.').map(Number)
    const [a, b] = parts
    if (a === 0 || a === 10 || a === 127) return true
    if (a === 169 && b === 254) return true // 链路本地 / 云元数据 169.254.169.254
    if (a === 172 && b >= 16 && b <= 31) return true
    if (a === 192 && b === 168) return true
    if (a === 100 && b >= 64 && b <= 127) return true // CGNAT
    if (a >= 224) return true // 组播与保留段
    return false
  }
  if (net.isIPv6(clean)) {
    if (clean === '::' || clean === '::1') return true
    if (clean.startsWith('fc') || clean.startsWith('fd')) return true // ULA 私有段 fc00::/7
    if (/^fe[89ab]/.test(clean)) return true // 链路本地 fe80::/10
    if (clean.startsWith('ff')) return true // 组播
    return false
  }
  return true
}

/** 同步基础格式与主机名校验（保存设置时即刻拦截明显内网/非法地址） */
export function validateFeedUrlSyntax(rawUrl, { allowHttp = process.env.NODE_ENV !== 'production' || process.env.XIAOBU_ALLOW_HTTP_FEED === '1' } = {}) {
  const urlStr = String(rawUrl || '').trim()
  if (!urlStr) return ''
  let parsed
  try {
    parsed = new URL(urlStr)
  } catch {
    throw Object.assign(new Error('内容源地址不是合法的 URL'), { status: 422 })
  }
  const proto = parsed.protocol.toLowerCase()
  if (proto !== 'https:' && !(allowHttp && proto === 'http:')) {
    throw Object.assign(
      new Error(allowHttp ? '内容源地址仅支持 http:// 或 https://' : '生产环境内容源地址必须使用 https://'),
      { status: 422 },
    )
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (!host || BLOCKED_HOSTNAMES.has(host) || host.endsWith('.local') || host.endsWith('.internal')) {
    throw Object.assign(new Error('不允许将内网或本机地址设为内容源'), { status: 422 })
  }
  if (net.isIP(host) && isPrivateOrReservedIp(host)) {
    throw Object.assign(new Error('不允许将私有或回环 IP 设为内容源'), { status: 422 })
  }
  return parsed.toString().slice(0, 500)
}

/** 发起外网抓取前解析 DNS，防止 DNS 重绑定到内网 IP */
export async function assertSafeFeedUrl(rawUrl, opts = {}) {
  const safeUrl = validateFeedUrlSyntax(rawUrl, opts)
  if (!safeUrl) return ''
  const parsed = new URL(safeUrl)
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw Object.assign(new Error('目标 IP 属于私有或保留地址，已拦截'), { status: 422 })
    }
    return safeUrl
  }
  const records = await dns.lookup(host, { all: true })
  if (!records.length || records.some((r) => isPrivateOrReservedIp(r.address))) {
    throw Object.assign(new Error('内容源域名解析到内网或保留地址，已拦截'), { status: 422 })
  }
  return safeUrl
}
