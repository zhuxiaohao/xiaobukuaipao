// =========================================================================
// 跨学科艾宾浩斯统一复习引擎（纯函数，无 Vue 依赖）
// 覆盖：数学错题（wrongQuestions）、语文听写错词（wrongDictationWords）、英语单词（vocabMastery）
// 旧档案零迁移成本：缺失 srsStage/nextReviewDate 的记录自动视为今日到期
// =========================================================================
import { localDateStr } from '../../../shared/date-rng.mjs'
import { addDays, applyVocabReview, isVocabDue } from './vocabSrs.js'

export const SRS_REVIEW_INTERVALS = [1, 2, 4, 7, 15]
export const SRS_MAX_STAGE = 5

function daysBetween(fromDate, toDate) {
  const m1 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(fromDate || ''))
  const m2 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(toDate || ''))
  if (!m1 || !m2) return 0
  const a = new Date(Number(m1[1]), Number(m1[2]) - 1, Number(m1[3])).getTime()
  const b = new Date(Number(m2[1]), Number(m2[2]) - 1, Number(m2[3])).getTime()
  return Math.max(0, Math.round((b - a) / 86400000))
}

/** 规范化轻量 SRS 字段（兼容旧 review 结构） */
function normalizeSrsFields(item = {}) {
  const raw = item && typeof item === 'object' ? item : {}
  const srsStage = Math.max(0, Math.min(SRS_MAX_STAGE, Math.floor(Number(raw.srsStage ?? raw.stage) || 0)))
  const consecutiveRight = Math.max(0, Math.floor(Number(raw.consecutiveRight) || 0))
  return {
    srsStage,
    nextReviewDate: String(raw.nextReviewDate || raw.nextReview || ''),
    consecutiveRight,
    mastered: srsStage >= SRS_MAX_STAGE || Boolean(raw.mastered),
    lastReviewDate: String(raw.lastReviewDate || raw.lastReview || ''),
  }
}

/**
 * 计算一次复习后的 SRS 状态（不可变纯函数）
 * 答对升阶并按 [1, 2, 4, 7, 15] 天推算下次复习；达 5 阶标记为已征服归档；
 * 答错立即重置为 0 阶，次日必复测。
 */
export function computeNextReview(item, isCorrect, today = localDateStr()) {
  const base = typeof item === 'string' ? { word: item } : (item && typeof item === 'object' ? item : {})
  const prev = normalizeSrsFields(base)
  // 已有旧版 review 结构时以其到期日作为兜底，避免重复立即弹出
  const fallbackDue = String(base?.review?.dueDate || '')
  if (isCorrect) {
    const nextStage = Math.min(SRS_MAX_STAGE, prev.srsStage + 1)
    return {
      ...base,
      srsStage: nextStage,
      consecutiveRight: prev.consecutiveRight + 1,
      nextReviewDate: addDays(today, SRS_REVIEW_INTERVALS[nextStage - 1]),
      mastered: nextStage >= SRS_MAX_STAGE,
      lastReviewDate: today,
    }
  }
  return {
    ...base,
    srsStage: 0,
    consecutiveRight: 0,
    nextReviewDate: addDays(today, 1),
    mastered: false,
    lastReviewDate: today,
    ...(fallbackDue ? { review: { ...(base.review || {}), dueDate: addDays(today, 1), mastered: false } } : {}),
  }
}

function toQueueItem(entry, subject, kind, extra) {
  const srs = normalizeSrsFields(entry)
  const dueDate = srs.nextReviewDate || entry?.review?.dueDate || ''
  const overdueDays = dueDate ? daysBetween(dueDate, extra.today) : 999
  return {
    id: extra.id,
    refKey: extra.refKey,
    subject,
    kind,
    prompt: extra.prompt,
    answer: String(extra.answer || ''),
    word: extra.word || '',
    options: extra.options || null,
    audioKey: extra.audioKey || '',
    audioText: extra.audioText || '',
    audioLang: extra.audioLang || '',
    visual: extra.visual || null,
    visualSource: extra.visualSource || '',
    explanation: extra.explanation || '',
    reviewMode: extra.reviewMode || '',
    srsStage: srs.srsStage,
    nextReviewDate: dueDate,
    consecutiveRight: srs.consecutiveRight,
    overdueDays,
  }
}

/** 跨学科汇总今日到期复习项：按逾期天数降序、三科交替排布 */
export function collectDueReviewQueue(profile, today = localDateStr(), limit = 15) {
  if (!profile || typeof profile !== 'object') return []
  const buckets = { math: [], chinese: [], english: [] }

  for (const q of profile.wrongQuestions || []) {
    if (!q || typeof q !== 'object') continue
    const srs = normalizeSrsFields(q)
    if (srs.mastered || q.review?.mastered) continue
    const dueDate = srs.nextReviewDate || q.review?.dueDate || ''
    if (dueDate && dueDate > today) continue
    const subject = q.subject === 'english' ? 'english' : q.subject === 'chinese' ? 'chinese' : 'math'
    buckets[subject].push(toQueueItem(q, subject, 'wrong', {
      id: `wq:${q.id || `${q.prompt}::${q.answer}`}`,
      refKey: q.id,
      prompt: q.prompt || q.question || '算一算',
      answer: q.answer,
      options: q.options,
      audioKey: q.audioKey || '',
      audioText: q.audioText || '',
      audioLang: q.audioLang || '',
      visual: q.visual || null,
      visualSource: q.visualSource || '',
      explanation: q.explanation || '',
      reviewMode: q.reviewMode || '',
      today,
    }))
  }

  const dictationMap = profile.dictationSrs && typeof profile.dictationSrs === 'object' ? profile.dictationSrs : {}
  for (const entry of profile.wrongDictationWords || []) {
    const word = String(typeof entry === 'string' ? entry : (entry?.word || entry?.text || '')).trim()
    if (!word) continue
    const srsSource = typeof entry === 'object' && entry?.srsStage != null
      ? entry
      : (dictationMap[word] || {})
    const srs = normalizeSrsFields(srsSource)
    if (srs.mastered) continue
    const dueDate = srs.nextReviewDate || ''
    if (dueDate && dueDate > today) continue
    buckets.chinese.push(toQueueItem(srsSource, 'chinese', 'dictation', {
      id: `dict:${word}`,
      refKey: word,
      prompt: `听音写词：${word}`,
      answer: word,
      word,
      today,
    }))
  }

  const mastery = profile.vocabMastery && typeof profile.vocabMastery === 'object' ? profile.vocabMastery : {}
  for (const [key, rec] of Object.entries(mastery)) {
    const word = String(key || '').trim()
    if (!word || !isVocabDue(rec, today)) continue
    const srs = normalizeSrsFields(rec)
    buckets.english.push(toQueueItem({ ...rec, nextReviewDate: rec.nextReview }, 'english', 'vocab', {
      id: `vocab:${word}`,
      refKey: word,
      prompt: `拼读单词：${word}`,
      answer: word,
      word,
      today,
    }))
  }

  for (const key of Object.keys(buckets)) {
    buckets[key].sort((a, b) => b.overdueDays - a.overdueDays || a.id.localeCompare(b.id))
  }

  // 三科轮询交替，保证不会让某一科连续霸屏（使用下标指针替代 shift，截取后才深拷贝 visual）
  const ordered = []
  const maxItems = Math.max(0, limit)
  const subjects = ['math', 'chinese', 'english']
  const cursors = { math: 0, chinese: 0, english: 0 }
  while (ordered.length < maxItems) {
    let progressed = false
    for (const s of subjects) {
      if (ordered.length >= maxItems) break
      const idx = cursors[s]
      if (idx < buckets[s].length) {
        const picked = buckets[s][idx]
        cursors[s] = idx + 1
        ordered.push(picked.visual ? { ...picked, visual: JSON.parse(JSON.stringify(picked.visual)) } : picked)
        progressed = true
      }
    }
    if (!progressed) break
  }
  return ordered
}

/** 将一次复习结果写回对应数据模型（兼容旧档案，返回更新后的 SRS 记录） */
export function applyReviewResult(profile, item, isCorrect, today = localDateStr()) {
  if (!profile || !item) return null
  if (item.kind === 'wrong' || item.kind === 'math' || String(item.id || '').startsWith('wq:')) {
    const q = (profile.wrongQuestions || []).find((x) => x && String(x.id) === String(item.refKey))
    if (!q) return null
    const next = computeNextReview(q, isCorrect, today)
    Object.assign(q, {
      srsStage: next.srsStage,
      nextReviewDate: next.nextReviewDate,
      consecutiveRight: next.consecutiveRight,
      lastReviewDate: next.lastReviewDate,
      review: { ...(q.review || {}), stage: next.srsStage, dueDate: next.nextReviewDate, mastered: next.mastered, interval: next.srsStage },
    })
    return next
  }
  if (item.kind === 'dictation') {
    const word = String(item.word || item.answer || '').trim()
    if (!word) return null
    if (!profile.dictationSrs || typeof profile.dictationSrs !== 'object') profile.dictationSrs = {}
    const prev = profile.dictationSrs[word] || {}
    const next = computeNextReview(prev, isCorrect, today)
    profile.dictationSrs[word] = next
    // 同时兼容直接把 SRS 字段写在错词对象上的旧/新混合数据
    const idx = (profile.wrongDictationWords || []).findIndex((w) => (typeof w === 'string' ? w : w?.word) === word)
    if (idx >= 0 && typeof profile.wrongDictationWords[idx] === 'object') {
      Object.assign(profile.wrongDictationWords[idx], {
        srsStage: next.srsStage,
        nextReviewDate: next.nextReviewDate,
        consecutiveRight: next.consecutiveRight,
        mastered: next.mastered,
      })
    }
    return next
  }
  if (item.kind === 'vocab') {
    const word = String(item.word || item.answer || '').trim().toLowerCase()
    if (!word) return null
    if (!profile.vocabMastery || typeof profile.vocabMastery !== 'object') profile.vocabMastery = {}
    const next = applyVocabReview(profile.vocabMastery[word], isCorrect, today)
    profile.vocabMastery[word] = next
    return {
      srsStage: next.stage,
      nextReviewDate: next.nextReview,
      consecutiveRight: next.right,
      mastered: next.stage >= SRS_MAX_STAGE,
    }
  }
  return null
}
