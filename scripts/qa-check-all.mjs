#!/usr/bin/env node
/**
 * 小步成长乐园 V2.1 一键自动化 QA 门禁（npm run qa）
 * 原生 Node.js ESM，零额外依赖；任一硬门禁失败即以退出码 1 阻断发布。
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { BADGES, getBadgeProgress } from '../frontend/src/utils/game.js'
import { buildLearningDiagnosis } from '../frontend/src/utils/learningDiagnosis.js'
import { BRAIN_CATEGORIES, generateBrainQuestion } from '../frontend/src/utils/mathBrainGen.js'
import { sortTopicsForGrade, MATH_INTERACTIVE_TOPICS } from '../frontend/src/components/math-interactive/topicsConfig.js'
import {
  generateNumberBondQuestion,
  generateFrogLineQuestion,
  generateBundleSticksQuestion,
  generateCookieDivisionQuestion,
  generatePizzaFractionQuestion,
  generateGeometryCutQuestion,
  generateEquationQuestion,
} from '../frontend/src/components/math-interactive/labGenerators.js'
import { buildTermPaperCatalog, generateCatalogMathPaper } from '../frontend/src/utils/papers/mathPaperCatalog.js'
import { buildChinesePaperCatalog, generateChinesePaper } from '../frontend/src/utils/papers/chinesePaperGen.js'
import { buildEnglishPaperCatalog, generateEnglishPaper } from '../frontend/src/utils/papers/englishPaperGen.js'
import { getPaperRecord, summarizePaperHistory } from '../frontend/src/utils/papers/paperHistory.js'
import { LOW_READINGS } from '../frontend/src/data/chinese-reading/low.js'
import { MID_READINGS } from '../frontend/src/data/chinese-reading/mid.js'
import { HIGH_READINGS } from '../frontend/src/data/chinese-reading/high.js'
import { L1_READERS } from '../frontend/src/data/english-readers/level1.js'
import { L2_READERS } from '../frontend/src/data/english-readers/level2.js'
import { L3_READERS } from '../frontend/src/data/english-readers/level3.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const T4_TOUCH_FILES = new Set([
  'frontend/src/components/chinese/ChineseWritingCoach.vue',
  'frontend/src/components/pet/PetStatusCard.vue',
])

const results = []

function walkFiles(dirRel, exts, out = []) {
  const abs = path.join(ROOT, dirRel)
  if (!existsSync(abs)) return out
  for (const ent of readdirSync(abs, { withFileTypes: true })) {
    const full = path.join(abs, ent.name)
    if (ent.isDirectory()) walkFiles(path.relative(ROOT, full), exts, out)
    else if (exts.some((e) => ent.name.endsWith(e))) out.push(path.relative(ROOT, full).replace(/\\/g, '/'))
  }
  return out
}

function runGate(id, title, fn) {
  try {
    const detail = fn()
    results.push({ id, title, ok: true, detail })
    console.log(`✅ [${id}] ${title}${detail ? ` — ${detail}` : ''}`)
  } catch (err) {
    results.push({ id, title, ok: false, detail: err?.message || String(err) })
    console.error(`❌ [${id}] ${title} — ${err?.message || err}`)
  }
}

function runScript(relPath) {
  execFileSync(process.execPath, [path.join(ROOT, relPath)], { cwd: ROOT, stdio: 'pipe' })
}

// 1. UTF-8 编码与乱码扫描
runGate('1/7', 'UTF-8 编码与乱码扫描', () => {
  const files = [
    ...walkFiles('frontend/src', ['.js', '.mjs', '.vue', '.json']),
    ...walkFiles('frontend/admin/src', ['.js', '.mjs', '.vue', '.json']),
    ...walkFiles('backend/server', ['.js', '.mjs', '.vue', '.json']),
  ]
  const hits = []
  for (const rel of files) {
    const text = readFileSync(path.join(ROOT, rel), 'utf8')
    if (text.includes('\uFFFD')) hits.push(rel)
  }
  assert.equal(hits.length, 0, `发现 U+FFFD 乱码字符: ${hits.join(', ')}`)
  return `已扫描 ${files.length} 个文件，零乱码`
})

// 2. 宠物 20 张资产完整性校验
runGate('2/7', '宠物 20 张资产完整性校验', () => {
  const petsDir = path.join(ROOT, 'frontend/public/assets/pets')
  assert.ok(!existsSync(path.join(petsDir, 'evolution_chart.jpg')), '废弃旧图 evolution_chart.jpg 尚未删除')
  const species = ['dino', 'lion', 'owl', 'unicorn']
  const missing = []
  const badSize = []
  for (const sp of species) {
    for (let st = 1; st <= 5; st++) {
      const fn = `${sp}_stage_${st}.png`
      const full = path.join(petsDir, fn)
      if (!existsSync(full)) {
        missing.push(fn)
        continue
      }
      const size = statSync(full).size
      if (size <= 5 * 1024 || size > 85 * 1024) badSize.push(`${fn}(${Math.round(size / 1024)}KB)`)
    }
  }
  const errs = []
  if (missing.length) errs.push(`缺失: ${missing.join(', ')}`)
  if (badSize.length) errs.push(`体积越界: ${badSize.join(', ')}`)
  assert.equal(errs.length, 0, errs.join(' | '))
  return '4 物种 × 5 阶共 20 张 PNG 齐全且体积合规，已清理旧 evolution_chart.jpg'
})

// 3. 拼音全集与规则校验（复用已有 check_pinyin_catalog.mjs）
runGate('3/7', '拼音全集与规则校验', () => {
  runScript('scripts/check_pinyin_catalog.mjs')
  return '声母 23 / 韵母 24 / 整体认读 16 / ü 去两点与 iu/ui 标调规则全通过'
})

// 4. 阅读理解与探索馆数据校验（复用已有门禁脚本）
runGate('4/7', '阅读理解与探索馆数据校验', () => {
  runScript('scripts/check_chinese_reading.mjs')
  runScript('scripts/check_english_readers.mjs')
  runScript('scripts/check_explore_data.mjs')
  return '语文阅读(60+)/英语分级阅读(48+)/探索馆(160+ & 安全词)全通过'
})

// 5. 数学思维生成器压力测试（16 具体题型 × 100 题 = 1600 题）
runGate('5/7', '数学思维生成器压力测试', () => {
  const cats = BRAIN_CATEGORIES.filter((c) => c.id !== 'all').map((c) => c.id)
  assert.equal(cats.length, 16, `预期 16 个具体思维题型，实际 ${cats.length}`)
  for (const cat of cats) {
    for (let i = 0; i < 100; i++) {
      const q = generateBrainQuestion(cat, i >= 50)
      assert.ok(q?.prompt && q?.explain, `${cat}: 缺少题干或解析`)
      assert.ok(Array.isArray(q.options) && q.options.length === 4, `${cat}: 选项数不为 4`)
      assert.equal(new Set(q.options.map(String)).size, 4, `${cat}: 选项重复 (${q.options})`)
      assert.ok(q.options.includes(q.answer), `${cat}: 答案不在选项内`)
      assert.ok(!String(q.prompt).includes('NaN') && !String(q.explain).includes('NaN'), `${cat}: 出现 NaN`)
    }
  }
  return `${cats.length} 类 × 100 题 = ${cats.length * 100} 题零异常`
})

// 6. 游戏化旧存档兼容校验
runGate('6/7', '游戏化旧存档兼容校验', () => {
  const legacyProfile = { pet: { exp: 0 }, badges: [] }
  for (const badge of BADGES) {
    const prog = getBadgeProgress(badge.id, legacyProfile, 0)
    assert.ok(prog && !Number.isNaN(prog.current) && !Number.isNaN(prog.target), `勋章 ${badge.id} progress 出现 NaN`)
    if (typeof badge.check === 'function') {
      const ok = badge.check(legacyProfile, 0)
      assert.equal(typeof ok, 'boolean', `勋章 ${badge.id} check 返回值异常`)
    }
  }
  const diag = buildLearningDiagnosis(legacyProfile, '2026-12-25')
  assert.ok(diag?.moduleSnapshots && Array.isArray(diag.weakItems), 'buildLearningDiagnosis 返回结构不完整')
  assert.ok(!JSON.stringify(diag).includes('NaN'), '诊断报告出现 NaN')
  return `${BADGES.length} 枚勋章与诊断引擎对最小旧存档零报错、无 NaN`
})

// 7. 静态触控与安全扫描
runGate('7/7', '静态触控与安全扫描', () => {
  const vueFiles = [...walkFiles('frontend/src', ['.vue']), ...walkFiles('frontend/admin/src', ['.vue'])]
  const codeFiles = [
    ...walkFiles('frontend/src', ['.vue', '.js']),
    ...walkFiles('frontend/admin/src', ['.vue', '.js']),
  ]
  const vHtmlHits = []
  const dynTwHits = []
  const t4TouchHits = []
  let legacyTouchWarnings = 0

  for (const rel of codeFiles) {
    const txt = readFileSync(path.join(ROOT, rel), 'utf8')
    if (/\bv-html\b/.test(txt) && !txt.includes('禁用 v-html')) {
      for (const [idx, line] of txt.split(/\r?\n/).entries()) {
        if (/\bv-html\b/.test(line) && !/^\s*\/\//.test(line)) vHtmlHits.push(`${rel}:${idx + 1}`)
      }
    }
    if (/\b(?:border|bg|text)-\$\{/.test(txt)) {
      dynTwHits.push(rel)
    }
  }

  for (const rel of vueFiles) {
    const txt = readFileSync(path.join(ROOT, rel), 'utf8')
    for (const m of txt.matchAll(/<button\b[^>]*>/gs)) {
      const tag = m[0]
      if (
        /\bpy-(0\.5|1)\b/.test(tag)
        && !tag.includes('tablet-touch-btn')
        && !tag.includes('admin-touch-btn')
        && !tag.includes('touch-hit-expand')
      ) {
        const line = txt.slice(0, m.index).split('\n').length
        if (T4_TOUCH_FILES.has(rel)) t4TouchHits.push(`${rel}:${line}`)
        else legacyTouchWarnings++
      }
    }
  }

  const errs = []
  if (vHtmlHits.length) errs.push(`禁用 v-html: ${vHtmlHits.join(', ')}`)
  if (dynTwHits.length) errs.push(`动态 Tailwind 拼接: ${dynTwHits.join(', ')}`)
  if (t4TouchHits.length) errs.push(`T4 目标文件小按钮缺失热区类: ${t4TouchHits.join(', ')}`)
  if (legacyTouchWarnings > 10) errs.push(`存量未扩展热区的紧凑按钮超过阈值 10（实际 ${legacyTouchWarnings} 处）`)
  const modalA11yMissing = []
  for (const rel of walkFiles('frontend/src', ['.vue'])) {
    const txt = readFileSync(path.join(ROOT, rel), 'utf8')
    if (txt.includes('fixed inset-0') && !/role="(dialog|alertdialog)"/.test(txt)) {
      modalA11yMissing.push(rel)
    }
  }
  if (modalA11yMissing.length) errs.push(`弹窗缺失 role="dialog"/"alertdialog": ${modalA11yMissing.join(', ')}`)

  // V2.4 防回归：多孩 KeepAlive 按 childId 隔离（切娃清空旧缓存槽位）
  const appVue = readFileSync(path.join(ROOT, 'frontend/src/App.vue'), 'utf8')
  const keepAliveLines = appVue.split(/\r?\n/).filter((line) => line.includes('<KeepAlive'))
  if (!keepAliveLines.length || !keepAliveLines.some((line) => line.includes('childId'))) {
    errs.push('App.vue <KeepAlive> 缺失 childId 隔离 key（多孩切换会串台）')
  }

  // V2.4 防回归：全站语音停音 100% 配对（0 豁免）
  const speakNoStop = []
  for (const rel of walkFiles('frontend/src', ['.vue'])) {
    const txt = readFileSync(path.join(ROOT, rel), 'utf8')
    if (/\b(?:speak|speakParagraphs)\s*\(/.test(txt) && !txt.includes('stopSpeaking')) {
      speakNoStop.push(rel)
    }
  }
  if (speakNoStop.length) errs.push(`调用 speak()/speakParagraphs() 但未配对 stopSpeaking: ${speakNoStop.join(', ')}`)

  // V2.8 T1 防回归：禁止残留裸 defineAsyncComponent(（排除 utils/asyncTab.js）
  const bareAsyncHits = []
  for (const rel of walkFiles('frontend/src', ['.vue', '.js'])) {
    if (rel.replace(/\\/g, '/').endsWith('frontend/src/utils/asyncTab.js')) continue
    const txt = readFileSync(path.join(ROOT, rel), 'utf8')
    if (/\bdefineAsyncComponent\s*\(/.test(txt)) bareAsyncHits.push(rel)
  }
  if (bareAsyncHits.length) errs.push(`残留裸 defineAsyncComponent: ${bareAsyncHits.join(', ')}`)

  assert.equal(errs.length, 0, errs.join(' | '))
  return `零 v-html / 零动态 Tailwind 拼接 / 全站弹窗 A11y 达标 / T4 与紧凑按钮门禁达标（剩余未扩展: ${legacyTouchWarnings} 处）/ 多孩 KeepAlive 隔离与全站停音 100% 配对`
})

// 8. 玩算理 7 大新互动实验室生成器与年级排序压力测试（7 × 200 = 1400 题）
runGate('8/8', '玩算理 7 大新互动实验室压力测试', () => {
  assert.equal(MATH_INTERACTIVE_TOPICS.length, 11, '玩法总数应为 11')
  assert.equal(sortTopicsForGrade(1)[0].id, 'bond', '1 年级首位推荐应为彩珠分合机')
  assert.equal(sortTopicsForGrade(6)[0].id, 'eq_balance', '6 年级首位推荐应为神秘礼盒方程')
  for (let i = 0; i < 200; i++) {
    const g = (i % 6) + 1
    const b = generateNumberBondQuestion(g)
    assert.ok(b.total >= 5 && b.total <= 10 && b.targetLeft + b.targetRight === b.total && b.targetRight > 0 && b.options.includes(b.targetRight))

    const f = generateFrogLineQuestion(g)
    assert.ok(f.ans >= f.min && f.ans <= f.max && f.options.includes(f.ans) && f.step > 0)

    const s = generateBundleSticksQuestion(g)
    assert.ok(s.ans > 0 && s.options.includes(s.ans) && (s.mode === 'add' ? s.a + s.b === s.ans : s.a - s.b === s.ans))

    const c = generateCookieDivisionQuestion(g)
    assert.ok(c.remainder >= 0 && c.remainder < c.divisor && c.divisor * c.quotient + c.remainder === c.total && c.qOptions.includes(c.quotient))

    const p = generatePizzaFractionQuestion(g)
    if (p.mode === 'equiv') assert.equal(p.left.n * p.targetDen, p.targetNum * p.left.d)
    else if (p.mode === 'compare') assert.ok(['>', '<', '='].includes(p.sign))
    else assert.ok(p.sumNum > 0 && p.sumNum <= p.commonD && p.options.includes(`${p.sumNum}/${p.commonD}`))

    const geo = generateGeometryCutQuestion(g)
    assert.ok(geo.area > 0 && Number.isInteger(geo.area) && geo.options.includes(geo.area))

    const eq = generateEquationQuestion(g)
    assert.ok(eq.x > 0 && Number.isInteger(eq.x) && eq.k * eq.x + eq.b === eq.c && eq.options.includes(eq.x))
  }
  return '11 玩法排序正确，7 类 × 200 题 = 1400 题零异常'
})

// 9. 三科标准套卷压力测试（12 学期 × 3 科 × 期中/期末 = 72 套，严格 100 分 + 确定性种子校验）
const ALL_12_TERMS = ['g1_s1', 'g1_s2', 'g2_s1', 'g2_s2', 'g3_s1', 'g3_s2', 'g4_s1', 'g4_s2', 'g5_s1', 'g5_s2', 'g6_s1', 'g6_s2']
async function runAsyncGate(id, title, fn) {
  try {
    const detail = await fn()
    results.push({ id, title, ok: true, detail })
    console.log(`✅ [${id}] ${title}${detail ? ` — ${detail}` : ''}`)
  } catch (err) {
    results.push({ id, title, ok: false, detail: err?.message || String(err) })
    console.error(`❌ [${id}] ${title} — ${err?.message || err}`)
  }
}

await runAsyncGate('9/9', '语数英三科标准套卷压力测试', async () => {
  const curAll = JSON.parse(readFileSync(path.join(ROOT, 'backend/data/curriculum.json'), 'utf8')).terms
  let checked = 0
  for (const termId of ALL_12_TERMS) {
    const grade = Number(termId[1])
    const readings = grade <= 2 ? LOW_READINGS : grade <= 4 ? MID_READINGS : HIGH_READINGS
    const readers = grade <= 2 ? L1_READERS : grade <= 4 ? L2_READERS : L3_READERS
    const termData = curAll[termId]

    // 数学：期中 A + 期末 C（含思维压轴题）
    const mCat = buildTermPaperCatalog(termId)
    assert.ok(mCat.length >= 16, `${termId} 数学标准卷少于 16 套`)
    for (const meta of [mCat.find((p) => p.id.endsWith('_mid_a')), mCat.find((p) => p.id.endsWith('_final_c'))]) {
      const p1 = generateCatalogMathPaper(meta, 'std')
      const p2 = generateCatalogMathPaper(meta, 'std')
      const pAlt = generateCatalogMathPaper(meta, 'r1')
      const sum = p1.questions.reduce((s, q) => s + Number(q.score || 0), 0)
      assert.equal(sum, 100, `${meta.id} 满分不为 100（实际 ${sum}）`)
      assert.deepEqual(p1.questions.map((q) => q.title), p2.questions.map((q) => q.title), `${meta.id} 同种子两次结果不一致`)
      assert.notDeepEqual(p1.questions.map((q) => q.title), pAlt.questions.map((q) => q.title), `${meta.id} 换种子结果未变化`)
      for (const q of p1.questions) {
        assert.ok(String(q.title || '').trim().length > 0, `${meta.id} 存在空题干`)
        if (q.interaction?.kind === 'choice') {
          const vals = q.interaction.options.map((o) => o.label ?? o.value)
          assert.equal(new Set(vals).size, vals.length, `${meta.id} 选择题选项重复`)
        }
      }
      checked++
    }

    // 语文：期中 A + 期末 C
    const cCat = buildChinesePaperCatalog(termId)
    assert.ok(cCat.length >= 10, `${termId} 语文标准卷少于 10 套`)
    for (const meta of [cCat.find((p) => p.id.endsWith('_mid_a')), cCat.find((p) => p.id.endsWith('_final_c'))]) {
      const p1 = await generateChinesePaper(meta, 'std', { termData, poems: termData?.poems || [], readings })
      const p2 = await generateChinesePaper(meta, 'std', { termData, poems: termData?.poems || [], readings })
      const pAlt = await generateChinesePaper(meta, 'r1', { termData, poems: termData?.poems || [], readings })
      assert.equal(p1.questions.reduce((s, q) => s + q.score, 0), 100, `${meta.id} 满分不为 100`)
      assert.deepEqual(p1.questions.map((q) => q.prompt), p2.questions.map((q) => q.prompt), `${meta.id} 同种子两次不一致`)
      assert.notDeepEqual(p1.questions.map((q) => q.prompt), pAlt.questions.map((q) => q.prompt), `${meta.id} 换种子未变化`)
      for (const q of p1.questions) {
        assert.ok(q.prompt.trim().length > 0 && q.options.length >= 2, `${meta.id} 空题干或选项不足`)
        assert.equal(new Set(q.options).size, q.options.length, `${meta.id} 选项重复: ${q.options}`)
        assert.ok(q.answer >= 0 && q.answer < q.options.length, `${meta.id} 答案索引越界`)
      }
      checked++
    }

    // 英语：期中 A + 期末 C
    const eCat = buildEnglishPaperCatalog(termId)
    assert.ok(eCat.length >= 10, `${termId} 英语标准卷少于 10 套`)
    for (const meta of [eCat.find((p) => p.id.endsWith('_mid_a')), eCat.find((p) => p.id.endsWith('_final_c'))]) {
      const p1 = await generateEnglishPaper(meta, 'std', { termData, readers })
      const p2 = await generateEnglishPaper(meta, 'std', { termData, readers })
      const pAlt = await generateEnglishPaper(meta, 'r1', { termData, readers })
      assert.equal(p1.questions.reduce((s, q) => s + q.score, 0), 100, `${meta.id} 满分不为 100`)
      assert.deepEqual(p1.questions.map((q) => q.prompt + '|' + q.audioText), p2.questions.map((q) => q.prompt + '|' + q.audioText), `${meta.id} 同种子两次不一致`)
      assert.notDeepEqual(p1.questions.map((q) => q.prompt + '|' + q.audioText), pAlt.questions.map((q) => q.prompt + '|' + q.audioText), `${meta.id} 换种子未变化`)
      for (const q of p1.questions) {
        assert.ok(q.prompt.trim().length > 0 && q.options.length >= 2, `${meta.id} 空题干或选项不足`)
        assert.equal(new Set(q.options).size, q.options.length, `${meta.id} 选项重复: ${q.options}`)
        assert.ok(q.answer >= 0 && q.answer < q.options.length, `${meta.id} 答案索引越界`)
      }
      checked++
    }
  }

  // 旧存档缺少 paperHistory 字段不报错
  assert.equal(getPaperRecord({}, 'any_id').bestScore, 0)
  assert.equal(summarizePaperHistory({}).count, 0)
  return `12 学期 × 3 科 × 期中/期末 = ${checked} 套卷满分严格 100 分、确定性/变种与旧存档兼容全通过`
})

// 10. g2_s2 ~ g6_s2 教材充实与前后端同步一致性门禁
await runAsyncGate('10/10', '12学期教材同步与二下至六下增量字段校验', async () => {
  const termFiles = readdirSync(path.join(ROOT, 'frontend/src/data/terms')).filter((f) => /^g[1-6]_s[12]\.js$/.test(f))
  assert.equal(termFiles.length, 12, `frontend/src/data/terms 学段文件数应为 12，实际 ${termFiles.length}`)

  const seed = JSON.parse(readFileSync(path.join(ROOT, 'backend/data/seed.json'), 'utf8')).terms
  const cur = JSON.parse(readFileSync(path.join(ROOT, 'backend/data/curriculum.json'), 'utf8')).terms
  assert.equal(Object.keys(seed).length, 12, 'seed.json 学段数应为 12')
  assert.equal(Object.keys(cur).length, 12, 'curriculum.json 学段数应为 12')

  for (const tid of ALL_12_TERMS) {
    assert.ok((seed[tid]?.poems || []).length >= 6, `seed.json/${tid} 古诗数少于 6`)
    assert.ok((cur[tid]?.poems || []).length >= 6, `curriculum.json/${tid} 古诗数少于 6`)
  }

  let totRec = 0
  let totGarden = 0
  let totSent = 0
  for (const tid of ALL_12_TERMS.slice(3)) {
    for (const u of seed[tid].chineseUnits || []) {
      totGarden += (u.garden || []).length
      for (const l of u.lessons || []) {
        const writeSet = new Set(l.chars || [])
        for (const ch of l.recognizeChars || []) {
          assert.ok(/^[\u4e00-\u9fa5]$/.test(ch), `${tid}/${l.title} 非单汉字 ${ch}`)
          assert.ok(!writeSet.has(ch), `${tid}/${l.title} 识字表与写字表重复 ${ch}`)
          totRec++
        }
      }
    }
    for (const eu of seed[tid].englishUnits || []) {
      totSent += (eu.keySentences || []).length
    }
  }
  assert.ok(totRec >= 1640, `recognizeChars 合计不足 1640（实际 ${totRec}）`)
  assert.ok(totGarden >= 158, `garden 合计不足 158（实际 ${totGarden}）`)
  assert.ok(totSent >= 240, `keySentences 合计不足 240（实际 ${totSent}）`)
  return `三处均 12 学期 / seed 古诗全>=6 / 二类字 ${totRec} / 园地 ${totGarden} / 核心句型 ${totSent}`
})

const passed = results.filter((r) => r.ok).length
console.log(`\n[qa] 总结：${passed} / ${results.length} 项通过`)
if (passed !== results.length) {
  process.exit(1)
}
