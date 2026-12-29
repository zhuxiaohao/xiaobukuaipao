// =========================================================================
// HTTP 响应与静态托管辅助（含安全响应头、ETag/304 协商缓存、Gzip 压缩与 Range 支持）
// =========================================================================
import { createReadStream, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'
import zlib from 'node:zlib'

const MAX_BODY_BYTES = 4 * 1024 * 1024
const GZIP_THRESHOLD = 1024
const ASYNC_COMPRESS_THRESHOLD = 8 * 1024
const brotliCompressAsync = promisify(zlib.brotliCompress)
const gzipAsync = promisify(zlib.gzip)

const BROTLI_OPTS = { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } }

/** 全链路 X-Request-ID：由 index.mjs 生成或透传，透传至所有响应头 */
export function requestIdHeaders(req) {
  const id = req?.requestId
  return id ? { 'X-Request-ID': id } : {}
}

const BASE_SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), geolocation=(), microphone=(self)',
}

function resolvePbOrigin() {
  const raw = String(process.env.XIAOBU_PB_ORIGIN || '').trim()
  if (!raw) return ''
  try {
    const u = new URL(raw)
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.origin
  } catch {}
  return ''
}

function buildCspHeader() {
  const mode = String(process.env.XIAOBU_CSP_MODE || 'enforce').trim().toLowerCase()
  if (mode === 'off') return null
  const pbOrigin = resolvePbOrigin()
  const connectSrc = ["'self'", 'https://cdn.jsdelivr.net', ...(pbOrigin ? [pbOrigin] : [])].join(' ')
  const policy = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "media-src 'self' blob: data:",
    `connect-src ${connectSrc}`,
    "worker-src 'self'",
    "frame-ancestors 'self'",
  ].join('; ')
  return {
    name: mode === 'report-only' ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy',
    value: policy,
  }
}

let cachedHtmlHeaders = { key: '', headers: BASE_SECURITY_HEADERS }

function htmlSecurityHeaders() {
  const key = `${process.env.XIAOBU_CSP_MODE || 'enforce'}|${process.env.XIAOBU_PB_ORIGIN || ''}`
  if (cachedHtmlHeaders.key === key) return cachedHtmlHeaders.headers
  const csp = buildCspHeader()
  const headers = csp ? { ...BASE_SECURITY_HEADERS, [csp.name]: csp.value } : BASE_SECURITY_HEADERS
  cachedHtmlHeaders = { key, headers }
  return headers
}

// HTML 预转换与预压缩缓存（按文件路径 + mtimeMs + size 失效，避免每次请求同步读盘与 Brotli 压缩）
const htmlStaticCache = new Map()
const jsonBufferCache = new Map()
const MAX_JSON_CACHE_ENTRIES = 64

function precompressSync(rawBuf) {
  if (rawBuf.length < GZIP_THRESHOLD) return { raw: rawBuf, br: null, gzip: null }
  return {
    raw: rawBuf,
    br: zlib.brotliCompressSync(rawBuf, BROTLI_OPTS),
    gzip: zlib.gzipSync(rawBuf),
  }
}

function pickPrecompressed(entry, acceptEnc) {
  if (entry.br && /\bbr\b/i.test(acceptEnc)) return { body: entry.br, encoding: 'br' }
  if (entry.gzip && /\bgzip\b/i.test(acceptEnc)) return { body: entry.gzip, encoding: 'gzip' }
  return { body: entry.raw, encoding: null }
}

function checkEtag304(req, res, etag, cacheControl, extraHeaders = {}) {
  if (!etag) return false
  const quoted = `"${etag}"`
  const inm = String(req.headers['if-none-match'] || '').trim()
  if (inm === quoted || inm === `W/${quoted}`) {
    res.writeHead(304, {
      ...BASE_SECURITY_HEADERS,
      ...requestIdHeaders(req),
      ETag: quoted,
      'Cache-Control': cacheControl,
      Vary: 'Accept-Encoding',
      ...extraHeaders,
    })
    res.end()
    return true
  }
  return false
}

/** 路由入口前置 304 短路 + 预序列化/预压缩 JSON 响应缓存（热路径零拷贝、零重复压缩） */
export async function sendCachedJson(req, res, { etag, getPayload, cacheControl = 'no-cache', extraHeaders = {} }) {
  const isAdminApi = String(req?.url || '').startsWith('/manage-api/admin/')
  const effectiveCache = isAdminApi ? 'no-store' : cacheControl
  if (!isAdminApi && checkEtag304(req, res, etag, effectiveCache, extraHeaders)) return
  let entry = etag && !isAdminApi ? jsonBufferCache.get(etag) : null
  if (!entry) {
    const rawBuf = Buffer.from(JSON.stringify(getPayload()), 'utf8')
    if (rawBuf.length >= ASYNC_COMPRESS_THRESHOLD) {
      const [br, gzip] = await Promise.all([
        brotliCompressAsync(rawBuf, BROTLI_OPTS),
        gzipAsync(rawBuf),
      ])
      entry = { raw: rawBuf, br, gzip }
    } else {
      entry = precompressSync(rawBuf)
    }
    if (etag && !isAdminApi) {
      if (jsonBufferCache.size >= MAX_JSON_CACHE_ENTRIES) {
        jsonBufferCache.delete(jsonBufferCache.keys().next().value)
      }
      jsonBufferCache.set(etag, entry)
    }
  } else {
    jsonBufferCache.delete(etag)
    jsonBufferCache.set(etag, entry)
  }
  const acceptEnc = String(req.headers['accept-encoding'] || '')
  const { body, encoding } = pickPrecompressed(entry, acceptEnc)
  res.writeHead(200, {
    ...BASE_SECURITY_HEADERS,
    ...requestIdHeaders(req),
    ...(etag && !isAdminApi ? { ETag: `"${etag}"` } : {}),
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': effectiveCache,
    ...(encoding ? { 'Content-Encoding': encoding, Vary: 'Accept-Encoding' } : {}),
    ...extraHeaders,
  })
  res.end(req.method === 'HEAD' ? undefined : body)
}

export function invalidateJsonCache(prefix = '') {
  if (!prefix) {
    jsonBufferCache.clear()
    return
  }
  for (const k of jsonBufferCache.keys()) {
    if (k.startsWith(prefix)) jsonBufferCache.delete(k)
  }
}

function compressBufferSync(rawBuf, acceptEnc) {
  if (rawBuf.length < GZIP_THRESHOLD) return { body: rawBuf, encoding: null }
  if (/\bbr\b/i.test(acceptEnc)) {
    return { body: zlib.brotliCompressSync(rawBuf, BROTLI_OPTS), encoding: 'br' }
  }
  if (/\bgzip\b/i.test(acceptEnc)) {
    return { body: zlib.gzipSync(rawBuf), encoding: 'gzip' }
  }
  return { body: rawBuf, encoding: null }
}

/** <8KB 同步压缩；>=8KB 大 JSON 走 libuv 线程池异步压缩，避免阻塞主事件循环 */
export async function compressBufferAsync(rawBuf, acceptEnc) {
  if (rawBuf.length < ASYNC_COMPRESS_THRESHOLD) return compressBufferSync(rawBuf, acceptEnc)
  if (/\bbr\b/i.test(acceptEnc)) {
    return { body: await brotliCompressAsync(rawBuf, BROTLI_OPTS), encoding: 'br' }
  }
  if (/\bgzip\b/i.test(acceptEnc)) {
    return { body: await gzipAsync(rawBuf), encoding: 'gzip' }
  }
  return { body: rawBuf, encoding: null }
}

export async function sendJson(req, res, status, payload, { extraHeaders = {}, etag = null, cacheControl = 'no-store' } = {}) {
  const isAdminApi = String(req?.url || '').startsWith('/manage-api/admin/')
  const effectiveCache = isAdminApi ? 'no-store' : cacheControl
  if (etag && !isAdminApi) {
    const quoted = `"${etag}"`
    const inm = String(req.headers['if-none-match'] || '').trim()
    if (inm === quoted || inm === `W/${quoted}`) {
      res.writeHead(304, {
        ...BASE_SECURITY_HEADERS,
        ...requestIdHeaders(req),
        ETag: quoted,
        'Cache-Control': effectiveCache,
        Vary: 'Accept-Encoding',
        ...extraHeaders,
      })
      return res.end()
    }
    extraHeaders = { ETag: quoted, ...extraHeaders }
  }

  const rawBuf = Buffer.from(JSON.stringify(payload), 'utf8')
  const acceptEnc = String(req.headers['accept-encoding'] || '')
  const { body, encoding } = await compressBufferAsync(rawBuf, acceptEnc)

  const headers = {
    ...BASE_SECURITY_HEADERS,
    ...requestIdHeaders(req),
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': effectiveCache,
    ...(encoding ? { 'Content-Encoding': encoding, Vary: 'Accept-Encoding' } : {}),
    ...extraHeaders,
  }
  res.writeHead(status, headers)
  res.end(req.method === 'HEAD' ? undefined : body)
}

export function sendText(res, status, text, contentType = 'text/plain; charset=utf-8') {
  const buf = Buffer.from(text, 'utf8')
  res.writeHead(status, {
    ...BASE_SECURITY_HEADERS,
    ...requestIdHeaders(res.req),
    'Content-Type': contentType,
    'Content-Length': buf.length,
    'Cache-Control': 'no-store',
  })
  res.end(buf)
}

export function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    let aborted = false
    req.on('data', (chunk) => {
      if (aborted) return
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        aborted = true
        req.pause()
        const err = new Error('请求体过大（上限 4MB）')
        err.status = 413
        reject(err)
        setTimeout(() => { if (!req.destroyed) req.destroy() }, 50).unref?.()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (aborted) return
      if (!chunks.length) return resolve({})
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        const err = new Error('请求体不是合法的 JSON')
        err.status = 400
        reject(err)
      }
    })
    req.on('error', (err) => {
      if (!aborted) reject(err)
    })
  })
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
}

export function mimeOf(file) {
  return MIME_TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream'
}

export function safeDecode(value) {
  try {
    return decodeURIComponent(value)
  } catch {
    return null
  }
}

export function isInside(base, file) {
  const resolvedBase = path.resolve(base)
  const resolved = path.resolve(file)
  if (process.platform === 'win32') {
    const b = resolvedBase.toLowerCase()
    const f = resolved.toLowerCase()
    return f === b || f.startsWith(b + path.sep)
  }
  return resolved === resolvedBase || resolved.startsWith(resolvedBase + path.sep)
}

export function serveStaticFile(req, res, file, { cacheControl = 'no-cache', transformHtml = null } = {}) {
  let st
  try {
    st = statSync(file)
  } catch {
    return false
  }
  if (!st.isFile()) return false

  if (transformHtml) {
    const resolvedFile = path.resolve(file)
    const flagKey = transformHtml ? 't' : 'p'
    const cacheKey = `${resolvedFile}:${flagKey}`
    let entry = htmlStaticCache.get(cacheKey)
    if (!entry || entry.mtimeMs !== st.mtimeMs || entry.size !== st.size) {
      const html = transformHtml(readFileSync(resolvedFile, 'utf8'))
      entry = { mtimeMs: st.mtimeMs, size: st.size, ...precompressSync(Buffer.from(html, 'utf8')) }
      htmlStaticCache.set(cacheKey, entry)
    }
    const acceptEnc = String(req.headers['accept-encoding'] || '')
    const { body, encoding } = pickPrecompressed(entry, acceptEnc)
    res.writeHead(200, {
      ...htmlSecurityHeaders(),
      ...requestIdHeaders(req),
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': body.length,
      'Cache-Control': cacheControl,
      ...(encoding ? { 'Content-Encoding': encoding, Vary: 'Accept-Encoding' } : {}),
    })
    res.end(req.method === 'HEAD' ? undefined : body)
    return true
  }

  const contentType = mimeOf(file)
  const headers = {
    ...(contentType.startsWith('text/html') ? htmlSecurityHeaders() : BASE_SECURITY_HEADERS),
    ...requestIdHeaders(req),
    'Content-Type': contentType,
    'Accept-Ranges': 'bytes',
    'Cache-Control': cacheControl,
  }

  const range = req.headers.range
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(String(range).trim())
    if (match) {
      let start = match[1] === '' ? null : Number(match[1])
      let end = match[2] === '' ? null : Number(match[2])
      if (start === null && end === null) {
        headers['Content-Range'] = `bytes */${st.size}`
        res.writeHead(416, headers)
        res.end()
        return true
      }
      if (start === null && end !== null) {
        start = Math.max(0, st.size - end)
        end = st.size - 1
      } else {
        if (start === null) start = 0
        if (end === null || end >= st.size) end = st.size - 1
      }
      if (Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start <= end && start < st.size) {
        headers['Content-Range'] = `bytes ${start}-${end}/${st.size}`
        headers['Content-Length'] = end - start + 1
        res.writeHead(206, headers)
        if (req.method === 'HEAD') return res.end(), true
        const stream = createReadStream(file, { start, end })
        stream.on('error', () => res.destroy())
        res.on('close', () => { if (!res.writableEnded) stream.destroy() })
        stream.pipe(res)
        return true
      }
      headers['Content-Range'] = `bytes */${st.size}`
      res.writeHead(416, headers)
      res.end()
      return true
    }
  }

  headers['Content-Length'] = st.size
  res.writeHead(200, headers)
  if (req.method === 'HEAD') return res.end(), true
  const stream = createReadStream(file)
  stream.on('error', () => res.destroy())
  res.on('close', () => { if (!res.writableEnded) stream.destroy() })
  stream.pipe(res)
  return true
}
