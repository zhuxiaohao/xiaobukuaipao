<template>
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
    <!-- 左披萨操作舞台 (7 cols) -->
    <div class="lg:col-span-7 bg-gradient-to-b from-orange-50 via-white to-amber-50/40 border-4 border-orange-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="bg-white border-2 border-orange-200 rounded-2xl px-4 py-1.5 text-base sm:text-lg font-extrabold text-orange-950">
          {{ modeLabel }}
        </span>
        <span class="text-xs font-extrabold px-3 py-1 rounded-full border bg-amber-100 text-amber-800 border-amber-300">
          {{ q.mode === 'equiv' ? `${q.left.n}/${q.left.d} = ?/${q.targetDen}` : q.mode === 'compare' ? `${q.left.n}/${q.left.d} ○ ${q.right.n}/${q.right.d}` : `${q.left.n}/${q.left.d} + ${q.right.n}/${q.right.d} = ?` }}
        </span>
      </div>

      <!-- 双披萨 SVG -->
      <div class="grid grid-cols-2 gap-3 items-center bg-white border-2 border-orange-100 rounded-2xl p-3">
        <!-- 左披萨 -->
        <div class="text-center space-y-1.5">
          <svg viewBox="0 0 160 160" class="w-full max-w-[160px] mx-auto block" aria-label="左盘披萨">
            <circle cx="80" cy="80" r="68" fill="#FEF3C7" stroke="#D97706" stroke-width="6" />
            <g v-for="(s, idx) in leftSlices" :key="'ls-' + idx">
              <path
                :d="s.d"
                :fill="s.filled ? '#FB7185' : '#FFFBEB'"
                stroke="#B45309"
                stroke-width="2"
                class="transition-colors duration-200"
              />
            </g>
            <circle cx="80" cy="80" r="5" fill="#92400E" />
          </svg>
          <div class="text-sm font-extrabold text-orange-900">
            {{ q.mode === 'add' && unified ? `${(q.left.n * q.commonD) / q.left.d} / ${q.commonD}` : `${q.left.n} / ${q.left.d}` }}
            <span v-if="q.mode === 'add' && merged" class="text-emerald-600 ml-1">→ {{ q.sumNum }} / {{ q.commonD }}</span>
          </div>
        </div>

        <!-- 右披萨（可交互） -->
        <div class="text-center space-y-1.5">
          <svg viewBox="0 0 160 160" class="w-full max-w-[160px] mx-auto block" aria-label="右盘披萨">
            <circle cx="80" cy="80" r="68" fill="#FEF3C7" stroke="#D97706" stroke-width="6" />
            <g v-for="(s, idx) in rightSlices" :key="'rs-' + idx">
              <path
                :d="s.d"
                :fill="s.filled ? '#38BDF8' : '#FFFBEB'"
                stroke="#B45309"
                stroke-width="2"
                class="transition-colors duration-200"
                :class="q.mode === 'equiv' && stage === 'step1' ? 'cursor-pointer hover:opacity-85' : ''"
                @click="toggleRightSlice(idx)"
              />
            </g>
            <circle cx="80" cy="80" r="5" fill="#92400E" />
          </svg>
          <div class="text-sm font-extrabold text-sky-900">
            <template v-if="q.mode === 'equiv'">{{ rightFilledSet.size }} / {{ rightDen }}</template>
            <template v-else-if="q.mode === 'compare'">{{ q.right.n }} / {{ q.right.d }}</template>
            <template v-else>{{ merged ? `0 / ${q.commonD}` : unified ? `${(q.right.n * q.commonD) / q.right.d} / ${q.commonD}` : `${q.right.n} / ${q.right.d}` }}</template>
          </div>
        </div>
      </div>

      <!-- 模式专属操作按钮 -->
      <div v-if="q.mode === 'equiv'" class="flex flex-wrap justify-center gap-2">
        <button
          v-for="den in q.cutChoices"
          :key="den"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[44px] px-3.5 py-2 rounded-xl border-2 text-xs sm:text-sm font-extrabold transition"
          :class="rightDen === den ? 'bg-orange-500 text-white border-orange-600' : 'bg-white text-orange-800 border-orange-200'"
          :disabled="stage !== 'step1'"
          @click="cutRightPizza(den)"
        >
          🔪 切 {{ den }} 份
        </button>
      </div>
      <div v-else-if="q.mode === 'add'" class="flex flex-wrap justify-center gap-2">
        <button
          v-if="!unified"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[48px] px-5 py-2 rounded-2xl bg-indigo-500 text-white font-extrabold text-sm shadow-xs"
          @click="unifyPizzas"
        >
          🔪 通分切刀（统一切成 {{ q.commonD }} 份）
        </button>
        <button
          v-else-if="!merged"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[48px] px-5 py-2 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm shadow-xs"
          @click="mergePizzas"
        >
          ➡️ 把右盘拼到左盘相加
        </button>
        <span v-else class="text-xs font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full">
          ✅ 合并完成！左盘现在有 {{ q.sumNum }} / {{ q.commonD }} 块
        </span>
      </div>
      <div v-else class="text-center text-xs font-bold text-stone-500">
        仔细对比两张同大小披萨涂色面积的大小吧！
      </div>
    </div>

    <!-- 右互动问答区 (5 cols) -->
    <div class="lg:col-span-5 bg-white border-4 border-amber-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      <div class="text-sm font-extrabold text-amber-900">
        {{ stage === 'done' ? '🎉 分数挑战通关！' : q.mode === 'equiv' ? `把右盘切成 ${q.targetDen} 份并涂满相等大小` : q.mode === 'compare' ? '选出正确的比较符号' : '选择合并后的正确分数' }}
      </div>

      <template v-if="stage !== 'done'">
        <div v-if="q.mode === 'equiv'" class="space-y-3">
          <div class="bg-amber-50 border-2 border-amber-200 rounded-2xl p-3.5 text-center text-xs sm:text-sm font-bold text-amber-900">
            先点击「切 {{ q.targetDen }} 份」，再点右盘披萨扇形上色，让它和左盘 <b>{{ q.left.n }}/{{ q.left.d }}</b> 一样大！
          </div>
          <button
            type="button"
            class="btn-bounce tablet-touch-btn w-full min-h-[48px] rounded-2xl bg-emerald-500 text-white font-extrabold text-sm shadow-xs"
            @click="checkEquiv"
          >
            ✓ 检查是否一样大
          </button>
        </div>

        <div v-else-if="q.mode === 'compare'" class="grid grid-cols-3 gap-2.5">
          <button
            v-for="sign in ['>', '=', '<']"
            :key="sign"
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[60px] rounded-2xl border-2 text-3xl font-black transition"
            :class="wrongOpt === sign ? 'bg-rose-100 border-rose-400 text-rose-700 animate-shake' : 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100'"
            @click="answerCompare(sign)"
          >
            {{ sign }}
          </button>
        </div>

        <div v-else-if="q.mode === 'add'" class="space-y-3">
          <div v-if="!merged" class="bg-indigo-50 border-2 border-indigo-200 rounded-2xl p-3.5 text-center text-xs sm:text-sm font-bold text-indigo-900">
            {{ !unified ? '先点击左边「通分切刀」，把两个披萨切成相同大小！' : '再点击「把右盘拼到左盘相加」解锁选项！' }}
          </div>
          <div v-else class="grid grid-cols-2 gap-2.5">
            <button
              v-for="opt in q.options"
              :key="opt"
              type="button"
              class="btn-bounce tablet-touch-btn min-h-[52px] rounded-2xl border-2 text-lg font-extrabold font-mono"
              :class="wrongOpt === opt ? 'bg-rose-100 border-rose-400 text-rose-700 animate-shake' : 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100'"
              @click="answerAdd(opt)"
            >
              {{ opt }}
            </button>
          </div>
        </div>
      </template>

      <div v-else class="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-5 text-center space-y-3">
        <div class="text-5xl">🍕</div>
        <div class="text-base font-extrabold text-emerald-800">{{ doneSummary }}</div>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 text-white font-extrabold text-sm shadow-sm"
          @click="resetQuestion"
        >
          🚀 再切一张新披萨
        </button>
      </div>

      <div class="min-h-[24px] text-center text-sm font-extrabold" :class="feedbackCls">{{ feedbackText }}</div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { generatePizzaFractionQuestion } from './labGenerators.js'
import { playClickSfx, playMagicMergeSound } from '../../utils/audio.js'

const props = defineProps({
  gradeNum: { type: Number, default: 3 },
  autoVoice: { type: Boolean, default: true },
  replayKey: { type: Number, default: 0 },
})
const emit = defineEmits(['update-teacher', 'complete', 'wrong'])

const q = ref(generatePizzaFractionQuestion(props.gradeNum))
const rightDen = ref(4)
const rightFilledSet = ref(new Set())
const unified = ref(false)
const merged = ref(false)
const stage = ref('step1')
const wrongOpt = ref(null)
const feedbackText = ref('')
const feedbackCls = ref('')

const modeLabel = computed(() =>
  q.value.mode === 'equiv' ? '🍕 等值切分关' : q.value.mode === 'compare' ? '⚖️ 分数比大小关' : '➕ 分数拼盘加法关',
)

const doneSummary = computed(() => {
  if (q.value.mode === 'equiv') return `${q.value.left.n}/${q.value.left.d} = ${q.value.targetNum}/${q.value.targetDen}，面积完全相等！`
  if (q.value.mode === 'compare') return `${q.value.left.n}/${q.value.left.d} ${q.value.sign} ${q.value.right.n}/${q.value.right.d}！`
  return `${q.value.left.n}/${q.value.left.d} + ${q.value.right.n}/${q.value.right.d} = ${q.value.sumNum}/${q.value.commonD}！`
})

function slicePath(cx, cy, r, idx, total) {
  const startAngle = -Math.PI / 2 + (idx * 2 * Math.PI) / total
  const endAngle = -Math.PI / 2 + ((idx + 1) * 2 * Math.PI) / total
  const x1 = cx + r * Math.cos(startAngle)
  const y1 = cy + r * Math.sin(startAngle)
  const x2 = cx + r * Math.cos(endAngle)
  const y2 = cy + r * Math.sin(endAngle)
  const large = total === 1 ? 1 : 0
  return `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`
}

const leftSlices = computed(() => {
  if (q.value.mode === 'add' && unified.value) {
    const den = q.value.commonD
    const filled = merged.value ? q.value.sumNum : (q.value.left.n * den) / q.value.left.d
    return Array.from({ length: den }, (_, i) => ({ d: slicePath(80, 80, 62, i, den), filled: i < filled }))
  }
  return Array.from({ length: q.value.left.d }, (_, i) => ({ d: slicePath(80, 80, 62, i, q.value.left.d), filled: i < q.value.left.n }))
})

const rightSlices = computed(() => {
  if (q.value.mode === 'equiv') {
    return Array.from({ length: rightDen.value }, (_, i) => ({
      d: slicePath(80, 80, 62, i, rightDen.value),
      filled: rightFilledSet.value.has(i),
    }))
  }
  if (q.value.mode === 'add' && unified.value) {
    const den = q.value.commonD
    const filled = merged.value ? 0 : (q.value.right.n * den) / q.value.right.d
    return Array.from({ length: den }, (_, i) => ({ d: slicePath(80, 80, 62, i, den), filled: i < filled }))
  }
  return Array.from({ length: q.value.right.d }, (_, i) => ({ d: slicePath(80, 80, 62, i, q.value.right.d), filled: i < q.value.right.n }))
})

function resetQuestion() {
  q.value = generatePizzaFractionQuestion(props.gradeNum)
  rightDen.value = 2
  rightFilledSet.value = new Set()
  unified.value = false
  merged.value = false
  stage.value = 'step1'
  wrongOpt.value = null
  feedbackText.value = ''
  if (q.value.mode === 'equiv') {
    emit('update-teacher', `左盘涂了 ${q.value.left.d} 分之 ${q.value.left.n}，请把右盘切成 ${q.value.targetDen} 份，并点涂一样大的面积！`)
  } else if (q.value.mode === 'compare') {
    emit('update-teacher', `看一看 ${q.value.left.d} 分之 ${q.value.left.n} 和 ${q.value.right.d} 分之 ${q.value.right.n} 哪一块披萨更大？`)
  } else {
    emit('update-teacher', `分母不同不能直接加！先点通分切刀，统一切成 ${q.value.commonD} 份再合并！`)
  }
}

function cutRightPizza(den) {
  playClickSfx()
  rightDen.value = den
  rightFilledSet.value = new Set()
}

function toggleRightSlice(idx) {
  if (q.value.mode !== 'equiv' || stage.value !== 'step1') return
  playClickSfx()
  const next = new Set(rightFilledSet.value)
  if (next.has(idx)) next.delete(idx)
  else next.add(idx)
  rightFilledSet.value = next
}

function checkEquiv() {
  if (q.value.mode !== 'equiv' || stage.value !== 'step1') return
  const count = rightFilledSet.value.size
  if (rightDen.value === q.value.targetDen && count === q.value.targetNum) {
    playMagicMergeSound()
    stage.value = 'done'
    feedbackText.value = `🎉 等值成功！${q.value.left.n}/${q.value.left.d} = ${count}/${rightDen.value} (+3⭐)`
    feedbackCls.value = 'text-emerald-600'
    emit('update-teacher', `太棒了！${q.value.left.d} 分之 ${q.value.left.n} 就等于 ${rightDen.value} 分之 ${count}！`)
    emit('complete', { stars: 3, knowledgeKey: 'math_pizza_frac' })
  } else if (rightDen.value !== q.value.targetDen) {
    feedbackText.value = `💡 先把右盘切成 ${q.value.targetDen} 份哦！`
    feedbackCls.value = 'text-amber-600'
  } else {
    feedbackText.value = `💡 份数切对了！再检查一下涂了几份才和左盘面积相等`
    feedbackCls.value = 'text-rose-500'
    emit('wrong', { knowledgeKey: 'math_pizza_frac', question: `${q.value.left.n}/${q.value.left.d} = ?/${q.value.targetDen}`, answer: `${q.value.targetNum}/${q.value.targetDen}` })
  }
}

function answerCompare(sign) {
  if (sign === q.value.sign) {
    stage.value = 'done'
    feedbackText.value = `🎉 比较正确！${q.value.left.n}/${q.value.left.d} ${sign} ${q.value.right.n}/${q.value.right.d} (+3⭐)`
    feedbackCls.value = 'text-emerald-600'
    emit('update-teacher', `答对啦！看披萨涂色面积一目了然！`)
    emit('complete', { stars: 3, knowledgeKey: 'math_pizza_frac' })
  } else {
    wrongOpt.value = sign
    feedbackText.value = '💡 再仔细对比左右两盘涂色大小哦'
    feedbackCls.value = 'text-rose-500'
    emit('wrong', { knowledgeKey: 'math_pizza_frac', question: `${q.value.left.n}/${q.value.left.d} vs ${q.value.right.n}/${q.value.right.d}`, answer: q.value.sign })
    setTimeout(() => { if (wrongOpt.value === sign) wrongOpt.value = null }, 600)
  }
}

function unifyPizzas() {
  playMagicMergeSound()
  unified.value = true
  emit('update-teacher', `切好啦！现在两边每小块一样大了，快把右盘合并到左盘！`)
}

function mergePizzas() {
  playMagicMergeSound()
  merged.value = true
  emit('update-teacher', `合并成功！左盘一共有 ${q.value.commonD} 分之 ${q.value.sumNum}！快选出正确答案。`)
}

function answerAdd(opt) {
  const expected = `${q.value.sumNum}/${q.value.commonD}`
  if (opt === expected) {
    stage.value = 'done'
    feedbackText.value = `🎉 答对啦！结果是 ${expected} (+3⭐)`
    feedbackCls.value = 'text-emerald-600'
    emit('update-teacher', `太厉害了！通分后分子相加就能得到 ${q.value.commonD} 分之 ${q.value.sumNum}！`)
    emit('complete', { stars: 3, knowledgeKey: 'math_pizza_frac' })
  } else {
    wrongOpt.value = opt
    feedbackText.value = '💡 数数左盘合并后一共有几块涂色、总共有几块哦'
    feedbackCls.value = 'text-rose-500'
    emit('wrong', { knowledgeKey: 'math_pizza_frac', question: `${q.value.left.n}/${q.value.left.d} + ${q.value.right.n}/${q.value.right.d}`, answer: expected })
    setTimeout(() => { if (wrongOpt.value === opt) wrongOpt.value = null }, 600)
  }
}

watch(() => props.replayKey, () => resetQuestion())
watch(() => props.gradeNum, () => resetQuestion(), { immediate: true })
</script>
