<template>
  <div class="space-y-3">
    <div class="flex items-center justify-center gap-2">
      <button
        type="button"
        class="btn-bounce px-4 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold border-2 touch-hit-expand"
        :class="pinyinView === 'lab' ? 'bg-pink-500 text-white border-pink-500' : 'bg-white text-pink-700 border-pink-200'"
        @click="$emit('update:view', 'lab')"
      >
        🚂 声调小车拼装
      </button>
      <button
        type="button"
        class="btn-bounce px-4 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold border-2 touch-hit-expand"
        :class="pinyinView === 'quiz' ? 'bg-pink-500 text-white border-pink-500' : 'bg-white text-pink-700 border-pink-200'"
        @click="$emit('update:view', 'quiz')"
      >
        🎧 听音选字
      </button>
    </div>

    <PinyinLab v-if="pinyinView === 'lab'" />

    <div v-show="pinyinView === 'quiz'" class="space-y-3">
      <div class="flex flex-wrap items-center justify-center gap-1.5">
        <button
          v-for="src in CHAR_SOURCES"
          :key="src.id"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-extrabold border-2 transition"
          :class="charSource === src.id ? 'bg-rose-500 text-white border-rose-500' : 'bg-white text-rose-700 border-rose-200'"
          @click="setCharSource(src.id)"
        >
          {{ src.label }}
        </button>
      </div>
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 items-center">
      <div class="bg-white border-4 border-pink-200 rounded-3xl p-6 text-center shadow-sm">
        <div class="text-xs font-bold text-pink-500 mb-2">听声音选汉字 (+2⭐ · 错超过1次不给星)</div>
        <button
          class="btn-bounce mx-auto w-24 h-24 rounded-full bg-gradient-to-br from-pink-400 to-rose-500 text-white text-4xl shadow-md flex items-center justify-center my-3 border-4 border-pink-200"
          @click="playPinyinAudio"
        >
          🔊
        </button>
        <div class="text-sm font-bold text-stone-600">点击大喇叭再听一遍</div>
        <div class="min-h-[28px] text-base font-extrabold mt-2" :class="pinyinFeedback.cls">{{ pinyinFeedback.text }}</div>
      </div>
      <div class="grid grid-cols-1 xs:grid-cols-2 gap-2.5 sm:gap-3">
        <button
          v-for="opt in pinyinOptions"
          :key="opt"
          class="btn-bounce bg-white border-2 border-pink-200 rounded-3xl py-6 text-4xl font-extrabold text-stone-800 shadow-sm"
          @click="answerPinyin(opt)"
        >
          {{ opt }}
        </button>
      </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onActivated, onBeforeUnmount, onDeactivated } from 'vue'
import PinyinLab from '../PinyinLab.vue'
import { curriculum, gradeLabel, recordStat, rewardStars, addWrongQuestion } from '../../store/app.js'
import { buildChineseUnits } from '../../data/curriculum.js'
import { speak, stopSpeaking, playCorrectSound, playWrongSound } from '../../utils/audio.js'
import { useManagedTimers } from '../../composables/useManagedTimers.js'

const { setTimeoutSafe, clearTimeoutSafe } = useManagedTimers()

defineProps({
  pinyinView: { type: String, default: 'lab' },
})
defineEmits(['update:view'])

const CHAR_SOURCES = [
  { id: 'write', label: '✍️ 写字表（会写）' },
  { id: 'recognize', label: '👀 识字表（会认）' },
  { id: 'all', label: '📚 全部生字' },
]
const charSource = ref('write')
const chineseUnits = computed(() => buildChineseUnits(curriculum.value, gradeLabel.value))
const writeCharsList = computed(() => [...new Set(curriculum.value.hanzi || [])])
const recognizeCharsList = computed(() => [...new Set(chineseUnits.value.flatMap((u) => u.recognizeChars || []))])
const allHanziChars = computed(() => {
  if (charSource.value === 'recognize' && recognizeCharsList.value.length) return recognizeCharsList.value
  if (charSource.value === 'all') return [...new Set([...writeCharsList.value, ...recognizeCharsList.value])]
  return writeCharsList.value
})
function setCharSource(id) {
  charSource.value = id
  nextPinyinQuestion()
}
const hanziUnits = computed(() =>
  chineseUnits.value
    .map((u) => {
      const pool = charSource.value === 'recognize'
        ? (u.recognizeChars || [])
        : charSource.value === 'all'
          ? [...(u.chars || []), ...(u.recognizeChars || [])]
          : (u.chars || [])
      return {
        id: u.id,
        chars: [...new Set(pool.filter((ch) => Array.from(ch).length === 1 && /[\u4e00-\u9fa5]/.test(ch)))],
      }
    })
    .filter((u) => u.chars.length),
)

const pinyinQ = ref(null)
const pinyinOptions = ref([])
const pinyinFeedback = reactive({ text: '', cls: '' })
const pinyinWrongCount = ref(0)
const pinyinLocked = ref(false)
let pinyinNextTimer = null
let lockTimer = null

function nextPinyinQuestion() {
  pinyinFeedback.text = ''
  pinyinFeedback.cls = ''
  pinyinWrongCount.value = 0
  pinyinLocked.value = false
  const bank = charSource.value === 'write' ? (curriculum.value.pinyin || []) : []
  if (bank.length) {
    pinyinQ.value = bank[Math.floor(Math.random() * bank.length)]
    pinyinOptions.value = [...(pinyinQ.value.options || [])].sort(() => Math.random() - 0.5)
    return
  }
  const allChars = allHanziChars.value
  if (!allChars.length) {
    pinyinQ.value = null
    pinyinOptions.value = []
    return
  }
  const answer = allChars[Math.floor(Math.random() * allChars.length)]
  const unit = hanziUnits.value.find((u) => u.chars.includes(answer))
  let candidates = (unit && unit.chars.length >= 4 ? unit.chars : allChars).filter((c) => c !== answer)
  if (candidates.length < 3) candidates = allChars.filter((c) => c !== answer)
  const opts = new Set([answer])
  const wanted = Math.min(4, allChars.length)
  let guard = 0
  while (opts.size < wanted && guard++ < 200) {
    opts.add(candidates[Math.floor(Math.random() * candidates.length)])
  }
  const optionList = [...opts]
  pinyinQ.value = { audio: answer, answer, options: optionList, auto: true }
  pinyinOptions.value = [...optionList].sort(() => Math.random() - 0.5)
}

function playPinyinAudio() {
  if (!pinyinQ.value) return
  const q = pinyinQ.value
  const key = q.audio === q.answer ? `hz_${q.answer}` : `py_${q.answer}`
  speak(q.audio, 'zh-CN', 0.8, key)
}

function answerPinyin(opt) {
  if (pinyinLocked.value || !pinyinQ.value) return
  const cur = pinyinQ.value
  if (opt === cur.answer) {
    pinyinLocked.value = true
    playCorrectSound()
    recordStat('chinese', true)
    if (pinyinWrongCount.value <= 1) {
      pinyinFeedback.text = '🎉 答对啦！+2⭐'
      rewardStars(2, 'chinese')
    } else {
      pinyinFeedback.text = '✅ 答对啦（本题错多次不给星，已入错题）'
    }
    pinyinFeedback.cls = 'text-emerald-600'
    clearTimeoutSafe(pinyinNextTimer)
    pinyinNextTimer = setTimeoutSafe(() => {
      nextPinyinQuestion()
      playPinyinAudio()
    }, 850)
  } else {
    pinyinWrongCount.value++
    pinyinLocked.value = true
    playWrongSound()
    recordStat('chinese', false)
    pinyinFeedback.text = '💡 别急着乱点哦，再听一遍想想（锁定1.5秒）'
    pinyinFeedback.cls = 'text-rose-500'
    addWrongQuestion({
      type: '语文识字',
      subject: 'chinese',
      prompt: `听音选字：“${cur.audio}”`,
      answer: cur.answer,
      options: cur.options,
      audioText: cur.audio,
      audioLang: 'zh-CN',
      audioKey: cur.answer ? `hz_${cur.answer}` : undefined,
    })
    clearTimeoutSafe(lockTimer)
    lockTimer = setTimeoutSafe(() => {
      pinyinLocked.value = false
    }, 1500)
  }
}

onMounted(nextPinyinQuestion)
onActivated(() => {
  if (!pinyinLocked.value) return
  if (pinyinFeedback.cls === 'text-emerald-600') nextPinyinQuestion()
  else pinyinLocked.value = false
})
onDeactivated(() => {
  stopSpeaking()
})
onBeforeUnmount(() => {
  stopSpeaking()
})
</script>
