// =========================================================================
// V3.0 Bug 变属性测试与隐式不变量验证（零新依赖，node:test + mulberry32 250 轮）
// 覆盖：mergeChildState / syncQueue / describePbError / vocabSrs / masteryEngine /
//       petEngine / ssrf / auth / http 边界 / audio-routes chunked / fillNormalize /
//       Vue <script setup> 生命周期导入静态契约（防 commit 42ed653 复发）
// =========================================================================
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { parse as parseAst } from 'acorn'
import { mulberry32 } from '../shared/date-rng.mjs'
import { mergeChildState } from '../frontend/src/api/pb/mergeState.js'
import { describePbError, lastRewardsHashByUser } from '../frontend/src/api/pb/client.js'
import { MATH_GENS_PART2 } from '../frontend/src/utils/challenge-engine/mathGenPart2.js'
import { applyVocabReview, isVocabDue, normalizeVocabRecord } from '../frontend/src/utils/vocabSrs.js'
import { computeMasteryScore } from '../frontend/src/utils/masteryEngine.js'
import { calculateMoodDecay, derivePetFromTotalExp } from '../frontend/src/utils/petEngine.js'
import { normalizeFill } from '../frontend/src/utils/papers/fillNormalize.js'
import { getBadgeProgress, newlyEarnedBadges } from '../frontend/src/utils/game.js'
import { isPrivateOrReservedIp, validateFeedUrlSyntax } from '../backend/server/lib/ssrf.mjs'
import { createAuthService } from '../backend/server/middleware/auth.mjs'
import { isInside, safeDecode } from '../backend/server/lib/http.mjs'
import { createAppServer } from '../backend/server/index.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ROUNDS = 250

function randStr(rnd, alphabet = 'abc0123_-', maxLen = 10) {
  const len = Math.floor(rnd() * (maxLen + 1))
  let out = ''
  for (let i = 0; i < len; i++) out += alphabet[Math.floor(rnd() * alphabet.length)]
  return out
}

function makeMemoryStorage() {
  const map = new Map()
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)) },
    removeItem: (k) => { map.delete(k) },
    clear: () => { map.clear() },
  }
}

test('属性[mergeChildState]: 250轮随机合并满足非NaN/集合单调/防原型污染/窗口截断不双倍复活星星', () => {
  const rnd = mulberry32(20261229)
  const samplePool = ['e1', 'e2', 'e3', 'e4', 'e5', 'e6']

  for (let i = 0; i < ROUNDS; i++) {
    const pickSubset = () => samplePool.filter(() => rnd() < 0.5)
    const aKeys = pickSubset()
    const bKeys = pickSubset()
    const aRight = Math.floor(rnd() * 50)
    const bRight = Math.floor(rnd() * 50)
    const a = {
      updatedAt: `2026-12-${String(1 + Math.floor(rnd() * 20)).padStart(2, '0')}T10:00:00.000Z`,
      stateVersion: Math.floor(rnd() * 20),
      stars: Math.floor(rnd() * 500),
      exploreDone: aKeys,
      rewardEventKeys: [`a_${i}`, `shared_${i}`],
      dailyRecords: { '2026-12-20': { math: { correct_count: aRight, wrong_count: Math.floor(rnd() * 10) } } },
      starLedger: [{ id: `s_${i}`, delta: 5, time: '2026-12-20T01:00:00.000Z' }],
      challengeProgress: i % 5 === 0 ? 'corrupt-string' : { 'g1::u1': { stars: 2, best: 8 } },
    }
    const b = {
      updatedAt: `2026-12-${String(1 + Math.floor(rnd() * 20)).padStart(2, '0')}T10:00:00.000Z`,
      stateVersion: Math.floor(rnd() * 20),
      stars: Math.floor(rnd() * 500),
      exploreDone: bKeys,
      rewardEventKeys: [`b_${i}`, `shared_${i}`],
      dailyRecords: { '2026-12-20': { math: { correct_count: bRight, wrong_count: Math.floor(rnd() * 10) } } },
      starLedger: [{ id: `s_${i}`, delta: 5, time: '2026-12-20T01:00:00.000Z' }],
      challengeProgress: JSON.parse('{"__proto__":{"polluted":true},"g1::u1":{"stars":3,"best":9}}'),
    }

    const m = mergeChildState(a, b)
    assert.ok(Number.isFinite(m.stars) && m.stars >= 0)
    assert.ok(m.stateVersion > Math.max(a.stateVersion, b.stateVersion))
    for (const k of [...aKeys, ...bKeys]) assert.ok(m.exploreDone.includes(k))
    assert.equal(m.dailyRecords['2026-12-20'].math.correct_count, Math.max(aRight, bRight))
    assert.equal(({}).polluted, undefined, 'mergeChildState 不得污染 Object.prototype')
    assert.equal(Object.prototype.hasOwnProperty.call(m.challengeProgress, '0'), false, '损坏字符串不得拆字写入')
  }

  // 反例回归 1：300 条流水截断后合并更旧快照不得叠加幽灵星星
  const newerLedger = Array.from({ length: 300 }, (_, i) => ({
    id: `L_${301 + i}`,
    delta: 2,
    time: `2026-12-20T${String(Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}:00.000Z`,
  }))
  const olderLedger = Array.from({ length: 100 }, (_, i) => ({
    id: `L_${100 + i}`,
    delta: 5,
    time: `2026-12-19T00:${String(i % 60).padStart(2, '0')}:00.000Z`,
  }))
  const mTrunc = mergeChildState(
    { updatedAt: '2026-12-20T20:00:00.000Z', stars: 50, starLedger: newerLedger },
    { updatedAt: '2026-12-19T12:00:00.000Z', stars: 20, starLedger: olderLedger },
  )
  assert.equal(mTrunc.stars, 50, '已滑出 300 条窗口的历史流水不得被重复加回 stars')

  // 反例回归 2：两端各自新建档案含不同 id 的 migration:initial 不得翻倍加星
  const mInit = mergeChildState(
    { updatedAt: '2026-12-20T12:00:00.000Z', stars: 10, starLedger: [{ id: 'init_a', refKey: 'migration:initial', delta: 10, time: '2026-12-20T10:00:00.000Z' }] },
    { updatedAt: '2026-12-20T11:00:00.000Z', stars: 10, starLedger: [{ id: 'init_b', refKey: 'migration:initial', delta: 10, time: '2026-12-20T10:30:00.000Z' }] },
  )
  assert.equal(mInit.stars, 10, '两端初始 migration:initial 不得翻倍')

  // 反例回归 3：rewardEventKeys 500 条截断必须保留较新端最新键
  const latestKeys = Array.from({ length: 500 }, (_, i) => `k_${501 + i}`)
  const staleKeys = Array.from({ length: 500 }, (_, i) => `k_${1 + i}`)
  const mKeys = mergeChildState(
    { updatedAt: '2026-12-21T00:00:00.000Z', rewardEventKeys: latestKeys },
    { updatedAt: '2026-12-10T00:00:00.000Z', rewardEventKeys: staleKeys },
  )
  assert.equal(mKeys.rewardEventKeys.length, 500)
  assert.ok(mKeys.rewardEventKeys.includes('k_1000'), '必须保留较新端最新幂等键')
  assert.ok(!mKeys.rewardEventKeys.includes('k_1'), '旧端淘汰键不得挤掉最新键')
})

test('属性[syncQueue]: 毒丸隔离、致命错误中止与同毫秒并发入队零丢包', async () => {
  const prevStorage = globalThis.localStorage
  globalThis.localStorage = makeMemoryStorage()
  try {
    const { enqueueSnapshot, flushQueue, readQueue, clearQueue, ackQueueOp } = await import('../frontend/src/api/pb/syncQueue.js')
    clearQueue()

    // 同毫秒连续入队两个不同孩子必须严格递增 ts，避免 ack 碰撞
    const origNow = Date.now
    Date.now = () => 1700000000000
    try {
      enqueueSnapshot({ childId: 'c1', stars: 1 })
      enqueueSnapshot({ childId: 'c1', stars: 2 })
      const q1 = readQueue()
      assert.equal(q1.length, 1)
      const oldOp = { ...q1[0] }
      enqueueSnapshot({ childId: 'c1', stars: 3 })
      const remaining = ackQueueOp(oldOp)
      assert.equal(remaining.length, 1, '同毫秒新入队快照不得被旧 ack 误删')
      assert.equal(remaining[0].profile.stars, 3)
    } finally {
      Date.now = origNow
    }

    // 毒丸 400/404/422 隔离放行后续孩子，401/429/500 中止保留队列
    clearQueue()
    enqueueSnapshot({ childId: 'bad400', stars: 1 })
    enqueueSnapshot({ childId: 'bad404', stars: 1 })
    enqueueSnapshot({ childId: 'good1', stars: 9 })
    const seen = []
    const res1 = await flushQueue(async (op) => {
      seen.push(op.childId)
      if (op.childId === 'bad400') throw Object.assign(new Error('bad'), { status: 400 })
      if (op.childId === 'bad404') throw Object.assign(new Error('missing'), { status: 404 })
    })
    assert.equal(res1.ok, true)
    assert.equal(res1.remaining, 0)
    assert.equal(res1.droppedCount, 2)
    assert.deepEqual(seen, ['bad400', 'bad404', 'good1'])

    for (const fatalStatus of [0, 401, 429, 500]) {
      clearQueue()
      enqueueSnapshot({ childId: 'a', stars: 1 })
      enqueueSnapshot({ childId: 'b', stars: 2 })
      const resFatal = await flushQueue(async (op) => {
        if (op.childId === 'a') throw Object.assign(new Error('fail'), { status: fatalStatus })
      })
      assert.equal(resFatal.ok, false)
      assert.equal(resFatal.remaining, 2, `status=${fatalStatus} 必须中止并保留队列`)
    }
  } finally {
    globalThis.localStorage = prevStorage
  }
})

test('属性[describePbError]: 登录态与业务态 401/403 文案严格分离', () => {
  assert.equal(describePbError({ status: 401 }, { isAuthAction: true }), '账号或密码错误')
  assert.equal(describePbError({ status: 403 }, { isAuthAction: true }), '账号或密码错误')
  assert.match(describePbError({ status: 401 }, { isAuthAction: false }), /过期/)
  assert.match(describePbError({ status: 403 }, { isAuthAction: false }), /权限/)
  assert.ok(describePbError({ status: 0 }).length > 0)
  assert.ok(describePbError({ status: 500, message: 'err' }).length > 0)
})

test('属性[vocabSrs/masteryEngine/petEngine]: 250轮极端值(NaN/Infinity/负数/斜杠日期)恒有界且幂等', () => {
  const rnd = mulberry32(990011)
  const wildNums = [-100, -1, 0, 1, 5, 100, 1e9, NaN, Infinity, -Infinity, 'bad', null, undefined]
  const pickWild = () => wildNums[Math.floor(rnd() * wildNums.length)]

  for (let i = 0; i < ROUNDS; i++) {
    const rawVocab = { stage: pickWild(), right: pickWild(), wrong: pickWild(), bookmarked: rnd() < 0.5, lastReview: '2026/12/1', nextReview: '2026/12/5' }
    const normV = normalizeVocabRecord(rawVocab)
    assert.ok(normV.stage >= 0 && normV.stage <= 5 && Number.isFinite(normV.stage))
    assert.ok(Number.isFinite(normV.right) && normV.right >= 0)
    assert.ok(Number.isFinite(normV.wrong) && normV.wrong >= 0)
    assert.deepEqual(normalizeVocabRecord(normV), normV, 'normalizeVocabRecord 必须幂等')
    assert.equal(normV.nextReview, '2026-12-05', '斜杠日期需标准化为 YYYY-MM-DD')
    const upgraded = applyVocabReview(normV, true, '2026-12-29')
    assert.ok(upgraded.stage >= normV.stage)

    const score = computeMasteryScore({ right: pickWild(), wrong: pickWild(), streak: pickWild(), lastAt: rnd() < 0.5 ? 'invalid' : '2025-01-01T00:00:00Z' })
    assert.ok(Number.isFinite(score) && score >= 0 && score <= 100)

    const mood = calculateMoodDecay({ mood: pickWild(), lastInteractAt: '2026-12-20T00:00:00Z' }, new Date('2026-12-29T00:00:00Z'))
    assert.ok(Number.isFinite(mood) && mood >= 40 && mood <= 100)

    const derived = derivePetFromTotalExp(pickWild())
    assert.ok(derived.level >= 1 && derived.level <= 999 && derived.stage >= 1 && derived.stage <= 5)
  }
  assert.equal(isVocabDue({ stage: 1, right: 1, wrong: 0, lastReview: '2026/12/1', nextReview: '2026/12/5' }, '2026-12-29'), true)
  assert.equal(computeMasteryScore({ right: Infinity, wrong: 1 }), 0)
})

test('属性[ssrf/auth/http]: IPv4-mapped IPv6拦截、空密码禁默认绕过、可信反代X-Real-IP/XFF、LRU限流与路径边界', () => {
  for (const ip of [
    '127.0.0.1', '10.0.0.1', '169.254.169.254', '172.16.0.1', '192.168.1.1',
    '::1', '::', '::ffff:127.0.0.1', '::ffff:7f00:1', '0:0:0:0:0:ffff:127.0.0.1',
    '0:0:0:0:0:ffff:a9fe:a9fe', '64:ff9b::127.0.0.1', 'fc00::1', 'fe80::1',
  ]) {
    assert.equal(isPrivateOrReservedIp(ip), true, `应拦截私有/映射 IP: ${ip}`)
  }
  assert.equal(isPrivateOrReservedIp('8.8.8.8'), false)
  assert.equal(isPrivateOrReservedIp('::ffff:8.8.8.8'), false)
  assert.throws(() => validateFeedUrlSyntax('http://[::ffff:7f00:1]/', { allowHttp: true }))

  // 生产空字符串密码必须拒绝启动（不再绕过默认密码门禁）
  assert.throws(
    () => createAppServer({ nodeEnv: 'production', adminPassword: '', dataDir: tmpdir() }),
    /默认管理密码/,
  )

  // 可信反代支持 Nginx X-Real-IP / XFF 最右侧公网 IP，公网直连无视代理头；LRU 防 2000 个新 IP 挤出活跃封禁记录
  const auth = createAuthService({ adminPassword: 'StrongTestPassword!99', trustProxy: true })
  const ipXff = auth.clientIp({
    socket: { remoteAddress: '127.0.0.1' },
    headers: { 'x-forwarded-for': '1.2.3.4, 203.0.113.5, 10.0.0.2' },
  })
  assert.equal(ipXff, '203.0.113.5', 'XFF 应取最右侧非内网真实客户端 IP')
  const ipDirect = auth.clientIp({
    socket: { remoteAddress: '198.51.100.8' },
    headers: { 'x-real-ip': '9.9.9.9', 'x-forwarded-for': '1.2.3.4' },
  })
  assert.equal(ipDirect, '198.51.100.8', '公网直连不得采信任何代理头')

  for (let i = 0; i < 8; i++) auth.recordLoginFailure('198.51.100.1')
  assert.equal(auth.checkLoginRate('198.51.100.1').blocked, true)
  for (let i = 0; i < 2005; i++) {
    auth.checkLoginRate('198.51.100.1') // 持续活跃刷新 LRU
    auth.recordLoginFailure(`203.0.${Math.floor(i / 250)}.${(i % 250) + 1}`)
  }
  assert.equal(auth.checkLoginRate('198.51.100.1').blocked, true, '活跃封禁 IP 不得被大量新 IP 挤出')

  // safeDecode & isInside 边界
  const rnd = mulberry32(777)
  for (let i = 0; i < ROUNDS; i++) {
    const s = `%${randStr(rnd, '0123456789ABCDEF%xy', 8)}`
    assert.doesNotThrow(() => safeDecode(s))
  }
  const base = path.resolve(tmpdir(), 'xb-root')
  assert.equal(isInside(`${base}${path.sep}`, path.join(base, 'a.js')), true)
  assert.equal(isInside(base, path.resolve(base, '../xb-root-evil/x.js')), false)
})

test('属性[fillNormalize/badgeCtx]: 250轮幂等性与勋章预聚合一致性', () => {
  const rnd = mulberry32(424242)
  for (let i = 0; i < ROUNDS; i++) {
    const s = ` \u3000${randStr(rnd, 'AbC 123\u3000’‘”“', 16)}\t `
    const n1 = normalizeFill(s)
    assert.equal(normalizeFill(n1), n1)
    assert.ok(!/[\u3000’‘”“A-Z]/.test(n1))
  }
  const profile = {
    stats: { math: { right: 5, total: 8 } },
    counters: { practiceDone: 2, totalStars: 120 },
    badges: ['first_day'],
    pet: { totalExp: 400 },
    challengeProgress: { c1: { stars: 3 } },
  }
  const earned = newlyEarnedBadges(profile, 3)
  assert.ok(earned.some((b) => b.id === 'stars_100'))
  assert.ok(!earned.some((b) => b.id === 'first_day'))
  assert.equal(getBadgeProgress('pet_lv3', profile, 3).target, 3)
})

test('属性[audio-routes + Range + admin Cache]: Chunked POST 解析与畸形 Range 返 416', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'xb-prop-srv-'))
  const adminDist = path.join(dir, 'admin-dist')
  const appDist = path.join(dir, 'dist')
  const { mkdirSync } = await import('node:fs')
  mkdirSync(adminDist, { recursive: true })
  mkdirSync(appDist, { recursive: true })
  writeFileSync(path.join(adminDist, 'index.html'), '<html><head></head><body>admin</body></html>')
  writeFileSync(path.join(appDist, 'index.html'), '<html><head></head><body>app</body></html>')

  const app = createAppServer({ dataDir: dir, distDir: appDist, distAdminDir: adminDist, adminPassword: 'StrongPropPassword!88', nodeEnv: 'test' })
  await new Promise((r) => app.server.listen(0, '127.0.0.1', r))
  const port = app.server.address().port
  try {
    // 畸形 Range: bytes=- 必须返回 416 而非 206
    const rangeRes = await fetch(`http://127.0.0.1:${port}/admin/index.html`, { headers: { Range: 'bytes=-' } })
    assert.equal(rangeRes.status, 416)
    // /admin/assets/../index.html 不得获 immutable 长缓存
    const adminRes = await new Promise((resolve, reject) => {
      const req = http.request({ host: '127.0.0.1', port, path: '/admin/assets/../index.html', method: 'GET' }, (res) => {
        res.resume()
        res.on('end', () => resolve(res))
      })
      req.on('error', reject)
      req.end()
    })
    assert.doesNotMatch(String(adminRes.headers['cache-control'] || ''), /immutable/i)

    // Transfer-Encoding: chunked POST 非法 JSON 必被读取并拦截返回 400（证明未静默丢弃请求体）
    const token = app.auth.issueToken()
    const chunkedStatus = await new Promise((resolve, reject) => {
      const req = http.request({
        host: '127.0.0.1',
        port,
        path: '/manage-api/admin/audio/generate',
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          'Transfer-Encoding': 'chunked',
        },
      }, (res) => {
        res.resume()
        res.on('end', () => resolve(res.statusCode))
      })
      req.on('error', reject)
      req.write('{not-json')
      req.end()
    })
    assert.equal(chunkedStatus, 400, 'Chunked POST 非法 JSON 必须被读取并返回 400')

    // V2.9.18 I-10：explore/papers 全量与增量 ETag 严格分离，且 pipeline/run 读取 chunked JSON
    const expFull = await fetch(`http://127.0.0.1:${port}/manage-api/explore`)
    const expInc = await fetch(`http://127.0.0.1:${port}/manage-api/explore?sinceRevision=0`)
    assert.ok(expFull.headers.get('etag') && expInc.headers.get('etag'))
    assert.notEqual(expFull.headers.get('etag'), expInc.headers.get('etag'), 'explore 全量与增量 ETag 不得碰撞')
    const papFull = await fetch(`http://127.0.0.1:${port}/manage-api/papers`)
    const papInc = await fetch(`http://127.0.0.1:${port}/manage-api/papers?sinceRevision=0`)
    assert.ok(papFull.headers.get('etag') && papInc.headers.get('etag'))
    assert.notEqual(papFull.headers.get('etag'), papInc.headers.get('etag'), 'papers 全量与增量 ETag 不得碰撞')
    const pipeRes = await new Promise((resolve, reject) => {
      const req = http.request({
        host: '127.0.0.1',
        port,
        path: '/manage-api/admin/pipeline/run',
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          'Transfer-Encoding': 'chunked',
        },
      }, (res) => {
        let data = ''
        res.on('data', (c) => { data += c })
        res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(data) }))
      })
      req.on('error', reject)
      req.write(JSON.stringify({ date: '2026-12-20', force: true, autoPublish: false }))
      req.end()
    })
    assert.equal(pipeRes.status, 200)
    assert.equal(pipeRes.body.lastRun?.date, '2026-12-20', 'pipeline/run 必须解析 chunked 请求体中的 date')
  } finally {
    app.server.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('静态契约[防 42ed653 复发]: 全部 Vue <script setup> 调用的生命周期钩子均已从 vue 显式导入', () => {
  const HOOKS = ['onMounted', 'onBeforeUnmount', 'onUnmounted', 'onActivated', 'onDeactivated', 'onUpdated', 'onBeforeMount']
  const vueFiles = []
  const walk = (d) => {
    for (const ent of readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, ent.name)
      if (ent.isDirectory()) walk(full)
      else if (ent.name.endsWith('.vue')) vueFiles.push(full)
    }
  }
  walk(path.join(ROOT, 'frontend', 'src'))
  walk(path.join(ROOT, 'frontend', 'admin', 'src'))

  const missing = []
  for (const file of vueFiles) {
    const text = readFileSync(file, 'utf8')
    const m = /<script\s+setup[^>]*>([\s\S]*?)<\/script>/.exec(text)
    if (!m) continue
    const script = m[1].replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
    const imported = new Set()
    for (const imp of script.matchAll(/import\s*\{([^}]+)\}\s*from\s*['"]vue['"]/g)) {
      for (const spec of imp[1].split(',')) {
        const clean = spec.trim().split(/\s+as\s+/).pop()?.trim()
        if (clean) imported.add(clean)
      }
    }
    for (const hook of HOOKS) {
      if (new RegExp(`(?<![.\\w])${hook}\\s*\\(`).test(script) && !imported.has(hook)) {
        missing.push(`${path.relative(ROOT, file)}:${hook}`)
      }
    }
  }
  assert.deepEqual(missing, [], `发现未从 vue 导入的生命周期钩子: ${missing.join(', ')}`)
})

test('属性[V3.3 回归]: mul16 200轮无ReferenceError且pb缓存Map共享', () => {
  assert.ok(lastRewardsHashByUser instanceof Map, 'lastRewardsHashByUser 应由 client.js 导出为 Map')
  for (let i = 0; i < 200; i++) {
    const q = MATH_GENS_PART2.mul16()
    assert.ok(q && q.prompt && Array.isArray(q.options) && q.options.length >= 2)
  }
})

test('静态契约[防 ReferenceError 复发]: 315 个源码文件 AST 未声明标识符为 0', () => {
  const GLOBALS = new Set([
    'window', 'document', 'navigator', 'location', 'history', 'localStorage', 'sessionStorage',
    'console', 'Math', 'Date', 'JSON', 'Object', 'Array', 'String', 'Number', 'Boolean', 'Symbol',
    'Set', 'Map', 'WeakSet', 'WeakMap', 'Promise', 'RegExp', 'Error', 'TypeError', 'RangeError',
    'SyntaxError', 'ReferenceError', 'URL', 'URLSearchParams', 'Blob', 'File', 'FileReader',
    'FormData', 'Headers', 'Request', 'Response', 'fetch', 'AbortController', 'AbortSignal',
    'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame',
    'cancelAnimationFrame', 'queueMicrotask', 'Event', 'CustomEvent', 'KeyboardEvent',
    'MouseEvent', 'Audio', 'AudioContext', 'webkitAudioContext', 'MediaRecorder', 'Image',
    'ResizeObserver', 'IntersectionObserver', 'MutationObserver', 'performance', 'crypto',
    'TextEncoder', 'TextDecoder', 'Uint8Array', 'Int8Array', 'Uint16Array', 'Int32Array',
    'Uint32Array', 'Float32Array', 'Float64Array', 'ArrayBuffer', 'DataView', 'atob', 'btoa',
    'encodeURIComponent', 'decodeURIComponent', 'encodeURI', 'decodeURI', 'parseInt', 'parseFloat',
    'isNaN', 'isFinite', 'Infinity', 'NaN', 'undefined', 'globalThis', 'process', 'Buffer',
    'require', 'module', 'exports', '__dirname', '__filename', 'structuredClone', 'Intl', 'Reflect',
    'Proxy', 'BigInt', 'CanvasRenderingContext2D', 'HTMLCanvasElement', 'HTMLElement', 'Element',
    'Node', 'CSS', 'getComputedStyle', 'matchMedia', 'devicePixelRatio', 'speechSynthesis',
    'SpeechSynthesisUtterance', 'Worker', 'alert', 'confirm', 'prompt', 'Notification',
    'defineProps', 'defineEmits', 'defineExpose', 'defineModel', 'defineSlots', 'defineOptions',
    'withDefaults', 'useSlots', 'useAttrs', 'useTemplateRef', 'useId', 'arguments', 'eval',
    'escape', 'unescape', 'isSecureContext', 'visualViewport', 'screen', 'print', 'open',
    'addEventListener', 'removeEventListener', 'dispatchEvent', 'ClipboardItem', 'OffscreenCanvas',
    'ReadableStream', 'WritableStream', 'TransformStream', 'EventSource', 'WebSocket', 'DOMParser',
    'XMLSerializer', 'Path2D', 'createImageBitmap', 'fonts', 'scrollTo', 'scrollBy',
    'requestIdleCallback', 'cancelIdleCallback', 'ImageData', 'Function', 'indexedDB', 'caches',
    'HTMLInputElement', 'HTMLTextAreaElement', 'HTMLSelectElement', 'HTMLVideoElement',
    'HTMLAudioElement', 'SVGElement', 'FileList', 'DataTransfer', 'ClipboardEvent', 'PointerEvent',
    'TouchEvent', 'FocusEvent', 'WheelEvent', 'DragEvent', 'AudioBuffer', 'GainNode',
    'OscillatorNode', 'MediaStream', 'MediaStreamTrack', 'PromiseRejectionEvent',
  ])
  const collectPat = (pat, sc) => {
    if (!pat) return
    if (pat.type === 'Identifier') sc.add(pat.name)
    else if (pat.type === 'AssignmentPattern') collectPat(pat.left, sc)
    else if (pat.type === 'RestElement') collectPat(pat.argument, sc)
    else if (pat.type === 'ArrayPattern') pat.elements.forEach((e) => collectPat(e, sc))
    else if (pat.type === 'ObjectPattern') pat.properties.forEach((p) => collectPat(p.type === 'RestElement' ? p.argument : p.value, sc))
  }
  const collectHoisted = (stmts, sc) => {
    for (const n of stmts) {
      if (!n) continue
      if ((n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') && n.id) sc.add(n.id.name)
      else if (n.type === 'VariableDeclaration') n.declarations.forEach((d) => collectPat(d.id, sc))
      else if (n.type === 'ImportDeclaration') n.specifiers.forEach((s) => sc.add(s.local.name))
      else if (n.type === 'ExportNamedDeclaration' && n.declaration) collectHoisted([n.declaration], sc)
      else if (n.type === 'ExportDefaultDeclaration' && (n.declaration?.type === 'FunctionDeclaration' || n.declaration?.type === 'ClassDeclaration') && n.declaration.id) sc.add(n.declaration.id.name)
    }
  }
  const collectVar = (node, sc) => {
    if (!node || typeof node !== 'object') return
    if (node.type === 'FunctionDeclaration' || node.type === 'FunctionExpression' || node.type === 'ArrowFunctionExpression') return
    if (node.type === 'VariableDeclaration' && node.kind === 'var') { node.declarations.forEach((d) => collectPat(d.id, sc)); return }
    for (const k of Object.keys(node)) {
      const v = node[k]
      if (Array.isArray(v)) v.forEach((c) => c && typeof c === 'object' && c.type && collectVar(c, sc))
      else if (v && typeof v === 'object' && v.type) collectVar(v, sc)
    }
  }
  const scanAst = (ast, rel, lineOffset) => {
    const out = []
    const scopes = [new Set()]
    const has = (name) => GLOBALS.has(name) || scopes.some((s) => s.has(name))
    const withScope = (fn) => { scopes.push(new Set()); fn(scopes[scopes.length - 1]); scopes.pop() }
    const visitPatDefaults = (pat) => {
      if (!pat) return
      if (pat.type === 'AssignmentPattern') { visitPatDefaults(pat.left); visit(pat.right, pat, 'right') }
      else if (pat.type === 'ArrayPattern') pat.elements.forEach(visitPatDefaults)
      else if (pat.type === 'ObjectPattern') pat.properties.forEach((p) => { if (p.type === 'Property') { if (p.computed) visit(p.key, p, 'key'); visitPatDefaults(p.value) } })
      else if (pat.type === 'RestElement') visitPatDefaults(pat.argument)
    }
    const visit = (node, parent = null, key = '') => {
      if (!node || typeof node !== 'object') return
      switch (node.type) {
        case 'Program':
          collectHoisted(node.body, scopes[scopes.length - 1])
          node.body.forEach((s) => collectVar(s, scopes[scopes.length - 1]))
          node.body.forEach((s) => visit(s, node, 'body'))
          return
        case 'BlockStatement':
          withScope((sc) => {
            for (const s of node.body) {
              if (s.type === 'VariableDeclaration' && s.kind !== 'var') s.declarations.forEach((d) => collectPat(d.id, sc))
              else if ((s.type === 'FunctionDeclaration' || s.type === 'ClassDeclaration') && s.id) sc.add(s.id.name)
            }
            node.body.forEach((s) => visit(s, node, 'body'))
          })
          return
        case 'FunctionDeclaration':
        case 'FunctionExpression':
        case 'ArrowFunctionExpression':
          withScope((sc) => {
            if (node.type === 'FunctionExpression' && node.id) sc.add(node.id.name)
            node.params.forEach((p) => collectPat(p, sc))
            if (node.body.type === 'BlockStatement') {
              collectVar(node.body, sc)
              for (const s of node.body.body) {
                if (s.type === 'VariableDeclaration' && s.kind !== 'var') s.declarations.forEach((d) => collectPat(d.id, sc))
                else if ((s.type === 'FunctionDeclaration' || s.type === 'ClassDeclaration') && s.id) sc.add(s.id.name)
              }
              node.body.body.forEach((s) => visit(s, node.body, 'body'))
            } else visit(node.body, node, 'body')
            node.params.forEach((p) => { if (p.type === 'AssignmentPattern') visit(p.right, p, 'right'); else visitPatDefaults(p) })
          })
          return
        case 'ClassDeclaration':
        case 'ClassExpression':
          withScope((sc) => {
            if (node.id) sc.add(node.id.name)
            if (node.superClass) visit(node.superClass, node, 'superClass')
            node.body.body.forEach((m) => visit(m, node.body, 'body'))
          })
          return
        case 'CatchClause':
          withScope((sc) => {
            collectPat(node.param, sc)
            for (const s of node.body.body) {
              if (s.type === 'VariableDeclaration' && s.kind !== 'var') s.declarations.forEach((d) => collectPat(d.id, sc))
              else if (s.type === 'FunctionDeclaration' && s.id) sc.add(s.id.name)
            }
            node.body.body.forEach((s) => visit(s, node.body, 'body'))
          })
          return
        case 'ForStatement':
        case 'ForInStatement':
        case 'ForOfStatement':
          withScope((sc) => {
            const init = node.init || node.left
            if (init?.type === 'VariableDeclaration' && init.kind !== 'var') init.declarations.forEach((d) => collectPat(d.id, sc))
            for (const k of Object.keys(node)) { const v = node[k]; if (v && typeof v === 'object' && v.type) visit(v, node, k) }
          })
          return
        case 'ImportDeclaration': case 'ExportSpecifier': case 'BreakStatement':
        case 'ContinueStatement': case 'Literal': case 'MetaProperty': case 'ThisExpression': case 'Super':
          return
        case 'LabeledStatement': visit(node.body, node, 'body'); return
        case 'ExportNamedDeclaration': if (node.declaration) visit(node.declaration, node, 'declaration'); return
        case 'MemberExpression': visit(node.object, node, 'object'); if (node.computed) visit(node.property, node, 'property'); return
        case 'Property':
          if (node.computed) visit(node.key, node, 'key')
          if (node.shorthand && parent?.type === 'ObjectPattern') return
          visit(node.value, node, 'value'); return
        case 'MethodDefinition': case 'PropertyDefinition':
          if (node.computed) visit(node.key, node, 'key')
          if (node.value) visit(node.value, node, 'value'); return
        case 'VariableDeclarator': visitPatDefaults(node.id); if (node.init) visit(node.init, node, 'init'); return
        case 'AssignmentExpression':
          if (node.left.type === 'Identifier') { if (!has(node.left.name)) out.push(`${rel}:L${(node.left.loc?.start?.line || 0) + lineOffset}:${node.left.name}`) }
          else visit(node.left, node, 'left')
          visit(node.right, node, 'right'); return
        case 'Identifier':
          if (parent?.type === 'Property' && key === 'key' && !parent.computed) return
          if (parent?.type === 'MethodDefinition' && key === 'key' && !parent.computed) return
          if (parent?.type === 'MemberExpression' && key === 'property' && !parent.computed) return
          if (!has(node.name)) out.push(`${rel}:L${(node.loc?.start?.line || 0) + lineOffset}:${node.name}`)
          return
        default:
          for (const k of Object.keys(node)) {
            if (k === 'loc' || k === 'start' || k === 'end') continue
            const v = node[k]
            if (Array.isArray(v)) v.forEach((c) => c && typeof c === 'object' && c.type && visit(c, node, k))
            else if (v && typeof v === 'object' && v.type) visit(v, node, k)
          }
      }
    }
    visit(ast)
    return out
  }
  const files = []
  const walk = (d) => {
    for (const ent of readdirSync(d, { withFileTypes: true })) {
      if (ent.name === 'node_modules' || ent.name === 'dist' || ent.name === 'admin-dist') continue
      const full = path.join(d, ent.name)
      if (ent.isDirectory()) walk(full)
      else if (/\.(js|mjs|vue)$/.test(ent.name)) files.push(full)
    }
  }
  for (const dir of ['frontend/src', 'frontend/admin/src', 'backend/server', 'shared']) walk(path.join(ROOT, dir))
  const found = []
  for (const file of files) {
    const rel = path.relative(ROOT, file).replace(/\\/g, '/')
    const raw = readFileSync(file, 'utf8')
    let code = raw, lineOffset = 0
    if (file.endsWith('.vue')) {
      const blocks = []
      for (const m of raw.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)) {
        if (!blocks.length) lineOffset = raw.slice(0, m.index).split('\n').length - 1
        blocks.push(m[1])
      }
      if (!blocks.length) continue
      code = blocks.join('\n;\n')
    }
    const ast = parseAst(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true })
    found.push(...scanAst(ast, rel, lineOffset))
  }
  assert.deepEqual([...new Set(found)], [], `发现未声明标识符（潜伏 ReferenceError）: ${found.join(', ')}`)
})
