/**
 * 冒烟测试（可选开发工具）：用本机 Chrome/Edge 无头模式跑一遍核心流程
 * 运行前先启动预览服务：npm run preview -- --port 4173 --strictPort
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

const countEmoji = (s) => [...String(s)].filter((ch) => /\p{Extended_Pictographic}/u.test(ch)).length

/** 解析并计算闯关数学题干（算式/看图数数/比多少/比大小/排队） */
function evalMathPrompt(text) {
  const raw = String(text).trim()
  const m = raw.match(/([\d\s+\-]+)=\s*\?/)
  if (m) {
    const tokens = m[1].replace(/\s+/g, '').match(/\d+|[+\-]/g) || []
    let val = Number(tokens[0])
    for (let i = 1; i < tokens.length; i += 2) {
      val = tokens[i] === '+' ? val + Number(tokens[i + 1]) : val - Number(tokens[i + 1])
    }
    return val
  }
  const count = raw.match(/^(.+?)\s*一共有几个？$/)
  if (count) return countEmoji(count[1])
  const diff = raw.match(/^(.+?)\s*和\s*(.+?)，.*多几个？$/)
  if (diff) return countEmoji(diff[1]) - countEmoji(diff[2])
  // 比大小：选项里只有唯一一个 > X 的数，返回比较器
  const gt = raw.match(/^哪个数比\s*(\d+)\s*大？$/)
  if (gt) return { gt: Number(gt[1]) }
  // 排队：从前面数第 k 个
  const queue = raw.match(/^排队：(.+?)，从前面数第\s*(\d+)\s*个是谁？$/)
  if (queue) return [...queue[1]][Number(queue[2]) - 1]
  throw new Error('未识别闯关数学题干：' + raw)
}

const escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const isCompareAns = (ans) => ans !== null && typeof ans === 'object' && 'gt' in ans

/** 点击闯关数学题的正确/错误选项（自动解析题干，覆盖比大小题） */
async function clickMathOption(page, wantCorrect) {
  const prompt = await page.locator('[data-testid="challenge-prompt"]').innerText()
  const ans = evalMathPrompt(prompt)
  if (isCompareAns(ans)) {
    await page.evaluate(({ x, wantCorrect }) => {
      const target = [...document.querySelectorAll('button[data-option]')]
        .map((b) => ({ el: b, v: Number(b.dataset.value) }))
        .filter((o) => !Number.isNaN(o.v) && (wantCorrect ? o.v > x : o.v <= x))[0]
      if (!target) throw new Error('未找到符合条件的选项')
      target.el.click()
    }, { x: ans.gt, wantCorrect })
  } else {
    const re = new RegExp(`^\\s*${escapeRe(ans)}\\s*$`)
    if (wantCorrect) {
      await page.locator('button[data-option]').filter({ hasText: re }).click()
    } else {
      await page.evaluate((src) => {
        const r = new RegExp(src)
        const btn = [...document.querySelectorAll('button[data-option]')].find((b) => !r.test(b.textContent.trim()))
        if (!btn) throw new Error('未找到错误选项')
        btn.click()
      }, re.source)
    }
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
  await page.waitForSelector('text=今日乐园')
  step('进入主应用（今日乐园）')
  await page.locator('nav button', { hasText: '数学乐园' }).click()
  await page.waitForSelector('text=今日数学打卡')
  step('切换到数学乐园')
  await shot('02-math.png')

  // ---- 口算：自动解析题目并作答 ----
  const qText = await page.locator('#main-content .border-sky-200.rounded-3xl.p-6').innerText()
  const m = qText.match(/(\d+)\s*([+\-×])\s*(\d+)\s*=\s*\?/)
  if (!m) throw new Error('未解析到口算题目：' + qText.replace(/\n/g, ' '))
  const [, a, op, b] = m
  const ans = op === '+' ? +a + +b : op === '-' ? +a - +b : +a * +b
  for (const ch of String(ans)) {
    await page.locator('main button', { hasText: new RegExp(`^\\s*${ch}\\s*$`) }).first().click()
  }
  await page.getByRole('button', { name: /✓ 确定/ }).click()
  await page.waitForSelector('text=答对啦')
  step(`口算作答 ${a} ${op} ${b} = ${ans} 判定正确，奖励 +2⭐`)

  // ---- 数学：钟表 / 超市 ----
  await page.getByRole('button', { name: /⏰ 钟表/ }).click()
  await page.waitForSelector('text=看表选时间')
  await shot('03-clock.png')
  await page.getByRole('button', { name: /🛒 超市/ }).click()
  await page.waitForSelector('text=已拿出')
  step('钟表 / 超市子模块切换正常')

  // ---- 语文：听写 / 描红 / 拼音 / 古诗 ----
  await page.locator('nav button', { hasText: '语文城堡' }).click()
  await page.waitForSelector('text=纸面自查批改')
  await page.waitForSelector('text=第 1 / 10 组')
  step('语文听写：整学期 100 字自动分页为 10 组（每组 10 字）')
  await page.getByRole('button', { name: /下一组/ }).click()
  await page.waitForSelector('text=第 2 / 10 组')
  await page.locator('button:visible', { hasText: /^第一单元$/ }).click()
  await page.waitForFunction(() => /第一单元 · 识字启蒙 \(\d+字\)/.test(document.body.innerText))
  step('听写单元筛选：切到「第一单元」生效')
  await page.getByRole('button', { name: /开始报/ }).click()
  await page.waitForTimeout(800)
  await page.getByRole('button', { name: /显示答案/ }).click()
  await page.waitForSelector('text=对了')
  await shot('04-chinese-dictation.png')
  // 标记第一个词为错词 -> 应进入错题怪兽 + 错词本
  await page.getByRole('button', { name: /❌ 错了/ }).first().click()
  await page.waitForSelector('text=已入错题')
  step('听写标记错词 -> 已入错题')
  await page.getByRole('button', { name: /笔顺描红/ }).click()
  await page.waitForSelector('text=选择生字')
  await page.waitForFunction(() => /第 1 \/ 7 页/.test(document.body.innerText))
  await page.getByRole('button', { name: /下一页/ }).click()
  await page.waitForFunction(() => /第 2 \/ 7 页/.test(document.body.innerText))
  await page.locator('button:visible', { hasText: /^第六单元$/ }).click()
  await page.waitForFunction(() => /第 1 \/ 2 页/.test(document.body.innerText))
  await page.waitForTimeout(500)
  await shot('05-chinese-hanzi.png')
  step('笔顺描红：100 字分 7 页（每页 16 字）+ 单元筛选正常')
  await page.getByRole('button', { name: /拼音识字/ }).click()
  await page.waitForTimeout(600)
  const pinyinOpts = await page.locator('button:visible').filter({ hasText: /^[\u4e00-\u9fa5]$/ }).count()
  if (pinyinOpts < 4) throw new Error('拼音识字未自动生成 4 个选项，实际 ' + pinyinOpts)
  await shot('06-chinese-pinyin.png')
  step(`拼音识字：由写字表自动出题（${pinyinOpts} 个选项）`)
  await page.getByRole('button', { name: /古诗跟读/ }).click()
  await page.waitForSelector('text=整首朗读')
  await shot('07-chinese-poem.png')
  step('语文四个子模块正常')
  // 浏览器音频元素常带 Range 请求，后台服务会返回 206 Partial Content，同样视为成功
  const mp3Ok = mp3Responses.filter((r) => r.status === 200 || r.status === 206)
  if (!mp3Ok.length) throw new Error('未加载到自托管 MP3 音频（/audio/*.mp3）：' + JSON.stringify(mp3Responses))
  step(`自托管 MP3 音频加载成功：${mp3Ok.length} 个（HTTP ${[...new Set(mp3Ok.map((r) => r.status))].join('/')}），如 ${mp3Ok[0].path}`)

  // ---- 英语 ----
  await page.locator('nav button', { hasText: '英语岛' }).click()
  await page.waitForSelector('text=听英文选图')
  await page.waitForFunction(() => /听英文选图 · 全部词汇/.test(document.body.innerText))
  await page.locator('button:visible', { hasText: /^Unit 1$/ }).click()
  await page.waitForFunction(() => /听英文选图 · Unit 1 · School 学校/.test(document.body.innerText))
  await shot('08-english.png')
  step('英语听音选图：单元筛选切到 Unit 1 生效')
  await page.getByRole('button', { name: /自然拼读/ }).click()
  await page.waitForSelector('text=点击字母听自然拼读')
  step('英语两个子模块正常')

  // ---- 闯关乐园：地图按课本目录 → 数学章 5 题全对 3★ 解锁下一关 ----
  await page.locator('nav button', { hasText: '闯关乐园' }).click()
  await page.waitForSelector('text=跟着课本目录一关一关闯')
  await page.waitForSelector('text=第一单元 · 识字')
  const mapHead = await page.locator('#main-content').innerText()
  if (!/已通关 0 \/ 67 关/.test(mapHead)) throw new Error('闯关地图初始进度异常：' + mapHead.slice(0, 120).replace(/\n/g, ' '))
  if (/待补充/.test(mapHead)) throw new Error('闯关地图仍存在「待补充」占位关卡：' + mapHead.slice(0, 200).replace(/\n/g, ' '))
  // 原占位条目（我上学了 / 天地人 / 快乐读书吧）已生成可玩关卡
  for (const lvKey of ['g1_s1::chinese::pre_l1', 'g1_s1::chinese::u1_l1', 'g1_s1::chinese::u1_reading']) {
    if (!(await page.locator(`[data-level="${lvKey}"]`).count())) throw new Error('缺少已补齐的关卡：' + lvKey)
  }
  await shot('08b-challenge-map.png')
  step('闯关乐园：地图按课本目录展示（g1_s1 共 67 关，无「待补充」占位）')

  // 原占位关卡「我上学了 / 我是中国人」已可进入答题（果园听音摘字）
  await page.locator('[data-level="g1_s1::chinese::pre_l1"]').click()
  await page.waitForFunction(() => /第 1 \/ \d+ 题/.test(document.body.innerText))
  await page.waitForSelector('[data-testid="orchard-basket"]')
  const preOptions = await page.locator('[data-option]').count()
  if (preOptions < 2) throw new Error('补齐关卡选项数量异常：' + preOptions)
  await shot('08b2-challenge-pre-level.png')
  await page.getByRole('button', { name: /返回地图/ }).click()
  await page.waitForSelector('text=跟着课本目录一关一关闯')
  step('闯关乐园：原占位关卡「我是中国人」可进入答题（听音摘字 · 选项正常）')

  await page.locator('button[data-subject="math"]').click()
  await page.waitForSelector('[data-level="g1_s1::math::m0"]')
  await page.locator('[data-level="g1_s1::math::m0"]').click()
  await page.waitForSelector('text=第 1 / 5 题')
  // P0 目标条 + P1 过河搭桥
  await page.waitForSelector('[data-testid="challenge-goal"]')
  const goalText = await page.locator('[data-testid="challenge-goal"]').innerText()
  if (!/小步龙要过河啦/.test(goalText)) throw new Error('关卡目标条文案异常：' + goalText.slice(0, 80))
  await page.waitForSelector('[data-testid="bridge"]')
  const plankCount = await page.locator('[data-testid="bridge"] [data-plank-state]').count()
  if (plankCount !== 5) throw new Error('过河搭桥桥板数量异常：' + plankCount)
  for (let n = 1; n <= 5; n++) {
    await page.waitForFunction((cur) => new RegExp(`第 ${cur} / 5 题`).test(document.body.innerText), n)
    await clickMathOption(page, true)
    await page.waitForSelector('text=答对啦')
    if (n >= 2) {
      await page.waitForSelector('[data-testid="challenge-combo"]')
      const comboText = await page.locator('[data-testid="challenge-combo"]').innerText()
      if (!new RegExp(`连击 ×${n}`).test(comboText)) throw new Error('连击计数异常：' + comboText)
    }
  }
  await page.waitForSelector('text=完美通关')
  const resultText = await page.locator('#main-content').innerText()
  if (!/答对 5 \/ 5 题/.test(resultText)) throw new Error('闯关结算题数异常：' + resultText.slice(0, 120))
  if (!/获得 \+6⭐/.test(resultText)) throw new Error('首次 3★ 奖励未到账：' + resultText.slice(0, 160))
  if (!/最高连击 ×5/.test(resultText)) throw new Error('结算缺少最高连击展示')
  if (!/宝箱打开！获得 \+6⭐/.test(resultText)) throw new Error('结算宝箱文案异常')
  await shot('08c-challenge-result.png')
  step('闯关乐园：数学第一章 5 题全对 → 3★ → +6⭐（目标条/搭桥/连击/宝箱正常）')

  // ---- 下一关：护盾订正路径（答错 → 点错项不前进 → 点正确项订正 → 修补桥板 → 2★） ----
  await page.getByRole('button', { name: /下一关/ }).click()
  await page.waitForSelector('text=第 1 / 5 题')
  const nextTitle = await page.locator('#main-content').innerText()
  if (!/第一单元 5以内数的认识和加、减法/.test(nextTitle)) throw new Error('下一关不是目录顺序的下一章：' + nextTitle.slice(0, 160))

  // 第 1 题故意答错 → 护盾提示 → 点错项不前进 → 点正确项订正
  await clickMathOption(page, false)
  await page.waitForSelector('text=护盾挡住')
  if ((await page.locator('[data-testid="bridge"] [data-plank-state="current"]').count()) !== 1) {
    throw new Error('护盾订正期间桥板状态异常')
  }
  await clickMathOption(page, false)
  await page.waitForSelector('text=点亮绿色的那个才是正确答案哦')
  if (await page.locator('text=第 2 / 5 题').count()) throw new Error('护盾订正中点错项不应进入下一题')
  await clickMathOption(page, true)
  await page.waitForSelector('text=订正成功')
  const fixedPlanks = await page.locator('[data-testid="bridge"] [data-plank-state="fixed"]').count()
  if (fixedPlanks !== 1) throw new Error('订正后未落下修补桥板')

  // 第 2 题答对后连击应保持 1（不显示连击条，订正不恢复连击）
  await page.waitForFunction(() => /第 2 \/ 5 题/.test(document.body.innerText))
  await clickMathOption(page, true)
  await page.waitForSelector('text=答对啦')
  if ((await page.locator('[data-testid="challenge-combo"]').count()) > 0) throw new Error('答错订正后连击未清零')

  // 第 3~5 题答对 → 2★ 结算（一次答对 4/5）
  for (let n = 3; n <= 5; n++) {
    await page.waitForFunction((cur) => new RegExp(`第 ${cur} / 5 题`).test(document.body.innerText), n)
    await clickMathOption(page, true)
    await page.waitForSelector('text=答对啦')
  }
  await page.waitForSelector('text=闯关成功')
  const fixResultText = await page.locator('#main-content').innerText()
  if (!/一次答对 4 \/ 5 题/.test(fixResultText)) throw new Error('结算未按一次答对统计：' + fixResultText.slice(0, 120))
  if (!/宝箱打开！获得 \+4⭐/.test(fixResultText)) throw new Error('2★ 首次奖励未到账：' + fixResultText.slice(0, 160))
  if (!/最高连击 ×4/.test(fixResultText)) throw new Error('结算最高连击异常')
  await shot('08d-challenge-shield.png')
  step('闯关乐园：护盾订正/连击清零/修补桥板 → 2★ +4⭐ 正常')

  await page.getByRole('button', { name: /返回地图/ }).click()
  await page.waitForSelector('text=跟着课本目录一关一关闯')
  const mapAfter = await page.locator('#main-content').innerText()
  if (!/已通关 2 \/ 67 关/.test(mapAfter)) throw new Error('通关后进度未更新：' + mapAfter.slice(0, 120))
  if (!/共 ⭐5/.test(mapAfter)) throw new Error('地图总星数异常：' + mapAfter.slice(0, 120))
  step('闯关乐园：过关解锁目录下一关，返回地图进度/星数保留（2/67 · ⭐5）')

  // ---- 专注时刻：计时 / 暂停 / 继续 ----
  await page.locator('nav button', { hasText: '专注时刻' }).click()
  await page.waitForSelector('text=专注时刻')
  await page.locator('select').filter({ has: page.locator('option[value="5"]') }).selectOption('5')
  await page.getByRole('button', { name: /开始专注/ }).click()
  await page.waitForTimeout(1300)
  const focusText = await page.locator('#main-content').innerText()
  if (!/04:5[5-9]/.test(focusText)) throw new Error('专注计时未递减：' + focusText.slice(0, 120).replace(/\n/g, ' '))
  await page.getByRole('button', { name: /暂停一下/ }).click()
  await page.waitForTimeout(1100)
  const pausedText = await page.locator('#main-content').innerText()
  if (!/04:5[5-9]/.test(pausedText)) throw new Error('暂停后计时仍在走：' + pausedText.slice(0, 120).replace(/\n/g, ' '))
  await page.getByRole('button', { name: /重新开始/ }).click()
  await page.getByRole('button', { name: /开始专注/ }).waitFor({ state: 'visible' })
  step('专注时刻：计时递减 / 暂停 / 重置正常')

  // ---- 成长宝库：错题怪兽 + 积分商城 ----
  await page.locator('nav button', { hasText: '成长宝库' }).click()
  await page.waitForSelector('text=消灭错题怪兽')
  await page.waitForSelector('text=语文听写')

  // ---- 讲题录音：趁还有错题，录一段 → 保存 → 家长后台可列出 ----
  await page.getByRole('button', { name: /讲思路/ }).first().click()
  await page.waitForSelector('text=讲讲这道题')
  await page.getByRole('button', { name: /开始录音/ }).click()
  await page.waitForTimeout(1200)
  await page.getByRole('button', { name: /停止录音/ }).click()
  await page.waitForSelector('text=听我讲的')
  await page.getByRole('button', { name: /保存 \(\+3⭐\)/ }).click()
  await page.waitForSelector('text=讲题录音已保存')
  step('讲题录音：录音 / 回放 / 保存成功（+3⭐）')

  // 定位「听写」类型的错题怪兽卡片（闯关护盾订正也会产生数学错题，需按类型筛选）
  const monsterCard = page
    .locator('div.bg-white.border-2.border-red-100', { hasText: '听写' })
    .filter({ has: page.getByRole('button', { name: /消灭 \(\+4⭐\)/ }) })
    .first()
  await monsterCard.getByRole('button', { name: /消灭 \(\+4⭐\)/ }).click()
  await page.waitForSelector('text=消灭错题怪兽！')
  const fightText = await page
    .locator('.fixed.inset-0.z-50 .bg-white')
    .filter({ hasText: '消灭错题怪兽' })
    .first()
    .innerText()
  const answerMatch = fightText.match(/听写易错词：“(.+?)”/)
  if (!answerMatch) throw new Error('未解析到错题怪兽正确答案：' + fightText.replace(/\n/g, ' '))
  const monsterAnswer = answerMatch[1]
  await page
    .locator('.fixed.inset-0.z-50 button.btn-bounce')
    .filter({ hasText: new RegExp(`^\\s*${monsterAnswer}\\s*$`) })
    .first()
    .click()
  await page.waitForSelector('text=怪兽被消灭啦')
  step('错题怪兽战斗并消灭成功（+4⭐）')

  await page.getByRole('button', { name: /积分商城/ }).click()
  await page.waitForSelector('text=当前可用星星')
  await shot('09-vault-shop.png')
  step('成长宝库正常')

  // ---- 家长后台乘法锁 ----
  await page.locator('nav button', { hasText: '家长后台' }).click()
  await page.waitForSelector('text=家长专属后台')
  const lockQ = await page.locator('section:visible').innerText()
  const lm = lockQ.match(/(\d+)\s*×\s*(\d+)\s*=\s*\?/)
  if (!lm) throw new Error('未解析到家长乘法锁')
  await page.locator('input[type=number]').first().fill(String(+lm[1] * +lm[2]))
  await page.getByRole('button', { name: '解锁', exact: true }).click()
  await page.waitForSelector('text=学情小看板')
  await shot('10-parent.png')
  step(`家长后台乘法锁 ${lm[1]}×${lm[2]} 解锁成功，学情看板正常`)
  const parentText = await page.locator('#main-content').innerText()
  if (!parentText.includes('讲题录音')) throw new Error('家长后台缺少讲题录音回放区')
  if (!/专注\s*\d+\s*天/.test(parentText)) throw new Error('家长后台学情看板缺少专注数据')
  step('家长后台：讲题录音区与专注数据可见')

  // ---- 学期切换：一年级上册 -> 一年级下册（整学期 200 字数据） ----
  await page.locator('select').filter({ has: page.locator('option[value="g1_s2"]') }).selectOption('g1_s2')
  await page.getByRole('button', { name: /保存设置/ }).click()
  await page.waitForFunction(() => /已切换至|保存/.test(document.body.innerText))
  await page.locator('nav button', { hasText: '语文城堡' }).click()
  // 切学期后仍停留在之前的「古诗跟读」子页，先核对下册古诗再切回报听写
  await page.waitForFunction(() => /春晓/.test(document.body.innerText))
  await page.getByRole('button', { name: /报听写/ }).click()
  await page.waitForSelector('text=纸面自查批改')
  await page.locator('button:visible', { hasText: /^全部$/ }).click()
  await page.waitForFunction(() => /第 1 \/ 20 组/.test(document.body.innerText))
  await page.waitForFunction(() => /一年级·下册 \(200字\)/.test(document.body.innerText))
  step('学期切换：一年级下册（语文 200 字 / 20 组 / 7 首古诗）加载正常')

  // ---- g2_s1（二年级上册 · 2024/2025 秋修订版）闯关地图 ----
  await page.locator('nav button', { hasText: '家长后台' }).click()
  await page.locator('select').filter({ has: page.locator('option[value="g2_s1"]') }).waitFor({ state: 'attached' })
  await page.locator('select').filter({ has: page.locator('option[value="g2_s1"]') }).selectOption('g2_s1')
  await page.getByRole('button', { name: /保存设置/ }).click()
  await page.waitForFunction(() => /二年级·上册/.test(document.body.innerText), null, { timeout: 8000 }).catch(async () => {
    const dbg = await page.locator('body').innerText()
    throw new Error('g2_s1 切换后学期标签未更新；页面片段：' + dbg.slice(0, 300).replace(/\n/g, ' '))
  })
  await page.locator('nav button', { hasText: '闯关乐园' }).click()
  await page.waitForSelector('text=跟着课本目录一关一关闯')
  const g2MapAll = await page.locator('#main-content').innerText()
  if (!/已通关 0 \/ 56 关/.test(g2MapAll)) throw new Error('g2_s1 闯关总关数异常（应为 56）：' + g2MapAll.slice(0, 120).replace(/\n/g, ' '))
  if (/待补充/.test(g2MapAll)) throw new Error('g2_s1 地图仍有「待补充」占位：' + g2MapAll.slice(0, 200).replace(/\n/g, ' '))
  // 切学期后 activeSubject 保留上次选中项，先显式切到语文再断言课本目录
  await page.locator('button[data-subject="chinese"]').click()
  const g2Map = await page.locator('#main-content').innerText()
  for (const t of ['彩虹', '去外婆家', '数星星的孩子', '刘胡兰', '快乐的小河']) {
    if (!g2Map.includes(t)) throw new Error('g2_s1 新教材语文关卡缺失：' + t)
  }
  // 数学新出题器（表内乘法）可进入答题
  await page.locator('button[data-subject="math"]').click()
  const g2MathMap = await page.locator('#main-content').innerText()
  for (const t of ['分类与整理', '表内乘法', '表内除法', '厘米和米', '校园小导游']) {
    if (!g2MathMap.includes(t)) throw new Error('g2_s1 新教材数学关卡缺失：' + t)
  }
  await page.locator('[data-level="g2_s1::math::m1"]').click()
  await page.waitForFunction(() => /第 1 \/ 5 题/.test(document.body.innerText))
  const g2Math = await page.locator('#main-content').innerText()
  if (!/属于|几个/.test(g2Math)) throw new Error('g2_s1 分类整理题面异常：' + g2Math.slice(0, 160).replace(/\n/g, ' '))
  await page.getByRole('button', { name: /返回地图/ }).click()
  await page.waitForSelector('text=跟着课本目录一关一关闯')
  await shot('10b-g2-challenge.png')
  step('g2_s1：二年级上册新教材 56 关全部可玩（含彩虹/刘胡兰/表内乘除法/校园小导游）')

  // 切回一年级下册，保持后续护眼/布局步骤的既有预期
  await page.locator('nav button', { hasText: '家长后台' }).click()
  await page.locator('select').filter({ has: page.locator('option[value="g1_s2"]') }).selectOption('g1_s2')
  await page.getByRole('button', { name: /保存设置/ }).click()
  await page.waitForFunction(() => /一年级·下册/.test(document.body.innerText))

  // ---- 护眼硬锁 ----
  await page.locator('button[title="测试护眼硬锁屏"]').click()
  await page.waitForSelector('text=眼睛累啦，休息一下吧！')
  const eyeText = await page.locator('.z-\\[100\\]').innerText()
  const em = eyeText.match(/(\d+)\s*×\s*(\d+)\s*=\s*\?/)
  if (!em) throw new Error('未解析到护眼锁乘法题')
  await page.locator('.z-\\[100\\] input').fill(String(+em[1] * +em[2]))
  await page.getByRole('button', { name: '解锁续时' }).click()
  await page.waitForTimeout(300)
  if (await page.locator('text=眼睛累啦，休息一下吧！').isVisible()) throw new Error('护眼锁未关闭')
  step(`护眼硬锁 ${em[1]}×${em[2]} 解锁续时成功`)

  // ---- 手机竖屏布局 ----
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('nav button', { hasText: '数学乐园' }).click()
  await page.waitForTimeout(300)
  await shot('11-mobile.png')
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
  step('390px 竖屏：底部 8 项导航与页面无横向溢出')

  console.log('\n页面错误数：', errors.length)
  if (errors.length) console.log(errors.join('\n'))
} catch (e) {
  await shot('99-error.png').catch(() => {})
  console.error('冒烟测试失败：', e.message)
  console.log('页面错误：\n' + errors.join('\n'))
  process.exitCode = 1
} finally {
  await browser.close()
}
