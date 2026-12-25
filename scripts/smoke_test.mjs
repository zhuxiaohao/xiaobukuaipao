/**
 * 冒烟测试（可选开发工具）：用本机 Chrome/Edge 无头模式跑一遍核心流程
 * 运行前先启动预览服务：npm run preview -- --port 4173 --strictPort（或启动本地后端）
 * 然后：node scripts/smoke_test.mjs
 */
import { chromium } from 'playwright-core'
import { existsSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const outDir = path.resolve(__dirname, '../smoke-shots')
mkdirSync(outDir, { recursive: true })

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

const APP_URL = process.env.PREVIEW_URL || 'http://127.0.0.1:4173/'
const errors = []
const mp3Responses = []
const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
})
const context = await browser.newContext({ viewport: { width: 1180, height: 820 }, permissions: ['microphone'] })
const page = await context.newPage()
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push('console.error: ' + m.text())
})
page.on('response', (r) => {
  try {
    const p = decodeURIComponent(new URL(r.url()).pathname)
    if (/^\/audio\/.*\.mp3$/.test(p)) mp3Responses.push({ path: p, status: r.status() })
  } catch {}
})

const shot = (name) => page.screenshot({ path: path.join(outDir, name), fullPage: false })
const step = (msg) => console.log('• ' + msg)
const clickIfVisible = async (selector, timeout = 500) => {
  try {
    await page.locator(selector).first().click({ timeout })
    return true
  } catch {
    return false
  }
}

try {
  await page.goto(APP_URL, { waitUntil: 'networkidle' })
  await page.waitForSelector('text=小步成长乐园')
  step('登录页渲染正常')
  await shot('01-auth.png')

  await page.getByRole('button', { name: /一键游客体验/ }).click()
  await page.waitForSelector('text=欢迎来到小步成长乐园')
  step('游客登录 -> 引导页正常')
  await page.getByRole('button', { name: /开启学习之旅/ }).click()
  await page.waitForSelector('text=今日任务（每日轮换）')
  await page.waitForSelector('text=今日必复习')
  step('进入主应用（今日成长）')
  await shot('02-today.png')

  // ---- 学科：数学口算自动解析并作答 ----
  await page.locator('nav button', { hasText: '学科' }).click()
  await page.waitForSelector('text=今日数学打卡')
  const qText = await page.locator('#main-content').innerText()
  const m = qText.match(/(\d+)\s*([+\-×])\s*(\d+)\s*=\s*\?/)
  if (!m) throw new Error('未解析到口算题目：' + qText.replace(/\n/g, ' ').slice(0, 160))
  const [, a, op, b] = m
  const ans = op === '+' ? +a + +b : op === '-' ? +a - +b : +a * +b
  for (const ch of String(ans)) {
    await page.locator('main button', { hasText: new RegExp(`^\\s*${ch}\\s*$`) }).first().click()
  }
  await page.getByRole('button', { name: /✓ 确定/ }).click()
  await page.waitForSelector('text=答对啦')
  step(`数学口算 ${a} ${op} ${b} = ${ans} 判定正确`)
  await shot('03-math.png')

  // ---- 学科：语文听写分页与自查批改 ----
  await page.locator('main button:has-text("语文")').first().click()
  await page.waitForSelector('text=纸面自查批改')
  await page.waitForSelector('text=第 1 / 10 组')
  await page.getByRole('button', { name: /下一组/ }).click()
  await page.waitForSelector('text=第 2 / 10 组')
  step('语文听写：整学期 100 字自动分页为 10 组，翻页正常')
  await shot('04-chinese.png')

  // ---- 学科：英语单词图卡（V2.4 拆分组件）与听音选图（玩法拆分组件） ----
  await page.locator('main button:has-text("英语")').first().click()
  await page.waitForSelector('text=听英文选图')
  await page.locator('button:visible', { hasText: '单词图卡' }).first().click()
  await page.waitForSelector('text=常见英语单词图卡')
  await page.waitForSelector('main .grid.xl\\:grid-cols-5')
  step('英语单词图卡：筛选栏 + 网格 + 小测入口渲染正常')
  await shot('05-english-vocab.png')
  await page.locator('button:visible', { hasText: '听音选图' }).first().click()
  await page.waitForSelector('text=听英文选图 ·')
  step('英语听音选图：拆分后玩法组件渲染正常')

  // ---- 冒险：按课本目录闯关 ----
  await page.locator('nav button', { hasText: '冒险' }).click()
  await page.waitForSelector('text=跟着课本目录一关一关闯')
  const mapHead = await page.locator('#main-content').innerText()
  if (/待补充/.test(mapHead)) throw new Error('闯关地图仍存在「待补充」占位关卡')
  if (!(await page.locator('[data-level="g1_s1::chinese::pre_l1"]').count())) {
    throw new Error('缺少已补齐的关卡 g1_s1::chinese::pre_l1')
  }
  await shot('06-challenge-map.png')
  step('课程冒险：地图按课本目录展示，无「待补充」占位')
  await page.locator('[data-level="g1_s1::chinese::pre_l1"]').click()
  await page.waitForSelector('text=第 1 / 5 题')
  await page.waitForSelector('text=听音摘字')
  await shot('07-challenge-quiz.png')
  step('闯关答题：果园听音摘字正常进入')
  // 触发一次音频播放，确保自托管 MP3 加载通路正常
  await clickIfVisible('button:has-text("🔊 听一听")', 1000)
  await page.waitForTimeout(300)
  await page.getByRole('button', { name: /返回地图/ }).click()
  await page.waitForSelector('text=跟着课本目录一关一关闯')

  // ---- 探索：知识探索馆（V2.4 拆分组件） ----
  await page.locator('nav button', { hasText: '探索' }).click()
  await page.waitForSelector('text=知识探索馆')
  await page.getByRole('button', { name: /随机抽一篇/ }).click()
  await page.waitForSelector('text=← 返回探索馆')
  step('知识探索馆：随机抽篇 -> 详情阅读与互动挑战渲染正常')
  await shot('08-explore.png')
  await page.getByRole('button', { name: /← 返回探索馆/ }).click()
  await page.waitForSelector('text=知识探索馆')

  // ---- 成长与宝库 ----
  await page.locator('nav button', { hasText: '成长' }).click()
  await page.waitForSelector('text=成长路线')
  step('成长中心：小步龙与技能树渲染正常')
  await shot('09-growth.png')
  await page.locator('nav button', { hasText: '宝库' }).click()
  await page.waitForSelector('text=消灭错题怪兽')
  await page.locator('button:visible', { hasText: '商城' }).first().click()
  await page.locator('text=当前可用星星').last().waitFor({ state: 'visible' })
  step('成长宝库：错题怪兽与积分商城渲染正常')
  await shot('10-vault.png')

  // ---- 家长后台解锁 ----
  await page.locator('button[title="家长后台"]').click()
  await page.waitForSelector('text=家长专属后台')
  const lockText = await page.locator('main').innerText().catch(() => '') || await page.locator('body').innerText()
  const lm = lockText.match(/(\d+)\s*×\s*(\d+)\s*=\s*\?/)
  if (!lm) throw new Error('未解析到家长后台乘法锁')
  await page.locator('input[type=number], input[inputmode="numeric"], input').first().fill(String(+lm[1] * +lm[2]))
  await page.getByRole('button', { name: '解锁', exact: true }).click()
  await page.waitForSelector('text=学情小看板')
  step('家长后台：解锁与学情小看板渲染正常')
  await shot('11-parent.png')

  // ---- 390px 手机竖屏布局 ----
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('nav button', { hasText: '学科' }).click()
  await page.waitForTimeout(300)
  await shot('12-mobile.png')
  const mobileMetrics = await page.evaluate(() => {
    const nav = document.querySelector('nav')
    return {
      docScroll: document.documentElement.scrollWidth,
      winWidth: window.innerWidth,
      navScroll: nav?.scrollWidth || 0,
      navClient: nav?.clientWidth || 0,
    }
  })
  if (mobileMetrics.navScroll > mobileMetrics.navClient + 1) throw new Error('390px 底部导航横向溢出：' + JSON.stringify(mobileMetrics))
  if (mobileMetrics.docScroll > mobileMetrics.winWidth + 1) throw new Error('390px 页面横向溢出：' + JSON.stringify(mobileMetrics))
  step('390px 竖屏：底部导航与页面无横向溢出')

  const mp3Ok = mp3Responses.filter((r) => r.status === 200 || r.status === 206)
  if (!mp3Ok.length) throw new Error('未加载到自托管 MP3 音频（/audio/*.mp3）：' + JSON.stringify(mp3Responses))
  step(`自托管 MP3 音频加载成功：${mp3Ok.length} 个（HTTP ${[...new Set(mp3Ok.map((r) => r.status))].join('/')}）`)

  console.log('\n页面错误数：', errors.length)
  if (errors.length) {
    console.log(errors.join('\n'))
    throw new Error('冒烟测试存在 ' + errors.length + ' 条页面错误')
  }
  console.log('🎉 冒烟测试全部通过')
} catch (e) {
  await shot('99-error.png').catch(() => {})
  console.error('冒烟测试失败：', e.message)
  console.log('页面错误：\n' + errors.join('\n'))
  process.exitCode = 1
} finally {
  await browser.close()
}
