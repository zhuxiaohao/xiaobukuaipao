<template>
  <div class="space-y-4">
    <template v-if="mode === 'quiz' && currentQ">
      <PaperTimerHeader
        :session="session"
        :show-ruby="showRuby"
        :questions="questions"
        :current-index="currentIndex"
        :nav-capsule-class="navCapsuleClass"
        @back="onBack"
        @reshuffle="emit('reshuffle')"
        @print-paper="emit('print-paper', $event)"
        @toggle-ruby="emit('toggle-ruby')"
        @submit="submitPaper"
        @go="goTo"
      />
      <Transition name="quiz-slide" mode="out-in">
        <PaperQuestionCard
          :key="`${currentQ.id}-${currentIndex}`"
          :current-q="currentQ"
          :current-index="currentIndex"
          :total="questions.length"
          :show-ruby="showRuby"
          :answers="answers"
          v-model:active-slot-idx="activeSlotIdx"
          v-model:show-method-tip="showMethodTip"
          :is-fraction-layout="isFractionLayout"
          :draw-current-count="drawCurrentCount"
          :get-current-slots="getCurrentSlots"
          :get-counter-val="getCounterVal"
          :slot-btn-class="slotBtnClass"
          :difficulty-label="difficultyLabel"
          :difficulty-badge-class="difficultyBadgeClass"
          @read="readCurrentQuestion"
          @keypad-input="onKeypadInput"
          @keypad-backspace="onKeypadBackspace"
          @keypad-clear="onKeypadClear"
          @focus-next-slot="focusNextSlot"
          @set-answer="setAnswer"
          @update-draw-count="updateDrawCount"
          @set-counter-val="setCounterVal"
          @go="goTo"
          @submit="submitPaper"
        />
      </Transition>
    </template>
    <PaperResultSummary
      v-else-if="mode === 'result'"
      :session="session"
      :result-stars="resultStars"
      :result-correct="resultCorrect"
      :total="questions.length"
      :result-pct="resultPct"
      :result-reward="resultReward"
      :result-dropped-fruit="resultDroppedFruit"
      :result-message="resultMessage"
      :wrong-questions-list="wrongQuestionsList"
      v-model:only-wrong-review="onlyWrongReview"
      :filtered-result-details="filteredResultDetails"
      @retry-wrong="emit('retry-wrong', $event)"
      @restart-mode="emit('restart-mode', $event)"
      @back="onBack"
    />
  </div>
</template>

<script setup>
import PaperTimerHeader from './PaperTimerHeader.vue'
import PaperQuestionCard from './PaperQuestionCard.vue'
import PaperResultSummary from './PaperResultSummary.vue'
import { ref, reactive, computed, watch, onDeactivated, onBeforeUnmount } from 'vue'
import {
  gradeQuestion,
  formatPaperStarRating,
  toWrongQuestionEntry,
} from '../../utils/mathPaper.js'
import { savePaperRecord } from '../../utils/papers/paperHistory.js'
import {
  store,
  recordStat,
  rewardStars,
  addWrongQuestion,
  recordMathPaperResult,
  rewardPetFromActivity,
  ensureDailyExtra,
  saveProfile,
} from '../../store/app.js'
import { ui, launchConfetti, showToast, showModal } from '../../store/ui.js'
import { speak, stopSpeaking, playClickSfx, playCelebrateSound, playCorrectSound, playWrongSound } from '../../utils/audio.js'
import { useMathKeyboard } from '../../composables/useMathKeyboard.js'

const props = defineProps({
  selectedTerm: { type: String, required: true },
  showRuby: { type: Boolean, default: false },
  session: { type: Object, required: true },
})
const emit = defineEmits(['back-lobby', 'reshuffle', 'print-paper', 'toggle-ruby', 'retry-wrong', 'restart-mode'])

const mode = ref('quiz') // quiz | result
const questions = ref([])
const currentIndex = ref(0)
const answers = reactive({})
const activeSlotIdx = ref(0)
const showMethodTip = ref(false)
const resultDetails = ref([])
const resultReward = ref(0)
const resultDroppedFruit = ref(false)
const onlyWrongReview = ref(false)

const currentQ = computed(() => questions.value[currentIndex.value] || null)
const isFractionLayout = computed(() => currentQ.value?.interaction?.slotLayout === 'fraction' && (currentQ.value.interaction.slots?.length || 0) >= 2)
const filteredResultDetails = computed(() => {
  const withIdx = resultDetails.value.map((d, index) => ({ ...d, index }))
  return onlyWrongReview.value ? withIdx.filter((d) => !d.ok) : withIdx
})
const resultCorrect = computed(() => resultDetails.value.filter((d) => d.ok).length)
const resultPct = computed(() => (questions.value.length ? Math.round((resultCorrect.value / questions.value.length) * 100) : 0))
const resultStars = computed(() => formatPaperStarRating(questions.value.length ? resultCorrect.value / questions.value.length : 0))
const wrongQuestionsList = computed(() => resultDetails.value.filter((d) => !d.ok).map((d) => d.q))
const resultMessage = computed(() => {
  if (resultStars.value === 3) return '太厉害了！全盘思路清晰，继续保持！'
  if (resultStars.value === 2) return '很棒的进步！看看下面几道解析就满分啦！'
  if (resultStars.value === 1) return '敢于动手挑战就很赞，再试一次会更好！'
  return '没关系，先听听小喇叭讲解，我们一起再练一次！'
})

function difficultyLabel(d) { return d === 3 ? '🔥 冲A' : d === 2 ? '⭐ 变式' : '🌱 基础' }
function difficultyBadgeClass(d) { return d === 3 ? 'bg-rose-50 text-rose-700' : d === 2 ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700' }
function slotBtnClass(sIdx) {
  return activeSlotIdx.value === sIdx ? 'bg-amber-100 border-amber-500 text-amber-900 scale-105 shadow-sm' : 'bg-sky-50 border-sky-300 text-sky-900'
}

function initQuestionAnswer(q) {
  if (!q) return
  if (q.interaction.kind === 'slots') answers[q.id] = q.interaction.slots.map((s) => (s.fixedValue !== undefined ? s.fixedValue : ''))
  else if (q.interaction.kind === 'draw_count') answers[q.id] = String(q.interaction.initialCount ?? 0)
  else if (q.interaction.kind === 'counter_build') answers[q.id] = [1, 0]
  else if (q.interaction.kind === 'match_pairs') answers[q.id] = []
  else answers[q.id] = ''
}

function focusFirstEditableSlot(q) {
  if (!q || q.interaction.kind !== 'slots') return
  const idx = q.interaction.slots.findIndex((s) => s.fixedValue === undefined)
  activeSlotIdx.value = idx >= 0 ? idx : 0
}

watch(
  () => props.session?.attemptId,
  () => {
    const list = props.session?.questions || []
    questions.value = list
    for (const k of Object.keys(answers)) delete answers[k]
    for (const q of list) initQuestionAnswer(q)
    currentIndex.value = 0
    showMethodTip.value = false
    onlyWrongReview.value = false
    resultDetails.value = []
    mode.value = 'quiz'
    focusFirstEditableSlot(list[0])
  },
  { immediate: true },
)

function goTo(idx) {
  if (idx < 0 || idx >= questions.value.length) return
  currentIndex.value = idx
  showMethodTip.value = false
  focusFirstEditableSlot(questions.value[idx])
}

function isAnswered(q) {
  const v = answers[q.id]
  if (q.interaction.kind === 'slots') return q.interaction.slots.every((s, i) => s.fixedValue !== undefined || (Array.isArray(v) && v[i] !== ''))
  if (q.interaction.kind === 'match_pairs') return Array.isArray(v) && v.length === q.interaction.leftItems.length
  if (q.interaction.kind === 'counter_build') return Array.isArray(v) && (v[0] > 0 || v[1] > 0)
  return v !== '' && v !== undefined
}

function navCapsuleClass(idx) {
  const q = questions.value[idx]
  if (idx === currentIndex.value) return 'bg-indigo-500 text-white border-indigo-600 shadow-xs'
  if (q && isAnswered(q)) return 'bg-emerald-50 text-emerald-700 border-emerald-300'
  return 'bg-white text-stone-500 border-stone-200'
}

function readCurrentQuestion() {
  if (currentQ.value) speak(currentQ.value.ttsText || currentQ.value.title, 'zh-CN', 0.85)
}

function getCurrentSlots() {
  if (!currentQ.value) return []
  if (!Array.isArray(answers[currentQ.value.id])) initQuestionAnswer(currentQ.value)
  return answers[currentQ.value.id]
}

function setAnswer(val) {
  if (!currentQ.value) return
  playClickSfx()
  answers[currentQ.value.id] = val
}

function onKeypadInput(ch) {
  const q = currentQ.value
  if (!q || q.interaction.kind !== 'slots') return
  const slots = q.interaction.slots
  const arr = [...getCurrentSlots()]
  let idx = activeSlotIdx.value
  if (slots[idx]?.fixedValue !== undefined) {
    idx = slots.findIndex((s) => s.fixedValue === undefined)
    if (idx < 0) return
    activeSlotIdx.value = idx
  }
  const slot = slots[idx]
  const kt = q.interaction.keyboardType || 'digits'
  if (['+', '-', '>', '<', '='].includes(ch) && !['decimal', 'fraction', 'time'].includes(kt)) {
    arr[idx] = ch
  } else if (['decimal', 'fraction', 'time'].includes(kt)) {
    const cur = String(arr[idx] || '')
    if (ch === '-') arr[idx] = cur.startsWith('-') ? cur.slice(1) : `-${cur}`
    else if (ch === '.' && kt === 'decimal') arr[idx] = cur.includes('.') ? cur : `${cur || '0'}.`
    else if (ch === '/' && kt === 'fraction') arr[idx] = cur.includes('/') ? cur : `${cur || '0'}/`
    else if (ch === ':' && kt === 'time') arr[idx] = cur.includes(':') ? cur : `${cur || '0'}:`
    else if (/^[0-9]$/.test(ch)) {
      if (cur.length >= 8) return
      arr[idx] = cur + ch
    } else return
  } else {
    const cur = slot.slotType === 'operator' ? '' : String(arr[idx] || '')
    const maxLen = props.selectedTerm === 'g1_s1' ? 2 : 6
    arr[idx] = cur.length >= maxLen ? ch : cur + ch
  }
  answers[q.id] = arr
  playClickSfx()
  if (!['decimal', 'fraction', 'time'].includes(q.interaction.keyboardType) && (slot.slotType === 'operator' || ['+', '-', '>', '<', '='].includes(ch))) {
    const nextIdx = slots.findIndex((s, i) => i > idx && s.fixedValue === undefined)
    if (nextIdx >= 0) activeSlotIdx.value = nextIdx
  }
}

function onKeypadBackspace() {
  const q = currentQ.value
  if (!q || q.interaction.kind !== 'slots' || q.interaction.slots[activeSlotIdx.value]?.fixedValue !== undefined) return
  const arr = [...getCurrentSlots()]
  arr[activeSlotIdx.value] = String(arr[activeSlotIdx.value] || '').slice(0, -1)
  answers[q.id] = arr
}

function onKeypadClear() {
  const q = currentQ.value
  if (!q || q.interaction.kind !== 'slots' || q.interaction.slots[activeSlotIdx.value]?.fixedValue !== undefined) return
  const arr = [...getCurrentSlots()]
  arr[activeSlotIdx.value] = ''
  answers[q.id] = arr
}

function focusNextSlot() {
  const q = currentQ.value
  if (!q || q.interaction.kind !== 'slots') return
  const slots = q.interaction.slots
  let next = slots.findIndex((s, i) => i > activeSlotIdx.value && s.fixedValue === undefined)
  if (next < 0) next = slots.findIndex((s) => s.fixedValue === undefined)
  if (next >= 0) activeSlotIdx.value = next
}

const drawCurrentCount = computed(() => (!currentQ.value ? 0 : Math.max(0, Number(answers[currentQ.value.id]) || 0)))
function updateDrawCount(delta) {
  const q = currentQ.value
  if (!q) return
  answers[q.id] = String(Math.max(q.interaction.min ?? 0, Math.min(q.interaction.max ?? 12, drawCurrentCount.value + delta)))
  playClickSfx()
}

function getCounterVal() {
  if (!currentQ.value) return [1, 0]
  const v = answers[currentQ.value.id]
  return Array.isArray(v) ? v : [1, 0]
}
function setCounterVal(tens, ones) {
  if (!currentQ.value) return
  answers[currentQ.value.id] = [tens, ones]
  playClickSfx()
}

function submitPaper() {
  const unansweredIndices = questions.value
    .map((q, idx) => (isAnswered(q) ? -1 : idx))
    .filter((idx) => idx >= 0)
  if (!unansweredIndices.length) {
    doSubmitPaper()
    return
  }
  const preview = unansweredIndices.slice(0, 5).map((i) => i + 1).join('、')
  showModal({
    emoji: '📝',
    title: `还有 ${unansweredIndices.length} 道题没写完哦`,
    bodyParts: [{ text: `第 ${preview} 题${unansweredIndices.length > 5 ? '等' : ''}还没有填答案，现在交卷空题会算错哦！` }],
    buttons: [
      { text: `🔍 去检查第 ${unansweredIndices[0] + 1} 题`, cls: 'bg-emerald-500 text-white', onClick: () => goTo(unansweredIndices[0]) },
      { text: '仍然交卷', cls: 'bg-amber-500 text-white', onClick: () => doSubmitPaper() },
    ],
  })
}

function doSubmitPaper() {
  if (mode.value !== 'quiz') return
  mode.value = 'result'
  stopSpeaking()
  ui.busyQuiz = false
  const details = questions.value.map((q) => {
    const ok = gradeQuestion(q, answers[q.id])
    recordStat('math', ok)
    if (!ok) addWrongQuestion(toWrongQuestionEntry(q))
    return { q, ok, userVal: answers[q.id] }
  })
  resultDetails.value = details
  onlyWrongReview.value = false
  const correct = details.filter((d) => d.ok).length
  const pct = questions.value.length ? Math.round((correct / questions.value.length) * 100) : 0
  const stars = formatPaperStarRating(questions.value.length ? correct / questions.value.length : 0)

  if (!props.session.isRetryWrong) {
    recordMathPaperResult(`${props.selectedTerm}::${props.session.modeId}`, pct, stars, questions.value.length)
    savePaperRecord(store.profile, props.session.modeId, pct, {
      subject: 'math',
      termId: props.selectedTerm,
      title: props.session.title,
    })
  }

  const reward = correct > 0 ? Math.min(10, Math.max(2, correct)) : 0
  resultReward.value = reward
  resultDroppedFruit.value = false
  if (reward > 0) {
    rewardStars(reward, 'math', {
      refKey: `math_paper:${props.session.attemptId}`,
      reason: `数学模拟卷：${props.session.title}（${correct}/${questions.value.length}）`,
      skillTrack: 'math',
      skipPetExp: true,
      skipFoodDrop: true,
    })
    const dropFood = !props.session.isRetryWrong && pct >= 60
    const p = store.profile
    let allowFood = false
    if (dropFood && p) {
      const extra = ensureDailyExtra(p)
      const cnt = Number(extra.mathPaperFruits) || 0
      if (cnt < 3) {
        extra.mathPaperFruits = cnt + 1
        allowFood = true
        saveProfile()
      }
    }
    if (allowFood) {
      resultDroppedFruit.value = true
      rewardPetFromActivity({ rawExp: Math.max(10, Math.round(pct * 0.4)), subject: 'math', moodDelta: 10 })
    } else {
      rewardPetFromActivity({ rawExp: Math.max(5, Math.round(pct * 0.2)), subject: null, moodDelta: 5 })
    }
  }

  mode.value = 'result'
  if (stars >= 2) { playCelebrateSound(); launchConfetti() }
  else if (correct > 0) playCorrectSound()
  else playWrongSound()
  showToast(correct > 0 ? `交卷成功！得分 ${pct} 分` : '还没有答对题目哦，看看解析再试一次！')
}

watch(
  () => [mode.value, questions.value.some((q) => isAnswered(q))],
  ([m, anyAnswered]) => {
    ui.busyQuiz = m === 'quiz' && Boolean(anyAnswered)
  },
  { immediate: true },
)

function onBack() {
  ui.busyQuiz = false
  stopSpeaking()
  emit('back-lobby')
}

useMathKeyboard((e) => {
  if (mode.value !== 'quiz' || !currentQ.value) return
  if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(currentIndex.value - 1); return }
  if (e.key === 'ArrowRight') { e.preventDefault(); goTo(currentIndex.value + 1); return }
  const q = currentQ.value
  if (q.interaction.kind === 'slots') {
    if (/^[0-9.\-/:+><=]$/.test(e.key)) { e.preventDefault(); onKeypadInput(e.key) }
    else if (e.key === 'Backspace') { e.preventDefault(); onKeypadBackspace() }
    else if (e.key === 'Enter') {
      e.preventDefault()
      if (currentIndex.value + 1 < questions.value.length) goTo(currentIndex.value + 1)
      else focusNextSlot()
    }
  } else if (q.interaction.kind === 'choice') {
    const opts = q.interaction.options || []
    let idx = ['1', '2', '3', '4'].indexOf(e.key)
    if (idx < 0) idx = ['a', 'b', 'c', 'd'].indexOf(String(e.key).toLowerCase())
    if (idx >= 0 && opts[idx]) {
      e.preventDefault()
      setAnswer(opts[idx].value ?? opts[idx].label ?? opts[idx])
    }
  }
})

onDeactivated(() => {
  ui.busyQuiz = false
  stopSpeaking()
})
onBeforeUnmount(() => {
  ui.busyQuiz = false
  stopSpeaking()
})
</script>
