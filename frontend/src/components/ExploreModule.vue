<template>
  <section class="space-y-4">
    <!-- 顶部标题与筛选 -->
    <div class="bg-white border-4 border-teal-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-3">
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 class="text-xl font-extrabold text-teal-900">🧭 知识探索馆</h3>
          <p class="text-xs text-stone-500 mt-1">科学 · 宇宙 · 历史 · 地理 · 编程 · 阅读 · 艺术 · 生活</p>
        </div>
        <div class="bg-teal-50 border border-teal-200 rounded-2xl px-3 py-1.5 text-right">
          <div class="text-[11px] font-bold text-teal-600">已完成探索</div>
          <div class="text-sm font-extrabold text-teal-900">{{ doneIds.length }} / {{ EXPLORE_ITEMS.length }}</div>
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
          class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 flex items-center gap-1"
          :class="
            activeCategory === cat.id
              ? 'bg-teal-500 border-teal-500 text-white shadow-2xs'
              : 'bg-white border-teal-100 text-teal-800 hover:bg-teal-50'
          "
          @click="activeCategory = cat.id"
        >
          <span>{{ cat.icon }}</span>
          <span>{{ cat.label }}</span>
        </button>
      </ScrollPillBar>

      <!-- 年级范围 + 我的收藏筛选 -->
      <div class="flex flex-wrap items-center gap-1.5 pt-1 border-t border-teal-50">
        <button
          v-for="g in GRADE_FILTERS"
          :key="g.id"
          type="button"
          class="btn-bounce px-2.5 py-1 rounded-full text-[11px] font-extrabold border transition"
          :class="activeGrade === g.id ? 'bg-sky-500 border-sky-500 text-white' : 'bg-sky-50 border-sky-100 text-sky-700 hover:bg-sky-100'"
          @click="activeGrade = g.id"
        >
          {{ g.label }}
        </button>
        <button
          type="button"
          class="btn-bounce ml-auto px-3 py-1 rounded-full text-[11px] font-extrabold border transition"
          :class="onlyFav ? 'bg-amber-400 border-amber-500 text-amber-950' : 'bg-amber-50 border-amber-200 text-amber-800'"
          @click="onlyFav = !onlyFav"
        >
          {{ onlyFav ? '★ 只看收藏中' : '☆ 我的收藏' }} ({{ favIds.length }})
        </button>
      </div>
    </div>

    <!-- 详情视图 -->
    <div v-if="activeItem" class="bg-white border-4 border-teal-200 rounded-3xl p-5 shadow-sm space-y-4">
      <div class="flex items-center justify-between gap-2">
        <button
          type="button"
          class="btn-bounce bg-stone-100 text-stone-600 font-extrabold text-xs px-3 py-2 rounded-xl border border-stone-200"
          @click="closeDetail"
        >
          ← 返回探索馆
        </button>
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="btn-bounce text-xs font-extrabold px-3 py-1.5 rounded-xl border-2"
            :class="isFav(activeItem.id) ? 'bg-amber-100 border-amber-300 text-amber-800' : 'bg-white border-stone-200 text-stone-500'"
            @click="onToggleFav(activeItem.id)"
          >
            {{ isFav(activeItem.id) ? '★ 已收藏' : '☆ 收藏' }}
          </button>
          <span
            v-if="isDone(activeItem.id)"
            class="text-xs font-extrabold bg-emerald-100 text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded-full"
          >
            ✅ 已完成
          </span>
        </div>
      </div>

      <div class="flex items-center gap-3">
        <span class="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-teal-50 border-2 border-teal-200 flex items-center justify-center text-3xl sm:text-4xl shrink-0">
          {{ activeItem.icon }}
        </span>
        <div>
          <h4 class="text-xl font-extrabold text-stone-800">{{ activeItem.title }}</h4>
          <div class="text-xs font-bold text-stone-500 mt-1">
            {{ activeItem.grades }} · 约 {{ activeItem.durationMin }} 分钟 · {{ activeItem.difficulty }}
          </div>
        </div>
      </div>

      <!-- 知识要点 -->
      <div class="bg-teal-50/60 border-2 border-teal-100 rounded-2xl p-4 space-y-2">
        <div class="text-xs font-extrabold text-teal-800">📖 探索小卡片</div>
        <ul class="space-y-1.5 text-sm text-stone-700 font-bold leading-relaxed list-disc list-inside">
          <li v-for="(pt, idx) in activeItem.points" :key="idx">{{ pt }}</li>
        </ul>
      </div>

      <!-- 互动挑战 -->
      <div class="bg-amber-50/70 border-2 border-amber-200 rounded-2xl p-4 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <div class="text-sm font-extrabold text-amber-900">🎮 互动小挑战（首次完成 +{{ activeItem.rewardStars }}⭐）</div>
          <button
            v-if="activeItem.challenge.type === 'order'"
            type="button"
            class="text-xs font-bold text-amber-700 bg-white border border-amber-200 px-2.5 py-1 rounded-lg"
            @click="resetOrder"
          >
            重排
          </button>
        </div>
        <div class="text-sm font-bold text-stone-700">{{ activeItem.challenge.prompt }}</div>

        <!-- 排序题 -->
        <template v-if="activeItem.challenge.type === 'order'">
          <div class="min-h-[44px] bg-white rounded-xl border border-amber-200 p-2 flex flex-wrap gap-1.5 items-center">
            <span v-if="!pickedOrder.length" class="text-xs text-stone-400 font-bold">按顺序点击下面的卡片放到这里</span>
            <span
              v-for="(item, i) in pickedOrder"
              :key="item"
              class="bg-teal-500 text-white text-xs font-extrabold px-3 py-1 rounded-full"
            >
              {{ i + 1 }}. {{ item }}
            </span>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              v-for="item in shuffledOrderItems"
              :key="item"
              type="button"
              class="btn-bounce py-3 px-2 rounded-xl border-2 text-xs sm:text-sm font-extrabold transition"
              :class="pickedOrder.includes(item) ? 'bg-stone-100 border-stone-200 text-stone-300' : 'bg-white border-amber-300 text-stone-800 hover:bg-amber-100'"
              :disabled="pickedOrder.includes(item)"
              @click="pickOrderItem(item)"
            >
              {{ item }}
            </button>
          </div>
        </template>

        <!-- 选择题 -->
        <div v-else class="grid grid-cols-1 xs:grid-cols-2 gap-2.5">
          <button
            v-for="opt in activeItem.challenge.options"
            :key="opt"
            type="button"
            class="btn-bounce py-3 px-2 rounded-xl border-2 text-sm font-extrabold bg-white border-amber-300 text-stone-800 hover:bg-amber-100"
            @click="answerQuiz(opt)"
          >
            {{ opt }}
          </button>
        </div>

        <div v-if="challengeFeedback" class="text-sm font-extrabold" :class="challengeOk ? 'text-emerald-600' : 'text-rose-500'">
          {{ challengeFeedback }}
        </div>
      </div>

      <!-- 线下观察任务 + 来源声明 -->
      <div class="bg-sky-50/70 border border-sky-200 rounded-2xl p-3.5 text-xs text-sky-900 space-y-1">
        <div class="font-extrabold">🌱 线下小实践（可选）：</div>
        <div class="leading-relaxed">{{ activeItem.offlineTask }}</div>
      </div>
      <div class="text-[11px] text-stone-400">来源说明：{{ activeItem.source }}</div>
    </div>

    <!-- 卡片列表 -->
    <div v-else-if="filteredItems.length" class="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <button
        v-for="item in filteredItems"
        :key="item.id"
        type="button"
        class="btn-bounce text-left bg-white border-2 rounded-3xl p-4 shadow-sm flex flex-col justify-between gap-3 transition"
        :class="isDone(item.id) ? 'border-emerald-300 bg-emerald-50/30' : 'border-teal-100 hover:border-teal-300'"
        @click="openDetail(item)"
      >
        <div class="flex items-start gap-3">
          <span class="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center text-3xl shrink-0">
            {{ item.icon }}
          </span>
          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between gap-1">
              <span class="text-sm font-extrabold text-stone-800 truncate">{{ item.title }}</span>
              <span v-if="isFav(item.id)" class="text-amber-500 text-xs shrink-0">★</span>
            </div>
            <p class="text-xs text-stone-500 mt-1 line-clamp-2">{{ item.summary }}</p>
          </div>
        </div>
        <div class="flex items-center justify-between text-[11px] font-bold">
          <span class="text-stone-400">{{ item.grades }} · {{ item.durationMin }} 分钟</span>
          <span
            class="px-2 py-0.5 rounded-full"
            :class="isDone(item.id) ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'"
          >
            {{ isDone(item.id) ? '✅ 已探索' : `+${item.rewardStars}⭐` }}
          </span>
        </div>
      </button>
    </div>
    <div v-else class="bg-white border-2 border-dashed border-teal-200 rounded-3xl p-8 text-center text-sm font-bold text-stone-400">
      {{ onlyFav ? '还没有收藏探索卡片，点开喜欢的卡片点右上角「☆ 收藏」吧！' : '该筛选条件下暂无探索卡片' }}
    </div>
  </section>
</template>

<script setup>
import { ref, computed } from 'vue'
import { EXPLORE_CATEGORIES, EXPLORE_ITEMS } from '../data/exploreCatalog.js'
import { store, completeExploreItem, toggleExploreFavorite } from '../store/app.js'
import { playClickSfx, playMagicMergeSound, playWrongSound } from '../utils/audio.js'
import ScrollPillBar from './common/ScrollPillBar.vue'

const GRADE_FILTERS = [
  { id: 'all', label: '全部年级' },
  { id: 'low', label: '1-2 年级' },
  { id: 'mid', label: '3-4 年级' },
  { id: 'high', label: '5-6 年级' },
]

const activeCategory = ref('all')
const activeGrade = ref('all')
const onlyFav = ref(false)
const activeItem = ref(null)
const pickedOrder = ref([])
const shuffledOrderItems = ref([])
const challengeFeedback = ref('')
const challengeOk = ref(false)

const doneIds = computed(() => store.profile?.exploreDone || [])
const favIds = computed(() => store.profile?.exploreFavorites || [])
const isDone = (id) => doneIds.value.includes(id)
const isFav = (id) => favIds.value.includes(id)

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

const filteredItems = computed(() =>
  EXPLORE_ITEMS.filter((it) => {
    if (activeCategory.value !== 'all' && it.category !== activeCategory.value) return false
    if (!gradeMatches(it.grades, activeGrade.value)) return false
    if (onlyFav.value && !favIds.value.includes(it.id)) return false
    return true
  }),
)

function shuffle(arr) {
  return [...arr].sort(() => Math.random() - 0.5)
}

function openDetail(item) {
  activeItem.value = item
  pickedOrder.value = []
  challengeFeedback.value = ''
  challengeOk.value = false
  if (item.challenge.type === 'order') {
    shuffledOrderItems.value = shuffle(item.challenge.items)
  }
}

function closeDetail() {
  activeItem.value = null
}

function onToggleFav(id) {
  playClickSfx()
  toggleExploreFavorite(id)
}

function resetOrder() {
  pickedOrder.value = []
  challengeFeedback.value = ''
}

function pickOrderItem(item) {
  if (!activeItem.value || pickedOrder.value.includes(item)) return
  playClickSfx()
  pickedOrder.value.push(item)
  const expected = activeItem.value.challenge.items
  if (pickedOrder.value.length === expected.length) {
    const ok = expected.every((v, idx) => pickedOrder.value[idx] === v)
    if (ok) {
      challengeOk.value = true
      playMagicMergeSound()
      const res = completeExploreItem(activeItem.value)
      challengeFeedback.value = res.duplicate
        ? '🎉 顺序全对！你之前已经领过星星啦'
        : `🎉 顺序全对！获得 +${res.reward}⭐`
    } else {
      challengeOk.value = false
      playWrongSound()
      challengeFeedback.value = '💡 顺序有一点不对哦，点右上角「重排」再试一次！'
    }
  }
}

function answerQuiz(opt) {
  if (!activeItem.value) return
  if (opt === activeItem.value.challenge.answer) {
    challengeOk.value = true
    playMagicMergeSound()
    const res = completeExploreItem(activeItem.value)
    challengeFeedback.value = `${activeItem.value.challenge.explain} ${res.duplicate ? '（已领过奖励）' : `+${res.reward}⭐`}`
  } else {
    challengeOk.value = false
    playWrongSound()
    challengeFeedback.value = '💡 再看看上面的探索小卡片哦！'
  }
}
</script>
