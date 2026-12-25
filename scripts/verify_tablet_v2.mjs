#!/usr/bin/env node
/**
 * 平板优先深度精修 V2 — 4 视口 Playwright 验收脚本（学生端 + 管理后台）
 *
 * 运行方式：
 *   npm run build:all
 *   npm run test:tablet:v2
 */
import { chromium } from 'playwright-core'
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createAppServer } from '../backend/server/index.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const failDir = path.resolve(__dirname, '../tmp/tablet-v2-failures')

const VIEWPORTS = [
  { name: 'ipad-portrait', width: 768, height: 1024, hasTouch: true, portrait: true, expectedVocabCols: 3 },
  { name: 'ipad-air-portrait', width: 820, height: 1180, hasTouch: true, portrait: true, expectedVocabCols: 3 },
  { name: 'ipad-landscape', width: 1024, height: 768, hasTouch: true, portrait: false, expectedVocabCols: 4 },
  { name: 'android-tablet-landscape', width: 1280, height: 800, hasTouch: true, portrait: false, expectedVocabCols: 5 },
]

const candidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  chromium.executablePath(),
].filter(Boolean)
const executablePath = candidates.find((p) => existsSync(p))
if (!executablePath) {
  console.error('未找到本机 Chrome/Edge，可设置 CHROME_PATH 后重试')
  process.exit(1)
}

async function startLocalServer() {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'xiaobu-tablet-v2-'))
  const adminPassword = 'tablet-v2-password-2026'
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

async function recordCheck(page, label, ok, msg, failures) {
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

async function checkOverflowAndTouch(page, label, failures, { checkTouch = true } = {}) {
  const res = await page.evaluate(({ checkTouch }) => {
    const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth
    const smallBtns = []
    if (checkTouch) {
      const coarse = window.matchMedia('(pointer: coarse)').matches
      for (const el of document.querySelectorAll('.tablet-touch-btn, .admin-touch-btn')) {
        if (el.disabled || el.offsetParent === null) continue
        const r = el.getBoundingClientRect()
        if (r.width === 0 || r.height === 0) continue
        if (r.height < 43.5 || r.width < 43.5) {
          smallBtns.push(`"${el.textContent?.trim() || el.getAttribute('aria-label') || el.title}" ${Math.round(r.width)}x${Math.round(r.height)} (coarse=${coarse})`)
        }
      }
    }
    return { overflow, smallBtns }
  }, { checkTouch })
  const problems = []
  if (res.overflow > 1) problems.push(`横向溢出 ${res.overflow.toFixed(1)}px`)
  if (res.smallBtns.length) problems.push(`热区<44px: ${res.smallBtns.slice(0, 5).join(', ')}`)
  await recordCheck(page, label, problems.length === 0, problems.join(' | ') || `overflow=${res.overflow.toFixed(1)}px`, failures)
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

const ownServer = await startLocalServer()
const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--no-sandbox'],
})

const failures = []
const consoleErrors = []
const pageErrors = []

try {
  for (const vp of VIEWPORTS) {
    console.log(`\n▶ 视口 ${vp.name} (${vp.width}×${vp.height}, hasTouch=${vp.hasTouch})`)
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      hasTouch: vp.hasTouch,
    })
    const page = await context.newPage()
    // 强制在 headless Chromium 中匹配 (pointer: coarse) 以真实检验平板触控热区媒体查询
    const cdp = await context.newCDPSession(page)
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
    await page.addInitScript(() => {
      // 保留真实浏览器能力检测，仅日志观测
    })

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(`[${vp.name}] ${msg.text()}`)
    })
    page.on('pageerror', (err) => pageErrors.push(`[${vp.name}] ${err.message}`))

    // ---- 1. 学生端：AuthView -> OnboardingView -> 主界面 ----
    await page.goto(`${ownServer.baseUrl}/`, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(400)
    await checkOverflowAndTouch(page, `${vp.name}-student-auth`, failures)

    if (await clickIfVisible(page, 'button:has-text("一键游客体验")', 400)) {
      await checkOverflowAndTouch(page, `${vp.name}-student-onboarding`, failures)
      await clickIfVisible(page, 'button:has-text("开启学习之旅"), button:has-text("开始学习"), button:has-text("开启")', 400)
    }

    // DailyHub
    await checkOverflowAndTouch(page, `${vp.name}-student-dailyhub`, failures)

    // 拦截单词图卡数据分片，真实校验 loading 骨架列数 === 正式网格列数
    let releaseVocab = null
    const vocabBlocked = new Promise((resolve) => {
      releaseVocab = resolve
    })
    let vocabSeen = false
    await page.route('**/assets/data-english-vocab-*.js', async (route) => {
      vocabSeen = true
      await vocabBlocked
      await route.continue()
    })

    await clickIfVisible(page, 'nav button:has-text("学科")', 350)
    await checkOverflowAndTouch(page, `${vp.name}-student-studyhub`, failures)
    await clickIfVisible(page, 'button:has-text("英语")', 450)
    await page.waitForSelector('button:has-text("单词图卡")', { timeout: 5000 })
    await clickIfVisible(page, 'button:has-text("单词图卡")', 200)
    await page.waitForSelector('main .grid.xl\\:grid-cols-5', { timeout: 5000 })

    const skelCols = await page.evaluate(() => {
      const el = [...document.querySelectorAll('main .grid')].find((g) => g.className.includes('xl:grid-cols-5'))
      return el ? getComputedStyle(el).gridTemplateColumns.trim().split(/\s+/).filter(Boolean).length : -1
    })
    releaseVocab()
    await page.waitForTimeout(600)
    await page.unroute('**/assets/data-english-vocab-*.js')
    await page.waitForSelector('main .grid.xl\\:grid-cols-5', { timeout: 5000 })

    const loadedCols = await page.evaluate(() => {
      const el = [...document.querySelectorAll('main .grid')].find((g) => g.className.includes('xl:grid-cols-5'))
      return el ? getComputedStyle(el).gridTemplateColumns.trim().split(/\s+/).filter(Boolean).length : -1
    })
    await recordCheck(
      page,
      `${vp.name}-vocab-skeleton-vs-loaded`,
      skelCols === loadedCols && loadedCols === vp.expectedVocabCols,
      `vocabSeen=${vocabSeen} skeleton=${skelCols} loaded=${loadedCols} expected=${vp.expectedVocabCols}`,
      failures,
    )
    await checkOverflowAndTouch(page, `${vp.name}-student-vocab`, failures)

    // 英语日常句型（竖屏 768 单列、横屏双列）
    await clickIfVisible(page, 'button:has-text("日常句型")', 450)
    await checkOverflowAndTouch(page, `${vp.name}-student-dialog`, failures)

    // 课程冒险
    await clickIfVisible(page, 'nav button:has-text("冒险")', 350)
    await checkOverflowAndTouch(page, `${vp.name}-student-challenge`, failures)

    // 成长勋章（768 为 4 列，1024+ 为 6 列）
    await clickIfVisible(page, 'nav button:has-text("成长")', 350)
    const badgeCols = await page.evaluate(() => {
      const el = [...document.querySelectorAll('main .grid')].find((g) => g.className.includes('lg:grid-cols-6'))
      return el ? getComputedStyle(el).gridTemplateColumns.trim().split(/\s+/).filter(Boolean).length : -1
    })
    const expectedBadgeCols = vp.portrait ? 4 : 6
    await recordCheck(
      page,
      `${vp.name}-growth-badge-cols`,
      badgeCols === expectedBadgeCols,
      `cols=${badgeCols} expected=${expectedBadgeCols}`,
      failures,
    )
    await checkOverflowAndTouch(page, `${vp.name}-student-growth`, failures)

    // 宝库 -> 专注时刻
    await clickIfVisible(page, 'nav button:has-text("宝库")', 350)
    await clickIfVisible(page, 'main button:has-text("专注")', 400)
    await checkOverflowAndTouch(page, `${vp.name}-student-focus`, failures)

    if (!vp.portrait) {
      const focusRes = await page.evaluate(() => {
        const focusSection = [...document.querySelectorAll('main section')].find((s) => s.className.includes('lg:grid-cols-12'))
        const timerCard = focusSection?.querySelector(':scope > div:nth-child(1)')
        const rightCol = focusSection?.querySelector(':scope > div:nth-child(2)')
        const hasSelect = focusSection ? focusSection.querySelectorAll('select').length : -1
        const tr = timerCard?.getBoundingClientRect()
        const rr = rightCol?.getBoundingClientRect()
        return {
          dx: tr && rr ? rr.x - tr.x : 0,
          hasSelect,
        }
      })
      await recordCheck(
        page,
        `${vp.name}-focus-landscape-2col-no-select`,
        focusRes.dx > 200 && focusRes.hasSelect === 0,
        `dx=${Math.round(focusRes.dx)}px hasSelect=${focusRes.hasSelect}`,
        failures,
      )
    }

    // ---- 2. 管理后台 ----
    await page.goto(`${ownServer.baseUrl}/admin/`, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(350)
    const pwd = page.locator('#admin-password')
    if (await pwd.isVisible().catch(() => false)) {
      await pwd.fill(ownServer.adminPassword)
      await clickIfVisible(page, 'button[type="submit"]', 550)
    }
    await page.waitForTimeout(400)

    const asideVisible = await page.locator('aside').first().isVisible().catch(() => false)
    const asideW = asideVisible ? (await page.locator('aside').first().boundingBox())?.width || 0 : 0
    const mainW = (await page.locator('main').first().boundingBox())?.width || 0
    if (vp.portrait) {
      await recordCheck(
        page,
        `${vp.name}-admin-sidebar-collapsed`,
        !asideVisible && mainW >= 720,
        `asideVisible=${asideVisible} mainW=${Math.round(mainW)}px`,
        failures,
      )
      // 测试汉堡菜单抽屉开关
      await clickIfVisible(page, 'button[aria-label="打开导航菜单"]', 250)
      const opened = await page.locator('aside').first().isVisible().catch(() => false)
      await clickIfVisible(page, 'button[aria-label="关闭导航菜单"]', 200)
      const closed = !(await page.locator('aside').first().isVisible().catch(() => false))
      await recordCheck(page, `${vp.name}-admin-drawer-toggle`, opened && closed, `opened=${opened} closed=${closed}`, failures)
    } else {
      await recordCheck(
        page,
        `${vp.name}-admin-sidebar-expanded`,
        asideVisible && asideW >= 236 && asideW <= 260,
        `asideVisible=${asideVisible} asideW=${Math.round(asideW)}px`,
        failures,
      )
    }

    await checkOverflowAndTouch(page, `${vp.name}-admin-overview`, failures)

    // 切换内容流水线、音频中心、导入导出与日志
    const navItems = [
      { key: 'pipeline', label: '内容流水线' },
      { key: 'audio', label: '音频中心' },
      { key: 'data', label: '导入导出与日志' },
    ]
    for (const item of navItems) {
      if (vp.portrait) {
        await page.locator('header select[aria-label="切换页面"]').selectOption(item.key)
        await page.waitForTimeout(450)
      } else {
        await clickIfVisible(page, `aside button:has-text("${item.label}")`, 450)
      }
      await checkOverflowAndTouch(page, `${vp.name}-admin-${item.key}`, failures)
    }

    await context.close()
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
  console.error(`\n❌ V2 平板验收失败：断言失败 ${failures.length} 项，console.error ${consoleErrors.length} 条，pageerror ${pageErrors.length} 条`)
  process.exit(1)
}

console.log('\n🎉 verify_tablet_v2.mjs 全部通过（4 视口 × 学生端/管理后台 零失败、零报错、零溢出）')
