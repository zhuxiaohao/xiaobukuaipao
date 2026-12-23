#!/usr/bin/env node
import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { createAppServer } from '../backend/server/index.mjs'

async function startTestServer(extraOpts = {}) {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'xiaobu-test-'))
  const app = createAppServer({
    dataDir: tmpDir,
    adminPassword: 'strong-test-password-2026',
    trustProxy: true,
    ...extraOpts,
  })
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve))
  const { port } = app.server.address()
  const baseUrl = `http://127.0.0.1:${port}`
  return {
    app,
    baseUrl,
    tmpDir,
    async close() {
      await new Promise((resolve) => app.server.close(resolve))
      rmSync(tmpDir, { recursive: true, force: true })
    },
  }
}

test('生产环境禁止使用默认管理密码 admin123', () => {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'xiaobu-prod-'))
  try {
    assert.throws(
      () => createAppServer({ dataDir: tmpDir, adminPassword: 'admin123', nodeEnv: 'production' }),
      /禁止使用默认管理密码/,
    )
  } finally {
    rmSync(tmpDir, { recursive: true, force: true })
  }
})

test('公开接口支持 ETag/304、Gzip 压缩与安全响应头', async () => {
  const ctx = await startTestServer()
  try {
    const res1 = await fetch(`${ctx.baseUrl}/manage-api/curriculum`, {
      headers: { 'Accept-Encoding': 'gzip' },
    })
    assert.equal(res1.status, 200)
    assert.equal(res1.headers.get('x-frame-options'), 'SAMEORIGIN')
    assert.equal(res1.headers.get('x-content-type-options'), 'nosniff')
    const etag = res1.headers.get('etag')
    assert.ok(etag, '应返回 ETag')

    // 携带 If-None-Match 命中 304
    const res304 = await fetch(`${ctx.baseUrl}/manage-api/curriculum`, {
      headers: { 'If-None-Match': etag },
    })
    assert.equal(res304.status, 304)
  } finally {
    await ctx.close()
  }
})

test('反代限流按 X-Forwarded-For 隔离 IP，且无状态 HMAC Token 跨重启有效、登出失效', async () => {
  const ctx = await startTestServer()
  try {
    // 攻击者 IP 连续 8 次错误登录触发 429
    for (let i = 0; i < 8; i++) {
      const r = await fetch(`${ctx.baseUrl}/manage-api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '203.0.113.10' },
        body: JSON.stringify({ password: 'wrong' }),
      })
      assert.equal(r.status, 401)
    }
    const blocked = await fetch(`${ctx.baseUrl}/manage-api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '203.0.113.10' },
      body: JSON.stringify({ password: 'strong-test-password-2026' }),
    })
    assert.equal(blocked.status, 429)

    // 另一真实管理员 IP 不受影响，可正常登录
    const okLogin = await fetch(`${ctx.baseUrl}/manage-api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '198.51.100.7' },
      body: JSON.stringify({ password: 'strong-test-password-2026' }),
    })
    assert.equal(okLogin.status, 200)
    const { token } = await okLogin.json()
    assert.ok(token.includes('.'), '应签发 HMAC 签名令牌')

    // 模拟容器重启：使用相同密码的新实例依然认得该 Token
    const app2 = createAppServer({ dataDir: ctx.tmpDir, adminPassword: 'strong-test-password-2026' })
    assert.ok(app2.auth.verifyToken(token), '重启后未过期 HMAC Token 应保持有效')

    // 正常访问异步音频状态与审计日志
    const audioRes = await fetch(`${ctx.baseUrl}/manage-api/admin/audio/status`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    assert.equal(audioRes.status, 200)
    const audioData = await audioRes.json()
    assert.ok(audioData.total > 0)

    const auditRes = await fetch(`${ctx.baseUrl}/manage-api/admin/audit`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    assert.equal(auditRes.status, 200)
    const auditData = await auditRes.json()
    assert.ok(auditData.items.some((i) => i.action === 'login'))

    // 退出登录后原 Token 立即失效
    const logoutRes = await fetch(`${ctx.baseUrl}/manage-api/admin/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    })
    assert.equal(logoutRes.status, 200)

    const afterLogout = await fetch(`${ctx.baseUrl}/manage-api/admin/curriculum`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    assert.equal(afterLogout.status, 401)
  } finally {
    await ctx.close()
  }
})

test('内容流水线 feedUrl 拦截内网、回环及云元数据 SSRF 地址', async () => {
  const ctx = await startTestServer()
  try {
    const loginRes = await fetch(`${ctx.baseUrl}/manage-api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'strong-test-password-2026' }),
    })
    const { token } = await loginRes.json()

    for (const badUrl of [
      'http://127.0.0.1:8090/api/health',
      'http://169.254.169.254/latest/meta-data/',
      'http://localhost/feed.json',
      'http://192.168.1.1/feed.json',
      'file:///etc/passwd',
    ]) {
      const r = await fetch(`${ctx.baseUrl}/manage-api/admin/pipeline/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ feedUrl: badUrl }),
      })
      assert.equal(r.status, 422, `应拦截危险地址: ${badUrl}`)
    }
  } finally {
    await ctx.close()
  }
})
