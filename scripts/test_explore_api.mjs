import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createAppServer } from '../backend/server/index.mjs'

async function startServer() {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'xiaobu-explore-api-'))
  const adminPassword = 'explore-test-pwd-2026'
  const app = createAppServer({ dataDir: tmpDir, adminPassword })
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve))
  const { port } = app.server.address()
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    adminPassword,
    async close() {
      await new Promise((resolve) => app.server.close(resolve))
      rmSync(tmpDir, { recursive: true, force: true })
    },
  }
}

async function login(srv) {
  const res = await fetch(`${srv.baseUrl}/manage-api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: srv.adminPassword }),
  })
  const data = await res.json()
  assert.equal(res.status, 200)
  return data.token
}

const sampleItem = (overrides = {}) => ({
  id: 'custom_science_aurora',
  category: 'science',
  title: '极光为什么像天上的彩带？',
  icon: '🌌',
  summary: '太阳风带来的带电粒子撞上地球高层大气，就会发出绚丽的光芒。',
  grades: '3-6 年级',
  durationMin: 4,
  difficulty: '进阶',
  rewardStars: 4,
  tags: ['极光', '地球磁场'],
  source: '测试数据',
  points: ['太阳风带着高速带电粒子吹向地球。', '地球磁场把它们引向南北两极。', '粒子撞击大气分子发出绿光或红光。'],
  offlineTask: '在地球仪上找一找北极圈和南极圈的位置。',
  challenge: {
    type: 'quiz',
    prompt: '在地球上哪片区域最容易看到极光？',
    options: ['南北两极附近', '赤道正中间', '海底深处', '沙漠正中'],
    answer: 0, // 兼容 0-based 整数索引
    explain: '地球磁场把太阳风粒子引向两极！',
  },
  status: 'published',
  pinned: true,
  seasonalTag: '',
  ...overrides,
})

test('探索馆后端接口：鉴权、CRUD、草稿/隐藏过滤、批量导入、XSS 拦截与冬至节气联动', async () => {
  const srv = await startServer()
  try {
    // 1. 未登录拦截 401
    const unauth = await fetch(`${srv.baseUrl}/manage-api/admin/explore`)
    assert.equal(unauth.status, 401)

    const token = await login(srv)
    const authHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }

    // 2. 新建已发布条目（quiz.answer 传索引 0 自动归一化为字符串）
    const createRes = await fetch(`${srv.baseUrl}/manage-api/admin/explore`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(sampleItem()),
    })
    assert.equal(createRes.status, 201)
    const created = await createRes.json()
    assert.equal(created.item.challenge.answer, '南北两极附近')

    // 3. 新建草稿 + 屏蔽条目
    const draftRes = await fetch(`${srv.baseUrl}/manage-api/admin/explore`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(sampleItem({ id: 'custom_space_draft', category: 'space', status: 'draft', pinned: false })),
    })
    assert.equal(draftRes.status, 201)

    const hiddenRes = await fetch(`${srv.baseUrl}/manage-api/admin/explore`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ id: 'science_magnet', category: 'science', hidden: true, title: '屏蔽测试', summary: '屏蔽内置磁铁条目' }),
    })
    assert.equal(hiddenRes.status, 201)

    // 公开接口仅返回 published && !hidden，且带 hiddenIds
    const pubRes = await fetch(`${srv.baseUrl}/manage-api/explore`)
    assert.equal(pubRes.status, 200)
    const pub = await pubRes.json()
    assert.ok(pub.items.some((x) => x.id === 'custom_science_aurora'))
    assert.ok(!pub.items.some((x) => x.id === 'custom_space_draft'))
    assert.ok(pub.hiddenIds.includes('science_magnet'))

    // 4. 批量导入：dryRun 不落盘 + 非法题型/XSS 拦截 + skip 不覆盖
    const dryRes = await fetch(`${srv.baseUrl}/manage-api/admin/explore/import`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        dryRun: true,
        mode: 'merge',
        items: [
          sampleItem({ id: 'custom_geo_canyon', category: 'geo', title: '大峡谷是怎么切出来的？' }),
          sampleItem({ id: 'custom_bad_xss', title: '<script>alert(1)</script>' }),
          sampleItem({ id: 'custom_bad_type', challenge: { type: 'unknown', prompt: 'x' } }),
        ],
      }),
    })
    const dry = await dryRes.json()
    assert.equal(dry.dryRun, true)
    assert.equal(dry.summary.inserted, 1)
    assert.equal(dry.summary.invalid, 2)
    // dryRun 后仍查不到 custom_geo_canyon
    const afterDry = await (await fetch(`${srv.baseUrl}/manage-api/explore`)).json()
    assert.ok(!afterDry.items.some((x) => x.id === 'custom_geo_canyon'))

    // skip 模式不覆盖已有 custom_science_aurora
    const skipRes = await fetch(`${srv.baseUrl}/manage-api/admin/explore/import`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        mode: 'skip',
        items: [
          sampleItem({ id: 'custom_science_aurora', title: '不应该覆盖' }),
          sampleItem({ id: 'custom_geo_canyon', category: 'geo', title: '大峡谷是怎么切出来的？' }),
        ],
      }),
    })
    const skipData = await skipRes.json()
    assert.equal(skipData.summary.skipped, 1)
    assert.equal(skipData.summary.inserted, 1)
    const afterSkip = await (await fetch(`${srv.baseUrl}/manage-api/explore`)).json()
    assert.equal(afterSkip.items.find((x) => x.id === 'custom_science_aurora').title, '极光为什么像天上的彩带？')

    // 5. 冬至节气联动（2026-12-22）
    const seasonalRes = await fetch(`${srv.baseUrl}/manage-api/explore/seasonal?date=2026-12-22`)
    assert.equal(seasonalRes.status, 200)
    const seasonal = await seasonalRes.json()
    assert.equal(seasonal.solarTerm.name, '冬至')
    assert.equal(seasonal.spotlightItem.seasonalTag, '冬至')

    // 6. 删除测试条目
    const delRes = await fetch(`${srv.baseUrl}/manage-api/admin/explore/custom_geo_canyon`, {
      method: 'DELETE',
      headers: authHeaders,
    })
    assert.equal(delRes.status, 200)
  } finally {
    await srv.close()
  }
})
