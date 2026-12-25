#!/usr/bin/env node
/**
 * 小步成长乐园 · 数据管理后台服务（零第三方依赖，Node 18+）
 *
 * 模块化拆分：
 *  - middleware/auth.mjs      无状态 HMAC-SHA256 会话、反代真实 IP 识别与登录限流
 *  - services/audit.mjs       审计日志自动轮转（>2MB）+ 内存缓存
 *  - services/audio-jobs.mjs  异步目录扫描音频覆盖率 + 子进程任务与停机清理
 *  - lib/http.mjs             安全响应头、ETag/304、Gzip 压缩、Range 静态托管
 *  - lib/content-pipeline.mjs 内容流水线（含 SSRF 校验）
 */
import http from 'node:http'
import crypto from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  TERM_LABELS,
  clone,
  flattenTerm,
  sortTermIds,
  termMeta,
  termStats,
} from './lib/term-format.mjs'
import { validateTerm } from './lib/validate.mjs'
import { createContentPipeline } from './lib/content-pipeline.mjs'
import { createExploreStore } from './lib/explore-store.mjs'
import { createPapersStore } from './lib/papers-store.mjs'
import { migrateCurriculumFile } from './migrate-terms.mjs'
import { getSeasonalSpotlight } from './lib/seasonal-explore.mjs'
import { isInside, readJsonBody, safeDecode, sendJson, sendText, serveStaticFile } from './lib/http.mjs'
import { createAuthService } from './middleware/auth.mjs'
import { createAuditService } from './services/audit.mjs'
import { createAudioJobService } from './services/audio-jobs.mjs'
import { runSeed } from './seed.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_BACKEND_DIR = path.resolve(__dirname, '..')
const DEFAULT_ROOT = path.resolve(DEFAULT_BACKEND_DIR, '..')

const REMOTE_FLAG_SCRIPT = '<script>window.__XIAOBU_REMOTE_API__ = true;</script>'

function injectRemoteFlag(html) {
  if (html.includes('__XIAOBU_REMOTE_API__')) return html
  return html.replace('<head>', `<head>\n  ${REMOTE_FLAG_SCRIPT}`)
}

function statsSummary(s) {
  return `语文 ${s.chineseUnits} 单元/${s.chars} 字/${s.poems} 诗 · 英语 ${s.englishUnits} 单元/${s.words} 词 · 拼读 ${s.phonics} 卡`
}

function normalizeTermForStorage(id, validatedTerm, existing) {
  const meta = termMeta(id, existing)
  return {
    id,
    grade: meta.grade,
    semester: meta.semester,
    label: meta.label,
    shortLabel: meta.shortLabel,
    capabilities: meta.capabilities,
    chineseUnits: validatedTerm.chineseUnits,
    poems: validatedTerm.poems,
    englishUnits: validatedTerm.englishUnits,
    phonics: validatedTerm.phonics,
    pinyin: validatedTerm.pinyin,
  }
}

export function createAppServer(options = {}) {
  const ROOT = options.rootDir || DEFAULT_ROOT
  const BACKEND_DIR = options.backendDir || DEFAULT_BACKEND_DIR
  const DATA_DIR = options.dataDir || path.join(BACKEND_DIR, 'data')
  const DATA_FILE = path.join(DATA_DIR, 'curriculum.json')
  const SNAPSHOTS_DIR = path.join(DATA_DIR, 'snapshots')
  const MAX_SNAPSHOTS = 10
  const SNAPSHOT_NAME_RE = /^rev_\d+_\d+\.json$/
  const SEED_FILE = options.seedFile || path.join(BACKEND_DIR, 'data', 'seed.json')
  const AUDIT_FILE = path.join(DATA_DIR, 'audit.jsonl')
  const AUDIO_DIR = options.audioDir || path.join(BACKEND_DIR, 'audio')
  const DIST_DIR = options.distDir || path.join(ROOT, 'frontend', 'dist')
  const DIST_ADMIN_DIR = options.distAdminDir || path.join(ROOT, 'frontend', 'admin-dist')

  const ADMIN_PASSWORD = options.adminPassword ?? process.env.XIAOBU_ADMIN_PASSWORD ?? 'admin123'
  const IS_PROD = (options.nodeEnv ?? process.env.NODE_ENV) === 'production'
  const ALLOW_DEFAULT_PWD = (options.allowDefaultPassword ?? process.env.XIAOBU_ALLOW_DEFAULT_PASSWORD) === '1'

  if (IS_PROD && ADMIN_PASSWORD === 'admin123' && !ALLOW_DEFAULT_PWD) {
    throw new Error(
      '生产环境禁止使用默认管理密码 admin123！请设置强密码环境变量 XIAOBU_ADMIN_PASSWORD（如确需临时跳过，请设 XIAOBU_ALLOW_DEFAULT_PASSWORD=1）',
    )
  }

  const auth = createAuthService({
    adminPassword: ADMIN_PASSWORD,
    trustProxy: options.trustProxy ?? (process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true'),
  })
  const audit = createAuditService(AUDIT_FILE)
  const exploreStore = createExploreStore(path.join(DATA_DIR, 'explore.json'))
  const papersStore = createPapersStore(path.join(DATA_DIR, 'papers.json'))

  function loadCurriculum() {
    if (!existsSync(DATA_FILE)) {
      if (existsSync(SEED_FILE)) {
        mkdirSync(DATA_DIR, { recursive: true })
        writeFileSync(DATA_FILE, readFileSync(SEED_FILE, 'utf8'), 'utf8')
      } else {
        runSeed({ silent: true, reset: false })
      }
    }
    let raw
    try {
      raw = JSON.parse(readFileSync(DATA_FILE, 'utf8'))
    } catch (err) {
      const corruptBackup = `${DATA_FILE}.corrupt.${Date.now()}`
      try {
        if (existsSync(DATA_FILE)) {
          copyFileSync(DATA_FILE, corruptBackup)
          console.error(`[warn] 已备份损坏的题库文件至 ${corruptBackup}`)
        }
      } catch (bakErr) {
        console.error(`[warn] 备份损坏的题库文件失败（${bakErr.message}）`)
      }
      console.error(`[warn] 读取 ${DATA_FILE} 失败（${err.message}），回退到初始数据`)
      if (existsSync(SEED_FILE)) {
        writeFileSync(DATA_FILE, readFileSync(SEED_FILE, 'utf8'), 'utf8')
      } else {
        runSeed({ silent: true, reset: true })
      }
      raw = JSON.parse(readFileSync(DATA_FILE, 'utf8'))
    }
    if (!raw || typeof raw !== 'object' || !raw.terms || typeof raw.terms !== 'object') {
      throw new Error('backend/data/curriculum.json 格式损坏，请执行 node backend/server/seed.mjs --reset')
    }
    const ids = Object.keys(raw.terms)
    if (!ids.length) {
      throw new Error('题库数据为空，请执行 node backend/server/seed.mjs --reset')
    }
    for (const id of ids) {
      const meta = termMeta(id, raw.terms[id])
      raw.terms[id] = {
        ...raw.terms[id],
        id,
        grade: meta.grade,
        semester: meta.semester,
        label: meta.label,
        shortLabel: meta.shortLabel,
        capabilities: meta.capabilities,
      }
    }
    return {
      format: 'xiaobu-curriculum',
      version: 1,
      revision: Number(raw.revision) || 1,
      updatedAt: raw.updatedAt || new Date().toISOString(),
      terms: raw.terms,
    }
  }

  let state = loadCurriculum()
  const STANDARD_12_TERMS = ['g1_s1', 'g1_s2', 'g2_s1', 'g2_s2', 'g3_s1', 'g3_s2', 'g4_s1', 'g4_s2', 'g5_s1', 'g5_s2', 'g6_s1', 'g6_s2']
  const missingTerms = STANDARD_12_TERMS.filter((id) => !state.terms[id])
  if (missingTerms.length) {
    console.warn(`[warn] 检测到缺失 ${missingTerms.length} 个内置学段（${missingTerms.join(', ')}），可执行 node backend/server/migrate-terms.mjs 或在后台总览页点击一键补全`)
  }

  const pipeline = createContentPipeline({
    dataFile: path.join(DATA_DIR, 'packs.json'),
    getTerms: () => state.terms,
    onAudit: (entry) => audit.append(entry),
  })

  const audioJobs = createAudioJobService({
    rootDir: ROOT,
    audioDir: AUDIO_DIR,
    getTerms: () => state.terms,
    onAudit: (entry) => audit.append(entry),
  })

  function termHash(term) {
    return crypto.createHash('sha256').update(JSON.stringify(flattenTerm(term)), 'utf8').digest('hex').slice(0, 16)
  }

  function termOrder() {
    return sortTermIds(state.terms)
  }

  function buildSyncManifest() {
    const terms = {}
    for (const id of termOrder()) terms[id] = { hash: termHash(state.terms[id]) }
    const packsInfo = pipeline.getManifestInfo()
    return {
      revision: state.revision,
      updatedAt: state.updatedAt,
      rolloutPercent: packsInfo.rolloutPercent,
      terms,
      packs: packsInfo,
    }
  }

  function listSnapshots() {
    if (!existsSync(SNAPSHOTS_DIR)) return []
    const files = readdirSync(SNAPSHOTS_DIR)
      .filter((f) => SNAPSHOT_NAME_RE.test(f))
      .map((filename) => {
        const full = path.join(SNAPSHOTS_DIR, filename)
        const st = statSync(full)
        const m = /^rev_(\d+)_(\d+)\.json$/.exec(filename)
        return {
          filename,
          revision: m ? Number(m[1]) : 0,
          savedAt: m ? new Date(Number(m[2])).toISOString() : st.mtime.toISOString(),
          sizeBytes: st.size,
          _ts: m ? Number(m[2]) : st.mtimeMs,
        }
      })
      .sort((a, b) => b._ts - a._ts)
      .map(({ _ts, ...rest }) => rest)
    return files
  }

  function snapshotBeforeWrite() {
    if (!existsSync(DATA_FILE)) return
    try {
      mkdirSync(SNAPSHOTS_DIR, { recursive: true })
      const raw = readFileSync(DATA_FILE, 'utf8')
      let rev = state.revision
      try {
        const parsed = JSON.parse(raw)
        if (Number(parsed?.revision) > 0) rev = Number(parsed.revision)
      } catch {}
      const filename = `rev_${rev}_${Date.now()}.json`
      writeFileSync(path.join(SNAPSHOTS_DIR, filename), raw, 'utf8')
      const all = listSnapshots()
      for (const old of all.slice(MAX_SNAPSHOTS)) {
        try { unlinkSync(path.join(SNAPSHOTS_DIR, old.filename)) } catch {}
      }
    } catch (err) {
      console.error('[warn] 创建题库快照失败：', err.message)
    }
  }

  function persistState({ skipSnapshot = false } = {}) {
    mkdirSync(DATA_DIR, { recursive: true })
    if (!skipSnapshot) snapshotBeforeWrite()
    const tmp = `${DATA_FILE}.${process.pid}.${Date.now()}.tmp`
    writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8')
    renameSync(tmp, DATA_FILE)
  }

  function buildPublicCurriculum() {
    const terms = {}
    const order = termOrder()
    for (const id of order) terms[id] = flattenTerm(state.terms[id], id)
    return { revision: state.revision, updatedAt: state.updatedAt, order, terms }
  }

  function adminTerm(id) {
    const term = state.terms[id]
    const meta = termMeta(id, term)
    return {
      ...clone(term),
      id,
      grade: meta.grade,
      semester: meta.semester,
      label: meta.label,
      shortLabel: meta.shortLabel,
      capabilities: meta.capabilities,
      stats: termStats(term),
    }
  }

  function buildAdminCurriculum() {
    const order = termOrder()
    const terms = {}
    const totals = {
      chars: 0,
      recognizeChars: 0,
      garden: 0,
      poems: 0,
      words: 0,
      keySentences: 0,
      phonics: 0,
      pinyin: 0,
    }
    for (const id of order) {
      const t = adminTerm(id)
      terms[id] = t
      totals.chars += t.stats.chars || 0
      totals.recognizeChars += t.stats.recognizeChars || 0
      totals.garden += t.stats.garden || 0
      totals.poems += t.stats.poems || 0
      totals.words += t.stats.words || 0
      totals.keySentences += t.stats.keySentences || 0
      totals.phonics += t.stats.phonics || 0
      totals.pinyin += t.stats.pinyin || 0
    }
    const papersCount = papersStore.listAdminPapers({}).papers.length
    const exploreCount = exploreStore.getAdminExplore({}).items.length
    return {
      revision: state.revision,
      updatedAt: state.updatedAt,
      order,
      terms,
      totals,
      papersCount,
      exploreCount,
      passwordIsDefault: auth.isDefaultPassword,
    }
  }

  function resetFromSeed(termId) {
    if (!existsSync(SEED_FILE)) runSeed({ silent: true, reset: false })
    const seed = JSON.parse(readFileSync(SEED_FILE, 'utf8'))
    const ids = termId ? [termId] : Object.keys(seed.terms || {})
    for (const id of ids) {
      const source = seed.terms?.[id]
      if (!source) throw Object.assign(new Error(`初始快照缺少学段 ${id}`), { status: 400 })
      const copy = clone(source)
      const meta = termMeta(id, copy)
      delete copy.id
      delete copy.label
      state.terms[id] = {
        id,
        grade: meta.grade,
        semester: meta.semester,
        label: meta.label,
        shortLabel: meta.shortLabel,
        capabilities: meta.capabilities,
        ...copy,
      }
    }
    state.revision++
    state.updatedAt = new Date().toISOString()
    persistState()
    return ids
  }

  function serveAudio(req, res, pathname) {
    const rel = safeDecode(pathname.slice('/audio/'.length))
    if (rel === null || !rel || rel.includes('\0')) return sendText(res, 400, 'Bad Request')
    const file = path.resolve(AUDIO_DIR, rel)
    if (!isInside(AUDIO_DIR, file)) return sendText(res, 403, 'Forbidden')
    const isManifest = path.basename(file) === 'manifest.json'
    const ok = serveStaticFile(req, res, file, {
      cacheControl: isManifest ? 'no-store' : 'public, max-age=2592000, immutable',
    })
    if (!ok) return sendText(res, 404, 'Audio Not Found')
  }

  function serveAdmin(req, res, pathname) {
    if (pathname === '/admin') {
      res.writeHead(302, { Location: '/admin/' })
      return res.end()
    }
    if (!existsSync(path.join(DIST_ADMIN_DIR, 'index.html'))) {
      return sendText(res, 503, '管理后台尚未构建，请先执行：npm run build:admin')
    }
    const rel = safeDecode(pathname.slice('/admin/'.length))
    if (rel === null || rel.includes('\0')) return sendText(res, 400, 'Bad Request')
    const target = path.resolve(DIST_ADMIN_DIR, rel || 'index.html')
    if (!isInside(DIST_ADMIN_DIR, target)) return sendText(res, 403, 'Forbidden')
    const isAsset = rel.startsWith('assets/')
    if (serveStaticFile(req, res, target, { cacheControl: isAsset ? 'public, max-age=31536000, immutable' : 'no-cache' })) return
    if (!path.extname(rel)) {
      if (serveStaticFile(req, res, path.join(DIST_ADMIN_DIR, 'index.html'), { cacheControl: 'no-cache' })) return
    }
    return sendText(res, 404, 'Not Found')
  }

  function serveApp(req, res, pathname) {
    if (!existsSync(path.join(DIST_DIR, 'index.html'))) {
      return sendText(res, 503, '学生端尚未构建，请先执行：npm run build')
    }
    const rel = safeDecode(pathname.slice(1))
    if (rel === null || rel.includes('\0')) return sendText(res, 400, 'Bad Request')
    const target = path.resolve(DIST_DIR, rel || 'index.html')
    if (!isInside(DIST_DIR, target)) return sendText(res, 403, 'Forbidden')
    const isAsset = rel.startsWith('assets/')
    const isHtml = target.endsWith('index.html') || path.extname(target) === '.html'
    if (isHtml) {
      if (serveStaticFile(req, res, target, { cacheControl: 'no-cache', transformHtml: injectRemoteFlag })) return
    } else if (serveStaticFile(req, res, target, { cacheControl: isAsset ? 'public, max-age=31536000, immutable' : 'no-cache' })) {
      return
    }
    if (!path.extname(rel)) {
      if (serveStaticFile(req, res, path.join(DIST_DIR, 'index.html'), { cacheControl: 'no-cache', transformHtml: injectRemoteFlag })) return
    }
    return sendText(res, 404, 'Not Found')
  }

  async function handleApi(req, res, pathname, url) {
    const method = req.method || 'GET'

    // ---- 公开接口（支持 ETag / 304 与 Gzip） ----
    if (pathname === '/manage-api/health' && method === 'GET') {
      return sendJson(req, res, 200, { ok: true, service: 'xiaobu-admin', revision: state.revision, time: new Date().toISOString() })
    }
    if (pathname === '/manage-api/curriculum' && method === 'GET') {
      return sendJson(req, res, 200, buildPublicCurriculum(), {
        etag: `cur-r${state.revision}`,
        cacheControl: 'no-cache',
      })
    }
    if (pathname === '/manage-api/sync/manifest' && method === 'GET') {
      const manifest = buildSyncManifest()
      return sendJson(req, res, 200, manifest, {
        etag: `man-r${state.revision}-p${manifest.packs?.revision ?? 0}`,
        cacheControl: 'no-cache',
      })
    }
    const syncTermMatch = /^\/manage-api\/sync\/terms\/([a-zA-Z0-9_]+)$/.exec(pathname)
    if (syncTermMatch && method === 'GET') {
      const id = syncTermMatch[1]
      if (!state.terms[id]) return sendJson(req, res, 404, { error: '学段不存在' })
      const hash = termHash(state.terms[id])
      return sendJson(req, res, 200, { id, hash, term: flattenTerm(state.terms[id], id) }, {
        etag: `term-${id}-${hash}`,
        cacheControl: 'no-cache',
      })
    }
    if (pathname === '/manage-api/packs' && method === 'GET') {
      const termId = url.searchParams.get('termId') || ''
      if (termId && !state.terms[termId]) return sendJson(req, res, 404, { error: '学段不存在' })
      const date = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('date') || '') ? url.searchParams.get('date') : undefined
      return sendJson(req, res, 200, pipeline.getPublished({ termId, date }))
    }
    if (pathname === '/manage-api/explore' && method === 'GET') {
      const category = url.searchParams.get('category') || ''
      const sinceRaw = url.searchParams.get('sinceRevision')
      const sinceRevision = sinceRaw !== null && sinceRaw !== '' && /^\d+$/.test(sinceRaw) ? Number(sinceRaw) : null
      const data = exploreStore.getPublicExplore({ category, sinceRevision })
      return sendJson(req, res, 200, data, {
        etag: `exp-r${data.revision}-${category || 'all'}`,
        cacheControl: 'no-cache',
      })
    }
    if (pathname === '/manage-api/explore/seasonal' && method === 'GET') {
      const dateParam = url.searchParams.get('date') || ''
      const date = /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : undefined
      const pub = exploreStore.getPublicExplore()
      const spotlight = getSeasonalSpotlight(date, { customItems: pub.items })
      return sendJson(req, res, 200, spotlight, {
        cacheControl: 'no-cache',
      })
    }
    if (pathname === '/manage-api/papers' && method === 'GET') {
      const subject = url.searchParams.get('subject') || ''
      const termId = url.searchParams.get('termId') || ''
      const sinceRaw = url.searchParams.get('sinceRevision')
      const sinceRevision = sinceRaw !== null && sinceRaw !== '' && /^\d+$/.test(sinceRaw) ? Number(sinceRaw) : null
      const data = papersStore.getPublicPapers({ subject, termId, sinceRevision })
      return sendJson(req, res, 200, data, {
        etag: `pap-r${data.revision}-${subject || 'all'}-${termId || 'all'}`,
        cacheControl: 'no-cache',
      })
    }

    // ---- 登录 ----
    if (pathname === '/manage-api/admin/login' && method === 'POST') {
      const ip = auth.clientIp(req)
      const rate = auth.checkLoginRate(ip)
      if (rate.blocked) {
        return sendJson(req, res, 429, { error: `尝试次数过多，请 ${rate.retryAfter} 秒后再试` }, {
          extraHeaders: { 'Retry-After': String(rate.retryAfter) },
        })
      }
      let body
      try {
        body = await readJsonBody(req)
      } catch (err) {
        return sendJson(req, res, err.status || 400, { error: err.message })
      }
      const password = typeof body?.password === 'string' ? body.password : ''
      if (!password) return sendJson(req, res, 400, { error: '请输入管理密码' })
      if (!auth.passwordMatches(password)) {
        auth.recordLoginFailure(ip)
        return sendJson(req, res, 401, { error: '管理密码不正确' })
      }
      auth.clearLoginFailure(ip)
      const token = auth.issueToken()
      audit.append({ action: 'login', summary: '管理员登录后台' })
      return sendJson(req, res, 200, {
        ok: true,
        token,
        expiresIn: Math.floor(auth.sessionTtlMs / 1000),
        passwordIsDefault: auth.isDefaultPassword,
      })
    }

    // ---- 以下均需登录 ----
    if (!pathname.startsWith('/manage-api/admin/')) {
      return sendJson(req, res, 404, { error: '接口不存在' })
    }
    const authRes = auth.authenticate(req)
    if (!authRes.ok) return sendJson(req, res, 401, { error: authRes.error })

    if (pathname === '/manage-api/admin/logout' && method === 'POST') {
      auth.revokeToken(authRes.token)
      audit.append({ action: 'logout', summary: '管理员退出登录' })
      return sendJson(req, res, 200, { ok: true })
    }

    if (pathname === '/manage-api/admin/curriculum' && method === 'GET') {
      return sendJson(req, res, 200, buildAdminCurriculum())
    }

    if (pathname === '/manage-api/admin/terms/sync-builtin' && method === 'POST') {
      try {
        const resMig = migrateCurriculumFile({
          dataDir: DATA_DIR,
          seedFile: SEED_FILE,
          dryRun: false,
          onAudit: (entry) => audit.append(entry),
        })
        if (resMig.mutated) {
          state = loadCurriculum()
        }
        return sendJson(req, res, 200, {
          ok: true,
          mutated: resMig.mutated,
          changes: resMig.changes,
          ...buildAdminCurriculum(),
          message: resMig.mutated ? `已无损补齐 ${resMig.changes.length} 个学段与增量教材字段` : '全部 12 学期教材与增量字段已齐全',
        })
      } catch (err) {
        return sendJson(req, res, 500, { error: err?.message || '同步内置教材失败' })
      }
    }

    if (pathname === '/manage-api/admin/terms' && method === 'POST') {
      let body
      try {
        body = await readJsonBody(req)
      } catch (err) {
        return sendJson(req, res, err.status || 400, { error: err.message })
      }
      const id = String(body?.id || '').trim()
      if (!/^[a-zA-Z0-9_]{2,32}$/.test(id)) {
        return sendJson(req, res, 422, { error: '学段 ID 仅支持 2-32 位字母、数字或下划线（如 g2_s2）' })
      }
      if (state.terms[id]) return sendJson(req, res, 409, { error: `学段 ${id} 已存在` })
      const meta = termMeta(id, body || {})
      state.terms[id] = {
        id,
        grade: meta.grade,
        semester: meta.semester,
        label: String(body?.label || meta.label).trim() || meta.label,
        shortLabel: String(body?.shortLabel || meta.shortLabel).trim() || meta.shortLabel,
        capabilities: meta.capabilities,
        chineseUnits: [],
        poems: [],
        englishUnits: [],
        phonics: [],
        pinyin: [],
      }
      state.revision++
      state.updatedAt = new Date().toISOString()
      persistState()
      audit.append({ action: 'create', termId: id, summary: `新增学段 ${state.terms[id].label} (${id})` })
      return sendJson(req, res, 201, {
        ok: true,
        ...buildAdminCurriculum(),
        term: adminTerm(id),
        message: `已新增学段 ${state.terms[id].label}`,
      })
    }

    const termMatch = /^\/manage-api\/admin\/terms\/([a-zA-Z0-9_]+)$/.exec(pathname)
    if (termMatch && method === 'PUT') {
      const id = termMatch[1]
      if (!state.terms[id]) return sendJson(req, res, 404, { error: '学段不存在' })
      let body
      try {
        body = await readJsonBody(req)
      } catch (err) {
        return sendJson(req, res, err.status || 400, { error: err.message })
      }
      const rawTerm = body?.term ?? body
      const result = validateTerm(rawTerm, { existing: state.terms[id] })
      if (!result.ok) {
        return sendJson(req, res, 422, { error: '校验未通过，请修正标出的问题后再保存', errors: result.errors })
      }
      const mergedExisting = {
        ...state.terms[id],
        ...(rawTerm?.label ? { label: String(rawTerm.label).trim() } : {}),
        ...(rawTerm?.shortLabel ? { shortLabel: String(rawTerm.shortLabel).trim() } : {}),
        ...(rawTerm?.capabilities ? { capabilities: rawTerm.capabilities } : {}),
      }
      const normalized = normalizeTermForStorage(id, result.term, mergedExisting)
      state.terms[id] = normalized
      state.revision++
      state.updatedAt = new Date().toISOString()
      persistState()
      audit.append({
        action: 'update',
        termId: id,
        summary: `保存 ${normalized.label}：${statsSummary(termStats(normalized))}`,
      })
      return sendJson(req, res, 200, {
        ok: true,
        revision: state.revision,
        updatedAt: state.updatedAt,
        term: adminTerm(id),
        message: '已保存并发布，学生端刷新后生效',
      })
    }

    if (pathname === '/manage-api/admin/export' && method === 'GET') {
      const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '')
      return sendJson(
        req,
        res,
        200,
        {
          format: 'xiaobu-curriculum',
          version: 1,
          revision: state.revision,
          exportedAt: new Date().toISOString(),
          terms: clone(state.terms),
        },
        { extraHeaders: { 'Content-Disposition': `attachment; filename="xiaobu-curriculum-${stamp}.json"` } },
      )
    }

    if (pathname === '/manage-api/admin/import' && method === 'POST') {
      let body
      try {
        body = await readJsonBody(req)
      } catch (err) {
        return sendJson(req, res, err.status || 400, { error: err.message })
      }
      const payload = body?.data ?? body
      if (!payload || typeof payload !== 'object' || !payload.terms || typeof payload.terms !== 'object') {
        return sendJson(req, res, 422, { error: '导入失败：文件格式不正确', errors: ['需要包含 terms 字段的题库导出 JSON 文件'] })
      }
      const errors = []
      const nextTerms = {}
      const importIds = sortTermIds(payload.terms)
      if (!importIds.length) {
        return sendJson(req, res, 422, { error: '导入失败：terms 中没有任何学段', errors: ['导入文件 terms 对象为空'] })
      }
      for (const id of importIds) {
        if (!/^[a-zA-Z0-9_]{2,32}$/.test(id)) {
          errors.push(`非法学段 ID：${id}`)
          continue
        }
        const rawTerm = payload.terms[id]
        if (!rawTerm || typeof rawTerm !== 'object') {
          errors.push(`学段格式错误：${id}`)
          continue
        }
        const meta = termMeta(id, rawTerm)
        const result = validateTerm(rawTerm, { existing: state.terms[id] || rawTerm })
        if (!result.ok) {
          result.errors.forEach((msg) => errors.push(`[${meta.label}] ${msg}`))
          continue
        }
        nextTerms[id] = normalizeTermForStorage(id, result.term, { ...(state.terms[id] || {}), ...rawTerm })
      }
      if (errors.length) {
        return sendJson(req, res, 422, { error: '导入校验未通过，现有数据未改动', errors: [...new Set(errors)].slice(0, 40) })
      }
      for (const id of importIds) state.terms[id] = nextTerms[id]
      state.revision++
      state.updatedAt = new Date().toISOString()
      persistState()
      audit.append({ action: 'import', summary: `导入题库 JSON（覆盖 ${importIds.length} 个学段）` })
      return sendJson(req, res, 200, { ok: true, ...buildAdminCurriculum(), message: `导入成功，已更新 ${importIds.length} 个学段` })
    }

    if (pathname === '/manage-api/admin/reset' && method === 'POST') {
      let body
      try {
        body = await readJsonBody(req)
      } catch (err) {
        return sendJson(req, res, err.status || 400, { error: err.message })
      }
      const termId = body?.termId ? String(body.termId) : null
      if (termId && !state.terms[termId]) return sendJson(req, res, 404, { error: '学段不存在' })
      let ids
      try {
        ids = resetFromSeed(termId)
      } catch (err) {
        return sendJson(req, res, err.status || 500, { error: err.message })
      }
      const labels = ids.map((id) => state.terms[id]?.label || TERM_LABELS[id] || id).join('、')
      audit.append({ action: 'reset', termId: termId || 'all', summary: `恢复初始版本：${labels}` })
      return sendJson(req, res, 200, {
        ok: true,
        ...buildAdminCurriculum(),
        message: termId ? `${state.terms[termId]?.label || termId} 已恢复为内置初始版本` : '内置初始学段已恢复为初始版本',
      })
    }

    if (pathname === '/manage-api/admin/audit' && method === 'GET') {
      const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get('limit') || '50', 10) || 50))
      return sendJson(req, res, 200, { items: audit.read(limit) })
    }

    if (pathname === '/manage-api/admin/snapshots' && method === 'GET') {
      return sendJson(req, res, 200, { items: listSnapshots() })
    }

    if (pathname === '/manage-api/admin/snapshots/restore' && method === 'POST') {
      let body
      try {
        body = await readJsonBody(req)
      } catch (err) {
        return sendJson(req, res, err.status || 400, { error: err.message })
      }
      const filename = String(body?.filename || '').trim()
      if (!SNAPSHOT_NAME_RE.test(filename)) {
        return sendJson(req, res, 400, { error: '非法的快照文件名' })
      }
      const fullPath = path.resolve(SNAPSHOTS_DIR, filename)
      if (!isInside(SNAPSHOTS_DIR, fullPath) || !existsSync(fullPath)) {
        return sendJson(req, res, 404, { error: '快照文件不存在' })
      }
      let snap
      try {
        snap = JSON.parse(readFileSync(fullPath, 'utf8'))
      } catch {
        return sendJson(req, res, 422, { error: '快照文件损坏，无法解析' })
      }
      if (!snap || typeof snap !== 'object' || !snap.terms || typeof snap.terms !== 'object') {
        return sendJson(req, res, 422, { error: '快照格式不正确' })
      }
      const ids = sortTermIds(snap.terms)
      if (!ids.length) return sendJson(req, res, 422, { error: '快照中没有学段数据' })
      const errors = []
      const nextTerms = {}
      for (const id of ids) {
        const result = validateTerm(snap.terms[id], { existing: state.terms[id] || snap.terms[id] })
        if (!result.ok) {
          result.errors.forEach((msg) => errors.push(`[${id}] ${msg}`))
          continue
        }
        nextTerms[id] = normalizeTermForStorage(id, result.term, { ...(state.terms[id] || {}), ...snap.terms[id] })
      }
      if (errors.length) {
        return sendJson(req, res, 422, { error: '快照校验未通过，现有数据未改动', errors: errors.slice(0, 40) })
      }
      state.terms = nextTerms
      state.revision++
      state.updatedAt = new Date().toISOString()
      persistState()
      audit.append({ action: 'restore', summary: `回滚至快照 ${filename}（rev.${snap.revision ?? '?'} → rev.${state.revision}）` })
      return sendJson(req, res, 200, {
        ok: true,
        ...buildAdminCurriculum(),
        message: `已回滚至快照 ${filename}（当前 rev.${state.revision}）`,
      })
    }

    if (pathname === '/manage-api/admin/audio/status' && method === 'GET') {
      return sendJson(req, res, 200, await audioJobs.buildStatus())
    }

    if (pathname === '/manage-api/admin/audio/generate' && method === 'POST') {
      let body = {}
      if (Number(req.headers['content-length'] || 0) > 0) {
        try {
          body = await readJsonBody(req)
        } catch (err) {
          return sendJson(req, res, err.status || 400, { error: err.message })
        }
      }
      const kinds = Array.isArray(body?.kinds) ? body.kinds : null
      const resJob = audioJobs.startJob({ force: !!body?.force, kinds })
      if (resJob.conflict) {
        return sendJson(req, res, 409, { error: '已有音频生成任务正在进行中，请稍候', job: resJob.job })
      }
      return sendJson(req, res, 200, { ok: true, job: resJob.job })
    }

    if (pathname === '/manage-api/admin/audio/job' && method === 'GET') {
      return sendJson(req, res, 200, { job: audioJobs.jobDetail() })
    }

    if (pathname === '/manage-api/admin/audio/cancel' && method === 'POST') {
      const resCancel = audioJobs.cancelJob()
      if (!resCancel.ok) {
        return sendJson(req, res, 409, { error: resCancel.error, job: resCancel.job })
      }
      return sendJson(req, res, 200, { ok: true, job: resCancel.job })
    }

    // ---- 内容流水线 ----
    if (pathname === '/manage-api/admin/pipeline' && method === 'GET') {
      return sendJson(req, res, 200, {
        ...pipeline.getAdminState(),
        terms: termOrder().map((id) => ({ id, label: state.terms[id]?.label || TERM_LABELS[id] || id })),
      })
    }
    if (pathname === '/manage-api/admin/pipeline/run' && method === 'POST') {
      let body = {}
      try {
        if (Number(req.headers['content-length'] || 0) > 0) body = await readJsonBody(req)
      } catch (err) {
        return sendJson(req, res, err.status || 400, { error: err.message })
      }
      const date = /^\d{4}-\d{2}-\d{2}$/.test(body?.date || '') ? body.date : undefined
      const force = !!body?.force
      const autoPublish = typeof body?.autoPublish === 'boolean' ? body.autoPublish : undefined
      const result = await pipeline.run({ date, force, autoPublish })
      if (!result.busy) {
        const pubText = result.published ? `，自动发布 ${result.published} 个` : ''
        audit.append({ action: 'pipeline-run', summary: `生成内容包 ${result.created} 个${pubText}（${result.lastRun?.date || ''}${force ? '，强制刷新' : ''}）` })
      }
      return sendJson(req, res, 200, { ok: true, ...result, state: pipeline.getAdminState() })
    }
    if (pathname === '/manage-api/admin/pipeline/approve-all' && method === 'POST') {
      const result = pipeline.approveAll()
      const msg = result.published > 0
        ? `已批量发布 ${result.published} 个内容包${result.skipped.length ? `（${result.skipped.length} 个未通过校验保留草稿）` : ''}`
        : result.skipped.length
          ? `没有可发布的草稿（${result.skipped.length} 个未通过质量校验）`
          : '当前没有待审核草稿'
      return sendJson(req, res, 200, { ok: true, ...result, message: msg, state: pipeline.getAdminState() })
    }
    if (pathname === '/manage-api/admin/pipeline/settings' && method === 'POST') {
      let body = {}
      try {
        body = await readJsonBody(req)
      } catch (err) {
        return sendJson(req, res, err.status || 400, { error: err.message })
      }
      try {
        const settings = pipeline.setSettings({
          rolloutPercent: body?.rolloutPercent,
          feedUrl: body?.feedUrl,
          autoPublish: body?.autoPublish,
          autoRunHour: body?.autoRunHour,
        })
        const hourLabel = `${String(settings.autoRunHour).padStart(2, '0')}:00`
        audit.append({
          action: 'pipeline-settings',
          summary: `更新流水线设置：灰度 ${settings.rolloutPercent}%、${settings.autoPublish ? `自动发布（每日 ${hourLabel}）` : '仅生成草稿'}${settings.feedUrl ? '、已配置远程内容源' : ''}`,
        })
        return sendJson(req, res, 200, { ok: true, settings, state: pipeline.getAdminState() })
      } catch (err) {
        return sendJson(req, res, err.status || 422, { error: err.message })
      }
    }
    const pipelinePackMatch = /^\/manage-api\/admin\/pipeline\/packs\/([a-zA-Z0-9_-]+)\/(approve|reject)$/.exec(pathname)
    if (pipelinePackMatch && method === 'POST') {
      const [, packId, action] = pipelinePackMatch
      const pack = action === 'approve' ? pipeline.approve(packId) : pipeline.reject(packId)
      if (!pack) return sendJson(req, res, 404, { error: '内容包不存在' })
      return sendJson(req, res, 200, {
        ok: true,
        pack,
        message: action === 'approve' ? '已通过并发布，学生端将自动同步更新' : '已驳回该内容包',
        state: pipeline.getAdminState(),
      })
    }

    // ---- 探索馆内容管理 ----
    if (pathname === '/manage-api/admin/explore' && method === 'GET') {
      const category = url.searchParams.get('category') || ''
      const status = url.searchParams.get('status') || ''
      const q = url.searchParams.get('q') || ''
      return sendJson(req, res, 200, exploreStore.getAdminExplore({ category, status, q }))
    }
    if (pathname === '/manage-api/admin/explore' && method === 'POST') {
      let body
      try {
        body = await readJsonBody(req)
      } catch (err) {
        return sendJson(req, res, err.status || 400, { error: err.message })
      }
      const r = exploreStore.upsertExploreItem(body)
      if (!r.ok) return sendJson(req, res, 400, { error: r.errors.join('；'), errors: r.errors })
      audit.append({ action: r.created ? 'explore.create' : 'explore.update', summary: `${r.created ? '新建' : '更新'}探索科普「${r.item.title}」(${r.item.id})` })
      return sendJson(req, res, r.created ? 201 : 200, { ok: true, item: r.item, revision: r.revision })
    }
    if (pathname === '/manage-api/admin/explore/import' && method === 'POST') {
      let body
      try {
        body = await readJsonBody(req)
      } catch (err) {
        return sendJson(req, res, err.status || 400, { error: err.message })
      }
      const items = Array.isArray(body) ? body : Array.isArray(body?.items) ? body.items : null
      if (!items) return sendJson(req, res, 400, { error: '请求体需为数组或包含 items 数组' })
      const mode = body?.mode === 'skip' ? 'skip' : 'merge'
      const dryRun = Boolean(body?.dryRun)
      const r = exploreStore.batchImportExploreItems(items, { mode, dryRun })
      if (!dryRun && (r.summary.inserted > 0 || r.summary.updated > 0)) {
        audit.append({ action: 'explore.import', summary: `批量导入探索科普：新增 ${r.summary.inserted}，更新 ${r.summary.updated}，跳过 ${r.summary.skipped}，失败 ${r.summary.invalid}` })
      }
      return sendJson(req, res, 200, r)
    }
    const exploreIdMatch = /^\/manage-api\/admin\/explore\/([a-z0-9_-]{3,64})$/.exec(pathname)
    if (exploreIdMatch && method === 'PUT') {
      const id = exploreIdMatch[1]
      let body
      try {
        body = await readJsonBody(req)
      } catch (err) {
        return sendJson(req, res, err.status || 400, { error: err.message })
      }
      const r = exploreStore.upsertExploreItem(body, { expectedId: id })
      if (!r.ok) return sendJson(req, res, 400, { error: r.errors.join('；'), errors: r.errors })
      audit.append({ action: 'explore.update', summary: `更新探索科普「${r.item.title}」(${r.item.id})` })
      return sendJson(req, res, 200, { ok: true, item: r.item, revision: r.revision })
    }
    if (exploreIdMatch && method === 'DELETE') {
      const id = exploreIdMatch[1]
      const r = exploreStore.deleteExploreItem(id)
      if (!r.ok) return sendJson(req, res, 404, { error: '条目不存在' })
      audit.append({ action: 'explore.delete', summary: `删除探索科普 ${id}` })
      return sendJson(req, res, 200, { ok: true, revision: r.revision })
    }

    // ---- 固定真题试卷库管理接口 ----
    if (pathname === '/manage-api/admin/papers' && method === 'GET') {
      const subject = url.searchParams.get('subject') || ''
      const termId = url.searchParams.get('termId') || ''
      const status = url.searchParams.get('status') || ''
      return sendJson(req, res, 200, papersStore.listAdminPapers({ subject, termId, status }))
    }
    if (pathname === '/manage-api/admin/papers' && method === 'POST') {
      let body
      try {
        body = await readJsonBody(req)
      } catch (err) {
        return sendJson(req, res, err.status || 400, { error: err.message })
      }
      const r = papersStore.upsertPaper(body)
      if (!r.ok) return sendJson(req, res, 400, { error: r.errors.join('；'), errors: r.errors })
      audit.append({ action: r.created ? 'papers.create' : 'papers.update', summary: `${r.created ? '新建' : '更新'}真题卷「${r.paper.title}」(${r.paper.id})` })
      return sendJson(req, res, r.created ? 201 : 200, { ok: true, paper: r.paper, revision: r.revision })
    }
    if (pathname === '/manage-api/admin/papers/import' && method === 'POST') {
      let body
      try {
        body = await readJsonBody(req)
      } catch (err) {
        return sendJson(req, res, err.status || 400, { error: err.message })
      }
      const items = Array.isArray(body) ? body : Array.isArray(body?.papers) ? body.papers : null
      if (!items) return sendJson(req, res, 400, { error: '请求体需为数组或包含 papers 数组' })
      const mode = body?.mode === 'skip' ? 'skip' : 'merge'
      const dryRun = Boolean(body?.dryRun)
      const r = papersStore.batchImportPapers(items, { mode, dryRun })
      if (!dryRun && (r.summary.inserted > 0 || r.summary.updated > 0)) {
        audit.append({ action: 'papers.import', summary: `批量导入真题卷：新增 ${r.summary.inserted}，更新 ${r.summary.updated}，跳过 ${r.summary.skipped}，失败 ${r.summary.invalid}` })
      }
      return sendJson(req, res, 200, r)
    }
    const paperIdMatch = /^\/manage-api\/admin\/papers\/([a-z0-9_-]{3,64})$/.exec(pathname)
    if (paperIdMatch && method === 'PUT') {
      const id = paperIdMatch[1]
      let body
      try {
        body = await readJsonBody(req)
      } catch (err) {
        return sendJson(req, res, err.status || 400, { error: err.message })
      }
      const r = papersStore.upsertPaper(body, { expectedId: id })
      if (!r.ok) return sendJson(req, res, 400, { error: r.errors.join('；'), errors: r.errors })
      audit.append({ action: 'papers.update', summary: `更新真题卷「${r.paper.title}」(${r.paper.id})` })
      return sendJson(req, res, 200, { ok: true, paper: r.paper, revision: r.revision })
    }
    if (paperIdMatch && method === 'DELETE') {
      const id = paperIdMatch[1]
      const r = papersStore.deletePaper(id)
      if (!r.ok) return sendJson(req, res, 404, { error: '试卷不存在' })
      audit.append({ action: 'papers.delete', summary: `删除真题卷 ${id}` })
      return sendJson(req, res, 200, { ok: true, revision: r.revision })
    }

    return sendJson(req, res, 404, { error: '接口不存在' })
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://localhost')
      const pathname = safeDecode(url.pathname)
      if (pathname === null) return sendText(res, 400, 'Bad Request')

      if (pathname.startsWith('/manage-api/')) {
        return await handleApi(req, res, pathname, url)
      }
      if (pathname.startsWith('/audio/')) {
        return serveAudio(req, res, pathname)
      }
      if (pathname === '/admin' || pathname.startsWith('/admin/')) {
        return serveAdmin(req, res, pathname)
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return sendText(res, 405, 'Method Not Allowed')
      }
      return serveApp(req, res, pathname)
    } catch (err) {
      console.error('[error]', err)
      if (!res.headersSent) sendJson(req, res, err.status || 500, { error: err.message || '服务器内部错误' })
      else res.end()
    }
  })

  server.on('clientError', (err, socket) => {
    if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\n\r\n')
  })

  return {
    server,
    pipeline,
    audioJobs,
    auth,
    getState: () => state,
    dataFile: DATA_FILE,
    distDir: DIST_DIR,
    distAdminDir: DIST_ADMIN_DIR,
  }
}

// 直接运行脚本时启动监听，并注册优雅退出（SIGTERM / SIGINT）
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const PORT = Number(process.env.PORT || 8787)
  const HOST = process.env.HOST || '0.0.0.0'
  const app = createAppServer()

  let pipelineTimer = null
  app.server.listen(PORT, HOST, () => {
    const shownHost = HOST === '0.0.0.0' || HOST === '::' ? '127.0.0.1' : HOST
    const base = `http://${shownHost}:${PORT}`
    console.log('')
    console.log('🦁 小步成长乐园 · 数据后台服务已启动')
    console.log(`   管理后台：${base}/admin/`)
    console.log(`   学生端　：${base}/`)
    console.log(`   数据文件：${app.dataFile}（revision ${app.getState().revision}）`)
    console.log(
      `   管理密码：${app.auth.isDefaultPassword ? 'admin123（本地默认，生产环境请设置环境变量 XIAOBU_ADMIN_PASSWORD）' : '已通过 XIAOBU_ADMIN_PASSWORD 自定义'}`,
    )
    if (!existsSync(path.join(app.distDir, 'index.html'))) console.log('   提示：学生端 frontend/dist/ 尚未构建，请先执行 npm run build')
    if (!existsSync(path.join(app.distAdminDir, 'index.html'))) console.log('   提示：管理后台 frontend/admin-dist/ 尚未构建，请先执行 npm run build:admin')
    console.log('')

    const safeEnsure = (opts = { respectSchedule: true }) => {
      app.pipeline
        .ensureDailyDrafts(new Date(), opts)
        .then((r) => {
          if (r && (r.created > 0 || r.published > 0)) {
            const failNote = r.failedValidation?.length ? `，${r.failedValidation.length} 个校验未过留待人工复核` : ''
            console.log(`   [pipeline] 自动任务完成：新生成 ${r.created || 0} 个，已自动发布 ${r.published || 0} 个${failNote}`)
          }
        })
        .catch((err) => console.error('[pipeline] 自动生成/发布失败：', err.message))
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
    app.server.close(() => {
      process.exit(0)
    })
    setTimeout(() => process.exit(1), 5000).unref?.()
  }
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'))
  process.on('SIGINT', () => gracefulShutdown('SIGINT'))
}
