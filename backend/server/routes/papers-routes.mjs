// =========================================================================
// 固定真题试卷库公开与管理路由
// =========================================================================
import { readJsonBody, sendJson } from '../lib/http.mjs'

export function createPapersRoutes({ papersStore, audit }) {
  async function handlePublic(req, res, pathname, url) {
    if (req.method !== 'GET' || pathname !== '/manage-api/papers') return false
    const subject = url.searchParams.get('subject') || ''
    const termId = url.searchParams.get('termId') || ''
    const sinceRaw = url.searchParams.get('sinceRevision')
    const sinceRevision = sinceRaw !== null && sinceRaw !== '' && /^\d+$/.test(sinceRaw) ? Number(sinceRaw) : null
    const data = papersStore.getPublicPapers({ subject, termId, sinceRevision })
    const sinceTag = sinceRevision === null ? 'full' : `s${sinceRevision}`
    sendJson(req, res, 200, data, { etag: `pap-r${data.revision}-${subject || 'all'}-${termId || 'all'}-${sinceTag}`, cacheControl: 'no-cache' })
    return true
  }

  async function handleAdmin(req, res, pathname, url) {
    const method = req.method || 'GET'
    if (pathname === '/manage-api/admin/papers' && method === 'GET') {
      const subject = url.searchParams.get('subject') || ''
      const termId = url.searchParams.get('termId') || ''
      const status = url.searchParams.get('status') || ''
      return sendJson(req, res, 200, papersStore.listAdminPapers({ subject, termId, status })), true
    }
    if (pathname === '/manage-api/admin/papers' && method === 'POST') {
      let body
      try { body = await readJsonBody(req) } catch (err) { return sendJson(req, res, err.status || 400, { error: err.message }), true }
      const r = papersStore.upsertPaper(body)
      if (!r.ok) return sendJson(req, res, 400, { error: r.errors.join('；'), errors: r.errors }), true
      audit.append({ action: r.created ? 'papers.create' : 'papers.update', summary: `${r.created ? '新建' : '更新'}真题卷「${r.paper.title}」(${r.paper.id})` })
      return sendJson(req, res, r.created ? 201 : 200, { ok: true, paper: r.paper, revision: r.revision }), true
    }
    if (pathname === '/manage-api/admin/papers/import' && method === 'POST') {
      let body
      try { body = await readJsonBody(req) } catch (err) { return sendJson(req, res, err.status || 400, { error: err.message }), true }
      const items = Array.isArray(body) ? body : Array.isArray(body?.papers) ? body.papers : null
      if (!items) return sendJson(req, res, 400, { error: '请求体需为数组或包含 papers 数组' }), true
      const mode = body?.mode === 'skip' ? 'skip' : 'merge'
      const dryRun = Boolean(body?.dryRun)
      const r = papersStore.batchImportPapers(items, { mode, dryRun })
      if (!dryRun && (r.summary.inserted > 0 || r.summary.updated > 0)) {
        audit.append({ action: 'papers.import', summary: `批量导入真题卷：新增 ${r.summary.inserted}，更新 ${r.summary.updated}，跳过 ${r.summary.skipped}，失败 ${r.summary.invalid}` })
      }
      return sendJson(req, res, 200, r), true
    }
    const paperIdMatch = /^\/manage-api\/admin\/papers\/([a-z0-9_-]{3,64})$/.exec(pathname)
    if (paperIdMatch && method === 'PUT') {
      const id = paperIdMatch[1]
      let body
      try { body = await readJsonBody(req) } catch (err) { return sendJson(req, res, err.status || 400, { error: err.message }), true }
      const r = papersStore.upsertPaper(body, { expectedId: id })
      if (!r.ok) return sendJson(req, res, 400, { error: r.errors.join('；'), errors: r.errors }), true
      audit.append({ action: 'papers.update', summary: `更新真题卷「${r.paper.title}」(${r.paper.id})` })
      return sendJson(req, res, 200, { ok: true, paper: r.paper, revision: r.revision }), true
    }
    if (paperIdMatch && method === 'DELETE') {
      const id = paperIdMatch[1]
      const r = papersStore.deletePaper(id)
      if (!r.ok) return sendJson(req, res, 404, { error: '试卷不存在' }), true
      audit.append({ action: 'papers.delete', summary: `删除真题卷 ${id}` })
      return sendJson(req, res, 200, { ok: true, revision: r.revision }), true
    }
    return false
  }

  return { handlePublic, handleAdmin }
}
