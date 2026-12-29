<template>
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
    <!-- 左网格操作舞台 (7 cols) -->
    <div class="lg:col-span-7 bg-gradient-to-b from-emerald-50 via-white to-sky-50/40 border-2 border-emerald-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <span class="bg-white border-2 border-emerald-200 rounded-2xl px-4 py-1.5 text-lg sm:text-xl font-extrabold text-emerald-950 font-mono">
            {{ exprText }}
          </span>
          <span v-if="q.tierLabel" class="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-sky-50 text-sky-700 border border-sky-200">
            {{ q.tierLabel }}
          </span>
        </div>
        <span v-if="step >= 2 && q.mode === 'mul'" class="text-xs font-extrabold px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
          重叠 {{ q.rawN }} / {{ q.rawD }} 格
        </span>
      </div>

      <!-- 正方形单位“1”SVG -->
      <div class="bg-white border-2 border-emerald-100 rounded-2xl p-3 flex flex-col items-center gap-2">
        <svg v-if="q.mode === 'mul'" viewBox="0 0 260 260" class="w-full max-w-[260px] mx-auto block" aria-label="分数乘法重叠网格">
          <rect x="10" y="10" width="240" height="240" fill="#F8FAFC" stroke="#0F766E" stroke-width="3" rx="6" />
          <g v-for="cell in mulCells" :key="cell.key">
            <rect :x="cell.x" :y="cell.y" :width="cell.w" :height="cell.h" :fill="cell.fill" stroke="#94A3B8" stroke-width="1.2" class="transition-[fill,opacity] duration-300 ease-out" />
          </g>
        </svg>
        <svg v-else-if="q.mode === 'div_int'" viewBox="0 0 320 110" class="w-full max-w-[320px] mx-auto block" aria-label="分数除以整数网格">
          <rect x="10" y="18" width="300" height="72" fill="#F8FAFC" stroke="#0F766E" stroke-width="3" rx="8" />
          <g v-for="cell in divIntCells" :key="cell.key">
            <rect :x="cell.x" :y="cell.y" :width="cell.w" :height="cell.h" :fill="cell.fill" stroke="#64748B" stroke-width="1.2" class="transition-[fill,opacity] duration-300 ease-out" />
          </g>
        </svg>
        <svg v-else viewBox="0 0 320 110" class="w-full max-w-[320px] mx-auto block" aria-label="分数包含除网格">
          <rect x="10" y="18" width="300" height="72" fill="#F8FAFC" stroke="#0F766E" stroke-width="3" rx="8" />
          <g v-for="cell in divFracCells" :key="cell.key">
            <rect :x="cell.x" :y="cell.y" :width="cell.w" :height="cell.h" :fill="cell.fill" stroke="#64748B" stroke-width="1.5" class="transition-[fill,opacity] duration-300 ease-out" />
          </g>
        </svg>
        <div class="text-xs font-bold text-stone-500 text-center">{{ gridHint }}</div>
      </div>

      <!-- 操作按钮 -->
      <div class="flex flex-wrap justify-center gap-2">
        <button
          v-if="step === 0"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[48px] px-5 py-2.5 rounded-2xl bg-amber-500 text-white font-extrabold text-sm shadow-xs"
          @click="doStep1"
        >
          {{ q.mode === 'mul' ? `🟨 横向切 ${q.a.d} 份涂 ${q.a.n} 份` : `🟨 先画出 ${q.a.n}/${q.a.d}` }}
        </button>
        <button
          v-else-if="step === 1"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[48px] px-5 py-2.5 rounded-2xl bg-sky-500 text-white font-extrabold text-sm shadow-xs"
          @click="doStep2"
        >
          {{ q.mode === 'mul' ? `🟦 纵向切 ${q.b.d} 份涂 ${q.b.n} 份` : q.mode === 'div_int' ? `➗ 平均分成 ${q.b} 份` : `🔍 按每组 ${q.b.n}/${q.b.d} 圈出来` }}
        </button>
        <span v-else class="text-xs font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full">
          ✅ 网格完成！快选出最简答案
        </span>
      </div>
    </div>

    <!-- 右互动问答区 (5 cols) -->
    <div class="lg:col-span-5 bg-white border-2 border-emerald-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      <div class="text-sm font-extrabold text-emerald-900">
        {{ stage === 'step1' ? '第 1 步：动手涂色 / 分组观察网格' : stage === 'step2' ? '第 2 步：选出最简结果' : '🎉 挑战通关！' }}
      </div>

      <div v-if="stage === 'step1'" class="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-4 text-center text-xs sm:text-sm font-extrabold text-emerald-900">
        黄 × 蓝 = 翠绿重叠！点击左边按钮完成分步操作。
      </div>

      <div v-else-if="stage === 'step2'" class="grid grid-cols-2 gap-3">
        <button
          v-for="opt in q.options"
          :key="opt"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[56px] rounded-2xl border-2 text-xl font-extrabold font-mono"
          :class="wrongOpt === opt ? 'bg-rose-100 border-rose-400 text-rose-700 animate-shake' : 'bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100'"
          @click="answer(opt)"
        >
          {{ opt }}
        </button>
      </div>

      <div v-else class="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-5 text-center space-y-3">
        <div class="text-5xl">🧩</div>
        <div class="text-base font-extrabold text-emerald-800 font-mono">{{ q.formula }}</div>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white font-extrabold text-sm shadow-sm"
          @click="resetQuestion"
        >
          🚀 再练一题分数网格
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
import { generateFractionAreaQuestion } from './labGenerators.js'
import { playClickSfx, playMagicMergeSound } from '../../utils/audio.js'

const props = defineProps({
  term: { type: String, default: 'g6_s1' },
  gradeNum: { type: Number, default: 6 },
  autoVoice: { type: Boolean, default: true },
  replayKey: { type: Number, default: 0 },
})
const emit = defineEmits(['update-teacher', 'complete', 'wrong'])

const q = ref(generateFractionAreaQuestion(props.term))
const step = ref(0)
const stage = ref('step1')
const wrongOpt = ref(null)
const feedbackText = ref('')
const feedbackCls = ref('')

const exprText = computed(() => {
  if (q.value.mode === 'mul') return `${q.value.a.n}/${q.value.a.d} × ${q.value.b.n}/${q.value.b.d} = ?`
  if (q.value.mode === 'div_int') return `${q.value.a.n}/${q.value.a.d} ÷ ${q.value.b} = ?`
  return `${q.value.a.n}/${q.value.a.d} ÷ ${q.value.b.n}/${q.value.b.d} = ?`
})

const gridHint = computed(() => {
  if (q.value.mode === 'mul') return step.value < 2 ? '黄色表示第一个分数，蓝色表示第二个分数，绿色为乘积重叠区' : `重叠 ${q.value.rawN} 格 / 总共 ${q.value.rawD} 格（记得约分！）`
  if (q.value.mode === 'div_int') return step.value < 2 ? '把阴影部分平均分成若干份，数每份占整条的几分之几' : `每份占整体的 ${q.value.ansStr}`
  return step.value < 2 ? '看看大块阴影里一共包含几个小块' : `一共包含 ${q.value.ansStr} 个`
})

const mulCells = computed(() => {
  const rows = step.value >= 1 ? q.value.a.d : 1
  const cols = step.value >= 2 ? q.value.b.d : 1
  const cw = 240 / cols
  const ch = 240 / rows
  const out = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const inA = step.value >= 1 && r < q.value.a.n
      const inB = step.value >= 2 && c < q.value.b.n
      const fill = inA && inB ? '#10B981' : inA ? '#FDE68A' : inB ? '#93C5FD' : '#FFFFFF'
      out.push({ key: `${r}-${c}`, x: 10 + c * cw, y: 10 + r * ch, w: cw, h: ch, fill })
    }
  }
  return out
})

const divIntCells = computed(() => {
  const cols = q.value.a.d
  const rows = step.value >= 2 ? q.value.b : 1
  const cw = 300 / cols
  const ch = 72 / rows
  const out = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const filled = step.value >= 1 && c < q.value.a.n
      const fill = filled ? (step.value >= 2 && r === 0 ? '#10B981' : '#FDE68A') : '#FFFFFF'
      out.push({ key: `${r}-${c}`, x: 10 + c * cw, y: 18 + r * ch, w: cw, h: ch, fill })
    }
  }
  return out
})

const divFracCells = computed(() => {
  const totalParts = q.value.b.d
  const filledParts = Math.round((q.value.a.n / q.value.a.d) * totalParts)
  const cw = 300 / totalParts
  const colors = ['#34D399', '#60A5FA', '#FBBF24', '#F472B6', '#A78BFA', '#FB923C']
  return Array.from({ length: totalParts }, (_, i) => {
    const filled = step.value >= 1 && i < filledParts
    const fill = filled ? (step.value >= 2 ? colors[i % colors.length] : '#FDE68A') : '#FFFFFF'
    return { key: `d-${i}`, x: 10 + i * cw, y: 18, w: cw, h: 72, fill }
  })
})

function doStep1() {
  playClickSfx()
  step.value = 1
}

function doStep2() {
  playMagicMergeSound()
  step.value = 2
  stage.value = 'step2'
}

function resetQuestion() {
  q.value = generateFractionAreaQuestion(props.term)
  step.value = 0
  stage.value = 'step1'
  wrongOpt.value = null
  feedbackText.value = ''
  emit('update-teacher', `一起来用网格看懂 ${exprText.value}！`)
}

function answer(opt) {
  if (stage.value !== 'step2') return
  if (opt === q.value.ansStr) {
    stage.value = 'done'
    feedbackText.value = `🎉 答对啦！${q.value.formula} (+3⭐)`
    feedbackCls.value = 'text-emerald-600'
    emit('complete', { stars: 3, knowledgeKey: 'math_frac_area' })
  } else {
    wrongOpt.value = opt
    feedbackText.value = '💡 再对照绿色格子数量与总格数约分看看哦'
    feedbackCls.value = 'text-rose-500'
    emit('wrong', { knowledgeKey: 'math_frac_area' })
    setTimeoutSafe(() => { if (wrongOpt.value === opt) wrongOpt.value = null }, 600)
  }
}

watch([() => props.term, () => props.gradeNum, () => props.replayKey], () => resetQuestion(), { immediate: true })
</script>
