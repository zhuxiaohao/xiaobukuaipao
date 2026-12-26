#!/usr/bin/env node
import assert from 'node:assert/strict'
import test from 'node:test'
import { addDays } from '../frontend/src/utils/vocabSrs.js'
import {
  SRS_REVIEW_INTERVALS,
  applyReviewResult,
  collectDueReviewQueue,
  computeNextReview,
} from '../frontend/src/utils/srsEngine.js'
import { mergeChildState } from '../frontend/src/api/pb.js'

const TODAY = '2026-12-25'

test('computeNextReview 按 [1,2,4,7,15] 天升阶，5 阶归档，答错次日必复测', () => {
  assert.deepEqual(SRS_REVIEW_INTERVALS, [1, 2, 4, 7, 15])
  let item = { word: '苹果', srsStage: 0, consecutiveRight: 0, nextReviewDate: '' }
  for (let stage = 1; stage <= 5; stage++) {
    item = computeNextReview(item, true, TODAY)
    assert.equal(item.srsStage, stage)
    assert.equal(item.consecutiveRight, stage)
    assert.equal(item.nextReviewDate, addDays(TODAY, SRS_REVIEW_INTERVALS[stage - 1]))
    assert.equal(item.mastered, stage >= 5)
  }
  const failed = computeNextReview(item, false, TODAY)
  assert.equal(failed.srsStage, 0)
  assert.equal(failed.consecutiveRight, 0)
  assert.equal(failed.mastered, false)
  assert.equal(failed.nextReviewDate, addDays(TODAY, 1))
  // 字符串条目兼容性
  assert.equal(computeNextReview('长城', true, TODAY).nextReviewDate, addDays(TODAY, 1))
})

test('collectDueReviewQueue 跨学科汇总、逾期降序、三科交替与 limit', () => {
  const profile = {
    wrongQuestions: [
      { id: 'm1', subject: 'math', prompt: '3+4=?', answer: '7', srsStage: 0, nextReviewDate: '2026-12-20' },
      { id: 'm2', subject: 'math', prompt: '9-5=?', answer: '4', srsStage: 1, nextReviewDate: '2026-12-24' },
      { id: 'm3', subject: 'math', prompt: '2×6=?', answer: '12', srsStage: 5, nextReviewDate: '' },
      { id: 'm4', subject: 'math', prompt: '8+8=?', answer: '16', srsStage: 2, nextReviewDate: '2026-12-28' }, // 未到期
    ],
    wrongDictationWords: ['光芒', '肥沃'],
    dictationSrs: {
      光芒: { srsStage: 0, nextReviewDate: '2026-12-22', consecutiveRight: 0 },
      肥沃: { srsStage: 5, nextReviewDate: '', mastered: true },
    },
    vocabMastery: {
      apple: { stage: 1, right: 1, wrong: 0, lastReview: '2026-12-22', nextReview: '2026-12-23', bookmarked: false },
      banana: { stage: 5, right: 5, wrong: 0, lastReview: '2026-12-22', nextReview: '2027-01-21', bookmarked: false },
    },
  }
  const queue = collectDueReviewQueue(profile, TODAY, 15)
  assert.equal(queue.length, 4, '应汇总 2 道数学 + 1 个语文错词 + 1 个英语到期词')
  assert.deepEqual(queue.map((q) => q.subject), ['math', 'chinese', 'english', 'math'])
  assert.equal(queue[0].overdueDays, 5, '数学逾期 5 天排最前')
  assert.equal(queue[1].id, 'dict:光芒')
  assert.equal(queue[2].id, 'vocab:apple')
  assert.equal(queue[3].id, 'wq:m2')
  assert.equal(collectDueReviewQueue(profile, TODAY, 2).length, 2)
  assert.equal(collectDueReviewQueue(null, TODAY).length, 0)
})

test('applyReviewResult 无损写回数学错题、语文听写 SRS 与英语词库', () => {
  const profile = {
    wrongQuestions: [{ id: 'm1', subject: 'math', prompt: '3+4=?', answer: '7', srsStage: 0, nextReviewDate: '' }],
    wrongDictationWords: ['光芒', { word: '肥沃', srsStage: 0, nextReviewDate: '' }],
    dictationSrs: {},
    vocabMastery: { apple: { stage: 0, right: 0, wrong: 1, lastReview: '2026-12-24', nextReview: '2026-12-24', bookmarked: true } },
  }
  const queue = collectDueReviewQueue(profile, TODAY, 15)
  assert.equal(queue.length, 4)
  for (const q of queue) assert.ok(applyReviewResult(profile, q, true, TODAY))
  assert.equal(profile.wrongQuestions[0].srsStage, 1)
  assert.equal(profile.wrongQuestions[0].nextReviewDate, addDays(TODAY, 1))
  assert.equal(profile.dictationSrs['光芒'].srsStage, 1)
  assert.equal(profile.wrongDictationWords[1].srsStage, 1)
  assert.equal(profile.vocabMastery.apple.stage, 1)
  assert.equal(collectDueReviewQueue(profile, TODAY).length, 0, '全部答对后今日到期队列应清空')
})

test('mergeChildState 无损合并 dictationSrs 与 SRS 扩展后的错题记录', () => {
  const local = {
    updatedAt: '2026-12-25T10:00:00.000Z',
    dictationSrs: { 光芒: { srsStage: 1, nextReviewDate: '2026-12-26', lastReviewDate: '2026-12-25' } },
    wrongQuestions: [{ id: 'm1', prompt: '3+4=?', answer: '7', srsStage: 1, nextReviewDate: '2026-12-26' }],
  }
  const remote = {
    updatedAt: '2026-12-25T09:00:00.000Z',
    dictationSrs: { 肥沃: { srsStage: 2, nextReviewDate: '2026-12-27', lastReviewDate: '2026-12-24' } },
    wrongQuestions: [{ id: 'm2', prompt: '9-5=?', answer: '4', srsStage: 2, nextReviewDate: '2026-12-27' }],
  }
  const merged = mergeChildState(local, remote)
  assert.deepEqual(Object.keys(merged.dictationSrs).sort(), ['光芒', '肥沃'])
  assert.equal(merged.wrongQuestions.length, 2)
  assert.equal(merged.wrongQuestions.find((q) => q.id === 'm1').srsStage, 1)
  assert.equal(merged.wrongQuestions.find((q) => q.id === 'm2').srsStage, 2)
})

test('V2.9.3 D4：带 audioKey/audioText 的错题保留音频字段且 applyReviewResult 正常升阶/重置', () => {
  const profile = {
    wrongQuestions: [
      {
        id: 'cn1',
        subject: 'chinese',
        prompt: '听音选字',
        answer: '春',
        audioKey: 'hz_春',
        audioText: '春',
        audioLang: 'zh-CN',
        srsStage: 0,
        nextReviewDate: '2026-12-20',
      },
    ],
  }
  const queue = collectDueReviewQueue(profile, TODAY, 15)
  assert.equal(queue.length, 1)
  assert.equal(queue[0].kind, 'wrong')
  assert.equal(queue[0].audioKey, 'hz_春')
  assert.equal(queue[0].audioText, '春')
  assert.equal(queue[0].audioLang, 'zh-CN')
  const up = applyReviewResult(profile, queue[0], true, TODAY)
  assert.equal(up.srsStage, 1)
  const reset = applyReviewResult(profile, queue[0], false, TODAY)
  assert.equal(reset.srsStage, 0)
  assert.equal(reset.nextReviewDate, addDays(TODAY, 1))
})
