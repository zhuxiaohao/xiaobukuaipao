#!/usr/bin/env node
import assert from 'node:assert/strict'
import test from 'node:test'
import { createBackupPayload, parseBackupPayload, restoreBackupProfile, safeFileNamePart } from '../frontend/src/store/backup.js'
import { collectWeeklyPosterData } from '../frontend/src/utils/weeklyPoster.js'

const TODAY = '2026-12-25'

test('学习档案备份：SHA-256 校验、防篡改、智能合并与覆盖还原', async () => {
  const profile = {
    username: 'lean',
    nickname: '乐乐',
    childId: 'c1',
    gradeTerm: 'g1_s1',
    stars: 42,
    historyDates: [TODAY],
    wrongQuestions: [{ id: 'm1', prompt: '3+4=?', answer: '7', srsStage: 1, nextReviewDate: '2026-12-26' }],
    wrongDictationWords: ['光芒'],
    dictationSrs: { 光芒: { srsStage: 1, nextReviewDate: '2026-12-26' } },
    badges: [],
    counters: { wrongCleared: 3 },
    shopProgress: { gold: 10, customers: 1, unlocked: [] },
    pet: { totalExp: 120, stage: 2, level: 4 },
  }
  const payload = await createBackupPayload(profile)
  assert.equal(payload.schemaVersion, 2)
  assert.match(payload.checksum, /^sha256:[a-f0-9]{64}$/)
  assert.equal(safeFileNamePart('乐/乐:1'), '乐_乐_1')

  const parsed = await parseBackupPayload(JSON.stringify(payload))
  assert.equal(parsed.profile.stars, 42)

  // 篡改档案后 checksum 必须拒绝
  const tampered = JSON.parse(JSON.stringify(payload))
  tampered.profile.stars = 9999
  await assert.rejects(() => parseBackupPayload(JSON.stringify(tampered)), /校验失败/)

  // 智能合并：保留双端较高进度与全部错题
  const current = {
    ...profile,
    stars: 50,
    wrongQuestions: [{ id: 'm2', prompt: '9-5=?', answer: '4', srsStage: 2, nextReviewDate: '2026-12-27' }],
    dictationSrs: { 肥沃: { srsStage: 2, nextReviewDate: '2026-12-27' } },
  }
  const merged = restoreBackupProfile(current, payload.profile, 'merge')
  assert.equal(merged.stars, 50)
  assert.equal(merged.wrongQuestions.length, 2)
  assert.deepEqual(Object.keys(merged.dictationSrs).sort(), ['光芒', '肥沃'])

  // 覆盖还原：以备份为准
  const replaced = restoreBackupProfile(current, payload.profile, 'replace')
  assert.equal(replaced.stars, 42)
  assert.equal(replaced.wrongQuestions.length, 1)
})

test('家长周报长图数据：近 7 天学习天数、三科题量与正确率、宠物立绘', () => {
  const profile = {
    nickname: '乐乐',
    gradeTerm: 'g1_s1',
    stars: 36,
    historyDates: ['2026-12-22', '2026-12-23', '2026-12-24', TODAY],
    dailyRecords: {
      '2026-12-24': { math: { correct_count: 8, wrong_count: 2 }, chinese: { correct_count: 5, wrong_count: 5 } },
      [TODAY]: { english: { correct_count: 6, wrong_count: 4 } },
    },
    focusSessions: { [TODAY]: { minutes: 15 } },
    counters: { wrongCleared: 7 },
    pet: { name: '小步龙', activeSpecies: 'dino', stage: 3, level: 8 },
  }
  const data = collectWeeklyPosterData(profile, TODAY, '继续加油！')
  assert.equal(data.childName, '乐乐')
  assert.equal(data.daysLearned, 4)
  assert.equal(data.totalMinutes, 45)
  assert.equal(data.subjects.find((s) => s.name === '数学').pct, 80)
  assert.equal(data.subjects.find((s) => s.name === '语文').pct, 50)
  assert.equal(data.subjects.find((s) => s.name === '英语').pct, 60)
  assert.equal(data.accuracy, 63)
  assert.equal(data.monstersCleared, 7)
  assert.equal(data.petImage, '/assets/pets/dino_stage_3.png')
  assert.equal(data.parentMessage, '继续加油！')
})

test('V2.9.8 T1 & T4：跨 HTTP/HTTPS 备份校验、覆盖还原保留 childId 与兑换历史倒序合并', async () => {
  const { mergeChildState } = await import('../frontend/src/api/pb/mergeState.js')
  const profile = { username: 'u_old', nickname: '旧宝', childId: 'old_c1', stars: 30, wrongQuestions: [] }
  const payload = await createBackupPayload(profile)
  assert.match(payload.checksum, /^sha256:[a-f0-9]{64}$/)

  // 模拟无 crypto.subtle（局域网 HTTP）下仍能生成相同 sha256 并校验 HTTPS 备份
  const origCrypto = globalThis.crypto
  try {
    Object.defineProperty(globalThis, 'crypto', { value: {}, configurable: true })
    const httpPayload = await createBackupPayload(profile)
    assert.equal(httpPayload.checksum, payload.checksum, '纯 JS SHA-256 必须与 WebCrypto 结果完全一致')
    const ok = await parseBackupPayload(JSON.stringify(payload))
    assert.equal(ok.profile.stars, 30)
  } finally {
    Object.defineProperty(globalThis, 'crypto', { value: origCrypto, configurable: true })
  }

  // 覆盖还原保留当前槽位的 childId 与 username
  const current = { username: 'u_now', childId: 'now_c2', stars: 10 }
  const replaced = restoreBackupProfile(current, profile, 'replace')
  assert.equal(replaced.childId, 'now_c2')
  assert.equal(replaced.username, 'u_now')
  assert.equal(replaced.stars, 30)

  // redeemHistory 合并后按 time 倒序，不被 100 条旧 remote 挤掉
  const remoteOld = Array.from({ length: 100 }, (_, i) => ({
    id: `r_${i}`,
    name: `旧奖品${i}`,
    cost: 10,
    status: 'approved',
    time: `2026-11-${String(Math.floor(i / 4) + 1).padStart(2, '0')} 10:${String(i % 60).padStart(2, '0')}`,
  }))
  const localNew = [{ id: 'l_new', name: '最新离线兑换', cost: 20, status: 'pending', time: '2026-12-26 19:20' }]
  const merged = mergeChildState({ redeemHistory: localNew }, { redeemHistory: remoteOld })
  assert.equal(merged.redeemHistory.length, 100)
  assert.equal(merged.redeemHistory[0].id, 'l_new')
})
