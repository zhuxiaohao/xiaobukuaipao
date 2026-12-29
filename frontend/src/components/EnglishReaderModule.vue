<template>
  <section class="space-y-4">
    <!-- 级别与主题筛选 -->
    <div class="bg-white border-4 border-indigo-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-3">
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 class="text-lg sm:text-xl font-extrabold text-indigo-900">📖 英语分级小短文</h3>
          <p class="text-xs text-stone-500 mt-1">逐句点读 · 点生词加入生词本 · 自动提醒复习</p>
        </div>
        <div class="bg-indigo-50 border border-indigo-200 rounded-2xl px-3 py-1.5 text-right shrink-0">
          <div class="text-[11px] font-bold text-indigo-600">已读通关</div>
          <div class="text-sm font-extrabold text-indigo-900 tabular-nums">{{ doneIds.length }} / 48</div>
        </div>
      </div>

      <div class="flex flex-wrap gap-2">
        <button
          v-for="lv in levels"
          :key="lv.id"
          type="button"
          class="btn-bounce tablet-touch-btn px-3.5 py-2 rounded-2xl text-xs sm:text-sm font-extrabold border-2 transition flex items-center gap-1.5"
          :class="activeLevel === lv.id ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs' : 'bg-white border-indigo-100 text-indigo-800 hover:bg-indigo-50'"
          @click="selectLevel(lv.id)"
        >
          <span>{{ lv.icon }} {{ lv.label }}</span>
          <span
            v-if="lv.id === recommendedLevel"
            class="text-[10px] px-1.5 py-0.5 rounded-full leading-none font-extrabold"
            :class="activeLevel === lv.id ? 'bg-white/25 text-white' : 'bg-amber-100 text-amber-800'"
          >
            推荐
          </span>
        </button>
      </div>

      <ScrollPillBar
        v-if="!activeStory"
        :active-key="activeTheme"
        fade-from-class="from-white"
        track-class="flex gap-1.5 pb-1"
      >
        <button
          v-for="th in themes"
          :key="th.id"
          type="button"
          :data-pill-active="activeTheme === th.id ? 'true' : undefined"
          class="btn-bounce tablet-touch-btn shrink-0 px-3 py-1.5 rounded-full text-xs font-extrabold border whitespace-nowrap"
          :class="activeTheme === th.id ? 'bg-indigo-500 border-indigo-500 text-white' : 'bg-indigo-50 border-indigo-100 text-indigo-700'"
          @click="activeTheme = th.id"
        >
          {{ th.icon }} {{ th.label }}
        </button>
      </ScrollPillBar>
    </div>

    <!-- 详情视图（横屏 lg+ 左右 7/5 分栏） -->
    <div v-if="activeStory" class="bg-white border-4 border-indigo-200 rounded-3xl p-4 sm:p-6 shadow-sm space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          class="btn-bounce tablet-touch-btn bg-stone-100 text-stone-600 font-extrabold text-xs sm:text-sm px-3.5 py-2 rounded-xl border border-stone-200"
          @click="closeStory"
        >
          ← 返回短文列表
        </button>
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="btn-bounce tablet-touch-btn text-xs sm:text-sm font-extrabold px-3.5 py-2 rounded-xl border-2"
            :class="isPlayingAll ? 'bg-indigo-600 border-indigo-700 text-white animate-pulse' : 'bg-indigo-50 border-indigo-200 text-indigo-800'"
            @click="togglePlayAll"
          >
            {{ isPlayingAll ? '⏹️ 停止' : '🔊 全文连播' }}
          </button>
          <button
            type="button"
            class="btn-bounce tablet-touch-btn text-xs font-extrabold px-3 py-2 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700"
            @click="speechRate = speechRate === 0.75 ? 0.9 : 0.75"
          >
            语速 {{ speechRate }}x
          </button>
          <button
            type="button"
            class="btn-bounce tablet-touch-btn text-xs font-extrabold px-3 py-2 rounded-xl border border-sky-200 bg-sky-50 text-sky-700"
            @click="showCn = !showCn"
          >
            {{ showCn ? '隐藏中文' : '显示中文' }}
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <!-- 左栏：短文正文 + 单词点查卡 -->
        <div class="lg:col-span-7 space-y-3 min-w-0">
          <div class="flex items-center gap-3">
            <span class="w-12 h-12 rounded-2xl bg-indigo-50 border-2 border-indigo-200 flex items-center justify-center text-3xl shrink-0">
              {{ activeStory.icon }}
            </span>
            <div class="min-w-0">
              <h4 class="text-lg sm:text-xl font-extrabold text-stone-800 leading-snug">{{ activeStory.title }}</h4>
              <div class="text-xs font-bold text-stone-500">{{ activeStory.titleCn }} · {{ activeStory.level }} · 约 {{ activeStory.wordCount }} 词</div>
            </div>
          </div>

          <div class="bg-indigo-50/50 border-2 border-indigo-100 rounded-2xl p-3.5 sm:p-4 space-y-3">
            <div
              v-for="(s, si) in activeStory.sentences"
              :key="si"
              class="rounded-2xl p-2.5 transition border"
              :class="playingIdx === si ? 'bg-white border-indigo-400 ring-2 ring-indigo-300' : 'bg-white/70 border-transparent hover:border-indigo-200'"
            >
              <div class="flex items-start gap-2">
                <button
                  type="button"
                  aria-label="朗读本句"
                  class="btn-bounce tablet-touch-btn w-11 h-11 rounded-full bg-indigo-100 text-indigo-700 text-xs shrink-0 mt-0.5 flex items-center justify-center"
                  @click="playSentence(si)"
                >
                  🔊
                </button>
                <div class="flex-1 min-w-0">
                  <p class="text-sm sm:text-base font-bold text-stone-800 leading-relaxed flex flex-wrap gap-x-1 gap-y-0.5">
                    <span
                      v-for="(tok, ti) in tokenizeSentence(s.en)"
                      :key="ti"
                      :class="isWordToken(tok) ? 'cursor-pointer rounded px-0.5 hover:bg-amber-200/70 transition ' + (isFocusWord(tok, s) ? 'underline decoration-amber-400 decoration-2 underline-offset-4 text-indigo-900' : '') : ''"
                      @click="onClickToken(tok)"
                    >{{ tok }}</span>
                  </p>
                  <p v-if="showCn" class="text-xs font-bold text-stone-500 mt-1 leading-relaxed">{{ s.cn }}</p>
                </div>
              </div>
            </div>
          </div>

          <!-- 点击单词释义与加生词本浮卡 -->
          <div v-if="selectedWord" class="bg-amber-50 border-2 border-amber-300 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="text-base font-extrabold text-amber-950">{{ selectedWord.word }}</span>
                <span v-if="selectedWord.ipa" class="text-xs font-mono text-stone-500">{{ selectedWord.ipa }}</span>
              </div>
              <div class="text-xs font-bold text-stone-700 mt-0.5">{{ selectedWord.cn || '已为你播放读音，点击右侧加入生词本反复复习！' }}</div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                class="btn-bounce tablet-touch-btn px-3 py-1.5 rounded-xl text-xs font-extrabold border-2"
                :class="isBookmarked(selectedWord.key) ? 'bg-amber-400 border-amber-500 text-amber-950' : 'bg-white border-amber-300 text-amber-800'"
                @click="onBookmarkWord(selectedWord.key)"
              >
                {{ isBookmarked(selectedWord.key) ? '★ 已在生词本' : '⭐ 加入生词本' }}
              </button>
              <button type="button" aria-label="关闭生词卡片" class="tablet-touch-btn min-h-[44px] min-w-[44px] text-xs font-bold text-stone-500 hover:text-stone-800 px-2 rounded-xl" @click="selectedWord = null">关闭</button>
            </div>
          </div>
          <div v-else class="text-[11px] font-bold text-stone-400 px-1">
            💡 点击正文里带黄色下划线或任意英文单词，就能听读音、看释义并一键加入生词本。
          </div>
        </div>

        <!-- 右栏：2-3 道阅读理解题 -->
        <div class="lg:col-span-5 bg-indigo-50/60 border-2 border-indigo-200 rounded-2xl p-4 space-y-3 min-w-0">
          <div class="flex items-center justify-between">
            <span class="text-sm font-extrabold text-indigo-900">📝 阅读小测（首次 +4⭐）</span>
            <span v-if="doneIds.includes(activeStory.id)" class="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">✅ 已完成</span>
          </div>
          <div
            v-for="(q, qi) in activeStory.questions"
            :key="qi"
            class="bg-white rounded-2xl border-2 p-3 space-y-2"
            :class="qStatus[qi] === 'ok' ? 'border-emerald-300 bg-emerald-50/40' : qStatus[qi] === 'bad' ? 'border-rose-300' : 'border-indigo-100'"
          >
            <div class="text-xs sm:text-sm font-extrabold text-stone-800">{{ qi + 1 }}. {{ q.prompt }}</div>
            <div v-if="showCn && q.promptCn" class="text-[11px] font-bold text-stone-400">{{ q.promptCn }}</div>
            <div class="grid grid-cols-1 gap-1.5">
              <button
                v-for="(opt, oi) in q.options"
                :key="oi"
                type="button"
                class="btn-bounce tablet-touch-btn px-3 py-2 rounded-xl border-2 text-xs font-extrabold text-left transition"
                :class="qPicked[qi] === oi ? (oi === q.answer ? 'bg-emerald-500 border-emerald-600 text-white' : 'bg-rose-500 border-rose-600 text-white') : 'bg-indigo-50/50 border-indigo-100 text-stone-700 hover:bg-indigo-100'"
                :disabled="qStatus[qi] === 'ok'"
                @click="answerQuestion(qi, oi)"
              >
                {{ opt }}
              </button>
            </div>
            <div v-if="qStatus[qi]" class="text-[11px] font-bold" :class="qStatus[qi] === 'ok' ? 'text-emerald-700' : 'text-rose-600'">
              {{ qStatus[qi] === 'ok' ? '答对啦！' : '再回文中找找：' }}{{ q.explain }}
            </div>
          </div>
          <div v-if="storyFeedback" class="text-sm font-extrabold text-emerald-700">{{ storyFeedback }}</div>
        </div>
      </div>
    </div>

    <!-- 加载骨架态 -->
    <div v-else-if="loading" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      <div v-for="n in 6" :key="n" class="bg-white border-2 border-indigo-100 rounded-3xl p-4 h-32 animate-pulse"></div>
    </div>

    <!-- 短文卡片列表 -->
    <div v-else-if="filteredStories.length" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      <button
        v-for="st in filteredStories"
        :key="st.id"
        type="button"
        class="btn-bounce tablet-touch-btn text-left bg-white border-2 rounded-3xl p-4 flex flex-col justify-between gap-2 shadow-sm transition"
        :class="doneIds.includes(st.id) ? 'border-emerald-300 bg-emerald-50/30' : 'border-indigo-100 hover:border-indigo-300'"
        @click="openStory(st)"
      >
        <div class="flex items-start gap-3">
          <span class="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-2xl shrink-0">{{ st.icon }}</span>
          <div class="min-w-0">
            <div class="text-sm font-extrabold text-stone-800 line-clamp-1">{{ st.title }}</div>
            <div class="text-xs font-bold text-stone-500 line-clamp-1 mt-0.5">{{ st.titleCn }}</div>
          </div>
        </div>
        <div class="flex items-center justify-between text-[11px] font-bold">
          <span class="text-stone-400">{{ st.level }} · {{ st.wordCount }} 词 · {{ st.questions.length }} 题</span>
          <span class="px-2 py-0.5 rounded-full" :class="doneIds.includes(st.id) ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'">
            {{ doneIds.includes(st.id) ? '✅ 已读' : '+4⭐' }}
          </span>
        </div>
      </button>
    </div>
    <div v-else class="bg-white border-2 border-dashed border-indigo-200 rounded-3xl p-8 text-center text-sm font-bold text-stone-400">
      当前主题下暂无短文
    </div>
  </section>
</template>

<script setup>
import { ref, computed, watch, onMounted, onDeactivated, onBeforeUnmount } from 'vue'
import { store, activeTerm, completeEnglishReading, toggleVocabBookmark, recordStat } from '../store/app.js'
import { normalizeVocabKey } from '../utils/vocabSrs.js'
import { speak, speakParagraphs, stopSpeaking, playClickSfx, playMagicMergeSound, playWrongSound } from '../utils/audio.js'
import { levelForGradeTerm } from '../utils/gradeNavConfig.js'
import ScrollPillBar from './common/ScrollPillBar.vue'

const levels = ref([])
const themes = ref([])
const recommendedLevel = computed(() => levelForGradeTerm(activeTerm.value))
const activeLevel = ref(levelForGradeTerm(activeTerm.value))
const activeTheme = ref('all')
const loading = ref(true)
const stories = ref([])
const activeStory = ref(null)
const showCn = ref(true)
const speechRate = ref(0.9)
const isPlayingAll = ref(false)
const playingIdx = ref(-1)
const selectedWord = ref(null)
const qPicked = ref({})
const qStatus = ref({})
const storyFeedback = ref('')
let vocabLookup = null

const doneIds = computed(() => store.profile?.englishReadingDone || [])

const filteredStories = computed(() =>
  stories.value.filter((st) => activeTheme.value === 'all' || st.theme === activeTheme.value),
)

let loaderMod = null
async function ensureLoader() {
  if (!loaderMod) {
    loaderMod = await import('../data/english-readers/index.js')
    levels.value = loaderMod.READER_LEVELS
    themes.value = loaderMod.READER_THEMES
  }
  return loaderMod
}

async function selectLevel(lv) {
  stopAudio()
  activeLevel.value = lv
  activeStory.value = null
  activeTheme.value = 'all'
  loading.value = true
  try {
    const mod = await ensureLoader()
    stories.value = await mod.loadReaderLevel(lv)
  } finally {
    loading.value = false
  }
}

function stopAudio() {
  stopSpeaking()
  isPlayingAll.value = false
  playingIdx.value = -1
}

function playSentence(idx) {
  if (!activeStory.value) return
  stopAudio()
  const s = activeStory.value.sentences[idx]
  if (!s) return
  playingIdx.value = idx
  speak(s.en, 'en-US', speechRate.value)
}

function togglePlayAll() {
  if (!activeStory.value) return
  if (isPlayingAll.value) {
    stopAudio()
    return
  }
  isPlayingAll.value = true
  speakParagraphs(
    activeStory.value.sentences.map((s) => s.en),
    {
      lang: 'en-US',
      rate: speechRate.value,
      onIndex: (i) => { playingIdx.value = i },
      onDone: () => { isPlayingAll.value = false; playingIdx.value = -1 },
    },
  )
}

function tokenizeSentence(text = '') {
  return String(text).split(/(\s+|[,.!?;:"'()—-]+)/).filter(Boolean)
}

function isWordToken(tok) {
  return /[A-Za-z]{2,}/.test(tok)
}

function isFocusWord(tok, sentence) {
  const clean = normalizeVocabKey(tok)
  return (sentence.focusWords || []).some((w) => normalizeVocabKey(w) === clean)
}

async function ensureVocabLookup() {
  if (vocabLookup) return vocabLookup
  const m = await import('../data/englishBank/index.js')
  const map = new Map()
  for (const w of m.ENGLISH_VOCAB_BANK || []) {
    const k = normalizeVocabKey(w.word)
    if (k && !map.has(k)) map.set(k, w)
  }
  vocabLookup = map
  return map
}

async function onClickToken(tok) {
  if (!isWordToken(tok) || !activeStory.value) return
  playClickSfx()
  const key = normalizeVocabKey(tok)
  speak(key, 'en-US', 0.85)
  const g = activeStory.value.glossary?.[key]
  if (g) {
    selectedWord.value = { key, word: key, ipa: g.ipa || '', cn: g.cn || '' }
    return
  }
  const bank = await ensureVocabLookup()
  const hit = bank.get(key)
  selectedWord.value = { key, word: hit?.word || key, ipa: hit?.ipa || '', cn: hit?.cn || '' }
}

function isBookmarked(key) {
  return Boolean(store.profile?.vocabMastery?.[key]?.bookmarked)
}

function onBookmarkWord(key) {
  playClickSfx()
  toggleVocabBookmark(key)
}

function openStory(st) {
  stopAudio()
  activeStory.value = st
  selectedWord.value = null
  qPicked.value = {}
  qStatus.value = {}
  storyFeedback.value = ''
}

function closeStory() {
  stopAudio()
  activeStory.value = null
  selectedWord.value = null
}

function answerQuestion(qi, oi) {
  if (!activeStory.value || qStatus.value[qi] === 'ok') return
  const q = activeStory.value.questions[qi]
  qPicked.value = { ...qPicked.value, [qi]: oi }
  if (oi === q.answer) {
    playMagicMergeSound()
    qStatus.value = { ...qStatus.value, [qi]: 'ok' }
    recordStat('english', true, 'reading')
    if (activeStory.value.questions.every((_, i) => qStatus.value[i] === 'ok')) {
      const res = completeEnglishReading(activeStory.value)
      storyFeedback.value = res.duplicate ? '🌟 复习完成！（已领过奖励）' : `🎉 全部答对！获得 +${res.reward}⭐`
    }
  } else {
    playWrongSound()
    qStatus.value = { ...qStatus.value, [qi]: 'bad' }
    recordStat('english', false, 'reading')
  }
}

watch(
  activeTerm,
  (nextTerm) => {
    const lv = levelForGradeTerm(nextTerm)
    if (activeLevel.value !== lv) {
      closeStory()
      selectLevel(lv)
    }
  },
)

onMounted(async () => {
  await selectLevel(levelForGradeTerm(activeTerm.value))
})

onDeactivated(stopAudio)
onBeforeUnmount(stopAudio)
</script>
