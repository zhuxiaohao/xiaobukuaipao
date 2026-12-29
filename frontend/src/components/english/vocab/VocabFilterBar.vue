<template>
    <!-- 顶部说明 + 三层筛选 + 搜索 + 小测入口 -->
    <div class="bg-gradient-to-r from-indigo-50 via-violet-50 to-indigo-50 border-3 border-indigo-200 rounded-3xl p-4 space-y-3">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div class="min-w-0">
          <h3 class="text-lg font-extrabold text-indigo-950">📚 常见英语单词图卡（{{ loading ? '加载中…' : `${mergedStats.total} 词` }}）</h3>
          <p class="text-xs font-bold text-stone-500 mt-0.5">
            {{ categoryCount }} 大新课标核心主题 · 教材同步 · 难度分级 · 点击卡片听发音
          </p>
        </div>
        <div class="flex items-center gap-1.5 flex-wrap shrink-0">
          <div
            v-if="filteredWordsCount >= 20"
            class="inline-flex bg-white border-2 border-indigo-200 rounded-xl p-0.5 text-[11px] font-extrabold"
          >
            <button
              type="button"
              class="px-2 py-1 rounded-lg transition touch-hit-expand"
              :class="quizLength === 5 ? 'bg-indigo-600 text-white' : 'text-indigo-700'"
              @click="emit('update:quizLength', 5)"
            >
              5题快测
            </button>
            <button
              type="button"
              class="px-2 py-1 rounded-lg transition touch-hit-expand"
              :class="quizLength === 10 ? 'bg-indigo-600 text-white' : 'text-indigo-700'"
              @click="emit('update:quizLength', 10)"
            >
              10题挑战
            </button>
          </div>
          <button
            type="button"
            class="btn-bounce shrink-0 px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-extrabold shadow-xs disabled:opacity-50"
            :disabled="loading || !allMergedWordsCount"
            @click="emit('start-quiz')"
          >
            🎧 本主题小测 (掉英语糖果)
          </button>
        </div>
      </div>

      <!-- 复习进度条（艾宾浩斯 SRS） -->
      <div class="flex items-center justify-between gap-2 flex-wrap bg-white/80 border border-indigo-200/80 rounded-2xl px-3 py-2 text-xs font-extrabold">
        <div class="flex items-center gap-2 sm:gap-3 flex-wrap text-stone-700">
          <span class="text-rose-600">⏰ 今日待复习 {{ srsSummary.dueCount }}</span>
          <span class="text-amber-600">⭐ 生词本 {{ srsSummary.bookmarkedCount }}</span>
          <span class="text-emerald-700">✅ 已掌握 {{ srsSummary.mastered }} / {{ srsSummary.total }}</span>
        </div>
        <button
          v-if="srsSummary.dueCount > 0"
          type="button"
          class="btn-bounce min-h-[44px] px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold shadow-2xs"
          @click="emit('start-due-quiz')"
        >
          🚀 开始今日复习小测（{{ Math.min(10, srsSummary.dueCount) }} 词）
        </button>
      </div>

      <!-- 第一层：来源切换（全部 / 当前学期教材 / 全部教材） -->
      <div class="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          class="btn-bounce px-3 py-1 rounded-full text-xs font-extrabold border-2 transition touch-hit-expand"
          :class="activeSource === 'all' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-indigo-700 border-indigo-100'"
          @click="emit('update:activeSource', 'all')"
        >
          全部词库
        </button>
        <button
          v-if="mergedStats.currentTermCount > 0"
          type="button"
          class="btn-bounce min-h-[44px] px-3.5 py-2 rounded-full text-xs font-extrabold border-2 transition"
          :class="activeSource === 'current_term' ? 'bg-amber-600 text-white border-amber-600' : 'bg-white text-amber-800 border-amber-200'"
          @click="emit('update:activeSource', 'current_term')"
        >
          当前学期教材
          <span class="ml-1 opacity-85">{{ mergedStats.currentTermCount }}</span>
        </button>
        <button
          v-if="mergedStats.textbookTotal > 0"
          type="button"
          class="btn-bounce min-h-[44px] px-3.5 py-2 rounded-full text-xs font-extrabold border-2 transition"
          :class="activeSource === 'textbook' ? 'bg-amber-600 text-white border-amber-600' : 'bg-white text-amber-800 border-amber-200'"
          @click="emit('update:activeSource', 'textbook')"
        >
          全部教材词
          <span class="ml-1 opacity-85">{{ mergedStats.textbookTotal }}</span>
        </button>
      </div>

      <!-- 第二层：难度分级与复习状态胶囊 -->
      <ScrollPillBar
        :active-key="activeStatus !== 'all' ? 'st:' + activeStatus : 'lv:' + activeLevel"
        fade-left-class="from-indigo-50"
        fade-right-class="from-indigo-50"
        track-class="flex items-center gap-1.5 pb-0.5"
      >
        <button
          v-for="lv in vocabLevels"
          :key="lv.id"
          type="button"
          :data-pill-active="activeStatus === 'all' && activeLevel === lv.id ? 'true' : undefined"
          class="btn-bounce shrink-0 px-3 py-1 rounded-xl text-[11px] font-extrabold border-2 transition touch-hit-expand"
          :class="activeLevel === lv.id ? levelActiveClass(lv.id) : 'bg-white text-stone-600 border-stone-200'"
          @click="emit('update:activeLevel', lv.id)"
        >
          {{ lv.short }}
        </button>
        <span class="w-px h-4 bg-indigo-200 shrink-0 mx-0.5"></span>
        <button
          v-for="st in statusFilters"
          :key="st.id"
          type="button"
          :data-pill-active="activeStatus !== 'all' && activeStatus === st.id ? 'true' : undefined"
          class="btn-bounce shrink-0 px-2.5 py-1 rounded-xl text-[11px] font-extrabold border-2 transition touch-hit-expand"
          :class="activeStatus === st.id ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-stone-600 border-stone-200'"
          @click="emit('update:activeStatus', st.id)"
        >
          {{ st.label }}
        </button>
      </ScrollPillBar>

      <!-- 第三层：20 大主题横向滚动胶囊（带动态词数） -->
      <ScrollPillBar
        :active-key="activeCat"
        fade-left-class="from-indigo-50"
        fade-right-class="from-indigo-50"
        track-class="flex gap-1.5 pb-0.5"
      >
        <button
          v-for="c in displayCategories"
          :key="c.id"
          type="button"
          :data-pill-active="activeCat === c.id ? 'true' : undefined"
          class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition touch-hit-expand"
          :class="activeCat === c.id ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-indigo-700 border-indigo-100'"
          @click="emit('update:activeCat', c.id)"
        >
          {{ c.emoji }} {{ c.label }}
          <span class="ml-0.5 text-[10px] opacity-75">{{ categoryCounts[c.id] || 0 }}</span>
        </button>
      </ScrollPillBar>

      <!-- 搜索框 -->
      <div class="flex items-center gap-2">
        <input
          :model-value="keyword"
          @update:model-value="emit('update:keyword', $event)"
          type="search"
          placeholder="搜索英文、中文、例句或词性，如 apple / 苹果 / n. ..."
          class="flex-1 min-w-0 bg-white border-2 border-indigo-200 rounded-2xl px-3.5 py-2 text-sm font-bold outline-none focus:border-indigo-400"
        />
        <span class="text-xs font-extrabold text-indigo-600 shrink-0">{{ filteredWordsCount }} 个</span>
      </div>
    </div>
</template>

<script setup>
import ScrollPillBar from '../../common/ScrollPillBar.vue'

defineProps({
  loading: { type: Boolean, default: false },
  mergedStats: { type: Object, required: true },
  srsSummary: { type: Object, required: true },
  categoryCount: { type: Number, default: 0 },
  filteredWordsCount: { type: Number, default: 0 },
  allMergedWordsCount: { type: Number, default: 0 },
  quizLength: { type: Number, default: 5 },
  activeSource: { type: String, default: 'all' },
  activeLevel: { type: Number, default: 0 },
  activeStatus: { type: String, default: 'all' },
  activeCat: { type: String, default: 'all' },
  keyword: { type: String, default: '' },
  statusFilters: { type: Array, default: () => [] },
  vocabLevels: { type: Array, default: () => [] },
  displayCategories: { type: Array, default: () => [] },
  categoryCounts: { type: Object, default: () => ({}) },
  levelActiveClass: { type: Function, required: true },
})
const emit = defineEmits(['update:quizLength', 'update:activeSource', 'update:activeLevel', 'update:activeStatus', 'update:activeCat', 'update:keyword', 'start-quiz', 'start-due-quiz'])
</script>
