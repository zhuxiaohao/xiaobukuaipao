<template>
  <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
    <div class="tablet-compact-card bg-white border-4 border-amber-200 rounded-3xl p-5 flex flex-col items-center justify-center shadow-sm">
      <div class="flex gap-2 mb-3">
        <button
          class="btn-bounce px-3.5 py-1.5 rounded-xl font-bold text-xs sm:text-sm border-2 touch-hit-expand"
          :class="clockMode === 'quiz' ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-amber-700 border-amber-200'"
          @click="setClockMode('quiz')"
        >
          🎯 看表选时间
        </button>
        <button
          class="btn-bounce px-3.5 py-1.5 rounded-xl font-bold text-xs sm:text-sm border-2 touch-hit-expand"
          :class="clockMode === 'free' ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-amber-700 border-amber-200'"
          @click="setClockMode('free')"
        >
          🖐️ 自由拨一拨
        </button>
      </div>
      <ClockSVG :hour="clockHour" :minute="clockMinute" svg-class="w-56 h-56 sm:w-64 sm:h-64 lg:w-72 lg:h-72 max-w-full drop-shadow-sm" />
      <div class="flex items-center gap-4 text-xs font-bold mt-2">
        <span class="flex items-center gap-1 text-red-500">
          <span class="w-3 h-1.5 bg-red-500 rounded-full inline-block"></span> 短针时针
        </span>
        <span class="flex items-center gap-1 text-blue-500">
          <span class="w-3 h-1.5 bg-blue-500 rounded-full inline-block"></span> 长针分针
        </span>
      </div>
    </div>

    <div class="flex flex-col justify-center">
      <div v-show="clockMode === 'quiz'" class="space-y-3">
        <div class="text-center font-bold min-h-[24px] text-base" :class="clockFeedback.cls">{{ clockFeedback.text }}</div>
        <div class="grid grid-cols-2 gap-3">
          <button
            v-for="opt in clockOptions"
            :key="opt"
            class="btn-bounce tablet-touch-btn min-h-[48px] bg-white border-2 border-amber-200 rounded-2xl py-4 text-xl font-extrabold text-stone-700 shadow-sm"
            @click="answerClock(opt)"
          >
            {{ opt }}
          </button>
        </div>
      </div>

      <div v-show="clockMode === 'free'" class="space-y-4 text-center">
        <div class="text-2xl font-extrabold text-amber-700 bg-amber-50 py-4 rounded-2xl border-2 border-amber-200">
          {{ clockFreeText.startsWith('现在是：') ? clockFreeText : `现在是：${clockFreeText}` }}
        </div>
        <div class="grid grid-cols-2 gap-3">
          <button
            class="btn-bounce tablet-touch-btn min-h-[48px] bg-blue-500 text-white font-extrabold py-4 rounded-2xl text-lg shadow-sm"
            @click="adjustFreeClock(30)"
          >
            + 30 分钟
          </button>
          <button
            class="btn-bounce tablet-touch-btn min-h-[48px] bg-red-500 text-white font-extrabold py-4 rounded-2xl text-lg shadow-sm"
            @click="adjustFreeClock(60)"
          >
            + 1 小时
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onActivated, onBeforeUnmount, onDeactivated } from 'vue'
import ClockSVG from '../math-paper/ClockSVG.vue'
import { recordStat, rewardStars } from '../../store/app.js'
import { speak, stopSpeaking, playCorrectSound, playWrongSound } from '../../utils/audio.js'
import { useManagedTimers } from '../../composables/useManagedTimers.js'

const { setTimeoutSafe, clearTimeoutSafe } = useManagedTimers()

const clockMode = ref('quiz')
const clockHour = ref(3)
const clockMinute = ref(0)
const clockOptions = ref([])
const clockFeedback = reactive({ text: '', cls: '' })
const clockLocked = ref(false)
let clockNextTimer = null

const formatClockText = (h, m) => (m === 0 ? `${h}点整` : `${h}点半`)
const clockFreeText = computed(
  () =>
    `现在是：${formatClockText(clockHour.value, clockMinute.value)} (${String(clockHour.value).padStart(2, '0')}:${String(
      clockMinute.value,
    ).padStart(2, '0')})`,
)

function setClockMode(m) {
  clockMode.value = m
  if (m === 'quiz') generateClockQuiz()
}

function generateClockQuiz() {
  clearTimeoutSafe(clockNextTimer)
  clockLocked.value = false
  clockFeedback.text = ''
  clockFeedback.cls = ''
  clockHour.value = Math.floor(Math.random() * 12) + 1
  clockMinute.value = Math.random() > 0.5 ? 0 : 30
  const ans = formatClockText(clockHour.value, clockMinute.value)
  const opts = new Set([ans])
  while (opts.size < 4) {
    opts.add(formatClockText(Math.floor(Math.random() * 12) + 1, Math.random() > 0.5 ? 0 : 30))
  }
  clockOptions.value = Array.from(opts).sort(() => Math.random() - 0.5)
}

function answerClock(opt) {
  if (clockLocked.value) return
  const ans = formatClockText(clockHour.value, clockMinute.value)
  if (opt === ans) {
    clockLocked.value = true
    playCorrectSound()
    recordStat('math', true)
    speak(`答对啦，现在是${ans}`)
    clockFeedback.text = '🎉 答对啦！+2⭐'
    clockFeedback.cls = 'text-emerald-600'
    rewardStars(2, 'math')
    clearTimeoutSafe(clockNextTimer)
    clockNextTimer = setTimeoutSafe(generateClockQuiz, 850)
  } else {
    playWrongSound()
    recordStat('math', false)
    clockFeedback.text = '💡 再看看短针和长针哦'
    clockFeedback.cls = 'text-rose-500'
  }
}

function adjustFreeClock(addMins) {
  const total = clockHour.value * 60 + clockMinute.value + addMins
  clockHour.value = Math.floor(total / 60) % 12 || 12
  clockMinute.value = total % 60
  speak(`现在是${formatClockText(clockHour.value, clockMinute.value)}`)
}

onMounted(generateClockQuiz)
onActivated(() => {
  if (clockMode.value === 'quiz' && clockLocked.value) generateClockQuiz()
})
onDeactivated(() => {
  stopSpeaking()
})
onBeforeUnmount(() => {
  stopSpeaking()
})
</script>
