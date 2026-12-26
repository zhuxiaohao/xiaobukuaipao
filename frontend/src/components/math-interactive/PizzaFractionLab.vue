<template>
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
    <!-- 左披萨操作舞台 (7 cols) -->
    <div class="lg:col-span-7 bg-gradient-to-b from-orange-50 via-white to-amber-50/40 border-4 border-orange-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <span class="bg-white border-2 border-orange-200 rounded-2xl px-4 py-1.5 text-base sm:text-lg font-extrabold text-orange-950">
            {{ modeLabel }}
          </span>
          <span v-if="q.tierLabel" class="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
            {{ q.tierLabel }}
          </span>
        </div>
        <span class="text-xs font-extrabold px-3 py-1 rounded-full border bg-amber-100 text-amber-800 border-amber-300 font-mono">
          {{ headerExpr }}
        </span>
      </div>

      <!-- 双披萨 / 100 格百分比条 -->
      <div class="grid gap-3 items-center bg-white border-2 border-orange-100 rounded-2xl p-3" :class="q.mode === 'reduce' ? 'grid-cols-1' : 'grid-cols-2'">
        <div class="text-center space-y-1.5">
          <svg viewBox="0 0 160 160" class="w-full max-w-[160px] mx-auto block" aria-label="左盘披萨">
            <circle cx="80" cy="80" r="68" fill="#FEF3C7" stroke="#D97706" stroke-width="6" />
            <g v-for="(s, idx) in leftSlices" :key="'ls-' + idx">
              <path :d="s.d" :fill="s.filled ? '#FB7185' : '#FFFBEB'" stroke="#B45309" stroke-width="2" class="transition-colors duration-200" />
            </g>
            <circle cx="80" cy="80" r="5" fill="#92400E" />
          </svg>
          <div class="text-sm font-extrabold text-orange-900">
            {{ leftCaption }}
          </div>
        </div>

        <div v-if="q.mode === 'convert'" class="space-y-2 text-center">
          <div class="grid grid-cols-10 gap-0.5 bg-stone-100 p-1.5 rounded-xl max-w-[180px] mx-auto">
            <div
              v-for="i in 100"
              :key="i"
              class="aspect-square rounded-[2px] transition-colors"
              :class="i <= Math.round(q.pct) ? 'bg-amber-400' : 'bg-white'"
            ></div>
          </div>
          <div class="text-xs font-extrabold text-amber-800">100 格对照：{{ q.askPct ? '? %' : '小数 ?' }}</div>
        </div>

        <div v-else-if="q.mode !== 'reduce'" class="text-center space-y-1.5">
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
          <div class="text-sm font-extrabold text-sky-900">{{ rightCaption }}</div>
        </div>
      </div>

      <!-- 操作按钮 -->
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
      <div v-else-if="q.mode === 'add' || q.mode === 'sub'" class="flex flex-wrap justify-center gap-2">
        <button v-if="!unified" type="button" class="btn-bounce tablet-touch-btn min-h-[48px] px-5 py-2 rounded-2xl bg-indigo-500 text-white font-extrabold text-sm shadow-xs" @click="unifyPizzas">
          🔪 通分切刀（统一切成 {{ q.commonD }} 份）
        </button>
        <button v-else-if="!merged" type="button" class="btn-bounce tablet-touch-btn min-h-[48px] px-5 py-2 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm shadow-xs" @click="mergePizzas">
          {{ q.mode === 'add' ? '➡️ 把右盘拼到左盘相加' : '➖ 从左盘拿走右盘块数' }}
        </button>
        <span v-else class="text-xs font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full">
          ✅ 完成！左盘现在有 {{ q.mode === 'add' ? q.sumNum : q.diffNum }} / {{ q.commonD }}
        </span>
      </div>
      <div v-else-if="q.mode === 'reduce'" class="text-center text-xs font-bold text-stone-500">
        观察分子与分母的最大公因数，把披萨合并成最简分数！
      </div>
    </div>

    <!-- 右互动问答区 (5 cols) -->
    <div class="lg:col-span-5 bg-white border-4 border-amber-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      <div class="text-sm font-extrabold text-amber-900">{{ panelTitle }}</div>

      <template v-if="stage !== 'done'">
        <div v-if="q.mode === 'equiv'" class="space-y-3">
          <div class="bg-amber-50 border-2 border-amber-200 rounded-2xl p-3.5 text-center text-xs sm:text-sm font-bold text-amber-900">
            先点击「切 {{ q.targetDen }} 份」，再点右盘披萨扇形上色，让它和左盘 <b>{{ q.left.n }}/{{ q.left.d }}</b> 一样大！
          </div>
          <button type="button" class="btn-bounce tablet-touch-btn w-full min-h-[48px] rounded-2xl bg-emerald-500 text-white font-extrabold text-sm shadow-xs" @click="checkEquiv">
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

        <div v-else-if="(q.mode === 'add' || q.mode === 'sub') && !merged" class="bg-indigo-50 border-2 border-indigo-200 rounded-2xl p-3.5 text-center text-xs sm:text-sm font-bold text-indigo-900">
          {{ !unified ? '先点击左边「通分切刀」，把两个披萨切成相同大小！' : '再点击左边按钮完成合并/相减！' }}
        </div>

        <div v-else class="grid grid-cols-2 gap-2.5">
          <button
            v-for="opt in q.options"
            :key="opt"
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[52px] rounded-2xl border-2 text-lg font-extrabold font-mono"
            :class="wrongOpt === opt ? 'bg-rose-100 border-rose-400 text-rose-700 animate-shake' : 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100'"
            @click="answerChoice(opt)"
          >
            {{ opt }}
          </button>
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
import { useManagedTimers } from '../../composables/useManagedTimers.js'

const { setTimeoutSafe } = useManagedTimers()
import { generatePizzaFractionQuestion } from './labGenerators.js'
import { playClickSfx, playMagicMergeSound } from '../../utils/audio.js'

const props = defineProps({
  term: { type: String, default: 'g3_s1' },
  gradeNum: { type: Number, default: 3 },
  autoVoice: { type: Boolean, default: true },
  replayKey: { type: Number, default: 0 },
})
const emit = defineEmits(['update-teacher', 'complete', 'wrong'])

const q = ref(generatePizzaFractionQuestion(props.term))
const rightDen = ref(4)
const rightFilledSet = ref(new Set())
const unified = ref(false)
const merged = ref(false)
const stage = ref('step1')
const wrongOpt = ref(null)
const feedbackText = ref('')
const feedbackCls = ref('')

const modeLabel = computed(() => {
  if (q.value.mode === 'equiv') return '🍕 等值切分关'
  if (q.value.mode === 'compare') return '⚖️ 分数比大小关'
  if (q.value.mode === 'add') return '➕ 分数拼盘加法关'
  if (q.value.mode === 'sub') return '➖ 异分母减法关'
  if (q.value.mode === 'reduce') return '✂️ 最简分数约分关'
  return '💯 分小百互化关'
})

const headerExpr = computed(() => {
  if (q.value.mode === 'equiv') return `${q.value.left.n}/${q.value.left.d} = ?/${q.value.targetDen}`
  if (q.value.mode === 'compare') return `${q.value.left.n}/${q.value.left.d} ○ ${q.value.right.n}/${q.value.right.d}`
  if (q.value.mode === 'add') return `${q.value.left.n}/${q.value.left.d} + ${q.value.right.n}/${q.value.right.d} = ?`
  if (q.value.mode === 'sub') return `${q.value.left.n}/${q.value.left.d} − ${q.value.right.n}/${q.value.right.d} = ?`
  if (q.value.mode === 'reduce') return `${q.value.left.n}/${q.value.left.d} = ?（最简）`
  return `${q.value.left.n}/${q.value.left.d} = ${q.value.askPct ? '?%' : '小数?'}`
})

const leftCaption = computed(() => {
  if ((q.value.mode === 'add' || q.value.mode === 'sub') && unified.value) {
    const den = q.value.commonD
    const num = merged.value ? (q.value.mode === 'add' ? q.value.sumNum : q.value.diffNum) : (q.value.left.n * den) / q.value.left.d
    return `${num} / ${den}`
  }
  return `${q.value.left.n} / ${q.value.left.d}`
})

const rightCaption = computed(() => {
  if (q.value.mode === 'equiv') return `${rightFilledSet.value.size} / ${rightDen.value}`
  if (q.value.mode === 'compare') return `${q.value.right.n} / ${q.value.right.d}`
  if (merged.value) return `0 / ${q.value.commonD}`
  if (unified.value) return `${(q.value.right.n * q.value.commonD) / q.value.right.d} / ${q.value.commonD}`
  return `${q.value.right.n} / ${q.value.right.d}`
})

const panelTitle = computed(() => {
  if (stage.value === 'done') return '🎉 分数挑战通关！'
  if (q.value.mode === 'equiv') return `把右盘切成 ${q.value.targetDen} 份并涂满相等大小`
  if (q.value.mode === 'compare') return '选出正确的比较符号'
  if (q.value.mode === 'reduce') return '约分后的最简分数是？'
  if (q.value.mode === 'convert') return q.value.askPct ? '选出对应的百分数' : '选出对应的小数'
  return '选出计算结果'
})

const expectedAnswerStr = computed(() => {
  if (q.value.mode === 'add') return `${q.value.sumNum}/${q.value.commonD}`
  if (q.value.mode === 'sub') return `${q.value.diffNum}/${q.value.commonD}`
  return q.value.ansStr || ''
})

const doneSummary = computed(() => {
  if (q.value.mode === 'equiv') return `${q.value.left.n}/${q.value.left.d} = ${q.value.targetNum}/${q.value.targetDen}，面积完全相等！`
  if (q.value.mode === 'compare') return `${q.value.left.n}/${q.value.left.d} ${q.value.sign} ${q.value.right.n}/${q.value.right.d}！`
  return `答对啦！答案是 ${expectedAnswerStr.value}`
})

function slicePath(cx, cy, r, idx, total) {
  const startAngle = -Math.PI / 2 + (idx * 2 * Math.PI) / total
  const endAngle = -Math.PI / 2 + ((idx + 1) * 2 * Math.PI) / total
  const x1 = cx + r * Math.cos(startAngle)
  const y1 = cy + r * Math.sin(startAngle)
  const x2 = cx + r * Math.cos(endAngle)
  const y2 = cy + r * Math.sin(endAngle)
  return `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${total === 1 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`
}

const leftSlices = computed(() => {
  if ((q.value.mode === 'add' || q.value.mode === 'sub') && unified.value) {
    const den = q.value.commonD
    const filled = merged.value ? (q.value.mode === 'add' ? q.value.sumNum : q.value.diffNum) : (q.value.left.n * den) / q.value.left.d
    return Array.from({ length: den }, (_, i) => ({ d: slicePath(80, 80, 62, i, den), filled: i < filled }))
  }
  return Array.from({ length: q.value.left.d }, (_, i) => ({ d: slicePath(80, 80, 62, i, q.value.left.d), filled: i < q.value.left.n }))
})

const rightSlices = computed(() => {
  if (q.value.mode === 'equiv') {
    return Array.from({ length: rightDen.value }, (_, i) => ({ d: slicePath(80, 80, 62, i, rightDen.value), filled: rightFilledSet.value.has(i) }))
  }
  if ((q.value.mode === 'add' || q.value.mode === 'sub') && unified.value) {
    const den = q.value.commonD
    const filled = merged.value ? 0 : (q.value.right.n * den) / q.value.right.d
    return Array.from({ length: den }, (_, i) => ({ d: slicePath(80, 80, 62, i, den), filled: i < filled }))
  }
  return Array.from({ length: q.value.right.d }, (_, i) => ({ d: slicePath(80, 80, 62, i, q.value.right.d), filled: i < q.value.right.n }))
})

function resetQuestion() {
  q.value = generatePizzaFractionQuestion(props.term)
  rightDen.value = 2
  rightFilledSet.value = new Set()
  unified.value = false
  merged.value = false
  stage.value = 'step1'
  wrongOpt.value = null
  feedbackText.value = ''
  emit('update-teacher', `开始「${modeLabel.value}」，看图观察 ${headerExpr.value}！`)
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
  const count = rightFilledSet.value.size
  if (rightDen.value === q.value.targetDen && count === q.value.targetNum) {
    playMagicMergeSound()
    stage.value = 'done'
    feedbackText.value = `🎉 等值成功！${q.value.left.n}/${q.value.left.d} = ${count}/${rightDen.value} (+3⭐)`
    feedbackCls.value = 'text-emerald-600'
    emit('complete', { stars: 3, knowledgeKey: 'math_pizza_frac' })
  } else {
    feedbackText.value = rightDen.value !== q.value.targetDen ? `💡 先把右盘切成 ${q.value.targetDen} 份哦！` : '💡 检查一下涂了几份才和左盘面积相等'
    feedbackCls.value = 'text-rose-500'
    emit('wrong', { knowledgeKey: 'math_pizza_frac' })
  }
}

function answerCompare(sign) {
  if (sign === q.value.sign) {
    stage.value = 'done'
    feedbackText.value = `🎉 比较正确！(+3⭐)`
    feedbackCls.value = 'text-emerald-600'
    emit('complete', { stars: 3, knowledgeKey: 'math_pizza_frac' })
  } else {
    wrongOpt.value = sign
    feedbackText.value = '💡 再对比一下左右两盘涂色面积哦'
    feedbackCls.value = 'text-rose-500'
    emit('wrong', { knowledgeKey: 'math_pizza_frac' })
    setTimeoutSafe(() => { if (wrongOpt.value === sign) wrongOpt.value = null }, 600)
  }
}

function unifyPizzas() {
  playMagicMergeSound()
  unified.value = true
}

function mergePizzas() {
  playMagicMergeSound()
  merged.value = true
}

function answerChoice(opt) {
  if (opt === expectedAnswerStr.value) {
    stage.value = 'done'
    feedbackText.value = `🎉 答对啦！结果是 ${expectedAnswerStr.value} (+3⭐)`
    feedbackCls.value = 'text-emerald-600'
    emit('complete', { stars: 3, knowledgeKey: 'math_pizza_frac' })
  } else {
    wrongOpt.value = opt
    feedbackText.value = '💡 再数数分数占比或约分一次哦'
    feedbackCls.value = 'text-rose-500'
    emit('wrong', { knowledgeKey: 'math_pizza_frac' })
    setTimeoutSafe(() => { if (wrongOpt.value === opt) wrongOpt.value = null }, 600)
  }
}

watch([() => props.term, () => props.gradeNum, () => props.replayKey], () => resetQuestion(), { immediate: true })
</script>
