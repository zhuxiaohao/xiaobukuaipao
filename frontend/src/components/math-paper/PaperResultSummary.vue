<template>
  <div class="space-y-4">
    <template v-else-if="mode === 'result'">
      <div class="bg-white border-4 border-amber-300 rounded-3xl p-5 sm:p-6 text-center space-y-3 shadow-sm">
        <div class="text-5xl">{{ resultStars >= 2 ? '🎉' : '💪' }}</div>
        <h3 class="text-2xl font-extrabold text-stone-800">{{ session.title }} · 成绩单</h3>
        <div class="text-4xl font-extrabold text-amber-500 tracking-wider">
          {{ '⭐'.repeat(resultStars) }}{{ '☆'.repeat(3 - resultStars) }}
        </div>
        <div class="flex items-center justify-center gap-4 text-sm font-extrabold">
          <span class="bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 rounded-full">
            答对 {{ resultCorrect }} / {{ questions.length }} 题
          </span>
          <span class="bg-amber-50 text-amber-700 border border-amber-200 px-3 py-1 rounded-full">
            {{ resultPct }} 分
          </span>
          <span v-if="resultReward > 0" class="bg-indigo-50 text-indigo-700 border border-indigo-200 px-3 py-1 rounded-full">
            奖励 +{{ resultReward }}⭐<span v-if="resultDroppedFruit"> · 掉落 1 个 🍎 数学小果</span>
          </span>
        </div>
        <p class="text-sm font-bold text-stone-500">{{ resultMessage }}</p>
        <div class="flex flex-wrap justify-center gap-2.5 pt-2">
          <button
            v-if="wrongQuestionsList.length"
            type="button"
            class="btn-bounce px-5 h-12 rounded-2xl bg-rose-500 text-white font-extrabold text-sm shadow-xs"
            @click="emit('retry-wrong', wrongQuestionsList)"
          >
            🔁 只重做错题（{{ wrongQuestionsList.length }}）
          </button>
          <button
            type="button"
            class="btn-bounce px-5 h-12 rounded-2xl bg-indigo-500 text-white font-extrabold text-sm shadow-xs"
            @click="emit('restart-mode', session.modeId)"
          >
            🔄 再来一套新题
          </button>
          <button
            type="button"
            class="btn-bounce px-5 h-12 rounded-2xl bg-stone-100 text-stone-700 font-extrabold text-sm"
            @click="emit('back')"
          >
            返回选题
          </button>
        </div>
      </div>

      <div class="flex items-center justify-between px-1">
        <span class="text-sm font-extrabold text-stone-700">
          逐题解析（{{ onlyWrongReview ? `错题 ${wrongQuestionsList.length}` : `全部 ${resultDetails.length}` }}）
        </span>
        <button
          v-if="wrongQuestionsList.length"
          type="button"
          class="btn-bounce px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 touch-hit-expand"
          :class="onlyWrongReview ? 'bg-rose-500 text-white border-rose-500' : 'bg-white text-rose-600 border-rose-200'"
          @click="emit('update:onlyWrongReview', !onlyWrongReview)"
        >
          {{ onlyWrongReview ? '显示全部' : '只看错题' }}
        </button>
      </div>
      <div class="space-y-2.5">
        <div
          v-for="r in filteredResultDetails"
          :key="r.q.id"
          class="bg-white rounded-2xl border-2 p-4 space-y-2"
          :class="r.ok ? 'border-emerald-200' : 'border-rose-200'"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="font-extrabold text-sm text-stone-800">
              <span class="mr-1.5">{{ r.ok ? '✅' : '❌' }}</span>
              <span>第 {{ r.index + 1 }} 题：{{ r.q.title }}</span>
            </div>
            <span
              class="shrink-0 text-[11px] font-extrabold px-2 py-0.5 rounded-full"
              :class="r.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'"
            >
              {{ r.ok ? '答对啦' : '再看看' }}
            </span>
          </div>
          <div v-if="!r.ok" class="flex flex-wrap gap-2 text-xs font-bold">
            <span class="bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-1 rounded-lg">
              你的作答：{{ formatUserAnswer(r.q, r.userVal) }}
            </span>
            <span class="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded-lg">
              正确答案：{{ formatCorrectAnswer(r.q) }}
            </span>
          </div>
          <div v-if="r.q.explanation" class="text-xs font-bold text-stone-600 bg-stone-50 border border-stone-100 rounded-xl px-3 py-2 leading-relaxed">
            💡 {{ r.q.explanation }}
          </div>
          <ol v-if="r.q.steps?.length" class="list-decimal list-inside space-y-1 text-xs font-bold text-indigo-800 bg-indigo-50/60 border border-indigo-100 rounded-xl px-3 py-2 leading-relaxed">
            <li v-for="(step, sIdx) in r.q.steps" :key="sIdx">{{ step }}</li>
          </ol>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { formatUserAnswer, formatCorrectAnswer } from '../../utils/mathPaper.js'

defineProps({
  session: { type: Object, required: true },
  resultStars: { type: Number, default: 0 },
  resultCorrect: { type: Number, default: 0 },
  total: { type: Number, default: 0 },
  resultPct: { type: Number, default: 0 },
  resultReward: { type: Number, default: 0 },
  resultDroppedFruit: { type: Boolean, default: false },
  resultMessage: { type: String, default: '' },
  wrongQuestionsList: { type: Array, default: () => [] },
  onlyWrongReview: { type: Boolean, default: false },
  filteredResultDetails: { type: Array, default: () => [] },
})
const emit = defineEmits(['retry-wrong', 'restart-mode', 'back', 'update:onlyWrongReview'])
</script>
