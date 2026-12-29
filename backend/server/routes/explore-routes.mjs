// =========================================================================
// 探索馆内容管理与公开查询路由
// =========================================================================
import { getSeasonalSpotlight } from '../lib/seasonal-explore.mjs'
import { readJsonBody, sendCachedJson, sendJson } from '../lib/http.mjs'
import { localDateStr } from '../../../shared/date-rng.mjs'

export function createExploreRoutes({ exploreStore, audit }) {
  async function handlePublic(req, res, pathname, url) {
    if (req.method !== 'GET') return false
    if (pathname === '/manage-api/explore') {
      const category = url.searchParams.get('category') || ''
      const sinceRaw = url.searchParams.get('sinceRevision')
      const sinceRevision = sinceRaw !== null && sinceRaw !== '' && /^\d+$/.test(sinceRaw) ? Number(sinceRaw) : null
      const rev = exploreStore.readExploreStore().revision
      const sinceTag = sinceRevision === null ? 'full' : `s${sinceRevision}`
      const etag = `exp-r${rev}-${category || 'all'}-${sinceTag}`
      await sendCachedJson(req, res, {
        etag,
        getPayload: () => exploreStore.getPublicExplore({ category, sinceRevision }),
        cacheControl: 'no-cache',
      })
      return true
    }
    if (pathname === '/manage-api/explore/seasonal') {
      const dateParam = url.searchParams.get('date') || ''
      const date = /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : localDateStr()
      const rev = exploreStore.readExploreStore().revision
      await sendCachedJson(req, res, {
        etag: `exp-seasonal-r${rev}-${date}`,
        getPayload: () => getSeasonalSpotlight(date, { customItems: exploreStore.getPublicExplore().items }),
        cacheControl: 'no-cache',
      })
      return true
    }
    return false
  }

  async function handleAdmin(req, res, pathname, url) {
    const method = req.method || 'GET'
    if (pathname === '/manage-api/admin/explore' && method === 'GET') {
      const category = url.searchParams.get('category') || ''
      const status = url.searchParams.get('status') || ''
      const q = url.searchParams.get('q') || ''
      await sendJson(req, res, 200, exploreStore.getAdminExplore({ category, status, q }))
      return true
    }
    if (pathname === '/manage-api/admin/explore' && method === 'POST') {
      let body
      try { body = await readJsonBody(req) } catch (err) { await sendJson(req, res, err.status || 400, { error: err.message }); return true }
      const r = exploreStore.upsertExploreItem(body)
      if (!r.ok) { await sendJson(req, res, 400, { error: r.errors.join('；'), errors: r.errors }); return true }
      audit.append({ action: r.created ? 'explore.create' : 'explore.update', summary: `${r.created ? '新建' : '更新'}探索科普「${r.item.title}」(${r.item.id})` })
      await sendJson(req, res, r.created ? 201 : 200, { ok: true, item: r.item, revision: r.revision })
      return true
    }
    if (pathname === '/manage-api/admin/explore/import' && method === 'POST') {
      let body
      try { body = await readJsonBody(req) } catch (err) { await sendJson(req, res, err.status || 400, { error: err.message }); return true }
      const items = Array.isArray(body) ? body : Array.isArray(body?.items) ? body.items : null
      if (!items) { await sendJson(req, res, 400, { error: '请求体需为数组或包含 items 数组' }); return true }
      const mode = body?.mode === 'skip' ? 'skip' : 'merge'
      const dryRun = Boolean(body?.dryRun)
      const r = exploreStore.batchImportExploreItems(items, { mode, dryRun })
      if (!dryRun && (r.summary.inserted > 0 || r.summary.updated > 0)) {
        audit.append({ action: 'explore.import', summary: `批量导入探索科普：新增 ${r.summary.inserted}，更新 ${r.summary.updated}，跳过 ${r.summary.skipped}，失败 ${r.summary.invalid}` })
      }
      await sendJson(req, res, 200, r)
      return true
    }
    const exploreIdMatch = /^\/manage-api\/admin\/explore\/([a-z0-9_-]{3,64})$/.exec(pathname)
    if (exploreIdMatch && method === 'PUT') {
      const id = exploreIdMatch[1]
      let body
      try { body = await readJsonBody(req) } catch (err) { await sendJson(req, res, err.status || 400, { error: err.message }); return true }
      const r = exploreStore.upsertExploreItem(body, { expectedId: id })
      if (!r.ok) { await sendJson(req, res, 400, { error: r.errors.join('；'), errors: r.errors }); return true }
      audit.append({ action: 'explore.update', summary: `更新探索科普「${r.item.title}」(${r.item.id})` })
      await sendJson(req, res, 200, { ok: true, item: r.item, revision: r.revision })
      return true
    }
    if (exploreIdMatch && method === 'DELETE') {
      const id = exploreIdMatch[1]
      const r = exploreStore.deleteExploreItem(id)
      if (!r.ok) { await sendJson(req, res, 404, { error: '条目不存在' }); return true }
      audit.append({ action: 'explore.delete', summary: `删除探索科普 ${id}` })
      await sendJson(req, res, 200, { ok: true, revision: r.revision })
      return true
    }
    return false
  }

  return { handlePublic, handleAdmin }
}
