<template>
  <div class="space-y-4">
    <div class="tablet-compact-card bg-white border-2 border-amber-200 rounded-3xl p-5 sm:p-6 shadow-sm max-w-4xl mx-auto text-center space-y-4">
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
              v-for="(opt, oi) in sprintQ.options"
              :key="`${oi}-${opt}`"
              class="relative btn-bounce tablet-touch-btn min-h-[64px] bg-sky-50 hover:bg-sky-100 border-2 border-sky-200 rounded-2xl py-4 text-2xl lg:text-3xl font-extrabold text-sky-900"
              @click="answerSprint(opt)"
            >
              <span class="hidden md:inline-flex items-center justify-center absolute top-1.5 left-2 w-5 h-5 rounded-lg bg-white/80 border border-sky-200 text-[11px] font-bold text-sky-500">{{ oi + 1 }}</span>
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
import { store, activeCapabilities, recordStat, rewardStars, noteMathSprintScore } from '../../store/app.js'
import { launchConfetti } from '../../store/ui.js'
import { playComboSound, playWrongSound, playCelebrateSound } from '../../utils/audio.js'
import { useMathKeyboard } from '../../composables/useMathKeyboard.js'
import { useManagedTimers } from '../../composables/useManagedTimers.js'

const { setIntervalSafe, clearIntervalSafe } = useManagedTimers()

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
let sprintEndsAt = 0

function stopTimer() {
  if (sprintTimer) {
    clearIntervalSafe(sprintTimer)
    sprintTimer = null
  }
}

function genSprintQuestion() {
  const caps = activeCapabilities.value?.math || ['add_sub_20']
  let ans, prompt
  let isDec = false
  if (caps.includes('percent_calc') && Math.random() < 0.25) {
    const a = [100, 200, 300, 400][Math.floor(Math.random() * 4)]
    const b = [10, 15, 20, 25, 30, 50, 75, 80][Math.floor(Math.random() * 8)]
    ans = Number(((a * b) / 100).toFixed(2))
    prompt = `${a} 的 ${b}% = ?`
  } else if (caps.includes('ratio_calc') && Math.random() < 0.22) {
    const rc = [[4, 3, 2], [6, 5, 3], [8, 3, 4], [10, 3, 5], [12, 5, 6]][Math.floor(Math.random() * 5)]
    ans = (rc[0] * rc[1]) / rc[2]
    prompt = `x:${rc[0]} = ${rc[1]}:${rc[2]}，x=?`
  } else if (caps.includes('simple_eq') && Math.random() < 0.25) {
    const k = Math.floor(Math.random() * 4) + 2
    ans = Math.floor(Math.random() * 8) + 2
    const c0 = Math.floor(Math.random() * 8) + 2
    prompt = `${k}x + ${c0} = ${k * ans + c0}，x=?`
  } else if (caps.includes('decimal_mul_div') && Math.random() < 0.3) {
    const pairs = [[0.4, 5], [2.5, 4], [1.5, 4], [0.8, 5], [1.2, 5], [0.3, 4], [0.6, 5], [1.5, 2]]
    const p = pairs[Math.floor(Math.random() * pairs.length)]
    ans = Number((p[0] * p[1]).toFixed(2))
    isDec = !Number.isInteger(ans)
    prompt = `${p[0]} × ${p[1]} = ?`
  } else if (caps.includes('decimal_add_sub') && Math.random() < 0.35) {
    const op = Math.random() > 0.5 ? '+' : '-'
    const ia = Math.floor(Math.random() * 40) + 12
    const ib = Math.floor(Math.random() * (op === '+' ? 30 : Math.max(5, ia - 6))) + 4
    const a = Number((ia / 10).toFixed(1))
    const b = Number((ib / 10).toFixed(1))
    ans = Number((op === '+' ? a + b : a - b).toFixed(2))
    isDec = !Number.isInteger(ans)
    prompt = `${a} ${op} ${b} = ?`
  } else if (caps.includes('div_2d') && Math.random() < 0.3) {
    const b = [20, 30, 40, 50, 60, 70][Math.floor(Math.random() * 6)]
    ans = Math.floor(Math.random() * 8) + 2
    prompt = `${b * ans} ÷ ${b} = ?`
  } else if (caps.includes('mul_2x2') && Math.random() < 0.35) {
    const p = [[15, 12], [25, 16], [12, 14], [18, 20], [24, 15], [30, 14]][Math.floor(Math.random() * 6)]
    ans = p[0] * p[1]
    prompt = `${p[0]} × ${p[1]} = ?`
  } else if (caps.includes('mul_2x1') && Math.random() < 0.35) {
    const a = Math.floor(Math.random() * 25) + 12
    const b = Math.floor(Math.random() * 6) + 3
    ans = a * b
    prompt = `${a} × ${b} = ?`
  } else if (caps.includes('div_table') && Math.random() < 0.35) {
    const b = Math.floor(Math.random() * 8) + 2
    ans = Math.floor(Math.random() * 8) + 2
    prompt = `${b * ans} ÷ ${b} = ?`
  } else if (caps.includes('mul_table') && Math.random() < 0.5) {
    const a = Math.floor(Math.random() * 8) + 2
    const b = Math.floor(Math.random() * 8) + 2
    ans = a * b
    prompt = `${a} × ${b} = ?`
  } else {
    const max = caps.includes('add_sub_100') || caps.includes('within_10000') ? 99 : 20
    if (Math.random() > 0.45) {
      const a = Math.floor(Math.random() * (max - 2)) + 1
      const b = Math.floor(Math.random() * (max - a)) + 1
      ans = a + b
      prompt = `${a} + ${b} = ?`
    } else {
      const a = Math.floor(Math.random() * (max - 2)) + 3
      const b = Math.floor(Math.random() * (a - 1)) + 1
      ans = a - b
      prompt = `${a} - ${b} = ?`
    }
  }
  const opts = new Set([ans])
  const decDigits = isDec ? Math.min(2, (String(ans).split('.')[1] || '').length || 1) : 0
  const decSteps = [-1, -0.5, -0.2, -0.1, 0.1, 0.2, 0.5, 1]
  let guard = 0
  while (opts.size < 4 && guard++ < 40) {
    const delta = isDec ? decSteps[Math.floor(Math.random() * decSteps.length)] : Math.floor(Math.random() * 11) - 5
    const cand = Number((ans + delta).toFixed(decDigits))
    if (delta !== 0 && cand >= 0 && cand !== ans) opts.add(cand)
  }
  sprintQ.prompt = prompt
  sprintQ.answer = ans
  sprintQ.options = [...opts].sort(() => Math.random() - 0.5)
}

function startSprint() {
  stopTimer()
  sprintState.value = 'running'
  sprintTime.value = 60
  sprintEndsAt = Date.now() + 60 * 1000
  sprintScore.value = 0
  sprintCombo.value = 0
  sprintMaxCombo.value = 0
  sprintReward.value = 0
  sprintFeedback.value = ''
  genSprintQuestion()
  sprintTimer = setIntervalSafe(() => {
    const left = Math.max(0, Math.ceil((sprintEndsAt - Date.now()) / 1000))
    sprintTime.value = left
    if (left <= 0) finishSprint()
  }, 250)
}

useMathKeyboard((e) => {
  if (sprintState.value === 'running') {
    const idx = ['1', '2', '3', '4'].indexOf(e.key)
    if (idx >= 0 && sprintQ.options[idx] !== undefined) {
      e.preventDefault()
      answerSprint(sprintQ.options[idx])
    }
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    startSprint()
  }
})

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
  noteMathSprintScore(sprintScore.value)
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
