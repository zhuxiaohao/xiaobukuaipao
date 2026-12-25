<template>
  <div class="space-y-0">

    <!-- 时令 / 今日好奇一问置顶横幅 -->
    <div
      v-if="spotlightCard"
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
        @click="emit('open-detail', spotlightCard)"
      >
        立即探索 →
      </button>
    </div>

  </div>
</template>

<script setup>
defineProps({
  spotlightCard: { type: Object, default: null },
  spotlightBadge: { type: String, default: '' },
})
const emit = defineEmits(['open-detail'])
</script>
