#!/usr/bin/env node
// 参数化数学出题引擎全量回归测试：319 模板 × 200 种子模糊校验 + 组卷 + 判分模式
import assert from 'node:assert/strict'
import test from 'node:test'

import {
  createSeededRng,
  getAllTemplates,
  generateEnginePaper,
  getEngineModes,
  getEngineUnits,
  getRegisteredTerms,
  getTermTemplates,
  hasTermEngine,
  decAdd,
  decSub,
  decMul,
  decDiv,
  formatNum,
  simplifyFrac,
} from '../frontend/src/utils/math-engine/index.js'
import { assertValidQuestion } from '../frontend/src/utils/math-engine/validators.js'
import { adaptEngineQuestion } from '../frontend/src/utils/engineChallengeAdapter.js'
import { gradeQuestion, toWrongQuestionEntry } from '../frontend/src/utils/mathPaper.js'

const EXPECTED_TEMPLATE_COUNTS = {
  g1_s1: 28,
  g1_s2: 24,
  g2_s1: 24,
  g2_s2: 24,
  g3_s1: 27,
  g3_s2: 26,
  g4_s1: 28,
  g4_s2: 28,
  g5_s1: 28,
  g5_s2: 26,
  g6_s1: 28,
  g6_s2: 28,
}
const TOTAL_TEMPLATES = Object.values(EXPECTED_TEMPLATE_COUNTS).reduce((a, b) => a + b, 0)
const SEEDS_PER_TEMPLATE = 200

function makeWrongAnswer(q) {
  const valid = q.answer.validSets.map((s) => s.map(String))
  if (q.interaction.kind === 'choice') {
    const opts = q.interaction.options.map((o) => String(o.value))
    const bad = opts.find((v) => !valid.some((s) => s[0] === v))
    if (!bad) throw new Error(`选择题无错误选项：${q.templateId}`)
    return [bad]
  }
  const slots = q.interaction.slots || []
  const cand = slots.map((s) => (s.fixedValue !== undefined ? String(s.fixedValue) : '__WRONG__'))
  if (valid.some((s) => s.length === cand.length && s.every((v, i) => v === cand[i]))) {
    throw new Error(`无法构造错误答案：${q.templateId}`)
  }
  return cand
}

test(`引擎注册表：12 个学期共 ${TOTAL_TEMPLATES} 个模板，单元与模式齐全`, () => {
  assert.deepEqual([...getRegisteredTerms()].sort(), Object.keys(EXPECTED_TEMPLATE_COUNTS).sort())
  assert.equal(getAllTemplates().length, TOTAL_TEMPLATES)
  for (const [termId, expected] of Object.entries(EXPECTED_TEMPLATE_COUNTS)) {
    assert.equal(hasTermEngine(termId), true, termId)
    const tpls = getTermTemplates(termId)
    assert.equal(tpls.length, expected, termId)
    const units = getEngineUnits(termId)
    assert.ok(units.length >= 6, `${termId} units`)
    const modes = getEngineModes(termId)
    assert.equal(modes.length, 2, `${termId} modes`)
    assert.ok(tpls.every((t) => t.id.startsWith(`${termId}_u`) && typeof t.generate === 'function'))
    assert.equal(new Set(tpls.map((t) => t.id)).size, tpls.length, `${termId} 模板 id 唯一`)
  }
})

test(`全量模糊测试：${TOTAL_TEMPLATES} 模板 × 200 种子 = ${TOTAL_TEMPLATES * SEEDS_PER_TEMPLATE} 题满足不变量、判分、错题转换与难度配比`, () => {
  let total = 0
  const difficultyCount = { 1: 0, 2: 0, 3: 0 }
  const termCount = {}
  for (const tpl of getAllTemplates()) {
    for (let seed = 1; seed <= SEEDS_PER_TEMPLATE; seed++) {
      const q = tpl.generate(createSeededRng(seed * 31 + 7), () => ++total)
      assertValidQuestion(q)
      assert.equal(q.templateId, tpl.id)
      assert.equal(q.termId, tpl.termId)
      difficultyCount[q.difficulty] = (difficultyCount[q.difficulty] || 0) + 1
      const tc = (termCount[q.termId] ||= { total: 0, 1: 0, 2: 0, 3: 0 })
      tc.total++
      tc[q.difficulty]++
      assert.equal(gradeQuestion(q, q.answer.validSets[0]), true, `${tpl.id} seed=${seed} 正确答案判错`)
      assert.equal(gradeQuestion(q, makeWrongAnswer(q)), false, `${tpl.id} seed=${seed} 错误答案误判为对`)
      const entry = toWrongQuestionEntry(q)
      assert.ok(entry.prompt && entry.answer && entry.explanation, `${tpl.id} 错题本条目非法`)
      assert.ok(Array.isArray(entry.options) && entry.options.length >= 1 &&
        entry.options.every((o) => typeof o === 'string' && o.length > 0), `${tpl.id} 错题本选项非法`)
    }
  }
  assert.equal(total, TOTAL_TEMPLATES * SEEDS_PER_TEMPLATE)
  // 与 doc/闯关乐园参数化引擎接入与题库统计方案.md 的统计表一致
  assert.deepEqual(difficultyCount, { 1: 21600, 2: 27400, 3: 14800 })
  for (const [termId, expected] of Object.entries(EXPECTED_TEMPLATE_COUNTS)) {
    assert.equal(termCount[termId].total, expected * SEEDS_PER_TEMPLATE, `${termId} 题次统计`)
  }
})

test('种子可复现：相同种子生成指纹完全一致的试卷', () => {
  for (const termId of Object.keys(EXPECTED_TEMPLATE_COUNTS)) {
    const units = getEngineUnits(termId)
    const a = generateEnginePaper(termId, `u${units[0].unit}`, { seed: 20261223 })
    const b = generateEnginePaper(termId, `u${units[0].unit}`, { seed: 20261223 })
    assert.deepEqual(a.questions.map((q) => q.fingerprint), b.questions.map((q) => q.fingerprint))
  }
})

test('组卷蓝图：单元卷/期中卷/期末卷题量正确且指纹无重复', () => {
  const seeds = [1, 2, 3, 5, 8, 13, 21, 34]
  for (const termId of Object.keys(EXPECTED_TEMPLATE_COUNTS)) {
    const units = getEngineUnits(termId)
    const modes = getEngineModes(termId)
    for (const seed of seeds) {
      for (const unit of units) {
        const paper = generateEnginePaper(termId, `u${unit.unit}`, { seed, preset: 'challenge' })
        assert.equal(paper.questions.length, 15, `${termId} u${unit.unit} seed=${seed}`)
        const fps = paper.questions.map((q) => q.fingerprint)
        assert.equal(new Set(fps).size, fps.length, `${termId} u${unit.unit} seed=${seed} 重复指纹`)
        fps.forEach((fp, i) => assertValidQuestion(paper.questions[i]))
      }
      for (const mode of modes) {
        const paper = generateEnginePaper(termId, mode.id, { seed })
        assert.equal(paper.questions.length, mode.count, `${termId} ${mode.id} seed=${seed}`)
        const fps = paper.questions.map((q) => q.fingerprint)
        assert.equal(new Set(fps).size, fps.length, `${termId} ${mode.id} seed=${seed} 重复指纹`)
        // 难度递进排序
        const diffs = paper.questions.map((q) => q.difficulty)
        assert.deepEqual(diffs, [...diffs].sort((a, b) => a - b), `${termId} ${mode.id} 难度排序`)
      }
    }
  }
})

test('期中/期末模拟卷：每册各 50 套零重复指纹且覆盖全部对应单元', () => {
  for (const termId of Object.keys(EXPECTED_TEMPLATE_COUNTS)) {
    const modes = getEngineModes(termId)
    for (const mode of modes) {
      const expectedUnits = new Set(mode.units)
      for (let seed = 1; seed <= 50; seed++) {
        const paper = generateEnginePaper(termId, mode.id, { seed })
        assert.equal(paper.questions.length, mode.count, `${termId} ${mode.id} seed=${seed} 题量`)
        const fps = paper.questions.map((q) => q.fingerprint)
        assert.equal(new Set(fps).size, fps.length, `${termId} ${mode.id} seed=${seed} 重复指纹`)
        const covered = new Set(paper.questions.map((q) => q.unit))
        for (const u of expectedUnits) {
          assert.ok(covered.has(u), `${termId} ${mode.id} seed=${seed} 未覆盖单元 u${u}`)
        }
      }
    }
  }
})

test('判分器扩展：exact / numeric / fraction_equiv / unordered_set', () => {
  const base = {
    id: 't1', title: 't', ttsText: 't', explanation: 'e', fingerprint: 'f',
    termId: 'g5_s2', unit: 4, difficulty: 1, interaction: { kind: 'slots', slots: [{}, {}] },
  }
  const exact = { ...base, answer: { matchMode: 'exact', validSets: [['3', '4']] } }
  assert.equal(gradeQuestion(exact, ['3', '4']), true)
  assert.equal(gradeQuestion(exact, ['3', '5']), false)

  const numeric = { ...base, answer: { matchMode: 'numeric', tolerance: 0.001, validSets: [['3.14', '2']] } }
  assert.equal(gradeQuestion(numeric, ['3.1405', '2']), true)
  assert.equal(gradeQuestion(numeric, ['3.15', '2']), false)

  const frac = {
    ...base,
    answer: { matchMode: 'fraction_equiv', requireReduced: true, validSets: [['2', '3']] },
  }
  assert.equal(gradeQuestion(frac, ['2', '3']), true)
  assert.equal(gradeQuestion(frac, ['4', '6']), false)
  assert.equal(gradeQuestion({ ...frac, answer: { ...frac.answer, requireReduced: false } }, ['4', '6']), true)
  assert.equal(gradeQuestion({ ...frac, answer: { ...frac.answer, requireReduced: false } }, ['3', '2']), false)

  const unordered = {
    ...base,
    interaction: { kind: 'slots', slots: [{}, {}, {}] },
    answer: { matchMode: 'unordered_set', validSets: [['2', '3', '5']] },
  }
  assert.equal(gradeQuestion(unordered, ['5', '2', '3']), true)
  assert.equal(gradeQuestion(unordered, ['5', '2', '4']), false)
})

test('精确数学工具：小数运算无浮点尾差、分数化简正确', () => {
  assert.equal(formatNum(decAdd(0.1, 0.2)), '0.3')
  assert.equal(formatNum(decSub(10, 3.6)), '6.4')
  assert.equal(formatNum(decMul(1.2, 0.8)), '0.96')
  assert.equal(formatNum(decDiv(4.5, 0.9)), '5')
  assert.deepEqual(simplifyFrac(12, 18), { n: 2, d: 3 })
})

test('V6 审计门禁：非负/键盘匹配/视觉契约/文本防呆/319 模板闯关适配 100%', () => {
  const BAD_TEXT_RE = /undefined|NaN|\[object|本小猫|本红气球|null°/
  for (const tpl of getAllTemplates()) {
    const grade = Number(tpl.termId.slice(1, 2))
    for (let seed = 1; seed <= 20; seed++) {
      const q = tpl.generate(createSeededRng(seed * 97 + 13))
      assert.ok(!BAD_TEXT_RE.test(q.title), `文本异常(${tpl.id}): ${q.title}`)
      assert.ok(!BAD_TEXT_RE.test(q.explanation || ''), `解析异常(${tpl.id}): ${q.explanation}`)

      if (q.interaction?.kind === 'slots') {
        const kb = q.interaction.keyboardType || 'digits'
        for (const a of q.answer.validSets[0]) {
          const s = String(a)
          if (grade <= 5 && s.trim() !== '' && Number.isFinite(Number(s))) {
            assert.ok(Number(s) >= 0, `1~5年级不应出现负数答案(${tpl.id}): ${s}`)
          }
          if (s.includes('.')) {
            assert.ok(['decimal', 'math_full'].includes(kb), `小数答案缺少小数键盘(${tpl.id}): ${s} kb=${kb}`)
          }
          if (s.includes('-') && !s.startsWith('-0')) {
            assert.ok(['decimal', 'math_full', 'fraction', 'signed'].includes(kb), `负数答案键盘不匹配(${tpl.id}): ${s} kb=${kb}`)
          }
          if (s.includes('/')) {
            assert.ok(['fraction', 'math_full'].includes(kb), `分数答案键盘不匹配(${tpl.id}): ${s} kb=${kb}`)
          }
        }
      }

      if (q.visual) {
        assert.notEqual(q.visual.component, 'SceneVisuals', `禁止双层嵌套 SceneVisuals(${tpl.id})`)
        if (q.visual.component === 'Solid3DSVG') {
          assert.ok(q.visual.props?.dims, `Solid3DSVG 缺少 dims(${tpl.id})`)
        }
        if (q.visual.component === 'BraceEquationSVG') {
          const lc = Number(q.visual.props?.leftCount || 0)
          const rc = Number(q.visual.props?.rightCount || 0)
          assert.ok(lc <= 20 && rc <= 20, `BraceEquationSVG 图标过多(${tpl.id}): left=${lc} right=${rc}`)
        }
      }

      const adapted = adaptEngineQuestion(q, createSeededRng(seed * 131 + 5))
      assert.ok(adapted, `闯关适配失败(${tpl.id} seed=${seed})`)
      assert.ok(Array.isArray(adapted.options) && adapted.options.length >= 2, `闯关选项不足(${tpl.id})`)
      assert.ok(adapted.options.includes(adapted.answer), `闯关答案不在选项中(${tpl.id})`)
    }
  }
})
