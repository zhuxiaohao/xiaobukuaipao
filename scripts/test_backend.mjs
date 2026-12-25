#!/usr/bin/env node
import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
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

test('损坏的 curriculum.json 在回退初始数据前先留存 .corrupt.* 备份', () => {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'xiaobu-corrupt-'))
  try {
    const corruptRaw = '{ broken json !!!'
    writeFileSync(path.join(tmpDir, 'curriculum.json'), corruptRaw, 'utf8')
    const app = createAppServer({ dataDir: tmpDir, adminPassword: 'strong-test-password-2026' })
    assert.ok(app.getState().terms.g1_s1, '回退后应成功加载初始题库')
    const backups = readdirSync(tmpDir).filter((f) => f.startsWith('curriculum.json.corrupt.'))
    assert.equal(backups.length, 1, '应生成一份 curriculum.json.corrupt.* 备份')
    assert.equal(readFileSync(path.join(tmpDir, backups[0]), 'utf8'), corruptRaw, '备份内容应保留原损坏文件')
  } finally {
    rmSync(tmpDir, { recursive: true, force: true })
  }
})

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
    assert.equal(res1.headers.get('referrer-policy'), 'strict-origin-when-cross-origin')
    assert.equal(res1.headers.get('permissions-policy'), 'camera=(), geolocation=(), microphone=(self)')
    assert.equal(res1.headers.get('content-encoding'), 'gzip')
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

test('快照与回滚：修改题库自动生成快照，支持列表查询与一键回滚', async () => {
  const ctx = await startTestServer()
  try {
    const token = await login(ctx.baseUrl)
    const getRes = await fetch(`${ctx.baseUrl}/manage-api/admin/curriculum`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const original = await getRes.json()
    const origG1 = original.terms.g1_s1
    const origPoemCount = origG1.poems.length

    const modified = structuredClone(origG1)
    modified.poems.push({
      title: '快照测试诗',
      author: '测试作者',
      lines: ['测试第一句，', '测试第二句。'],
    })
    const putRes = await fetch(`${ctx.baseUrl}/manage-api/admin/terms/g1_s1`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(modified),
    })
    assert.equal(putRes.status, 200)

    const snapListRes = await fetch(`${ctx.baseUrl}/manage-api/admin/snapshots`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    assert.equal(snapListRes.status, 200)
    const { items } = await snapListRes.json()
    assert.ok(items.length >= 1, '保存后应自动生成至少一个快照')
    const target = items[0]

    // 路径穿越拦截
    const badRes = await fetch(`${ctx.baseUrl}/manage-api/admin/snapshots/restore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ filename: '../curriculum.json' }),
    })
    assert.equal(badRes.status, 400)

    // 正常回滚
    const restoreRes = await fetch(`${ctx.baseUrl}/manage-api/admin/snapshots/restore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ filename: target.filename }),
    })
    assert.equal(restoreRes.status, 200)
    const restored = await restoreRes.json()
    assert.equal(restored.terms.g1_s1.poems.length, origPoemCount, '回滚后古诗数量应恢复')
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

    // 无运行中音频任务时调用 cancel 返回 409
    const cancelRes = await fetch(`${ctx.baseUrl}/manage-api/admin/audio/cancel`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    })
    assert.equal(cancelRes.status, 409)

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

async function login(baseUrl) {
  const loginRes = await fetch(`${baseUrl}/manage-api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: 'strong-test-password-2026' }),
  })
  const { token } = await loginRes.json()
  return token
}

test('学段保存校验：g2_s1 完整数据返回 200，全空学段拦截 422', async () => {
  const ctx = await startTestServer()
  try {
    const token = await login(ctx.baseUrl)
    const getRes = await fetch(`${ctx.baseUrl}/manage-api/admin/curriculum`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    assert.equal(getRes.status, 200)
    const g2Body = await getRes.json()
    const g2Term = g2Body.terms?.g2_s1
    assert.ok(g2Term, '应存在 g2_s1 学段数据')

    const putOk = await fetch(`${ctx.baseUrl}/manage-api/admin/terms/g2_s1`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(g2Term),
    })
    assert.equal(putOk.status, 200, '修复后的 g2_s1 完整数据应能正常保存')

    const putEmpty = await fetch(`${ctx.baseUrl}/manage-api/admin/terms/g2_s1`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ chineseUnits: [], englishUnits: [], poems: [], phonics: [] }),
    })
    assert.equal(putEmpty.status, 422, '四项全空学段应返回 422 阻断')
  } finally {
    await ctx.close()
  }
})

test('流水线：新增 g2_s2 后周专题副标题含「二年级·下册」且无泄题/假选项', async () => {
  const ctx = await startTestServer()
  try {
    const token = await login(ctx.baseUrl)
    const createRes = await fetch(`${ctx.baseUrl}/manage-api/admin/terms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ id: 'g7_s1', label: '七年级·上册', grade: 7, semester: 1 }),
    })
    assert.equal(createRes.status, 201)

    const dupRes = await fetch(`${ctx.baseUrl}/manage-api/admin/terms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ id: 'g2_s2', label: '二年级·下册', grade: 2, semester: 2 }),
    })
    assert.equal(dupRes.status, 409)

    const putRes = await fetch(`${ctx.baseUrl}/manage-api/admin/terms/g2_s2`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        chineseUnits: [{ id: 'u1', title: '第一单元', lessons: [{ title: '春天', chars: ['春', '风', '花', '草'] }] }],
        englishUnits: [{ id: 'u1', title: 'Unit 1', words: [{ word: 'spring', cn: '春天', emoji: '🌸' }, { word: 'sunny', cn: '晴朗', emoji: '☀️' }] }],
        poems: [],
        phonics: [],
      }),
    })
    assert.equal(putRes.status, 200)

    const runRes = await fetch(`${ctx.baseUrl}/manage-api/admin/pipeline/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ termIds: ['g2_s2'], kinds: ['daily', 'weekly'] }),
    })
    assert.equal(runRes.status, 200)
    const runData = await runRes.json()
    const created = runData.packs || []
    const weekly = created.find((p) => p.kind === 'weekly' && p.termId === 'g2_s2')
    const daily = created.find((p) => p.kind === 'daily' && p.termId === 'g2_s2')
    if (weekly) {
      assert.ok(String(weekly.subtitle || '').includes('二年级·下册'), `周专题副标题应含二年级·下册，实际: ${weekly.subtitle}`)
    }
    if (daily) {
      for (const q of daily.items || daily.questions || []) {
        assert.ok(!String(q.prompt || '').includes('的正确写法是'), `每日一练不应泄题: ${q.prompt}`)
        for (const opt of q.options || []) {
          assert.ok(!String(opt).includes('·'), `每日一练不应有假选项: ${opt}`)
        }
      }
    }
  } finally {
    await ctx.close()
  }
})
