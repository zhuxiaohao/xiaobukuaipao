#!/usr/bin/env node
/**
 * 7 视口全自动响应式回归测试（学生端 + 管理后台）
 *
 * 运行方式：
 *   npm run build:all
 *   npm run test:responsive
 *
 * 可选环境变量：
 *   CHROME_PATH   指定 Chrome/Edge 可执行文件路径
 *   BASE_URL      复用已启动服务（仅跑学生端）
 */
import { chromium } from 'playwright-core'
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createAppServer } from '../backend/server/index.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const failDir = path.resolve(__dirname, '../tmp/responsive-failures')

const VIEWPORTS = [
  { name: 'mobile-xs', width: 320, height: 568 },
  { name: 'mobile-se', width: 375, height: 667 },
  { name: 'mobile-pro', width: 430, height: 932 },
  { name: 'mobile-landscape', width: 844, height: 390 },
  { name: 'tablet-portrait', width: 768, height: 1024 },
  { name: 'tablet-landscape', width: 1024, height: 768 },
  { name: 'desktop', width: 1440, height: 900 },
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
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'xiaobu-resp-'))
  const adminPassword = 'resp-test-password-2026'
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

async function assertNoOverflow(page, vp, label, failures, { checkHeader = true, checkNav = true } = {}) {
  const report = await page.evaluate(({ checkHeader, checkNav }) => {
    const docOverflow = document.documentElement.scrollWidth - window.innerWidth
    const headerIssues = []
    if (checkHeader) {
      const header = document.querySelector('header')
      if (header) {
        const hRect = header.getBoundingClientRect()
        if (hRect.width > 0) {
          for (const btn of header.querySelectorAll('button, a')) {
            const r = btn.getBoundingClientRect()
            if (r.width === 0 || r.height === 0) continue
            if (r.right > window.innerWidth + 1.5) {
              headerIssues.push(`按钮超出右侧 (${r.right.toFixed(1)} > ${window.innerWidth}): "${btn.textContent?.trim() || btn.title}"`)
            }
          }
        }
      }
    }
    const navIssues = []
    if (checkNav) {
      const nav = document.querySelector('nav')
      if (nav) {
        const style = getComputedStyle(nav)
        const canScrollY = (style.overflowY === 'auto' || style.overflowY === 'scroll') && nav.scrollHeight > nav.clientHeight
        const isRow = style.flexDirection === 'row'
        for (const btn of nav.querySelectorAll('button')) {
          const r = btn.getBoundingClientRect()
          if (r.width === 0 || r.height === 0) continue
          if (isRow && r.right > window.innerWidth + 1.5) {
            navIssues.push(`底栏按钮越界: "${btn.textContent?.trim()}"`)
          }
          if (!isRow && !canScrollY && r.bottom > window.innerHeight + 1.5) {
            navIssues.push(`侧栏按钮被裁切且不可滚: "${btn.textContent?.trim()}"`)
          }
        }
      }
    }
    return {
      innerW: window.innerWidth,
      scrollW: document.documentElement.scrollWidth,
      docOverflow,
      headerIssues,
      navIssues,
    }
  }, { checkHeader, checkNav })

  const problems = []
  if (report.docOverflow > 1) {
    problems.push(`横向溢出 scrollWidth=${report.scrollW} > innerWidth=${report.innerW}`)
  }
  problems.push(...report.headerIssues, ...report.navIssues)
  if (problems.length) {
    mkdirSync(failDir, { recursive: true })
    const shotPath = path.join(failDir, `${vp.name}-${label.replace(/[^a-zA-Z0-9_-]/g, '_')}.png`)
    await page.screenshot({ path: shotPath, fullPage: false }).catch(() => {})
    failures.push(`[${vp.name} ${vp.width}x${vp.height}] ${label}: ${problems.join(' | ')} (shot: ${shotPath})`)
  }
}

async function clickIfVisible(page, selector, waitMs = 250) {
  const loc = page.locator(selector).first()
  if (await loc.isVisible().catch(() => false)) {
    await loc.click()
    await page.waitForTimeout(waitMs)
    return true
  }
  return false
}

async function unlockParentIfNeeded(page) {
  const text = await page.locator('body').innerText().catch(() => '')
  const m = text.match(/(\d+)\s*[×x]\s*(\d+)\s*=\s*\?/)
  if (!m) return false
  const ans = Number(m[1]) * Number(m[2])
  await page.locator('input[type="number"]').first().fill(String(ans))
  await clickIfVisible(page, 'button:has-text("解锁")', 350)
  return true
}

const ownServer = process.env.BASE_URL ? null : await startLocalServer()
const baseUrl = process.env.BASE_URL || ownServer.baseUrl
const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--no-sandbox'],
})

const failures = []
let checks = 0

try {
  for (const vp of VIEWPORTS) {
    console.log(`\n▶ 视口 ${vp.name} (${vp.width}×${vp.height})`)
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } })
    const page = await context.newPage()

    // 1. 学生端：登录页 -> 游客进入 -> 全主 Tab & 核心子模块 & 弹窗
    await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(400)
    await assertNoOverflow(page, vp, 'student-auth', failures, { checkHeader: false, checkNav: false })
    checks++

    // 游客体验 + 跳过引导
    if (await clickIfVisible(page, 'button:has-text("一键游客体验")', 450)) {
      if (await page.locator('button:has-text("开始学习")').first().isVisible().catch(() => false)) {
        await clickIfVisible(page, 'button:has-text("开始学习")', 400)
      } else if (await page.locator('button:has-text("开启")').first().isVisible().catch(() => false)) {
        await clickIfVisible(page, 'button:has-text("开启")', 400)
      }
    }
    await page.waitForTimeout(350)

    const mainTabs = [
      { label: '乐园', key: 'student-today' },
      { label: '冒险', key: 'student-challenge' },
      { label: '学科', key: 'student-study' },
      { label: '探索', key: 'student-explore' },
      { label: '成长', key: 'student-growth' },
      { label: '宝库', key: 'student-vault' },
    ]
    for (const t of mainTabs) {
      await clickIfVisible(page, `nav button:has-text("${t.label}")`, 350)
      await assertNoOverflow(page, vp, t.key, failures)
      checks++

      if (t.key === 'student-study') {
        // 数学子模块：互动卷（进入一题测分栏与键盘）/ 教具箱 / 钟表 / 口算 / 冲刺 / 算理
        await clickIfVisible(page, 'button:has-text("数学")', 300)
        for (const sub of ['互动卷', '玩算理', '教具箱', '钟表', '口算', '冲刺']) {
          if (await clickIfVisible(page, `button:has-text("${sub}")`, 350)) {
            await assertNoOverflow(page, vp, `student-math-${sub}`, failures)
            checks++
          }
        }
        // 语文子模块：听写 / 描红 / 拼音 / 古诗
        await clickIfVisible(page, 'button:has-text("语文")', 350)
        for (const sub of ['听写', '描红', '拼音', '古诗']) {
          if (await clickIfVisible(page, `button:has-text("${sub}")`, 350)) {
            await assertNoOverflow(page, vp, `student-chinese-${sub}`, failures)
            checks++
          }
        }
        // 英语子模块
        await clickIfVisible(page, 'button:has-text("英语")', 350)
        await assertNoOverflow(page, vp, 'student-english', failures)
        checks++
      }
    }

    // 家长后台 + 印刷工坊弹窗
    if (await clickIfVisible(page, 'header button[title="家长后台"]', 350)) {
      await assertNoOverflow(page, vp, 'student-parent-lock', failures)
      checks++
      if (await unlockParentIfNeeded(page)) {
        await assertNoOverflow(page, vp, 'student-parent-dashboard', failures)
        checks++
        if (await clickIfVisible(page, 'button:has-text("印刷工坊")', 350)) {
          await assertNoOverflow(page, vp, 'student-print-modal', failures, { checkHeader: false, checkNav: false })
          checks++
          await clickIfVisible(page, 'button:has-text("×")', 200)
        }
      }
    }

    // 护眼锁弹窗（通过持久化状态刷新触发）
    await page.evaluate(() => {
      const d = new Date()
      const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      localStorage.setItem('xiaobu_v2_eye_default', JSON.stringify({ date: ds, remainingSec: 0, locked: true, lastActiveAt: Date.now() }))
    })
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(450)
    await assertNoOverflow(page, vp, 'student-eyelock-modal', failures, { checkHeader: false, checkNav: false })
    checks++

    // 2. 管理后台（仅当内置测试服务端启动时执行）
    if (ownServer) {
      await page.goto(`${baseUrl}/admin/`, { waitUntil: 'domcontentloaded' })
      await page.waitForTimeout(350)
      await assertNoOverflow(page, vp, 'admin-login', failures, { checkHeader: false, checkNav: false })
      checks++

      const pwd = page.locator('#admin-password')
      if (await pwd.isVisible().catch(() => false)) {
        await pwd.fill(ownServer.adminPassword)
        await clickIfVisible(page, 'button[type="submit"]', 550)
      }
      await assertNoOverflow(page, vp, 'admin-overview', failures, { checkHeader: false, checkNav: false })
      checks++

      // 切换核心面板（桌面侧边栏 / 移动端下拉）
      const select = page.locator('header select')
      if (await select.isVisible().catch(() => false)) {
        for (const val of ['term:g1_s1', 'pipeline', 'audio', 'data']) {
          await select.selectOption(val)
          await page.waitForTimeout(300)
          await assertNoOverflow(page, vp, `admin-${val}`, failures, { checkHeader: false, checkNav: false })
          checks++
        }
      } else {
        for (const label of ['一年级', '内容流水线', '音频中心', '导入导出与日志']) {
          await clickIfVisible(page, `aside button:has-text("${label}")`, 350)
          await assertNoOverflow(page, vp, `admin-${label}`, failures, { checkHeader: false, checkNav: false })
          checks++
        }
      }
    }

    await context.close()
    console.log(`  ✓ ${vp.name} 检查完毕`)
  }
} finally {
  await browser.close()
  if (ownServer) await ownServer.close()
}

console.log(`\n共执行 ${checks} 项视口×页面响应式检查`)
if (failures.length) {
  console.error(`\n❌ 发现 ${failures.length} 处响应式问题：`)
  for (const f of failures) console.error('  - ' + f)
  process.exit(1)
}
console.log('✅ 7 视口响应式回归全部通过（零横向溢出、顶栏/导航无裁切）！')
