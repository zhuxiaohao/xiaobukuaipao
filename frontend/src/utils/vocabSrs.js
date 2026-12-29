// =========================================================================
// 英语单词掌握度与简版艾宾浩斯间隔复习（SRS）纯函数引擎
// 无 Vue 依赖，统一使用本地日期工具避免 UTC 跨日偏移
// =========================================================================
import { localDateStr } from '../../../shared/date-rng.mjs'

export const SRS_INTERVAL_DAYS = [0, 1, 3, 7, 15, 30]

/** 规范化单词存储键 */
export function normalizeVocabKey(word) {
  return String(word || '').trim().toLowerCase()
}

/** 基于 YYYY-MM-DD 安全加减天数并返回本地 YYYY-MM-DD */
export function addDays(dateStr, days = 0) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || '').trim())
  const base = m
    ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    : new Date()
  base.setDate(base.getDate() + (Number(days) || 0))
  return localDateStr(base)
}

/** 清洗单条掌握度记录 */
export function normalizeVocabRecord(rec) {
  if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return null
  const finiteInt = (v, min = 0, max = Infinity) => {
    const n = Number(v)
    if (!Number.isFinite(n) || n <= min) return min
    return Math.min(max, Math.floor(n))
  }
  const stage = finiteInt(rec.stage, 0, 5)
  const normDate = (s) => {
    const str = String(s || '').trim()
    const m = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/.exec(str)
    return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : str
  }
  return {
    stage,
    bookmarked: Boolean(rec.bookmarked),
    right: finiteInt(rec.right, 0),
    wrong: finiteInt(rec.wrong, 0),
    lastReview: normDate(rec.lastReview),
    nextReview: normDate(rec.nextReview),
  }
}

/** 应用一次复习结果并返回新记录（答对升阶，答错回退至 0/1 并自动加入生词本） */
export function applyVocabReview(prevRecord, isCorrect, today = localDateStr()) {
  const prev = normalizeVocabRecord(prevRecord) || {
    stage: 0,
    bookmarked: false,
    right: 0,
    wrong: 0,
    lastReview: '',
    nextReview: '',
  }
  if (isCorrect) {
    const nextStage = Math.min(5, prev.stage + 1)
    return {
      stage: nextStage,
      bookmarked: prev.bookmarked,
      right: prev.right + 1,
      wrong: prev.wrong,
      lastReview: today,
      nextReview: addDays(today, SRS_INTERVAL_DAYS[nextStage]),
    }
  }
  const nextStage = Math.max(0, Math.min(1, prev.stage - 2))
  return {
    stage: nextStage,
    bookmarked: true,
    right: prev.right,
    wrong: prev.wrong + 1,
    lastReview: today,
    nextReview: today,
  }
}

/** 一键切换“已掌握 / 待巩固” */
export function toggleVocabMastered(prevRecord, today = localDateStr()) {
  const prev = normalizeVocabRecord(prevRecord) || {
    stage: 0,
    bookmarked: false,
    right: 0,
    wrong: 0,
    lastReview: '',
    nextReview: '',
  }
  if (prev.stage >= 4) {
    return {
      ...prev,
      stage: 1,
      lastReview: today,
      nextReview: addDays(today, 1),
    }
  }
  return {
    ...prev,
    stage: 5,
    lastReview: today,
    nextReview: addDays(today, 30),
  }
}

/** 判断某单词是否今日到期需复习（已学过且未完全掌握，且到期日 <= 今天） */
export function isVocabDue(record, today = localDateStr()) {
  const rec = normalizeVocabRecord(record)
  if (!rec) return false
  if (rec.stage >= 5) return false
  if (!rec.lastReview && rec.right === 0 && rec.wrong === 0 && rec.stage === 0) return false
  return !rec.nextReview || rec.nextReview <= today
}

/** 汇总词库 SRS 学习统计 */
export function getVocabSrsSummary(wordList = [], masteryMap = {}, today = localDateStr()) {
  const seen = new Set()
  let mastered = 0
  let learning = 0
  let dueCount = 0
  let bookmarkedCount = 0
  const map = masteryMap && typeof masteryMap === 'object' ? masteryMap : {}

  for (const item of wordList || []) {
    const key = normalizeVocabKey(typeof item === 'string' ? item : item?.word)
    if (!key || seen.has(key)) continue
    seen.add(key)
    const rec = normalizeVocabRecord(map[key])
    if (!rec) continue
    if (rec.bookmarked) bookmarkedCount++
    if (rec.stage >= 5) {
      mastered++
    } else if (rec.stage > 0 || rec.right > 0 || rec.wrong > 0 || rec.lastReview) {
      learning++
      if (isVocabDue(rec, today)) dueCount++
    }
  }

  return {
    total: seen.size,
    mastered,
    learning,
    dueCount,
    bookmarkedCount,
  }
}
