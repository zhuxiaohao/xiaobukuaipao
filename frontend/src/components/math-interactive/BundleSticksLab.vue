<template>
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
    <!-- 左操作台：十位捆与个位散棒 (7 cols) -->
    <div class="lg:col-span-7 bg-gradient-to-b from-amber-50 via-white to-orange-50/40 border-2 border-amber-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="bg-white border-2 border-amber-200 rounded-2xl px-4 py-1.5 text-xl sm:text-2xl font-extrabold text-amber-950 tabular-nums">
          {{ q.a }} {{ q.mode === 'add' ? '+' : '-' }} {{ q.b }} = <span class="text-orange-600">{{ stage === 'done' ? q.ans : '?' }}</span>
        </span>
        <span class="text-xs font-extrabold px-3 py-1 rounded-full border bg-amber-100 text-amber-800 border-amber-300">
          {{ q.mode === 'add' ? '满十进一' : '退一当十' }}
        </span>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
        <!-- 十位区 -->
        <div class="sm:col-span-5 bg-sky-50/70 border-2 border-sky-200 rounded-2xl p-3 space-y-2">
          <div class="text-xs font-extrabold text-sky-800 flex justify-between">
            <span>十位（每捆 10 根）</span>
            <span class="tabular-nums">{{ displayTens }} 捆</span>
          </div>
          <div class="flex flex-wrap gap-2 min-h-[76px] items-center justify-center">
            <div
              v-for="n in displayTens"
              :key="'ten-' + n"
              class="w-9 h-14 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 border-2 border-amber-700 flex flex-col items-center justify-center shadow-2xs relative"
            >
              <span class="w-full h-1.5 bg-orange-500 absolute top-1/2 -translate-y-1/2"></span>
              <span class="text-[11px] font-black text-amber-950 -mt-5">10</span>
            </div>
          </div>
        </div>

        <!-- 个位区 -->
        <div class="sm:col-span-4 bg-orange-50/60 border-2 border-orange-200 rounded-2xl p-3 space-y-2">
          <div class="text-xs font-extrabold text-orange-800 flex justify-between">
            <span>个位（散装）</span>
            <span class="tabular-nums">{{ displayOnes }} 根</span>
          </div>
          <div class="flex flex-wrap gap-1.5 min-h-[76px] items-end justify-center">
            <span
              v-for="n in displayOnes"
              :key="'one-' + n"
              class="w-2.5 h-10 rounded-full bg-amber-400 border border-amber-700 transition-[opacity,background-color,border-color]"
              :class="q.mode === 'add' && !bundled && n <= 10 ? 'ring-2 ring-orange-400 animate-pulse' : q.mode === 'sub' && unbundled && n > displayOnes - q.b1 ? 'opacity-30 line-through bg-stone-300' : ''"
            ></span>
          </div>
        </div>

        <!-- 同步竖式草稿 -->
        <div class="sm:col-span-3 bg-white border-2 border-stone-200 rounded-2xl p-3 flex flex-col items-center justify-center font-mono text-xl font-black text-stone-800">
          <div class="w-16 relative text-right leading-7">
            <span v-if="q.mode === 'sub' && unbundled" class="absolute -top-2 left-3 text-xs text-orange-600">•</span>
            <div>{{ q.a }}</div>
            <div>{{ q.mode === 'add' ? '+' : '-' }}{{ q.b }}</div>
            <div class="border-t-2 border-stone-700 mt-0.5 pt-0.5 relative">
              <span v-if="q.mode === 'add' && bundled" class="absolute -top-3.5 left-1 text-[11px] text-orange-600 font-extrabold">1</span>
              <span class="text-orange-600">{{ stage === 'done' ? q.ans : '??' }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 核心操作按钮 -->
      <div class="flex justify-center">
        <button
          v-if="q.mode === 'add' && !bundled"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[50px] px-5 py-2.5 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 text-white font-extrabold text-sm shadow-sm"
          @click="doBundleTen"
        >
          🪄 把 10 根捆成 1 捆十（满十进一）
        </button>
        <button
          v-else-if="q.mode === 'sub' && !unbundled"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[50px] px-5 py-2.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-500 text-white font-extrabold text-sm shadow-sm"
          @click="doUnbundleTen"
        >
          ✂️ 拆开十位 1 捆（变 10 根）
        </button>
        <span v-else class="text-xs font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full">
          {{ q.mode === 'add' ? '✅ 已进位！十位多了 1 捆' : `✅ 已借位！个位变成 ${q.a1 + 10} 根，减 ${q.b1} 剩 ${q.a1 + 10 - q.b1} 根` }}
        </span>
      </div>
    </div>

    <!-- 右互动问答区 (5 cols) -->
    <div class="lg:col-span-5 bg-white border-2 border-orange-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      <div class="text-sm font-extrabold text-orange-900">
        {{ stage === 'step1' ? '第 1 步：操作小棒进/退位' : stage === 'step2' ? `第 2 步：${q.a} ${q.mode === 'add' ? '+' : '-'} ${q.b} 等于几？` : '🎉 竖式算理通关！' }}
      </div>

      <div v-if="stage === 'step1'" class="bg-amber-50 border-2 border-amber-200 rounded-2xl p-4 text-center space-y-2">
        <div class="text-4xl">🥢</div>
        <div v-if="q.mode === 'add'" class="text-sm font-extrabold text-amber-900">
          个位 {{ q.a1 }} + {{ q.b1 }} = <b>{{ q.a1 + q.b1 }}</b> 根，满 10 根啦！点击左边魔法按钮捆成 1 捆！
        </div>
        <div v-else class="text-sm font-extrabold text-amber-900">
          个位 {{ q.a1 }} 根不够减 {{ q.b1 }} 根，向十位借 1 捆拆开吧！
        </div>
      </div>

      <div v-else-if="stage === 'step2'" class="grid grid-cols-2 gap-3">
        <button
          v-for="opt in q.options"
          :key="opt"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[56px] rounded-2xl border-2 text-2xl font-extrabold transition tabular-nums"
          :class="wrongOpt === opt ? 'bg-rose-100 border-rose-400 text-rose-700 animate-shake' : 'bg-orange-50 border-orange-200 text-orange-900 hover:bg-orange-100'"
          @click="answer(opt)"
        >
          {{ opt }}
        </button>
      </div>

      <div v-else class="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-5 text-center space-y-3">
        <div class="text-5xl">🎉</div>
        <div class="text-lg font-extrabold text-emerald-800">{{ q.a }} {{ q.mode === 'add' ? '+' : '-' }} {{ q.b }} = {{ q.ans }}</div>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-extrabold text-sm shadow-sm"
          @click="resetQuestion"
        >
          🚀 再来一题捆小棒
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
import { generateBundleSticksQuestion } from './labGenerators.js'
import { playMagicMergeSound } from '../../utils/audio.js'

const props = defineProps({
  gradeNum: { type: Number, default: 1 },
  autoVoice: { type: Boolean, default: true },
  replayKey: { type: Number, default: 0 },
})
const emit = defineEmits(['update-teacher', 'complete', 'wrong'])

const q = ref(generateBundleSticksQuestion(props.gradeNum))
const bundled = ref(false)
const unbundled = ref(false)
const stage = ref('step1')
const wrongOpt = ref(null)
const feedbackText = ref('')
const feedbackCls = ref('')

const displayTens = computed(() => {
  if (q.value.mode === 'add') return q.value.a10 + q.value.b10 + (bundled.value ? 1 : 0)
  return q.value.a10 - (unbundled.value ? 1 : 0) - (stage.value === 'done' ? q.value.b10 : 0)
})

const displayOnes = computed(() => {
  if (q.value.mode === 'add') return q.value.a1 + q.value.b1 - (bundled.value ? 10 : 0)
  return q.value.a1 + (unbundled.value ? 10 : 0) - (stage.value === 'done' ? q.value.b1 : 0)
})

function resetQuestion() {
  q.value = generateBundleSticksQuestion(props.gradeNum)
  bundled.value = false
  unbundled.value = false
  stage.value = 'step1'
  wrongOpt.value = null
  feedbackText.value = ''
  const msg = q.value.mode === 'add'
    ? `个位合起来有 ${q.value.a1 + q.value.b1} 根，满十根快点击捆成一捆！`
    : `个位只有 ${q.value.a1} 根，不够减 ${q.value.b1} 根，向十位借一捆拆开吧！`
  emit('update-teacher', msg)
}

function doBundleTen() {
  if (q.value.mode !== 'add' || bundled.value) return
  playMagicMergeSound()
  bundled.value = true
  stage.value = 'step2'
  feedbackText.value = '✨ 捆好 1 捆十移入十位，右方竖式已进位！'
  feedbackCls.value = 'text-emerald-600'
  emit('update-teacher', `太棒了！个位满十进一，现在一共是 ${q.value.a} 加 ${q.value.b}，等于几呢？`)
}

function doUnbundleTen() {
  if (q.value.mode !== 'sub' || unbundled.value) return
  playMagicMergeSound()
  unbundled.value = true
  stage.value = 'step2'
  feedbackText.value = `✨ 十位借 1 变 10 根，个位现在有 ${q.value.a1 + 10} 根！`
  feedbackCls.value = 'text-emerald-600'
  emit('update-teacher', `拆开啦！退一当十，个位变成 ${q.value.a1 + 10} 根，算算最后得几？`)
}

function answer(opt) {
  if (stage.value !== 'step2') return
  if (opt === q.value.ans) {
    stage.value = 'done'
    feedbackText.value = `🎉 答对啦！${q.value.a} ${q.value.mode === 'add' ? '+' : '-'} ${q.value.b} = ${q.value.ans} (+3⭐)`
    feedbackCls.value = 'text-emerald-600'
    emit('update-teacher', `回答正确！${q.value.a} ${q.value.mode === 'add' ? '加' : '减'} ${q.value.b} 等于 ${q.value.ans}！`)
    emit('complete', { stars: 3, knowledgeKey: 'math_sticks' })
  } else {
    wrongOpt.value = opt
    feedbackText.value = '💡 再对照十位捆数和个位散棒数算一遍哦'
    feedbackCls.value = 'text-rose-500'
    emit('wrong', { knowledgeKey: 'math_sticks', question: `${q.value.a} ${q.value.mode === 'add' ? '+' : '-'} ${q.value.b}`, answer: q.value.ans })
    setTimeoutSafe(() => { if (wrongOpt.value === opt) wrongOpt.value = null }, 600)
  }
}

watch(() => props.replayKey, () => resetQuestion())
watch(() => props.gradeNum, () => resetQuestion(), { immediate: true })
</script>
