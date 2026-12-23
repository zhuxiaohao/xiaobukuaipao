#!/usr/bin/env node
import assert from 'node:assert/strict'
import { DEFAULT_CURRICULUM, buildTermOptions } from '../frontend/src/data/curriculum.js'
import { getTextbookToc } from '../frontend/src/data/textbookToc.js'
import { buildChallengeSubjects, buildLevelQuestions, rateLevel, levelReward } from '../frontend/src/utils/challenge.js'
import { buildDailyQuestionsLocal, buildReviewQuestions } from '../frontend/src/utils/daily.js'
import { newlyEarnedBadges, petInfo } from '../frontend/src/utils/game.js'

// 1. 教材目录与闯关关卡完整性（g1_s1: 81, g1_s2: 71, g2_s1: 66 — 三学期数学均已细化）
const expectedTotals = { g1_s1: 81, g1_s2: 71, g2_s1: 66 }
for (const [termId, expected] of Object.entries(expectedTotals)) {
  const cur = DEFAULT_CURRICULUM[termId]
  const toc = getTextbookToc(termId)
  assert.ok(cur, `缺少内置题库 ${termId}`)
  assert.ok(toc, `缺少教材目录 ${termId}`)
  const built = buildChallengeSubjects(cur, toc, termId)
  const levels = built.subjects.flatMap((s) => s.groups.flatMap((g) => g.items))
  assert.equal(levels.length, expected, `${termId} 关卡数应为 ${expected}，实际 ${levels.length}`)
  for (const lv of levels) {
    assert.equal(lv.playable, true, `${termId} 存在不可玩关卡 ${lv.key}`)
    const qs = buildLevelQuestions(lv, cur)
    assert.ok(qs.length >= 2, `${lv.key} 题目过少`)
    for (const q of qs) {
      assert.ok(q.options.includes(q.answer), `${lv.key} 选项缺少答案: ${q.prompt}`)
      assert.equal(new Set(q.options).size, q.options.length, `${lv.key} 选项重复`)
    }
  }
}

// 2. 星级与奖励规则
assert.equal(rateLevel(5, 5), 3)
assert.equal(rateLevel(4, 5), 2)
assert.equal(rateLevel(3, 5), 1)
assert.equal(rateLevel(2, 5), 0)
assert.equal(levelReward(3), 6)

// 3. 错题变式题：除法 ÷ 与中英文引号英语题
const review = buildReviewQuestions(
  [
    { id: 1, subject: 'math', type: '每日口算', prompt: '18 ÷ 3 = ?', answer: '6' },
    { id: 2, subject: 'english', type: '英语选词', prompt: '“Apple” 的中文是？', answer: '🍎 苹果' },
  ],
  DEFAULT_CURRICULUM.g1_s1,
  5,
  '2026-12-21',
)
assert.equal(review.length, 2, '错题变式应生成 2 道题')
const mathRv = review.find((r) => r.subject === 'math')
const engRv = review.find((r) => r.subject === 'english')
assert.equal(mathRv?.type, '数学变式题', '除法错题应生成数学变式题')
assert.ok(mathRv.prompt.includes('÷'), '除法变式题应保留 ÷ 运算')
assert.ok(mathRv.options.includes(mathRv.answer), '除法变式题选项应包含答案')
assert.equal(engRv?.type, '英语变式题', '中文引号英语错题应生成英语变式题')
assert.ok(engRv.options.includes(engRv.answer), '英语变式题选项应包含答案')

// 4. 每日一练与动态学期选项
const termOpts = buildTermOptions({ g2_s2: { id: 'g2_s2', label: '二年级·下册' } })
assert.ok(termOpts.some((t) => t.id === 'g2_s2' && t.capabilities.math.includes('div_table')))
const dailyG2 = buildDailyQuestionsLocal(DEFAULT_CURRICULUM.g2_s1, '2026-12-21', 'g2_s1')
assert.equal(dailyG2.length, 10)

// 5. 宠物与闯关徽章
assert.equal(petInfo(0).level, 1)
assert.equal(petInfo(120).level, 3)
const badges = newlyEarnedBadges(
  {
    badges: [],
    challengeProgress: { 'g1_s1::math::m0': { stars: 3 } },
    stats: { math: { total: 5, right: 5 } },
  },
  1,
)
assert.ok(badges.some((b) => b.id === 'challenge_1'), '通关 1 关应解锁初露锋芒徽章')

console.log('✅ test_unit.mjs 全部通过')
