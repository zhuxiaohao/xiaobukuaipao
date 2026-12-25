<template>
  <div class="space-y-4">
    <div class="tablet-compact-card bg-white border-4 border-amber-200 rounded-3xl p-5 sm:p-6 shadow-sm max-w-4xl mx-auto text-center space-y-4">
      <div class="flex items-center justify-between text-xs font-extrabold">
        <span class="bg-amber-100 text-amber-800 px-3 py-1 rounded-full">⚡ 60秒闪电冲刺</span>
        <span class="text-stone-500">最高纪录：{{ sprintBest }} 题</span>
      </div>

      <template v-if="sprintState === 'idle'">
        <div class="tablet-compact-emoji text-6xl py-2 animate-float">🚀</div>
        <h3 class="text-xl font-extrabold text-stone-800">准备好挑战手速和脑速了吗？</h3>
        <p class="text-xs text-stone-500">60 秒内连续答对越多，连击越高，结算按成绩奖励星星（最高 +8⭐）！</p>
        <button
          class="btn-bounce tablet-touch-btn w-full max-w-md mx-auto py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-extrabold text-base shadow-md"
          @click="startSprint"
        >
          🔥 开始 60 秒挑战
        </button>
      </template>

      <template v-else-if="sprintState === 'running'">
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 items-center">
          <div class="space-y-3">
            <div class="flex items-center justify-between bg-sky-50 border border-sky-200 rounded-2xl px-4 py-2.5">
              <span class="text-base font-extrabold tabular-nums" :class="sprintTime <= 10 ? 'text-rose-600 animate-pulse' : 'text-sky-700'">
                ⏱️ {{ sprintTime }}s
              </span>
              <span v-if="sprintCombo >= 2" class="bg-amber-100 text-amber-700 border border-amber-300 px-2.5 py-0.5 rounded-full text-xs font-extrabold animate-pop">
                🔥 连击 ×{{ sprintCombo }}
              </span>
              <span class="text-base font-extrabold text-emerald-700">✅ {{ sprintScore }} 题</span>
            </div>

            <div class="text-3xl xs:text-4xl lg:text-5xl font-extrabold text-stone-800 py-3 lg:py-6 break-words">{{ sprintQ.prompt }}</div>
            <div class="min-h-[22px] text-xs font-extrabold" :class="sprintFeedbackCls">{{ sprintFeedback }}</div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <button
              v-for="opt in sprintQ.options"
              :key="opt"
              class="btn-bounce tablet-touch-btn min-h-[64px] bg-sky-50 hover:bg-sky-100 border-2 border-sky-200 rounded-2xl py-4 text-2xl lg:text-3xl font-extrabold text-sky-900"
              @click="answerSprint(opt)"
            >
              {{ opt }}
            </button>
          </div>
        </div>
      </template>

      <template v-else>
        <div class="text-6xl py-2">{{ sprintScore >= 10 ? '🏆' : '🎉' }}</div>
        <h3 class="text-2xl font-extrabold text-stone-800">时间到！答对 {{ sprintScore }} 题</h3>
        <div class="text-sm font-bold text-amber-600">
          最高连击 ×{{ sprintMaxCombo }} · 奖励 +{{ sprintReward }}⭐
        </div>
        <button
          class="btn-bounce w-full py-3.5 rounded-2xl bg-amber-500 text-white font-extrabold text-base shadow-sm"
          @click="startSprint"
        >
          🔄 再来一局
        </button>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onBeforeUnmount, onDeactivated } from 'vue'
import { store, activeCapabilities, recordStat, rewardStars, saveProfile } from '../../store/app.js'
import { launchConfetti } from '../../store/ui.js'
import { playComboSound, playWrongSound, playCelebrateSound } from '../../utils/audio.js'

const sprintState = ref('idle')
const sprintTime = ref(60)
const sprintScore = ref(0)
const sprintCombo = ref(0)
const sprintMaxCombo = ref(0)
const sprintReward = ref(0)
const sprintFeedback = ref('')
const sprintFeedbackCls = ref('')
const sprintQ = reactive({ prompt: '', answer: 0, options: [] })
const sprintBest = computed(() => store.profile?.counters?.mathSprintBest || 0)
let sprintTimer = null

function stopTimer() {
  if (sprintTimer) {
    clearInterval(sprintTimer)
    sprintTimer = null
  }
}

function genSprintQuestion() {
  const caps = activeCapabilities.value?.math || ['add_sub_20']
  let a, b, ans, op
  if (caps.includes('div_table') && Math.random() < 0.35) {
    b = Math.floor(Math.random() * 8) + 2
    ans = Math.floor(Math.random() * 8) + 2
    a = b * ans
    op = '÷'
  } else if (caps.includes('mul_table') && Math.random() < 0.5) {
    a = Math.floor(Math.random() * 8) + 2
    b = Math.floor(Math.random() * 8) + 2
    ans = a * b
    op = '×'
  } else {
    const max = caps.includes('add_sub_100') || caps.includes('within_10000') ? 99 : 20
    if (Math.random() > 0.45) {
      a = Math.floor(Math.random() * (max - 2)) + 1
      b = Math.floor(Math.random() * (max - a)) + 1
      ans = a + b
      op = '+'
    } else {
      a = Math.floor(Math.random() * (max - 2)) + 3
      b = Math.floor(Math.random() * (a - 1)) + 1
      ans = a - b
      op = '-'
    }
  }
  const opts = new Set([ans])
  let guard = 0
  while (opts.size < 4 && guard++ < 40) {
    const delta = Math.floor(Math.random() * 11) - 5
    if (delta !== 0 && ans + delta >= 0) opts.add(ans + delta)
  }
  sprintQ.prompt = `${a} ${op} ${b} = ?`
  sprintQ.answer = ans
  sprintQ.options = [...opts].sort(() => Math.random() - 0.5)
}

function startSprint() {
  stopTimer()
  sprintState.value = 'running'
  sprintTime.value = 60
  sprintScore.value = 0
  sprintCombo.value = 0
  sprintMaxCombo.value = 0
  sprintReward.value = 0
  sprintFeedback.value = ''
  genSprintQuestion()
  sprintTimer = setInterval(() => {
    sprintTime.value--
    if (sprintTime.value <= 0) {
      finishSprint()
    }
  }, 1000)
}

function answerSprint(opt) {
  if (sprintState.value !== 'running') return
  if (opt === sprintQ.answer) {
    sprintScore.value++
    sprintCombo.value++
    if (sprintCombo.value > sprintMaxCombo.value) sprintMaxCombo.value = sprintCombo.value
    playComboSound(sprintCombo.value)
    recordStat('math', true)
    sprintFeedback.value = '⚡ 漂亮！'
    sprintFeedbackCls.value = 'text-emerald-600'
    genSprintQuestion()
  } else {
    sprintCombo.value = 0
    playWrongSound()
    recordStat('math', false)
    sprintFeedback.value = `💡 正确答案是 ${sprintQ.answer}`
    sprintFeedbackCls.value = 'text-rose-500'
    genSprintQuestion()
  }
}

function finishSprint() {
  stopTimer()
  sprintState.value = 'done'
  const stars = Math.min(8, Math.max(sprintScore.value > 0 ? 1 : 0, Math.floor(sprintScore.value / 2)))
  sprintReward.value = stars
  if (stars > 0) rewardStars(stars, 'math')
  if (store.profile) {
    if (!store.profile.counters) store.profile.counters = {}
    if (sprintScore.value > (store.profile.counters.mathSprintBest || 0)) {
      store.profile.counters.mathSprintBest = sprintScore.value
      saveProfile()
    }
  }
  if (sprintScore.value >= 10) {
    playCelebrateSound()
    launchConfetti()
  }
}

// 切出 Tab 或卸载时自动清理倒计时，防止后台空转
onDeactivated(() => {
  stopTimer()
  if (sprintState.value === 'running') sprintState.value = 'idle'
})
onBeforeUnmount(stopTimer)
</script>
