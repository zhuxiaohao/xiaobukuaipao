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

function expandIpv6ToHextets(ip) {
  const clean = String(ip || '').trim().toLowerCase()
  const halves = clean.split('::')
  if (halves.length > 2) return null
  const parsePart = (part) => {
    if (!part) return []
    const tokens = part.split(':')
    const out = []
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i]
      if (tok.includes('.')) {
        if (i !== tokens.length - 1 || !net.isIPv4(tok)) return null
        const [a, b, c, d] = tok.split('.').map(Number)
        out.push((a << 8) | b, (c << 8) | d)
      } else {
        if (!/^[0-9a-f]{1,4}$/.test(tok)) return null
        out.push(parseInt(tok, 16))
      }
    }
    return out
  }
  const left = parsePart(halves[0])
  if (!left) return null
  if (halves.length === 1) return left.length === 8 ? left : null
  const right = parsePart(halves[1])
  if (!right) return null
  const missing = 8 - left.length - right.length
  if (missing < 0) return null
  return [...left, ...Array(missing).fill(0), ...right]
}

export function isPrivateOrReservedIp(ip) {
  const clean = String(ip || '').trim().toLowerCase().replace(/^\[|\]$/g, '')
  if (!clean) return true
  if (net.isIPv4(clean)) {
    const [a, b] = clean.split('.').map(Number)
    if (a === 0 || a === 10 || a === 127) return true
    if (a === 169 && b === 254) return true // 链路本地 / 云元数据 169.254.169.254
    if (a === 172 && b >= 16 && b <= 31) return true
    if (a === 192 && b === 168) return true
    if (a === 100 && b >= 64 && b <= 127) return true // CGNAT
    if (a >= 224) return true // 组播与保留段
    return false
  }
  if (net.isIPv6(clean)) {
    const h = expandIpv6ToHextets(clean)
    if (!h) return true
    const isZeroPrefix5 = h[0] === 0 && h[1] === 0 && h[2] === 0 && h[3] === 0 && h[4] === 0
    // 拦截 ::、::1
    if (isZeroPrefix5 && h[5] === 0 && h[6] === 0 && (h[7] === 0 || h[7] === 1)) return true
    // 拦截所有 IPv4-mapped IPv6（::ffff:127.0.0.1 / ::ffff:7f00:1 / 0:0:0:0:0:ffff:...）与 IPv4-compatible IPv6
    if ((isZeroPrefix5 && h[5] === 0xffff) || (isZeroPrefix5 && h[5] === 0)) {
      const v4 = `${(h[6] >> 8) & 0xff}.${h[6] & 0xff}.${(h[7] >> 8) & 0xff}.${h[7] & 0xff}`
      return isPrivateOrReservedIp(v4)
    }
    // 拦截 NAT64 64:ff9b::/96 映射的私有 IPv4
    if (h[0] === 0x0064 && h[1] === 0xff9b && h[2] === 0 && h[3] === 0 && h[4] === 0 && h[5] === 0) {
      const v4 = `${(h[6] >> 8) & 0xff}.${h[6] & 0xff}.${(h[7] >> 8) & 0xff}.${h[7] & 0xff}`
      return isPrivateOrReservedIp(v4)
    }
    if ((h[0] & 0xfe00) === 0xfc00) return true // ULA 私有段 fc00::/7
    if ((h[0] & 0xffc0) === 0xfe80) return true // 链路本地 fe80::/10
    if ((h[0] & 0xff00) === 0xff00) return true // 组播 ff00::/8
    if (h[0] === 0x2002) return true // 6to4 隧道段 2002::/16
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
  let timer
  let records
  try {
    records = await Promise.race([
      dns.lookup(host, { all: true }),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(Object.assign(new Error('内容源域名解析超时'), { status: 504 }))
        }, 3000)
        timer.unref?.()
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
  if (!records.length || records.some((r) => isPrivateOrReservedIp(r.address))) {
    throw Object.assign(new Error('内容源域名解析到内网或保留地址，已拦截'), { status: 422 })
  }
  return safeUrl
}
