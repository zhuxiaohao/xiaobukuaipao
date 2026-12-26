<template>
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
    <!-- 左物理天平舞台 (7 cols) -->
    <div class="lg:col-span-7 bg-gradient-to-b from-violet-50 via-white to-sky-50/40 border-4 border-violet-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <span class="bg-white border-2 border-violet-200 rounded-2xl px-4 py-1.5 text-lg sm:text-2xl font-extrabold text-violet-950 font-mono">
            {{ liveEquation }}
          </span>
          <span v-if="q.tierLabel" class="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
            {{ q.tierLabel }}
          </span>
        </div>
        <span class="text-xs font-extrabold px-3 py-1 rounded-full border" :class="tiltDeg !== 0 ? 'bg-rose-100 text-rose-700 border-rose-300' : 'bg-emerald-100 text-emerald-800 border-emerald-300'">
          {{ tiltDeg !== 0 ? '⚠️ 天平歪啦！' : '⚖️ 天平保持平衡' }}
        </span>
      </div>

      <!-- SVG 物理天平 -->
      <div class="bg-white border-2 border-violet-100 rounded-2xl p-2 sm:p-3">
        <svg viewBox="0 0 380 170" class="w-full max-w-[460px] mx-auto block overflow-visible" aria-label="神秘礼盒方程天平">
          <rect x="135" y="148" width="110" height="14" rx="7" fill="#D6D3D1" stroke="#78716C" stroke-width="2" />
          <rect x="183" y="54" width="14" height="96" rx="5" fill="#A8A29E" stroke="#57534E" stroke-width="2" />
          <circle cx="190" cy="54" r="10" fill="#8B5CF6" stroke="#5B21B6" stroke-width="2.5" />

          <g :style="{ transform: `rotate(${tiltDeg}deg)`, transformOrigin: '190px 54px', transition: 'transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1)' }">
            <rect x="52" y="49" width="276" height="10" rx="5" fill="#C4B5FD" stroke="#6D28D9" stroke-width="2" />
            <line x1="88" y1="59" x2="88" y2="112" stroke="#78716C" stroke-width="2.5" />
            <path d="M 32 112 Q 88 128 144 112 Z" fill="#DDD6FE" stroke="#6D28D9" stroke-width="2" />
            <text x="88" y="96" text-anchor="middle" font-size="13" font-weight="800" fill="#4C1D95">
              {{ leftPanText }}
            </text>
            <line x1="292" y1="59" x2="292" y2="112" stroke="#78716C" stroke-width="2.5" />
            <path d="M 236 112 Q 292 128 348 112 Z" fill="#BAE6FD" stroke="#0284C7" stroke-width="2" />
            <text x="292" y="96" text-anchor="middle" font-size="13" font-weight="900" fill="#0369A1">
              {{ rightPanText }}
            </text>
          </g>
        </svg>
      </div>

      <!-- 等式性质分步操作按钮 -->
      <div class="flex flex-wrap justify-center gap-2">
        <button
          v-if="needCrossMul"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[48px] px-5 py-2 rounded-2xl bg-indigo-500 text-white font-extrabold text-sm shadow-xs"
          @click="doCrossMultiply"
        >
          🔀 内项积 = 外项积（{{ q.propC }}x = {{ q.c }}）
        </button>
        <button
          v-else-if="needUnpackParen"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[48px] px-5 py-2 rounded-2xl bg-indigo-500 text-white font-extrabold text-sm shadow-xs"
          @click="doUnpackParen"
        >
          ➗ 两边同时除以 {{ q.a }} 拆开大箱子
        </button>
        <button
          v-else-if="rightBoxes > 0"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[48px] px-5 py-2 rounded-2xl bg-indigo-500 text-white font-extrabold text-sm shadow-xs"
          @click="doCancelBoxes"
        >
          📦 两边同时拿走 {{ rightBoxes }} 个礼盒
        </button>
        <button
          v-else-if="leftWeights < 0"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[48px] px-5 py-2 rounded-2xl bg-violet-500 text-white font-extrabold text-sm shadow-xs"
          @click="doAddNegConst"
        >
          ➕ 两边同时加 {{ Math.abs(leftWeights) }}
        </button>
        <button
          v-else-if="leftWeights > 0"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[48px] px-5 py-2 rounded-2xl bg-violet-500 text-white font-extrabold text-sm shadow-xs"
          @click="doSubConst"
        >
          ➖ 两边同时减 {{ leftWeights }}
        </button>
        <button
          v-else-if="leftBoxes !== 1"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[48px] px-5 py-2 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm shadow-xs"
          @click="doDivideBoth"
        >
          ➗ 两边同时除以 {{ leftBoxes }}
        </button>
        <button
          v-if="stage === 'step1'"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[48px] px-3 py-2 rounded-2xl bg-rose-50 text-rose-700 border-2 border-rose-200 font-extrabold text-xs"
          @click="tiltDemo"
        >
          只改左边试试？
        </button>
      </div>
    </div>

    <!-- 右互动问答区 (5 cols) -->
    <div class="lg:col-span-5 bg-white border-4 border-violet-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      <div class="text-sm font-extrabold text-violet-900">
        {{ stage === 'step1' ? '第 1 步：保持平衡化简方程' : stage === 'step2' ? '第 2 步：打开神秘礼盒，x = ?' : '🎉 解方程通关！' }}
      </div>

      <div v-if="stage === 'step1'" class="bg-violet-50 border-2 border-violet-200 rounded-2xl p-4 text-center space-y-2">
        <div class="text-4xl">📦</div>
        <div class="text-sm font-extrabold text-violet-900">原方程：<span class="font-mono">{{ q.equation }}</span></div>
        <div class="text-xs font-bold text-stone-500">提示：{{ q.stepsHint }}</div>
      </div>

      <div v-else-if="stage === 'step2'" class="grid grid-cols-2 gap-3">
        <button
          v-for="opt in q.options"
          :key="opt"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[56px] rounded-2xl border-2 text-xl sm:text-2xl font-extrabold font-mono"
          :class="wrongOpt === opt ? 'bg-rose-100 border-rose-400 text-rose-700 animate-shake' : 'bg-violet-50 border-violet-200 text-violet-900 hover:bg-violet-100'"
          @click="answer(opt)"
        >
          x = {{ opt }}
        </button>
      </div>

      <div v-else class="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-5 text-center space-y-3">
        <div class="text-5xl">🎁</div>
        <div class="text-lg font-extrabold text-emerald-800 font-mono">x = {{ q.x }}</div>
        <div class="text-xs font-bold text-emerald-700">代回检验：{{ q.checkText }} ✓</div>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-violet-500 to-sky-500 text-white font-extrabold text-sm shadow-sm"
          @click="resetQuestion"
        >
          🚀 再解一道新方程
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
import { generateEquationQuestion, roundDec } from './labGenerators.js'
import { playClickSfx, playMagicMergeSound, playWrongSound } from '../../utils/audio.js'

const props = defineProps({
  term: { type: String, default: 'g5_s1' },
  gradeNum: { type: Number, default: 5 },
  autoVoice: { type: Boolean, default: true },
  replayKey: { type: Number, default: 0 },
})
const emit = defineEmits(['update-teacher', 'complete', 'wrong'])

const q = ref(generateEquationQuestion(props.term))
const needCrossMul = ref(false)
const needUnpackParen = ref(false)
const leftBoxes = ref(1)
const rightBoxes = ref(0)
const leftWeights = ref(0)
const rightWeights = ref(0)
const tiltDeg = ref(0)
const stage = ref('step1')
const wrongOpt = ref(null)
const feedbackText = ref('')
const feedbackCls = ref('')

const leftPanText = computed(() => {
  if (needCrossMul.value) return `x : ${q.value.a}`
  if (needUnpackParen.value) return `${q.value.a}(x + ${q.value.b})`
  const box = leftBoxes.value === 1 ? '📦' : `${leftBoxes.value}×📦`
  if (leftWeights.value > 0) return `${box} + ${leftWeights.value}`
  if (leftWeights.value < 0) return `${box} - ${Math.abs(leftWeights.value)}`
  return box
})

const rightPanText = computed(() => {
  if (needCrossMul.value) return `${q.value.propB} : ${q.value.propC}`
  if (rightBoxes.value > 0) return `${rightBoxes.value === 1 ? '📦' : `${rightBoxes.value}×📦`} + ${rightWeights.value}`
  return `${rightWeights.value} kg`
})

const liveEquation = computed(() => {
  if (needCrossMul.value || needUnpackParen.value) return q.value.equation
  const lhs = `${leftBoxes.value === 1 ? 'x' : `${leftBoxes.value}x`}${leftWeights.value > 0 ? ` + ${leftWeights.value}` : leftWeights.value < 0 ? ` - ${Math.abs(leftWeights.value)}` : ''}`
  const rhs = rightBoxes.value > 0 ? `${rightBoxes.value === 1 ? 'x' : `${rightBoxes.value}x`} + ${rightWeights.value}` : `${rightWeights.value}`
  return `${lhs} = ${rhs}`
})

function resetQuestion() {
  q.value = generateEquationQuestion(props.term)
  needCrossMul.value = q.value.type === 'proportion'
  needUnpackParen.value = q.value.type === 'paren'
  if (q.value.type === 'both_sides') {
    leftBoxes.value = q.value.a
    rightBoxes.value = q.value.cCoef
    leftWeights.value = q.value.b
    rightWeights.value = q.value.dConst
  } else if (q.value.type === 'paren') {
    leftBoxes.value = 1
    rightBoxes.value = 0
    leftWeights.value = q.value.b
    rightWeights.value = q.value.c
  } else if (q.value.type === 'proportion') {
    leftBoxes.value = q.value.propC
    rightBoxes.value = 0
    leftWeights.value = 0
    rightWeights.value = q.value.c
  } else {
    leftBoxes.value = q.value.k
    rightBoxes.value = 0
    leftWeights.value = q.value.b
    rightWeights.value = q.value.c
  }
  tiltDeg.value = 0
  stage.value = 'step1'
  wrongOpt.value = null
  feedbackText.value = ''
  emit('update-teacher', `方程是 ${q.value.equation}。${q.value.stepsHint || '保持天平平衡一步步求解！'}`)
}

function checkSolvedStep() {
  if (!needCrossMul.value && !needUnpackParen.value && rightBoxes.value === 0 && leftBoxes.value === 1 && leftWeights.value === 0) {
    playMagicMergeSound()
    stage.value = 'step2'
    feedbackText.value = '✨ 化简完成！选出 x 的值吧！'
    feedbackCls.value = 'text-emerald-600'
  }
}

function doCrossMultiply() {
  playMagicMergeSound()
  needCrossMul.value = false
  checkSolvedStep()
}

function doUnpackParen() {
  playMagicMergeSound()
  needUnpackParen.value = false
  rightWeights.value = roundDec(q.value.c / q.value.a, 2)
  checkSolvedStep()
}

function doCancelBoxes() {
  playMagicMergeSound()
  leftBoxes.value = roundDec(leftBoxes.value - rightBoxes.value, 2)
  rightBoxes.value = 0
  checkSolvedStep()
}

function doAddNegConst() {
  playClickSfx()
  rightWeights.value = roundDec(rightWeights.value + Math.abs(leftWeights.value), 2)
  leftWeights.value = 0
  checkSolvedStep()
}

function doSubConst() {
  playClickSfx()
  rightWeights.value = roundDec(rightWeights.value - leftWeights.value, 2)
  leftWeights.value = 0
  checkSolvedStep()
}

function doDivideBoth() {
  playMagicMergeSound()
  rightWeights.value = roundDec(rightWeights.value / leftBoxes.value, 2)
  leftBoxes.value = 1
  checkSolvedStep()
}

function tiltDemo() {
  playWrongSound()
  tiltDeg.value = 12
  feedbackText.value = '⚠️ 天平歪了！要两边同时进行相同操作！'
  feedbackCls.value = 'text-rose-500'
  setTimeoutSafe(() => { tiltDeg.value = 0 }, 950)
}

function answer(opt) {
  if (stage.value !== 'step2') return
  if (opt === q.value.x) {
    stage.value = 'done'
    feedbackText.value = `🎉 打开礼盒！x = ${q.value.x} (+3⭐)`
    feedbackCls.value = 'text-emerald-600'
    emit('complete', { stars: 3, knowledgeKey: 'math_eq_balance' })
  } else {
    wrongOpt.value = opt
    feedbackText.value = '💡 看看右盘剩下的数字是多少哦'
    feedbackCls.value = 'text-rose-500'
    emit('wrong', { knowledgeKey: 'math_eq_balance', question: q.value.equation, answer: q.value.x })
    setTimeoutSafe(() => { if (wrongOpt.value === opt) wrongOpt.value = null }, 600)
  }
}

watch([() => props.term, () => props.gradeNum, () => props.replayKey], () => resetQuestion(), { immediate: true })
</script>
