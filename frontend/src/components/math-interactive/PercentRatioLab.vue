<template>
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
    <!-- 左 100 格 / 地图比例尺舞台 (7 cols) -->
    <div class="lg:col-span-7 bg-gradient-to-b from-amber-50 via-white to-rose-50/30 border-4 border-amber-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="bg-white border-2 border-amber-200 rounded-2xl px-4 py-1.5 text-sm sm:text-base font-extrabold text-amber-950">
          {{ q.scenarioTitle }}
        </span>
        <span v-if="q.tierLabel" class="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
          {{ q.tierLabel }}
        </span>
      </div>

      <!-- 模式 A：百分数折扣 100 格矩阵 -->
      <div v-if="q.mode !== 'scale_map'" class="bg-white border-2 border-amber-100 rounded-2xl p-3 space-y-3">
        <div class="grid grid-cols-10 gap-0.5 max-w-[240px] mx-auto bg-stone-100 p-2 rounded-2xl">
          <div
            v-for="i in 100"
            :key="i"
            class="aspect-square rounded-[2px] transition-colors"
            :class="i <= selectedPct ? 'bg-amber-400' : 'bg-white'"
          ></div>
        </div>
        <div class="flex flex-wrap justify-center gap-1.5">
          <button
            v-for="p in [50, 75, 80, 85, 90]"
            :key="p"
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-extrabold border-2"
            :class="selectedPct === p ? 'bg-amber-500 text-white border-amber-600' : 'bg-amber-50 text-amber-800 border-amber-200'"
            @click="pickPct(p)"
          >
            {{ p }}%
          </button>
        </div>
        <div class="text-center text-xs font-bold text-stone-500">
          已点亮实付 <b class="text-amber-700">{{ selectedPct }}%</b> · 立省 <b class="text-rose-600">{{ 100 - selectedPct }}%</b>
        </div>
      </div>

      <!-- 模式 B：地图比例尺直尺测量 -->
      <div v-else class="bg-white border-2 border-amber-100 rounded-2xl p-3 space-y-3">
        <svg viewBox="0 0 380 140" class="w-full max-w-[420px] mx-auto block" aria-label="比例尺地图测距">
          <rect x="10" y="10" width="360" height="120" rx="16" fill="#ECFDF5" stroke="#10B981" stroke-width="2" />
          <path d="M 60 72 Q 180 28 320 72" fill="none" stroke="#94A3B8" stroke-width="3" stroke-dasharray="6 4" />
          <circle cx="60" cy="72" r="12" fill="#EF4444" />
          <text x="60" y="76" text-anchor="middle" font-size="11" font-weight="900" fill="#FFFFFF">A</text>
          <circle cx="320" cy="72" r="12" fill="#2563EB" />
          <text x="320" y="76" text-anchor="middle" font-size="11" font-weight="900" fill="#FFFFFF">B</text>
          <g v-if="measured">
            <rect x="60" y="84" width="260" height="22" rx="4" fill="#FDE68A" stroke="#B45309" stroke-width="2" />
            <text x="190" y="99" text-anchor="middle" font-size="12" font-weight="800" fill="#78350F">图上距离 = {{ q.given.mapCm }} cm</text>
          </g>
        </svg>
        <div class="flex justify-center">
          <button
            v-if="!measured"
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[48px] px-5 py-2 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm shadow-xs"
            @click="doMeasure"
          >
            📏 放置直尺测量距离
          </button>
          <span v-else class="text-xs font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full">
            换算：1 cm = {{ q.given.scaleDen / 100000 }} km（×{{ q.given.scaleDen }} ÷ 100000）
          </span>
        </div>
      </div>
    </div>

    <!-- 右互动问答区 (5 cols) -->
    <div class="lg:col-span-5 bg-white border-4 border-amber-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      <div class="text-sm font-extrabold text-amber-900">
        {{ stage === 'step1' ? '第 1 步：完成左侧折扣/测距操作' : stage === 'step2' ? `第 2 步：选出正确答案 (${q.unit})` : '🎉 挑战通关！' }}
      </div>

      <div v-if="stage === 'step1'" class="bg-amber-50 border-2 border-amber-200 rounded-2xl p-4 text-center text-xs sm:text-sm font-extrabold text-amber-900">
        {{ q.mode === 'scale_map' ? '点击左边「放置直尺测量距离」，查看比例尺换算阶梯！' : `点击左边「${q.given.pct}%」按钮点亮实付百分比格子！` }}
      </div>

      <div v-else-if="stage === 'step2'" class="grid grid-cols-2 gap-3">
        <button
          v-for="opt in q.options"
          :key="opt"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[56px] rounded-2xl border-2 text-lg sm:text-xl font-extrabold tabular-nums"
          :class="wrongOpt === opt ? 'bg-rose-100 border-rose-400 text-rose-700 animate-shake' : 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100'"
          @click="answer(opt)"
        >
          {{ opt }} {{ q.unit }}
        </button>
      </div>

      <div v-else class="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-5 text-center space-y-3">
        <div class="text-5xl">📊</div>
        <div class="text-base font-extrabold text-emerald-800 font-mono">{{ q.formula }}</div>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-amber-500 to-rose-500 text-white font-extrabold text-sm shadow-sm"
          @click="resetQuestion"
        >
          🚀 再练一道百分比/比例尺
        </button>
      </div>

      <div class="min-h-[24px] text-center text-sm font-extrabold" :class="feedbackCls">{{ feedbackText }}</div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'
import { useManagedTimers } from '../../composables/useManagedTimers.js'

const { setTimeoutSafe } = useManagedTimers()
import { generatePercentRatioQuestion } from './labGenerators.js'
import { playClickSfx, playMagicMergeSound } from '../../utils/audio.js'

const props = defineProps({
  term: { type: String, default: 'g6_s1' },
  gradeNum: { type: Number, default: 6 },
  autoVoice: { type: Boolean, default: true },
  replayKey: { type: Number, default: 0 },
})
const emit = defineEmits(['update-teacher', 'complete', 'wrong'])

const q = ref(generatePercentRatioQuestion(props.term))
const selectedPct = ref(0)
const measured = ref(false)
const stage = ref('step1')
const wrongOpt = ref(null)
const feedbackText = ref('')
const feedbackCls = ref('')

function pickPct(p) {
  playClickSfx()
  selectedPct.value = p
  if (p === q.value.given.pct) {
    playMagicMergeSound()
    stage.value = 'step2'
    feedbackText.value = '✨ 点亮正确！快算出结果吧！'
    feedbackCls.value = 'text-emerald-600'
  }
}

function doMeasure() {
  playMagicMergeSound()
  measured.value = true
  stage.value = 'step2'
}

function resetQuestion() {
  q.value = generatePercentRatioQuestion(props.term)
  selectedPct.value = 0
  measured.value = false
  stage.value = 'step1'
  wrongOpt.value = null
  feedbackText.value = ''
  emit('update-teacher', q.value.scenarioTitle)
}

function answer(opt) {
  if (stage.value !== 'step2') return
  if (opt === q.value.answer) {
    stage.value = 'done'
    feedbackText.value = `🎉 答对啦！${q.value.answer} ${q.value.unit} (+3⭐)`
    feedbackCls.value = 'text-emerald-600'
    emit('complete', { stars: 3, knowledgeKey: 'math_percent_ratio' })
  } else {
    wrongOpt.value = opt
    feedbackText.value = '💡 再核对一下单位换算或折扣百分比哦'
    feedbackCls.value = 'text-rose-500'
    emit('wrong', { knowledgeKey: 'math_percent_ratio' })
    setTimeoutSafe(() => { if (wrongOpt.value === opt) wrongOpt.value = null }, 600)
  }
}

watch([() => props.term, () => props.gradeNum, () => props.replayKey], () => resetQuestion(), { immediate: true })
</script>
