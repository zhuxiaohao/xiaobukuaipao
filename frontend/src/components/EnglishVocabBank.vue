<template>
  <section class="space-y-4">
    <!-- 顶部说明 + 搜索 + 小测入口 -->
    <div class="bg-gradient-to-r from-violet-50 via-purple-50 to-pink-50 border-3 border-violet-200 rounded-3xl p-4 space-y-3">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <h3 class="text-lg font-extrabold text-violet-950">📚 常见英语单词图卡（108 词）</h3>
          <p class="text-xs font-bold text-stone-500 mt-0.5">
            9 大生活高频主题 · 大图标 · 音标 · 双语例句 · 点击卡片即可听发音
          </p>
        </div>
        <button
          type="button"
          class="btn-bounce shrink-0 px-4 py-2.5 rounded-2xl bg-violet-600 text-white text-xs sm:text-sm font-extrabold shadow-xs"
          @click="startQuiz"
        >
          🎧 本主题小测 (掉英语糖果)
        </button>
      </div>

      <!-- 分类筛选胶囊 -->
      <div class="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <button
          v-for="c in VOCAB_CATEGORIES"
          :key="c.id"
          type="button"
          class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition"
          :class="activeCat === c.id ? 'bg-violet-600 text-white border-violet-600' : 'bg-white text-violet-700 border-violet-100'"
          @click="activeCat = c.id"
        >
          {{ c.emoji }} {{ c.label }}
        </button>
      </div>

      <!-- 搜索框 -->
      <div class="flex items-center gap-2">
        <input
          v-model="keyword"
          type="search"
          placeholder="搜索英文或中文，如 apple / 苹果..."
          class="flex-1 bg-white border-2 border-violet-200 rounded-2xl px-3.5 py-2 text-sm font-bold outline-none focus:border-violet-400"
        />
        <span class="text-xs font-extrabold text-violet-600 shrink-0">{{ filteredWords.length }} 个</span>
      </div>
    </div>

    <!-- 单词图卡网格 -->
    <div v-if="filteredWords.length" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
      <div
        v-for="w in filteredWords"
        :key="`${w.cat}-${w.word}`"
        class="bg-white border-2 rounded-3xl p-3.5 shadow-2xs transition flex flex-col justify-between gap-2 select-none"
        :class="playingKey === `${w.cat}-${w.word}` ? 'border-violet-500 ring-2 ring-violet-300/60 scale-[1.02]' : 'border-violet-100 hover:border-violet-300'"
      >
        <!-- 正面：点击读单词 -->
        <button
          type="button"
          class="btn-bounce w-full text-center space-y-1 focus:outline-none"
          @click="speakWord(w)"
        >
          <div class="text-5xl leading-none py-1">{{ w.emoji }}</div>
          <div class="text-lg font-extrabold text-violet-950 tracking-wide">{{ w.word }}</div>
          <div class="text-[11px] font-bold text-stone-400 font-mono">{{ w.ipa }}</div>
          <div class="text-sm font-extrabold text-violet-700">{{ w.cn }}</div>
        </button>

        <!-- 例句折叠展开 -->
        <div v-if="expandedKey === `${w.cat}-${w.word}`" class="bg-violet-50/80 border border-violet-100 rounded-2xl p-2 text-left space-y-1">
          <div class="text-[11px] font-extrabold text-violet-900 leading-snug">{{ w.ex }}</div>
          <div class="text-[10px] font-bold text-stone-500">{{ w.exCn }}</div>
          <button
            type="button"
            class="btn-bounce w-full mt-1 py-1 rounded-lg bg-white border border-violet-200 text-[10px] font-extrabold text-violet-700"
            @click="speakSentence(w)"
          >
            🔊 读例句
          </button>
        </div>

        <!-- 底部操作 -->
        <div class="grid grid-cols-2 gap-1.5 pt-1 border-t border-stone-100">
          <button
            type="button"
            class="btn-bounce py-1.5 rounded-xl bg-violet-100 text-violet-800 text-[11px] font-extrabold"
            @click="speakWord(w)"
          >
            🔊 发音
          </button>
          <button
            type="button"
            class="btn-bounce py-1.5 rounded-xl bg-stone-100 text-stone-600 text-[11px] font-extrabold"
            @click="toggleExpand(`${w.cat}-${w.word}`)"
          >
            {{ expandedKey === `${w.cat}-${w.word}` ? '收起' : '例句' }}
          </button>
        </div>
      </div>
    </div>
    <div v-else class="bg-white border-2 border-dashed border-stone-200 rounded-3xl p-8 text-center text-sm font-bold text-stone-400">
      没有找到匹配的单词，换个关键词试试吧～
    </div>

    <!-- 本主题 5 题听音小测弹窗 -->
    <div
      v-if="quiz"
      class="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
      @click.self="closeQuiz"
    >
      <div class="bg-white border-4 border-violet-200 rounded-3xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-4 sm:p-6 shadow-2xl space-y-4">
        <template v-if="!quiz.done">
          <div class="flex items-center justify-between text-xs font-extrabold text-violet-600">
            <span>听音小测 · 第 {{ quiz.idx + 1 }} / {{ quiz.items.length }} 题</span>
            <button type="button" class="text-stone-400 font-bold" @click="closeQuiz">关闭</button>
          </div>
          <div class="text-center space-y-2">
            <button
              type="button"
              class="btn-bounce w-20 h-20 rounded-full bg-violet-500 text-white text-3xl shadow-md mx-auto flex items-center justify-center"
              @click="speakWord(quiz.items[quiz.idx].target)"
            >
              🔊
            </button>
            <div class="text-xl font-extrabold text-violet-950">{{ quiz.items[quiz.idx].target.word }}</div>
            <div class="text-xs font-bold text-stone-400">{{ quiz.items[quiz.idx].target.ipa }}</div>
          </div>
          <div class="grid grid-cols-2 gap-2.5">
            <button
              v-for="opt in quiz.items[quiz.idx].options"
              :key="`${opt.cat}-${opt.word}`"
              type="button"
              class="btn-bounce rounded-2xl border-3 py-4 px-2 flex flex-col items-center gap-1 transition"
              :class="quizOptClass(opt)"
              @click="answerQuiz(opt)"
            >
              <span class="text-4xl">{{ opt.emoji }}</span>
              <span class="text-xs font-extrabold text-stone-700">{{ opt.cn }}</span>
            </button>
          </div>
        </template>

        <template v-else>
          <div class="text-center space-y-3">
            <div class="text-5xl">{{ quiz.correct >= 4 ? '🏆' : '🎉' }}</div>
            <h4 class="text-2xl font-extrabold text-stone-800">答对 {{ quiz.correct }} / {{ quiz.items.length }} 题！</h4>
            <div class="text-sm font-extrabold text-violet-700">
              {{ quiz.reward > 0 ? `奖励 +${quiz.reward}⭐` : quiz.limitReached ? '今日该主题奖励已领满，练习真认真！' : '再多练练就能拿星星哦！' }}
              <span v-if="quiz.droppedCandy"> · 掉落 1 颗 🍬 英语糖果</span>
            </div>
            <button
              type="button"
              class="btn-bounce w-full h-12 rounded-2xl bg-violet-600 text-white font-extrabold"
              @click="quiz = null"
            >
              开心收下！
            </button>
          </div>
        </template>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, onDeactivated, onBeforeUnmount } from 'vue'
import { VOCAB_CATEGORIES, ENGLISH_VOCAB_BANK } from '../data/englishBank.js'
import { store, recordStat, rewardStars, rewardPetFromActivity, todayStr, ensureDailyExtra, addWrongQuestion, saveProfile } from '../store/app.js'
import { launchConfetti } from '../store/ui.js'
import { speak, playCorrectSound, playWrongSound, playCelebrateSound } from '../utils/audio.js'

const activeCat = ref('all')
const keyword = ref('')
const expandedKey = ref('')
const playingKey = ref('')
let playTimer = null

const filteredWords = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return ENGLISH_VOCAB_BANK.filter((w) => {
    if (activeCat.value !== 'all' && w.cat !== activeCat.value) return false
    if (!kw) return true
    return w.word.toLowerCase().includes(kw) || w.cn.includes(kw)
  })
})

function speakWord(w) {
  if (!w) return
  playingKey.value = `${w.cat}-${w.word}`
  clearTimeout(playTimer)
  playTimer = setTimeout(() => {
    playingKey.value = ''
  }, 900)
  speak(w.word, 'en-US', 0.85, `en_${w.word.toLowerCase()}`)
}

function speakSentence(w) {
  if (!w?.ex) return
  speak(w.ex, 'en-US', 0.85)
}

function toggleExpand(key) {
  expandedKey.value = expandedKey.value === key ? '' : key
}

// ---- 本主题听音小测 ----
const quiz = ref(null)
let quizTimer = null

function closeQuiz() {
  clearTimeout(quizTimer)
  quiz.value = null
}

function shuffle(arr) {
  return [...arr].sort(() => Math.random() - 0.5)
}

function dedupeByWord(list) {
  const seen = new Set()
  const out = []
  for (const item of list) {
    const k = String(item.word || '').toLowerCase()
    if (!k || seen.has(k)) continue
    seen.add(k)
    out.push(item)
  }
  return out
}

function startQuiz() {
  clearTimeout(quizTimer)
  const rawPool = filteredWords.value.length >= 4 ? filteredWords.value : ENGLISH_VOCAB_BANK
  const pool = dedupeByWord(rawPool)
  const targets = shuffle(pool).slice(0, Math.min(5, pool.length))
  const items = targets.map((t) => {
    const distractors = shuffle(pool.filter((x) => x.word.toLowerCase() !== t.word.toLowerCase())).slice(0, 3)
    return { target: t, options: shuffle([t, ...distractors]) }
  })
  quiz.value = { idx: 0, items, correct: 0, locked: false, selected: null, done: false, reward: 0 }
  speakWord(items[0].target)
}

function quizOptClass(opt) {
  const qz = quiz.value
  if (!qz || !qz.locked) return 'bg-violet-50/50 border-violet-200 hover:border-violet-400'
  const t = qz.items[qz.idx].target
  if (opt.word === t.word) return 'bg-emerald-100 border-emerald-400'
  if (opt.word === qz.selected) return 'bg-rose-100 border-rose-400'
  return 'bg-stone-50 border-stone-200 opacity-50'
}

function answerQuiz(opt) {
  const qz = quiz.value
  if (!qz || qz.locked) return
  qz.locked = true
  qz.selected = opt.word
  const ok = opt.word === qz.items[qz.idx].target.word
  recordStat('english', ok)
  if (ok) {
    qz.correct++
    playCorrectSound()
  } else {
    playWrongSound()
    const item = qz.items[qz.idx]
    const target = item.target
    addWrongQuestion({
      type: '英语单词',
      subject: 'english',
      prompt: `"${target.word}" 的意思是？`,
      answer: `${target.emoji} ${target.cn}`,
      options: item.options.map((o) => `${o.emoji} ${o.cn}`),
    })
  }
  clearTimeout(quizTimer)
  quizTimer = setTimeout(() => {
    if (!quiz.value) return
    if (qz.idx + 1 >= qz.items.length) {
      qz.done = true
      // 防刷：0 分不给星星与糖果；每个主题每日最多领 2 次奖励
      const today = todayStr()
      const extra = ensureDailyExtra(store.profile)
      const used = Number(extra?.engVocabCounts?.[activeCat.value]) || 0
      const stars = qz.correct > 0 && used < 2 ? qz.correct : 0
      qz.reward = stars
      qz.limitReached = qz.correct > 0 && used >= 2
      qz.droppedCandy = false
      if (stars > 0) {
        const attemptNo = used + 1
        if (extra?.engVocabCounts) extra.engVocabCounts[activeCat.value] = attemptNo
        saveProfile()
        rewardStars(stars, 'english', {
          refKey: `eng_vocab_quiz:${activeCat.value}:${today}:${attemptNo}`,
          reason: `英语单词图卡小测（${qz.correct}/${qz.items.length}）`,
          skillTrack: 'english',
          skipPetExp: true,
          skipFoodDrop: true,
        })
        if (qz.correct >= 3) {
          qz.droppedCandy = true
          rewardPetFromActivity({
            rawExp: Math.max(10, qz.correct * 6),
            subject: 'english',
            moodDelta: 10,
          })
        } else {
          rewardPetFromActivity({
            rawExp: Math.max(4, qz.correct * 3),
            subject: null,
            moodDelta: 5,
          })
        }
        playCelebrateSound()
        launchConfetti()
      }
    } else {
      qz.idx++
      qz.locked = false
      qz.selected = null
      speakWord(qz.items[qz.idx].target)
    }
  }, 700)
}

onDeactivated(() => {
  clearTimeout(playTimer)
  clearTimeout(quizTimer)
})

onBeforeUnmount(() => {
  clearTimeout(playTimer)
  clearTimeout(quizTimer)
})
</script>
