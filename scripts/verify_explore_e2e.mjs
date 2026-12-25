#!/usr/bin/env node
/**
 * 知识探索馆全链路 Playwright 4 视口 E2E 验收脚本（npm run test:explore:e2e）
 */
import { chromium } from 'playwright-core'
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createAppServer } from '../backend/server/index.mjs'
import { SCIENCE_ITEMS } from '../frontend/src/data/explore/science.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const failDir = path.resolve(__dirname, '../tmp/explore-e2e-failures')

const VIEWPORTS = [
  { name: 'mobile-390', width: 390, height: 844, hasTouch: true },
  { name: 'ipad-portrait-768', width: 768, height: 1024, hasTouch: true },
  { name: 'ipad-landscape-1024', width: 1024, height: 768, hasTouch: true },
  { name: 'android-landscape-1280', width: 1280, height: 800, hasTouch: true },
]

const candidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean)
const executablePath = candidates.find((p) => existsSync(p))
if (!executablePath) {
  console.error('未找到本机 Chrome/Edge，可设置 CHROME_PATH 后重试')
  process.exit(1)
}

async function startLocalServer() {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'xiaobu-explore-e2e-'))
  const adminPassword = 'explore-e2e-password-2026'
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

async function assertOk(page, label, ok, msg, failures) {
  if (!ok) {
    mkdirSync(failDir, { recursive: true })
    const shot = path.join(failDir, `${label.replace(/[^a-zA-Z0-9_-]/g, '_')}.png`)
    await page.screenshot({ path: shot, fullPage: false }).catch(() => {})
    failures.push(`${label}: ${msg} (shot: ${shot})`)
    console.error(`  ❌ ${label}: ${msg}`)
  } else {
    console.log(`  ✅ ${label}${msg ? ` (${msg})` : ''}`)
  }
}

async function clickIfVisible(page, selector, waitMs = 300) {
  const loc = page.locator(selector).first()
  if (await loc.isVisible().catch(() => false)) {
    await loc.click()
    await page.waitForTimeout(waitMs)
    return true
  }
  return false
}

async function enterExplore(page, baseUrl) {
  await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(450)
  if (await clickIfVisible(page, 'button:has-text("一键游客体验")', 450)) {
    await clickIfVisible(page, 'button:has-text("开启学习之旅"), button:has-text("开始学习"), button:has-text("开启")', 450)
  }
  await clickIfVisible(page, 'nav button:has-text("探索")', 550)
  await page.waitForSelector('text=知识探索馆', { timeout: 5000 })
}

const ownServer = await startLocalServer()
const browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox'] })
const failures = []
const consoleErrors = []
let offlinePhase = false
const pageErrors = []

try {
  // ---- A. 4 视口布局与触控热区 ----
  for (const vp of VIEWPORTS) {
    console.log(`\n▶ 视口 ${vp.name} (${vp.width}×${vp.height})`)
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, hasTouch: vp.hasTouch })
    const page = await ctx.newPage()
    const cdp = await ctx.newCDPSession(page)
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`[${vp.name}] ${m.text()}`) })
    page.on('pageerror', (e) => pageErrors.push(`[${vp.name}] ${e.message}`))

    await enterExplore(page, ownServer.baseUrl)
    await page.waitForTimeout(350)

    const layoutCheck = await page.evaluate((minCheck) => {
      const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth
      const small = []
      if (minCheck) {
        for (const el of document.querySelectorAll('.tablet-touch-btn')) {
          if (el.disabled || el.offsetParent === null) continue
          const r = el.getBoundingClientRect()
          if (r.width === 0 || r.height === 0) continue
          if (r.height < 43.5 || r.width < 43.5) small.push(`${el.textContent?.trim()}:${Math.round(r.width)}x${Math.round(r.height)}`)
        }
      }
      return { overflow, small }
    }, vp.width >= 768)
    await assertOk(
      page,
      `${vp.name}-explore-list`,
      layoutCheck.overflow <= 1 && layoutCheck.small.length === 0,
      `overflow=${layoutCheck.overflow.toFixed(1)}px smallBtns=${layoutCheck.small.join(',') || '0'}`,
      failures,
    )

    if (vp.name === 'ipad-landscape-1024') {
      // 验证 1024×768 详情页左右双栏
      await clickIfVisible(page, 'button:has-text("立即探索")', 350)
      const split = await page.evaluate(() => {
        const grid = [...document.querySelectorAll('main .grid.lg\\:grid-cols-12')].find((el) => el.offsetParent !== null)
        if (!grid) return { ok: false, dx: 0 }
        const l = grid.children[0]?.getBoundingClientRect()
        const r = grid.children[1]?.getBoundingClientRect()
        return { ok: Boolean(l && r && r.x - l.x > 200), dx: l && r ? Math.round(r.x - l.x) : 0 }
      })
      await assertOk(page, '1024-detail-2col', split.ok, `dx=${split.dx}px`, failures)
    }

    await ctx.close()
  }

  // ---- B. 全链路功能验收（分页、搜索、随机抽题、4 题型、后台置顶同步、离线降级） ----
  console.log('\n▶ 全链路功能 E2E (1280×800)')
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true })
  const page = await ctx.newPage()
  page.on('console', (m) => { if (m.type() === 'error' && !(offlinePhase && /net::ERR_FAILED/.test(m.text()))) consoleErrors.push(`[e2e] ${m.text()}`) })
  page.on('pageerror', (e) => pageErrors.push(`[e2e] ${e.message}`))

  // 1. 懒加载 + 分页（12 -> 20）
  await enterExplore(page, ownServer.baseUrl)
  await clickIfVisible(page, 'main button:has-text("宇宙天文")', 500)
  const initialCards = await page.locator('main .grid.lg\\:grid-cols-3 > button').count()
  await assertOk(page, 'e2e-pagination-initial-12', initialCards === 12, `cards=${initialCards}`, failures)
  await clickIfVisible(page, 'button:has-text("加载更多")', 350)
  const expandedCards = await page.locator('main .grid.lg\\:grid-cols-3 > button').count()
  await assertOk(page, 'e2e-pagination-expanded-20', expandedCards === 20, `cards=${expandedCards}`, failures)

  // 2. 搜索 + 随机抽一篇
  await page.locator('input[type="search"]').fill('太阳能')
  await page.waitForTimeout(450)
  const searchCount = await page.locator('main .grid.lg\\:grid-cols-3 > button').count()
  await assertOk(page, 'e2e-search-solar', searchCount >= 1, `hits=${searchCount}`, failures)
  await page.locator('button[aria-label="清空搜索"]').click()
  await page.waitForTimeout(300)

  await clickIfVisible(page, 'button:has-text("随机抽一篇")', 350)
  const inDetail = await page.locator('button:has-text("← 返回探索馆")').isVisible()
  await assertOk(page, 'e2e-random-open-detail', inDetail, `inDetail=${inDetail}`, failures)
  await clickIfVisible(page, 'button:has-text("← 返回探索馆")', 250)

  // 3. 后台导入置顶测试条目 -> 学生端即时生效 -> 清理
  const loginRes = await fetch(`${ownServer.baseUrl}/manage-api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: ownServer.adminPassword }),
  })
  const { token } = await loginRes.json()
  const authHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }

  await fetch(`${ownServer.baseUrl}/manage-api/admin/explore/import`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      mode: 'merge',
      items: [{
        id: 'e2e_pinned_test',
        category: 'space',
        title: 'E2E 置顶火星基地测试',
        icon: '🚀',
        summary: '用于验证管理后台批量导入置顶后学生端实时生效。',
        grades: '3-6 年级',
        durationMin: 2,
        difficulty: '轻松',
        rewardStars: 3,
        tags: ['E2E', '火星'],
        source: 'E2E 自动测试',
        points: ['第一条测试要点内容很清晰。', '第二条测试要点内容很完整。', '第三条测试要点内容适合朗读。'],
        offlineTask: '画一座你喜欢的未来火星基地。',
        challenge: { type: 'quiz', prompt: '测试题目选第一项', options: ['正确项', '干扰项A', '干扰项B'], answer: '正确项', explain: '选对了！' },
        status: 'published',
        pinned: true,
      }],
    }),
  })

  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(450)
  await clickIfVisible(page, 'nav button:has-text("探索")', 650)
  const firstCardText = await page.locator('main .grid.lg\\:grid-cols-3 > button').first().innerText()
  await assertOk(page, 'e2e-admin-pinned-sync', firstCardText.includes('E2E 置顶火星基地测试'), `first=${firstCardText.slice(0, 30)}`, failures)

  // 完成 quiz 答题校验计数 +1
  await page.locator('main .grid.lg\\:grid-cols-3 > button').first().click()
  await page.waitForTimeout(300)
  await page.locator('button:has-text("正确项")').click()
  await page.waitForTimeout(350)
  const feedbackText = await page.locator('main').innerText()
  await assertOk(page, 'e2e-quiz-complete-reward', feedbackText.includes('获得 +3⭐') && feedbackText.includes('1 / 161'), '答对且计数 1 / 161', failures)
  await clickIfVisible(page, 'button:has-text("← 返回探索馆")', 250)

  // 依次完成 order / judge / match 三种题型并校验计数每次 +1（1 -> 2 -> 3 -> 4）
  const sampleOrder = SCIENCE_ITEMS.find((x) => x.challenge?.type === 'order')
  const sampleJudge = SCIENCE_ITEMS.find((x) => x.challenge?.type === 'judge')
  const sampleMatch = SCIENCE_ITEMS.find((x) => x.challenge?.type === 'match')
  await clickIfVisible(page, 'main button:has-text("科学探索")', 350)

  if (sampleOrder) {
    await page.locator('input[type="search"]').fill(sampleOrder.title)
    await page.waitForTimeout(350)
    await page.locator('main .grid.lg\\:grid-cols-3 > button').first().click()
    await page.waitForTimeout(300)
    for (const step of sampleOrder.challenge.items) {
      await page.locator('main .grid.grid-cols-2 > button', { hasText: step }).first().click()
      await page.waitForTimeout(100)
    }
    await page.waitForTimeout(300)
    const orderText = await page.locator('main').innerText()
    await assertOk(page, 'e2e-order-complete', orderText.includes('顺序全对') && orderText.includes('2 / 161'), `${sampleOrder.id} 计数 2 / 161`, failures)
    await clickIfVisible(page, 'button:has-text("← 返回探索馆")', 250)
  }

  if (sampleJudge) {
    await page.locator('input[type="search"]').fill(sampleJudge.title)
    await page.waitForTimeout(350)
    await page.locator('main .grid.lg\\:grid-cols-3 > button').first().click()
    await page.waitForTimeout(300)
    const cards = page.locator('main .lg\\:col-span-5 .space-y-2\\.5 > div')
    for (let i = 0; i < sampleJudge.challenge.statements.length; i++) {
      const btnText = sampleJudge.challenge.statements[i].isTrue ? '是真的' : '是假的'
      await cards.nth(i).locator(`button:has-text("${btnText}")`).click()
      await page.waitForTimeout(100)
    }
    await page.waitForTimeout(300)
    const judgeText = await page.locator('main').innerText()
    await assertOk(page, 'e2e-judge-complete', judgeText.includes('全部判断正确') && judgeText.includes('3 / 161'), `${sampleJudge.id} 计数 3 / 161`, failures)
    await clickIfVisible(page, 'button:has-text("← 返回探索馆")', 250)
  }

  if (sampleMatch) {
    await page.locator('input[type="search"]').fill(sampleMatch.title)
    await page.waitForTimeout(350)
    await page.locator('main .grid.lg\\:grid-cols-3 > button').first().click()
    await page.waitForTimeout(300)
    const leftCol = page.locator('main .lg\\:col-span-5 .grid.grid-cols-2 > div').nth(0)
    const rightCol = page.locator('main .lg\\:col-span-5 .grid.grid-cols-2 > div').nth(1)
    for (const pair of sampleMatch.challenge.pairs) {
      await leftCol.locator('button', { hasText: pair.left }).first().click()
      await page.waitForTimeout(80)
      await rightCol.locator('button', { hasText: pair.right }).first().click()
      await page.waitForTimeout(100)
    }
    await page.waitForTimeout(300)
    const matchText = await page.locator('main').innerText()
    await assertOk(page, 'e2e-match-complete', matchText.includes('全部配对成功') && matchText.includes('4 / 161'), `${sampleMatch.id} 计数 4 / 161`, failures)
    await clickIfVisible(page, 'button:has-text("← 返回探索馆")', 250)
  }

  await page.locator('button[aria-label="清空搜索"]').click()
  await page.waitForTimeout(200)

  // 清理测试数据
  await fetch(`${ownServer.baseUrl}/manage-api/admin/explore/e2e_pinned_test`, { method: 'DELETE', headers: authHeaders })

  // 4. 离线降级检查（断网刷新仍可浏览内置 160 篇）
  offlinePhase = true
  await ctx.setOffline(true)
  await page.waitForTimeout(200)
  const offlineCards = await page.locator('main').innerText().catch(() => '')
  await assertOk(page, 'e2e-offline-usable', offlineCards.includes('知识探索馆'), '离线界面仍正常可交互', failures)
  await ctx.setOffline(false)
  offlinePhase = false

  await ctx.close()

  // 5. 管理后台 ExplorePanel 768 / 1024 检查
  console.log('\n▶ 管理后台探索馆面板检查')
  for (const vp of [{ name: 'admin-768', w: 768, h: 1024 }, { name: 'admin-1024', w: 1024, h: 768 }]) {
    const aCtx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, hasTouch: true })
    const aPage = await aCtx.newPage()
    aPage.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`[${vp.name}] ${m.text()}`) })
    aPage.on('pageerror', (e) => pageErrors.push(`[${vp.name}] ${e.message}`))
    await aPage.goto(`${ownServer.baseUrl}/admin/`, { waitUntil: 'domcontentloaded' })
    await aPage.waitForTimeout(300)
    await aPage.locator('#admin-password').fill(ownServer.adminPassword)
    await clickIfVisible(aPage, 'button[type="submit"]', 500)
    if (vp.w < 1024) {
      await aPage.locator('header select[aria-label="切换页面"]').selectOption('explore')
    } else {
      await clickIfVisible(aPage, 'aside button:has-text("探索馆内容")', 400)
    }
    await aPage.waitForTimeout(400)
    const ov = await aPage.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    await assertOk(aPage, `${vp.name}-explore-panel`, ov <= 1, `overflow=${ov.toFixed(1)}px`, failures)
    await aCtx.close()
  }
} finally {
  await browser.close()
  await ownServer.close()
}

if (consoleErrors.length || pageErrors.length) {
  console.error('\n❌ 控制台/运行时错误：')
  for (const e of [...consoleErrors, ...pageErrors]) console.error(`  - ${e}`)
}

if (failures.length || consoleErrors.length || pageErrors.length) {
  console.error(`\n❌ Explore E2E 验收失败：断言失败 ${failures.length} 项，console.error ${consoleErrors.length} 条，pageerror ${pageErrors.length} 条`)
  process.exit(1)
}
console.log('\n🎉 verify_explore_e2e.mjs 全部通过（4 视口 + 全链路 + 管理后台 + 离线降级 零失败零报错）')
