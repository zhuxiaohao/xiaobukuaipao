#!/usr/bin/env node
/**
 * 横向胶囊 ScrollPillBar 与三页移动端精修自动化验收脚本（T6）
 *
 * 运行方式：
 *   npm run build
 *   node scripts/test_responsive_pills.mjs
 */
import { chromium } from 'playwright-core'
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createAppServer } from '../backend/server/index.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const failDir = path.resolve(__dirname, '../tmp/pills-failures')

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
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'xiaobu-pills-'))
  const app = createAppServer({ dataDir: tmpDir, adminPassword: 'pills-test-password-2026' })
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

async function waitAndAssert(page, label, fn, failures) {
  const res = await page.evaluate(fn)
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

async function clickIfVisible(page, selector, waitMs = 300) {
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

/** 验证指定 ScrollPillBar 点击最后一项（或匹配文案项）后完整可见、无右侧遮罩盖字、无页面垂直跳动 */
async function checkPillBarScroll(page, label, { trackMatchText, clickLast = false, clickText = '', expectRightFadeHidden = true }, failures) {
  const before = await page.evaluate(({ trackMatchText, clickLast, clickText }) => {
    const tracks = [...document.querySelectorAll('.overflow-x-auto.no-scrollbar')]
    const track = tracks.find((el) => el.textContent && el.textContent.includes(trackMatchText))
    if (!track) return { found: false, msg: `未找到包含「${trackMatchText}」的胶囊栏` }
    track.scrollIntoView({ block: 'center', behavior: 'instant' })
    const btns = [...track.querySelectorAll('button')]
    const target = clickLast ? btns[btns.length - 1] : btns.find((b) => b.textContent?.includes(clickText))
    if (!target) return { found: false, msg: `未找到目标按钮（last=${clickLast}, text=${clickText}）` }
    const scrollYBefore = window.scrollY
    const targetLabel = target.textContent?.trim()
    target.click()
    return { found: true, scrollYBefore, targetLabel }
  }, { trackMatchText, clickLast, clickText })

  if (!before.found) {
    failures.push(`${label}: ${before.msg}`)
    console.error(`  ❌ ${label}: ${before.msg}`)
    return
  }

  await page.waitForTimeout(1100)

  const check = await page.evaluate(({ trackMatchText, scrollYBefore, expectRightFadeHidden }) => {
    const tracks = [...document.querySelectorAll('.overflow-x-auto.no-scrollbar')]
    const track = tracks.find((el) => el.textContent && el.textContent.includes(trackMatchText))
    if (!track) return { ok: false, msg: '点击后胶囊栏消失' }
    const active = track.querySelector('[data-pill-active="true"]')
    if (!active) return { ok: false, msg: '未找到 [data-pill-active="true"] 激活项' }
    const tr = track.getBoundingClientRect()
    const ar = active.getBoundingClientRect()
    const inside = ar.left >= tr.left - 2 && ar.right <= tr.right + 2
    const wrapper = track.parentElement
    const rightMask = wrapper?.querySelector(':scope > div.right-0')
    const rightOpacity = rightMask ? getComputedStyle(rightMask).opacity : 'none'
    const docOverflow = document.documentElement.scrollWidth - window.innerWidth
    const scrollYDelta = Math.abs(window.scrollY - scrollYBefore)
    const problems = []
    if (!inside) problems.push(`激活项未完整落入可视区 active=[${ar.left.toFixed(1)},${ar.right.toFixed(1)}] track=[${tr.left.toFixed(1)},${tr.right.toFixed(1)}]`)
    if (expectRightFadeHidden && rightOpacity !== '0' && rightOpacity !== 'none') {
      problems.push(`右侧渐隐遮罩未隐藏 opacity=${rightOpacity}`)
    }
    if (docOverflow > 1) problems.push(`页面横向溢出 ${docOverflow.toFixed(1)}px`)
    if (scrollYDelta >= 4 && document.documentElement.scrollHeight > window.innerHeight + 10) {
      problems.push(`页面发生垂直跳动 ΔscrollY=${scrollYDelta.toFixed(1)}px`)
    }
    return {
      ok: problems.length === 0,
      msg: problems.length
        ? problems.join(' | ')
        : `激活「${active.textContent?.trim()}」scrollLeft=${Math.round(track.scrollLeft)} rightFade=${rightOpacity} Δy=${scrollYDelta.toFixed(1)}`,
    }
  }, { trackMatchText, scrollYBefore: before.scrollYBefore, expectRightFadeHidden })

  if (!check.ok) {
    mkdirSync(failDir, { recursive: true })
    const shot = path.join(failDir, `${label.replace(/[^a-zA-Z0-9_-]/g, '_')}.png`)
    await page.screenshot({ path: shot, fullPage: false }).catch(() => {})
    failures.push(`${label}: ${check.msg} (shot: ${shot})`)
    console.error(`  ❌ ${label}: ${check.msg}`)
  } else {
    console.log(`  ✅ ${label} (${check.msg})`)
  }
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
  // ==================== 1. 手机竖屏 375×812 ====================
  console.log('\n▶ 视口 mobile-375 (375×812)')
  const ctx375 = await browser.newContext({ viewport: { width: 375, height: 812 } })
  const page = await ctx375.newPage()
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(`[375] ${msg.text()}`)
  })
  page.on('pageerror', (err) => pageErrors.push(`[375] ${err.message}`))

  await enterGuest(page, ownServer.baseUrl)

  // --- 语文 -> 5 练（听写）---
  await clickIfVisible(page, 'nav button:has-text("学科")', 350)
  await clickIfVisible(page, 'button:has-text("语文")', 350)
  await clickIfVisible(page, 'button:has-text("练")', 450)

  await checkPillBarScroll(
    page,
    '375-chinese-dictation-last-unit',
    { trackMatchText: '第一单元', clickLast: true, expectRightFadeHidden: true },
    failures,
  )

  await waitAndAssert(page, '375-chinese-dictation-copy-and-controls', () => {
    const bodyText = document.body.innerText
    const problems = []
    if (!bodyText.includes('间隔')) problems.push('未找到「间隔」前缀标签')
    const spans = [...document.querySelectorAll('span')].filter((s) => s.textContent?.trim() === '下方' || s.textContent?.trim() === '右侧')
    const visibleTexts = spans.filter((s) => s.offsetParent !== null).map((s) => s.textContent.trim())
    if (!visibleTexts.includes('下方')) problems.push('375px 下未显示「下方」')
    if (visibleTexts.includes('右侧')) problems.push('375px 下误显示「右侧」')
    const btns = ['上词', '开始报', '下词'].map((lbl) =>
      [...document.querySelectorAll('button')].find((b) => b.textContent?.includes(lbl)),
    )
    if (btns.some((b) => !b)) {
      problems.push('缺少上词/开始报/下词按钮')
    } else {
      const centers = btns.map((b) => {
        const r = b.getBoundingClientRect()
        return r.top + r.height / 2
      })
      const spread = Math.max(...centers) - Math.min(...centers)
      if (spread > 3) problems.push(`三按钮未处于同一行 centerY spread=${spread.toFixed(1)}px`)
      const parent = btns[0].parentElement
      if (!parent?.className.includes('grid-cols-4')) {
        problems.push(`操作条容器未改为 grid-cols-4: ${parent?.className}`)
      }
    }
    return { ok: problems.length === 0, msg: problems.join(' | ') || '间隔标签+下方文案+单行三按钮全部通过' }
  }, failures)

  // --- 语文 -> 6 拓（语文趣味）抽检 ---
  await clickIfVisible(page, 'button:has-text("拓")', 450)
  await checkPillBarScroll(
    page,
    '375-chinese-fun-similar-char',
    { trackMatchText: '反义词', clickText: '形近字', expectRightFadeHidden: true },
    failures,
  )

  // --- 英语 -> 日常句型 ---
  await clickIfVisible(page, 'button:has-text("英语")', 400)
  await checkPillBarScroll(
    page,
    '375-english-tab-dialog',
    { trackMatchText: '单词图卡', clickText: '日常句型', expectRightFadeHidden: true },
    failures,
  )
  await page.waitForTimeout(350)

  await waitAndAssert(page, '375-english-dialog-chevron-hint', () => {
    const tracks = [...document.querySelectorAll('.overflow-x-auto.no-scrollbar')]
    const sceneTrack = tracks.find((el) => el.textContent?.includes('问候与介绍'))
    if (!sceneTrack) return { ok: false, msg: '未找到 12 场景胶囊栏' }
    const canScroll = sceneTrack.scrollWidth > sceneTrack.clientWidth + 4
    const chevron = sceneTrack.parentElement?.querySelector('span')
    const rightMask = sceneTrack.parentElement?.querySelector(':scope > div.right-0')
    const opacity = rightMask ? getComputedStyle(rightMask).opacity : 'none'
    if (canScroll && (!chevron?.textContent?.includes('›') || opacity !== '1')) {
      return { ok: false, msg: `可右滑但未显示右箭头或渐隐 chevron=${chevron?.textContent} opacity=${opacity}` }
    }
    return { ok: true, msg: `canScroll=${canScroll} opacity=${opacity}` }
  }, failures)

  await checkPillBarScroll(
    page,
    '375-english-dialog-last-scene',
    { trackMatchText: '问候与介绍', clickLast: true, expectRightFadeHidden: true },
    failures,
  )

  await waitAndAssert(page, '375-english-dialog-collapse-pairs', () => {
    const pairBtns = [...document.querySelectorAll('button')].filter((b) => b.textContent?.includes('扮演 B 角跟读'))
    const expandBtn = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('展开全部'))
    if (pairBtns.length !== 2) return { ok: false, msg: `默认情景对话应为 2 组，实际 ${pairBtns.length} 组` }
    if (!expandBtn) return { ok: false, msg: '未找到「展开全部」折叠按钮' }
    return { ok: true, msg: `默认 2 组，存在「${expandBtn.textContent?.trim()}」` }
  }, failures)

  await clickIfVisible(page, 'button:has-text("展开全部")', 250)
  await waitAndAssert(page, '375-english-dialog-expand-pairs', () => {
    const pairBtns = [...document.querySelectorAll('button')].filter((b) => b.textContent?.includes('扮演 B 角跟读'))
    const collapseBtn = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('收起部分对话'))
    if (pairBtns.length <= 2) return { ok: false, msg: `展开后情景对话应 > 2 组，实际 ${pairBtns.length} 组` }
    if (!collapseBtn) return { ok: false, msg: '未找到「收起部分对话」按钮' }
    return { ok: true, msg: `展开后 ${pairBtns.length} 组` }
  }, failures)

  // --- 英语 -> 单词图卡 抽检（切到最后一个主题）---
  await checkPillBarScroll(
    page,
    '375-english-tab-vocab',
    { trackMatchText: '单词图卡', clickText: '单词图卡', expectRightFadeHidden: false },
    failures,
  )
  await page.waitForTimeout(700)
  await checkPillBarScroll(
    page,
    '375-english-vocab-last-theme',
    { trackMatchText: '水果食物', clickLast: true, expectRightFadeHidden: true },
    failures,
  )

  // --- 数学 -> 互动卷 抽检（切到六年级下）---
  await clickIfVisible(page, 'button:has-text("数学")', 350)
  await clickIfVisible(page, 'button:has-text("互动卷")', 450)
  await checkPillBarScroll(
    page,
    '375-math-paper-g6s2',
    { trackMatchText: '一年级上', clickText: '六年级下', expectRightFadeHidden: true },
    failures,
  )

  // --- 课程冒险页 ---
  await clickIfVisible(page, 'nav button:has-text("冒险")', 450)
  await waitAndAssert(page, '375-challenge-2x2-and-footer-links', () => {
    const subjectBtns = [...document.querySelectorAll('button[data-subject]')]
    if (subjectBtns.length !== 4) return { ok: false, msg: `学科切换按钮应为 4 个，实际 ${subjectBtns.length}` }
    const rects = subjectBtns.map((b) => b.getBoundingClientRect())
    const row1Ok = Math.abs(rects[0].top - rects[1].top) <= 3
    const row2Ok = Math.abs(rects[2].top - rects[3].top) <= 3
    const twoRows = rects[2].top > rects[0].bottom - 2
    const problems = []
    if (!(row1Ok && row2Ok && twoRows)) {
      problems.push(`未形成 2x2 网格 tops=[${rects.map((r) => Math.round(r.top)).join(',')}]`)
    }
    if (!document.body.innerText.includes('自由练习入口：')) {
      problems.push('未找到「自由练习入口：」次级文字链')
    }
    return { ok: problems.length === 0, msg: problems.join(' | ') || `2x2 网格对齐 tops=[${rects.map((r) => Math.round(r.top)).join(',')}]` }
  }, failures)

  // --- 探索馆 & 宝库 ScrollPillBar 抽检 ---
  await clickIfVisible(page, 'nav button:has-text("探索")', 400)
  await checkPillBarScroll(
    page,
    '375-explore-last-category',
    { trackMatchText: '科学', clickLast: true, expectRightFadeHidden: true },
    failures,
  )
  await clickIfVisible(page, 'nav button:has-text("宝库")', 400)
  await checkPillBarScroll(
    page,
    '375-vault-focus-tab',
    { trackMatchText: '错题', clickText: '专注', expectRightFadeHidden: true },
    failures,
  )

  await ctx375.close()

  // ==================== 2. 平板横屏 1024×768 ====================
  console.log('\n▶ 视口 tablet-1024 (1024×768)')
  const ctx1024 = await browser.newContext({ viewport: { width: 1024, height: 768 } })
  const page1024 = await ctx1024.newPage()
  page1024.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(`[1024] ${msg.text()}`)
  })
  page1024.on('pageerror', (err) => pageErrors.push(`[1024] ${err.message}`))

  await enterGuest(page1024, ownServer.baseUrl)
  await clickIfVisible(page1024, 'nav button:has-text("学科")', 350)
  await clickIfVisible(page1024, 'button:has-text("语文")', 350)
  await clickIfVisible(page1024, 'button:has-text("练")', 450)

  await waitAndAssert(page1024, '1024-chinese-dictation-right-copy', () => {
    const spans = [...document.querySelectorAll('span')].filter((s) => s.textContent?.trim() === '下方' || s.textContent?.trim() === '右侧')
    const visibleTexts = spans.filter((s) => s.offsetParent !== null).map((s) => s.textContent.trim())
    const problems = []
    if (!visibleTexts.includes('右侧')) problems.push('1024px 下未显示「右侧」')
    if (visibleTexts.includes('下方')) problems.push('1024px 下误显示「下方」')
    return { ok: problems.length === 0, msg: problems.join(' | ') || '1024px 正确显示「右侧」' }
  }, failures)

  await ctx1024.close()
} finally {
  await browser.close()
  await ownServer.close()
}

if (consoleErrors.length || pageErrors.length) {
  console.error('\n❌ 控制台/运行时错误：')
  for (const e of [...consoleErrors, ...pageErrors]) console.error(`  - ${e}`)
}

if (failures.length || consoleErrors.length || pageErrors.length) {
  console.error(`\n❌ 验收失败：断言失败 ${failures.length} 项，console.error ${consoleErrors.length} 条，pageerror ${pageErrors.length} 条`)
  process.exit(1)
}

console.log('\n🎉 test_responsive_pills.mjs 全部通过（375×812 与 1024×768 零失败、零报错）')
