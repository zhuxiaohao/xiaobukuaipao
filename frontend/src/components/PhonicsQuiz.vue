<template>
  <div class="bg-white border-2 border-indigo-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
    <!-- 模式切换 -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          class="btn-bounce px-3.5 py-1.5 rounded-xl text-xs font-extrabold border-2 touch-hit-expand"
          :class="mode === 'combo' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-indigo-700 border-indigo-200'"
          @click="switchMode('combo')"
        >
          🎧 听音选字母组合
        </button>
        <button
          type="button"
          class="btn-bounce px-3.5 py-1.5 rounded-xl text-xs font-extrabold border-2 touch-hit-expand"
          :class="mode === 'rhyme' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-emerald-700 border-emerald-200'"
          @click="switchMode('rhyme')"
        >
          🧩 押韵词家族
        </button>
      </div>
      <div class="text-xs font-extrabold text-indigo-600 bg-indigo-50 border border-indigo-100 px-3 py-1 rounded-full">
        已过关 {{ wins }} 题
      </div>
    </div>

    <div v-if="loading" class="text-center py-8 text-sm font-bold text-stone-500">正在加载拼读题库…</div>

    <!-- 模式 A：听音选字母组合 -->
    <div v-else-if="mode === 'combo' && comboQ" class="max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-4 items-center text-center">
      <div class="space-y-3">
        <div class="text-xs font-bold text-indigo-500">听发音，选出缺掉的字母组合 (+2⭐)</div>
        <div class="tablet-compact-emoji text-6xl leading-none">{{ comboQ.item.emoji }}</div>
        <div class="flex items-center justify-center gap-3">
          <button
            type="button"
            class="btn-bounce tablet-touch-btn w-14 h-14 rounded-full bg-indigo-500 text-white text-2xl shadow-md flex items-center justify-center"
            @click="playComboAudio"
          >
            🔊
          </button>
          <div class="text-left">
            <div class="text-3xl font-extrabold tracking-widest text-indigo-950 font-mono">{{ comboQ.masked }}</div>
            <div class="text-xs font-bold text-stone-500 mt-0.5">{{ comboQ.item.cn }} <span v-if="comboQ.item.ipa" class="font-mono text-stone-500">{{ comboQ.item.ipa }}</span></div>
          </div>
        </div>
      </div>

      <div class="space-y-3">
        <div class="grid grid-cols-2 gap-2.5">
          <button
            v-for="opt in comboQ.options"
            :key="opt"
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[56px] py-3.5 rounded-2xl border-2 text-xl font-extrabold font-mono transition"
            :class="comboOptClass(opt)"
            :disabled="comboLocked"
            @click="answerCombo(opt)"
          >
            {{ opt }}
          </button>
        </div>

        <div class="min-h-[22px] text-sm font-extrabold" :class="comboFeedback.cls">{{ comboFeedback.text }}</div>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn px-5 py-2 rounded-xl bg-indigo-100 text-indigo-700 text-xs font-extrabold"
          @click="nextComboQuestion"
        >
          换一题 ↻
        </button>
      </div>
    </div>

    <!-- 模式 B：押韵词家族分类 -->
    <div v-else-if="mode === 'rhyme' && rhymeRound" class="max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
      <div class="space-y-3">
        <div class="text-center lg:text-left space-y-1">
          <div class="text-xs font-bold text-emerald-700">把每个单词放进正确的押韵家族（全部放对 +3⭐）</div>
          <div class="text-[11px] font-bold text-stone-500">进度：{{ rhymeSolvedCount }} / {{ rhymeRound.cards.length }}</div>
        </div>

        <!-- 待分类单词卡 -->
        <div v-if="pendingRhymeCards.length" class="flex flex-wrap justify-center lg:justify-start gap-2">
          <button
            v-for="card in pendingRhymeCards"
            :key="card.word"
            type="button"
            class="btn-bounce tablet-touch-btn px-3.5 py-2.5 rounded-2xl border-2 text-sm font-extrabold flex items-center gap-1.5 transition"
            :class="selectedRhyme?.word === card.word ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' : 'bg-white border-indigo-200 text-indigo-900 hover:bg-indigo-50'"
            @click="selectRhymeCard(card)"
          >
            <span class="text-lg">{{ card.emoji }}</span>
            <span>{{ card.word }}</span>
          </button>
        </div>

        <div class="min-h-[22px] text-center lg:text-left text-sm font-extrabold" :class="rhymeFeedback.cls">{{ rhymeFeedback.text }}</div>
        <div class="flex justify-center lg:justify-start">
          <button
            type="button"
            class="btn-bounce tablet-touch-btn px-5 py-2 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-extrabold"
            @click="initRhymeRound"
          >
            🔄 换两组押韵家族
          </button>
        </div>
      </div>

      <!-- 两个家族篮子 -->
      <div class="grid grid-cols-2 gap-3">
        <button
          v-for="fam in rhymeRound.families"
          :key="fam"
          type="button"
          class="btn-bounce rounded-2xl border-2 p-3 text-center transition space-y-2 min-h-[132px]"
          :class="activeBucketClass(fam)"
          @click="assignToFamily(fam)"
        >
          <div class="text-2xl font-extrabold text-emerald-800 font-mono">{{ fam }}</div>
          <div class="text-[11px] font-bold text-stone-500">点击把选中单词放入这里</div>
          <div class="flex flex-wrap justify-center gap-1.5 pt-1">
            <span
              v-for="cw in rhymePlaced[fam] || []"
              :key="cw.word"
              class="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-extrabold"
            >
              {{ cw.emoji }} {{ cw.word }}
            </span>
          </div>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onActivated, onBeforeUnmount, onDeactivated } from 'vue'
import { recordStat, rewardStars } from '../store/app.js'
import { launchConfetti } from '../store/ui.js'
import { speak, stopSpeaking, playCorrectSound, playWrongSound, playCelebrateSound } from '../utils/audio.js'
import { shuffle } from '../../../shared/date-rng.mjs'
import { useManagedTimers } from '../composables/useManagedTimers.js'

const { setTimeoutSafe, clearTimeoutSafe } = useManagedTimers()

const mode = ref('combo')
const loading = ref(true)
const bank = ref([])
const wins = ref(0)

// =========================================================================
// 模式 A：听音选字母组合（blends + magic_e）
// =========================================================================
const comboQ = ref(null)
const comboLocked = ref(false)
const comboPicked = ref('')
const comboFeedback = reactive({ text: '', cls: '' })
let comboTimer = null

function maskWord(word, pattern) {
  const w = String(word || '').toLowerCase()
  const p = String(pattern || '').toLowerCase()
  if (p.includes('_')) {
    const [vowel, end] = p.split('_')
    const re = new RegExp(`${vowel}([a-z])${end}$`)
    if (re.test(w)) return w.replace(re, '_$1_')
  }
  const idx = w.indexOf(p)
  if (idx >= 0) {
    return `${w.slice(0, idx)}${'_'.repeat(p.length)}${w.slice(idx + p.length)}`
  }
  return w.replace(/[aeiou]/, '_')
}

function nextComboQuestion() {
  clearTimeoutSafe(comboTimer)
  comboLocked.value = false
  comboPicked.value = ''
  comboFeedback.text = ''
  comboFeedback.cls = ''

  const pool = bank.value.filter((x) => x.stage === 'blends' || x.stage === 'magic_e')
  if (!pool.length) {
    comboQ.value = null
    return
  }
  const item = pool[Math.floor(Math.random() * pool.length)]
  const sameStagePatterns = [...new Set(pool.filter((x) => x.stage === item.stage && x.pattern !== item.pattern).map((x) => x.pattern))]
  const otherPatterns = [...new Set(pool.filter((x) => x.stage !== item.stage && x.pattern !== item.pattern).map((x) => x.pattern))]
  const distractors = [...shuffle(sameStagePatterns), ...shuffle(otherPatterns)].slice(0, 3)
  comboQ.value = {
    item,
    masked: maskWord(item.word, item.pattern),
    options: shuffle([item.pattern, ...distractors]),
  }
}

function playComboAudio() {
  const w = comboQ.value?.item?.word
  if (w) speak(w, 'en-US', 0.85, `en_${w.toLowerCase()}`)
}

function comboOptClass(opt) {
  if (!comboLocked.value && !comboPicked.value) return 'bg-indigo-50/70 border-indigo-200 text-indigo-900 hover:border-indigo-400'
  if (opt === comboQ.value?.item?.pattern && comboLocked.value) return 'bg-emerald-100 border-emerald-400 text-emerald-800'
  if (opt === comboPicked.value && opt !== comboQ.value?.item?.pattern) return 'bg-rose-100 border-rose-400 text-rose-700 animate-shake'
  return 'bg-stone-50 border-stone-200 text-stone-500'
}

function answerCombo(opt) {
  if (!comboQ.value || comboLocked.value) return
  comboPicked.value = opt
  const right = opt === comboQ.value.item.pattern
  if (right) {
    comboLocked.value = true
    wins.value++
    playCorrectSound()
    playComboAudio()
    recordStat('english', true, 'phonics')
    rewardStars(2, 'english', { reason: `自然拼读组合：${comboQ.value.item.word}`, skillTrack: 'english' })
    comboFeedback.text = `🎉 选对啦！${comboQ.value.item.word} (${comboQ.value.item.pattern}) (+2⭐)`
    comboFeedback.cls = 'text-emerald-600'
    comboTimer = setTimeoutSafe(() => nextComboQuestion(), 1200)
  } else {
    playWrongSound()
    recordStat('english', false, 'phonics')
    comboFeedback.text = '💡 再听一遍发音，想想是哪个组合哦～'
    comboFeedback.cls = 'text-rose-500'
  }
}

// =========================================================================
// 模式 B：押韵词家族分类（cvc）
// =========================================================================
const rhymeRound = ref(null)
const selectedRhyme = ref(null)
const rhymePlaced = reactive({})
const rhymeWrongFam = ref('')
const rhymeFeedback = reactive({ text: '', cls: '' })
let rhymeTimer = null
let rhymeWrongTimer = null

const rhymeSolvedCount = computed(() =>
  Object.values(rhymePlaced).reduce((sum, arr) => sum + (arr?.length || 0), 0),
)
const pendingRhymeCards = computed(() => {
  if (!rhymeRound.value) return []
  const placedWords = new Set(Object.values(rhymePlaced).flat().map((c) => c.word))
  return rhymeRound.value.cards.filter((c) => !placedWords.has(c.word))
})

function initRhymeRound() {
  clearTimeoutSafe(rhymeTimer)
  selectedRhyme.value = null
  rhymeWrongFam.value = ''
  rhymeFeedback.text = ''
  rhymeFeedback.cls = ''
  for (const k of Object.keys(rhymePlaced)) delete rhymePlaced[k]

  const cvc = bank.value.filter((x) => x.stage === 'cvc')
  const byPat = new Map()
  for (const item of cvc) {
    if (!byPat.has(item.pattern)) byPat.set(item.pattern, [])
    byPat.get(item.pattern).push(item)
  }
  const bigFams = [...byPat.entries()].filter(([, list]) => list.length >= 3)
  const validFams = bigFams.length >= 2 ? bigFams : [...byPat.entries()].filter(([, list]) => list.length >= 2)
  if (validFams.length < 2) {
    rhymeRound.value = null
    return
  }
  const picked = shuffle(validFams).slice(0, 2)
  const families = picked.map(([pat]) => pat)
  const cards = shuffle(picked.flatMap(([, list]) => shuffle(list).slice(0, 3)))
  for (const fam of families) rhymePlaced[fam] = []
  rhymeRound.value = { families, cards }
}

function activeBucketClass(fam) {
  if (rhymeWrongFam.value === fam) return 'bg-rose-50 border-rose-400 animate-shake'
  if (selectedRhyme.value) return 'bg-emerald-50/70 border-emerald-400 hover:bg-emerald-100/70'
  return 'bg-emerald-50/30 border-emerald-200'
}

function selectRhymeCard(card) {
  selectedRhyme.value = card
  speak(card.word, 'en-US', 0.85, `en_${card.word.toLowerCase()}`)
  rhymeFeedback.text = `已选中「${card.word}」，请点击上方对应的押韵家族`
  rhymeFeedback.cls = 'text-indigo-600'
}

function assignToFamily(fam) {
  if (!selectedRhyme.value || !rhymeRound.value) {
    rhymeFeedback.text = '👆 先点选下方一个单词卡'
    rhymeFeedback.cls = 'text-amber-600'
    return
  }
  const card = selectedRhyme.value
  if (card.pattern === fam) {
    rhymePlaced[fam].push(card)
    selectedRhyme.value = null
    playCorrectSound()
    recordStat('english', true, 'phonics')
    if (pendingRhymeCards.value.length === 0) {
      wins.value++
      playCelebrateSound()
      launchConfetti()
      rewardStars(3, 'english', { reason: `自然拼读押韵分类（${rhymeRound.value.families.join(' / ')}）`, skillTrack: 'english' })
      rhymeFeedback.text = '🎉 全部分类正确！奖励 +3⭐，即将开始下一组'
      rhymeFeedback.cls = 'text-emerald-600'
      rhymeTimer = setTimeoutSafe(() => initRhymeRound(), 1400)
    } else {
      rhymeFeedback.text = `✅ 放对啦！${card.word} 属于 ${fam} 家族`
      rhymeFeedback.cls = 'text-emerald-600'
    }
  } else {
    rhymeWrongFam.value = fam
    playWrongSound()
    recordStat('english', false, 'phonics')
    rhymeFeedback.text = `💡 再读一遍「${card.word}」，尾音和 ${fam} 不一样哦`
    rhymeFeedback.cls = 'text-rose-500'
    clearTimeoutSafe(rhymeWrongTimer)
    rhymeWrongTimer = setTimeoutSafe(() => {
      if (rhymeWrongFam.value === fam) rhymeWrongFam.value = ''
    }, 650)
  }
}

function switchMode(next) {
  mode.value = next
  if (next === 'combo' && !comboQ.value) nextComboQuestion()
  if (next === 'rhyme' && !rhymeRound.value) initRhymeRound()
}

onMounted(async () => {
  try {
    const mod = await import('../data/phonicsBank.js')
    bank.value = mod.PHONICS_BANK || []
  } finally {
    loading.value = false
    nextComboQuestion()
    initRhymeRound()
  }
})

function clearPhonicsAudioAndTimers() {
  stopSpeaking()
  clearTimeoutSafe(comboTimer)
  clearTimeoutSafe(rhymeTimer)
  clearTimeoutSafe(rhymeWrongTimer)
}

onActivated(() => {
  if (comboLocked.value) nextComboQuestion()
  if (rhymeRound.value && pendingRhymeCards.value.length === 0) initRhymeRound()
})
onDeactivated(clearPhonicsAudioAndTimers)
onBeforeUnmount(clearPhonicsAudioAndTimers)
</script>
