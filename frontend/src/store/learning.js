// =========================================================================
// store/learning.js —— 学习统计、闯关结果、知识探索、互动卷与错题记录
// DAG 层级：依赖 store/state.js、store/sync.js、store/ledger.js、store/gamification.js
// =========================================================================
import { playCelebrateSound } from '../utils/audio.js'
import { levelReward } from '../utils/challenge-engine/scoring.js'
import { updateMasteryEntry } from '../utils/masteryEngine.js'
import { normalizeVocabKey, normalizeVocabRecord, applyVocabReview, toggleVocabMastered } from '../utils/vocabSrs.js'
import { showToast, launchConfetti } from './ui.js'
import { store, todayStr, ensureDailyExtra } from './state.js'
import { saveProfile } from './sync.js'
import { rewardStars } from './ledger.js'
import { checkBadges } from './gamification.js'

export function recordStat(subject, isRight, knowledgeKey = null) {
  const p = store.profile
  if (!p) return
  if (!p.stats) p.stats = {}
  if (!p.stats[subject]) p.stats[subject] = { right: 0, total: 0 }
  p.stats[subject].total++
  if (isRight) p.stats[subject].right++

  if (knowledgeKey) {
    if (!p.masteryMap || typeof p.masteryMap !== 'object') p.masteryMap = {}
    p.masteryMap[knowledgeKey] = updateMasteryEntry(p.masteryMap[knowledgeKey], isRight)
  }

  const today = todayStr()
  if (!p.dailyRecords) p.dailyRecords = {}
  if (!p.dailyRecords[today]) p.dailyRecords[today] = {}
  const day = p.dailyRecords[today]
  if (!day[subject]) day[subject] = { correct_count: 0, wrong_count: 0 }
  if (isRight) {
    day[subject].correct_count++
    const extra = ensureDailyExtra(p)
    if (subject === 'math') extra.mathCount = (extra.mathCount || 0) + 1
    if (subject === 'chinese') extra.chineseCount = (extra.chineseCount || 0) + 1
    if (subject === 'english') extra.englishCount = (extra.englishCount || 0) + 1
    if (knowledgeKey === 'pinyin_confuse') {
      if (!p.counters) p.counters = {}
      p.counters.pinyinConfuseRight = (p.counters.pinyinConfuseRight || 0) + 1
      extra.pinyinConfuseCount = (extra.pinyinConfuseCount || 0) + 1
    } else if (knowledgeKey === 'phonics') {
      if (!p.counters) p.counters = {}
      p.counters.phonicsRight = (p.counters.phonicsRight || 0) + 1
    } else if (knowledgeKey === 'math_brain') {
      if (!p.counters) p.counters = {}
      p.counters.mathBrainRight = (p.counters.mathBrainRight || 0) + 1
      extra.mathBrainCount = (extra.mathBrainCount || 0) + 1
    } else if (knowledgeKey === 'dialog') {
      extra.dialogCount = (extra.dialogCount || 0) + 1
    } else if (knowledgeKey === 'poem') {
      extra.poemCount = (extra.poemCount || 0) + 1
    }
  } else {
    day[subject].wrong_count++
    if (knowledgeKey === 'pinyin_confuse') {
      if (!p.counters) p.counters = {}
      p.counters.pinyinConfuseWrong = (p.counters.pinyinConfuseWrong || 0) + 1
    } else if (knowledgeKey === 'phonics') {
      if (!p.counters) p.counters = {}
      p.counters.phonicsWrong = (p.counters.phonicsWrong || 0) + 1
    } else if (knowledgeKey === 'math_brain') {
      if (!p.counters) p.counters = {}
      p.counters.mathBrainWrong = (p.counters.mathBrainWrong || 0) + 1
    }
  }
  const dates = Object.keys(p.dailyRecords).sort()
  while (dates.length > 14) delete p.dailyRecords[dates.shift()]

  checkBadges()
  saveProfile()
}

export function recordChallengeResult(levelKey, { stars = 0, correct = 0, total = 0 } = {}) {
  const p = store.profile
  if (!p || !levelKey) return { stars: 0, gainedStars: 0, improved: false }
  if (!p.challengeProgress || typeof p.challengeProgress !== 'object') p.challengeProgress = {}
  const prev = p.challengeProgress[levelKey] || { stars: 0, best: 0, total: 0, attempts: 0, clearedAt: '' }
  const prevStars = Math.max(0, Math.min(3, Number(prev.stars) || 0))
  const curStars = Math.max(0, Math.min(3, Number(stars) || 0))
  const nextStars = Math.max(prevStars, curStars)
  const extra = ensureDailyExtra(p)
  if (curStars >= 1) extra.challengeCount = (extra.challengeCount || 0) + 1
  const gained = levelReward(nextStars) - levelReward(prevStars)
  p.challengeProgress[levelKey] = {
    stars: nextStars,
    best: Math.max(Number(prev.best) || 0, Number(correct) || 0),
    total: Math.max(Number(prev.total) || 0, Number(total) || 0),
    attempts: (Number(prev.attempts) || 0) + 1,
    clearedAt: nextStars >= 1 ? prev.clearedAt || todayStr() : prev.clearedAt || '',
  }
  if (gained > 0) {
    const parts = String(levelKey).split('::')
    const rawSubj = parts[0] === 'extra_poem' ? 'poem' : parts[1] || ''
    const skillTrack = rawSubj === 'math' ? 'math' : rawSubj === 'english' ? 'english' : 'language'
    const subjLabel = rawSubj === 'math' ? '数学' : rawSubj === 'english' ? '英语' : rawSubj === 'poem' ? '古诗' : '语文'
    const itemName = parts[2] || ''
    rewardStars(gained, null, {
      refKey: `challenge:${levelKey}:${nextStars}`,
      reason: `课程冒险${subjLabel}关${itemName ? `·${itemName}` : ''}（${nextStars}★）`,
      skillTrack,
    })
  } else {
    checkBadges()
    saveProfile()
  }
  return { stars: nextStars, gainedStars: gained > 0 ? gained : 0, improved: nextStars > prevStars }
}

export function completeExploreItem(item) {
  const p = store.profile
  if (!p || !item?.id) return { ok: false, duplicate: false }
  const refKey = `explore:${item.id}`
  if (!Array.isArray(p.exploreDone)) p.exploreDone = []
  const alreadyDone = p.exploreDone.includes(item.id)
  if (!alreadyDone) p.exploreDone.push(item.id)
  const extra = ensureDailyExtra(p)
  if (!alreadyDone) extra.exploreCount = (extra.exploreCount || 0) + 1
  if (item.category) {
    if (!Array.isArray(p.exploreCatsDone)) p.exploreCatsDone = []
    if (!p.exploreCatsDone.includes(item.category)) p.exploreCatsDone.push(item.category)
  }
  const reward = Number(item.rewardStars) || 3
  const granted = rewardStars(reward, null, {
    refKey,
    reason: `知识探索：${item.title}`,
    skillTrack: item.skillTrack || 'science',
  })
  if (granted) {
    playCelebrateSound()
    launchConfetti()
    showToast(`🧭 探索完成！获得 +${reward}⭐`)
  }
  saveProfile()
  return { ok: true, duplicate: alreadyDone || !granted, reward: granted ? reward : 0 }
}

export function toggleExploreFavorite(itemId) {
  const p = store.profile
  if (!p || !itemId) return false
  if (!Array.isArray(p.exploreFavorites)) p.exploreFavorites = []
  const idx = p.exploreFavorites.indexOf(itemId)
  if (idx >= 0) {
    p.exploreFavorites.splice(idx, 1)
    saveProfile()
    return false
  }
  p.exploreFavorites.push(itemId)
  saveProfile()
  return true
}

export function recordMathPaperResult(modeId, pct, stars = 0, totalQuestions = 0) {
  const p = store.profile
  if (!p || !modeId) return
  if (!p.mathPaperMastery || typeof p.mathPaperMastery !== 'object') p.mathPaperMastery = {}
  const prev = p.mathPaperMastery[modeId] || { bestPct: 0, bestStars: 0, attempts: 0, lastAt: '' }
  p.mathPaperMastery[modeId] = {
    bestPct: Math.max(Number(prev.bestPct) || 0, Math.max(0, Math.min(100, Number(pct) || 0))),
    bestStars: Math.max(Number(prev.bestStars) || 0, Math.max(0, Math.min(3, Number(stars) || 0))),
    attempts: (Number(prev.attempts) || 0) + 1,
    lastPct: Math.max(0, Math.min(100, Number(pct) || 0)),
    lastTotal: Number(totalQuestions) || 0,
    lastAt: new Date().toISOString(),
  }
  saveProfile()
}

export function addWrongQuestion(item) {
  const p = store.profile
  if (!p) return
  if (!p.wrongQuestions) p.wrongQuestions = []
  const today = todayStr()
  const type = item.type || '错题'
  const subject = item.subject || (type.includes('数学') ? 'math' : type.includes('英语') ? 'english' : 'chinese')
  const existing = p.wrongQuestions.find((q) => q.prompt === item.prompt && q.answer === item.answer)
  if (existing) {
    existing.wrongCount = (existing.wrongCount || 1) + 1
    existing.lastWrongAt = today
    if (!existing.visual && item.visual) {
      existing.visual = item.visual
      if (item.visualSource) existing.visualSource = item.visualSource
    }
    if (!existing.audioKey && item.audioKey) existing.audioKey = item.audioKey
    if (!existing.audioText && item.audioText) existing.audioText = item.audioText
    if (!existing.audioLang && item.audioLang) existing.audioLang = item.audioLang
    existing.review = { stage: 0, interval: 0, dueDate: today, mastered: false }
    saveProfile()
    return
  }
  p.wrongQuestions.unshift({
    id: Date.now() + Math.random(),
    createdAt: today,
    wrongCount: 1,
    termId: item.termId || p.gradeTerm || 'g1_s1',
    ...item,
    subject,
    review: { stage: 0, interval: 0, dueDate: today, mastered: false },
  })
  saveProfile()
}

/** 切换英语单词「⭐ 生词本」收藏状态 */
export function toggleVocabBookmark(word) {
  const p = store.profile
  const key = normalizeVocabKey(word)
  if (!p || !key) return false
  if (!p.vocabMastery || typeof p.vocabMastery !== 'object') p.vocabMastery = {}
  const prev = normalizeVocabRecord(p.vocabMastery[key]) || {
    stage: 0,
    bookmarked: false,
    right: 0,
    wrong: 0,
    lastReview: '',
    nextReview: '',
  }
  const next = { ...prev, bookmarked: !prev.bookmarked }
  p.vocabMastery[key] = next
  saveProfile()
  return next.bookmarked
}

/** 一键切换英语单词「已掌握 / 待巩固」状态 */
export function toggleVocabKnown(word) {
  const p = store.profile
  const key = normalizeVocabKey(word)
  if (!p || !key) return null
  if (!p.vocabMastery || typeof p.vocabMastery !== 'object') p.vocabMastery = {}
  const next = toggleVocabMastered(p.vocabMastery[key], todayStr())
  p.vocabMastery[key] = next
  saveProfile()
  return next
}

/** 记录一次英语单词复习结果并驱动艾宾浩斯 SRS 升降阶 */
export function recordVocabReview(word, isCorrect) {
  const p = store.profile
  const key = normalizeVocabKey(word)
  if (!p || !key) return null
  if (!p.vocabMastery || typeof p.vocabMastery !== 'object') p.vocabMastery = {}
  const next = applyVocabReview(p.vocabMastery[key], Boolean(isCorrect), todayStr())
  p.vocabMastery[key] = next
  const extra = ensureDailyExtra(p)
  extra.srsReviewCount = (extra.srsReviewCount || 0) + 1
  if (isCorrect) extra.reviewCount = (extra.reviewCount || 0) + 1
  checkBadges()
  saveProfile()
  return next
}

/** 完成一篇英语分级短文阅读并奖励星星 */
export function completeEnglishReading(item) {
  const p = store.profile
  if (!p || !item?.id) return { ok: false, duplicate: false }
  if (!Array.isArray(p.englishReadingDone)) p.englishReadingDone = []
  const alreadyDone = p.englishReadingDone.includes(item.id)
  if (!alreadyDone) p.englishReadingDone.push(item.id)
  const extra = ensureDailyExtra(p)
  extra.readingCount = (extra.readingCount || 0) + 1
  const reward = 4
  const granted = rewardStars(reward, null, {
    refKey: `en_reader:${item.id}`,
    reason: `英语分级阅读：${item.titleCn || item.title}`,
    skillTrack: 'english',
  })
  if (granted) {
    playCelebrateSound()
    launchConfetti()
    showToast(`📘 英语阅读通关！获得 +${reward}⭐`)
  }
  checkBadges()
  saveProfile()
  return { ok: true, duplicate: alreadyDone || !granted, reward: granted ? reward : 0 }
}

/** 完成一篇语文短文阅读理解并奖励星星 */
export function completeChineseReading(item) {
  const p = store.profile
  if (!p || !item?.id) return { ok: false, duplicate: false }
  if (!Array.isArray(p.chineseReadingDone)) p.chineseReadingDone = []
  const alreadyDone = p.chineseReadingDone.includes(item.id)
  if (!alreadyDone) p.chineseReadingDone.push(item.id)
  const extra = ensureDailyExtra(p)
  extra.readingCount = (extra.readingCount || 0) + 1
  const reward = 4
  const granted = rewardStars(reward, null, {
    refKey: `cn_reader:${item.id}`,
    reason: `语文短文阅读：${item.title}`,
    skillTrack: 'language',
  })
  if (granted) {
    playCelebrateSound()
    launchConfetti()
    showToast(`📖 阅读理解通关！获得 +${reward}⭐`)
  }
  checkBadges()
  saveProfile()
  return { ok: true, duplicate: alreadyDone || !granted, reward: granted ? reward : 0 }
}

/** 保存一篇写话 / 作文提纲草稿（最多保留 30 篇） */
export function saveWritingWork(work) {
  const p = store.profile
  if (!p || !work?.title) return null
  if (!Array.isArray(p.writingWorks)) p.writingWorks = []
  const entry = {
    id: work.id || `w_${Date.now()}`,
    promptId: work.promptId || '',
    title: String(work.title).trim(),
    band: work.band || 'low',
    text: String(work.text || '').trim(),
    parts: work.parts && typeof work.parts === 'object' ? { ...work.parts } : {},
    charCount: String(work.text || '').replace(/\s/g, '').length,
    updatedAt: new Date().toISOString(),
  }
  const idx = p.writingWorks.findIndex((w) => w.id === entry.id)
  if (idx >= 0) p.writingWorks[idx] = entry
  else p.writingWorks.unshift(entry)
  if (p.writingWorks.length > 30) p.writingWorks = p.writingWorks.slice(0, 30)
  saveProfile()
  return entry
}

export function deleteWritingWork(id) {
  const p = store.profile
  if (!p || !Array.isArray(p.writingWorks)) return
  p.writingWorks = p.writingWorks.filter((w) => w.id !== id)
  saveProfile()
}

export function noteMathSprintScore(score) {
  const p = store.profile
  if (!p) return
  if (!p.counters) p.counters = {}
  const n = Math.max(0, Number(score) || 0)
  if (n > (p.counters.mathSprintBest || 0)) p.counters.mathSprintBest = n
  checkBadges()
  saveProfile()
}

export function noteFocusComplete() {
  const p = store.profile
  if (!p) return
  if (!p.counters) p.counters = {}
  p.counters.focusDone = (p.counters.focusDone || 0) + 1
  const extra = ensureDailyExtra(p)
  extra.focusCount = (extra.focusCount || 0) + 1
  checkBadges()
  saveProfile()
}
