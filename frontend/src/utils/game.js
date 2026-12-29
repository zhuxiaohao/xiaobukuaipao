// =========================================================================
// 游戏化辅助：连续打卡、宠物成长、29 枚全模块勋章体系、18 条动态每日任务池
// 纯函数，不依赖 Vue / store，便于在任意模块复用与单测
// =========================================================================

import { localDateStr as gameDateStr, hashSeed, mulberry32 } from '../../../shared/date-rng.mjs'
import { parseGradeNum } from '../../../shared/grade-stage.mjs'
import { PET_STAGE_CONFIGS, buildPetView } from './petEngine.js'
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
// 宠物：委托至 petEngine.js（保留旧导出名兼容全部调用方）
// -------------------------------------------------------------------------
export const PET_STAGES = PET_STAGE_CONFIGS

export function petInfo(expOrState = 0) {
  if (expOrState && typeof expOrState === 'object') {
    return buildPetView(expOrState)
  }
  return buildPetView({ totalExp: Number(expOrState) || 0 })
}

// -------------------------------------------------------------------------
// 29 枚成就勋章体系（100% 保留原有 14 枚 ID，含 explore_all_cats）
// -------------------------------------------------------------------------
export const BADGE_CATEGORIES = [
  { id: 'all', label: '全部' },
  { id: 'streak', label: '坚持打卡' },
  { id: 'subject', label: '学科大师' },
  { id: 'explore', label: '探索博学' },
  { id: 'review', label: '复习达人' },
  { id: 'habit', label: '专注习惯' },
  { id: 'pet', label: '宠物羁绊' },
]

export const BADGES = [
  // ---- 原有 14 枚 ID ----
  { id: 'first_day', category: 'streak', name: '启程之星', icon: '🌟', desc: '完成第一次学习' },
  { id: 'daily_first', category: 'streak', name: '每日一练达人', icon: '🎯', desc: '完成一次每日一练' },
  { id: 'streak3', category: 'streak', name: '坚持三天', icon: '🔥', desc: '连续学习 3 天' },
  { id: 'streak7', category: 'streak', name: '一周打卡王', icon: '🏆', desc: '连续学习 7 天' },
  { id: 'daily_5', category: 'streak', name: '小试牛刀', icon: '📅', desc: '累计完成 5 次每日一练' },
  { id: 'monster_5', category: 'review', name: '怪兽克星', icon: '⚔️', desc: '累计消灭 5 只错题怪兽' },
  { id: 'review_master', category: 'review', name: '复习小能手', icon: '🧠', desc: '完成 10 次错题复习' },
  { id: 'stars_100', category: 'habit', name: '星星收藏家', icon: '💎', desc: '累计获得 100 颗星' },
  { id: 'pet_lv3', category: 'pet', name: '宠物好朋友', icon: '🦕', desc: '把宠物养到 3 级' },
  { id: 'challenge_1', category: 'subject', name: '初露锋芒', icon: '🎮', desc: '在闯关乐园通过第 1 关' },
  { id: 'challenge_10', category: 'subject', name: '闯关小达人', icon: '🚩', desc: '累计通过 10 个闯关关卡' },
  { id: 'explore_10', category: 'explore', name: '好奇小探险家', icon: '🔭', desc: '在知识探索馆完成 10 篇科普' },
  { id: 'explore_30', category: 'explore', name: '百科小博士', icon: '🎓', desc: '在知识探索馆完成 30 篇科普' },
  { id: 'explore_all_cats', category: 'explore', name: '全能小通才', icon: '🌍', desc: '8 大探索分类各完成至少 1 篇' },
  // ---- 新增 15 枚勋章（总计 29 枚） ----
  { id: 'streak_14', category: 'streak', name: '半月小达人', icon: '🌙', desc: '连续学习 14 天' },
  { id: 'streak_30', category: 'streak', name: '满月传奇', icon: '👑', desc: '连续学习 30 天' },
  { id: 'pinyin_master', category: 'subject', name: '拼音全能王', icon: '🔤', desc: '拼音易混音闯关累计答对 30 题' },
  { id: 'phonics_star', category: 'subject', name: '拼读小精灵', icon: '🎵', desc: '自然拼读累计答对 30 题' },
  { id: 'cn_reader_10', category: 'subject', name: '书香小童生', icon: '📖', desc: '语文短文阅读累计完成 10 篇' },
  { id: 'en_reader_10', category: 'subject', name: '英语小书虫', icon: '📘', desc: '英语分级短文累计完成 10 篇' },
  { id: 'math_brain_20', category: 'subject', name: '思维小神探', icon: '💡', desc: '数学思维拓展累计答对 20 题' },
  { id: 'math_sprint_15', category: 'subject', name: '闪电计算手', icon: '⚡', desc: '60 秒冲刺单局答对 15 题' },
  { id: 'srs_master_20', category: 'review', name: '记词小能手', icon: '🃏', desc: '英语生词本掌握 20 词' },
  { id: 'srs_master_100', category: 'review', name: '词汇大管家', icon: '🏅', desc: '英语生词本掌握 100 词' },
  { id: 'wrong_clear_20', category: 'review', name: '错题终结者', icon: '🛡️', desc: '累计消灭错题怪兽 20 只' },
  { id: 'focus_5', category: 'habit', name: '专注小幼苗', icon: '⏱️', desc: '专注时刻累计完成 5 次' },
  { id: 'focus_20', category: 'habit', name: '静心大宗师', icon: '🧘', desc: '专注时刻累计完成 20 次' },
  { id: 'pet_collector_2', category: 'pet', name: '萌宠好伙伴', icon: '🐾', desc: '领养解锁 2 种宠物' },
  { id: 'pet_collector_4', category: 'pet', name: '萌宠大家族', icon: '🏰', desc: '领养解锁全部 4 种宠物' },
]

export function hasBadge(profile, badgeId) {
  const list = profile?.badges
  if (!Array.isArray(list)) return false
  return list.some((b) => (typeof b === 'string' ? b === badgeId : b?.id === badgeId))
}

function countMasteredVocab(profile) {
  const map = profile?.vocabMastery
  if (!map || typeof map !== 'object') return 0
  return Object.values(map).filter((rec) => Number(rec?.stage) >= 4 || rec?.mastered === true).length
}

function countFocusSessions(profile) {
  const c = Number(profile?.counters?.focusDone) || 0
  const map = profile?.focusSessions
  if (!map || typeof map !== 'object') return c
  const totalFromMap = Object.values(map).reduce((sum, v) => sum + (Number(v?.count) || (typeof v === 'number' ? v : 0)), 0)
  return Math.max(c, totalFromMap)
}

function countExploreCats(profile) {
  const catSet = new Set(Array.isArray(profile?.exploreCatsDone) ? profile.exploreCatsDone : [])
  const known = ['science', 'space', 'history', 'geo', 'coding', 'reading', 'art', 'life']
  for (const id of Array.isArray(profile?.exploreDone) ? profile.exploreDone : []) {
    const prefix = String(id || '').split('_')[0]
    if (known.includes(prefix)) catSet.add(prefix)
  }
  return known.filter((k) => catSet.has(k)).length
}

function buildBadgeContext(profile, streak) {
  const petView = petInfo(profile?.pet || {})
  return {
    petLevel: petView.level,
    petSpeciesCount: petView.unlockedSpecies.length,
    clearedChallenges: Object.values(profile?.challengeProgress || {}).filter((v) => (v?.stars || 0) >= 1).length,
    masteredVocab: countMasteredVocab(profile),
    focusCount: countFocusSessions(profile),
    exploreCats: countExploreCats(profile),
    safeStreak: Math.max(0, Number(streak) || 0),
  }
}

/** 计算指定勋章的实时进度 { current, target }（保证非负、无 NaN） */
export function getBadgeProgress(id, profile = {}, streak = 0, ctx = null) {
  const c = profile?.counters || {}
  const stats = profile?.stats || {}
  const safeStreak = ctx ? ctx.safeStreak : Math.max(0, Number(streak) || 0)
  const safeNum = (v) => {
    const n = Number(v)
    return Number.isFinite(n) && n > 0 ? n : 0
  }

  switch (id) {
    case 'first_day': {
      const totalAnswered = safeNum(stats.math?.total) + safeNum(stats.chinese?.total) + safeNum(stats.english?.total)
      const done = totalAnswered > 0 || safeNum(c.practiceDone) > 0 || (profile?.historyDates || []).length > 0
      return { current: done ? 1 : 0, target: 1 }
    }
    case 'daily_first': return { current: safeNum(c.practiceDone), target: 1 }
    case 'streak3': return { current: safeStreak, target: 3 }
    case 'streak7': return { current: safeStreak, target: 7 }
    case 'streak_14': return { current: safeStreak, target: 14 }
    case 'streak_30': return { current: safeStreak, target: 30 }
    case 'daily_5': return { current: safeNum(c.practiceDone), target: 5 }
    case 'monster_5': return { current: safeNum(c.monsters), target: 5 }
    case 'wrong_clear_20': return { current: Math.max(safeNum(c.monsters), safeNum(c.wrongCleared)), target: 20 }
    case 'review_master': return { current: safeNum(c.reviews), target: 10 }
    case 'stars_100': return { current: safeNum(c.totalStars), target: 100 }
    case 'pet_lv3': return { current: ctx ? ctx.petLevel : petInfo(profile?.pet || {}).level, target: 3 }
    case 'challenge_1': return { current: ctx ? ctx.clearedChallenges : Object.values(profile?.challengeProgress || {}).filter((v) => (v?.stars || 0) >= 1).length, target: 1 }
    case 'challenge_10': return { current: ctx ? ctx.clearedChallenges : Object.values(profile?.challengeProgress || {}).filter((v) => (v?.stars || 0) >= 1).length, target: 10 }
    case 'explore_10': return { current: Array.isArray(profile?.exploreDone) ? profile.exploreDone.length : 0, target: 10 }
    case 'explore_30': return { current: Array.isArray(profile?.exploreDone) ? profile.exploreDone.length : 0, target: 30 }
    case 'explore_all_cats': return { current: ctx ? ctx.exploreCats : countExploreCats(profile), target: 8 }
    case 'pinyin_master': return { current: safeNum(c.pinyinConfuseRight), target: 30 }
    case 'phonics_star': return { current: safeNum(c.phonicsRight), target: 30 }
    case 'cn_reader_10': return { current: Array.isArray(profile?.chineseReadingDone) ? profile.chineseReadingDone.length : 0, target: 10 }
    case 'en_reader_10': return { current: Array.isArray(profile?.englishReadingDone) ? profile.englishReadingDone.length : 0, target: 10 }
    case 'math_brain_20': return { current: safeNum(c.mathBrainRight), target: 20 }
    case 'math_sprint_15': return { current: safeNum(c.mathSprintBest), target: 15 }
    case 'srs_master_20': return { current: ctx ? ctx.masteredVocab : countMasteredVocab(profile), target: 20 }
    case 'srs_master_100': return { current: ctx ? ctx.masteredVocab : countMasteredVocab(profile), target: 100 }
    case 'focus_5': return { current: ctx ? ctx.focusCount : countFocusSessions(profile), target: 5 }
    case 'focus_20': return { current: ctx ? ctx.focusCount : countFocusSessions(profile), target: 20 }
    case 'pet_collector_2': return { current: ctx ? ctx.petSpeciesCount : petInfo(profile?.pet || {}).unlockedSpecies.length, target: 2 }
    case 'pet_collector_4': return { current: ctx ? ctx.petSpeciesCount : petInfo(profile?.pet || {}).unlockedSpecies.length, target: 4 }
    default: return { current: 0, target: 1 }
  }
}

/** 返回当前已满足条件但尚未拥有的徽章定义列表（一次预计算共享上下文，避免重复全表扫描） */
export function newlyEarnedBadges(profile, streak) {
  const owned = new Set((profile?.badges || []).map((b) => (typeof b === 'string' ? b : b?.id)).filter(Boolean))
  const candidates = BADGES.filter((b) => !owned.has(b.id))
  if (!candidates.length) return []
  const ctx = buildBadgeContext(profile, streak)
  const out = []
  for (const b of candidates) {
    const prog = getBadgeProgress(b.id, profile, streak, ctx)
    if (prog.current >= prog.target) out.push(b)
  }
  return out
}

// -------------------------------------------------------------------------
// 动态每日任务池（18 条任务分 3 个槽位，每天按孩子 ID + 日期稳定抽 3 条）
// -------------------------------------------------------------------------
export const ALL_QUESTS_BONUS_STARS = 10

export const DAILY_QUEST_POOL = [
  // 槽位 1：核心学科练一练（6 选 1）
  [
    { id: 'practice', slot: 1, name: '完成今日一练', desc: '做完每日一练全部题目', icon: '🎯', reward: 5, target: 1 },
    { id: 'math_5', slot: 1, name: '数学答对 5 题', desc: '口算、冲刺、小店或思维拓展均可', icon: '🧮', reward: 5, target: 5 },
    { id: 'chinese_5', slot: 1, name: '语文练对 5 题', desc: '听写、识字、拼音或阅读均可', icon: '📖', reward: 5, target: 5 },
    { id: 'english_5', slot: 1, name: '英语答对 5 题', desc: '单词图卡、听音、拼词均可', icon: '🔤', reward: 5, target: 5 },
    { id: 'right10', slot: 1, name: '今日答对 10 题', desc: '任意模块累计答对 10 题', icon: '✅', reward: 6, target: 10 },
    { id: 'challenge_1', slot: 1, name: '闯关冒险 1 次', desc: '去课程冒险完成任意 1 关', icon: '🎮', reward: 5, target: 1 },
  ],
  // 槽位 2：巩固复习与思维进阶（6 选 1）
  [
    { id: 'monster', slot: 2, name: '消灭 1 只错题怪兽', desc: '去成长宝库打败 1 只错题怪兽', icon: '⚔️', reward: 5, target: 1 },
    { id: 'srs_3', slot: 2, name: '复习 3 个英语词', desc: '在单词图卡或生词本复习 3 次', icon: '🃏', reward: 5, target: 3 },
    { id: 'reading_1', slot: 2, name: '完成 1 篇短文阅读', desc: '语文阅读或英语分级阅读任选 1 篇', icon: '📚', reward: 6, target: 1 },
    { id: 'brain_2', slot: 2, name: '思维拓展答对 2 题', desc: '去数学「课外思维」答对 2 题', icon: '💡', reward: 6, target: 2, minGrade: 2, maxGrade: 6 },
    { id: 'pinyin_3', slot: 2, name: '拼音易混音答对 3 题', desc: '去语文「拼 → 易混音闯关」', icon: '🎧', reward: 5, target: 3, minGrade: 1, maxGrade: 2 },
    { id: 'dialog_1', slot: 2, name: '跟读核心句型 1 组', desc: '去英语「句型」练习 1 次', icon: '💬', reward: 5, target: 1, minGrade: 3, maxGrade: 6 },
  ],
  // 槽位 3：探索与好习惯（6 选 1）
  [
    { id: 'explore_1', slot: 3, name: '探索馆完成 1 篇科普', desc: '阅读并完成任意互动小挑战', icon: '🔭', reward: 5, target: 1 },
    { id: 'focus_1', slot: 3, name: '完成 1 次专注时刻', desc: '去成长宝库「专注」完成计时', icon: '⏱️', reward: 5, target: 1 },
    { id: 'pet_feed', slot: 3, name: '喂食或安抚小宠物', desc: '给伙伴喂零食或摸摸头', icon: '🐾', reward: 4, target: 1 },
    { id: 'checkin', slot: 3, name: '今日活力签到', desc: '打开乐园开始学习即可达成', icon: '☀️', reward: 4, target: 1 },
    { id: 'poem_1', slot: 3, name: '朗读或练古诗 1 次', desc: '去语文「读」古诗宝库练习', icon: '🏮', reward: 5, target: 1 },
    { id: 'review_1', slot: 3, name: '完成 1 次错题/复习', desc: '在每日复习或生词本答对 1 题', icon: '🧠', reward: 5, target: 1 },
  ],
]

/** 根据日期与孩子 ID 稳定抽取今日 3 条动态任务（纯函数，无副作用，按年级分龄过滤） */
export function getDailyQuests(profile = {}, dateStr = gameDateStr()) {
  const childKey = `${profile?.username || 'guest'}_${profile?.childId || 'default'}`
  const rnd = mulberry32(hashSeed(`quests:${dateStr}:${childKey}`))
  const grade = parseGradeNum(profile?.gradeTerm || 'g1_s1')
  const picks = DAILY_QUEST_POOL.map((slot) => {
    const eligible = slot.filter((q) => grade >= (q.minGrade || 1) && grade <= (q.maxGrade || 6))
    const pool = eligible.length ? eligible : slot
    return pool[Math.floor(rnd() * pool.length)]
  })
  const dr = profile?.dailyRecords?.[dateStr] || {}
  const rightToday = Object.values(dr).reduce((sum, s) => sum + (Number(s?.correct_count) || 0), 0)
  const extra = profile?.dailyExtra?.date === dateStr ? profile.dailyExtra : {}
  const claimed = profile?.claimedQuests?.date === dateStr && Array.isArray(profile.claimedQuests.ids) ? profile.claimedQuests.ids : []
  const petFedToday = profile?.pet?.lastFedDate === dateStr || profile?.pet?.lastPettedDate === dateStr || (Number(extra.petFeedCount) || 0) > 0
  const progressMap = {
    practice: extra.practice ? 1 : 0,
    math_5: Number(dr.math?.correct_count) || Number(extra.mathCount) || 0,
    chinese_5: Number(dr.chinese?.correct_count) || Number(extra.chineseCount) || 0,
    english_5: Number(dr.english?.correct_count) || Number(extra.englishCount) || 0,
    right10: rightToday,
    challenge_1: Number(extra.challengeCount) || 0,
    monster: Number(extra.monsters) || 0,
    srs_3: Number(extra.srsReviewCount) || 0,
    reading_1: Number(extra.readingCount) || 0,
    brain_2: Number(extra.mathBrainCount) || 0,
    pinyin_3: Number(extra.pinyinConfuseCount) || 0,
    dialog_1: Number(extra.dialogCount) || 0,
    explore_1: Number(extra.exploreCount) || 0,
    focus_1: Number(extra.focusCount) || 0,
    pet_feed: petFedToday ? 1 : 0,
    checkin: 1,
    poem_1: Number(extra.poemCount) || 0,
    review_1: (Number(extra.srsReviewCount) || 0) + (Number(extra.monsters) || 0),
  }
  return picks.map((q) => {
    const rawCur = Math.max(0, Number(progressMap[q.id]) || 0)
    const current = Math.min(q.target, rawCur)
    return {
      ...q,
      current,
      done: rawCur >= q.target,
      claimed: claimed.includes(q.id),
    }
  })
}
