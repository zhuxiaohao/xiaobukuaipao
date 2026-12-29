<template>
  <section class="space-y-4">
    <!-- 顶部说明 + 3 模式切换 + 场景切换 -->
    <div class="bg-white border-2 border-indigo-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="text-lg sm:text-xl font-extrabold text-indigo-900">💬 日常情景小句型</h3>
          <p class="text-xs text-stone-500 mt-1">12 大场景 · {{ totalSentenceCount }} 句 · {{ totalPairCount }} 组对话 · 支持跟读、连词成句与问答测验</p>
        </div>
        <button
          type="button"
          class="btn-bounce text-xs font-extrabold px-3 py-1.5 rounded-xl border-2 touch-hit-expand"
          :class="showCn ? 'bg-indigo-500 border-indigo-500 text-white' : 'bg-white border-indigo-200 text-indigo-700'"
          @click="showCn = !showCn"
        >
          {{ showCn ? '隐藏中文' : '显示中文' }}
        </button>
      </div>

      <!-- 数据源切换：本学期单元句型 / 12 大生活情景 -->
      <div v-if="textbookSentenceUnits.length" class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-extrabold border-2 transition"
          :class="dialogSource === 'textbook' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-emerald-700 border-emerald-200'"
          @click="dialogSource = 'textbook'"
        >
          📘 本学期单元句型（{{ textbookSentenceCount }} 句）
        </button>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-extrabold border-2 transition"
          :class="dialogSource === 'scenes' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-indigo-700 border-indigo-200'"
          @click="dialogSource = 'scenes'"
        >
          💬 12 大生活情景
        </button>
      </div>

      <!-- 本学期单元核心句型速练 -->
      <div v-if="dialogSource === 'textbook' && textbookSentenceUnits.length" class="space-y-3 pt-1">
        <div v-for="u in textbookSentenceUnits" :key="u.id" class="bg-emerald-50/60 border-2 border-emerald-200 rounded-2xl p-3.5 space-y-2">
          <div class="text-xs font-extrabold text-emerald-900">📘 {{ u.title }}</div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
            <div
              v-for="(s, si) in u.keySentences"
              :key="si"
              class="bg-white border border-emerald-100 rounded-xl p-3 flex items-start justify-between gap-2"
            >
              <div class="min-w-0 space-y-0.5">
                <div class="text-xs sm:text-sm font-extrabold text-stone-800 break-words">{{ s.en }}</div>
                <div v-show="showCn" class="text-xs font-bold text-stone-500">{{ s.cn }}</div>
                <div v-if="s.pattern" class="text-[11px] font-bold text-emerald-700">句型：{{ s.pattern }}</div>
              </div>
              <button
                type="button"
                class="btn-bounce tablet-touch-btn min-w-[44px] min-h-[44px] rounded-xl bg-emerald-50 text-emerald-700 text-sm shrink-0"
                title="朗读句型"
                @click="speak(s.en, 'en-US', 0.85, sentenceAudioKey(s.en))"
              >
                🔊
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- 3 模式切换 -->
      <div v-if="dialogSource === 'scenes'" class="bg-indigo-50 p-1 rounded-2xl">
        <ScrollPillBar
          :active-key="mode"
          fade-from-class="from-indigo-50"
          track-class="flex gap-1"
        >
          <button
            v-for="m in MODES"
            :key="m.id"
            :data-pill-active="mode === m.id ? 'true' : undefined"
            type="button"
            class="btn-bounce flex-auto shrink-0 py-2 px-3 rounded-xl text-xs font-extrabold whitespace-nowrap transition"
            :class="mode === m.id ? 'bg-white text-indigo-700 shadow-2xs' : 'text-indigo-700/70'"
            @click="switchMode(m.id)"
          >
            {{ m.label }}
          </button>
        </ScrollPillBar>
      </div>

      <!-- 场景筛选 -->
      <ScrollPillBar
        v-if="dialogSource === 'scenes'"
        :active-key="activeScene"
        fade-from-class="from-white"
        :show-chevron-hint="true"
        track-class="flex gap-1.5 pb-1"
      >
        <button
          v-if="mode !== 'read'"
          :data-pill-active="activeScene === 'all' ? 'true' : undefined"
          type="button"
          class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 touch-hit-expand"
          :class="activeScene === 'all' ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-indigo-100 text-indigo-800'"
          @click="selectScene('all')"
        >
          🌟 全部场景
        </button>
        <button
          v-for="s in SCENES"
          :key="s.id"
          :data-pill-active="activeScene === s.id ? 'true' : undefined"
          type="button"
          class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 touch-hit-expand"
          :class="activeScene === s.id ? 'bg-indigo-500 border-indigo-500 text-white shadow-2xs' : 'bg-white border-indigo-100 text-indigo-800 hover:bg-indigo-50'"
          @click="selectScene(s.id)"
        >
          {{ s.icon }} {{ s.label }}
        </button>
      </ScrollPillBar>
    </div>

    <!-- ==================== 模式 1：情景跟读 ==================== -->
    <template v-if="dialogSource === 'scenes' && mode === 'read'">
      <div v-if="currentPairs.length" class="space-y-2.5">
        <div class="text-xs font-extrabold text-indigo-800 px-1">🎭 情景小对话（一键连播，或扮演 B 角跟读录音）</div>
        <div
          v-for="(pair, pi) in visiblePairs"
          :key="pi"
          class="bg-indigo-50/70 border-2 border-indigo-200 rounded-2xl p-3.5 space-y-2"
        >
          <div class="text-xs sm:text-sm font-extrabold text-indigo-900">
            A: {{ pair.a.en }} <span v-show="showCn" class="text-stone-500 font-bold">({{ pair.a.cn }})</span>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <div class="font-extrabold text-emerald-800 min-w-0">
              B: {{ pair.b.en }} <span v-show="showCn" class="text-stone-500 font-bold">({{ pair.b.cn }})</span>
            </div>
            <button
              type="button"
              class="btn-bounce shrink-0 px-2.5 py-1 rounded-xl text-[11px] font-extrabold border-2 touch-hit-expand"
              :class="roleplayIdx === pi && rec.state.recording ? 'animate-pulse bg-rose-500 text-white border-rose-500' : 'bg-white text-rose-700 border-rose-200'"
              @click="startRoleplay(pair, pi)"
            >
              {{ roleplayIdx === pi && rec.state.recording ? '⏹️ 停止录音' : '🎙️ 扮演 B 角跟读' }}
            </button>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              class="btn-bounce bg-indigo-500 text-white font-extrabold px-3 py-1.5 rounded-xl text-xs touch-hit-expand"
              @click="playPair(pair)"
            >
              🔊 播放整段对话
            </button>
            <button
              v-show="roleplayIdx === pi && rec.state.hasUrl"
              type="button"
              class="btn-bounce bg-sky-50 text-sky-700 border border-sky-300 font-extrabold px-3 py-1.5 rounded-xl text-xs touch-hit-expand"
              @click="rec.play"
            >
              ▶️ 回放我的 B 角
            </button>
            <span v-if="roleplayHint && roleplayIdx === pi" class="text-[11px] font-bold text-rose-600">{{ roleplayHint }}</span>
          </div>
        </div>
        <button
          v-if="currentPairs.length > 2"
          type="button"
          class="btn-bounce w-full py-2.5 rounded-2xl bg-indigo-50 border-2 border-indigo-200 text-indigo-700 text-xs font-extrabold"
          @click="showAllPairs = !showAllPairs"
        >
          {{ showAllPairs ? '收起部分对话 ▲' : `展开全部 ${currentPairs.length} 组情景对话 ▼` }}
        </button>
      </div>

      <!-- 句型列表 -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div
          v-for="item in currentSentences"
          :key="item.en"
          class="bg-white border-2 rounded-3xl p-4 shadow-sm space-y-3"
          :class="practiced.includes(item.en) ? 'border-emerald-300 bg-emerald-50/30' : 'border-indigo-100'"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="space-y-1 min-w-0">
              <div class="text-base sm:text-lg font-extrabold text-indigo-950 leading-snug">{{ item.en }}</div>
              <div v-show="showCn" class="text-xs font-bold text-stone-500">{{ item.cn }}</div>
            </div>
            <span class="text-2xl shrink-0">{{ item.emoji }}</span>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              class="btn-bounce bg-indigo-500 text-white font-extrabold px-3.5 py-2 rounded-xl text-xs"
              @click="playSentence(item)"
            >
              🔊 听发音
            </button>
            <button
              type="button"
              class="btn-bounce font-extrabold px-3.5 py-2 rounded-xl text-xs border-2"
              :class="practiced.includes(item.en) ? 'bg-emerald-100 border-emerald-300 text-emerald-700' : 'bg-amber-50 border-amber-200 text-amber-800'"
              @click="markPracticed(item)"
            >
              {{ practiced.includes(item.en) ? '✅ 已跟读' : '✓ 我读完啦 (+1⭐)' }}
            </button>
          </div>
        </div>
      </div>

      <!-- 底部录音练习工具栏 -->
      <div class="bg-rose-50/70 border-2 border-rose-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2">
        <div class="text-xs font-extrabold text-rose-800">🎙️ 想听听自己的英语发音？点右侧录音试一试</div>
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="btn-bounce font-extrabold px-4 py-2 rounded-xl text-xs border-2"
            :class="rec.state.recording ? 'animate-pulse bg-rose-500 text-white border-rose-500' : 'bg-white text-rose-700 border-rose-300'"
            @click="rec.toggle"
          >
            {{ rec.state.recording ? '⏹️ 停止录音' : '🎙️ 开始录音' }}
          </button>
          <button
            v-show="rec.state.hasUrl"
            type="button"
            class="btn-bounce bg-sky-50 text-sky-700 border-2 border-sky-300 font-extrabold px-3.5 py-2 rounded-xl text-xs"
            @click="rec.play"
          >
            ▶️ 回放
          </button>
        </div>
      </div>
    </template>

    <!-- ==================== 模式 2：连词成句 ==================== -->
    <div v-else-if="dialogSource === 'scenes' && mode === 'scramble' && scrambleQ" class="bg-white border-2 border-indigo-200 rounded-3xl p-4 sm:p-6 shadow-sm space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
        <span class="text-indigo-600">🧩 按顺序点击词块拼出整句 (+2⭐)</span>
        <span class="text-emerald-700">已过关 {{ scrambleWins }} 句</span>
      </div>

      <div class="text-center space-y-2">
        <div class="text-4xl">{{ scrambleQ.item.emoji }}</div>
        <div v-show="showCn" class="text-base sm:text-lg font-extrabold text-stone-800">{{ scrambleQ.item.cn }}</div>
        <button
          type="button"
          class="btn-bounce mx-auto px-4 py-2 rounded-2xl bg-indigo-500 text-white text-xs sm:text-sm font-extrabold"
          @click="playSentence(scrambleQ.item)"
        >
          🔊 听整句发音
        </button>
      </div>

      <!-- 已选句子区域 -->
      <div class="min-h-[60px] bg-indigo-50/60 border-2 border-dashed border-indigo-300 rounded-2xl p-3 flex flex-wrap gap-2 items-center justify-center">
        <span v-if="!scramblePicked.length" class="text-xs font-bold text-indigo-300">点击下方词块拼在这里…</span>
        <button
          v-for="(tile, idx) in scramblePicked"
          :key="'p-' + tile.id"
          type="button"
          class="btn-bounce px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-extrabold text-sm shadow-xs touch-hit-expand"
          @click="removeScrambleWord(idx)"
        >
          {{ tile.text }}
        </button>
      </div>

      <!-- 候选词块池 -->
      <div class="flex flex-wrap justify-center gap-2">
        <button
          v-for="tile in scrambleTiles"
          :key="tile.id"
          type="button"
          class="btn-bounce px-3.5 py-2 rounded-xl border-2 font-extrabold text-sm transition"
          :class="tile.used ? 'bg-stone-100 border-stone-200 text-stone-500 line-through opacity-75' : 'bg-white border-amber-300 text-stone-800 hover:bg-amber-50'"
          :disabled="tile.used || scrambleLocked"
          @click="pickScrambleWord(tile)"
        >
          {{ tile.text }}
        </button>
      </div>

      <div class="flex flex-wrap justify-center gap-2 pt-1">
        <button type="button" class="btn-bounce px-3.5 py-2 rounded-xl bg-amber-100 text-amber-800 text-xs font-extrabold" :disabled="scrambleLocked" @click="hintNextScrambleWord">
          💡 提示下一个词
        </button>
        <button type="button" class="btn-bounce px-3.5 py-2 rounded-xl bg-stone-100 text-stone-600 text-xs font-bold" :disabled="scrambleLocked" @click="resetScrambleSelection">
          清空重拼
        </button>
        <button type="button" class="btn-bounce px-3.5 py-2 rounded-xl bg-indigo-100 text-indigo-700 text-xs font-extrabold" @click="nextScrambleQuestion">
          换一句 ↻
        </button>
      </div>
      <div class="min-h-[22px] text-center text-sm font-extrabold" :class="scrambleFeedback.cls">{{ scrambleFeedback.text }}</div>
    </div>

    <!-- ==================== 模式 3：情景问答测验 ==================== -->
    <div v-else-if="dialogSource === 'scenes' && mode === 'quiz' && pairQ" class="bg-white border-2 border-violet-200 rounded-3xl p-4 sm:p-6 shadow-sm space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
        <span class="text-violet-600">🎭 听上句，选出最合适的应答句 (+2⭐)</span>
        <span class="text-emerald-700">已答对 {{ quizWins }} 题</span>
      </div>

      <div class="bg-violet-50 border-2 border-violet-200 rounded-2xl p-4 text-center space-y-2">
        <button
          type="button"
          class="btn-bounce w-14 h-14 rounded-full bg-violet-600 text-white text-2xl mx-auto flex items-center justify-center shadow-sm"
          @click="speak(pairQ.pair.a.en, 'en-US', 0.85)"
        >
          🔊
        </button>
        <div class="text-lg sm:text-xl font-extrabold text-violet-950">A: {{ pairQ.pair.a.en }}</div>
        <div v-show="showCn" class="text-xs font-bold text-stone-500">{{ pairQ.pair.a.cn }}</div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          v-for="opt in pairQ.options"
          :key="opt.en"
          type="button"
          class="btn-bounce p-3.5 rounded-2xl border-2 text-left transition space-y-0.5"
          :class="pairOptClass(opt)"
          :disabled="pairLocked"
          @click="answerPairQuiz(opt)"
        >
          <div class="text-sm font-extrabold">B: {{ opt.en }}</div>
          <div v-show="showCn" class="text-xs font-bold opacity-80">{{ opt.cn }}</div>
        </button>
      </div>

      <div class="flex justify-center">
        <button type="button" class="btn-bounce px-4 py-2 rounded-xl bg-violet-100 text-violet-700 text-xs font-extrabold" @click="nextPairQuiz">
          下一题 ↻
        </button>
      </div>
      <div class="min-h-[22px] text-center text-sm font-extrabold" :class="pairFeedback.cls">{{ pairFeedback.text }}</div>
    </div>
  </section>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onActivated, onBeforeUnmount, onDeactivated } from 'vue'
import { store, curriculum, recordStat, rewardStars } from '../store/app.js'
import { speak, stopSpeaking, playMagicMergeSound, playCorrectSound, playWrongSound } from '../utils/audio.js'
import { sentenceAudioKey } from '../../../shared/audio-keys.mjs'
import { shuffle } from '../../../shared/date-rng.mjs'
import { useVoiceRecorder } from '../composables/useVoiceRecorder.js'
import { useManagedTimers } from '../composables/useManagedTimers.js'
import ScrollPillBar from './common/ScrollPillBar.vue'

const { setTimeoutSafe, clearTimeoutSafe } = useManagedTimers()

const MODES = [
  { id: 'read', label: '📖 情景跟读' },
  { id: 'scramble', label: '🧩 连词成句' },
  { id: 'quiz', label: '🎭 情景问答测验' },
]

const SCENES = ref([])
const SENTENCES = ref({})
const PAIRS = ref({})
const mode = ref('read')
const activeScene = ref('greet')
const dialogSource = ref('scenes')
const textbookSentenceUnits = computed(() =>
  (curriculum.value?.englishUnits || []).filter((u) => Array.isArray(u.keySentences) && u.keySentences.length),
)
const textbookSentenceCount = computed(() =>
  textbookSentenceUnits.value.reduce((s, u) => s + u.keySentences.length, 0),
)
const showAllPairs = ref(false)
const showCn = ref(true)
const rec = useVoiceRecorder('en_dialog')
const roleplayIdx = ref(-1)
const roleplayHint = ref('')
let roleplayTimer = null
let scrambleTimer = null
let pairTimer = null

const totalSentenceCount = computed(() => Object.values(SENTENCES.value).reduce((s, arr) => s + arr.length, 0))
const totalPairCount = computed(() => Object.values(PAIRS.value).reduce((s, arr) => s + arr.length, 0))

const allSentences = computed(() => Object.values(SENTENCES.value).flat())
const allPairs = computed(() => Object.values(PAIRS.value).flat())

// 从档案幂等键读取已跟读句子：刷新不丢、按儿童隔离、零额外存储字段
const practiced = computed(() =>
  (store.profile?.rewardEventKeys || [])
    .filter((k) => typeof k === 'string' && k.startsWith('en_dialog:'))
    .map((k) => k.slice('en_dialog:'.length)),
)

const currentSentences = computed(() =>
  activeScene.value === 'all' ? allSentences.value : (SENTENCES.value[activeScene.value] || []),
)
const currentPairs = computed(() =>
  activeScene.value === 'all' ? allPairs.value : (PAIRS.value[activeScene.value] || []),
)
const visiblePairs = computed(() => (showAllPairs.value ? currentPairs.value : currentPairs.value.slice(0, 2)))

function playPair(pair) {
  speak(`${pair.a.en} ${pair.b.en}`, 'en-US', 0.85)
}

function playSentence(item) {
  speak(item.en, 'en-US', 0.85)
}

function startRoleplay(pair, idx) {
  clearTimeoutSafe(roleplayTimer)
  if (roleplayIdx.value === idx && rec.state.recording) {
    rec.toggle()
    roleplayHint.value = '已录完，点击回放听听吧～'
    return
  }
  roleplayIdx.value = idx
  roleplayHint.value = '先听 A 句提问…'
  speak(pair.a.en, 'en-US', 0.85)
  roleplayTimer = setTimeoutSafe(() => {
    roleplayHint.value = '轮到你大声读 B 句啦！'
    if (!rec.state.recording) rec.toggle()
  }, Math.max(1200, Math.min(3000, pair.a.en.length * 75)))
}

function markPracticed(item) {
  if (practiced.value.includes(item.en)) {
    playSentence(item)
    return
  }
  playMagicMergeSound()
  rewardStars(1, 'english', {
    refKey: `en_dialog:${item.en}`,
    reason: `英语日常句型：${item.en}`,
    skillTrack: 'english',
  })
}

// =========================================================================
// 模式 2：连词成句（零新增数据，144 句全部可玩）
// =========================================================================
const scrambleQ = ref(null)
const scrambleTiles = ref([])
const scramblePicked = ref([])
const scrambleLocked = ref(false)
const scrambleWins = ref(0)
const scrambleFeedback = reactive({ text: '', cls: '' })

function tokenizeSentence(en) {
  return String(en || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
}

function nextScrambleQuestion() {
  clearTimeoutSafe(scrambleTimer)
  scrambleLocked.value = false
  scramblePicked.value = []
  scrambleFeedback.text = ''
  scrambleFeedback.cls = ''
  const pool = currentSentences.value.filter((s) => tokenizeSentence(s.en).length >= 2)
  if (!pool.length) {
    scrambleQ.value = null
    return
  }
  const item = pool[Math.floor(Math.random() * pool.length)]
  const tokens = tokenizeSentence(item.en)
  scrambleQ.value = { item, tokens }
  scrambleTiles.value = shuffle(tokens.map((text, idx) => ({ id: `${idx}-${text}`, text, used: false })))
}

function checkScrambleComplete() {
  if (!scrambleQ.value || scramblePicked.value.length !== scrambleQ.value.tokens.length) return
  const attempt = scramblePicked.value.map((t) => t.text).join(' ')
  const expected = scrambleQ.value.tokens.join(' ')
  if (attempt === expected) {
    scrambleLocked.value = true
    scrambleWins.value++
    playCorrectSound()
    playSentence(scrambleQ.value.item)
    recordStat('english', true, 'dialog')
    rewardStars(2, 'english', { reason: `日常句型连词成句：${scrambleQ.value.item.en}`, skillTrack: 'english' })
    scrambleFeedback.text = '🎉 拼句完全正确！+2⭐，即将进入下一句'
    scrambleFeedback.cls = 'text-emerald-600'
    scrambleTimer = setTimeoutSafe(() => nextScrambleQuestion(), 1400)
  } else {
    playWrongSound()
    recordStat('english', false, 'dialog')
    scrambleFeedback.text = '💡 语序不太对哦，点击上面的词块可以退回重排'
    scrambleFeedback.cls = 'text-rose-500'
  }
}

function pickScrambleWord(tile) {
  if (scrambleLocked.value || tile.used) return
  tile.used = true
  scramblePicked.value.push(tile)
  checkScrambleComplete()
}

function removeScrambleWord(idx) {
  if (scrambleLocked.value) return
  const [tile] = scramblePicked.value.splice(idx, 1)
  if (tile) tile.used = false
  scrambleFeedback.text = ''
}

function resetScrambleSelection() {
  if (scrambleLocked.value) return
  scramblePicked.value = []
  scrambleTiles.value.forEach((t) => { t.used = false })
  scrambleFeedback.text = ''
}

function hintNextScrambleWord() {
  if (scrambleLocked.value || !scrambleQ.value) return
  // 若已选前缀有误，先退回错误位置
  let keep = 0
  while (keep < scramblePicked.value.length && scramblePicked.value[keep].text === scrambleQ.value.tokens[keep]) {
    keep++
  }
  while (scramblePicked.value.length > keep) {
    const t = scramblePicked.value.pop()
    if (t) t.used = false
  }
  const want = scrambleQ.value.tokens[keep]
  if (!want) return
  const nextTile = scrambleTiles.value.find((t) => !t.used && t.text === want)
  if (nextTile) pickScrambleWord(nextTile)
}

// =========================================================================
// 模式 3：情景问答测验（84 组对话）
// =========================================================================
const pairQ = ref(null)
const pairPicked = ref('')
const pairLocked = ref(false)
const quizWins = ref(0)
const pairWrongAttempts = ref(0)
const pairFeedback = reactive({ text: '', cls: '' })

function nextPairQuiz() {
  clearTimeoutSafe(pairTimer)
  pairPicked.value = ''
  pairLocked.value = false
  pairWrongAttempts.value = 0
  pairFeedback.text = ''
  pairFeedback.cls = ''
  const pool = currentPairs.value.length ? currentPairs.value : allPairs.value
  if (!pool.length) {
    pairQ.value = null
    return
  }
  const pair = pool[Math.floor(Math.random() * pool.length)]
  const used = new Set([pair.b.en])
  const distractors = []
  for (const cand of shuffle(allPairs.value)) {
    if (distractors.length >= 3) break
    if (used.has(cand.b.en)) continue
    used.add(cand.b.en)
    distractors.push(cand.b)
  }
  pairQ.value = { pair, options: shuffle([pair.b, ...distractors]) }
}

function pairOptClass(opt) {
  if (!pairLocked.value && !pairPicked.value) return 'bg-violet-50/50 border-violet-200 text-stone-800 hover:border-violet-400'
  if (opt.en === pairQ.value?.pair?.b?.en && pairLocked.value) return 'bg-emerald-100 border-emerald-400 text-emerald-900'
  if (opt.en === pairPicked.value && opt.en !== pairQ.value?.pair?.b?.en) return 'bg-rose-100 border-rose-400 text-rose-800 animate-shake'
  return 'bg-stone-50 border-stone-200 text-stone-500'
}

function answerPairQuiz(opt) {
  if (!pairQ.value || pairLocked.value) return
  pairPicked.value = opt.en
  if (opt.en === pairQ.value.pair.b.en) {
    pairLocked.value = true
    quizWins.value++
    playCorrectSound()
    speak(opt.en, 'en-US', 0.85)
    recordStat('english', true, 'dialog')
    if (pairWrongAttempts.value === 0) {
      rewardStars(2, 'english', { reason: '英语情景问答测验', skillTrack: 'english' })
      pairFeedback.text = '🎉 回答非常地道！+2⭐，即将进入下一题'
    } else if (pairWrongAttempts.value === 1) {
      rewardStars(1, 'english', { reason: '英语情景问答订正', skillTrack: 'english' })
      pairFeedback.text = '✅ 选对啦！订正成功 +1⭐，即将进入下一题'
    } else {
      pairFeedback.text = '✅ 选对啦！（错超过1次不给星），即将进入下一题'
    }
    pairFeedback.cls = 'text-emerald-600'
    pairTimer = setTimeoutSafe(() => nextPairQuiz(), 1300)
  } else {
    playWrongSound()
    pairWrongAttempts.value += 1
    recordStat('english', false, 'dialog')
    pairFeedback.text = '💡 再读一遍 A 句，选一个最贴切的回应吧！'
    pairFeedback.cls = 'text-rose-500'
  }
}

function selectScene(id) {
  activeScene.value = id
  showAllPairs.value = false
  roleplayIdx.value = -1
  roleplayHint.value = ''
  if (mode.value === 'scramble') nextScrambleQuestion()
  if (mode.value === 'quiz') nextPairQuiz()
}

function switchMode(next) {
  mode.value = next
  if (next === 'read' && activeScene.value === 'all') activeScene.value = 'greet'
  if (next === 'scramble') nextScrambleQuestion()
  if (next === 'quiz') nextPairQuiz()
}

onMounted(async () => {
  const mod = await import('../data/englishDialogBank.js')
  SCENES.value = mod.DIALOG_SCENES
  SENTENCES.value = mod.DIALOG_SENTENCES
  PAIRS.value = mod.DIALOG_PAIRS || {}
  nextScrambleQuestion()
  nextPairQuiz()
})

function clearDialogAudioAndTimers() {
  stopSpeaking()
  clearTimeoutSafe(roleplayTimer)
  clearTimeoutSafe(scrambleTimer)
  clearTimeoutSafe(pairTimer)
}

onActivated(() => {
  if (scrambleLocked.value) nextScrambleQuestion()
  if (pairLocked.value) nextPairQuiz()
})
onDeactivated(clearDialogAudioAndTimers)
onBeforeUnmount(clearDialogAudioAndTimers)
</script>
