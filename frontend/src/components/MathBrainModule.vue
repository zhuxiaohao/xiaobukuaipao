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

      <div class="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <button
          v-for="cat in CATEGORIES"
          :key="cat.id"
          type="button"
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
      </div>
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

const CATEGORIES = [
  { id: 'all', icon: '🎲', label: '综合随机' },
  { id: 'pattern', icon: '🔢', label: '找规律' },
  { id: 'symbol', icon: '🍎', label: '图形代换' },
  { id: 'queue', icon: '🧍', label: '排队问题' },
  { id: 'cut', icon: '🪵', label: '间隔锯木' },
  { id: 'reverse', icon: '🔄', label: '逆向猜数' },
]

const level = ref('easy') // easy | hard
const category = ref('all')
const q = ref(null)
const answered = ref(false)
const picked = ref(null)
const isRight = ref(false)
const solved = ref(0)

const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5)

function makeNumOptions(ans, spread = 4) {
  const set = new Set([ans])
  let guard = 0
  while (set.size < 4 && guard++ < 40) {
    const d = randInt(-spread, spread)
    const cand = ans + d
    if (d !== 0 && cand >= 0) set.add(cand)
  }
  return shuffle([...set])
}

// ---------------- 5 大课外算法出题器 ----------------
function genPattern(hard) {
  if (!hard || Math.random() < 0.5) {
    const start = randInt(1, hard ? 15 : 6)
    const step = randInt(2, hard ? 8 : 4)
    const seq = [start, start + step, start + step * 2, start + step * 3]
    const ans = start + step * 4
    return {
      tag: '🔢 找规律填数',
      prompt: `${seq.join(' , ')} , ( ? )`,
      answer: ans,
      options: makeNumOptions(ans, step + 2),
      explain: `观察相邻两个数，每次都加 ${step}！所以 ${seq[3]} + ${step} = ${ans}。`,
    }
  }
  // 进阶：步长每次多 1（+1, +2, +3, +4）
  const start = randInt(1, 5)
  const seq = [start, start + 1, start + 3, start + 6]
  const ans = start + 10
  return {
    tag: '🔢 找规律填数',
    prompt: `${seq.join(' , ')} , ( ? )`,
    answer: ans,
    options: makeNumOptions(ans, 5),
    explain: `步长在慢慢变大：依次 +1、+2、+3，下一步要 +4，所以 ${seq[3]} + 4 = ${ans}！`,
  }
}

function genSymbol(hard) {
  const pairs = [
    ['🍎', '🍌'],
    ['⭐', '🌙'],
    ['🐱', '🐶'],
    ['🍓', '🍊'],
  ]
  const [aIcon, bIcon] = pick(pairs)
  const aVal = randInt(2, hard ? 9 : 6)
  const bVal = randInt(1, hard ? 9 : 5)
  const sum1 = aVal * 2
  const sum2 = aVal + bVal
  return {
    tag: '🍎 图形代换',
    prompt: `${aIcon} + ${aIcon} = ${sum1}\n${aIcon} + ${bIcon} = ${sum2}\n请问 ${bIcon} = ( ? )`,
    answer: bVal,
    options: makeNumOptions(bVal, 4),
    explain: `两个 ${aIcon} 加起来是 ${sum1}，所以一个 ${aIcon} = ${aVal}；再用 ${sum2} - ${aVal} = ${bVal}，得到 ${bIcon} = ${bVal}！`,
  }
}

function genQueue(hard) {
  if (!hard || Math.random() < 0.6) {
    const front = randInt(2, hard ? 12 : 6)
    const back = randInt(2, hard ? 12 : 6)
    const ans = front + back + 1
    return {
      tag: '🧍 排队问题',
      prompt: `小朋友排成一排做操。\n小明前面有 ${front} 人，后面有 ${back} 人。\n这一排一共有多少人？`,
      answer: ans,
      options: makeNumOptions(ans, 4),
      explain: `前面的 ${front} 人 + 后面的 ${back} 人 + 小明自己 1 人 = ${ans} 人！（别忘了加上小明自己哦）`,
    }
  }
  const fromFront = randInt(3, 12)
  const fromBack = randInt(3, 12)
  const ans = fromFront + fromBack - 1
  return {
    tag: '🧍 排队问题',
    prompt: `小朋友排成一队买票。\n从前往后数小红排第 ${fromFront} 个，\n从后往前数她排第 ${fromBack} 个。\n这一队共有多少人？`,
    answer: ans,
    options: makeNumOptions(ans, 4),
    explain: `小红被数了两次，要减掉重复的 1 次：${fromFront} + ${fromBack} - 1 = ${ans} 人！`,
  }
}

function genCut(hard) {
  if (Math.random() < 0.55) {
    const parts = randInt(3, hard ? 10 : 6)
    const ans = parts - 1
    return {
      tag: '🪵 间隔锯木',
      prompt: `把一根木头锯成 ${parts} 段，\n一共需要锯几次？`,
      answer: ans,
      options: makeNumOptions(ans, 3),
      explain: `锯 1 次分成 2 段，所以“锯的次数 = 段数 - 1”：${parts} - 1 = ${ans} 次！`,
    }
  }
  const trees = randInt(3, hard ? 10 : 6)
  const gap = hard ? randInt(2, 5) : 2
  const ans = (trees - 1) * gap
  return {
    tag: '🪵 植树间隔',
    prompt: `路边种了 ${trees} 棵树，\n每相邻两棵树之间隔 ${gap} 米。\n从第 1 棵到最后一棵有多远？`,
    answer: ans,
    options: makeNumOptions(ans, gap + 2),
    explain: `${trees} 棵树之间有 ${trees - 1} 个间隔，每个间隔 ${gap} 米，所以 (${trees} - 1) × ${gap} = ${ans} 米！`,
  }
}

function genReverse(hard) {
  if (!hard) {
    const x = randInt(2, 10)
    const add = randInt(2, 8)
    const res = x + add
    return {
      tag: '🔄 逆向猜数',
      prompt: `我心里想了一个数，\n把它加上 ${add} 等于 ${res}。\n我想的数是几？`,
      answer: x,
      options: makeNumOptions(x, 4),
      explain: `倒过来算就行！原来加上 ${add} 得到 ${res}，就用 ${res} - ${add} = ${x}。`,
    }
  }
  const x = randInt(3, 12)
  const add = randInt(2, 8)
  const sub = randInt(1, 5)
  const res = x + add - sub
  return {
    tag: '🔄 逆向猜数',
    prompt: `我心里想了一个数，\n先加 ${add}，再减 ${sub}，最后等于 ${res}。\n我想的数是几？`,
    answer: x,
    options: makeNumOptions(x, 4),
    explain: `从后往前倒推：${res} + ${sub} = ${res + sub}，再 ${res + sub} - ${add} = ${x}！`,
  }
}

function buildQuestion() {
  const hard = level.value === 'hard'
  const pickCat =
    category.value === 'all'
      ? pick(['pattern', 'symbol', 'queue', 'cut', 'reverse'])
      : category.value
  if (pickCat === 'pattern') return genPattern(hard)
  if (pickCat === 'symbol') return genSymbol(hard)
  if (pickCat === 'queue') return genQueue(hard)
  if (pickCat === 'cut') return genCut(hard)
  return genReverse(hard)
}

function nextQuestion() {
  q.value = buildQuestion()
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
