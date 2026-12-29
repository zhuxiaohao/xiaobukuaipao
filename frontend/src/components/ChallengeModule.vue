<template>
  <section class="space-y-4">
    <SpriteDefs />
    <!-- 地图页 -->
    <ChallengeMapView
      v-if="phase === 'map'"
      v-model:active-subject="activeSubject"
      :term-label="termLabel"
      :has-toc="hasToc"
      :subjects="subjects"
      :cleared-count="clearedCount"
      :total-playable="totalPlayable"
      :total-stars="totalStars"
      :extra-poem-term="extraPoemTerm"
      :extra-poems-list="extraPoemsList"
      :extra-poem-loading="extraPoemLoading"
      :extra-poem-levels="extraPoemLevels"
      @start-level="onLevelClick"
      @start-extra-poem="startExtraPoemLevel"
      @load-poem-term="loadExtraPoemTerm"
      @open-toy="openToy"
    />
    <!-- 答题页 -->
    <ChallengeQuizView
      v-else-if="phase === 'quiz' && currentQ"
      :quiz-level="quizLevel"
      :questions="questions"
      :q-index="qIndex"
      :current-q="currentQ"
      :answered="answered"
      :needs-fix="needsFix"
      :last-correct="lastCorrect"
      :picked="picked"
      :combo="combo"
      :question-results="questionResults"
      :toy="toyForLevel(quizLevel)"
      @choose="choose"
      @play-audio="playQuestionAudio"
      @exit="exitQuiz"
      @open-toy="openToy"
    />
    <!-- 结算页 -->
    <ChallengeResultView
      v-else-if="phase === 'result' && result"
      :result="result"
      :quiz-level="quizLevel"
      :next-level="nextLevel"
      @retry="retryLevel"
      @next="(lv) => lv.isExtraPoem ? startExtraPoemLevel(lv) : startLevel(lv)"
      @back-to-map="backToMap"
    />
  </section>
</template>

<script setup>
import { ref, computed, watch, onMounted, onActivated, onDeactivated, onBeforeUnmount } from 'vue'
import {
  store,
  curriculum,
  activeTerm,
  recordStat,
  addWrongQuestion,
  recordChallengeResult,
  rewardPetFromActivity,
} from '../store/app.js'
import { ui, showToast, launchConfetti, switchTab } from '../store/ui.js'
import { playCorrectSound, playComboSound, playWrongSound, playCelebrateSound, speak, stopSpeaking } from '../utils/audio.js'
import SpriteDefs from './math-paper/SpriteDefs.vue'
import { buildLevelQuestions, rateLevel, statSubject, resolveLevelMode } from '../utils/challenge.js'
import ChallengeMapView from './challenge/ChallengeMapView.vue'
import ChallengeQuizView from './challenge/ChallengeQuizView.vue'
import ChallengeResultView from './challenge/ChallengeResultView.vue'
import { toyForLevel } from './challenge/toyHelpers.js'
import { useChallengeCatalog } from './challenge/useChallengeCatalog.js'
import { useExtraPoems } from './challenge/useExtraPoems.js'
import { useManagedTimers } from '../composables/useManagedTimers.js'

const { setTimeoutSafe, clearTimeoutSafe } = useManagedTimers()

const {
  subjects, hasToc, termLabel, starsOf, playableItems, isUnlocked,
  ensurePlayableSubject, totalPlayable, clearedCount, totalStars,
} = useChallengeCatalog()
const activeSubject = ref('chinese')
const { extraPoemTerm, extraPoemsList, extraPoemLoading, extraPoemLevels, loadExtraPoemTerm } = useExtraPoems()
onMounted(() => loadExtraPoemTerm('g1_s2'))

function openToy(toy) {
  if (!toy) return
  if (toy.topic) {
    ui.sub.mathTopic = toy.topic
    ui.sub.mathTopicForced = true
  }
  switchTab(toy.tab, toy.sub)
}

// 闯关会话状态机（phase: 'map' | 'quiz' | 'result'）
const phase = ref('map')
const quizLevel = ref(null)
const questions = ref([])
const qIndex = ref(0)
const answered = ref(false)
const needsFix = ref(false)
const picked = ref('')
const lastCorrect = ref(false)
const correctCount = ref(0)
const wrongList = ref([])
const result = ref(null)
const combo = ref(0)
const maxCombo = ref(0)
const questionResults = ref([])
let advanceTimer = null
let autoAudioTimer = null

const currentQ = computed(() => questions.value[qIndex.value] || null)
const nextLevel = computed(() => {
  const lv = quizLevel.value
  if (!lv) return null
  const list = lv.isExtraPoem ? extraPoemLevels.value : playableItems(subjects.value.find((s) => s.id === lv.subject))
  const idx = (list || []).findIndex((x) => x.key === lv.key)
  if (idx < 0 || idx + 1 >= list.length) return null
  return list[idx + 1]
})

function clearAdvance() {
  if (advanceTimer) clearTimeoutSafe(advanceTimer)
  if (autoAudioTimer) clearTimeoutSafe(autoAudioTimer)
  advanceTimer = autoAudioTimer = null
}
function maybeAutoPlayQuestionAudio() {
  if (autoAudioTimer) clearTimeoutSafe(autoAudioTimer)
  autoAudioTimer = null
  const lv = quizLevel.value
  const q = currentQ.value
  if (!lv || !q?.audioText) return
  const mode = resolveLevelMode(lv)
  if (!(mode === 'chinese_orchard' || lv.kind === 'pinyin' || lv.subject === 'english')) return
  autoAudioTimer = setTimeoutSafe(() => {
    if (phase.value === 'quiz' && currentQ.value === q) playQuestionAudio()
  }, 250)
}
function scrollTop() {
  const main = document.getElementById('main-content')
  if (main) main.scrollTop = 0
}
function playQuestionAudio() {
  const q = currentQ.value
  if (!q?.audioText) return
  speak(q.audioText, q.lang || 'zh-CN', q.rate || 0.8, q.audioKey || null)
}
function enterQuiz(lv, qs) {
  if (!qs.length) {
    showToast(lv.isExtraPoem ? '这首古诗暂时无法出题，换一首试试' : '这一关的题目还在准备中')
    return
  }
  clearAdvance()
  quizLevel.value = lv
  questions.value = qs
  qIndex.value = 0
  answered.value = false
  needsFix.value = false
  picked.value = ''
  lastCorrect.value = false
  correctCount.value = 0
  wrongList.value = []
  result.value = null
  combo.value = 0
  maxCombo.value = 0
  questionResults.value = qs.map(() => null)
  phase.value = 'quiz'
  scrollTop()
  maybeAutoPlayQuestionAudio()
}
function onLevelClick(lv) {
  if (!lv.playable) { showToast('这一课的内容还在准备中'); return }
  if (!isUnlocked(lv)) { showToast('先通过上一关才能解锁哦'); return }
  startLevel(lv)
}
function startLevel(lv) {
  if (!lv || !lv.playable) return
  enterQuiz(lv, buildLevelQuestions(lv, curriculum.value))
}
function startExtraPoemLevel(lv) {
  enterQuiz(lv, buildLevelQuestions(lv, { ...curriculum.value, poems: extraPoemsList.value }))
}
function choose(opt) {
  if (!currentQ.value) return
  const q = currentQ.value
  if (needsFix.value) {
    if (opt !== q.answer) { showToast('点亮绿色的那个才是正确答案哦'); return }
    needsFix.value = false
    questionResults.value[qIndex.value] = 'fixed'
    playCorrectSound()
    clearAdvance()
    advanceTimer = setTimeoutSafe(nextQuestion, 700)
    return
  }
  if (answered.value) return
  answered.value = true
  picked.value = opt
  const ok = opt === q.answer
  lastCorrect.value = ok
  const subj = statSubject(quizLevel.value.subject)
  if (ok) {
    combo.value++
    maxCombo.value = Math.max(maxCombo.value, combo.value)
    correctCount.value++
    questionResults.value[qIndex.value] = 'perfect'
    playComboSound(combo.value)
    recordStat(subj, true)
    clearAdvance()
    advanceTimer = setTimeoutSafe(nextQuestion, 800)
  } else {
    combo.value = 0
    needsFix.value = true
    wrongList.value.push({ prompt: q.wrongPrompt || q.prompt, answer: q.answer })
    playWrongSound()
    recordStat(subj, false)
    const extraNotes = [q.methodTip && `思路锦囊：${q.methodTip}`, q.steps?.length && `分步解析：${q.steps.map((s, i) => `${i + 1}. ${s}`).join(' ')}`].filter(Boolean)
    addWrongQuestion({
      type: q.type || '闯关错题',
      subject: subj,
      prompt: q.wrongPrompt || q.prompt,
      answer: q.answer,
      options: q.options,
      ...(extraNotes.length ? { explanation: extraNotes.join('；') } : {}),
      ...(q.visual ? { visual: JSON.parse(JSON.stringify(q.visual)), visualSource: 'paper' } : {}),
      ...(q.audioKey ? { audioKey: q.audioKey, audioText: q.audioText || '', audioLang: subj === 'english' ? 'en-US' : 'zh-CN' } : {}),
    })
  }
}
function nextQuestion(silent = false) {
  advanceTimer = null
  if (qIndex.value + 1 < questions.value.length) {
    qIndex.value++
    answered.value = false
    needsFix.value = false
    picked.value = ''
    lastCorrect.value = false
    if (!silent) maybeAutoPlayQuestionAudio()
    return
  }
  finishLevel()
}
function finishLevel() {
  ui.busyQuiz = false
  const total = questions.value.length
  const correct = correctCount.value
  const stars = rateLevel(correct, total)
  const res = recordChallengeResult(quizLevel.value.key, { stars, correct, total })
  result.value = { stars, correct, total, wrong: [...wrongList.value], gainedStars: res.gainedStars, improved: res.improved, maxCombo: maxCombo.value }
  phase.value = 'result'
  scrollTop()
  if (stars >= 1) {
    const lvSubj = quizLevel.value?.subject
    const dropSubj = lvSubj === 'math' ? 'math' : lvSubj === 'english' ? 'english' : 'chinese'
    rewardPetFromActivity({ rawExp: res.gainedStars > 0 ? 12 : 4, subject: dropSubj, moodDelta: 6 })
  }
  if (stars === 3) {
    playCelebrateSound()
    launchConfetti()
    showToast(res.gainedStars > 0 ? `🎉 完美通关！获得 +${res.gainedStars}⭐` : '🌟 完美通关！')
  } else if (stars >= 1) {
    playCelebrateSound()
    showToast(res.gainedStars > 0 ? `🎉 闯关成功！获得 +${res.gainedStars}⭐` : '🎉 闯关成功！')
  } else {
    showToast('差一点点，再来一次吧！')
  }
}
function resetQuizState() {
  clearAdvance()
  ui.busyQuiz = false
  phase.value = 'map'
  quizLevel.value = null
  questions.value = []
  qIndex.value = 0
  answered.value = false
  needsFix.value = false
  picked.value = ''
  lastCorrect.value = false
  wrongList.value = []
  combo.value = 0
  maxCombo.value = 0
  questionResults.value = []
}
function exitQuiz() { resetQuizState() }
function retryLevel() {
  if (!quizLevel.value) return
  if (quizLevel.value.isExtraPoem) startExtraPoemLevel(quizLevel.value)
  else startLevel(quizLevel.value)
}
function backToMap() {
  resetQuizState()
  result.value = null
  scrollTop()
}

// 切换学期 / 孩子档案时回到地图，避免串进度
watch(
  () => [activeTerm.value, store.profile?.childId],
  () => { resetQuizState(); result.value = null; ensurePlayableSubject(activeSubject) },
)
watch(subjects, () => { if (phase.value === 'map') ensurePlayableSubject(activeSubject) }, { immediate: true })
watch(
  [phase, qIndex, answered],
  () => {
    ui.busyQuiz = phase.value === 'quiz' && (qIndex.value > 0 || answered.value)
  },
  { immediate: true },
)
onActivated(() => {
  if (phase.value === 'quiz' && answered.value && !needsFix.value) {
    nextQuestion(true)
  }
})
onDeactivated(() => { ui.busyQuiz = false; clearAdvance(); try { stopSpeaking() } catch {} })
onBeforeUnmount(() => { ui.busyQuiz = false; clearAdvance(); try { stopSpeaking() } catch {} })
</script>
