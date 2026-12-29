// =========================================================================
// utils/masteryEngine.js —— 统一知识点掌握度引擎（时间衰减 + 五维能力雷达）
// 纯函数设计，便于 Node 单元测试直接校验
// =========================================================================

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * 计算单条知识点的当前熟练度（0~100，含时间衰减）
 * - 基础正确率占 70 分，连续答对奖励占 30 分
 * - 超过 7 天未复习，每天衰减 1.5 分（最多衰减 25 分）
 */
export function computeMasteryScore(entry, now = Date.now()) {
  if (!entry) return 0
  const safeFinite = (v) => {
    const n = Number(v)
    return Number.isFinite(n) && n > 0 ? n : 0
  }
  const right = safeFinite(entry.right)
  const wrong = safeFinite(entry.wrong)
  const total = right + wrong
  if (!total || !Number.isFinite(total)) return 0
  const streak = safeFinite(entry.streak)
  const accuracyPart = (right / total) * 70
  const streakPart = Math.min(30, streak * 7.5)
  let score = accuracyPart + streakPart
  if (entry.lastAt) {
    const lastMs = typeof entry.lastAt === 'number' ? entry.lastAt : Date.parse(entry.lastAt)
    if (Number.isFinite(lastMs)) {
      const daysAgo = Math.max(0, (now - lastMs) / DAY_MS)
      if (daysAgo > 7) {
        score -= Math.min(25, (daysAgo - 7) * 1.5)
      }
    }
  }
  return Number.isFinite(score) ? Math.max(0, Math.min(100, Math.round(score))) : 0
}

/** 更新某知识点的掌握度记录（返回新对象，不修改入参） */
export function updateMasteryEntry(prev, isRight, now = new Date().toISOString()) {
  const base = prev || { right: 0, wrong: 0, streak: 0, lastAt: '', score: 0 }
  const next = {
    right: (Number(base.right) || 0) + (isRight ? 1 : 0),
    wrong: (Number(base.wrong) || 0) + (isRight ? 0 : 1),
    streak: isRight ? (Number(base.streak) || 0) + 1 : 0,
    lastAt: typeof now === 'number' ? new Date(now).toISOString() : now,
    score: 0,
  }
  next.score = computeMasteryScore(next, typeof now === 'number' ? now : Date.parse(now) || Date.now())
  return next
}

/** 获取得分低于阈值的薄弱知识点列表（按得分升序） */
export function getWeakKnowledgeKeys(masteryMap, threshold = 60) {
  if (!masteryMap || typeof masteryMap !== 'object') return []
  const now = Date.now()
  return Object.entries(masteryMap)
    .map(([key, entry]) => ({ key, score: computeMasteryScore(entry, now), ...entry }))
    .filter((item) => item.score < threshold)
    .sort((a, b) => a.score - b.score)
}

/** 按权重抽取薄弱知识点（用于每日一练 40% 自适应出题） */
export function pickWeightedWeakKeys(masteryMap, count = 4, rnd = Math.random) {
  const weak = getWeakKnowledgeKeys(masteryMap, 60)
  if (!weak.length) return []
  const pool = weak.map((item) => ({ ...item, weight: Math.max(1, 100 - item.score) }))
  const picked = []
  while (picked.length < count && pool.length) {
    const totalWeight = pool.reduce((s, x) => s + x.weight, 0)
    let r = rnd() * totalWeight
    let idx = 0
    for (let i = 0; i < pool.length; i++) {
      r -= pool[i].weight
      if (r <= 0) {
        idx = i
        break
      }
    }
    picked.push(pool[idx].key)
    pool.splice(idx, 1)
  }
  return picked
}

/** 计算五维学习雷达图得分（0~100）：口算算理 / 识字听写 / 古诗阅读 / 英语拼读 / 专注习惯 */
export function buildRadarScores(profile) {
  const p = profile || {}
  const statsPct = (key) => {
    const s = p.stats?.[key]
    if (!s || !s.total) return 0
    return Math.round(((Number(s.right) || 0) / Math.max(1, Number(s.total))) * 100)
  }
  const masteryAvg = (prefix) => {
    const entries = Object.entries(p.masteryMap || {}).filter(([k]) => k.startsWith(prefix))
    if (!entries.length) return null
    const sum = entries.reduce((acc, [, v]) => acc + computeMasteryScore(v), 0)
    return Math.round(sum / entries.length)
  }
  const mathScore = masteryAvg('math:') ?? statsPct('math')
  const chineseScore = masteryAvg('chinese:') ?? statsPct('chinese')
  const poemKeys = Object.keys(p.challengeProgress || {}).filter((k) => k.includes('::poem::') || k.startsWith('extra_poem::'))
  const poemScore = masteryAvg('poem:') ?? Math.min(100, poemKeys.length * 15)
  const englishScore = masteryAvg('english:') ?? statsPct('english')
  const focusDays = Object.values(p.dailyRecords || {}).filter((d) => Object.keys(d || {}).length > 0).length
  const habitScore = Math.min(100, focusDays * 14)

  return [
    { key: 'math', label: '口算算理', score: mathScore },
    { key: 'chinese', label: '识字听写', score: chineseScore },
    { key: 'poem', label: '古诗阅读', score: poemScore },
    { key: 'english', label: '英语拼读', score: englishScore },
    { key: 'habit', label: '专注习惯', score: habitScore },
  ]
}
