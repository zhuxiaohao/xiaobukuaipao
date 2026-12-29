<template>
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
    <!-- 左分饼干舞台 (7 cols) -->
    <div class="lg:col-span-7 bg-gradient-to-b from-amber-50 via-white to-yellow-50/40 border-4 border-amber-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="bg-white border-2 border-amber-200 rounded-2xl px-4 py-1.5 text-lg sm:text-xl font-extrabold text-amber-950 tabular-nums">
          {{ q.total }} ÷ {{ q.divisor }} = <span class="text-amber-600">{{ stage === 'done' ? q.quotient : '?' }}</span>
          <span v-if="q.remainder > 0 || stage === 'done'" class="text-sm text-orange-600 ml-1">…… {{ stage === 'done' ? q.remainder : '?' }}</span>
        </span>
        <span class="text-xs font-extrabold px-3 py-1 rounded-full border" :class="stage === 'step1' ? 'bg-amber-100 text-amber-800 border-amber-300' : 'bg-emerald-100 text-emerald-800 border-emerald-300'">
          已分 {{ q.divisor }} × {{ rounds }} = {{ rounds * q.divisor }} 块
        </span>
      </div>

      <!-- 大饼干盘 -->
      <div class="bg-white border-2 border-amber-200 rounded-2xl p-3 space-y-2">
        <div class="text-xs font-extrabold text-amber-800 flex justify-between">
          <span>🧺 大盘子剩余饼干</span>
          <span class="tabular-nums">剩 {{ cookiesLeft }} 块</span>
        </div>
        <div class="flex flex-wrap gap-1.5 min-h-[46px] items-center justify-center">
          <span v-for="i in cookiesLeft" :key="'ck-' + i" class="text-2xl animate-pop">🍪</span>
          <span v-if="cookiesLeft === 0" class="text-xs font-extrabold text-emerald-600">刚好分完，没有剩余！</span>
          <span v-else-if="cookiesLeft < q.divisor" class="w-full text-center text-xs font-extrabold text-orange-600">
            ✨ 剩下的 {{ cookiesLeft }} 块不够每人再分 1 块啦（余数 &lt; 除数 {{ q.divisor }}）！
          </span>
        </div>
      </div>

      <!-- 大触控发饼干按钮 -->
      <div class="flex justify-center">
        <button
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[50px] px-5 py-2.5 rounded-2xl font-extrabold text-sm shadow-sm"
          :class="cookiesLeft >= q.divisor ? 'bg-amber-500 text-white' : 'bg-emerald-100 text-emerald-800 border-2 border-emerald-300'"
          :disabled="cookiesLeft < q.divisor"
          @click="dealOneRound"
        >
          {{ cookiesLeft >= q.divisor ? `🍪 给每人发 1 块（本轮发 ${q.divisor} 块）` : '✨ 不够每人再分 1 块啦！' }}
        </button>
      </div>

      <!-- 小动物盘子 -->
      <div
        class="grid gap-2"
        :class="q.divisor <= 2 ? 'grid-cols-2' : q.divisor === 3 ? 'grid-cols-3' : q.divisor === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3 sm:grid-cols-5'"
      >
        <div
          v-for="(animal, idx) in activeAnimals"
          :key="idx"
          class="bg-white border-2 border-orange-100 rounded-2xl p-2 text-center space-y-1.5"
        >
          <div class="text-2xl leading-none">{{ animal }}</div>
          <div class="flex flex-wrap justify-center gap-0.5 min-h-[28px]">
            <span v-for="c in rounds" :key="'p-' + idx + '-' + c" class="text-base animate-pop">🍪</span>
          </div>
          <div class="text-[11px] font-extrabold text-amber-700 tabular-nums">{{ rounds }} 块</div>
        </div>
      </div>
    </div>

    <!-- 右互动问答区 (5 cols) -->
    <div class="lg:col-span-5 bg-white border-4 border-orange-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      <div class="text-sm font-extrabold text-orange-900">
        {{ stage === 'step1' ? '第 1 步：平均发饼干' : stage === 'step2' ? '第 2 步：选出每人几块 & 剩几块' : '🎉 分饼干通关！' }}
      </div>

      <div v-if="stage === 'step1'" class="bg-amber-50 border-2 border-amber-200 rounded-2xl p-4 text-center space-y-2">
        <div class="text-4xl">🍪</div>
        <div class="text-sm font-extrabold text-amber-900">
          {{ q.total }} 块饼干平均分给 <b>{{ q.divisor }}</b> 只小动物，点左边按钮一轮一轮发吧！
        </div>
      </div>

      <div v-else-if="stage === 'step2'" class="space-y-3">
        <div class="space-y-1.5">
          <div class="text-xs font-extrabold text-stone-600">每人分到几块（商）？</div>
          <div class="grid grid-cols-4 gap-2">
            <button
              v-for="opt in q.qOptions"
              :key="'q-' + opt"
              type="button"
              class="btn-bounce tablet-touch-btn min-h-[48px] rounded-2xl border-2 text-lg font-extrabold tabular-nums"
              :class="pickedQ === opt ? 'bg-amber-500 text-white border-amber-600' : 'bg-amber-50 text-amber-900 border-amber-200'"
              @click="pickedQ = opt"
            >
              {{ opt }}
            </button>
          </div>
        </div>
        <div class="space-y-1.5">
          <div class="text-xs font-extrabold text-stone-600">还剩几块（余数，没有选 0）？</div>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="opt in q.rOptions"
              :key="'r-' + opt"
              type="button"
              class="btn-bounce tablet-touch-btn min-h-[48px] min-w-[48px] px-3 rounded-2xl border-2 text-lg font-extrabold tabular-nums"
              :class="pickedR === opt ? 'bg-orange-500 text-white border-orange-600' : 'bg-orange-50 text-orange-900 border-orange-200'"
              @click="pickedR = opt"
            >
              {{ opt }}
            </button>
          </div>
        </div>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn w-full min-h-[48px] rounded-2xl bg-emerald-500 text-white font-extrabold text-sm shadow-xs disabled:opacity-40"
          :disabled="pickedQ === null || pickedR === null"
          @click="submitAnswer"
        >
          ✓ 确认答案
        </button>
      </div>

      <div v-else class="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-5 text-center space-y-3">
        <div class="text-5xl">🎉</div>
        <div class="text-base font-extrabold text-emerald-800">
          {{ q.total }} ÷ {{ q.divisor }} = {{ q.quotient }} {{ q.remainder ? `…… ${q.remainder}` : '（刚好分完）' }}
        </div>
        <div class="text-xs font-bold text-emerald-700">牢记铁律：余数一定要比除数小！</div>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-extrabold text-sm shadow-sm"
          @click="resetQuestion"
        >
          🚀 再分一盘新饼干
        </button>
      </div>

      <div class="min-h-[24px] text-center text-sm font-extrabold" :class="feedbackCls">{{ feedbackText }}</div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { generateCookieDivisionQuestion } from './labGenerators.js'
import { playClickSfx, playMagicMergeSound } from '../../utils/audio.js'

const ANIMALS = ['🐻', '🐰', '🐼', '🦊', '🐯']

const props = defineProps({
  gradeNum: { type: Number, default: 2 },
  autoVoice: { type: Boolean, default: true },
  replayKey: { type: Number, default: 0 },
})
const emit = defineEmits(['update-teacher', 'complete', 'wrong'])

const q = ref(generateCookieDivisionQuestion(props.gradeNum))
const rounds = ref(0)
const pickedQ = ref(null)
const pickedR = ref(null)
const stage = ref('step1')
const feedbackText = ref('')
const feedbackCls = ref('')

const cookiesLeft = computed(() => Math.max(0, q.value.total - rounds.value * q.value.divisor))
const activeAnimals = computed(() => ANIMALS.slice(0, q.value.divisor))

function resetQuestion() {
  q.value = generateCookieDivisionQuestion(props.gradeNum)
  rounds.value = 0
  pickedQ.value = null
  pickedR.value = null
  stage.value = 'step1'
  feedbackText.value = ''
  emit('update-teacher', `把 ${q.value.total} 块饼干平均分给 ${q.value.divisor} 只小动物，每人分几块？还剩几块？`)
}

function dealOneRound() {
  if (cookiesLeft.value < q.value.divisor) return
  playClickSfx()
  rounds.value++
  if (cookiesLeft.value < q.value.divisor) {
    playMagicMergeSound()
    stage.value = 'step2'
    feedbackText.value = cookiesLeft.value === 0 ? '✨ 刚好分完！填一填结果吧' : `✨ 剩 ${cookiesLeft.value} 块不够再分啦，填一填商和余数！`
    feedbackCls.value = 'text-emerald-600'
    emit('update-teacher', cookiesLeft.value === 0 ? '分完啦！每只小动物分到了几块？余数是几？' : `剩下的 ${cookiesLeft.value} 块不够每人再分一块啦！快选出商和余数。`)
  }
}

function submitAnswer() {
  if (stage.value !== 'step2' || pickedQ.value === null || pickedR.value === null) return
  if (pickedQ.value === q.value.quotient && pickedR.value === q.value.remainder) {
    stage.value = 'done'
    feedbackText.value = `🎉 答对啦！+3⭐`
    feedbackCls.value = 'text-emerald-600'
    emit('update-teacher', `真聪明！${q.value.total} 除以 ${q.value.divisor} 等于 ${q.value.quotient}${q.value.remainder ? ` 余 ${q.value.remainder}` : ''}！`)
    emit('complete', { stars: 3, knowledgeKey: 'math_cookie_div' })
  } else {
    feedbackText.value = '💡 再看看每只小动物盘子里的饼干数和大盘里剩的块数哦'
    feedbackCls.value = 'text-rose-500'
    emit('wrong', { knowledgeKey: 'math_cookie_div', question: `${q.value.total} ÷ ${q.value.divisor}`, answer: `${q.value.quotient}...${q.value.remainder}` })
  }
}

watch(() => props.replayKey, () => resetQuestion())
watch(() => props.gradeNum, () => resetQuestion(), { immediate: true })
</script>
