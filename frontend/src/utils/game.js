// =========================================================================
// 游戏化辅助：连续打卡、宠物成长、徽章体系、每日任务定义
// 纯函数，不依赖 Vue / store，便于在任意模块复用
// =========================================================================

import { localDateStr as gameDateStr } from '../../../shared/date-rng.mjs'
export { gameDateStr }

/** 连续学习天数：从今天（或昨天，若今天还没学）往前数连续打卡的日期 */
export function calcStreak(historyDates = [], today = gameDateStr()) {
  const set = new Set(Array.isArray(historyDates) ? historyDates : [])
  const d = new Date(`${today}T00:00:00`)
  if (!set.has(today)) d.setDate(d.getDate() - 1)
  let count = 0
  let guard = 0
  while (guard++ < 400) {
    const key = gameDateStr(d)
    if (!set.has(key)) break
    count++
    d.setDate(d.getDate() - 1)
  }
  return count
}

// -------------------------------------------------------------------------
// 宠物「小步龙」：委托至 petEngine.js（保留旧导出名兼容全部调用方）
// -------------------------------------------------------------------------
import { PET_STAGE_CONFIGS, buildPetView } from './petEngine.js'
export const PET_STAGES = PET_STAGE_CONFIGS

export function petInfo(expOrState = 0) {
  if (expOrState && typeof expOrState === 'object') {
    return buildPetView(expOrState)
  }
  return buildPetView({ totalExp: Number(expOrState) || 0 })
}

// -------------------------------------------------------------------------
// 徽章体系
// -------------------------------------------------------------------------
export const BADGES = [
  { id: 'first_day', name: '启程之星', icon: '🌟', desc: '完成第一次学习' },
  { id: 'daily_first', name: '每日一练达人', icon: '🎯', desc: '完成一次每日一练' },
  { id: 'streak3', name: '坚持三天', icon: '🔥', desc: '连续学习 3 天' },
  { id: 'streak7', name: '一周打卡王', icon: '🏆', desc: '连续学习 7 天' },
  { id: 'daily_5', name: '小试牛刀', icon: '📅', desc: '累计完成 5 次每日一练' },
  { id: 'monster_5', name: '怪兽克星', icon: '⚔️', desc: '累计消灭 5 只错题怪兽' },
  { id: 'review_master', name: '复习小能手', icon: '🧠', desc: '完成 10 次错题复习' },
  { id: 'stars_100', name: '星星收藏家', icon: '💎', desc: '累计获得 100 颗星' },
  { id: 'pet_lv3', name: '宠物好朋友', icon: '🦕', desc: '把宠物养到 3 级' },
  { id: 'challenge_1', name: '初露锋芒', icon: '🎮', desc: '在闯关乐园通过第 1 关' },
  { id: 'challenge_10', name: '闯关小达人', icon: '🚩', desc: '累计通过 10 个闯关关卡' },
  { id: 'explore_10', name: '好奇小探险家', icon: '🔭', desc: '在知识探索馆完成 10 篇科普' },
  { id: 'explore_30', name: '百科小博士', icon: '🎓', desc: '在知识探索馆完成 30 篇科普' },
  { id: 'explore_all_cats', name: '全能小通才', icon: '🌍', desc: '8 大探索分类各完成至少 1 篇' },
]

export function hasBadge(profile, badgeId) {
  const list = profile?.badges
  if (!Array.isArray(list)) return false
  return list.some((b) => (typeof b === 'string' ? b === badgeId : b?.id === badgeId))
}

function badgeSatisfied(id, profile, streak) {
  const c = profile?.counters || {}
  const stats = profile?.stats || {}
  const totalAnswered = (stats.math?.total || 0) + (stats.chinese?.total || 0) + (stats.english?.total || 0)
  switch (id) {
    case 'first_day':
      return totalAnswered > 0 || (c.practiceDone || 0) > 0 || (profile?.historyDates || []).length > 0
    case 'daily_first':
      return (c.practiceDone || 0) >= 1
    case 'streak3':
      return streak >= 3
    case 'streak7':
      return streak >= 7
    case 'daily_5':
      return (c.practiceDone || 0) >= 5
    case 'monster_5':
      return (c.monsters || 0) >= 5
    case 'review_master':
      return (c.reviews || 0) >= 10
    case 'stars_100':
      return (c.totalStars || 0) >= 100
    case 'pet_lv3':
      return petInfo(profile?.pet || {}).level >= 3
    case 'challenge_1': {
      const cleared = Object.values(profile?.challengeProgress || {}).filter((v) => (v?.stars || 0) >= 1).length
      return cleared >= 1
    }
    case 'challenge_10': {
      const cleared = Object.values(profile?.challengeProgress || {}).filter((v) => (v?.stars || 0) >= 1).length
      return cleared >= 10
    }
    case 'explore_10':
      return (Array.isArray(profile?.exploreDone) ? profile.exploreDone.length : 0) >= 10
    case 'explore_30':
      return (Array.isArray(profile?.exploreDone) ? profile.exploreDone.length : 0) >= 30
    case 'explore_all_cats': {
      const catSet = new Set(Array.isArray(profile?.exploreCatsDone) ? profile.exploreCatsDone : [])
      const known = ['science', 'space', 'history', 'geo', 'coding', 'reading', 'art', 'life']
      for (const id of Array.isArray(profile?.exploreDone) ? profile.exploreDone : []) {
        const prefix = String(id || '').split('_')[0]
        if (known.includes(prefix)) catSet.add(prefix)
      }
      return known.every((k) => catSet.has(k))
    }
    default:
      return false
  }
}

/** 返回当前已满足条件但尚未拥有的徽章定义列表 */
export function newlyEarnedBadges(profile, streak) {
  const out = []
  for (const b of BADGES) {
    if (hasBadge(profile, b.id)) continue
    if (badgeSatisfied(b.id, profile, streak)) out.push(b)
  }
  return out
}

// -------------------------------------------------------------------------
// 每日任务定义（进度计算在 store 中完成）
// -------------------------------------------------------------------------
export const DAILY_QUESTS = [
  { id: 'practice', name: '完成今日一练', desc: '做完每日一练全部题目', icon: '🎯', reward: 5, target: 1 },
  { id: 'right10', name: '今日答对 10 题', desc: '任何模块答对都计数', icon: '✅', reward: 5, target: 10 },
  { id: 'monster', name: '消灭 1 只错题怪兽', desc: '去成长宝库打败一只错题怪兽', icon: '⚔️', reward: 5, target: 1 },
]
