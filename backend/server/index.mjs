#!/usr/bin/env node
/**
 * 小步成长乐园 · 数据管理后台服务（零第三方依赖，Node 18+）
 *
 * 模块化结构：
 *  - routes/curriculum-routes.mjs  题库、增量同步、快照回滚与审计日志
 *  - routes/explore-routes.mjs     探索馆科普与时令节气接口
 *  - routes/papers-routes.mjs      固定真题试卷库接口
 *  - routes/pipeline-routes.mjs    内容流水线（每日一练 / 每周专题）
 *  - routes/audio-routes.mjs       音频覆盖率与批量生成任务
 *  - routes/ai-routes.mjs          AI 辅学同源安全代理（SSRF + 频控 + 日配额）
 *  - middleware/auth.mjs           无状态 HMAC-SHA256 会话与登录限流
 *  - services/audit.mjs            审计日志自动轮转（>2MB）+ 内存缓存
 *  - services/audio-jobs.mjs       异步目录扫描 + 子进程管理
 *  - lib/http.mjs                  安全响应头、CSP、ETag/304、Gzip 与 Range 托管
 */
import crypto from 'node:crypto'
import http from 'node:http'
import { appendFileSync, existsSync, mkdirSync, renameSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { createContentPipeline } from './lib/content-pipeline.mjs'
import { createExploreStore } from './lib/explore-store.mjs'
import { createPapersStore } from './lib/papers-store.mjs'
import { isInside, readJsonBody, requestIdHeaders, safeDecode, sendJson, sendText, serveStaticFile } from './lib/http.mjs'
import { createAuthService } from './middleware/auth.mjs'
import { createAuditService } from './services/audit.mjs'
import { createAudioJobService } from './services/audio-jobs.mjs'
import { createCurriculumRoutes } from './routes/curriculum-routes.mjs'
import { createExploreRoutes } from './routes/explore-routes.mjs'
import { createPapersRoutes } from './routes/papers-routes.mjs'
import { createPipelineRoutes } from './routes/pipeline-routes.mjs'
import { createAudioRoutes } from './routes/audio-routes.mjs'
import { createAiRoutes } from './routes/ai-routes.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_BACKEND_DIR = path.resolve(__dirname, '..')
const DEFAULT_ROOT = path.resolve(DEFAULT_BACKEND_DIR, '..')
const REMOTE_FLAG_SCRIPT = '<script>window.__XIAOBU_REMOTE_API__ = true;</script>'
const ERROR_LOG_MAX_BYTES = 2 * 1024 * 1024

function injectRemoteFlag(html) {
  if (html.includes('__XIAOBU_REMOTE_API__')) return html
  return html.replace('<head>', `<head>\n  ${REMOTE_FLAG_SCRIPT}`)
}

function appendErrorLog(dataDir, label, err, requestId = '') {
  const line = `[${new Date().toISOString()}] [${label}]${requestId ? ` [rid=${requestId}]` : ''} ${err?.stack || err?.message || String(err)}\n`
  console.error(line.trimEnd())
  try {
    mkdirSync(dataDir, { recursive: true })
    const logFile = path.join(dataDir, 'error.log')
    if (existsSync(logFile) && statSync(logFile).size > ERROR_LOG_MAX_BYTES) {
      renameSync(logFile, `${logFile}.1`)
    }
    appendFileSync(logFile, line, 'utf8')
  } catch {}
}

export function createAppServer(options = {}) {
  const ROOT = options.rootDir || DEFAULT_ROOT
  const BACKEND_DIR = options.backendDir || DEFAULT_BACKEND_DIR
  const DATA_DIR = options.dataDir || path.join(BACKEND_DIR, 'data')
  const SEED_FILE = options.seedFile || path.join(BACKEND_DIR, 'data', 'seed.json')
  const AUDIT_FILE = path.join(DATA_DIR, 'audit.jsonl')
  const AUDIO_DIR = options.audioDir || path.join(BACKEND_DIR, 'audio')
  const DIST_DIR = options.distDir || path.join(ROOT, 'frontend', 'dist')
  const DIST_ADMIN_DIR = options.distAdminDir || path.join(ROOT, 'frontend', 'admin-dist')

  const rawAdminPwd = options.adminPassword ?? process.env.XIAOBU_ADMIN_PASSWORD ?? ''
  const ADMIN_PASSWORD = String(rawAdminPwd).trim() || 'admin123'
  const IS_PROD = (options.nodeEnv ?? process.env.NODE_ENV) === 'production'
  const REQUIRE_STRONG = (options.requireStrongAdminPassword ?? process.env.REQUIRE_STRONG_ADMIN_PASSWORD) === '1'
  const ALLOW_DEFAULT_PWD = (options.allowDefaultPassword ?? process.env.XIAOBU_ALLOW_DEFAULT_PASSWORD) === '1'

  if ((IS_PROD || REQUIRE_STRONG) && ADMIN_PASSWORD === 'admin123' && !ALLOW_DEFAULT_PWD) {
    throw new Error(
      '禁止使用默认管理密码 admin123！请设置强密码环境变量 XIAOBU_ADMIN_PASSWORD（如需临时跳过请设 XIAOBU_ALLOW_DEFAULT_PASSWORD=1）',
    )
  }

  const auth = createAuthService({
    adminPassword: ADMIN_PASSWORD,
    trustProxy: options.trustProxy ?? (process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true'),
  })
  const audit = createAuditService(AUDIT_FILE)
  const exploreStore = createExploreStore(path.join(DATA_DIR, 'explore.json'))
  const papersStore = createPapersStore(path.join(DATA_DIR, 'papers.json'))

  let pipelineRef = null
  const curriculumRoutes = createCurriculumRoutes({
    dataDir: DATA_DIR,
    seedFile: SEED_FILE,
    audit,
    auth,
    getPipeline: () => pipelineRef,
    papersStore,
    exploreStore,
  })
  const pipeline = createContentPipeline({
    dataFile: path.join(DATA_DIR, 'packs.json'),
    getTerms: curriculumRoutes.getTerms,
    onAudit: (entry) => audit.append(entry),
  })
  pipelineRef = pipeline

  const audioJobs = createAudioJobService({
    rootDir: ROOT,
    audioDir: AUDIO_DIR,
    getTerms: curriculumRoutes.getTerms,
    onAudit: (entry) => audit.append(entry),
  })

  const exploreRoutes = createExploreRoutes({ exploreStore, audit })
  const papersRoutes = createPapersRoutes({ papersStore, audit })
  const pipelineRoutes = createPipelineRoutes({ pipeline, getTerms: curriculumRoutes.getTerms, termOrder: curriculumRoutes.termOrder, audit })
  const audioRoutes = createAudioRoutes({ audioJobs })
  const aiRoutes = createAiRoutes({
    ...(options.ai || {}),
    clientIpFromReq: (req) => auth.clientIp(req),
  })

  // 公开接口轻量滑动窗口限流（120 次/分钟/IP），防异常爬虫或死循环客户端拖垮服务
  const publicRateWindows = new Map() // ip -> timestamps[]
  const PUBLIC_RATE_WINDOW_MS = 60 * 1000
  const PUBLIC_RATE_MAX = 120
  function checkPublicRate(req) {
    const now = Date.now()
    const ip = auth.clientIp(req)
    let list = publicRateWindows.get(ip)
    if (!list) {
      list = []
    } else {
      publicRateWindows.delete(ip)
    }
    while (list.length && list[0] <= now - PUBLIC_RATE_WINDOW_MS) list.shift()
    publicRateWindows.set(ip, list)
    if (list.length >= PUBLIC_RATE_MAX) {
      return { blocked: true, retryAfter: Math.max(1, Math.ceil((list[0] + PUBLIC_RATE_WINDOW_MS - now) / 1000)) }
    }
    list.push(now)
    if (publicRateWindows.size > 2000) {
      for (const [k, tsList] of publicRateWindows) {
        if (!tsList.length || tsList[tsList.length - 1] <= now - PUBLIC_RATE_WINDOW_MS) {
          publicRateWindows.delete(k)
        }
      }
      while (publicRateWindows.size > 2000) {
        publicRateWindows.delete(publicRateWindows.keys().next().value)
      }
    }
    return { blocked: false }
  }

  function serveAudio(req, res, pathname) {
    const rel = safeDecode(pathname.slice('/audio/'.length))
    if (rel === null || !rel || rel.includes('\0')) return sendText(res, 400, 'Bad Request')
    const file = path.resolve(AUDIO_DIR, rel)
    if (!isInside(AUDIO_DIR, file)) return sendText(res, 403, 'Forbidden')
    const isManifest = path.basename(file) === 'manifest.json'
    if (!serveStaticFile(req, res, file, { cacheControl: isManifest ? 'no-store' : 'public, max-age=2592000, immutable' })) {
      return sendText(res, 404, 'Audio Not Found')
    }
  }

  function serveAdmin(req, res, pathname) {
    if (pathname === '/admin') {
      res.writeHead(302, { Location: '/admin/' })
      return res.end()
    }
    const rel = safeDecode(pathname.slice('/admin/'.length))
    if (rel === null || rel.includes('\0')) return sendText(res, 400, 'Bad Request')
    const target = path.resolve(DIST_ADMIN_DIR, rel || 'index.html')
    if (!isInside(DIST_ADMIN_DIR, target)) return sendText(res, 403, 'Forbidden')
    const NO_STORE_CACHE = 'no-cache, no-store, must-revalidate'
    const normalizedRel = path.relative(DIST_ADMIN_DIR, target).replace(/\\/g, '/')
    const isHtml = target.endsWith('index.html') || path.extname(target) === '.html'
    const isAsset = !isHtml && normalizedRel.startsWith('assets/')
    if (serveStaticFile(req, res, target, { cacheControl: isAsset ? 'public, max-age=31536000, immutable' : NO_STORE_CACHE })) return
    if (!path.extname(rel) && serveStaticFile(req, res, path.join(DIST_ADMIN_DIR, 'index.html'), { cacheControl: NO_STORE_CACHE })) return
    if (!existsSync(path.join(DIST_ADMIN_DIR, 'index.html'))) {
      return sendText(res, 503, '管理后台尚未构建，请先执行：npm run build:admin')
    }
    return sendText(res, 404, 'Not Found')
  }

  function serveApp(req, res, pathname) {
    const rel = safeDecode(pathname.slice(1))
    if (rel === null || rel.includes('\0')) return sendText(res, 400, 'Bad Request')
    const target = path.resolve(DIST_DIR, rel || 'index.html')
    if (!isInside(DIST_DIR, target)) return sendText(res, 403, 'Forbidden')
    const NO_STORE_CACHE = 'no-cache, no-store, must-revalidate'
    const normalizedRel = path.relative(DIST_DIR, target).replace(/\\/g, '/')
    const isHtml = target.endsWith('index.html') || path.extname(target) === '.html'
    const isAsset = !isHtml && normalizedRel.startsWith('assets/')
    if (isHtml) {
      if (serveStaticFile(req, res, target, { cacheControl: NO_STORE_CACHE, transformHtml: injectRemoteFlag })) return
    } else if (serveStaticFile(req, res, target, { cacheControl: isAsset ? 'public, max-age=31536000, immutable' : NO_STORE_CACHE })) {
      return
    }
    if (!path.extname(rel) && serveStaticFile(req, res, path.join(DIST_DIR, 'index.html'), { cacheControl: NO_STORE_CACHE, transformHtml: injectRemoteFlag })) return
    if (!existsSync(path.join(DIST_DIR, 'index.html'))) {
      return sendText(res, 503, '学生端尚未构建，请先执行：npm run build')
    }
    return sendText(res, 404, 'Not Found')
  }

  async function handleApi(req, res, pathname, url) {
    const method = req.method || 'GET'
    if (!pathname.startsWith('/manage-api/admin/')) {
      const rate = checkPublicRate(req)
      if (rate.blocked) {
        return sendJson(req, res, 429, { error: '请求过于频繁，请稍后再试' }, {
          extraHeaders: { 'Retry-After': String(rate.retryAfter) },
        })
      }
    }
    if (pathname === '/manage-api/health' && method === 'GET') {
      return sendJson(req, res, 200, { ok: true, service: 'xiaobu-admin', revision: curriculumRoutes.getState().revision, time: new Date().toISOString() })
    }
    if (await curriculumRoutes.handlePublic(req, res, pathname)) return
    if (await pipelineRoutes.handlePublic(req, res, pathname, url)) return
    if (await exploreRoutes.handlePublic(req, res, pathname, url)) return
    if (await papersRoutes.handlePublic(req, res, pathname, url)) return
    if (await aiRoutes.handlePublic(req, res, pathname)) return

    if (pathname === '/manage-api/admin/login' && method === 'POST') {
      const ip = auth.clientIp(req)
      const rate = auth.checkLoginRate(ip)
      if (rate.blocked) {
        return sendJson(req, res, 429, { error: `尝试次数过多，请 ${rate.retryAfter} 秒后再试` }, { extraHeaders: { 'Retry-After': String(rate.retryAfter) } })
      }
      let body
      try { body = await readJsonBody(req) } catch (err) { return sendJson(req, res, err.status || 400, { error: err.message }) }
      const password = typeof body?.password === 'string' ? body.password : ''
      if (!password) return sendJson(req, res, 400, { error: '请输入管理密码' })
      if (!auth.passwordMatches(password)) {
        auth.recordLoginFailure(ip)
        return sendJson(req, res, 401, { error: '管理密码不正确' })
      }
      auth.clearLoginFailure(ip)
      const token = auth.issueToken()
      audit.append({ action: 'login', summary: '管理员登录后台' })
      return sendJson(req, res, 200, { ok: true, token, expiresIn: Math.floor(auth.sessionTtlMs / 1000), passwordIsDefault: auth.isDefaultPassword })
    }

    if (!pathname.startsWith('/manage-api/admin/')) return sendJson(req, res, 404, { error: '接口不存在' })
    const authRes = auth.authenticate(req)
    if (!authRes.ok) return sendJson(req, res, 401, { error: authRes.error })

    if (pathname === '/manage-api/admin/logout' && method === 'POST') {
      auth.revokeToken(authRes.token)
      audit.append({ action: 'logout', summary: '管理员退出登录' })
      return sendJson(req, res, 200, { ok: true })
    }
    if (await curriculumRoutes.handleAdmin(req, res, pathname, url)) return
    if (await audioRoutes.handleAdmin(req, res, pathname)) return
    if (await pipelineRoutes.handleAdmin(req, res, pathname)) return
    if (await exploreRoutes.handleAdmin(req, res, pathname, url)) return
    if (await papersRoutes.handleAdmin(req, res, pathname, url)) return
    return sendJson(req, res, 404, { error: '接口不存在' })
  }

  const server = http.createServer(async (req, res) => {
    const incomingId = String(req.headers['x-request-id'] || '').trim()
    req.requestId = /^[a-zA-Z0-9_-]{8,64}$/.test(incomingId) ? incomingId : crypto.randomBytes(8).toString('hex')
    res.setHeader('X-Request-ID', req.requestId)
    try {
      const url = new URL(req.url || '/', 'http://localhost')
      const pathname = safeDecode(url.pathname)
      if (pathname === null) return sendText(res, 400, 'Bad Request')
      if (pathname.startsWith('/manage-api/')) return await handleApi(req, res, pathname, url)
      if (pathname.startsWith('/audio/')) return serveAudio(req, res, pathname)
      if (pathname === '/admin' || pathname.startsWith('/admin/')) return serveAdmin(req, res, pathname)
      if (req.method !== 'GET' && req.method !== 'HEAD') return sendText(res, 405, 'Method Not Allowed')
      return serveApp(req, res, pathname)
    } catch (err) {
      appendErrorLog(DATA_DIR, 'http', err, req.requestId)
      const status = Number.isInteger(err?.status) && err.status >= 400 && err.status < 600 ? err.status : 500
      const message = status < 500 ? (err.message || '请求参数有误') : '服务器内部错误'
      const payload = { error: message, requestId: req.requestId }
      if (status < 500 && Array.isArray(err?.errors)) payload.errors = err.errors
      if (!res.headersSent) await sendJson(req, res, status, payload)
      else res.end()
    }
  })
  const ratePruneTimer = setInterval(() => {
    const cutoff = Date.now() - PUBLIC_RATE_WINDOW_MS
    for (const [k, tsList] of publicRateWindows) {
      if (!tsList.length || tsList[tsList.length - 1] <= cutoff) {
        publicRateWindows.delete(k)
      }
    }
  }, 5 * 60 * 1000)
  ratePruneTimer.unref?.()
  server.on('close', () => clearInterval(ratePruneTimer))
  server.on('clientError', (_err, socket) => {
    if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\n\r\n')
  })

  return { server, pipeline, audioJobs, auth, getState: curriculumRoutes.getState, dataFile: curriculumRoutes.dataFile, distDir: DIST_DIR, distAdminDir: DIST_ADMIN_DIR }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const DATA_DIR = path.join(DEFAULT_BACKEND_DIR, 'data')
  process.on('uncaughtException', (err) => appendErrorLog(DATA_DIR, 'uncaughtException', err))
  process.on('unhandledRejection', (reason) => appendErrorLog(DATA_DIR, 'unhandledRejection', reason))

  const PORT = Number(process.env.PORT || 8787)
  const HOST = process.env.HOST || '0.0.0.0'
  const app = createAppServer()
  let pipelineTimer = null
  app.server.listen(PORT, HOST, () => {
    const shownHost = HOST === '0.0.0.0' || HOST === '::' ? '127.0.0.1' : HOST
    const base = `http://${shownHost}:${PORT}`
    console.log(`\n🦁 小步成长乐园 · 数据后台服务已启动\n   管理后台：${base}/admin/\n   学生端　：${base}/\n   数据文件：${app.dataFile}（revision ${app.getState().revision}）\n   管理密码：${app.auth.isDefaultPassword ? 'admin123（本地默认，生产环境请设置 XIAOBU_ADMIN_PASSWORD）' : '已自定义'}\n`)
    const safeEnsure = (opts = { respectSchedule: true }) => {
      app.pipeline.ensureDailyDrafts(new Date(), opts).catch((err) => appendErrorLog(DATA_DIR, 'pipeline', err))
    }
    safeEnsure({ respectSchedule: true, runIfEmpty: true })
    pipelineTimer = setInterval(() => safeEnsure({ respectSchedule: true }), 15 * 60 * 1000)
    pipelineTimer.unref?.()
    app.audioJobs.startAutoFill()
  })

  const gracefulShutdown = (signal) => {
    console.log(`\n[shutdown] 收到 ${signal}，正在优雅关闭服务...`)
    if (pipelineTimer) clearInterval(pipelineTimer)
    app.audioJobs.shutdown()
    app.server.close(() => process.exit(0))
    setTimeout(() => process.exit(1), 5000).unref?.()
  }
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'))
  process.on('SIGINT', () => gracefulShutdown('SIGINT'))
}
