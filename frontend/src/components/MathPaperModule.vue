<template>
  <section class="space-y-4">
    <!-- 根目录级参数化矢量图标库 -->
    <SpriteDefs />

    <div v-if="renderError" class="rounded-3xl bg-rose-50 border-2 border-rose-200 p-6 text-center space-y-3">
      <div class="text-3xl">⚠️</div>
      <div class="text-base font-extrabold text-rose-800">试卷大厅加载异常</div>
      <p class="text-xs text-rose-600">{{ renderError }}</p>
      <button
        type="button"
        class="btn-bounce tablet-touch-btn min-h-[48px] px-5 py-2.5 rounded-2xl bg-indigo-600 text-white font-extrabold text-sm"
        @click="renderError = null; phase = 'lobby'"
      >🔄 重新加载模拟卷</button>
    </div>

    <MathPaperRunner
      v-else-if="phase === 'quiz' && paperSession"
      :selected-term="selectedTerm"
      :show-ruby="showRuby"
      :session="paperSession"
      @back-lobby="phase = 'lobby'"
      @reshuffle="reshuffleActivePaper"
      @print-paper="openPrintPaper"
      @toggle-ruby="showRuby = !showRuby"
      @retry-wrong="retryWrongOnly"
      @restart-mode="startPaper"
    />

    <MathPaperHall
      v-else
      :selected-term="selectedTerm"
      :current-term-label="currentTermLabel"
      :is-engine-term="hasTermEngine(selectedTerm)"
      :show-ruby="showRuby"
      :catalog-filter="catalogFilter"
      :catalog-tabs="CATALOG_TABS"
      :paper-size-preset="paperSizePreset"
      :paper-size-presets="PAPER_SIZE_PRESETS"
      :filtered-catalog="filteredCatalog"
      :paper-mistake-count="paperMistakeCount"
      :active-modes="activeModes"
      :active-units="activeUnits"
      @open-builder="builderOpen = true"
      @toggle-ruby="showRuby = !showRuby"
      @update:catalog-filter="catalogFilter = $event"
      @update:paper-size-preset="paperSizePreset = $event"
      @open-mistakes="switchTab('vault', 'monsters')"
      @start-catalog="startCatalogPaper"
      @print-catalog="printCatalogPaper"
      @start-paper="startPaper"
    />

    <CustomPaperBuilderModal
      v-if="builderOpen"
      :open="builderOpen"
      default-subject="math"
      @close="builderOpen = false"
      @start="onCustomMathStart"
      @print="onCustomMathPrint"
    />
    <PrintWorksheetModal
      v-if="printOpen"
      :open="printOpen"
      :custom-paper="printPaperData"
      @close="printOpen = false; printPaperData = null"
    />
  </section>
</template>

<script setup>
import { ref, computed, watch, onMounted, onDeactivated, onBeforeUnmount, onErrorCaptured } from 'vue'
import SpriteDefs from './math-paper/SpriteDefs.vue'
import MathPaperHall from './math-paper/MathPaperHall.vue'
import { defineResilientAsyncTab } from '../utils/asyncTab.js'
import { fetchPublishedPapers } from '../api/papers.js'
import { buildTermPaperCatalog, generateCatalogMathPaper, adaptRemoteMathPaper } from '../utils/papers/mathPaperCatalog.js'
import { PAPER_UNITS, PAPER_MODES, generatePaper } from '../utils/mathPaper.js'
import { ALL_PAPER_TERMS, hasTermEngine, getHigherTermUnits, getHigherTermModes, generateHigherPaper } from '../utils/mathPaperHigher.js'
import { store, activeTerm } from '../store/app.js'
import { ui, showToast, switchTab } from '../store/ui.js'
import { stopSpeaking, playClickSfx } from '../utils/audio.js'

const MathPaperRunner = defineResilientAsyncTab(() => import('./math-paper/MathPaperRunner.vue'))
const CustomPaperBuilderModal = defineResilientAsyncTab(() => import('./papers/CustomPaperBuilderModal.vue'))
const PrintWorksheetModal = defineResilientAsyncTab(() => import('./PrintWorksheetModal.vue'))
const renderError = ref(null)
onErrorCaptured((err) => {
  renderError.value = err?.message || '试卷大厅加载异常'
  return false
})

const PAPER_SIZE_PRESETS = [
  { id: 'quick', label: '精简 6 题' },
  { id: 'standard', label: '标准 10 题' },
  { id: 'challenge', label: '冲A 15 题' },
]
const CATALOG_TABS = [
  { id: 'all', label: '全部' },
  { id: 'unit', label: '单元卷' },
  { id: 'monthly', label: '月考' },
  { id: 'midterm', label: '期中' },
  { id: 'final', label: '期末' },
  { id: 'remote', label: '🏛️ 真题' },
  { id: 'wrong', label: '错题卷' },
]

const phase = ref('lobby')
const initialTerm = ALL_PAPER_TERMS.some((t) => t.id === activeTerm.value) ? activeTerm.value : 'g1_s1'
const selectedTerm = ref(initialTerm)
const showRuby = ref(initialTerm.startsWith('g1_') || initialTerm.startsWith('g2_'))
const paperSizePreset = ref('standard')
const catalogFilter = ref('all')
const remotePapers = ref([])
const activeCatalogItem = ref(null)
const attemptCounter = ref(0)
const paperSession = ref(null)
const builderOpen = ref(false)
const printOpen = ref(false)
const printPaperData = ref(null)

watch(
  activeTerm,
  (nextTerm) => {
    if (phase.value === 'lobby' && nextTerm && ALL_PAPER_TERMS.some((t) => t.id === nextTerm)) {
      selectedTerm.value = nextTerm
      if (catalogFilter.value === 'remote') catalogFilter.value = 'all'
    }
  },
)
watch(selectedTerm, (t) => {
  showRuby.value = t.startsWith('g1_') || t.startsWith('g2_')
  loadRemotePapers()
})

const currentTermLabel = computed(() => ALL_PAPER_TERMS.find((t) => t.id === selectedTerm.value)?.label || '一年级上')
const activeUnits = computed(() => (hasTermEngine(selectedTerm.value) ? getHigherTermUnits(selectedTerm.value) : PAPER_UNITS))
const activeModes = computed(() => (hasTermEngine(selectedTerm.value) ? getHigherTermModes(selectedTerm.value) : PAPER_MODES))
const paperMistakeCount = computed(() => (store.profile?.wrongQuestions || []).filter((q) => q.subject === 'math').length)

const catalogItems = computed(() => buildTermPaperCatalog(selectedTerm.value))
const remoteCatalogItems = computed(() =>
  remotePapers.value.map((r) => ({
    id: r.id,
    subject: 'math',
    termId: r.termId,
    category: r.paperType || 'final',
    tier: r.difficulty === '培优' ? 'C' : r.difficulty === '基础' ? 'A' : 'B',
    icon: '🏛️',
    title: r.title,
    subtitle: `${r.source || '真题精选'} · ${r.questionCount || 0} 题 / ${r.totalScore || 100} 分`,
    isRemote: true,
    raw: r,
  })),
)
const allCatalogItems = computed(() => [...remoteCatalogItems.value, ...catalogItems.value])
const filteredCatalog = computed(() => {
  if (catalogFilter.value === 'all') return allCatalogItems.value
  if (catalogFilter.value === 'remote') return remoteCatalogItems.value
  return allCatalogItems.value.filter((it) => it.category === catalogFilter.value)
})

let remotePaperReqSeq = 0
let remotePaperAbort = null

async function loadRemotePapers() {
  const reqSeq = ++remotePaperReqSeq
  if (remotePaperAbort) remotePaperAbort.abort()
  const ctrl = new AbortController()
  remotePaperAbort = ctrl
  const res = await fetchPublishedPapers({ subject: 'math', termId: selectedTerm.value, signal: ctrl.signal })
  if (reqSeq !== remotePaperReqSeq || res?.aborted) return
  remotePapers.value = res.papers || []
}

function launchLoadedPaper(paper, modeId, canReshuffle = false) {
  paperSession.value = {
    modeId: modeId || paper.id,
    title: paper.title,
    attemptId: `${paper.id}_${Date.now()}`,
    questions: paper.questions,
    isRetryWrong: false,
    canReshuffle,
  }
  phase.value = 'quiz'
}

function startCatalogPaper(item) {
  playClickSfx()
  activeCatalogItem.value = item
  attemptCounter.value = 0
  const paper = item.isRemote ? adaptRemoteMathPaper(item.raw) : generateCatalogMathPaper(item, 'std', store.profile)
  if (!paper?.questions?.length) { showToast('这套试卷暂时没有题目'); return }
  launchLoadedPaper(paper, item.id, !item.isRemote)
}

function reshuffleActivePaper() {
  if (!activeCatalogItem.value || activeCatalogItem.value.isRemote) return
  attemptCounter.value++
  const paper = generateCatalogMathPaper(activeCatalogItem.value, `r${attemptCounter.value}`, store.profile)
  launchLoadedPaper(paper, activeCatalogItem.value.id, true)
  showToast('🎲 已换一组新数字重考')
}

function startPaper(modeId) {
  playClickSfx()
  activeCatalogItem.value = null
  const paper = hasTermEngine(selectedTerm.value)
    ? generateHigherPaper(selectedTerm.value, modeId, { preset: paperSizePreset.value })
    : generatePaper(modeId)
  launchLoadedPaper(paper, modeId, false)
}

function retryWrongOnly(list) {
  if (!list?.length || !paperSession.value) return
  paperSession.value = {
    ...paperSession.value,
    attemptId: `${paperSession.value.modeId}_retry_${Date.now()}`,
    questions: list,
    isRetryWrong: true,
    canReshuffle: false,
  }
  phase.value = 'quiz'
}

function printCatalogPaper(item) {
  const paper = item.isRemote ? adaptRemoteMathPaper(item.raw) : generateCatalogMathPaper(item, 'std', store.profile)
  if (!paper?.questions?.length) return
  openPrintPaper(paper)
}

function openPrintPaper(paper) {
  printPaperData.value = paper
  printOpen.value = true
}

function onCustomMathStart(paper) {
  builderOpen.value = false
  activeCatalogItem.value = null
  launchLoadedPaper(paper, paper.id, false)
}

function onCustomMathPrint(paper) {
  builderOpen.value = false
  openPrintPaper(paper)
}

function consumePendingMathPaper() {
  const pending = ui.pendingCustomPaper
  if (pending && (!pending.subject || pending.subject === 'math')) {
    ui.pendingCustomPaper = null
    onCustomMathStart(pending)
  }
}

watch(() => ui.pendingCustomPaper, consumePendingMathPaper)

onMounted(() => {
  loadRemotePapers()
  consumePendingMathPaper()
})
onDeactivated(stopSpeaking)
onBeforeUnmount(() => {
  if (remotePaperAbort) remotePaperAbort.abort()
  stopSpeaking()
})
</script>
