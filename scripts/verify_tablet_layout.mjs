#!/usr/bin/env node
/**
 * 平板优先（Tablet-First）4 视口全自动巡检脚本（T7）
 *
 * 运行方式：
 *   npm run build
 *   npm run test:tablet
 */
import { chromium } from 'playwright-core'
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createAppServer } from '../backend/server/index.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const failDir = path.resolve(__dirname, '../tmp/tablet-failures')

const candidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean)
const executablePath = candidates.find((p) => existsSync(p))
if (!executablePath) {
  console.error('未找到本机 Chrome/Edge，可设置 CHROME_PATH 后重试')
  process.exit(1)
}

async function startLocalServer() {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'xiaobu-tablet-'))
  const app = createAppServer({ dataDir: tmpDir, adminPassword: 'tablet-test-password-2026' })
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve))
  const { port } = app.server.address()
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    async close() {
      await new Promise((resolve) => app.server.close(resolve))
      rmSync(tmpDir, { recursive: true, force: true })
    },
  }
}

async function assertEval(page, label, fn, failures, arg) {
  const res = await page.evaluate(fn, arg)
  if (!res.ok) {
    mkdirSync(failDir, { recursive: true })
    const shot = path.join(failDir, `${label.replace(/[^a-zA-Z0-9_-]/g, '_')}.png`)
    await page.screenshot({ path: shot, fullPage: false }).catch(() => {})
    failures.push(`${label}: ${res.msg} (shot: ${shot})`)
    console.error(`  ❌ ${label}: ${res.msg}`)
  } else {
    console.log(`  ✅ ${label}${res.msg ? ` (${res.msg})` : ''}`)
  }
}

async function clickIfVisible(page, selector, waitMs = 350) {
  const loc = page.locator(selector).first()
  if (await loc.isVisible().catch(() => false)) {
    await loc.click()
    await page.waitForTimeout(waitMs)
    return true
  }
  return false
}

async function enterGuest(page, baseUrl) {
  await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(450)
  if (await clickIfVisible(page, 'button:has-text("一键游客体验")', 450)) {
    if (await page.locator('button:has-text("开始学习")').first().isVisible().catch(() => false)) {
      await clickIfVisible(page, 'button:has-text("开始学习")', 400)
    } else if (await page.locator('button:has-text("开启")').first().isVisible().catch(() => false)) {
      await clickIfVisible(page, 'button:has-text("开启")', 400)
    }
  }
  await page.waitForTimeout(350)
}

function checkNoOverflowAndNoSqueeze(expectedSingleCol) {
  const docOverflow = document.documentElement.scrollWidth - window.innerWidth
  const problems = []
  if (docOverflow > 1.5) problems.push(`横向溢出 ${docOverflow.toFixed(1)}px`)
  for (const btn of document.querySelectorAll('.overflow-x-auto.no-scrollbar button')) {
    if (btn.offsetParent === null) continue
    if (btn.scrollWidth > btn.clientWidth + 1.5) {
      problems.push(`胶囊文字溢出按钮「${btn.textContent?.trim()}」scrollW=${btn.scrollWidth} > clientW=${btn.clientWidth}`)
    }
  }
  if (expectedSingleCol) {
    const grids = [...document.querySelectorAll('main .grid.grid-cols-1.lg\\:grid-cols-2')]
    for (const g of grids) {
      if (g.offsetParent === null) continue
      const cols = getComputedStyle(g).gridTemplateColumns.trim().split(/\s+/).filter(Boolean).length
      if (cols > 1) problems.push(`768px 竖屏仍拆为 ${cols} 列（应单栏防 308px 挤压）`)
    }
  }
  return { ok: problems.length === 0, msg: problems.join(' | ') || `overflow=${docOverflow.toFixed(1)}px` }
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

function attachErrors(page, tag) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(`[${tag}] ${msg.text()}`)
  })
  page.on('pageerror', (err) => pageErrors.push(`[${tag}] ${err.message}`))
}

try {
  // ==================== 1. iPad 竖屏 768×1024 ====================
  console.log('\n▶ 视口 ipad-portrait (768×1024)')
  {
    const ctx = await browser.newContext({ viewport: { width: 768, height: 1024 } })
    const page = await ctx.newPage()
    attachErrors(page, '768x1024')
    await enterGuest(page, ownServer.baseUrl)

    await clickIfVisible(page, 'nav button:has-text("学科")', 350)
    await clickIfVisible(page, 'button:has-text("语文")', 350)
    for (const step of ['写', '练', '认', '拼']) {
      await clickIfVisible(page, `main button:has-text("${step}")`, 450)
      await assertEval(page, `768-chinese-${step}`, checkNoOverflowAndNoSqueeze, failures, true)
    }

    await clickIfVisible(page, 'main button:has-text("练")', 400)
    await assertEval(page, '768-chinese-dictation-below-copy', () => {
      const spans = [...document.querySelectorAll('span')].filter((s) => s.textContent?.trim() === '下方' || s.textContent?.trim() === '右侧')
      const visible = spans.filter((s) => s.offsetParent !== null).map((s) => s.textContent.trim())
      return visible.includes('下方') && !visible.includes('右侧')
        ? { ok: true, msg: '正确显示「下方」' }
        : { ok: false, msg: `期望仅显示「下方」，实际=${visible.join(',')}` }
    }, failures)
    await page.evaluate(() => {
      const track = [...document.querySelectorAll('.overflow-x-auto.no-scrollbar')].find((el) => el.textContent?.includes('第一单元'))
      const btns = track ? [...track.querySelectorAll('button')] : []
      btns[btns.length - 1]?.click()
    })
    await page.waitForTimeout(900)
    await assertEval(page, '768-chinese-dictation-pill-visible', () => {
      const track = [...document.querySelectorAll('.overflow-x-auto.no-scrollbar')].find((el) => el.textContent?.includes('第一单元'))
      const active = track?.querySelector('[data-pill-active="true"]')
      if (!track || !active) return { ok: false, msg: '未找到听写单元胶囊或激活项' }
      const tr = track.getBoundingClientRect()
      const ar = active.getBoundingClientRect()
      const inside = ar.left >= tr.left - 2 && ar.right <= tr.right + 2
      return { ok: inside, msg: inside ? `激活「${active.textContent?.trim()}」完整可见` : `被裁断 active=[${ar.left.toFixed(1)},${ar.right.toFixed(1)}] track=[${tr.left.toFixed(1)},${tr.right.toFixed(1)}]` }
    }, failures)

    await clickIfVisible(page, 'button:has-text("数学")', 350)
    for (const sub of ['口算', '钟表', '小店', '教具箱', '互动卷']) {
      await clickIfVisible(page, `button:has-text("${sub}")`, 400)
      await assertEval(page, `768-math-${sub}`, checkNoOverflowAndNoSqueeze, failures, true)
    }

    await clickIfVisible(page, 'button:has-text("英语")', 350)
    await clickIfVisible(page, 'button:has-text("听音选图")', 400)
    await assertEval(page, '768-english-listen', checkNoOverflowAndNoSqueeze, failures, true)

    await clickIfVisible(page, 'nav button:has-text("宝库")', 350)
    await assertEval(page, '768-vault', checkNoOverflowAndNoSqueeze, failures, true)

    await ctx.close()
  }

  // ==================== 2. iPad Air 竖屏 820×1180 ====================
  console.log('\n▶ 视口 ipad-air-portrait (820×1180)')
  {
    const ctx = await browser.newContext({ viewport: { width: 820, height: 1180 } })
    const page = await ctx.newPage()
    attachErrors(page, '820x1180')
    await enterGuest(page, ownServer.baseUrl)

    await clickIfVisible(page, 'nav button:has-text("学科")', 350)
    await clickIfVisible(page, 'button:has-text("语文")', 350)
    await clickIfVisible(page, 'main button:has-text("写")', 500)
    await assertEval(page, '820-hanzi-canvas-size', () => {
      const box = document.querySelector('.tianzige')
      if (!box) return { ok: false, msg: '未找到 .tianzige 画布' }
      const r = box.getBoundingClientRect()
      const overflow = document.documentElement.scrollWidth - window.innerWidth
      return {
        ok: r.width >= 240 && overflow <= 1.5,
        msg: `tianzige=${Math.round(r.width)}x${Math.round(r.height)} overflow=${overflow.toFixed(1)}px`,
      }
    }, failures)

    await clickIfVisible(page, 'button:has-text("英语")', 400)
    await clickIfVisible(page, 'button:has-text("单词图卡")', 700)
    await assertEval(page, '820-vocab-grid-3cols', () => {
      const grid = [...document.querySelectorAll('main .grid')].find((el) => el.className.includes('xl:grid-cols-5'))
      if (!grid) return { ok: false, msg: '未找到单词图卡网格' }
      const cols = getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).filter(Boolean).length
      const overflow = document.documentElement.scrollWidth - window.innerWidth
      return { ok: cols === 3 && overflow <= 1.5, msg: `cols=${cols} overflow=${overflow.toFixed(1)}px` }
    }, failures)

    await ctx.close()
  }

  // ==================== 3. iPad 横屏 1024×768 ====================
  console.log('\n▶ 视口 ipad-landscape (1024×768)')
  {
    const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } })
    const page = await ctx.newPage()
    attachErrors(page, '1024x768')
    await enterGuest(page, ownServer.baseUrl)

    await assertEval(page, '1024-nav-6-visible-no-clip', () => {
      const navBtns = [...document.querySelectorAll('nav button')]
      const problems = []
      if (navBtns.length !== 6) problems.push(`导航按钮数应为 6，实际 ${navBtns.length}`)
      for (const b of navBtns) {
        const r = b.getBoundingClientRect()
        if (r.bottom > window.innerHeight + 1.5) problems.push(`「${b.textContent?.trim()}」bottom=${r.bottom.toFixed(1)} > 768`)
      }
      const header = document.querySelector('header')
      const hRect = header ? header.getBoundingClientRect() : { height: 0 }
      if (hRect.height > 60) problems.push(`AppHeader 过高 height=${hRect.height.toFixed(1)}px`)
      return { ok: problems.length === 0, msg: problems.join(' | ') || `6 导航全可见 header=${hRect.height.toFixed(0)}px` }
    }, failures)

    await clickIfVisible(page, 'nav button:has-text("学科")', 350)
    await clickIfVisible(page, 'button:has-text("语文")', 350)
    await clickIfVisible(page, 'main button:has-text("练")', 400)
    await assertEval(page, '1024-dictation-right-copy', () => {
      const spans = [...document.querySelectorAll('span')].filter((s) => s.textContent?.trim() === '下方' || s.textContent?.trim() === '右侧')
      const visible = spans.filter((s) => s.offsetParent !== null).map((s) => s.textContent.trim())
      return visible.includes('右侧') && !visible.includes('下方')
        ? { ok: true, msg: '1024px 正确显示「右侧」' }
        : { ok: false, msg: `期望仅显示「右侧」，实际=${visible.join(',')}` }
    }, failures)

    // 数学冲刺一屏零滚动
    await clickIfVisible(page, 'button:has-text("数学")', 350)
    await clickIfVisible(page, 'button:has-text("冲刺")', 450)
    await clickIfVisible(page, 'button:has-text("开始 60 秒挑战")', 400)
    await assertEval(page, '1024-math-sprint-one-screen', () => {
      const card = document.querySelector('.tablet-compact-card')
      const main = document.querySelector('#main-content')
      const r = card?.getBoundingClientRect()
      const overflow = document.documentElement.scrollWidth - window.innerWidth
      const mOverflow = main ? main.scrollHeight - main.clientHeight : 0
      const ok = Boolean(r) && r.bottom <= 768 + 2 && overflow <= 1.5
      return { ok, msg: r ? `cardBottom=${r.bottom.toFixed(0)} mainScrollExtra=${mOverflow} overflow=${overflow.toFixed(1)}` : '未找到冲刺卡片' }
    }, failures)

    // 数学教具箱 +/- 步进器 + inputmode="numeric"
    await clickIfVisible(page, 'button:has-text("教具箱")', 400)
    await clickIfVisible(page, 'button:has-text("凑十法")', 300)
    await assertEval(page, '1024-math-sandbox-inputmode', () => {
      const inputs = [...document.querySelectorAll('main input[type="number"]')]
      const missing = inputs.filter((el) => el.getAttribute('inputmode') !== 'numeric').length
      return { ok: inputs.length >= 2 && missing === 0, msg: `inputs=${inputs.length} missingInputmode=${missing}` }
    }, failures)

    // 英语听音选图 & 字母拼词一屏可见
    await clickIfVisible(page, 'button:has-text("英语")', 400)
    await clickIfVisible(page, 'button:has-text("听音选图")', 450)
    await assertEval(page, '1024-english-listen-one-screen', () => {
      const section = [...document.querySelectorAll('main .grid.grid-cols-1.lg\\:grid-cols-2')].find((el) => el.offsetParent !== null)
      const r = section?.getBoundingClientRect()
      const overflow = document.documentElement.scrollWidth - window.innerWidth
      return {
        ok: Boolean(r) && r.bottom <= 768 + 2 && overflow <= 1.5,
        msg: r ? `listenBottom=${r.bottom.toFixed(0)} overflow=${overflow.toFixed(1)}` : '未找到听音选图双栏',
      }
    }, failures)

    await clickIfVisible(page, 'button:has-text("字母拼词")', 450)
    await assertEval(page, '1024-english-spell-one-screen', () => {
      const card = [...document.querySelectorAll('.tablet-compact-card')].find((el) => el.offsetParent !== null)
      const r = card?.getBoundingClientRect()
      const overflow = document.documentElement.scrollWidth - window.innerWidth
      return {
        ok: Boolean(r) && r.bottom <= 768 + 2 && overflow <= 1.5,
        msg: r ? `spellBottom=${r.bottom.toFixed(0)} width=${r.width.toFixed(0)} overflow=${overflow.toFixed(1)}` : '未找到拼词卡片',
      }
    }, failures)

    await ctx.close()
  }

  // ==================== 4. 安卓平板横屏 1280×800 ====================
  console.log('\n▶ 视口 android-tablet-landscape (1280×800)')
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
    const page = await ctx.newPage()
    attachErrors(page, '1280x800')
    await enterGuest(page, ownServer.baseUrl)

    await clickIfVisible(page, 'nav button:has-text("学科")', 350)
    await clickIfVisible(page, 'button:has-text("英语")', 350)
    await clickIfVisible(page, 'button:has-text("字母拼词")', 450)
    await assertEval(page, '1280-spell-wide-card-not-max-w-xl', () => {
      const card = [...document.querySelectorAll('.tablet-compact-card')].find((el) => el.offsetParent !== null)
      const r = card?.getBoundingClientRect()
      const overflow = document.documentElement.scrollWidth - window.innerWidth
      return {
        ok: Boolean(r) && r.width >= 680 && overflow <= 1.5,
        msg: r ? `spellCardWidth=${r.width.toFixed(0)}px overflow=${overflow.toFixed(1)}px` : '未找到拼词卡片',
      }
    }, failures)

    await clickIfVisible(page, 'button:has-text("单词图卡")', 700)
    await assertEval(page, '1280-vocab-grid-5cols', () => {
      const grid = [...document.querySelectorAll('main .grid')].find((el) => el.className.includes('xl:grid-cols-5'))
      if (!grid) return { ok: false, msg: '未找到单词图卡网格' }
      const cols = getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).filter(Boolean).length
      const overflow = document.documentElement.scrollWidth - window.innerWidth
      return { ok: cols === 5 && overflow <= 1.5, msg: `cols=${cols} overflow=${overflow.toFixed(1)}px` }
    }, failures)

    await clickIfVisible(page, 'button:has-text("数学")', 350)
    await clickIfVisible(page, 'button:has-text("冲刺")', 400)
    await assertEval(page, '1280-sprint-wide-card-and-touch-btn', () => {
      const card = [...document.querySelectorAll('.tablet-compact-card')].find((el) => el.offsetParent !== null)
      const startBtn = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('开始 60 秒挑战'))
      const navBtns = [...document.querySelectorAll('nav button')]
      const minNavH = Math.min(...navBtns.map((b) => b.getBoundingClientRect().height))
      const r = card?.getBoundingClientRect()
      const sH = startBtn ? startBtn.getBoundingClientRect().height : 0
      const overflow = document.documentElement.scrollWidth - window.innerWidth
      return {
        ok: Boolean(r) && r.width >= 680 && sH >= 40 && minNavH >= 40 && overflow <= 1.5,
        msg: `cardW=${r?.width.toFixed(0)} startBtnH=${sH.toFixed(0)} minNavH=${minNavH.toFixed(0)} overflow=${overflow.toFixed(1)}`,
      }
    }, failures)

    await ctx.close()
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
  console.error(`\n❌ 平板巡检失败：断言失败 ${failures.length} 项，console.error ${consoleErrors.length} 条，pageerror ${pageErrors.length} 条`)
  process.exit(1)
}

console.log('\n🎉 verify_tablet_layout.mjs 全部通过（4 平板视口零失败、零报错、零挤压、零溢出）')
