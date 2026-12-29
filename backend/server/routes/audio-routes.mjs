// =========================================================================
// 音频中心状态查询与生成任务管理路由
// =========================================================================
import { readJsonBody, sendJson } from '../lib/http.mjs'

export function createAudioRoutes({ audioJobs }) {
  async function handleAdmin(req, res, pathname) {
    const method = req.method || 'GET'
    if (pathname === '/manage-api/admin/audio/status' && method === 'GET') {
      await sendJson(req, res, 200, await audioJobs.buildStatus())
      return true
    }
    if (pathname === '/manage-api/admin/audio/generate' && method === 'POST') {
      let body = {}
      const hasBody = Number(req.headers['content-length'] || 0) > 0 || Boolean(req.headers['transfer-encoding'])
      if (hasBody) {
        try { body = (await readJsonBody(req)) || {} } catch (err) { await sendJson(req, res, err.status || 400, { error: err.message }); return true }
      }
      const kinds = Array.isArray(body?.kinds) ? body.kinds : null
      const resJob = audioJobs.startJob({ force: !!body?.force, kinds })
      if (resJob.conflict) {
        await sendJson(req, res, 409, { error: '已有音频生成任务正在进行中，请稍候', job: resJob.job })
        return true
      }
      await sendJson(req, res, 200, { ok: true, job: resJob.job })
      return true
    }
    if (pathname === '/manage-api/admin/audio/job' && method === 'GET') {
      await sendJson(req, res, 200, { job: audioJobs.jobDetail() })
      return true
    }
    if (pathname === '/manage-api/admin/audio/cancel' && method === 'POST') {
      const resCancel = audioJobs.cancelJob()
      if (!resCancel.ok) {
        await sendJson(req, res, 409, { error: resCancel.error, job: resCancel.job })
        return true
      }
      await sendJson(req, res, 200, { ok: true, job: resCancel.job })
      return true
    }
    return false
  }

  return { handleAdmin }
}
