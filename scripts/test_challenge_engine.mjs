#!/usr/bin/env node
// 闯关乐园参数化引擎接入回归测试：12 学期 TOC、关卡出题、选项唯一、错题本与回滚开关
import assert from 'node:assert/strict'
import test from 'node:test'

import { TEXTBOOK_TOC } from '../shared/textbookToc.js'
import { TERM_LABELS, TERM_SHORT_LABELS, TERM_ORDER } from '../shared/term-meta.mjs'
import { getTermTemplates, hasTermEngine } from '../frontend/src/utils/math-engine/index.js'
import {
  ENGINE_KIND_MAP,
  USE_ENGINE_FOR_CHALLENGE,
  adaptEngineQuestion,
  buildEngineChallengeQuestions,
} from '../frontend/src/utils/engineChallengeAdapter.js'
import { buildChallengeSubjects, buildLevelQuestions } from '../frontend/src/utils/challenge.js'

const ALL_TERMS = Object.keys(TEXTBOOK_TOC).sort()
const ROUNDS = 10

test('教材目录：12 学期齐全，旧 3 册后台题库顺序与标签不变，9 册引擎关卡模板绑定合法', () => {
  assert.equal(ALL_TERMS.length, 12)
  assert.equal(TERM_ORDER.length, 12)
  assert.equal(TERM_ORDER[0], 'g1_s1')
  assert.equal(TERM_ORDER[TERM_ORDER.length - 1], 'g6_s2')
  for (const id of ALL_TERMS) {
    assert.ok(TERM_LABELS[id] && TERM_SHORT_LABELS[id], `${id} 标签缺失`)
    assert.equal(hasTermEngine(id), true, `${id} 引擎未注册`)
    const chapters = TEXTBOOK_TOC[id]?.math?.chapters || []
    assert.ok(chapters.length >= 10, `${id} 数学关卡不足`)
    const ids = new Set()
    const tplIds = new Set(getTermTemplates(id).map((t) => t.id))
    for (const ch of chapters) {
      assert.ok(!ids.has(ch.id), `${id} 重复关卡 id ${ch.id}`)
      ids.add(ch.id)
      assert.ok(ch.title && ch.group, `${id}/${ch.id} 缺少标题或分组`)
      if (ch.kind === 'engine') {
        assert.ok(Array.isArray(ch.templateIds) && ch.templateIds.length > 0, `${id}/${ch.id} 缺少 templateIds`)
        for (const tid of ch.templateIds) {
          assert.ok(tplIds.has(tid), `${id}/${ch.id} 绑定了不存在的模板 ${tid}`)
        }
      } else {
        assert.ok(ENGINE_KIND_MAP[id]?.[ch.kind] || ['direction', 'bodyruler'].includes(ch.kind), `${id}/${ch.kind} 无映射也无回退`)
      }
    }
  }
  // 旧 3 册关卡数量保持不变（57 关）
  assert.equal(TEXTBOOK_TOC.g1_s1.math.chapters.length, 21)
  assert.equal(TEXTBOOK_TOC.g1_s2.math.chapters.length, 18)
  assert.equal(TEXTBOOK_TOC.g2_s1.math.chapters.length, 18)
})

test('关卡结构：12 学期数学关卡均可生成，进度 key 与解锁顺序稳定', () => {
  const baseCur = { chineseUnits: [], englishUnits: [], poems: [] }
  let totalLevels = 0
  for (const id of ALL_TERMS) {
    const built = buildChallengeSubjects(baseCur, TEXTBOOK_TOC[id], id)
    const math = built.subjects.find((s) => s.id === 'math')
    assert.ok(math && math.groups.length > 0, `${id} 数学学科缺失`)
    for (const g of math.groups) {
      for (const lv of g.items) {
        assert.equal(lv.playable, true)
        assert.equal(lv.subject, 'math')
        assert.equal(lv.termId, id)
        assert.ok(lv.key.startsWith(`${id}::math::`), `${id} 关卡 key 异常：${lv.key}`)
        totalLevels++
      }
    }
  }
  assert.equal(totalLevels, 190)
})

test(`闯关出题：190 关 × ${ROUNDS} 轮，引擎题选项唯一、含正确答案、图形与解析合法`, () => {
  assert.equal(USE_ENGINE_FOR_CHALLENGE, true)
  let engineQuestions = 0
  let fallbackQuestions = 0
  for (const id of ALL_TERMS) {
    const chapters = TEXTBOOK_TOC[id].math.chapters
    for (const ch of chapters) {
      const level = {
        ...ch, termId: id, subject: 'math', playable: true,
        key: `${id}::math::${ch.id}`,
      }
      for (let r = 0; r < ROUNDS; r++) {
        const qs = buildLevelQuestions(level, {})
        assert.equal(qs.length, 5, `${id}/${ch.id} 题量异常`)
        for (const q of qs) {
          assert.equal(q.subject, 'math')
          assert.ok(typeof q.prompt === 'string' && q.prompt.length > 0, `${id}/${ch.id} 题干为空`)
          assert.ok(Array.isArray(q.options) && q.options.length >= 2, `${id}/${ch.id} 选项不足`)
          assert.equal(new Set(q.options).size, q.options.length, `${id}/${ch.id} 选项重复`)
          assert.ok(q.options.includes(q.answer), `${id}/${ch.id} 选项缺少标准答案`)
          if (q.templateId) {
            engineQuestions++
            assert.ok(q.difficultyLabel, `${id}/${ch.id} 缺少难度徽章`)
            if (q.visual) {
              assert.ok(q.visual.component && q.visual.props, `${id}/${ch.id} 图形 props 非法`)
            }
          } else {
            fallbackQuestions++
          }
        }
      }
    }
  }
  assert.ok(engineQuestions > 9000, `引擎题过少：${engineQuestions}`)
  assert.ok(fallbackQuestions > 0, '旧回退路径未生效')
})

test('适配层：choice / 整数 / 小数 / 分数 / 多槽 / 单位文本答案均生成合法选项', () => {
  const base = {
    title: '测试题',
    explanation: '解析',
    templateId: 't1',
    difficulty: 1,
    visual: null,
    interaction: { kind: 'slots', slots: [{}, {}], slotLayout: 'fraction' },
    answer: { matchMode: 'exact', validSets: [['3', '4']] },
  }
  const frac = adaptEngineQuestion(base, Math.random)
  assert.ok(frac && frac.answer === '3/4' && frac.options.includes('3/4') && frac.options.length === 4)

  const choice = adaptEngineQuestion({
    ...base,
    interaction: { kind: 'choice', options: [{ value: 'A', label: '甲' }, { value: 'B', label: '乙' }, { value: 'C', label: '丙' }] },
    answer: { matchMode: 'exact', validSets: [['乙']] },
  }, Math.random)
  assert.ok(choice && choice.answer === '乙' && choice.options.length === 3)

  const multi = adaptEngineQuestion({
    ...base,
    interaction: { kind: 'slots', slots: [{}, {}, {}] },
    answer: { matchMode: 'exact', validSets: [['12', '13', '23']] },
  }, Math.random)
  assert.ok(multi && multi.answer === '12，13，23' && multi.options.length === 4)

  const unit = adaptEngineQuestion({
    ...base,
    interaction: { kind: 'slots', slots: [{}] },
    answer: { matchMode: 'exact', validSets: [['3时15分']] },
  }, Math.random)
  assert.ok(unit && unit.answer === '3时15分' && unit.options.length === 4)

  const emoji = adaptEngineQuestion({
    ...base,
    interaction: { kind: 'slots', slots: [{}] },
    answer: { matchMode: 'exact', validSets: [['🐱']] },
  }, Math.random)
  assert.ok(emoji && emoji.answer === '🐱' && emoji.options.length === 4)
})
