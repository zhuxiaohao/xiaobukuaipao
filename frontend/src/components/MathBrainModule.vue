<template>
  <section class="space-y-4">
    <!-- 顶部说明 + 难度 & 题型筛选 -->
    <div class="bg-white border-4 border-purple-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-3">
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 class="text-lg sm:text-xl font-extrabold text-purple-900">🧠 课外思维拓展</h3>
          <p class="text-xs text-stone-500 mt-1">课本之外的趣味逻辑题 · 算法无限出题，每题都有解题思路</p>
        </div>
        <div class="flex bg-purple-50 p-1 rounded-2xl border border-purple-100 gap-1">
          <button
            type="button"
            class="px-3 py-1 rounded-xl text-xs font-extrabold transition"
            :class="level === 'easy' ? 'bg-purple-500 text-white shadow-2xs' : 'text-purple-700'"
            @click="setLevel('easy')"
          >
            轻松 1-2年级
          </button>
          <button
            type="button"
            class="px-3 py-1 rounded-xl text-xs font-extrabold transition"
            :class="level === 'hard' ? 'bg-purple-500 text-white shadow-2xs' : 'text-purple-700'"
            @click="setLevel('hard')"
          >
            进阶 3-6年级
          </button>
        </div>
      </div>

      <ScrollPillBar
        :active-key="category"
        fade-from-class="from-white"
        track-class="flex gap-1.5 pb-1"
      >
        <button
          v-for="cat in CATEGORIES"
          :key="cat.id"
          type="button"
          :data-pill-active="category === cat.id ? 'true' : undefined"
          class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2"
          :class="
            category === cat.id
              ? 'bg-purple-500 border-purple-500 text-white shadow-2xs'
              : 'bg-white border-purple-100 text-purple-800 hover:bg-purple-50'
          "
          @click="setCategory(cat.id)"
        >
          {{ cat.icon }} {{ cat.label }}
        </button>
      </ScrollPillBar>
    </div>

    <!-- 主答题区 -->
    <div v-if="q" class="bg-white border-4 border-purple-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
      <div class="flex items-center justify-between text-xs font-extrabold">
        <span class="bg-purple-50 text-purple-700 border border-purple-200 px-3 py-1 rounded-full">
          {{ q.tag }}
        </span>
        <span class="text-amber-600">已解对 {{ solved }} 题 · 答对 +3⭐</span>
      </div>

      <div class="bg-purple-50/60 border-2 border-purple-100 rounded-2xl p-5 text-center space-y-2">
        <div class="text-lg sm:text-2xl font-extrabold text-stone-800 leading-relaxed whitespace-pre-line">
          {{ q.prompt }}
        </div>
        <button
          type="button"
          class="text-xs font-bold text-purple-600 hover:underline"
          @click="speakPrompt"
        >
          🔊 读一读题目
        </button>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <button
          v-for="opt in q.options"
          :key="String(opt)"
          type="button"
          class="btn-bounce py-4 rounded-2xl border-2 text-2xl font-extrabold transition"
          :class="optionClass(opt)"
          :disabled="answered && isRight"
          @click="pickOption(opt)"
        >
          {{ opt }}
        </button>
      </div>

      <!-- 反馈与大白话解题思路 -->
      <div
        v-if="answered"
        class="rounded-2xl border-2 p-4 space-y-1.5"
        :class="isRight ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'"
      >
        <div class="text-sm font-extrabold">
          {{ isRight ? '🎉 思路太棒了！答对啦 (+3⭐)' : '💡 再想一想，给你一个小提示：' }}
        </div>
        <div class="text-xs sm:text-sm font-bold leading-relaxed">{{ q.explain }}</div>
      </div>

      <div class="flex justify-center gap-3 pt-1">
        <button
          type="button"
          class="btn-bounce bg-purple-500 text-white font-extrabold px-6 py-3 rounded-2xl text-sm shadow-sm"
          @click="nextQuestion"
        >
          {{ isRight ? '🚀 挑战下一题' : '🎲 换一道新题' }}
        </button>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { recordStat, rewardStars, addWrongQuestion } from '../store/app.js'
import { speak, playMagicMergeSound, playWrongSound } from '../utils/audio.js'
import { BRAIN_CATEGORIES as CATEGORIES, generateBrainQuestion } from '../utils/mathBrainGen.js'
import ScrollPillBar from './common/ScrollPillBar.vue'

const level = ref('easy') // easy | hard
const category = ref('all')
const q = ref(null)
const answered = ref(false)
const picked = ref(null)
const isRight = ref(false)
const solved = ref(0)

function nextQuestion() {
  q.value = generateBrainQuestion(category.value, level.value === 'hard')
  answered.value = false
  picked.value = null
  isRight.value = false
}

function setLevel(next) {
  level.value = next
  nextQuestion()
}

function setCategory(next) {
  category.value = next
  nextQuestion()
}

function speakPrompt() {
  if (!q.value) return
  speak(q.value.prompt.replace(/\n/g, '，'), 'zh-CN', 0.9)
}

function optionClass(opt) {
  if (!answered.value) return 'bg-purple-50 hover:bg-purple-100 border-purple-200 text-purple-900'
  if (opt === q.value.answer && isRight.value) return 'bg-emerald-100 border-emerald-400 text-emerald-800'
  if (opt === picked.value && !isRight.value) return 'bg-rose-100 border-rose-400 text-rose-700 animate-shake'
  return 'bg-stone-50 border-stone-200 text-stone-400'
}

function pickOption(opt) {
  if (!q.value || (answered.value && isRight.value)) return
  picked.value = opt
  answered.value = true
  if (opt === q.value.answer) {
    isRight.value = true
    solved.value += 1
    playMagicMergeSound()
    recordStat('math', true)
    rewardStars(3, 'math', { reason: `思维拓展：${q.value.tag}`, skillTrack: 'math' })
  } else {
    isRight.value = false
    playWrongSound()
    recordStat('math', false)
    addWrongQuestion({
      type: '数学思维',
      subject: 'math',
      prompt: q.value.prompt.replace(/\n/g, ' '),
      answer: String(q.value.answer),
      options: q.value.options.map(String),
    })
  }
}

onMounted(() => {
  nextQuestion()
})
</script>
