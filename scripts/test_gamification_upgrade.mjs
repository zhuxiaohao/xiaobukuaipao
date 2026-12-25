#!/usr/bin/env node
/**
 * 游戏化升级兼容单测：多宠物迁移动态任务池与 29 枚全模块勋章（npm run test:gamification）
 */
import assert from 'node:assert/strict'
import {
  PET_SPECIES_CATALOG,
  PET_FOOD_DEFS,
  PET_ROOM_THEMES,
  PET_ACCESSORIES,
  normalizePetState,
  applyExpGain,
  getNewlyUnlockedSpecies,
} from '../frontend/src/utils/petEngine.js'
import { BADGES, getBadgeProgress, getDailyQuests, DAILY_QUEST_POOL } from '../frontend/src/utils/game.js'

// 1. 物种、食物、主题、配饰数量门禁
assert.equal(PET_SPECIES_CATALOG.length, 4)
assert.equal(PET_FOOD_DEFS.length, 8)
assert.equal(PET_ROOM_THEMES.length, 6)
assert.equal(PET_ACCESSORIES.length, 8)
for (const sp of PET_SPECIES_CATALOG) assert.ok(sp.stages.length === 5 && sp.quotes.length >= 8, `${sp.id} 阶段或台词不足`)

// 2. 老存档最小 JSON 无损迁移（默认保留 dino 小步龙经验与等级）
const oldPet = { name: '小步龙', exp: 520, mood: 85, lastFedDate: '2026-12-24' }
const migrated = normalizePetState(oldPet)
assert.equal(migrated.activeSpecies, 'dino')
assert.equal(migrated.totalExp, 520)
assert.equal(migrated.speciesExp.dino, 520)
assert.ok(migrated.level >= 6 && migrated.unlockedStages.includes(2))
assert.ok(migrated.unlockedSpecies.includes('dino'))
assert.ok(migrated.unlockedDecor.includes('meadow'))

// 3. 多物种独立经验 + 解锁条件
const newly = getNewlyUnlockedSpecies(migrated, { counters: { totalStars: 200 }, stats: { math: { right: 20 }, chinese: { right: 25 }, english: { right: 0 } } }, 7)
assert.deepEqual(newly.sort(), ['lion', 'owl', 'unicorn'])
const gained = applyExpGain({ ...migrated, activeSpecies: 'lion', unlockedSpecies: ['dino', 'lion'] }, 100, 5, new Date(), { subject: 'math' })
assert.ok(gained.expGained >= 100)
assert.equal(gained.nextState.speciesExp.dino, 520, '切换物种不应覆盖小步龙经验')

// 4. 动态任务池 18 条，同日 10 次稳定一致、跨日轮换
assert.equal(DAILY_QUEST_POOL.flat().length, 18)
const baseProfile = { username: 'kid1', childId: 'c1', counters: {}, stats: {}, badges: ['first_day', 'streak3', 'explore_all_cats'] }
const qFirst = getDailyQuests(baseProfile, '2026-12-25').map((q) => q.id)
assert.equal(qFirst.length, 3)
for (let i = 0; i < 10; i++) {
  assert.deepEqual(getDailyQuests(baseProfile, '2026-12-25').map((q) => q.id), qFirst)
}
const diffs = new Set()
for (const d of ['2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29']) {
  diffs.add(getDailyQuests(baseProfile, d).map((q) => q.id).join(','))
}
assert.ok(diffs.size >= 3, '跨多天任务应发生轮换')

// 5. 29 枚勋章进度合法无 NaN
assert.equal(BADGES.length, 29)
assert.ok(BADGES.some((b) => b.id === 'explore_all_cats'), '应保留 explore_all_cats')
for (const b of BADGES) {
  const prog = getBadgeProgress(b.id, baseProfile, 4)
  assert.ok(Number.isFinite(prog.current) && prog.current >= 0, `${b.id} current 非法`)
  assert.ok(Number.isFinite(prog.target) && prog.target > 0, `${b.id} target 非法`)
}

console.log('✅ [test:gamification] 全部通过：4 物种 / 8 食物 / 6 主题 / 8 配饰 / 18 任务池 / 29 勋章')
