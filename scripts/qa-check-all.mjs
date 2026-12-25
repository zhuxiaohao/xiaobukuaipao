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
      if (/\bpy-(0\.5|1)\b/.test(tag) && !tag.includes('tablet-touch-btn') && !tag.includes('admin-touch-btn')) {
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
  assert.equal(errs.length, 0, errs.join(' | '))
  return `零 v-html / 零动态 Tailwind 拼接 / T4 目标文件全达标（存量紧凑按钮待专项清理: ${legacyTouchWarnings} 处）`
})

const passed = results.filter((r) => r.ok).length
console.log(`\n[qa] 总结：${passed} / ${results.length} 项通过`)
if (passed !== results.length) {
  process.exit(1)
}
