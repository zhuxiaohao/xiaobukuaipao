<template>
  <section class="space-y-4">
    <VocabFilterBar
      :loading="loading"
      :merged-stats="mergedStats"
      :srs-summary="srsSummary"
      :category-count="categoryCount"
      :filtered-words-count="filteredWords.length"
      :all-merged-words-count="allMergedWords.length"
      v-model:quiz-length="quizLength"
      v-model:active-source="activeSource"
      v-model:active-level="activeLevel"
      v-model:active-status="activeStatus"
      v-model:active-cat="activeCat"
      v-model:keyword="keyword"
      :status-filters="STATUS_FILTERS"
      :vocab-levels="VOCAB_LEVELS"
      :display-categories="displayCategories"
      :category-counts="categoryCounts"
      :level-active-class="levelActiveClass"
      @start-quiz="startQuiz"
      @start-due-quiz="startDueQuiz"
    />

    <VocabSentencePanel
      :units="termSentenceUnits"
      :expanded="showTermSentences"
      @update:expanded="showTermSentences = $event"
      @speak="speak"
    />

    <!-- 异步加载骨架态 -->
    <div v-if="loading" class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
      <div
        v-for="n in 9"
        :key="n"
        class="bg-white border-2 border-indigo-100 rounded-3xl p-3.5 h-52 animate-pulse flex flex-col items-center justify-between"
      >
        <div class="w-14 h-14 rounded-2xl bg-indigo-100/80"></div>
        <div class="w-24 h-4 rounded-full bg-indigo-100/80"></div>
        <div class="w-16 h-3 rounded-full bg-stone-100"></div>
        <div class="w-20 h-3.5 rounded-full bg-indigo-50"></div>
        <div class="w-full h-7 rounded-xl bg-stone-100"></div>
      </div>
    </div>

    <template v-else-if="filteredWords.length">
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
        <VocabWordCard
          v-for="w in displayedWords"
          :key="cardKey(w)"
          :w="w"
          :word-key="cardKey(w)"
          :playing="playingKey === cardKey(w)"
          :expanded="expandedKey === cardKey(w)"
          :bookmarked="isBookmarked(w.word)"
          :mastery-badge-class="masteryBadgeClass"
          :mastery-title="masteryTitle"
          :mastery-label="masteryLabel"
          :level-badge-class="levelBadgeClass"
          @toggle-bookmark="toggleVocabBookmark"
          @toggle-known="toggleVocabKnown"
          @speak-word="speakWord"
          @speak-sentence="speakSentence"
          @toggle-expand="toggleExpand"
        />
      </div>
      <!-- 渐进加载更多 -->
      <div
        v-if="displayedWords.length < filteredWords.length"
        class="flex flex-wrap items-center justify-center gap-2 pt-1"
      >
        <button
          type="button"
          class="btn-bounce px-5 py-3 rounded-2xl bg-indigo-600 text-white text-xs sm:text-sm font-extrabold shadow-xs"
          @click="loadMore"
        >
          展开更多单词（已显示 {{ displayedWords.length }} / {{ filteredWords.length }}，再加载 {{ PAGE_SIZE }} 个）
        </button>
        <button
          v-if="remainingCount <= 120"
          type="button"
          class="btn-bounce px-4 py-3 rounded-2xl bg-white border-2 border-indigo-200 text-indigo-700 text-xs sm:text-sm font-extrabold"
          @click="visibleCount = filteredWords.length"
        >
          查看全部
        </button>
      </div>
    </template>

    <div v-else class="bg-white border-2 border-dashed border-stone-200 rounded-3xl p-8 text-center text-sm font-bold text-stone-400">
      没有找到匹配的单词，换个筛选条件或关键词试试吧～
    </div>

    <VocabQuizModal
      :quiz="quiz"
      :quiz-opt-class="quizOptClass"
      :card-key="cardKey"
      @close="closeQuiz"
      @answer="answerQuiz"
      @speak-word="speakWord"
    />
  </section>
</template>

<script setup>
import { ref, computed, watch, onMounted, onDeactivated, onBeforeUnmount } from 'vue'
import { VOCAB_CATEGORIES, VOCAB_LEVELS, TEXTBOOK_CATEGORY } from '../data/englishBank/categories.js'
import { DEFAULT_CURRICULUM } from '../data/curriculum.js'
import { mergeVocabWithCurriculum, normalizeEnglishAudioKey } from '../utils/englishVocabMerger.js'
import { normalizeVocabKey, normalizeVocabRecord, isVocabDue, getVocabSrsSummary } from '../utils/vocabSrs.js'
import {
  store, activeTerm, curriculum, todayStr,
  toggleVocabBookmark, toggleVocabKnown,
} from '../store/app.js'
import { speak, stopSpeaking } from '../utils/audio.js'
import { parseGradeNum } from '../../../shared/grade-stage.mjs'
import VocabFilterBar from './english/vocab/VocabFilterBar.vue'
import VocabSentencePanel from './english/vocab/VocabSentencePanel.vue'
import VocabWordCard from './english/vocab/VocabWordCard.vue'
import VocabQuizModal from './english/vocab/VocabQuizModal.vue'
import { useVocabQuiz } from './english/vocab/useVocabQuiz.js'
import { useManagedTimers } from '../composables/useManagedTimers.js'

const { setTimeoutSafe, clearTimeoutSafe } = useManagedTimers()

const PAGE_SIZE = 24
const showTermSentences = ref(false)
const termSentenceUnits = computed(() =>
  (curriculum.value?.englishUnits || []).filter((u) => Array.isArray(u.keySentences) && u.keySentences.length),
)
let cachedBankPromise = null
function loadBankChunk() {
  if (!cachedBankPromise) {
    cachedBankPromise = import('../data/englishBank/index.js').then((m) => m.ENGLISH_VOCAB_BANK)
  }
  return cachedBankPromise
}

const STATUS_FILTERS = [
  { id: 'all', label: '全部状态' },
  { id: 'due', label: '⏰ 待复习' },
  { id: 'bookmarked', label: '⭐ 生词本' },
  { id: 'unmastered', label: '🌱 未掌握' },
  { id: 'mastered', label: '✅ 已掌握' },
]

const staticBank = ref([])
const loading = ref(true)
const activeSource = ref('current_term')
const activeLevel = ref(0)
const activeStatus = ref('all')
const activeCat = ref('all')
const keyword = ref('')
const expandedKey = ref('')
const playingKey = ref('')
const visibleCount = ref(PAGE_SIZE)
const quizLength = ref(5)
let playTimer = null

const categoryCount = computed(() => VOCAB_CATEGORIES.filter((c) => c.id !== 'all').length)

const mergedResult = computed(() =>
  mergeVocabWithCurriculum(staticBank.value, {
    remoteTerms: store.remoteTerms,
    defaultCurriculum: DEFAULT_CURRICULUM,
    customCurriculum: store.profile?.customCurriculum,
    currentTermId: activeTerm.value,
  }),
)

const allMergedWords = computed(() => mergedResult.value.words)
const mergedStats = computed(() => mergedResult.value.stats)
const masteryMap = computed(() => store.profile?.vocabMastery || {})
const srsSummary = computed(() => getVocabSrsSummary(allMergedWords.value, masteryMap.value, todayStr()))

function getWordRecord(word) {
  return normalizeVocabRecord(masteryMap.value[normalizeVocabKey(word)])
}

function isBookmarked(word) {
  return Boolean(getWordRecord(word)?.bookmarked)
}

function masteryLabel(word) {
  const rec = getWordRecord(word)
  if (!rec) return '未学'
  if (rec.stage >= 5) return '已掌握'
  if (isVocabDue(rec, todayStr())) return '待复习'
  return `Lv.${rec.stage}`
}

function masteryBadgeClass(word) {
  const rec = getWordRecord(word)
  if (!rec) return 'bg-stone-100 text-stone-500 hover:bg-emerald-100 hover:text-emerald-700'
  if (rec.stage >= 5) return 'bg-emerald-500 text-white'
  if (isVocabDue(rec, todayStr())) return 'bg-rose-100 text-rose-700'
  return 'bg-sky-100 text-sky-700'
}

function masteryTitle(word) {
  const rec = getWordRecord(word)
  if (!rec || rec.stage < 4) return '点击标记为已掌握'
  return '点击重置为待巩固'
}

function matchStatus(w) {
  if (activeStatus.value === 'all') return true
  const rec = getWordRecord(w.word)
  if (activeStatus.value === 'due') return isVocabDue(rec, todayStr())
  if (activeStatus.value === 'bookmarked') return Boolean(rec?.bookmarked)
  if (activeStatus.value === 'mastered') return Boolean(rec && rec.stage >= 5)
  if (activeStatus.value === 'unmastered') return !rec || rec.stage < 5
  return true
}

function matchSource(w) {
  if (activeSource.value === 'current_term') return w.inCurrentTerm
  if (activeSource.value === 'textbook') return w.inTextbook
  return true
}

function matchKeyword(w, kw) {
  if (!kw) return true
  return (
    String(w.word || '').toLowerCase().includes(kw)
    || String(w.cn || '').includes(kw)
    || String(w.ex || '').toLowerCase().includes(kw)
    || String(w.pos || '').toLowerCase().includes(kw)
  )
}

const baseFilteredWords = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return allMergedWords.value.filter((w) => {
    if (!matchSource(w)) return false
    if (!matchStatus(w)) return false
    if (activeLevel.value && w.level !== activeLevel.value) return false
    return matchKeyword(w, kw)
  })
})

const categoryCounts = computed(() => {
  const counts = { all: baseFilteredWords.value.length }
  for (const w of baseFilteredWords.value) {
    counts[w.cat] = (counts[w.cat] || 0) + 1
  }
  return counts
})

const showTextbookCatPill = computed(
  () => (activeSource.value === 'all' || activeSource.value === 'textbook') && mergedStats.value.textbookExtraCount > 0,
)

const displayCategories = computed(() =>
  showTextbookCatPill.value ? [...VOCAB_CATEGORIES, TEXTBOOK_CATEGORY] : VOCAB_CATEGORIES,
)

const filteredWords = computed(() => {
  if (activeCat.value === 'all') return baseFilteredWords.value
  return baseFilteredWords.value.filter((w) => w.cat === activeCat.value)
})

const displayedWords = computed(() => filteredWords.value.slice(0, visibleCount.value))
const remainingCount = computed(() => Math.max(0, filteredWords.value.length - displayedWords.value.length))

watch([activeSource, activeLevel, activeStatus, activeCat, keyword], () => {
  visibleCount.value = PAGE_SIZE
  expandedKey.value = ''
})

watch(activeTerm, () => {
  stopSpeaking()
  visibleCount.value = PAGE_SIZE
  expandedKey.value = ''
  if (activeSource.value === 'all') {
    const g = parseGradeNum(activeTerm.value)
    activeLevel.value = g <= 2 ? 1 : g <= 4 ? 2 : 3
  }
})

watch(activeSource, (next) => {
  if (next === 'all' && activeLevel.value === 0) {
    const g = parseGradeNum(activeTerm.value)
    activeLevel.value = g <= 2 ? 1 : g <= 4 ? 2 : 3
  } else if (next === 'current_term') {
    activeLevel.value = 0
  }
})

watch(() => mergedStats.value.currentTermCount, (cnt) => {
  if (cnt === 0 && activeSource.value === 'current_term') activeSource.value = 'all'
})

watch(showTextbookCatPill, (show) => {
  if (!show && activeCat.value === 'textbook') activeCat.value = 'all'
})

function cardKey(w) {
  return `${w.source || 'bank'}-${w.cat}-${w.word}`
}

function levelBadgeClass(level) {
  if (level === 1) return 'bg-emerald-100 text-emerald-700'
  if (level === 2) return 'bg-sky-100 text-sky-700'
  return 'bg-indigo-100 text-indigo-700'
}

function levelActiveClass(level) {
  if (level === 1) return 'bg-emerald-600 text-white border-emerald-600'
  if (level === 2) return 'bg-sky-600 text-white border-sky-600'
  if (level === 3) return 'bg-indigo-600 text-white border-indigo-600'
  return 'bg-stone-700 text-white border-stone-700'
}

function loadMore() {
  visibleCount.value = Math.min(filteredWords.value.length, visibleCount.value + PAGE_SIZE)
}

function speakWord(w) {
  if (!w) return
  playingKey.value = cardKey(w)
  clearTimeoutSafe(playTimer)
  playTimer = setTimeoutSafe(() => {
    playingKey.value = ''
  }, 900)
  speak(w.word, 'en-US', 0.85, w.audioKey || normalizeEnglishAudioKey(w.word))
}

function speakSentence(w) {
  if (!w?.ex) return
  speak(w.ex, 'en-US', 0.85)
}

function toggleExpand(key) {
  expandedKey.value = expandedKey.value === key ? '' : key
}

const { quiz, closeQuiz, startQuiz, startDueQuiz, quizOptClass, answerQuiz, cleanupQuiz } = useVocabQuiz({
  allMergedWords, filteredWords, activeSource, activeCat, quizLength, getWordRecord, speakWord,
})

onMounted(async () => {
  try {
    staticBank.value = await loadBankChunk()
  } finally {
    loading.value = false
  }
})

onDeactivated(() => {
  stopSpeaking()
  clearTimeoutSafe(playTimer)
  cleanupQuiz()
})

onBeforeUnmount(() => {
  stopSpeaking()
  clearTimeoutSafe(playTimer)
  cleanupQuiz()
})
</script>