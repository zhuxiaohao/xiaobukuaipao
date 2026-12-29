// =========================================================================
// 内容流水线（每日一练 / 每周专题）公开与管理路由
// =========================================================================
import { TERM_LABELS } from '../lib/term-format.mjs'
import { readJsonBody, sendCachedJson, sendJson } from '../lib/http.mjs'
import { localDateStr } from '../../../shared/date-rng.mjs'

export function createPipelineRoutes({ pipeline, getTerms, termOrder, audit }) {
  async function handlePublic(req, res, pathname, url) {
    if (req.method !== 'GET' || pathname !== '/manage-api/packs') return false
    const termId = url.searchParams.get('termId') || ''
    if (termId && !getTerms()[termId]) { await sendJson(req, res, 404, { error: '学段不存在' }); return true }
    const date = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('date') || '') ? url.searchParams.get('date') : localDateStr()
    const info = pipeline.getManifestInfo()
    await sendCachedJson(req, res, {
      etag: `packs-r${info?.revision ?? 0}-${info?.hash || ''}-${termId || 'all'}-${date}`,
      getPayload: () => pipeline.getPublished({ termId, date }),
      cacheControl: 'no-cache',
    })
    return true
  }

  async function handleAdmin(req, res, pathname) {
    const method = req.method || 'GET'
    if (pathname === '/manage-api/admin/pipeline' && method === 'GET') {
      const terms = getTerms()
      await sendJson(req, res, 200, {
        ...pipeline.getAdminState(),
        terms: termOrder().map((id) => ({ id, label: terms[id]?.label || TERM_LABELS[id] || id })),
      })
      return true
    }
    if (pathname === '/manage-api/admin/pipeline/run' && method === 'POST') {
      let body = {}
      try {
        const hasBody = Number(req.headers['content-length'] || 0) > 0 || Boolean(req.headers['transfer-encoding'])
        if (hasBody) body = await readJsonBody(req)
      } catch (err) {
        await sendJson(req, res, err.status || 400, { error: err.message })
        return true
      }
      const date = /^\d{4}-\d{2}-\d{2}$/.test(body?.date || '') ? body.date : undefined
      const force = !!body?.force
      const autoPublish = typeof body?.autoPublish === 'boolean' ? body.autoPublish : undefined
      const result = await pipeline.run({ date, force, autoPublish })
      if (!result.busy) {
        const pubText = result.published ? `，自动发布 ${result.published} 个` : ''
        audit.append({ action: 'pipeline-run', summary: `生成内容包 ${result.created} 个${pubText}（${result.lastRun?.date || ''}${force ? '，强制刷新' : ''}）` })
      }
      await sendJson(req, res, 200, { ok: true, ...result, state: pipeline.getAdminState() })
      return true
    }
    if (pathname === '/manage-api/admin/pipeline/approve-all' && method === 'POST') {
      const result = pipeline.approveAll()
      const msg = result.published > 0
        ? `已批量发布 ${result.published} 个内容包${result.skipped.length ? `（${result.skipped.length} 个未通过校验保留草稿）` : ''}`
        : result.skipped.length
          ? `没有可发布的草稿（${result.skipped.length} 个未通过质量校验）`
          : '当前没有待审核草稿'
      await sendJson(req, res, 200, { ok: true, ...result, message: msg, state: pipeline.getAdminState() })
      return true
    }
    if (pathname === '/manage-api/admin/pipeline/settings' && method === 'POST') {
      let body = {}
      try { body = await readJsonBody(req) } catch (err) { await sendJson(req, res, err.status || 400, { error: err.message }); return true }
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
        await sendJson(req, res, 200, { ok: true, settings, state: pipeline.getAdminState() })
        return true
      } catch (err) {
        await sendJson(req, res, err.status || 422, { error: err.message })
        return true
      }
    }
    const pipelinePackMatch = /^\/manage-api\/admin\/pipeline\/packs\/([a-zA-Z0-9_-]+)\/(approve|reject)$/.exec(pathname)
    if (pipelinePackMatch && method === 'POST') {
      const [, packId, action] = pipelinePackMatch
      const pack = action === 'approve' ? pipeline.approve(packId) : pipeline.reject(packId)
      if (!pack) { await sendJson(req, res, 404, { error: '内容包不存在' }); return true }
      await sendJson(req, res, 200, {
        ok: true,
        pack,
        message: action === 'approve' ? '已通过并发布，学生端将自动同步更新' : '已驳回该内容包',
        state: pipeline.getAdminState(),
      })
      return true
    }
    return false
  }

  return { handlePublic, handleAdmin }
}
