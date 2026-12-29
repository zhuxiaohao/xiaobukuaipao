<template>
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
    <!-- 左数位表舞台 (7 cols) -->
    <div class="lg:col-span-7 bg-gradient-to-b from-sky-50 via-white to-indigo-50/40 border-2 border-sky-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <span class="bg-white border-2 border-sky-200 rounded-2xl px-4 py-1.5 text-lg sm:text-xl font-extrabold text-sky-950 font-mono">
            {{ q.mode === 'mul_decimal' ? `${q.factorA} × ${q.factorB}` : `${q.base} ${q.opLabel}` }}
          </span>
          <span v-if="q.tierLabel" class="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-sky-50 text-sky-700 border border-sky-200">
            {{ q.tierLabel }}
          </span>
        </div>
        <span class="text-xs font-extrabold px-3 py-1 rounded-full border" :class="reachedTarget ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-amber-100 text-amber-800 border-amber-300'">
          当前移位：{{ movedSteps === 0 ? '未移动' : movedSteps > 0 ? `右移 ${movedSteps} 位` : `左移 ${Math.abs(movedSteps)} 位` }}
        </span>
      </div>

      <!-- 7 格十进制数位表 + 红点跳跃动画 -->
      <div class="bg-white border-2 border-sky-100 rounded-2xl p-2 sm:p-3 space-y-2">
        <div class="overflow-x-auto no-scrollbar pb-1">
          <div class="min-w-[336px] space-y-2">
            <div class="grid grid-cols-7 gap-1 w-full text-center">
              <div v-for="col in PLACE_COLS" :key="col.label" class="space-y-1.5">
                <div class="text-[11px] sm:text-xs leading-tight font-extrabold text-stone-500 px-0.5 whitespace-nowrap">{{ col.label }}</div>
                <div
                  class="h-11 sm:h-14 rounded-xl border-2 flex items-center justify-center text-base sm:text-2xl font-extrabold font-mono transition"
                  :class="col.isAutoZero ? 'border-dashed border-sky-300 bg-sky-50 text-sky-500' : col.digit !== '' ? 'border-sky-300 bg-sky-50/70 text-sky-950' : 'border-stone-200 bg-stone-50 text-stone-300'"
                >
                  {{ col.digit !== '' ? col.digit : '·' }}
                </div>
              </div>
            </div>
            <div class="relative h-6 w-full">
              <div
                class="absolute top-1 w-4 h-4 rounded-full bg-rose-500 border-2 border-white shadow-md"
                :style="{ left: `${dotPercent}%`, transform: 'translateX(-50%)', transition: 'left 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)' }"
                title="小数点"
              ></div>
            </div>
          </div>
        </div>
        <div class="text-center text-xs font-bold text-stone-500">
          当前数值：<span class="font-mono text-base font-extrabold text-sky-700">{{ currentValueStr }}</span>
        </div>
      </div>

      <!-- 左右移位按钮 -->
      <div class="flex flex-wrap justify-center gap-2">
        <button
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[48px] px-4 py-2 rounded-2xl bg-indigo-500 text-white font-extrabold text-sm shadow-xs"
          :disabled="stage !== 'step1'"
          @click="shiftDot(-1)"
        >
          ⬅️ 左移 1 位（÷10）
        </button>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[48px] px-4 py-2 rounded-2xl bg-amber-500 text-white font-extrabold text-sm shadow-xs"
          :disabled="stage !== 'step1'"
          @click="shiftDot(1)"
        >
          ➡️ 右移 1 位（×10）
        </button>
        <button
          v-if="stage === 'step1'"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[48px] px-3 py-2 rounded-2xl bg-stone-100 text-stone-600 font-extrabold text-xs"
          @click="movedSteps = 0"
        >
          复位
        </button>
      </div>
    </div>

    <!-- 右互动问答区 (5 cols) -->
    <div class="lg:col-span-5 bg-white border-2 border-sky-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      <div class="text-sm font-extrabold text-sky-900">
        {{ stage === 'step1' ? '第 1 步：点击按钮把小数点搬到正确位置' : stage === 'step2' ? '第 2 步：确认最终结果' : '🎉 移位通关！' }}
      </div>

      <div v-if="stage === 'step1'" class="bg-sky-50 border-2 border-sky-200 rounded-2xl p-4 text-center space-y-2">
        <div class="text-4xl">🎯</div>
        <div v-if="q.mode === 'mul_decimal'" class="text-xs sm:text-sm font-extrabold text-sky-900">
          先算整数积：{{ q.factorA * 10 }} × {{ q.factorB * 10 }} = <b>{{ q.base }}</b><br />
          两个因数各扩大 10 倍，积要 <b>÷ 100（左移 2 位）</b>！
        </div>
        <div v-else class="text-xs sm:text-sm font-extrabold text-sky-900">
          把 <b>{{ q.base }}</b> 的小数点按 <b>{{ q.opLabel }}</b> 移动，空位自动补 0！
        </div>
      </div>

      <div v-else-if="stage === 'step2'" class="grid grid-cols-2 gap-3">
        <button
          v-for="opt in q.options"
          :key="opt"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[56px] rounded-2xl border-2 text-lg sm:text-xl font-extrabold font-mono"
          :class="wrongOpt === opt ? 'bg-rose-100 border-rose-400 text-rose-700 animate-shake' : 'bg-sky-50 border-sky-200 text-sky-900 hover:bg-sky-100'"
          @click="answer(opt)"
        >
          {{ opt }}
        </button>
      </div>

      <div v-else class="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-5 text-center space-y-3">
        <div class="text-5xl">🏆</div>
        <div class="text-base font-extrabold text-emerald-800 font-mono">{{ q.formula }}</div>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-500 text-white font-extrabold text-sm shadow-sm"
          @click="resetQuestion"
        >
          🚀 再搬一次小数点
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
import { generateDecimalShiftQuestion, roundDec } from './labGenerators.js'
import { playClickSfx, playMagicMergeSound } from '../../utils/audio.js'

const props = defineProps({
  term: { type: String, default: 'g4_s2' },
  gradeNum: { type: Number, default: 4 },
  autoVoice: { type: Boolean, default: true },
  replayKey: { type: Number, default: 0 },
})
const emit = defineEmits(['update-teacher', 'complete', 'wrong'])

const q = ref(generateDecimalShiftQuestion(props.term))
const movedSteps = ref(0)
const stage = ref('step1')
const wrongOpt = ref(null)
const feedbackText = ref('')
const feedbackCls = ref('')

const currentValue = computed(() => roundDec(q.value.base * (10 ** movedSteps.value), 4))
const currentValueStr = computed(() => String(currentValue.value))
const reachedTarget = computed(() => movedSteps.value === q.value.shiftSteps)

const COL_NAMES = ['千位', '百位', '十位', '个位', '十分位', '百分位', '千分位']
const PLACE_COLS = computed(() => {
  const val = currentValue.value
  const [intPart, decPart = ''] = String(val).split('.')
  const intDigits = intPart.padStart(4, ' ').slice(-4).split('')
  const decDigits = decPart.padEnd(3, ' ').slice(0, 3).split('')
  const digits = [...intDigits, ...decDigits]
  return COL_NAMES.map((label, idx) => {
    const ch = digits[idx] === ' ' ? '' : digits[idx]
    const isAutoZero = ch === '0' && ((idx < 3 && movedSteps.value < 0) || (idx >= 4 && movedSteps.value > 0))
    return { label, digit: ch, isAutoZero }
  })
})

const dotPercent = computed(() => (4 / 7) * 100)

function shiftDot(delta) {
  if (stage.value !== 'step1') return
  const next = movedSteps.value + delta
  if (next < -3 || next > 3) return
  playClickSfx()
  movedSteps.value = next
  if (movedSteps.value === q.value.shiftSteps) {
    playMagicMergeSound()
    stage.value = 'step2'
    feedbackText.value = '✨ 移位到位啦！快确认正确答案吧！'
    feedbackCls.value = 'text-emerald-600'
    emit('update-teacher', `小数点移到位啦！快选出正确结果。`)
  } else {
    feedbackText.value = '继续移位，向目标位置前进！'
    feedbackCls.value = 'text-sky-600'
  }
}

function resetQuestion() {
  q.value = generateDecimalShiftQuestion(props.term)
  movedSteps.value = 0
  stage.value = 'step1'
  wrongOpt.value = null
  feedbackText.value = ''
  emit('update-teacher', q.value.mode === 'mul_decimal'
    ? `小数乘法先算整数积 ${q.value.base}，再把小数点向左移两位！`
    : `把 ${q.value.base} 做 ${q.value.opLabel}，点击按钮移动小数点吧！`)
}

function answer(opt) {
  if (stage.value !== 'step2') return
  if (opt === q.value.answer) {
    stage.value = 'done'
    feedbackText.value = `🎉 答对啦！${q.value.formula} (+3⭐)`
    feedbackCls.value = 'text-emerald-600'
    emit('complete', { stars: 3, knowledgeKey: 'math_decimal_shift' })
  } else {
    wrongOpt.value = opt
    feedbackText.value = '💡 再看看数位表上的当前数值哦'
    feedbackCls.value = 'text-rose-500'
    emit('wrong', { knowledgeKey: 'math_decimal_shift' })
    setTimeoutSafe(() => { if (wrongOpt.value === opt) wrongOpt.value = null }, 600)
  }
}

watch([() => props.term, () => props.gradeNum, () => props.replayKey], () => resetQuestion(), { immediate: true })
</script>
