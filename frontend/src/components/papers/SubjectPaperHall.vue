<template>
  <section class="space-y-4">
    <!-- 做题中 -->
    <SubjectPaperRunner
      v-if="activePaper"
      :paper="activePaper"
      @back="activePaper = null"
      @reshuffle="onReshuffle"
      @print="openPrint"
    />

    <!-- 试卷大厅 -->
    <template v-else>
      <div class="bg-gradient-to-r from-amber-50 via-rose-50 to-sky-50 border-2 border-amber-200 rounded-3xl p-4 sm:p-5 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div class="text-xs font-extrabold" :class="subject === 'english' ? 'text-violet-600' : 'text-rose-600'">
              {{ subject === 'english' ? '英语 100 分标准互动套卷库 · 听音 / 拼读 / 情景 / 阅读' : '语文 100 分标准互动套卷库 · 拼音字词 / 积累 / 古诗 / 阅读' }}
            </div>
            <h3 class="text-lg sm:text-xl font-extrabold text-stone-900 mt-0.5">
              {{ subject === 'english' ? '📝 英语模拟卷' : '📝 语文模拟卷' }} · {{ termLabel }}
            </h3>
            <p class="text-xs font-bold text-stone-500 mt-1">
              已完成 {{ summary.count }} 套 · 💯 卓越印章 {{ summary.perfectCount }} 枚 · 最高均分 {{ summary.avgScore || '—' }}
            </p>
          </div>
          <button
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] px-4 py-2 rounded-2xl bg-indigo-500 text-white text-xs sm:text-sm font-extrabold shadow-xs"
            @click="builderOpen = true"
          >
            🎛️ 自定义组卷
          </button>
        </div>

        <ScrollPillBar
          :active-key="filterCat"
          fade-from-class="from-amber-50"
          track-class="flex items-center gap-1.5"
        >
          <button
            v-for="tab in FILTER_TABS"
            :key="tab.id"
            type="button"
            :data-pill-active="filterCat === tab.id ? 'true' : undefined"
            class="btn-bounce tablet-touch-btn min-h-[44px] shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-extrabold border-2 transition"
            :class="filterCat === tab.id ? 'bg-stone-800 text-white border-stone-800' : 'bg-white text-stone-600 border-stone-200 hover:border-stone-400'"
            @click="filterCat = tab.id"
          >
            {{ tab.label }}
          </button>
        </ScrollPillBar>
      </div>

      <div v-if="loading" class="bg-white border-2 border-stone-200 rounded-3xl p-8 text-center text-sm font-bold text-stone-500">
        正在组卷中，请稍候...
      </div>

      <div v-else-if="!filteredCatalog.length" class="bg-white border-2 border-dashed border-stone-200 rounded-3xl p-8 text-center space-y-3">
        <div class="text-4xl">{{ filterCat === 'remote' ? '🏛️' : '📄' }}</div>
        <p class="text-sm font-bold text-stone-600 max-w-md mx-auto leading-relaxed">
          {{
            filterCat === 'remote'
              ? '当前学期暂无后台发布的真题卷，可在管理后台导入真题，或先练习本学期内置标准套卷。'
              : '当前分类下暂无试卷。'
          }}
        </p>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[44px] px-5 py-2 rounded-2xl bg-indigo-500 text-white text-xs sm:text-sm font-extrabold"
          @click="filterCat = 'all'"
        >
          查看全部套卷
        </button>
      </div>

      <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        <div
          v-for="item in filteredCatalog"
          :key="item.id"
          class="bg-white border-2 rounded-3xl p-4 flex flex-col justify-between gap-3 shadow-2xs transition"
          :class="item.isRemote ? 'border-amber-300 bg-amber-50/30' : 'border-stone-200 hover:border-indigo-300'"
        >
          <div class="space-y-2">
            <div class="flex items-start justify-between gap-2">
              <div class="flex items-center gap-2 min-w-0">
                <span class="text-2xl shrink-0">{{ item.icon || '📄' }}</span>
                <div class="flex flex-wrap items-center gap-1">
                  <span v-if="item.isRemote" class="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                    🏛️ 真题精选
                  </span>
                  <span class="text-[11px] font-extrabold px-2 py-0.5 rounded-full" :class="tierBadgeClass(item.tier)">
                    {{ item.tier === 'C' ? 'C 卷·冲刺' : item.tier === 'B' ? 'B 卷·培优' : 'A 卷·基础' }}
                  </span>
                  <span v-if="recordOf(item.id).perfect" class="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                    💯 满分印章
                  </span>
                </div>
              </div>
              <span v-if="recordOf(item.id).attempts" class="text-xs font-extrabold text-amber-600 shrink-0 tabular-nums">
                🏆 {{ recordOf(item.id).bestScore }}分
              </span>
            </div>

            <div>
              <h4 class="font-extrabold text-stone-800 text-sm sm:text-base leading-snug">{{ item.title }}</h4>
              <p class="text-xs font-bold text-stone-500 mt-1 leading-relaxed">{{ item.subtitle }}</p>
            </div>

            <div v-if="recordOf(item.id).attempts" class="text-[11px] font-bold text-emerald-700">
              {{ '⭐'.repeat(recordOf(item.id).bestStars) }}{{ '☆'.repeat(3 - recordOf(item.id).bestStars) }} · 已考 {{ recordOf(item.id).attempts }} 次
            </div>
          </div>

          <div class="flex items-center gap-2 pt-1">
            <button
              type="button"
              class="btn-bounce tablet-touch-btn flex-1 min-h-[44px] px-3 py-2 rounded-2xl bg-indigo-500 text-white text-xs sm:text-sm font-extrabold"
              @click="startItem(item)"
            >
              ✍️ 开始作答
            </button>
            <button
              type="button"
              class="btn-bounce tablet-touch-btn min-h-[44px] px-3 py-2 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-extrabold shrink-0"
              @click="printItem(item)"
            >
              🖨️ 打印 A4 卷
            </button>
          </div>
        </div>
      </div>
    </template>

    <CustomPaperBuilderModal
      :open="builderOpen"
      :default-subject="subject"
      @close="builderOpen = false"
      @start="onCustomStart"
      @print="onCustomPrint"
    />

    <PrintWorksheetModal
      :open="printOpen"
      :custom-paper="printPaperData"
      @close="printOpen = false; printPaperData = null"
    />
  </section>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import ScrollPillBar from '../common/ScrollPillBar.vue'
import SubjectPaperRunner from './SubjectPaperRunner.vue'
import CustomPaperBuilderModal from './CustomPaperBuilderModal.vue'
import PrintWorksheetModal from '../PrintWorksheetModal.vue'
import { store, activeTerm, activeTermMeta } from '../../store/app.js'
import { ui, showToast } from '../../store/ui.js'
import { fetchPublishedPapers } from '../../api/papers.js'
import { getPaperRecord, summarizePaperHistory } from '../../utils/papers/paperHistory.js'
import { buildChinesePaperCatalog, generateChinesePaper, adaptRemoteSubjectPaper } from '../../utils/papers/chinesePaperGen.js'
import { buildEnglishPaperCatalog, generateEnglishPaper } from '../../utils/papers/englishPaperGen.js'

const props = defineProps({
  subject: { type: String, required: true }, // 'chinese' | 'english'
})

const FILTER_TABS = [
  { id: 'all', label: '全部' },
  { id: 'unit', label: '单元卷' },
  { id: 'midterm', label: '期中' },
  { id: 'final', label: '期末' },
  { id: 'remote', label: '🏛️ 真题' },
  { id: 'wrong', label: '错题卷' },
]

const filterCat = ref('all')
const loading = ref(false)
const activePaper = ref(null)
const activeCatalogItem = ref(null)
const attemptCounter = ref(0)
const remotePapers = ref([])
const builderOpen = ref(false)
const printOpen = ref(false)
const printPaperData = ref(null)

const termLabel = computed(() => activeTermMeta.value?.label || '一年级上')

const localCatalog = computed(() =>
  props.subject === 'english'
    ? buildEnglishPaperCatalog(activeTerm.value)
    : buildChinesePaperCatalog(activeTerm.value),
)

const remoteCatalog = computed(() =>
  remotePapers.value
    .map((r) => ({
      id: r.id,
      subject: r.subject,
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

const allCatalog = computed(() => [...remoteCatalog.value, ...localCatalog.value])

const filteredCatalog = computed(() => {
  if (filterCat.value === 'all') return allCatalog.value
  if (filterCat.value === 'remote') return remoteCatalog.value
  return allCatalog.value.filter((it) => it.category === filterCat.value)
})

const summary = computed(() => summarizePaperHistory(store.profile, { termId: activeTerm.value, subject: props.subject }))

function recordOf(paperId) {
  return getPaperRecord(store.profile, paperId)
}

function tierBadgeClass(tier) {
  if (tier === 'C') return 'bg-rose-50 text-rose-700 border border-rose-200'
  if (tier === 'B') return 'bg-amber-50 text-amber-700 border border-amber-200'
  return 'bg-emerald-50 text-emerald-700 border border-emerald-200'
}

let remoteReqSeq = 0
let remoteAbort = null

async function loadRemote() {
  const reqSeq = ++remoteReqSeq
  if (remoteAbort) remoteAbort.abort()
  const ctrl = new AbortController()
  remoteAbort = ctrl
  const res = await fetchPublishedPapers({ subject: props.subject, termId: activeTerm.value, signal: ctrl.signal })
  if (reqSeq !== remoteReqSeq || res?.aborted) return
  remotePapers.value = res.papers || []
}

async function buildPaperFromItem(item, attemptSeed = 'std') {
  if (item.isRemote) return adaptRemoteSubjectPaper(item.raw)
  return props.subject === 'english'
    ? generateEnglishPaper(item, attemptSeed, { profile: store.profile })
    : generateChinesePaper(item, attemptSeed, { profile: store.profile })
}

async function startItem(item) {
  loading.value = true
  try {
    activeCatalogItem.value = item
    attemptCounter.value = 0
    activePaper.value = await buildPaperFromItem(item, 'std')
  } catch (err) {
    showToast(`组卷失败：${err?.message || '请重试'}`)
  } finally {
    loading.value = false
  }
}

async function onReshuffle() {
  if (!activeCatalogItem.value || activeCatalogItem.value.isRemote) return
  attemptCounter.value++
  activePaper.value = await buildPaperFromItem(activeCatalogItem.value, `r${attemptCounter.value}`)
  showToast('🎲 已换一组新数字/新题重考')
}

async function printItem(item) {
  try {
    const p = await buildPaperFromItem(item, 'std')
    openPrint(p)
  } catch {
    showToast('生成打印卷失败，请重试')
  }
}

function openPrint(paper) {
  printPaperData.value = paper
  printOpen.value = true
}

function onCustomStart(paper) {
  builderOpen.value = false
  activeCatalogItem.value = null
  activePaper.value = paper
}

function onCustomPrint(paper) {
  builderOpen.value = false
  openPrint(paper)
}

function consumePendingSubjectPaper() {
  const pending = ui.pendingCustomPaper
  if (pending && pending.subject === props.subject) {
    ui.pendingCustomPaper = null
    onCustomStart(pending)
  }
}

watch(() => ui.pendingCustomPaper, consumePendingSubjectPaper)

watch([activeTerm, () => props.subject], () => {
  activePaper.value = null
  loadRemote()
})

onMounted(() => {
  loadRemote()
  consumePendingSubjectPaper()
})

onBeforeUnmount(() => {
  if (remoteAbort) remoteAbort.abort()
})
</script>
