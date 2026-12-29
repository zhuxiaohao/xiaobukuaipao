// 英语单词图卡听音小测：出题、判分、SRS 复习与奖励闭环
import { ref, computed } from 'vue'
import { isVocabDue } from '../../../utils/vocabSrs.js'
import {
  store, recordStat, rewardStars, rewardPetFromActivity, todayStr,
  ensureDailyExtra, addWrongQuestion, saveProfile, recordVocabReview,
} from '../../../store/app.js'
import { launchConfetti } from '../../../store/ui.js'
import { playCorrectSound, playWrongSound, playCelebrateSound } from '../../../utils/audio.js'
import { useDialogA11y } from '../../../composables/useDialogA11y.js'
import { useManagedTimers } from '../../../composables/useManagedTimers.js'
import { shuffle } from '../../../../../shared/date-rng.mjs'

export function useVocabQuiz({ allMergedWords, filteredWords, activeSource, activeCat, quizLength, getWordRecord, speakWord }) {
const { setTimeoutSafe, clearTimeoutSafe } = useManagedTimers()
const quiz = ref(null)
const quizScopeKey = computed(() => (activeSource.value === 'current_term' ? 'current_term' : activeCat.value))
let quizTimer = null
useDialogA11y(computed(() => Boolean(quiz.value)), closeQuiz)

function closeQuiz() {
  clearTimeoutSafe(quizTimer)
  quiz.value = null
}

function dedupeByWord(list) {
  const seen = new Set()
  const out = []
  for (const item of list) {
    const k = String(item.word || '').toLowerCase()
    if (!k || seen.has(k)) continue
    seen.add(k)
    out.push(item)
  }
  return out
}

function pickDistractors(target, preferredPool, globalPool) {
  const picked = []
  const usedWords = new Set([String(target.word || '').toLowerCase()])
  const usedCns = new Set([String(target.cn || '').trim()])
  const tryAddFrom = (candidates) => {
    for (const cand of shuffle(candidates)) {
      if (picked.length >= 3) break
      const wKey = String(cand.word || '').toLowerCase()
      const cnKey = String(cand.cn || '').trim()
      if (!wKey || usedWords.has(wKey)) continue
      if (cnKey && usedCns.has(cnKey)) continue
      usedWords.add(wKey)
      if (cnKey) usedCns.add(cnKey)
      picked.push(cand)
    }
  }
  tryAddFrom(preferredPool.filter((x) => x.cat === target.cat && x.level === target.level))
  if (picked.length < 3) tryAddFrom(preferredPool.filter((x) => x.cat === target.cat || x.level === target.level))
  if (picked.length < 3) tryAddFrom(preferredPool)
  if (picked.length < 3) tryAddFrom(globalPool)
  return picked
}

function startQuizWithPool(rawPool, scopeKey, fixedCount = null) {
  clearTimeoutSafe(quizTimer)
  const globalPool = dedupeByWord(allMergedWords.value)
  if (globalPool.length < 2) return
  const pool = dedupeByWord(rawPool.length >= 2 ? rawPool : globalPool)
  const count = fixedCount
    ? Math.min(fixedCount, pool.length)
    : Math.min(pool.length >= 20 ? quizLength.value : 5, pool.length)
  const targets = shuffle(pool).slice(0, count)
  const items = targets.map((t) => {
    const distractors = pickDistractors(t, pool, globalPool)
    return { target: t, options: shuffle([t, ...distractors]) }
  })
  quiz.value = {
    idx: 0,
    scopeKey,
    items,
    correct: 0,
    wrongAddedCount: 0,
    locked: false,
    selected: null,
    done: false,
    reward: 0,
  }
  speakWord(items[0].target)
}

function startQuiz() {
  const rawPool = filteredWords.value.length >= 4 ? filteredWords.value : allMergedWords.value
  startQuizWithPool(rawPool, quizScopeKey.value)
}

function startDueQuiz() {
  const today = todayStr()
  const duePool = allMergedWords.value.filter((w) => isVocabDue(getWordRecord(w.word), today))
  if (!duePool.length) return
  startQuizWithPool(duePool, 'srs_due', 10)
}

function quizOptClass(opt) {
  const qz = quiz.value
  if (!qz || !qz.locked) return 'bg-violet-50/50 border-violet-200 hover:border-violet-400'
  const t = qz.items[qz.idx].target
  if (opt.word === t.word) return 'bg-emerald-100 border-emerald-400'
  if (opt.word === qz.selected) return 'bg-rose-100 border-rose-400'
  return 'bg-stone-50 border-stone-200 opacity-50'
}

function answerQuiz(opt) {
  const qz = quiz.value
  if (!qz || qz.locked) return
  qz.locked = true
  qz.selected = opt.word
  const ok = opt.word === qz.items[qz.idx].target.word
  const target = qz.items[qz.idx].target
  recordStat('english', ok)
  recordVocabReview(target.word, ok)
  if (ok) {
    qz.correct++
    playCorrectSound()
  } else {
    qz.wrongAddedCount = (qz.wrongAddedCount || 0) + 1
    playWrongSound()
    const item = qz.items[qz.idx]
    addWrongQuestion({
      type: '英语单词',
      subject: 'english',
      prompt: `"${target.word}" 的意思是？`,
      answer: `${target.emoji || '📘'} ${target.cn}`,
      options: item.options.map((o) => `${o.emoji || '📘'} ${o.cn}`),
      audioText: target.word,
      audioLang: 'en-US',
      audioKey: target.audioKey || `en_${String(target.word || '').toLowerCase()}`,
    })
  }
  clearTimeoutSafe(quizTimer)
  quizTimer = setTimeoutSafe(() => {
    if (!quiz.value) return
    if (qz.idx + 1 >= qz.items.length) {
      qz.done = true
      // 防刷：0 分不给星星与糖果；每个主题每日最多领 2 次奖励
      const scope = qz.scopeKey || 'all'
      const today = todayStr()
      const extra = ensureDailyExtra(store.profile)
      const used = Number(extra?.engVocabCounts?.[scope]) || 0
      const stars = qz.correct > 0 && used < 2 ? qz.correct : 0
      qz.reward = stars
      qz.limitReached = qz.correct > 0 && used >= 2
      qz.droppedCandy = false
      if (stars > 0) {
        const attemptNo = used + 1
        if (extra?.engVocabCounts) extra.engVocabCounts[scope] = attemptNo
        saveProfile()
        rewardStars(stars, 'english', {
          refKey: `eng_vocab_quiz:${scope}:${today}:${attemptNo}`,
          reason: `英语单词图卡小测（${qz.correct}/${qz.items.length}）`,
          skillTrack: 'english',
          skipPetExp: true,
          skipFoodDrop: true,
        })
        if (qz.correct >= 3) {
          qz.droppedCandy = true
          rewardPetFromActivity({
            rawExp: Math.max(10, qz.correct * 6),
            subject: 'english',
            moodDelta: 10,
          })
        } else {
          rewardPetFromActivity({
            rawExp: Math.max(4, qz.correct * 3),
            subject: null,
            moodDelta: 5,
          })
        }
        playCelebrateSound()
        launchConfetti()
      }
    } else {
      qz.idx++
      qz.locked = false
      qz.selected = null
      speakWord(qz.items[qz.idx].target)
    }
  }, 700)
}
  return { quiz, closeQuiz, startQuiz, startDueQuiz, quizOptClass, answerQuiz, cleanupQuiz: () => clearTimeoutSafe(quizTimer) }
}
