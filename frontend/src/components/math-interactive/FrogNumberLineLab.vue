<template>
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
    <!-- 左数轴舞台 (7 cols) -->
    <div class="lg:col-span-7 bg-gradient-to-b from-emerald-50 via-white to-sky-50/50 border-4 border-emerald-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="bg-white border-2 border-emerald-200 rounded-2xl px-4 py-1.5 text-xl sm:text-2xl font-extrabold text-emerald-950 tabular-nums">
          {{ q.start }} {{ q.op }} {{ q.step }} = <span class="text-emerald-600">{{ stage === 'done' ? q.ans : '?' }}</span>
        </span>
        <span class="text-xs font-extrabold px-3 py-1 rounded-full border" :class="remainingSteps === 0 ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-amber-100 text-amber-800 border-amber-300'">
          {{ remainingSteps === 0 ? '✨ 跳到目的地啦！' : `还需${q.op === '+' ? '右' : '左'}跳 ${remainingSteps}` }}
        </span>
      </div>

      <!-- 横向 SVG 数轴 + 二次贝塞尔跳跃弧线 -->
      <div class="bg-white border-2 border-emerald-100 rounded-2xl p-2 sm:p-3">
        <svg viewBox="0 0 460 150" class="w-full max-w-[460px] mx-auto block" aria-label="青蛙跳数轴">
          <!-- 弧线轨迹 -->
          <g v-for="(arc, idx) in jumpArcs" :key="'arc-' + idx">
            <path
              :d="arc.d"
              fill="none"
              :stroke="arc.big ? '#F59E0B' : '#10B981'"
              :stroke-width="arc.big ? 3.5 : 2.5"
              stroke-dasharray="5 3"
              stroke-linecap="round"
            />
            <text
              :x="arc.mx"
              :y="arc.my"
              text-anchor="middle"
              font-size="11"
              font-weight="800"
              :fill="arc.big ? '#B45309' : '#047857'"
            >
              {{ arc.label }}
            </text>
          </g>

          <!-- 数轴主线 -->
          <line x1="22" y1="108" x2="438" y2="108" stroke="#475569" stroke-width="3" stroke-linecap="round" />

          <!-- 刻度 -->
          <g v-for="t in ticks" :key="'t-' + t.val">
            <line
              :x1="t.x"
              :y1="t.major ? 96 : 102"
              :x2="t.x"
              :y2="t.major ? 118 : 114"
              :stroke="t.val === q.start ? '#0284C7' : t.major ? '#0F172A' : '#94A3B8'"
              :stroke-width="t.major || t.val === q.start ? 2.5 : 1.5"
            />
            <text
              v-if="t.showLabel"
              :x="t.x"
              y="134"
              text-anchor="middle"
              :font-size="t.major ? 11 : 9"
              :font-weight="t.major || t.val === q.start ? 800 : 600"
              :fill="t.val === q.start ? '#0284C7' : t.val === frogPos ? '#047857' : '#475569'"
            >
              {{ t.val }}
            </text>
          </g>

          <!-- 小青蛙当前落点 -->
          <g :style="{ transform: `translate(${posToX(frogPos)}px, 84px)`, transition: 'transform 0.32s cubic-bezier(0.34, 1.56, 0.64, 1)' }">
            <circle cx="0" cy="0" r="16" fill="#D1FAE5" stroke="#059669" stroke-width="2.5" />
            <text x="0" y="6" text-anchor="middle" font-size="18">🐸</text>
          </g>
        </svg>
      </div>

      <!-- 跳步按钮 -->
      <div class="flex flex-wrap justify-center gap-2">
        <button
          v-if="q.allowBigJump"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[48px] px-4 py-2 rounded-2xl bg-amber-500 text-white font-extrabold text-sm shadow-xs disabled:opacity-40"
          :disabled="stage !== 'step1' || remainingSteps < 10"
          @click="doJump(10)"
        >
          🐸 往{{ q.op === '+' ? '右' : '左' }}大跳 {{ q.op }}10
        </button>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[48px] px-4 py-2 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm shadow-xs disabled:opacity-40"
          :disabled="stage !== 'step1' || remainingSteps < 1"
          @click="doJump(1)"
        >
          🐸 往{{ q.op === '+' ? '右' : '左' }}小跳 {{ q.op }}1
        </button>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[48px] px-4 py-2 rounded-2xl bg-stone-100 text-stone-700 border-2 border-stone-200 font-extrabold text-sm disabled:opacity-40"
          :disabled="stage !== 'step1' || jumps.length === 0"
          @click="undoJump"
        >
          ↩️ 退回一步
        </button>
      </div>

      <div class="text-center text-xs font-bold text-stone-500">
        起点 <b class="text-sky-700">{{ q.start }}</b> · 当前停在 <b class="text-emerald-700">{{ stage === 'done' ? frogPos : jumps.length ? '已跳 ' + jumpedTotal + ' 步' : q.start }}</b>
      </div>
    </div>

    <!-- 右互动问答区 (5 cols) -->
    <div class="lg:col-span-5 bg-white border-4 border-sky-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      <div class="text-sm font-extrabold text-sky-900">
        {{ stage === 'step1' ? '第 1 步：带小青蛙跳数轴' : stage === 'step2' ? `第 2 步：小青蛙最终跳到了几？` : '🎉 跳步通关！' }}
      </div>

      <div v-if="stage === 'step1'" class="bg-sky-50 border-2 border-sky-100 rounded-2xl p-4 text-center space-y-2">
        <div class="text-4xl">🐸</div>
        <div class="text-sm font-extrabold text-sky-900">
          从 <b>{{ q.start }}</b> 出发，往<b>{{ q.op === '+' ? '右（变大）' : '左（变小）' }}</b>跳 <b>{{ q.step }}</b> 格！
        </div>
        <div class="text-xs font-bold text-stone-500">
          {{ q.allowBigJump ? '小提示：先大跳 10 格再小跳 1 格更快哦！' : '每点一次小跳 1 格，跳满就解锁答题！' }}
        </div>
      </div>

      <div v-else-if="stage === 'step2'" class="grid grid-cols-2 gap-3">
        <button
          v-for="opt in q.options"
          :key="opt"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[56px] rounded-2xl border-2 text-2xl font-extrabold transition tabular-nums"
          :class="wrongOpt === opt ? 'bg-rose-100 border-rose-400 text-rose-700 animate-shake' : 'bg-sky-50 border-sky-200 text-sky-900 hover:bg-sky-100'"
          @click="answer(opt)"
        >
          {{ opt }}
        </button>
      </div>

      <div v-else class="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-5 text-center space-y-3">
        <div class="text-5xl">🏆</div>
        <div class="text-lg font-extrabold text-emerald-800">{{ q.start }} {{ q.op }} {{ q.step }} = {{ q.ans }}</div>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white font-extrabold text-sm shadow-sm"
          @click="resetQuestion"
        >
          🚀 再跳一题新数轴
        </button>
      </div>

      <div class="min-h-[24px] text-center text-sm font-extrabold" :class="feedbackCls">{{ feedbackText }}</div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useManagedTimers } from '../../composables/useManagedTimers.js'

const { setTimeoutSafe } = useManagedTimers()
import { generateFrogLineQuestion } from './labGenerators.js'
import { playClickSfx, playMagicMergeSound } from '../../utils/audio.js'

const props = defineProps({
  gradeNum: { type: Number, default: 1 },
  autoVoice: { type: Boolean, default: true },
  replayKey: { type: Number, default: 0 },
})
const emit = defineEmits(['update-teacher', 'complete', 'wrong'])

const q = ref(generateFrogLineQuestion(props.gradeNum))
const jumps = ref([]) // [{ from, to, delta, abs }]
const stage = ref('step1')
const wrongOpt = ref(null)
const feedbackText = ref('')
const feedbackCls = ref('')

const jumpedTotal = computed(() => jumps.value.reduce((s, j) => s + j.abs, 0))
const remainingSteps = computed(() => Math.max(0, q.value.step - jumpedTotal.value))
const frogPos = computed(() => {
  const dir = q.value.op === '+' ? 1 : -1
  return q.value.start + dir * jumpedTotal.value
})

function posToX(val) {
  const span = Math.max(1, q.value.max - q.value.min)
  return 26 + ((val - q.value.min) / span) * 408
}

const ticks = computed(() => {
  const span = q.value.max - q.value.min
  const out = []
  for (let v = q.value.min; v <= q.value.max; v++) {
    const major = v % 10 === 0 || (span <= 20 && v % 5 === 0)
    const showLabel = span <= 20 ? true : v % 10 === 0 || v === q.value.start || v === frogPos.value
    out.push({ val: v, x: posToX(v), major, showLabel })
  }
  return out
})

const jumpArcs = computed(() =>
  jumps.value.map((j) => {
    const x1 = posToX(j.from)
    const x2 = posToX(j.to)
    const mx = (x1 + x2) / 2
    const big = j.abs >= 10
    const cy = big ? 26 : 56
    return {
      d: `M ${x1} 96 Q ${mx} ${cy} ${x2} 96`,
      mx,
      my: big ? 48 : 70,
      big,
      label: `${j.delta > 0 ? '+' : ''}${j.delta}`,
    }
  }),
)

function resetQuestion() {
  q.value = generateFrogLineQuestion(props.gradeNum)
  jumps.value = []
  stage.value = 'step1'
  wrongOpt.value = null
  feedbackText.value = ''
  emit('update-teacher', `小青蛙站在 ${q.value.start}，我们要算 ${q.value.start} ${q.value.op === '+' ? '加' : '减'} ${q.value.step}，带它往${q.value.op === '+' ? '右' : '左'}跳吧！`)
}

function doJump(absStep) {
  if (stage.value !== 'step1' || remainingSteps.value < absStep) return
  playClickSfx()
  const dir = q.value.op === '+' ? 1 : -1
  const from = frogPos.value
  const delta = dir * absStep
  jumps.value.push({ from, to: from + delta, delta, abs: absStep })
  if (remainingSteps.value === 0) {
    playMagicMergeSound()
    stage.value = 'step2'
    feedbackText.value = '✨ 跳满啦！看看小青蛙停在哪个数字上？'
    feedbackCls.value = 'text-emerald-600'
    emit('update-teacher', `跳好啦！从 ${q.value.start} 往${q.value.op === '+' ? '右' : '左'}跳了 ${q.value.step} 格，落在几呢？`)
  }
}

function undoJump() {
  if (stage.value !== 'step1' || !jumps.value.length) return
  playClickSfx()
  jumps.value.pop()
}

function answer(opt) {
  if (stage.value !== 'step2') return
  if (opt === q.value.ans) {
    stage.value = 'done'
    feedbackText.value = `🎉 答对啦！${q.value.start} ${q.value.op} ${q.value.step} = ${q.value.ans} (+3⭐)`
    feedbackCls.value = 'text-emerald-600'
    emit('update-teacher', `太棒啦！${q.value.start} ${q.value.op === '+' ? '加' : '减'} ${q.value.step} 等于 ${q.value.ans}！`)
    emit('complete', { stars: 3, knowledgeKey: 'math_frog_line' })
  } else {
    wrongOpt.value = opt
    feedbackText.value = '💡 看看数轴上小青蛙脚下的刻度哦'
    feedbackCls.value = 'text-rose-500'
    emit('wrong', { knowledgeKey: 'math_frog_line', question: `${q.value.start} ${q.value.op} ${q.value.step}`, answer: q.value.ans })
    setTimeoutSafe(() => { if (wrongOpt.value === opt) wrongOpt.value = null }, 600)
  }
}

watch(() => props.replayKey, () => resetQuestion())
watch(() => props.gradeNum, () => resetQuestion(), { immediate: true })
</script>
