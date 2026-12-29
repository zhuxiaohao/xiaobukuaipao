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
import { defaultCapabilitiesForTerm } from '../shared/term-meta.mjs'
import { buildLearningDiagnosis } from '../frontend/src/utils/learningDiagnosis.js'
import { BRAIN_CATEGORIES, generateBrainQuestion } from '../frontend/src/utils/mathBrainGen.js'
import { sortTopicsForGrade, sortTopicsForTerm, filterTopicsForTerm, MATH_INTERACTIVE_TOPICS } from '../frontend/src/components/math-interactive/topicsConfig.js'
import {
  generateNumberBondQuestion,
  generateFrogLineQuestion,
  generateBundleSticksQuestion,
  generateCookieDivisionQuestion,
  generatePizzaFractionQuestion,
  generateGeometryCutQuestion,
  generateEquationQuestion,
  generateDecimalShiftQuestion,
  generateFractionAreaQuestion,
  generateSolidVolumeQuestion,
  generatePercentRatioQuestion,
  roundDec,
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

const _fileTextCache = new Map()
function readTextCached(rel) {
  const norm = rel.replace(/\\/g, '/')
  if (!_fileTextCache.has(norm)) {
    _fileTextCache.set(norm, readFileSync(path.join(ROOT, norm), 'utf8'))
  }
  return _fileTextCache.get(norm)
}
const _walkCache = new Map()
function walkFilesCached(relDir, exts) {
  const key = `${relDir}|${exts.join(',')}`
  if (!_walkCache.has(key)) _walkCache.set(key, walkFiles(relDir, exts))
  return _walkCache.get(key)
}

// 1. UTF-8 编码与乱码扫描
runGate('1/7', 'UTF-8 编码与乱码扫描', () => {
  const files = [
    ...walkFilesCached('frontend/src', ['.js', '.mjs', '.vue', '.json']),
    ...walkFilesCached('frontend/admin/src', ['.js', '.mjs', '.vue', '.json']),
    ...walkFilesCached('backend/server', ['.js', '.mjs', '.vue', '.json']),
  ]
  const hits = []
  for (const rel of files) {
    const text = readTextCached(rel)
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
    const txt = readTextCached(rel)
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
    const txt = readTextCached(rel)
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
  for (const rel of walkFilesCached('frontend/src', ['.vue'])) {
    const txt = readTextCached(rel)
    if (txt.includes('fixed inset-0') && !/role="(dialog|alertdialog)"/.test(txt)) {
      modalA11yMissing.push(rel)
    }
  }
  if (modalA11yMissing.length) errs.push(`弹窗缺失 role="dialog"/"alertdialog": ${modalA11yMissing.join(', ')}`)

  // V2.4 防回归：多孩 KeepAlive 按 childId 隔离（切娃清空旧缓存槽位）
  const appVue = readTextCached('frontend/src/App.vue')
  const keepAliveLines = appVue.split(/\r?\n/).filter((line) => line.includes('<KeepAlive'))
  if (!keepAliveLines.length || !keepAliveLines.some((line) => line.includes('childId'))) {
    errs.push('App.vue <KeepAlive> 缺失 childId 隔离 key（多孩切换会串台）')
  }

  // V2.4 防回归：全站语音停音 100% 配对（0 豁免）
  const speakNoStop = []
  for (const rel of walkFilesCached('frontend/src', ['.vue'])) {
    const txt = readTextCached(rel)
    if (/\b(?:speak|speakParagraphs)\s*\(/.test(txt) && !txt.includes('stopSpeaking')) {
      speakNoStop.push(rel)
    }
  }
  if (speakNoStop.length) errs.push(`调用 speak()/speakParagraphs() 但未配对 stopSpeaking: ${speakNoStop.join(', ')}`)

  // V2.8 T1 防回归：禁止残留裸 defineAsyncComponent(（排除 utils/asyncTab.js）
  const bareAsyncHits = []
  for (const rel of walkFilesCached('frontend/src', ['.vue', '.js'])) {
    if (rel.replace(/\\/g, '/').endsWith('frontend/src/utils/asyncTab.js')) continue
    const txt = readTextCached(rel)
    if (/\bdefineAsyncComponent\s*\(/.test(txt)) bareAsyncHits.push(rel)
  }
  if (bareAsyncHits.length) errs.push(`残留裸 defineAsyncComponent: ${bareAsyncHits.join(', ')}`)

  // V2.9 T0 防回归：禁止 MathModule/ChineseModule 内层 KeepAlive 包裹带 activeTerm 动态 key 的异步子组件
  for (const modRel of ['frontend/src/components/MathModule.vue', 'frontend/src/components/ChineseModule.vue']) {
    const modTxt = readTextCached(modRel)
    if (/<KeepAlive[\s\S]*?<component[^>]*:is="activeSubComponent"[^>]*activeTerm/.test(modTxt)) {
      errs.push(`${modRel} 存在 KeepAlive 包裹带 activeTerm 动态 key 的异步子组件（易引发白屏）`)
    }
  }
  const mpTxt = readTextCached('frontend/src/components/MathPaperModule.vue')
  if (!/import\s*\{[^}]*\bactiveTerm\b[^}]*\}\s*from\s*['"]\.\.\/store\/app\.js['"]/.test(mpTxt) || !/activeTerm\.value/.test(mpTxt)) {
    errs.push('frontend/src/components/MathPaperModule.vue 未统一导入并使用 activeTerm')
  }

  // V2.9.1 H1/H3 防回归：UnifiedReviewRunner 必须挂载配图与无图兜底，MathPaperHall 必须 v-else 兜底
  const reviewTxt = readFileSync(path.join(ROOT, 'frontend/src/components/review/UnifiedReviewRunner.vue'), 'utf8')
  if (!reviewTxt.includes('WrongVisualPreview') || !reviewTxt.includes('isMissingRequiredVisual')) {
    errs.push('frontend/src/components/review/UnifiedReviewRunner.vue 缺少 WrongVisualPreview 或 isMissingRequiredVisual')
  }
  if (!/<MathPaperHall[\s\S]*?v-else\b/.test(mpTxt)) {
    errs.push('frontend/src/components/MathPaperModule.vue 的 MathPaperHall 缺少 v-else 兜底')
  }

  // V2.9.2 防回归：禁止重新引入 VitePWA / virtual:pwa-register，并确保自毁 sw.js 与 vite:preloadError 存在
  const viteCfgTxt = readFileSync(path.join(ROOT, 'frontend/vite.config.js'), 'utf8')
  if (/\bVitePWA\b|vite-plugin-pwa/.test(viteCfgTxt)) errs.push('frontend/vite.config.js 仍包含 VitePWA / vite-plugin-pwa')
  const appTxt = readFileSync(path.join(ROOT, 'frontend/src/App.vue'), 'utf8')
  if (appTxt.includes('virtual:pwa-register')) errs.push('frontend/src/App.vue 仍引用 virtual:pwa-register')
  const swPath = path.join(ROOT, 'frontend/public/sw.js')
  if (!existsSync(swPath) || !readFileSync(swPath, 'utf8').includes('unregister()')) {
    errs.push('frontend/public/sw.js 缺失或未包含 unregister()')
  }
  const mainTxt = readFileSync(path.join(ROOT, 'frontend/src/main.js'), 'utf8')
  if (!mainTxt.includes('vite:preloadError')) errs.push('frontend/src/main.js 缺少 vite:preloadError 处理')

  // V2.9.3 防回归：主题变量 / 离线语音包清理 / 6 种思维图示 / 试卷大厅空态卡片 / 拆除第 3 层 KeepAlive
  if (appTxt.includes('bg-[#FAF6ED]')) errs.push('frontend/src/App.vue 仍残留硬编码 bg-[#FAF6ED]')
  const backupTxt = readFileSync(path.join(ROOT, 'frontend/src/components/parent/ParentBackupPanel.vue'), 'utf8')
  if (backupTxt.includes('offlineAudioPack')) errs.push('ParentBackupPanel.vue 仍引用失效的 offlineAudioPack')
  const wvpTxt = readFileSync(path.join(ROOT, 'frontend/src/components/math-paper/WrongVisualPreview.vue'), 'utf8')
  for (const vt of ['magic_grid', 'travel_line', 'tree_line', 'assumption_bars', 'surplus_bars', 'logic_table']) {
    if (!wvpTxt.includes(vt)) errs.push(`WrongVisualPreview.vue 缺少思维图示类型: ${vt}`)
  }
  const mphTxt = readFileSync(path.join(ROOT, 'frontend/src/components/math-paper/MathPaperHall.vue'), 'utf8')
  const sphTxt = readFileSync(path.join(ROOT, 'frontend/src/components/papers/SubjectPaperHall.vue'), 'utf8')
  if (!mphTxt.includes('!filteredCatalog.length')) errs.push('MathPaperHall.vue 缺少空态提示卡片')
  if (!sphTxt.includes('!filteredCatalog.length')) errs.push('SubjectPaperHall.vue 缺少空态提示卡片')
  const crhTxt = readFileSync(path.join(ROOT, 'frontend/src/components/chinese/ChineseReadingHub.vue'), 'utf8')
  if (crhTxt.includes('<KeepAlive')) errs.push('ChineseReadingHub.vue 仍残留内层 KeepAlive')

  // V2.9.4 防回归：暗色打印隔离与对比度 / 静音持久化 / 交卷确认 / 弹窗 A11y / 拼读音频清理
  const styleTxt = readFileSync(path.join(ROOT, 'frontend/src/style.css'), 'utf8')
  const screenIdx = styleTxt.indexOf('@media screen')
  const darkRuleIdx = styleTxt.indexOf("html[data-theme='dark'] .bg-amber-50")
  if (screenIdx < 0 || darkRuleIdx < screenIdx) errs.push('style.css 的 dark 模式覆写未包裹在 @media screen 内')
  if (!styleTxt.includes("html[data-theme='dark'] .bg-stone-100") || !styleTxt.includes("html[data-theme='dark'] input")) {
    errs.push('style.css 缺少 dark 模式下 .bg-stone-100 或 input 覆写')
  }
  const crlTxt = readFileSync(path.join(ROOT, 'frontend/src/components/chinese/ChineseReadingLab.vue'), 'utf8')
  const cwcTxt = readFileSync(path.join(ROOT, 'frontend/src/components/chinese/ChineseWritingCoach.vue'), 'utf8')
  if (crlTxt.includes('bg-[#FFFDF7]') || cwcTxt.includes('bg-[#FFFDF7]')) errs.push('语文阅读/写作仍残留 bg-[#FFFDF7]')
  const audioTxt = readFileSync(path.join(ROOT, 'frontend/src/utils/audio.js'), 'utf8')
  if (!audioTxt.includes('xiaobu_v2_muted')) errs.push('audio.js 缺少 xiaobu_v2_muted 静音持久化')
  const mprTxt = readFileSync(path.join(ROOT, 'frontend/src/components/math-paper/MathPaperRunner.vue'), 'utf8')
  const sprTxt = readFileSync(path.join(ROOT, 'frontend/src/components/papers/SubjectPaperRunner.vue'), 'utf8')
  if (!mprTxt.includes('showModal')) errs.push('MathPaperRunner.vue 缺少交卷前 showModal 确认')
  if (!sprTxt.includes('showModal')) errs.push('SubjectPaperRunner.vue 缺少交卷前 showModal 确认')
  const vqmTxt = readFileSync(path.join(ROOT, 'frontend/src/components/english/vocab/VocabQuizModal.vue'), 'utf8')
  if (!vqmTxt.includes('useDialogA11y')) errs.push('VocabQuizModal.vue 缺少 useDialogA11y')
  const phTxt = readFileSync(path.join(ROOT, 'frontend/src/components/PhonicsLab.vue'), 'utf8')
  if (!phTxt.includes('onBeforeUnmount(stopSpeaking)')) errs.push('PhonicsLab.vue 缺少 onBeforeUnmount(stopSpeaking)')

  // V2.9.5 防回归：高年级口算能力阶梯 / 实体键盘 / 时间戳倒计时 / 描红 CDN 超时降级
  const g3Math = defaultCapabilitiesForTerm('g3_s1').math
  const g4Math = defaultCapabilitiesForTerm('g4_s1').math
  const g5Math = defaultCapabilitiesForTerm('g5_s1').math
  const g6Math = defaultCapabilitiesForTerm('g6_s1').math
  if (!g4Math.includes('mul_2x2') || !g4Math.includes('decimal_add_sub') || g4Math.join(',') === g3Math.join(',')) {
    errs.push('g4_s1 默认数学能力未升级至四年级阶梯')
  }
  if (!g5Math.includes('decimal_mul_div') || !g5Math.includes('simple_eq')) {
    errs.push('g5_s1 默认数学能力缺少 decimal_mul_div / simple_eq')
  }
  if (!g6Math.includes('percent_calc') || !g6Math.includes('ratio_calc')) {
    errs.push('g6_s1 默认数学能力缺少 percent_calc / ratio_calc')
  }
  if (!existsSync(path.join(ROOT, 'frontend/src/composables/useMathKeyboard.js'))) {
    errs.push('缺少 frontend/src/composables/useMathKeyboard.js')
  }
  for (const kbRel of [
    'frontend/src/components/math/MathCalcPractice.vue',
    'frontend/src/components/math/MathSprintGame.vue',
    'frontend/src/components/math-paper/MathPaperRunner.vue',
  ]) {
    if (!readFileSync(path.join(ROOT, kbRel), 'utf8').includes('useMathKeyboard')) {
      errs.push(`${kbRel} 未接入 useMathKeyboard`)
    }
  }
  const spTxt = readFileSync(path.join(ROOT, 'frontend/src/components/math/MathSprintGame.vue'), 'utf8')
  if (!spTxt.includes('Date.now()')) errs.push('MathSprintGame.vue 未使用 Date.now() 驱动倒计时')
  const hwTxt = readFileSync(path.join(ROOT, 'frontend/src/components/chinese/ChineseHanziWriter.vue'), 'utf8')
  if (!hwTxt.includes('onLoadCharDataSuccess') || !hwTxt.includes('loadTimeoutId')) {
    errs.push('ChineseHanziWriter.vue 缺少 onLoadCharDataSuccess 或超时降级清理逻辑')
  }

  // V2.9.6 防回归：古诗 12 学期讲解 / 键盘弹窗防穿透 / 家长退出状态重置 / AI 本地自然日配额
  const cpvTxt = readFileSync(path.join(ROOT, 'frontend/src/components/chinese/ChinesePoemVault.vue'), 'utf8')
  if (!cpvTxt.includes('activeTerm.value') || /poemTermFilter\.value\s*===\s*'current'\s*\?\s*'g1_s1'/.test(cpvTxt)) {
    errs.push('ChinesePoemVault.vue 仍硬编码 g1_s1 或未接入 activeTerm')
  }
  const umkTxt = readFileSync(path.join(ROOT, 'frontend/src/composables/useMathKeyboard.js'), 'utf8')
  if (!umkTxt.includes('[role="dialog"][aria-modal="true"]')) {
    errs.push('useMathKeyboard.js 缺少通用模态弹窗防穿透守卫')
  }
  const pdTxt = readFileSync(path.join(ROOT, 'frontend/src/components/ParentDashboard.vue'), 'utf8')
  if (!pdTxt.includes("ui.tab = 'today'") || !pdTxt.includes('Object.assign(ui.sub')) {
    errs.push('ParentDashboard.vue logout() 未安全重置 ui.tab 与 ui.sub')
  }
  const aiTxt = readFileSync(path.join(ROOT, 'backend/server/routes/ai-routes.mjs'), 'utf8')
  if (!aiTxt.includes('localDateStr') || aiTxt.includes('toISOString().slice(0, 10)')) {
    errs.push('ai-routes.mjs 未使用 localDateStr 计算日配额日期')
  }

  assert.equal(errs.length, 0, errs.join(' | '))
  return `零 v-html / 零动态 Tailwind 拼接 / 全站弹窗 A11y 达标 / T4 与紧凑按钮门禁达标（剩余未扩展: ${legacyTouchWarnings} 处）/ 多孩 KeepAlive 隔离与全站停音 100% 配对`
})

// 8. 玩算理 15 玩法 12 学期精确联动与 11 类生成器压力测试（11 × 200 = 2200 题）
const LAB_12_TERMS = ['g1_s1', 'g1_s2', 'g2_s1', 'g2_s2', 'g3_s1', 'g3_s2', 'g4_s1', 'g4_s2', 'g5_s1', 'g5_s2', 'g6_s1', 'g6_s2']
runGate('8/8', '玩算理 12 学期排序与 11 类生成器压力测试', () => {
  assert.equal(MATH_INTERACTIVE_TOPICS.length, 15, '玩法总数应为 15')
  const g1s1 = filterTopicsForTerm('g1_s1', false).map((t) => t.id)
  assert.equal(g1s1[0], 'bond', '一上首位推荐应为彩珠分合机')
  assert.ok(!g1s1.includes('break10') && !g1s1.includes('sticks'), '一上不应推荐破十法/小棒捆十')
  const g1s2 = filterTopicsForTerm('g1_s2', false).map((t) => t.id)
  assert.ok(g1s2.includes('break10') && g1s2.includes('sticks'), '一下应包含破十法/小棒捆十')
  const g2s1 = filterTopicsForTerm('g2_s1', false).map((t) => t.id)
  assert.equal(g2s1[0], 'mul', '二上首位推荐应为乘法点阵')
  assert.ok(!g2s1.includes('cookie_div'), '二上不应推荐分饼干除法')
  const g2s2 = filterTopicsForTerm('g2_s2', false).map((t) => t.id)
  assert.equal(g2s2[0], 'cookie_div', '二下首位推荐应为分饼干除法')
  const g4s2 = filterTopicsForTerm('g4_s2', false).map((t) => t.id)
  assert.ok(g4s2.includes('decimal_shift') && g4s2.includes('geo_cut'), '四下应包含小数点搬家/图形割补')
  const g5s2 = filterTopicsForTerm('g5_s2', false).map((t) => t.id)
  assert.ok(g5s2.includes('solid_vol') && g5s2.includes('eq_balance') && g5s2.includes('frac_area'), '五下应包含立体体积/方程/分数网格')
  const g6s1 = filterTopicsForTerm('g6_s1', false).map((t) => t.id)
  assert.ok(g6s1.length >= 5 && g6s1.includes('percent_ratio') && g6s1.includes('frac_area') && g6s1.includes('eq_balance') && g6s1.includes('geo_cut'), '六上推荐列表异常')
  const g6s2 = filterTopicsForTerm('g6_s2', false).map((t) => t.id)
  assert.ok(g6s2.length >= 4 && g6s2.includes('percent_ratio') && g6s2.includes('solid_vol') && g6s2.includes('eq_balance') && g6s2.includes('frac_area'), '六下推荐列表异常')
  assert.equal(sortTopicsForTerm('g1_s1')[0].id, 'bond', '一上首位推荐应为彩珠分合机')
  assert.equal(sortTopicsForGrade(1)[0].id, 'break10', '1 年级兼容排序（默认一下）首位应为破十法')
  assert.ok(sortTopicsForGrade(6).slice(0, 4).some((t) => t.id === 'eq_balance'), '6 年级兼容排序前 4 应包含神秘礼盒方程')
  assert.equal(sortTopicsForTerm('g6_s2')[0].id, 'percent_ratio', '六下排序首位应为百分数与比例尺')

  const checkOpts = (label, opts, ans, expectedLen = 4, maxDec = 3) => {
    assert.equal(opts.length, expectedLen, `${label} 选项数量不为 ${expectedLen}`)
    assert.equal(new Set(opts.map(String)).size, opts.length, `${label} 存在重复选项: ${opts.join(',')}`)
    assert.ok(opts.includes(ans), `${label} 答案 ${ans} 不在选项内: ${opts.join(',')}`)
    const decRe = new RegExp(`\\.\\d{${maxDec + 1},}`)
    for (const o of opts) {
      const s = String(o)
      assert.ok(!/NaN|undefined/.test(s) && !decRe.test(s), `${label} 选项异常: ${s}`)
    }
  }
  const checkStr = (label, str, maxDec = 3) => {
    const s = String(str ?? '')
    const decRe = new RegExp(`\\.\\d{${maxDec + 1},}`)
    assert.ok(!/NaN|undefined/.test(s) && !decRe.test(s), `${label} 文本异常: ${s}`)
  }

  const g6s1GeoShapes = new Set()
  const g6s1EqTypes = new Set()
  const g6s2EqTypes = new Set()
  const g6s1PizzaModes = new Set()

  for (let i = 0; i < 200; i++) {
    const term = LAB_12_TERMS[i % LAB_12_TERMS.length]
    const b = generateNumberBondQuestion(term)
    assert.ok(b.total >= 5 && b.total <= 10 && b.targetLeft + b.targetRight === b.total && b.targetRight > 0)
    checkOpts('bond', b.options, b.targetRight, 4)

    const f = generateFrogLineQuestion(term)
    assert.ok(f.ans >= f.min && f.ans <= f.max && f.step > 0)
    checkOpts('frog', f.options, f.ans, 4)

    const s = generateBundleSticksQuestion(term)
    assert.ok(s.ans > 0 && (s.mode === 'add' ? s.a + s.b === s.ans : s.a - s.b === s.ans))
    checkOpts('sticks', s.options, s.ans, 4)

    const c = generateCookieDivisionQuestion(term)
    assert.ok(c.remainder >= 0 && c.remainder < c.divisor && c.divisor * c.quotient + c.remainder === c.total)
    checkOpts('cookie', c.qOptions, c.quotient, 4)

    const p = generatePizzaFractionQuestion(term)
    if (p.mode === 'equiv') {
      assert.equal(p.left.n * p.targetDen, p.targetNum * p.left.d)
      assert.ok(Array.isArray(p.cutChoices) && p.cutChoices.includes(p.targetDen), `pizza:equiv cutChoices 异常`)
    } else if (p.mode === 'compare') {
      assert.ok(['>', '<', '='].includes(p.sign))
    } else if (p.mode === 'add') {
      assert.ok(p.sumNum > 0 && p.sumNum <= p.commonD)
      checkOpts('pizza:add', p.options, `${p.sumNum}/${p.commonD}`, 4)
    } else if (p.mode === 'sub') {
      assert.ok(p.diffNum > 0 && p.diffNum < p.commonD)
      checkOpts('pizza:sub', p.options, `${p.diffNum}/${p.commonD}`, 4)
    } else {
      checkOpts(`pizza:${p.mode}`, p.options, p.ansStr, 4)
    }

    const geo = generateGeometryCutQuestion(term)
    assert.ok(geo.area > 0)
    checkOpts(`geo:${geo.shape}`, geo.options, geo.area, 4)
    checkStr('geo:formula', geo.formula)

    const eq = generateEquationQuestion(term)
    assert.ok(eq.x > 0)
    if (eq.type === 'paren') assert.equal(eq.a * (eq.x + eq.b), eq.c)
    else if (eq.type === 'decimal_two_step') assert.ok(Math.abs(eq.k * eq.x + eq.b - eq.c) < 1e-6)
    else if (eq.type === 'both_sides') assert.equal(eq.a * eq.x + eq.b, eq.cCoef * eq.x + eq.dConst)
    else if (eq.type === 'proportion') assert.equal(eq.propC * eq.x, eq.a * eq.propB)
    else assert.equal(eq.k * eq.x + eq.b, eq.c)
    checkOpts(`eq:${eq.type}`, eq.options, eq.x, 4)
    checkStr('eq:equation', eq.equation)

    const ds = generateDecimalShiftQuestion(term)
    if (ds.mode === 'shift') {
      assert.equal(roundDec(ds.base * (10 ** ds.shiftSteps), 4), ds.answer, `decimal_shift 恒等式失败: ${ds.formula}`)
    } else {
      assert.equal(roundDec(ds.factorA * ds.factorB, 3), ds.answer, `decimal_shift 乘法失败: ${ds.formula}`)
    }
    checkOpts(`decimal_shift:${ds.mode}`, ds.options, ds.answer, 4, 4)
    checkStr('decimal_shift:formula', ds.formula, 4)

    const fa = generateFractionAreaQuestion(term)
    const expectedFa = fa.mode === 'mul'
      ? (fa.a.n * fa.b.n) / (fa.a.d * fa.b.d)
      : fa.mode === 'div_int'
        ? (fa.a.n / fa.a.d) / fa.b
        : (fa.a.n / fa.a.d) / (fa.b.n / fa.b.d)
    assert.ok(Math.abs(expectedFa - fa.ansVal) < 1e-9, `frac_area 误差超限: ${fa.formula}`)
    checkOpts(`frac_area:${fa.mode}`, fa.options, fa.ansStr, 4)
    checkStr('frac_area:formula', fa.formula)

    const sv = generateSolidVolumeQuestion(term)
    if (sv.shape === 'cylinder') {
      const baseArea = roundDec(3.14 * sv.dims.r * sv.dims.r, 2)
      const sideArea = roundDec(2 * 3.14 * sv.dims.r * sv.dims.h, 2)
      const expectedSv = sv.mode === 'volume' ? roundDec(baseArea * sv.dims.h, 2) : roundDec(2 * baseArea + sideArea, 2)
      assert.ok(Math.abs(expectedSv - sv.answer) < 1e-6, `solid_vol 圆柱公式失败: ${sv.formula}`)
    } else {
      const { l, w, h } = sv.dims
      const expectedSv = sv.mode === 'volume' ? l * w * h : 2 * (l * w + l * h + w * h)
      assert.ok(Math.abs(expectedSv - sv.answer) < 1e-6, `solid_vol 长正方体公式失败: ${sv.formula}`)
    }
    checkOpts(`solid_vol:${sv.shape}:${sv.mode}`, sv.options, sv.answer, 4)
    checkStr('solid_vol:formula', sv.formula)

    const pr = generatePercentRatioQuestion(term)
    if (pr.mode === 'scale_map') {
      const expectedKm = roundDec((pr.given.mapCm * pr.given.scaleDen) / 100000, 2)
      assert.ok(Math.abs(expectedKm - pr.given.actualKm) < 1e-6, `percent_ratio 比例尺失败: ${pr.formula}`)
    } else if (pr.mode === 'reverse_percent') {
      assert.ok(Math.abs((pr.given.orig * pr.given.pct) / 100 - pr.given.salePrice) < 1e-6, `percent_ratio 逆求原价失败: ${pr.formula}`)
    } else {
      const expectedSale = roundDec((pr.given.orig * pr.given.pct) / 100, 2)
      const expectedAns = pr.given.askSaved ? roundDec(pr.given.orig - expectedSale, 2) : expectedSale
      assert.ok(Math.abs(expectedAns - pr.answer) < 1e-6, `percent_ratio 折扣失败: ${pr.formula}`)
    }
    checkOpts(`percent_ratio:${pr.mode}`, pr.options, pr.answer, 4)
    checkStr('percent_ratio:formula', pr.formula)

    g6s1GeoShapes.add(generateGeometryCutQuestion('g6_s1').shape)
    g6s1EqTypes.add(generateEquationQuestion('g6_s1').type)
    g6s2EqTypes.add(generateEquationQuestion('g6_s2').type)
    g6s1PizzaModes.add(generatePizzaFractionQuestion('g6_s1').mode)
  }

  assert.ok(g6s1GeoShapes.has('circle') && g6s1GeoShapes.has('ring'), `六上图形割补缺少圆/圆环: ${[...g6s1GeoShapes]}`)
  assert.ok(g6s1EqTypes.has('paren') && g6s1EqTypes.has('decimal_two_step'), `六上方程缺少括号/小数: ${[...g6s1EqTypes]}`)
  assert.ok(g6s2EqTypes.has('both_sides') && g6s2EqTypes.has('proportion'), `六下方程缺少双边/比例: ${[...g6s2EqTypes]}`)
  assert.ok(g6s1PizzaModes.has('convert'), `六上分数缺少互化: ${[...g6s1PizzaModes]}`)
  return '15 玩法 12 学期排序正确，11 类 × 200 题 = 2200 题零异常，高段真分化校验通过'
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
