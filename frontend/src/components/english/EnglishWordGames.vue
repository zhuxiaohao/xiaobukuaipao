<template>
  <div class="space-y-4">
    <!-- ==================== 共享词源筛选条（听音选图 / 连连看 / 拼词） ==================== -->
    <div class="bg-white border-2 border-indigo-200 rounded-2xl p-3 space-y-2 shadow-2xs">
      <div class="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          class="btn-bounce px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition touch-hit-expand"
          :class="gameSource === 'term' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-indigo-700 border-indigo-100'"
          @click="selectGameSource('term')"
        >
          📖 本学期教材
        </button>
        <button
          type="button"
          class="btn-bounce px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition touch-hit-expand"
          :class="gameSource === 'bank' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-indigo-700 border-indigo-100'"
          @click="selectGameSource('bank')"
        >
          📚 {{ vocabBankData.length || 635 }} 词主题库
        </button>
        <button
          type="button"
          class="btn-bounce px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition touch-hit-expand"
          :class="gameSource === 'bookmarked' ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-amber-700 border-amber-200'"
          @click="selectGameSource('bookmarked')"
        >
          ⭐ 生词本 ({{ bookmarkedCount }})
        </button>
        <button
          type="button"
          class="btn-bounce px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition touch-hit-expand"
          :class="gameSource === 'due' ? 'bg-rose-500 text-white border-rose-500' : 'bg-white text-rose-700 border-rose-200'"
          @click="selectGameSource('due')"
        >
          ⏰ 今日复习 ({{ dueCount }})
        </button>
      </div>

      <ScrollPillBar
        v-if="gameSource === 'term' && englishUnitOptions.length > 2"
        :active-key="selectedEngUnitId"
        fade-from-class="from-white"
        track-class="flex gap-1.5 pb-0.5"
      >
        <button
          v-for="u in englishUnitOptions"
          :key="u.id"
          :data-pill-active="selectedEngUnitId === u.id ? 'true' : undefined"
          type="button"
          class="btn-bounce shrink-0 px-2.5 py-1 rounded-xl text-[11px] font-extrabold border-2 touch-hit-expand"
          :class="selectedEngUnitId === u.id ? 'bg-indigo-500 text-white border-indigo-500' : 'bg-indigo-50/50 text-indigo-700 border-indigo-100'"
          @click="selectEnglishUnit(u.id)"
        >
          {{ u.short }}
        </button>
      </ScrollPillBar>

      <div v-else-if="gameSource === 'bank'" class="flex flex-wrap items-center gap-1.5">
        <button
          v-for="lv in VOCAB_LEVELS"
          :key="lv.id"
          type="button"
          class="btn-bounce px-2.5 py-1 rounded-xl text-[11px] font-extrabold border-2 touch-hit-expand"
          :class="bankLevel === lv.id ? 'bg-indigo-500 text-white border-indigo-500' : 'bg-white text-stone-600 border-stone-200'"
          @click="selectBankLevel(lv.id)"
        >
          {{ lv.short }}
        </button>
        <select
          v-model="bankCatId"
          class="border-2 border-indigo-200 rounded-xl px-2.5 py-1 text-xs font-extrabold text-indigo-800 bg-white outline-none"
          @change="refreshCurrentGame"
        >
          <option v-for="c in VOCAB_CATEGORIES" :key="c.id" :value="c.id">{{ c.emoji }} {{ c.label }}</option>
        </select>
      </div>
    </div>


    <WordListenGame
      ref="listenRef"
      :active="activeTab === 'listen'"
      :active-tab="activeTab"
      :build-pool-for="buildPoolFor"
      :fallback-pool="fallbackPoolAll"
      :source-label="currentSourceLabel"
    />
    <WordMatchGame
      ref="matchRef"
      :active="activeTab === 'match'"
      :active-tab="activeTab"
      :build-pool-for="buildPoolFor"
      :fallback-pool="fallbackPoolAll"
    />
    <WordSpellGame
      ref="spellRef"
      :active="activeTab === 'spell'"
      :build-pool-for="buildPoolFor"
      :fallback-pool="fallbackPoolAll"
    />
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onActivated, onDeactivated, onBeforeUnmount } from 'vue'
import { store, curriculum, recordStat, rewardStars, addWrongQuestion, recordVocabReview, todayStr } from '../../store/app.js'
import { buildEnglishUnits } from '../../data/curriculum.js'
import { VOCAB_CATEGORIES, VOCAB_LEVELS } from '../../data/englishBank/categories.js'
import { buildGameWordPool } from '../../utils/englishGamePool.js'
import { normalizeVocabKey, isVocabDue } from '../../utils/vocabSrs.js'
import { stopSpeaking } from '../../utils/audio.js'
import ScrollPillBar from '../common/ScrollPillBar.vue'
import WordListenGame from './WordListenGame.vue'
import WordMatchGame from './WordMatchGame.vue'
import WordSpellGame from './WordSpellGame.vue'

const listenRef = ref(null)
const matchRef = ref(null)
const spellRef = ref(null)

const props = defineProps({
  activeTab: { type: String, required: true },
})

const gameSource = ref('term')
const selectedEngUnitId = ref('all')
const bankCatId = ref('all')
const bankLevel = ref(0)
const vocabBankData = ref([])
let vocabBankLoading = null

async function ensureVocabBankLoaded() {
  if (vocabBankData.value.length) return vocabBankData.value
  if (!vocabBankLoading) {
    vocabBankLoading = import('../../data/englishBank/index.js')
      .then((m) => { vocabBankData.value = m.ENGLISH_VOCAB_BANK || []; return vocabBankData.value })
      .finally(() => { vocabBankLoading = null })
  }
  return vocabBankLoading
}

const englishUnits = computed(() => buildEnglishUnits(curriculum.value))
const englishUnitOptions = computed(() => [
  { id: 'all', short: '全部' },
  ...englishUnits.value.map((u) => ({ id: u.id, short: u.title.split('·')[0].trim() })),
])
const masteryMap = computed(() => store.profile?.vocabMastery || {})

const aggregatedKeys = computed(() => {
  const keys = new Set()
  for (const u of englishUnits.value) for (const w of u.words || []) { const k = normalizeVocabKey(w?.word); if (k) keys.add(k) }
  for (const w of vocabBankData.value) { const k = normalizeVocabKey(w?.word); if (k) keys.add(k) }
  for (const k of Object.keys(masteryMap.value)) if (k) keys.add(k)
  return [...keys]
})
const bookmarkedCount = computed(() => aggregatedKeys.value.filter((k) => Boolean(masteryMap.value[k]?.bookmarked)).length)
const dueCount = computed(() => {
  const today = todayStr()
  return aggregatedKeys.value.filter((k) => isVocabDue(masteryMap.value[k], today)).length
})
const currentSourceLabel = computed(() => {
  if (gameSource.value === 'bank') {
    const cat = VOCAB_CATEGORIES.find((c) => c.id === bankCatId.value)
    return cat ? `主题库·${cat.label}` : '635词主题库'
  }
  if (gameSource.value === 'bookmarked') return '生词本'
  if (gameSource.value === 'due') return '今日复习'
  return englishUnits.value.find((x) => x.id === selectedEngUnitId.value)?.title || '本学期全部词汇'
})

function buildPoolFor(mode, lenFilter = 'all') {
  return buildGameWordPool({
    source: gameSource.value,
    unitId: selectedEngUnitId.value,
    catId: bankCatId.value,
    level: bankLevel.value,
    termUnits: englishUnits.value,
    vocabBank: vocabBankData.value,
    masteryMap: masteryMap.value,
    todayStr: todayStr(),
    mode,
    lenFilter,
  })
}
const fallbackPoolAll = computed(() => buildGameWordPool({ source: vocabBankData.value.length ? 'bank' : 'term', termUnits: englishUnits.value, vocabBank: vocabBankData.value, mode: 'match' }))

async function selectGameSource(src) { gameSource.value = src; if (src !== 'term') await ensureVocabBankLoaded(); refreshCurrentGame() }
function selectEnglishUnit(id) { selectedEngUnitId.value = id; refreshCurrentGame() }
function selectBankLevel(lv) { bankLevel.value = lv; refreshCurrentGame() }

function refreshCurrentGame() {
  listenRef.value?.nextEnglishQuestion()
  matchRef.value?.initMatchRound()
  spellRef.value?.nextSpellWord()
}

function resetAll() {
  if (selectedEngUnitId.value !== 'all' && !englishUnits.value.some((u) => u.id === selectedEngUnitId.value)) selectedEngUnitId.value = 'all'
  refreshCurrentGame()
}

watch(curriculum, () => resetAll())
watch(() => props.activeTab, (tab) => {
  if (tab === 'match') {
    if (!matchRef.value?.hasRound()) matchRef.value?.initMatchRound()
    else matchRef.value?.startMatchClock()
  } else matchRef.value?.stopMatchClock()
  if (tab === 'spell' && !spellRef.value?.hasTarget()) spellRef.value?.nextSpellWord()
})

function cleanup() {
  matchRef.value?.stopMatchClock()
  try { stopSpeaking() } catch {}
}

onMounted(() => { resetAll(); ensureVocabBankLoaded() })
onActivated(() => {
  if (props.activeTab === 'match') matchRef.value?.resumeIfNeeded()
})
onDeactivated(() => cleanup())
onBeforeUnmount(() => cleanup())
</script>
