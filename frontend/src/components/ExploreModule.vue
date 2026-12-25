<template>
  <section class="space-y-4">
    <!-- 顶部标题与筛选 -->
    <div class="bg-white border-4 border-teal-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-3">
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 class="text-xl font-extrabold text-teal-900">🧭 知识探索馆</h3>
          <p class="text-xs text-stone-500 mt-1">科学 · 宇宙 · 历史 · 地理 · 编程 · 阅读 · 艺术 · 生活</p>
        </div>
        <div class="bg-teal-50 border border-teal-200 rounded-2xl px-3 py-1.5 text-right shrink-0">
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
          class="btn-bounce tablet-touch-btn shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 flex items-center gap-1 whitespace-nowrap"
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
          class="btn-bounce tablet-touch-btn px-3 py-1.5 rounded-full text-xs font-extrabold border transition"
          :class="activeGrade === g.id ? 'bg-sky-500 border-sky-500 text-white' : 'bg-sky-50 border-sky-100 text-sky-700 hover:bg-sky-100'"
          @click="activeGrade = g.id"
        >
          {{ g.label }}
        </button>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn ml-auto px-3.5 py-1.5 rounded-full text-xs font-extrabold border transition"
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

    <!-- 时令 / 今日好奇一问置顶横幅 -->
    <div
      v-if="!activeItem && spotlightCard"
      class="bg-gradient-to-r from-amber-50 via-orange-50 to-teal-50 border-2 border-amber-200 rounded-3xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
    >
      <div class="flex items-start gap-3 min-w-0">
        <span class="w-12 h-12 rounded-2xl bg-white border-2 border-amber-200 flex items-center justify-center text-3xl shrink-0">
          {{ spotlightCard.icon || '🌟' }}
        </span>
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-900">
              {{ spotlightBadge }}
            </span>
            <span class="text-[11px] font-bold text-stone-400">{{ spotlightCard.grades }}</span>
          </div>
          <div class="text-sm sm:text-base font-extrabold text-stone-800 mt-1 truncate">{{ spotlightCard.title }}</div>
          <p class="text-xs text-stone-500 mt-0.5 line-clamp-2">{{ spotlightCard.summary }}</p>
        </div>
      </div>
      <button
        type="button"
        class="btn-bounce tablet-touch-btn shrink-0 px-4 py-2.5 rounded-2xl bg-teal-500 hover:bg-teal-600 text-white text-xs sm:text-sm font-extrabold shadow-xs"
        @click="openDetail(spotlightCard)"
      >
        立即探索 →
      </button>
    </div>

    <!-- 详情视图（横屏 lg+ 左右 7/5 分栏，一屏边看要点边答题） -->
    <div v-if="activeItem" class="bg-white border-4 border-teal-200 rounded-3xl p-4 sm:p-6 shadow-sm space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          class="btn-bounce tablet-touch-btn bg-stone-100 text-stone-600 font-extrabold text-xs sm:text-sm px-3.5 py-2 rounded-xl border border-stone-200"
          @click="closeDetail"
        >
          ← 返回探索馆
        </button>
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="btn-bounce tablet-touch-btn text-xs sm:text-sm font-extrabold px-3.5 py-2 rounded-xl border-2"
            :class="isSpeaking ? 'bg-teal-500 border-teal-600 text-white animate-pulse' : 'bg-teal-50 border-teal-200 text-teal-800 hover:bg-teal-100'"
            @click="toggleReadAloud"
          >
            {{ isSpeaking ? '⏹️ 停止朗读' : '🔊 听科普' }}
          </button>
          <button
            type="button"
            class="btn-bounce tablet-touch-btn text-xs sm:text-sm font-extrabold px-3.5 py-2 rounded-xl border-2"
            :class="isFav(activeItem.id) ? 'bg-amber-100 border-amber-300 text-amber-800' : 'bg-white border-stone-200 text-stone-500'"
            @click="onToggleFav(activeItem.id)"
          >
            {{ isFav(activeItem.id) ? '★ 已收藏' : '☆ 收藏' }}
          </button>
          <span
            v-if="isDone(activeItem.id)"
            class="text-xs font-extrabold bg-emerald-100 text-emerald-700 border border-emerald-200 px-2.5 py-1.5 rounded-full"
          >
            ✅ 已完成
          </span>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <!-- 左栏（7 列）：标题、要点（支持朗读逐句高亮）、居家小实践 -->
        <div class="lg:col-span-7 space-y-4 min-w-0">
          <div class="flex items-center gap-3">
            <span class="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-teal-50 border-2 border-teal-200 flex items-center justify-center text-3xl sm:text-4xl shrink-0">
              {{ activeItem.icon }}
            </span>
            <div class="min-w-0">
              <h4
                class="text-lg sm:text-xl font-extrabold text-stone-800 rounded-xl px-1 transition"
                :class="speakingIdx === 0 ? 'ring-2 ring-teal-400 bg-teal-50/60' : ''"
              >
                {{ activeItem.title }}
              </h4>
              <div class="text-xs font-bold text-stone-500 mt-1">
                {{ activeItem.grades }} · 约 {{ activeItem.durationMin }} 分钟 · {{ activeItem.difficulty }}
              </div>
              <div v-if="activeItem.tags?.length" class="flex flex-wrap gap-1 mt-1.5">
                <span
                  v-for="tag in activeItem.tags"
                  :key="tag"
                  class="text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-100 px-2 py-0.5 rounded-full"
                >
                  #{{ tag }}
                </span>
              </div>
            </div>
          </div>

          <p
            class="text-sm font-bold text-stone-600 leading-relaxed rounded-xl px-2 py-1 transition"
            :class="speakingIdx === 1 ? 'ring-2 ring-teal-400 bg-teal-50/60' : ''"
          >
            {{ activeItem.summary }}
          </p>

          <!-- 知识要点 -->
          <div class="bg-teal-50/60 border-2 border-teal-100 rounded-2xl p-4 space-y-2">
            <div class="text-xs font-extrabold text-teal-800">📖 探索小卡片</div>
            <ul class="space-y-2 text-sm text-stone-700 font-bold leading-relaxed">
              <li
                v-for="(pt, idx) in activeItem.points"
                :key="idx"
                class="rounded-xl px-2.5 py-1.5 transition"
                :class="speakingIdx === idx + 2 ? 'ring-2 ring-teal-400 bg-white' : ''"
              >
                <span class="text-teal-500 mr-1">{{ idx + 1 }}.</span>{{ pt }}
              </li>
            </ul>
          </div>

          <!-- 线下观察任务 + 来源声明 -->
          <div class="bg-sky-50/70 border border-sky-200 rounded-2xl p-3.5 text-xs text-sky-900 space-y-1">
            <div class="font-extrabold">🌱 居家小实践（可选）：</div>
            <div class="leading-relaxed">{{ activeItem.offlineTask }}</div>
          </div>
          <div class="text-[11px] text-stone-400">来源说明：{{ activeItem.source }}</div>
        </div>

        <!-- 右栏（5 列）：4 种互动挑战 -->
        <div class="lg:col-span-5 bg-amber-50/70 border-2 border-amber-200 rounded-2xl p-4 space-y-3 min-w-0">
          <div class="flex items-center justify-between gap-2">
            <div class="text-sm font-extrabold text-amber-900">
              🎮 {{ challengeTypeLabel(activeItem.challenge.type) }}（首次 +{{ activeItem.rewardStars }}⭐）
            </div>
            <button
              v-if="activeItem.challenge.type === 'order'"
              type="button"
              class="tablet-touch-btn text-xs font-bold text-amber-700 bg-white border border-amber-200 px-3 py-1.5 rounded-xl"
              @click="resetOrder"
            >
              重排
            </button>
          </div>
          <div class="text-sm font-bold text-stone-700">{{ activeItem.challenge.prompt }}</div>

          <!-- 1. 排序题 -->
          <template v-if="activeItem.challenge.type === 'order'">
            <div class="min-h-[48px] bg-white rounded-xl border border-amber-200 p-2 flex flex-wrap gap-1.5 items-center">
              <span v-if="!pickedOrder.length" class="text-xs text-stone-400 font-bold">按顺序点击下面的卡片放到这里</span>
              <span
                v-for="(item, i) in pickedOrder"
                :key="item"
                class="bg-teal-500 text-white text-xs font-extrabold px-3 py-1 rounded-full"
              >
                {{ i + 1 }}. {{ item }}
              </span>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <button
                v-for="item in shuffledOrderItems"
                :key="item"
                type="button"
                class="btn-bounce tablet-touch-btn min-h-[48px] py-3 px-2 rounded-xl border-2 text-xs sm:text-sm font-extrabold transition"
                :class="pickedOrder.includes(item) ? 'bg-stone-100 border-stone-200 text-stone-300' : 'bg-white border-amber-300 text-stone-800 hover:bg-amber-100'"
                :disabled="pickedOrder.includes(item)"
                @click="pickOrderItem(item)"
              >
                {{ item }}
              </button>
            </div>
          </template>

          <!-- 2. 真假小侦探（judge） -->
          <template v-else-if="activeItem.challenge.type === 'judge'">
            <div class="space-y-2.5">
              <div
                v-for="(st, si) in activeItem.challenge.statements"
                :key="si"
                class="bg-white rounded-2xl border-2 p-3 space-y-2 transition"
                :class="judgeState[si] === 'ok' ? 'border-emerald-300 bg-emerald-50/40' : judgeState[si] === 'bad' ? 'border-rose-300 animate-shake' : 'border-amber-200'"
              >
                <div class="text-xs sm:text-sm font-extrabold text-stone-800 leading-snug">{{ si + 1 }}. {{ st.text }}</div>
                <div class="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    class="btn-bounce tablet-touch-btn py-2 px-2 rounded-xl border-2 text-xs font-extrabold transition"
                    :class="judgePicked[si] === true ? (st.isTrue ? 'bg-emerald-500 border-emerald-600 text-white' : 'bg-rose-500 border-rose-600 text-white') : 'bg-emerald-50 border-emerald-200 text-emerald-800'"
                    :disabled="judgeState[si] === 'ok'"
                    @click="answerJudge(si, true)"
                  >
                    ✅ 是真的
                  </button>
                  <button
                    type="button"
                    class="btn-bounce tablet-touch-btn py-2 px-2 rounded-xl border-2 text-xs font-extrabold transition"
                    :class="judgePicked[si] === false ? (!st.isTrue ? 'bg-emerald-500 border-emerald-600 text-white' : 'bg-rose-500 border-rose-600 text-white') : 'bg-rose-50 border-rose-200 text-rose-800'"
                    :disabled="judgeState[si] === 'ok'"
                    @click="answerJudge(si, false)"
                  >
                    ❌ 是假的
                  </button>
                </div>
                <div v-if="judgeState[si] && st.explain" class="text-[11px] font-bold leading-snug" :class="judgeState[si] === 'ok' ? 'text-emerald-700' : 'text-rose-600'">
                  {{ judgeState[si] === 'ok' ? '答对啦！' : '再想想：' }}{{ st.explain }}
                </div>
              </div>
            </div>
          </template>

          <!-- 3. 趣味配对（match） -->
          <template v-else-if="activeItem.challenge.type === 'match'">
            <div class="grid grid-cols-2 gap-2.5">
              <div class="space-y-2">
                <button
                  v-for="item in matchLeftItems"
                  :key="'L-' + item"
                  type="button"
                  class="btn-bounce tablet-touch-btn w-full min-h-[48px] px-2 py-2.5 rounded-xl border-2 text-xs font-extrabold transition break-words"
                  :class="matchLeftClass(item)"
                  :disabled="matchedLefts.includes(item)"
                  @click="pickMatchLeft(item)"
                >
                  {{ item }}
                </button>
              </div>
              <div class="space-y-2">
                <button
                  v-for="item in matchRightItems"
                  :key="'R-' + item"
                  type="button"
                  class="btn-bounce tablet-touch-btn w-full min-h-[48px] px-2 py-2.5 rounded-xl border-2 text-xs font-extrabold transition break-words"
                  :class="matchRightClass(item)"
                  :disabled="matchedRights.includes(item)"
                  @click="pickMatchRight(item)"
                >
                  {{ item }}
                </button>
              </div>
            </div>
          </template>

          <!-- 4. 选择题（quiz，兼容字符串或 0-based 整数索引答案） -->
          <div v-else class="grid grid-cols-1 gap-2.5">
            <button
              v-for="(opt, oIdx) in activeItem.challenge.options"
              :key="opt"
              type="button"
              class="btn-bounce tablet-touch-btn min-h-[48px] py-3 px-3 rounded-xl border-2 text-sm font-extrabold bg-white border-amber-300 text-stone-800 hover:bg-amber-100 text-left"
              @click="answerQuiz(opt, oIdx)"
            >
              {{ opt }}
            </button>
          </div>

          <div v-if="challengeFeedback" class="text-sm font-extrabold leading-relaxed" :class="challengeOk ? 'text-emerald-600' : 'text-rose-500'">
            {{ challengeFeedback }}
          </div>
        </div>
      </div>
    </div>

    <!-- 骨架加载态（与正式网格列数一致，防 CLS） -->
    <div v-else-if="loading" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      <div
        v-for="n in 6"
        :key="n"
        class="bg-white border-2 border-teal-100 rounded-3xl p-4 h-36 animate-pulse flex flex-col justify-between"
      >
        <div class="flex items-start gap-3">
          <div class="w-12 h-12 rounded-2xl bg-teal-100/70 shrink-0"></div>
          <div class="flex-1 space-y-2">
            <div class="h-4 w-3/4 rounded-full bg-teal-100/70"></div>
            <div class="h-3 w-full rounded-full bg-stone-100"></div>
            <div class="h-3 w-2/3 rounded-full bg-stone-100"></div>
          </div>
        </div>
        <div class="flex justify-between">
          <div class="h-3 w-20 rounded-full bg-stone-100"></div>
          <div class="h-4 w-12 rounded-full bg-amber-100/80"></div>
        </div>
      </div>
    </div>

    <!-- 卡片列表（渐进分页） -->
    <template v-else-if="filteredItems.length">
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <button
          v-for="item in displayedItems"
          :key="item.id"
          type="button"
          class="btn-bounce tablet-touch-btn text-left bg-white border-2 rounded-3xl p-4 shadow-sm flex flex-col justify-between gap-3 transition"
          :class="isDone(item.id) ? 'border-emerald-300 bg-emerald-50/30' : item.pinned ? 'border-amber-300 bg-amber-50/20' : 'border-teal-100 hover:border-teal-300'"
          @click="openDetail(item)"
        >
          <div class="flex items-start gap-3">
            <span class="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center text-3xl shrink-0">
              {{ item.icon }}
            </span>
            <div class="flex-1 min-w-0">
              <div class="flex items-center justify-between gap-1">
                <span class="text-sm font-extrabold text-stone-800 line-clamp-1">{{ item.title }}</span>
                <span v-if="item.pinned" class="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-amber-200 text-amber-900 shrink-0">推荐</span>
                <span v-else-if="isFav(item.id)" class="text-amber-500 text-xs shrink-0">★</span>
              </div>
              <p class="text-xs text-stone-500 mt-1 line-clamp-2">{{ item.summary }}</p>
            </div>
          </div>
          <div class="flex items-center justify-between text-[11px] font-bold gap-2">
            <span class="text-stone-400 truncate">{{ item.grades }} · {{ challengeTypeLabel(item.challenge?.type) }}</span>
            <span
              class="shrink-0 px-2 py-0.5 rounded-full"
              :class="isDone(item.id) ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'"
            >
              {{ isDone(item.id) ? '✅ 已探索' : `+${item.rewardStars}⭐` }}
            </span>
          </div>
        </button>
      </div>

      <div v-if="displayedItems.length < filteredItems.length" class="flex justify-center pt-1">
        <button
          type="button"
          class="btn-bounce tablet-touch-btn px-6 py-3 rounded-2xl bg-teal-500 hover:bg-teal-600 text-white text-sm font-extrabold shadow-xs"
          @click="visibleCount += PAGE_SIZE"
        >
          加载更多（剩余 {{ filteredItems.length - displayedItems.length }} 篇）
        </button>
      </div>
    </template>

    <div v-else class="bg-white border-2 border-dashed border-teal-200 rounded-3xl p-8 text-center text-sm font-bold text-stone-400">
      {{ searchQuery ? '没有搜到匹配的科普卡片，换个关键词试试吧～' : onlyFav ? '还没有收藏探索卡片，点开喜欢的卡片点右上角「☆ 收藏」吧！' : '该筛选条件下暂无探索卡片' }}
    </div>
  </section>
</template>

<script setup>
import { ref, computed, watch, onMounted, onDeactivated, onBeforeUnmount } from 'vue'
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
import { store, completeExploreItem, toggleExploreFavorite } from '../store/app.js'
import { speakParagraphs, stopSpeaking, playClickSfx, playMagicMergeSound, playWrongSound } from '../utils/audio.js'
import ScrollPillBar from './common/ScrollPillBar.vue'

const PAGE_SIZE = 12
const GRADE_FILTERS = [
  { id: 'all', label: '全部年级' },
  { id: 'low', label: '1-2 年级' },
  { id: 'mid', label: '3-4 年级' },
  { id: 'high', label: '5-6 年级' },
]

const remoteState = getRemoteExploreState()
const loading = ref(true)
const activeCategory = ref('all')
const activeGrade = ref('all')
const onlyFav = ref(false)
const searchQuery = ref('')
const visibleCount = ref(PAGE_SIZE)
const loadedVersion = ref(0)

const activeItem = ref(null)
const seasonalData = ref(null)

// 朗读状态
const isSpeaking = ref(false)
const speakingIdx = ref(-1)

// 4 种互动题型状态
const pickedOrder = ref([])
const shuffledOrderItems = ref([])
const judgePicked = ref({})
const judgeState = ref({})
const matchLeftItems = ref([])
const matchRightItems = ref([])
const selectedMatchLeft = ref('')
const matchedLefts = ref([])
const matchedRights = ref([])
const wrongMatchRight = ref('')
const challengeFeedback = ref('')
const challengeOk = ref(false)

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

function shuffle(arr) {
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

function stopAudio() {
  stopSpeaking()
  isSpeaking.value = false
  speakingIdx.value = -1
}

function toggleReadAloud() {
  if (!activeItem.value) return
  if (isSpeaking.value) {
    stopAudio()
    return
  }
  const it = activeItem.value
  const sentences = [it.title, it.summary, ...(it.points || []), `居家小实践：${it.offlineTask}`]
  isSpeaking.value = true
  speakParagraphs(sentences, {
    lang: 'zh-CN',
    rate: 0.9,
    onIndex: (idx) => {
      speakingIdx.value = idx
    },
    onDone: () => {
      isSpeaking.value = false
      speakingIdx.value = -1
    },
  })
}

function openDetail(item) {
  stopAudio()
  activeItem.value = item
  pickedOrder.value = []
  judgePicked.value = {}
  judgeState.value = {}
  selectedMatchLeft.value = ''
  matchedLefts.value = []
  matchedRights.value = []
  wrongMatchRight.value = ''
  challengeFeedback.value = ''
  challengeOk.value = false
  if (item.challenge?.type === 'order') {
    shuffledOrderItems.value = shuffle(item.challenge.items || [])
  } else if (item.challenge?.type === 'match') {
    const pairs = item.challenge.pairs || []
    matchLeftItems.value = shuffle(pairs.map((p) => p.left))
    matchRightItems.value = shuffle(pairs.map((p) => p.right))
  }
}

function closeDetail() {
  stopAudio()
  activeItem.value = null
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

function markCompleted(prefixText) {
  challengeOk.value = true
  playMagicMergeSound()
  const res = completeExploreItem(activeItem.value)
  challengeFeedback.value = res.duplicate
    ? `🌟 复习完成！${prefixText}（已领过奖励）`
    : `🎉 ${prefixText}！获得 +${res.reward}⭐`
}

function resetOrder() {
  pickedOrder.value = []
  challengeFeedback.value = ''
}

function pickOrderItem(item) {
  if (!activeItem.value || pickedOrder.value.includes(item)) return
  playClickSfx()
  pickedOrder.value.push(item)
  const expected = activeItem.value.challenge.items || []
  if (pickedOrder.value.length === expected.length) {
    const ok = expected.every((v, idx) => pickedOrder.value[idx] === v)
    if (ok) {
      markCompleted('顺序全对')
    } else {
      challengeOk.value = false
      playWrongSound()
      challengeFeedback.value = '💡 顺序有一点不对哦，点右上角「重排」再试一次！'
    }
  }
}

function answerJudge(idx, choice) {
  if (!activeItem.value || judgeState.value[idx] === 'ok') return
  const st = activeItem.value.challenge.statements[idx]
  judgePicked.value = { ...judgePicked.value, [idx]: choice }
  if (choice === st.isTrue) {
    playClickSfx()
    judgeState.value = { ...judgeState.value, [idx]: 'ok' }
    const allOk = activeItem.value.challenge.statements.every((_, i) => judgeState.value[i] === 'ok')
    if (allOk) markCompleted('全部判断正确')
  } else {
    playWrongSound()
    judgeState.value = { ...judgeState.value, [idx]: 'bad' }
  }
}

function matchLeftClass(left) {
  if (matchedLefts.value.includes(left)) return 'bg-emerald-100 border-emerald-400 text-emerald-800 opacity-80'
  if (selectedMatchLeft.value === left) return 'bg-teal-500 border-teal-600 text-white shadow-sm'
  return 'bg-white border-amber-300 text-stone-800 hover:bg-amber-100'
}

function matchRightClass(right) {
  if (matchedRights.value.includes(right)) return 'bg-emerald-100 border-emerald-400 text-emerald-800 opacity-80'
  if (wrongMatchRight.value === right) return 'bg-rose-100 border-rose-400 text-rose-700 animate-shake'
  return 'bg-white border-sky-300 text-stone-800 hover:bg-sky-50'
}

function pickMatchLeft(left) {
  if (matchedLefts.value.includes(left)) return
  playClickSfx()
  selectedMatchLeft.value = left
  wrongMatchRight.value = ''
}

function pickMatchRight(right) {
  if (matchedRights.value.includes(right) || !selectedMatchLeft.value) return
  const pair = (activeItem.value?.challenge?.pairs || []).find((p) => p.left === selectedMatchLeft.value)
  if (pair && pair.right === right) {
    playClickSfx()
    matchedLefts.value = [...matchedLefts.value, pair.left]
    matchedRights.value = [...matchedRights.value, pair.right]
    selectedMatchLeft.value = ''
    wrongMatchRight.value = ''
    if (matchedLefts.value.length === (activeItem.value.challenge.pairs || []).length) {
      markCompleted('全部配对成功')
    }
  } else {
    playWrongSound()
    wrongMatchRight.value = right
    setTimeout(() => {
      if (wrongMatchRight.value === right) wrongMatchRight.value = ''
    }, 550)
  }
}

function answerQuiz(opt, idx) {
  if (!activeItem.value) return
  const ans = activeItem.value.challenge.answer
  const isRight = typeof ans === 'number' ? idx === ans : opt === ans
  if (isRight) {
    markCompleted(activeItem.value.challenge.explain || '答对啦')
  } else {
    challengeOk.value = false
    playWrongSound()
    challengeFeedback.value = '💡 再看看左边的探索小卡片哦！'
  }
}

onMounted(async () => {
  loading.value = true
  try {
    await loadAllExploreCategories()
    loadedVersion.value++
  } finally {
    loading.value = false
  }
  syncRemoteExplore().then(() => {
    loadedVersion.value++
  })
  fetchSeasonalSpotlight().then((data) => {
    if (data) seasonalData.value = data
  })
})

onDeactivated(() => {
  stopAudio()
})

onBeforeUnmount(() => {
  stopAudio()
})
</script>
