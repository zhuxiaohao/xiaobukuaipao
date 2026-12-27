// =========================================================================
// 三科标准套卷成绩历史与满分印章（持久化于 store.profile.paperHistory）
// =========================================================================

/** 读取某套试卷的历史记录（旧存档安全兜底） */
export function getPaperRecord(profile, paperId) {
  const map = profile?.paperHistory
  if (!map || typeof map !== 'object') return { bestScore: 0, bestStars: 0, attempts: 0, perfect: false, lastAt: '' }
  const rec = map[paperId]
  if (!rec || typeof rec !== 'object') return { bestScore: 0, bestStars: 0, attempts: 0, perfect: false, lastAt: '' }
  return {
    bestScore: Math.max(0, Math.min(100, Number(rec.bestScore) || 0)),
    bestStars: Math.max(0, Math.min(3, Number(rec.bestStars) || 0)),
    attempts: Math.max(0, Number(rec.attempts) || 0),
    perfect: Boolean(rec.perfect || Number(rec.bestScore) >= 100),
    lastAt: String(rec.lastAt || ''),
  }
}

/** 按百分制分数评定星级（>=95 三星，>=85 二星，>=60 一星） */
export function scoreToStars(score) {
  const s = Number(score) || 0
  if (s >= 95) return 3
  if (s >= 85) return 2
  if (s >= 60) return 1
  return 0
}

/** 写入一次试卷交卷成绩，返回更新后的记录与是否刷新最高分 */
export function savePaperRecord(profile, paperId, score, extra = {}) {
  if (!profile || !paperId) return { record: null, isNewBest: false, isFirstPerfect: false, rewardStars: 0 }
  if (!profile.paperHistory || typeof profile.paperHistory !== 'object') {
    profile.paperHistory = {}
  }
  const cleanScore = Math.max(0, Math.min(100, Math.round(Number(score) || 0)))
  const stars = scoreToStars(cleanScore)
  const prev = getPaperRecord(profile, paperId)
  const rawPrev = profile.paperHistory[paperId] || {}
  const isNewBest = prev.attempts === 0 || cleanScore > prev.bestScore
  const isFirstPerfect = cleanScore >= 95 && !prev.perfect
  const next = {
    bestScore: Math.max(prev.bestScore, cleanScore),
    bestStars: Math.max(prev.bestStars, stars),
    attempts: prev.attempts + 1,
    perfect: prev.perfect || cleanScore >= 95,
    subject: extra.subject || rawPrev.subject || '',
    termId: extra.termId || rawPrev.termId || '',
    title: extra.title || rawPrev.title || '',
    lastAt: new Date().toISOString(),
  }
  profile.paperHistory[paperId] = next
  const rewardStars = isFirstPerfect ? 8 : stars >= 2 ? 4 : stars === 1 ? 2 : 0
  return { record: next, stars, isNewBest, isFirstPerfect, rewardStars }
}

/** 按学期或学科汇总已作答套卷 */
export function summarizePaperHistory(profile, { termId = '', subject = '' } = {}) {
  const map = profile?.paperHistory
  if (!map || typeof map !== 'object') return { count: 0, perfectCount: 0, avgScore: 0, rows: [] }
  const rows = []
  for (const [id, rec] of Object.entries(map)) {
    if (!rec || typeof rec !== 'object') continue
    if (termId && rec.termId && rec.termId !== termId) continue
    if (subject && rec.subject && rec.subject !== subject) continue
    rows.push({ id, ...getPaperRecord(profile, id), subject: rec.subject || '', termId: rec.termId || '', title: rec.title || id })
  }
  const count = rows.length
  const perfectCount = rows.filter((r) => r.perfect).length
  const avgScore = count ? Math.round(rows.reduce((s, r) => s + r.bestScore, 0) / count) : 0
  return { count, perfectCount, avgScore, rows }
}
