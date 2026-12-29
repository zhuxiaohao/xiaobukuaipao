<template>
  <section class="space-y-4">
    <!-- 顶部标题与筛选 -->
    <div class="bg-white border-2 border-teal-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-3">
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 class="text-xl font-extrabold text-teal-900">🧭 知识探索馆</h3>
          <p class="text-xs text-stone-500 mt-1">科学 · 宇宙 · 历史 · 地理 · 编程 · 阅读 · 艺术 · 生活</p>
        </div>
        <div class="bg-teal-50 border-2 border-teal-200 rounded-2xl px-3 py-1.5 text-right shrink-0">
          <div class="text-[11px] font-bold text-teal-600">已完成探索</div>
          <div class="text-sm font-extrabold text-teal-900 tabular-nums">{{ doneIds.length }} / {{ totalCount }}</div>
        </div>
      </div>

      <!-- 八大分类切换 -->
      <ScrollPillBar
        :active-key="activeCategory"
        fade-from-class="from-white"
        track-class="flex gap-1.5 pb-1"
      >
        <button
          v-for="cat in EXPLORE_CATEGORIES"
          :key="cat.id"
          type="button"
          :data-pill-active="activeCategory === cat.id ? 'true' : undefined"
          class="btn-bounce tablet-touch-btn shrink-0 px-3 py-1.5 rounded-full min-h-[38px] text-xs font-extrabold border-2 flex items-center gap-1 whitespace-nowrap"
          :class="
            activeCategory === cat.id
              ? 'bg-teal-500 border-teal-500 text-white shadow-2xs'
              : 'bg-white border-teal-100 text-teal-800 hover:bg-teal-50'
          "
          @click="selectCategory(cat.id)"
        >
          <span>{{ cat.icon }}</span>
          <span>{{ cat.label }}</span>
        </button>
      </ScrollPillBar>

      <!-- 年级范围 + 我的收藏 -->
      <div class="flex flex-wrap items-center gap-1.5 pt-1 border-t border-teal-50">
        <button
          v-for="g in GRADE_FILTERS"
          :key="g.id"
          type="button"
          class="btn-bounce tablet-touch-btn px-3 py-1.5 rounded-full min-h-[38px] text-xs font-extrabold border-2 transition"
          :class="activeGrade === g.id ? 'bg-sky-500 border-sky-500 text-white' : 'bg-sky-50 border-sky-100 text-sky-700 hover:bg-sky-100'"
          @click="activeGrade = g.id"
        >
          {{ g.label }}
        </button>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn ml-auto px-3.5 py-1.5 rounded-full min-h-[38px] text-xs font-extrabold border-2 transition"
          :class="onlyFav ? 'bg-amber-400 border-amber-500 text-amber-950' : 'bg-amber-50 border-amber-200 text-amber-800'"
          @click="onlyFav = !onlyFav"
        >
          {{ onlyFav ? '★ 只看收藏中' : '☆ 我的收藏' }} ({{ favIds.length }})
        </button>
      </div>

      <!-- 搜索 + 随机抽一篇 -->
      <div v-if="!activeItem" class="flex flex-wrap items-center gap-2 pt-1">
        <div class="relative flex-1 min-w-[200px]">
          <input
            v-model="searchQuery"
            type="search"
            placeholder="搜索标题、关键词或标签，如 太阳能 / 恐龙 / 月亮…"
            class="w-full min-h-[44px] bg-stone-50 border-2 border-teal-100 focus:border-teal-400 rounded-2xl pl-3.5 pr-10 py-2 text-sm font-bold text-stone-700 outline-none"
          />
          <button
            v-if="searchQuery"
            type="button"
            aria-label="清空搜索"
            class="tablet-touch-btn absolute right-1 top-1/2 -translate-y-1/2 px-2 py-1 text-stone-400 hover:text-stone-700 text-sm font-bold"
            @click="searchQuery = ''"
          >
            ×
          </button>
        </div>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn shrink-0 px-4 py-2 rounded-2xl bg-indigo-50 hover:bg-indigo-100 border-2 border-indigo-200 text-indigo-700 text-xs sm:text-sm font-extrabold"
          :disabled="loading || !filteredItems.length"
          @click="pickRandom"
        >
          🎲 随机抽一篇
        </button>
      </div>
    </div>
    <ExploreSolarTermBanner
      v-if="!activeItem"
      :spotlight-card="spotlightCard"
      :spotlight-badge="spotlightBadge"
      @open-detail="openDetail"
    />
    <ExploreTopicGrid
      v-if="!activeItem"
      :loading="loading"
      :filtered-items="filteredItems"
      :displayed-items="displayedItems"
      :search-query="searchQuery"
      :only-fav="onlyFav"
      :is-done="isDone"
      :is-fav="isFav"
      :challenge-type-label="challengeTypeLabel"
      @open-detail="openDetail"
      @load-more="visibleCount += PAGE_SIZE"
    />
    <ExploreReaderSheet
      ref="readerRef"
      :active-item="activeItem"
      :is-done="isDone"
      :is-fav="isFav"
      :challenge-type-label="challengeTypeLabel"
      @close="activeItem = null"
      @toggle-fav="onToggleFav"
    />
  </section>
</template>

<script setup>
import { ref, computed, watch, onMounted, onDeactivated, onBeforeUnmount } from 'vue'
import ExploreSolarTermBanner from './ExploreSolarTermBanner.vue'
import ExploreTopicGrid from './ExploreTopicGrid.vue'
import ExploreReaderSheet from './ExploreReaderSheet.vue'

const readerRef = ref(null)
import {
  EXPLORE_CATEGORIES,
  loadExploreCategory,
  loadAllExploreCategories,
  getLoadedBuiltinItems,
  mergeExploreItems,
  getRemoteExploreState,
  getMergedTotalCount,
  syncRemoteExplore,
  fetchSeasonalSpotlight,
  pickOfflineSpotlight,
} from '../data/explore/index.js'
import { store, activeTerm, toggleExploreFavorite } from '../store/app.js'
import { playClickSfx } from '../utils/audio.js'
import { exploreGradeForTerm } from '../utils/gradeNavConfig.js'
import ScrollPillBar from './common/ScrollPillBar.vue'

const PAGE_SIZE = 12
const GRADE_FILTERS = [
  { id: 'all', label: '全部年级' },
  { id: 'low', label: '1-2 年级' },
  { id: 'mid', label: '3-4 年级' },
  { id: 'high', label: '5-6 年级' },
]

function resolveExploreGrade(term) {
  const candidate = exploreGradeForTerm(term)
  return GRADE_FILTERS.some((g) => g.id === candidate) ? candidate : 'all'
}

const remoteState = getRemoteExploreState()
const loading = ref(true)
const activeCategory = ref('all')
const activeGrade = ref(resolveExploreGrade(activeTerm.value))
const onlyFav = ref(false)
const searchQuery = ref('')
const visibleCount = ref(PAGE_SIZE)
const loadedVersion = ref(0)

const activeItem = ref(null)
function openDetail(item) { activeItem.value = item }
const seasonalData = ref(null)

const doneIds = computed(() => store.profile?.exploreDone || [])
const favIds = computed(() => store.profile?.exploreFavorites || [])
const isDone = (id) => doneIds.value.includes(id)
const isFav = (id) => favIds.value.includes(id)

function challengeTypeLabel(type) {
  if (type === 'order') return '排序实验'
  if (type === 'judge') return '真假小侦探'
  if (type === 'match') return '趣味配对'
  return '单选闯关'
}

const totalCount = computed(() => {
  void loadedVersion.value
  void remoteState.value.revision
  return getMergedTotalCount()
})

const mergedItems = computed(() => {
  void loadedVersion.value
  const builtin = getLoadedBuiltinItems(activeCategory.value)
  const remoteFiltered = (remoteState.value.items || []).filter(
    (it) => activeCategory.value === 'all' || it.category === activeCategory.value,
  )
  return mergeExploreItems(builtin, remoteFiltered, remoteState.value.hiddenIds)
})

function gradeMatches(gradesStr = '', filterId = 'all') {
  if (filterId === 'all') return true
  const nums = String(gradesStr).match(/\d+/g)?.map(Number) || []
  if (nums.length < 2) return true
  const [minG, maxG] = nums
  if (filterId === 'low') return minG <= 2
  if (filterId === 'mid') return minG <= 4 && maxG >= 3
  if (filterId === 'high') return maxG >= 5
  return true
}

const filteredItems = computed(() => {
  const kw = searchQuery.value.trim().toLowerCase()
  return mergedItems.value.filter((it) => {
    if (!gradeMatches(it.grades, activeGrade.value)) return false
    if (onlyFav.value && !favIds.value.includes(it.id)) return false
    if (kw) {
      const hay = `${it.title || ''} ${it.summary || ''} ${(it.tags || []).join(' ')} ${(it.points || []).join(' ')}`.toLowerCase()
      if (!hay.includes(kw)) return false
    }
    return true
  })
})

const displayedItems = computed(() => filteredItems.value.slice(0, visibleCount.value))

const spotlightCard = computed(() => {
  if (seasonalData.value?.spotlightItem) return seasonalData.value.spotlightItem
  if (seasonalData.value?.dailyPickId) {
    const found = mergedItems.value.find((it) => it.id === seasonalData.value.dailyPickId)
    if (found) return found
  }
  return pickOfflineSpotlight(mergedItems.value)
})

const spotlightBadge = computed(() => {
  const term = seasonalData.value?.solarTerm
  if (term?.name && seasonalData.value?.spotlightItem?.seasonalTag === term.name) {
    return `${term.name} · 时令推荐`
  }
  return '今日好奇一问'
})

watch([activeCategory, activeGrade, onlyFav, searchQuery], () => {
  visibleCount.value = PAGE_SIZE
})

watch(
  activeTerm,
  (nextTerm) => {
    activeGrade.value = resolveExploreGrade(nextTerm)
    activeItem.value = null
  },
)

watch(searchQuery, async (val) => {
  if (val && val.trim()) {
    await loadAllExploreCategories()
    loadedVersion.value++
  }
})
async function selectCategory(catId) {
  activeCategory.value = catId
  loading.value = true
  try {
    if (catId === 'all') await loadAllExploreCategories()
    else await loadExploreCategory(catId)
    loadedVersion.value++
  } finally {
    loading.value = false
  }
}

function pickRandom() {
  const pool = filteredItems.value
  if (!pool.length) return
  const undone = pool.filter((it) => !isDone(it.id))
  const list = undone.length ? undone : pool
  const picked = list[Math.floor(Math.random() * list.length)]
  openDetail(picked)
}

function onToggleFav(id) {
  playClickSfx()
  toggleExploreFavorite(id)
}

onMounted(async () => {
  loading.value = true
  try {
    await loadAllExploreCategories()
    loadedVersion.value++
  } finally {
    loading.value = false
  }
  syncRemoteExplore().then(() => { loadedVersion.value++ })
  fetchSeasonalSpotlight().then((data) => { if (data) seasonalData.value = data })
})
onDeactivated(() => readerRef.value?.stopAudio())
onBeforeUnmount(() => readerRef.value?.stopAudio())

</script>
