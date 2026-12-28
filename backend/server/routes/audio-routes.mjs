// =========================================================================
// 音频中心状态查询与生成任务管理路由
// =========================================================================
import { readJsonBody, sendJson } from '../lib/http.mjs'

export function createAudioRoutes({ audioJobs }) {
  async function handleAdmin(req, res, pathname) {
    const method = req.method || 'GET'
    if (pathname === '/manage-api/admin/audio/status' && method === 'GET') {
      return sendJson(req, res, 200, await audioJobs.buildStatus()), true
    }
    if (pathname === '/manage-api/admin/audio/generate' && method === 'POST') {
      let body = {}
      const hasBody = Number(req.headers['content-length'] || 0) > 0 || Boolean(req.headers['transfer-encoding'])
      if (hasBody) {
        try { body = (await readJsonBody(req)) || {} } catch (err) { return sendJson(req, res, err.status || 400, { error: err.message }), true }
      }
      const kinds = Array.isArray(body?.kinds) ? body.kinds : null
      const resJob = audioJobs.startJob({ force: !!body?.force, kinds })
      if (resJob.conflict) {
        return sendJson(req, res, 409, { error: '已有音频生成任务正在进行中，请稍候', job: resJob.job }), true
      }
      return sendJson(req, res, 200, { ok: true, job: resJob.job }), true
    }
    if (pathname === '/manage-api/admin/audio/job' && method === 'GET') {
      return sendJson(req, res, 200, { job: audioJobs.jobDetail() }), true
    }
    if (pathname === '/manage-api/admin/audio/cancel' && method === 'POST') {
      const resCancel = audioJobs.cancelJob()
      if (!resCancel.ok) {
        return sendJson(req, res, 409, { error: resCancel.error, job: resCancel.job }), true
      }
      return sendJson(req, res, 200, { ok: true, job: resCancel.job }), true
    }
    return false
  }

  return { handleAdmin }
}
