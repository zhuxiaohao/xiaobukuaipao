// =========================================================================
// 题库 / 同步 / 快照 / 审计领域路由与状态管理
// =========================================================================
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { TERM_LABELS, clone, flattenTerm, sortTermIds, termMeta, termStats } from '../lib/term-format.mjs'
import { validateTerm } from '../lib/validate.mjs'
import { migrateCurriculumFile } from '../migrate-terms.mjs'
import { invalidateJsonCache, isInside, readJsonBody, sendCachedJson, sendJson } from '../lib/http.mjs'
import { localDateStr } from '../../../shared/date-rng.mjs'

const SEED_SCRIPT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'seed.mjs')
function runSeedSync({ reset = false } = {}) {
  execFileSync(process.execPath, reset ? [SEED_SCRIPT, '--reset'] : [SEED_SCRIPT], { stdio: 'ignore' })
}

const STANDARD_12_TERMS = ['g1_s1', 'g1_s2', 'g2_s1', 'g2_s2', 'g3_s1', 'g3_s2', 'g4_s1', 'g4_s2', 'g5_s1', 'g5_s2', 'g6_s1', 'g6_s2']
const MAX_SNAPSHOTS = 10
const SNAPSHOT_NAME_RE = /^rev_\d+_\d+\.json$/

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

export function createCurriculumRoutes({ dataDir, seedFile, audit, auth, getPipeline, papersStore, exploreStore }) {
  const dataFile = path.join(dataDir, 'curriculum.json')
  const snapshotsDir = path.join(dataDir, 'snapshots')

  function loadCurriculum() {
    if (!existsSync(dataFile)) {
      if (existsSync(seedFile)) {
        mkdirSync(dataDir, { recursive: true })
        writeFileSync(dataFile, readFileSync(seedFile, 'utf8'), 'utf8')
      } else {
        runSeedSync({ reset: false })
      }
    }
    let raw
    try {
      raw = JSON.parse(readFileSync(dataFile, 'utf8'))
    } catch (err) {
      const corruptBackup = `${dataFile}.corrupt.${Date.now()}`
      try {
        if (existsSync(dataFile)) {
          copyFileSync(dataFile, corruptBackup)
          console.error(`[warn] 已备份损坏的题库文件至 ${corruptBackup}`)
        }
      } catch (bakErr) {
        console.error(`[warn] 备份损坏的题库文件失败（${bakErr.message}）`)
      }
      console.error(`[warn] 读取 ${dataFile} 失败（${err.message}），回退到初始数据`)
      if (existsSync(seedFile)) {
        writeFileSync(dataFile, readFileSync(seedFile, 'utf8'), 'utf8')
      } else {
        runSeedSync({ reset: true })
      }
      raw = JSON.parse(readFileSync(dataFile, 'utf8'))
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
  const missingTerms = STANDARD_12_TERMS.filter((id) => !state.terms[id])
  if (missingTerms.length) {
    console.warn(`[warn] 检测到缺失 ${missingTerms.length} 个内置学段（${missingTerms.join(', ')}），可执行 node backend/server/migrate-terms.mjs 或在后台总览页点击一键补全`)
  }

  const termOrder = () => sortTermIds(state.terms)
  let publicCache = { rev: -1, order: null, flatTerms: new Map(), hashes: new Map(), curriculum: null, manifestKey: '', manifest: null }

  function resetPublicCache() {
    publicCache = { rev: state.revision, order: null, flatTerms: new Map(), hashes: new Map(), curriculum: null, manifestKey: '', manifest: null }
    invalidateJsonCache('cur-')
    invalidateJsonCache('man-')
    invalidateJsonCache('term-')
  }

  function ensurePublicOrder() {
    if (publicCache.rev !== state.revision) resetPublicCache()
    if (!publicCache.order) publicCache.order = termOrder()
    return publicCache.order
  }

  function getCachedFlatTerm(id) {
    if (publicCache.rev !== state.revision) resetPublicCache()
    if (!publicCache.flatTerms.has(id)) {
      publicCache.flatTerms.set(id, flattenTerm(state.terms[id], id))
    }
    return publicCache.flatTerms.get(id)
  }

  const termHash = (term, id = '') => {
    if (id) {
      if (publicCache.rev !== state.revision) resetPublicCache()
      if (!publicCache.hashes.has(id)) {
        publicCache.hashes.set(id, crypto.createHash('sha256').update(JSON.stringify(getCachedFlatTerm(id)), 'utf8').digest('hex').slice(0, 16))
      }
      return publicCache.hashes.get(id)
    }
    return crypto.createHash('sha256').update(JSON.stringify(flattenTerm(term)), 'utf8').digest('hex').slice(0, 16)
  }

  function listSnapshots() {
    if (!existsSync(snapshotsDir)) return []
    return readdirSync(snapshotsDir)
      .filter((f) => SNAPSHOT_NAME_RE.test(f))
      .map((filename) => {
        const full = path.join(snapshotsDir, filename)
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
  }

  function snapshotBeforeWrite() {
    if (!existsSync(dataFile)) return
    try {
      mkdirSync(snapshotsDir, { recursive: true })
      const raw = readFileSync(dataFile, 'utf8')
      let rev = state.revision
      try {
        const parsed = JSON.parse(raw)
        if (Number(parsed?.revision) > 0) rev = Number(parsed.revision)
      } catch {}
      writeFileSync(path.join(snapshotsDir, `rev_${rev}_${Date.now()}.json`), raw, 'utf8')
      for (const old of listSnapshots().slice(MAX_SNAPSHOTS)) {
        try { unlinkSync(path.join(snapshotsDir, old.filename)) } catch {}
      }
    } catch (err) {
      console.error('[warn] 创建题库快照失败：', err.message)
    }
  }

  function persistState({ skipSnapshot = false } = {}) {
    mkdirSync(dataDir, { recursive: true })
    if (!skipSnapshot) snapshotBeforeWrite()
    const tmp = `${dataFile}.${process.pid}.${Date.now()}.tmp`
    writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8')
    renameSync(tmp, dataFile)
    resetPublicCache()
  }

  function buildPublicCurriculum() {
    const order = ensurePublicOrder()
    if (publicCache.curriculum) return publicCache.curriculum
    const terms = {}
    for (const id of order) terms[id] = getCachedFlatTerm(id)
    publicCache.curriculum = { revision: state.revision, updatedAt: state.updatedAt, order, terms }
    return publicCache.curriculum
  }

  function buildSyncManifest(packsInfo = null) {
    const order = ensurePublicOrder()
    const info = packsInfo || getPipeline().getManifestInfo()
    const key = `${state.revision}:${info?.revision ?? 0}:${info?.hash || ''}:${info?.rolloutPercent ?? 100}`
    if (publicCache.manifestKey === key && publicCache.manifest) return publicCache.manifest
    const terms = {}
    for (const id of order) terms[id] = { hash: termHash(state.terms[id], id) }
    publicCache.manifestKey = key
    publicCache.manifest = {
      revision: state.revision,
      updatedAt: state.updatedAt,
      rolloutPercent: info.rolloutPercent,
      terms,
      packs: info,
    }
    return publicCache.manifest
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
    const totals = { chars: 0, recognizeChars: 0, garden: 0, poems: 0, words: 0, keySentences: 0, phonics: 0, pinyin: 0 }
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
    return {
      revision: state.revision,
      updatedAt: state.updatedAt,
      order,
      terms,
      totals,
      papersCount: papersStore.listAdminPapers({}).papers.length,
      exploreCount: exploreStore.getAdminExplore({}).items.length,
      passwordIsDefault: auth.isDefaultPassword,
    }
  }

  function resetFromSeed(termId) {
    if (!existsSync(seedFile)) runSeedSync({ reset: false })
    const seed = JSON.parse(readFileSync(seedFile, 'utf8'))
    const ids = termId ? [termId] : Object.keys(seed.terms || {})
    for (const id of ids) {
      const source = seed.terms?.[id]
      if (!source) throw Object.assign(new Error(`初始快照缺少学段 ${id}`), { status: 400 })
      const copy = clone(source)
      const meta = termMeta(id, copy)
      delete copy.id
      delete copy.label
      state.terms[id] = { id, grade: meta.grade, semester: meta.semester, label: meta.label, shortLabel: meta.shortLabel, capabilities: meta.capabilities, ...copy }
    }
    state.revision++
    state.updatedAt = new Date().toISOString()
    persistState()
    return ids
  }

  async function handlePublic(req, res, pathname) {
    if (req.method !== 'GET') return false
    if (pathname === '/manage-api/curriculum') {
      await sendCachedJson(req, res, {
        etag: `cur-r${state.revision}`,
        getPayload: buildPublicCurriculum,
        cacheControl: 'no-cache',
      })
      return true
    }
    if (pathname === '/manage-api/sync/manifest') {
      const packsInfo = getPipeline().getManifestInfo()
      const rolloutPercent = packsInfo?.rolloutPercent ?? 100
      await sendCachedJson(req, res, {
        etag: `man-r${state.revision}-p${packsInfo?.revision ?? 0}-${packsInfo?.hash || ''}-g${rolloutPercent}`,
        getPayload: () => buildSyncManifest(packsInfo),
        cacheControl: 'no-cache',
      })
      return true
    }
    const syncTermMatch = /^\/manage-api\/sync\/terms\/([a-zA-Z0-9_]+)$/.exec(pathname)
    if (syncTermMatch) {
      const id = syncTermMatch[1]
      if (!state.terms[id]) { await sendJson(req, res, 404, { error: '学段不存在' }); return true }
      const hash = termHash(state.terms[id], id)
      await sendCachedJson(req, res, {
        etag: `term-${id}-${hash}`,
        getPayload: () => ({ id, hash, term: getCachedFlatTerm(id) }),
        cacheControl: 'no-cache',
      })
      return true
    }
    return false
  }

  async function handleAdmin(req, res, pathname, url) {
    const method = req.method || 'GET'
    if (pathname === '/manage-api/admin/curriculum' && method === 'GET') {
      await sendJson(req, res, 200, buildAdminCurriculum())
      return true
    }
    if (pathname === '/manage-api/admin/terms/sync-builtin' && method === 'POST') {
      try {
        const resMig = migrateCurriculumFile({ dataDir, seedFile, dryRun: false, onAudit: (entry) => audit.append(entry) })
        if (resMig.mutated) state = loadCurriculum()
        await sendJson(req, res, 200, {
          ok: true,
          mutated: resMig.mutated,
          changes: resMig.changes,
          ...buildAdminCurriculum(),
          message: resMig.mutated ? `已无损补齐 ${resMig.changes.length} 个学段与增量教材字段` : '全部 12 学期教材与增量字段已齐全',
        })
        return true
      } catch (err) {
        await sendJson(req, res, 500, { error: err?.message || '同步内置教材失败' })
        return true
      }
    }
    if (pathname === '/manage-api/admin/terms' && method === 'POST') {
      let body
      try { body = await readJsonBody(req) } catch (err) { await sendJson(req, res, err.status || 400, { error: err.message }); return true }
      const id = String(body?.id || '').trim()
      if (!/^[a-zA-Z0-9_]{2,32}$/.test(id)) { await sendJson(req, res, 422, { error: '学段 ID 仅支持 2-32 位字母、数字或下划线（如 g2_s2）' }); return true }
      if (state.terms[id]) { await sendJson(req, res, 409, { error: `学段 ${id} 已存在` }); return true }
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
      await sendJson(req, res, 201, { ok: true, ...buildAdminCurriculum(), term: adminTerm(id), message: `已新增学段 ${state.terms[id].label}` })
      return true
    }
    const termMatch = /^\/manage-api\/admin\/terms\/([a-zA-Z0-9_]+)$/.exec(pathname)
    if (termMatch && method === 'PUT') {
      const id = termMatch[1]
      if (!state.terms[id]) { await sendJson(req, res, 404, { error: '学段不存在' }); return true }
      let body
      try { body = await readJsonBody(req) } catch (err) { await sendJson(req, res, err.status || 400, { error: err.message }); return true }
      const rawTerm = body?.term ?? body
      const result = validateTerm(rawTerm, { existing: state.terms[id] })
      if (!result.ok) { await sendJson(req, res, 422, { error: '校验未通过，请修正标出的问题后再保存', errors: result.errors }); return true }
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
      audit.append({ action: 'update', termId: id, summary: `保存 ${normalized.label}：${statsSummary(termStats(normalized))}` })
      await sendJson(req, res, 200, { ok: true, revision: state.revision, updatedAt: state.updatedAt, term: adminTerm(id), message: '已保存并发布，学生端刷新后生效' })
      return true
    }
    if (pathname === '/manage-api/admin/export' && method === 'GET') {
      const stamp = localDateStr().replace(/-/g, '')
      await sendJson(
        req,
        res,
        200,
        { format: 'xiaobu-curriculum', version: 1, revision: state.revision, exportedAt: new Date().toISOString(), terms: clone(state.terms) },
        { extraHeaders: { 'Content-Disposition': `attachment; filename="xiaobu-curriculum-${stamp}.json"` } },
      )
      return true
    }
    if (pathname === '/manage-api/admin/import' && method === 'POST') {
      let body
      try { body = await readJsonBody(req) } catch (err) { await sendJson(req, res, err.status || 400, { error: err.message }); return true }
      const payload = body?.data ?? body
      if (!payload || typeof payload !== 'object' || !payload.terms || typeof payload.terms !== 'object') {
        await sendJson(req, res, 422, { error: '导入失败：文件格式不正确', errors: ['需要包含 terms 字段的题库导出 JSON 文件'] })
        return true
      }
      const errors = []
      const nextTerms = {}
      const importIds = sortTermIds(payload.terms)
      if (!importIds.length) { await sendJson(req, res, 422, { error: '导入失败：terms 中没有任何学段', errors: ['导入文件 terms 对象为空'] }); return true }
      for (const id of importIds) {
        if (!/^[a-zA-Z0-9_]{2,32}$/.test(id)) { errors.push(`非法学段 ID：${id}`); continue }
        const rawTerm = payload.terms[id]
        if (!rawTerm || typeof rawTerm !== 'object') { errors.push(`学段格式错误：${id}`); continue }
        const meta = termMeta(id, rawTerm)
        const result = validateTerm(rawTerm, { existing: state.terms[id] || rawTerm })
        if (!result.ok) { result.errors.forEach((msg) => errors.push(`[${meta.label}] ${msg}`)); continue }
        nextTerms[id] = normalizeTermForStorage(id, result.term, { ...(state.terms[id] || {}), ...rawTerm })
      }
      if (errors.length) { await sendJson(req, res, 422, { error: '导入校验未通过，现有数据未改动', errors: [...new Set(errors)].slice(0, 40) }); return true }
      for (const id of importIds) state.terms[id] = nextTerms[id]
      state.revision++
      state.updatedAt = new Date().toISOString()
      persistState()
      audit.append({ action: 'import', summary: `导入题库 JSON（覆盖 ${importIds.length} 个学段）` })
      await sendJson(req, res, 200, { ok: true, ...buildAdminCurriculum(), message: `导入成功，已更新 ${importIds.length} 个学段` })
      return true
    }
    if (pathname === '/manage-api/admin/reset' && method === 'POST') {
      let body
      try { body = await readJsonBody(req) } catch (err) { await sendJson(req, res, err.status || 400, { error: err.message }); return true }
      const termId = body?.termId ? String(body.termId) : null
      if (termId && !state.terms[termId]) { await sendJson(req, res, 404, { error: '学段不存在' }); return true }
      let ids
      try { ids = resetFromSeed(termId) } catch (err) { await sendJson(req, res, err.status || 500, { error: err.message }); return true }
      const labels = ids.map((id) => state.terms[id]?.label || TERM_LABELS[id] || id).join('、')
      audit.append({ action: 'reset', termId: termId || 'all', summary: `恢复初始版本：${labels}` })
      await sendJson(req, res, 200, {
        ok: true,
        ...buildAdminCurriculum(),
        message: termId ? `${state.terms[termId]?.label || termId} 已恢复为内置初始版本` : '内置初始学段已恢复为初始版本',
      })
      return true
    }
    if (pathname === '/manage-api/admin/audit' && method === 'GET') {
      const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get('limit') || '50', 10) || 50))
      await sendJson(req, res, 200, { items: audit.read(limit) })
      return true
    }
    if (pathname === '/manage-api/admin/snapshots' && method === 'GET') {
      await sendJson(req, res, 200, { items: listSnapshots() })
      return true
    }
    if (pathname === '/manage-api/admin/snapshots/restore' && method === 'POST') {
      let body
      try { body = await readJsonBody(req) } catch (err) { await sendJson(req, res, err.status || 400, { error: err.message }); return true }
      const filename = String(body?.filename || '').trim()
      if (!SNAPSHOT_NAME_RE.test(filename)) { await sendJson(req, res, 400, { error: '非法的快照文件名' }); return true }
      const fullPath = path.resolve(snapshotsDir, filename)
      if (!isInside(snapshotsDir, fullPath) || !existsSync(fullPath)) { await sendJson(req, res, 404, { error: '快照文件不存在' }); return true }
      let snap
      try { snap = JSON.parse(readFileSync(fullPath, 'utf8')) } catch { await sendJson(req, res, 422, { error: '快照文件损坏，无法解析' }); return true }
      if (!snap || typeof snap !== 'object' || !snap.terms || typeof snap.terms !== 'object') { await sendJson(req, res, 422, { error: '快照格式不正确' }); return true }
      const ids = sortTermIds(snap.terms)
      if (!ids.length) { await sendJson(req, res, 422, { error: '快照中没有学段数据' }); return true }
      const errors = []
      const nextTerms = {}
      for (const id of ids) {
        const result = validateTerm(snap.terms[id], { existing: state.terms[id] || snap.terms[id] })
        if (!result.ok) { result.errors.forEach((msg) => errors.push(`[${id}] ${msg}`)); continue }
        nextTerms[id] = normalizeTermForStorage(id, result.term, { ...(state.terms[id] || {}), ...snap.terms[id] })
      }
      if (errors.length) { await sendJson(req, res, 422, { error: '快照校验未通过，现有数据未改动', errors: errors.slice(0, 40) }); return true }
      state.terms = nextTerms
      state.revision++
      state.updatedAt = new Date().toISOString()
      persistState()
      audit.append({ action: 'restore', summary: `回滚至快照 ${filename}（rev.${snap.revision ?? '?'} → rev.${state.revision}）` })
      await sendJson(req, res, 200, { ok: true, ...buildAdminCurriculum(), message: `已回滚至快照 ${filename}（当前 rev.${state.revision}）` })
      return true
    }
    return false
  }

  return {
    dataFile,
    getState: () => state,
    getTerms: () => state.terms,
    termOrder,
    handlePublic,
    handleAdmin,
  }
}
