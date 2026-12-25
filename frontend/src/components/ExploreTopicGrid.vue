<template>
  <div class="space-y-4">
    <!-- 骨架加载态（与正式网格列数一致，防 CLS） -->
    <div v-if="loading" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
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
    <template v-if="filteredItems.length">
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <button
          v-for="item in displayedItems"
          :key="item.id"
          type="button"
          class="btn-bounce tablet-touch-btn text-left bg-white border-2 rounded-3xl p-4 shadow-sm flex flex-col justify-between gap-3 transition"
          :class="isDone(item.id) ? 'border-emerald-300 bg-emerald-50/30' : item.pinned ? 'border-amber-300 bg-amber-50/20' : 'border-teal-100 hover:border-teal-300'"
          @click="emit('open-detail', item)"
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
          @click="emit('load-more')"
        >
          加载更多（剩余 {{ filteredItems.length - displayedItems.length }} 篇）
        </button>
      </div>
    </template>

    <div v-else class="bg-white border-2 border-dashed border-teal-200 rounded-3xl p-8 text-center text-sm font-bold text-stone-400">
      {{ searchQuery ? '没有搜到匹配的科普卡片，换个关键词试试吧～' : onlyFav ? '还没有收藏探索卡片，点开喜欢的卡片点右上角「☆ 收藏」吧！' : '该筛选条件下暂无探索卡片' }}
    </div>
  </div>
</template>

<script setup>
const PAGE_SIZE = 12
defineProps({
  loading: { type: Boolean, default: true },
  filteredItems: { type: Array, default: () => [] },
  displayedItems: { type: Array, default: () => [] },
  searchQuery: { type: String, default: '' },
  onlyFav: { type: Boolean, default: false },
  isDone: { type: Function, required: true },
  isFav: { type: Function, required: true },
  challengeTypeLabel: { type: Function, required: true },
})
const emit = defineEmits(['open-detail', 'load-more'])
</script>
