<template>
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
    <!-- 左操作台 (7 cols) -->
    <div class="lg:col-span-7 bg-gradient-to-b from-pink-50 via-white to-amber-50/40 border-4 border-pink-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="bg-white border-2 border-pink-200 rounded-2xl px-4 py-1.5 text-lg sm:text-xl font-extrabold text-pink-900">
          {{ q.total }} 颗彩珠分两盘
        </span>
        <span class="text-xs font-extrabold px-3 py-1 rounded-full border" :class="stage === 'step1' ? 'bg-amber-100 text-amber-800 border-amber-300' : 'bg-emerald-100 text-emerald-800 border-emerald-300'">
          {{ stage === 'step1' ? `目标：左盘放 ${q.targetLeft} 颗` : '✨ 分法达标！' }}
        </span>
      </div>

      <!-- 实时联动樱桃图 SVG -->
      <svg viewBox="0 0 360 150" class="w-full max-w-[460px] mx-auto block" aria-label="数字分合樱桃图">
        <line x1="180" y1="42" x2="96" y2="104" stroke="#F472B6" stroke-width="5" stroke-linecap="round" />
        <line x1="180" y1="42" x2="264" y2="104" stroke="#38BDF8" stroke-width="5" stroke-linecap="round" />
        <circle cx="180" cy="36" r="28" fill="#FEF3C7" stroke="#F59E0B" stroke-width="4" />
        <text x="180" y="45" text-anchor="middle" font-size="24" font-weight="900" fill="#92400E">{{ q.total }}</text>

        <circle cx="96" cy="108" r="26" fill="#FCE7F3" stroke="#EC4899" stroke-width="4" />
        <text x="96" y="116" text-anchor="middle" font-size="22" font-weight="900" fill="#9D174D">{{ leftCount }}</text>

        <circle cx="264" cy="108" r="26" fill="#E0F2FE" stroke="#0284C7" stroke-width="4" />
        <text x="264" y="116" text-anchor="middle" font-size="22" font-weight="900" fill="#075985">{{ stage === 'done' ? rightCount : '?' }}</text>
      </svg>

      <!-- 待分彩珠池 -->
      <div class="bg-white border-2 border-amber-200 rounded-2xl p-3 space-y-2">
        <div class="flex items-center justify-between text-xs font-extrabold text-amber-800">
          <span>🍬 盘中待分彩珠（剩 {{ remaining }} 颗）</span>
          <span v-if="stage === 'step1'" class="text-stone-400">点彩珠或用下方按钮放入盘中</span>
        </div>
        <div class="flex flex-wrap gap-2 min-h-[52px] items-center justify-center">
          <button
            v-for="i in remaining"
            :key="'pool-' + i"
            type="button"
            class="btn-bounce tablet-touch-btn w-11 h-11 rounded-full bg-gradient-to-br from-pink-300 to-rose-400 border-2 border-rose-500 text-lg shadow-2xs flex items-center justify-center"
            :disabled="stage !== 'step1'"
            @click="moveTo(leftCount < q.targetLeft ? 'left' : 'right')"
          >
            🍬
          </button>
          <span v-if="remaining === 0" class="text-xs font-extrabold text-emerald-600">全部放进两个盘子啦！</span>
        </div>
      </div>

      <!-- 大触控分珠按钮 -->
      <div class="grid grid-cols-3 gap-2">
        <button
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[48px] px-2 py-2 rounded-2xl bg-pink-500 text-white font-extrabold text-xs sm:text-sm shadow-xs disabled:opacity-40"
          :disabled="stage !== 'step1' || remaining <= 0"
          @click="moveTo('left')"
        >
          ← 放左盘
        </button>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[48px] px-2 py-2 rounded-2xl bg-stone-100 text-stone-700 border-2 border-stone-200 font-extrabold text-xs sm:text-sm disabled:opacity-40"
          :disabled="stage !== 'step1' || (leftCount === 0 && rightCount === 0)"
          @click="resetPlates"
        >
          ↺ 重放
        </button>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[48px] px-2 py-2 rounded-2xl bg-sky-500 text-white font-extrabold text-xs sm:text-sm shadow-xs disabled:opacity-40"
          :disabled="stage !== 'step1' || remaining <= 0"
          @click="moveTo('right')"
        >
          放右盘 →
        </button>
      </div>

      <!-- 左右两盘展示 -->
      <div class="grid grid-cols-2 gap-3">
        <div class="rounded-2xl border-2 p-2.5 min-h-[82px] space-y-1.5" :class="leftCount === q.targetLeft ? 'bg-pink-100/80 border-pink-400' : 'bg-pink-50/50 border-pink-200'">
          <div class="text-xs font-extrabold text-pink-800 flex justify-between">
            <span>左盘</span>
            <span class="tabular-nums">{{ leftCount }} / {{ q.targetLeft }}</span>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="i in leftCount"
              :key="'l-' + i"
              type="button"
              class="tablet-touch-btn w-11 h-11 rounded-full bg-pink-200 border border-pink-400 flex items-center justify-center text-base"
              :disabled="stage !== 'step1'"
              title="点一下放回"
              @click="takeBack('left')"
            >
              🍬
            </button>
          </div>
        </div>
        <div class="rounded-2xl border-2 p-2.5 min-h-[82px] space-y-1.5 bg-sky-50/50 border-sky-200">
          <div class="text-xs font-extrabold text-sky-800 flex justify-between">
            <span>右盘</span>
            <span class="tabular-nums">{{ stage === 'done' ? rightCount : `${rightCount} 颗` }}</span>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="i in rightCount"
              :key="'r-' + i"
              type="button"
              class="tablet-touch-btn w-11 h-11 rounded-full bg-sky-200 border border-sky-400 flex items-center justify-center text-base"
              :disabled="stage !== 'step1'"
              title="点一下放回"
              @click="takeBack('right')"
            >
              🍬
            </button>
          </div>
        </div>
      </div>

      <!-- 实时关联算式 -->
      <div class="flex flex-wrap items-center justify-center gap-3 text-sm font-extrabold text-stone-700 bg-white rounded-2xl border border-stone-200 px-3 py-2">
        <span>{{ leftCount }} + {{ stage === 'done' ? rightCount : '?' }} = {{ q.total }}</span>
        <span class="text-stone-300">|</span>
        <span>{{ q.total }} - {{ q.targetLeft }} = {{ stage === 'done' ? q.targetRight : '?' }}</span>
      </div>
    </div>

    <!-- 右互动问答区 (5 cols) -->
    <div class="lg:col-span-5 bg-white border-4 border-amber-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      <div class="text-sm font-extrabold text-amber-900">
        {{ stage === 'step1' ? '第 1 步：亲手分彩珠' : stage === 'step2' ? `第 2 步：${q.total} 可以分成 ${q.targetLeft} 和几？` : '🎉 通关啦！' }}
      </div>

      <div v-if="stage === 'step1'" class="bg-amber-50 border-2 border-amber-200 rounded-2xl p-4 text-center space-y-2">
        <div class="text-4xl">🍬</div>
        <div class="text-sm font-extrabold text-amber-900">
          把 {{ q.total }} 颗彩珠分进两个盘子，让左盘正好放 <b>{{ q.targetLeft }}</b> 颗！
        </div>
        <div class="text-xs font-bold text-stone-500">全部放完且左盘数量对了，就会解锁答题哦～</div>
      </div>

      <div v-else-if="stage === 'step2'" class="grid grid-cols-2 gap-3">
        <button
          v-for="opt in q.options"
          :key="opt"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[56px] rounded-2xl border-2 text-2xl font-extrabold transition"
          :class="wrongOpt === opt ? 'bg-rose-100 border-rose-400 text-rose-700 animate-shake' : 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100'"
          @click="answer(opt)"
        >
          {{ opt }}
        </button>
      </div>

      <div v-else class="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-5 text-center space-y-3">
        <div class="text-5xl">🎉</div>
        <div class="text-base font-extrabold text-emerald-800">
          {{ q.total }} 可以分成 {{ q.targetLeft }} 和 {{ q.targetRight }}！
        </div>
        <div class="text-xs font-bold text-emerald-700">{{ q.targetLeft }} + {{ q.targetRight }} = {{ q.total }} · {{ q.total }} - {{ q.targetLeft }} = {{ q.targetRight }}</div>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-pink-500 to-amber-500 text-white font-extrabold text-sm shadow-sm"
          @click="resetQuestion"
        >
          🚀 再玩一题分合机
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
import { generateNumberBondQuestion } from './labGenerators.js'
import { playClickSfx, playMagicMergeSound } from '../../utils/audio.js'

const props = defineProps({
  gradeNum: { type: Number, default: 1 },
  autoVoice: { type: Boolean, default: true },
  replayKey: { type: Number, default: 0 },
})
const emit = defineEmits(['update-teacher', 'complete', 'wrong'])

const q = ref(generateNumberBondQuestion(props.gradeNum))
const leftCount = ref(0)
const rightCount = ref(0)
const stage = ref('step1')
const wrongOpt = ref(null)
const feedbackText = ref('')
const feedbackCls = ref('')

const remaining = computed(() => Math.max(0, q.value.total - leftCount.value - rightCount.value))

function resetQuestion() {
  q.value = generateNumberBondQuestion(props.gradeNum)
  leftCount.value = 0
  rightCount.value = 0
  stage.value = 'step1'
  wrongOpt.value = null
  feedbackText.value = ''
  emit('update-teacher', `把 ${q.value.total} 颗彩珠分到左右两个盘子，让左盘放 ${q.value.targetLeft} 颗，右边会剩几颗？`)
}

function resetPlates() {
  playClickSfx()
  leftCount.value = 0
  rightCount.value = 0
  feedbackText.value = ''
}

function checkReady() {
  if (remaining.value === 0) {
    if (leftCount.value === q.value.targetLeft) {
      playMagicMergeSound()
      stage.value = 'step2'
      feedbackText.value = '✨ 分好啦！快数一数右盘有几颗！'
      feedbackCls.value = 'text-emerald-600'
      emit('update-teacher', `太棒了！左盘放了 ${q.value.targetLeft} 颗，右边有几颗呢？`)
    } else {
      feedbackText.value = `💡 左盘要正好放 ${q.value.targetLeft} 颗哦，点盘中彩珠可以拿回`
      feedbackCls.value = 'text-amber-600'
      emit('update-teacher', `左盘现在是 ${leftCount.value} 颗，再调整成 ${q.value.targetLeft} 颗吧！`)
    }
  }
}

function moveTo(side) {
  if (stage.value !== 'step1' || remaining.value <= 0) return
  playClickSfx()
  if (side === 'left') leftCount.value++
  else rightCount.value++
  checkReady()
}

function takeBack(side) {
  if (stage.value !== 'step1') return
  playClickSfx()
  if (side === 'left' && leftCount.value > 0) leftCount.value--
  if (side === 'right' && rightCount.value > 0) rightCount.value--
}

function answer(opt) {
  if (stage.value !== 'step2') return
  if (opt === q.value.targetRight) {
    stage.value = 'done'
    feedbackText.value = `🎉 答对啦！${q.value.total} 可以分成 ${q.value.targetLeft} 和 ${q.value.targetRight} (+3⭐)`
    feedbackCls.value = 'text-emerald-600'
    emit('update-teacher', `太棒了！${q.value.total} 可以分成 ${q.value.targetLeft} 和 ${q.value.targetRight}，${q.value.targetLeft} 加 ${q.value.targetRight} 等于 ${q.value.total}！`)
    emit('complete', { stars: 3, knowledgeKey: 'math_bond' })
  } else {
    wrongOpt.value = opt
    feedbackText.value = '💡 再数一数右盘里的彩珠颗数哦'
    feedbackCls.value = 'text-rose-500'
    emit('wrong', { knowledgeKey: 'math_bond', question: `${q.value.total} 分成 ${q.value.targetLeft} 和 ?`, answer: q.value.targetRight })
    setTimeoutSafe(() => { if (wrongOpt.value === opt) wrongOpt.value = null }, 600)
  }
}

watch(() => props.replayKey, () => resetQuestion())
watch(() => props.gradeNum, () => resetQuestion(), { immediate: true })
</script>
