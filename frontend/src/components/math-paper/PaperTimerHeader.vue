<template>
  <div class="space-y-3">
      <!-- 顶部导航条 -->
      <div class="bg-white border-2 border-indigo-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0">
          <button
            type="button"
            class="btn-bounce min-h-[44px] px-3 py-1.5 rounded-xl bg-stone-100 text-stone-700 text-xs font-extrabold shrink-0 touch-hit-expand"
            @click="emit('back')"
          >
            ← 返回
          </button>
          <span class="font-extrabold text-indigo-900 text-sm truncate">{{ session.title }}</span>
        </div>
        <div class="flex items-center gap-1.5 flex-wrap">
          <button
            v-if="session.canReshuffle"
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] px-2.5 py-1.5 rounded-xl bg-sky-50 text-sky-700 border border-sky-200 text-xs font-extrabold"
            @click="emit('reshuffle')"
          >
            🎲 换一组新数字重考
          </button>
          <button
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] px-2.5 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-extrabold"
            @click="emit('print-paper', { title: session.title, totalScore: 100, questions })"
          >
            🖨️ 打印
          </button>
          <button
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-bold border"
            :class="showRuby ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 'bg-stone-50 text-stone-500 border-stone-200'"
            @click="emit('toggle-ruby')"
          >
            {{ showRuby ? '拼音开' : '拼音关' }}
          </button>
          <button
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] px-3.5 py-1.5 rounded-xl bg-emerald-500 text-white text-xs font-extrabold shadow-xs"
            @click="emit('submit')"
          >
            交卷 ✓
          </button>
        </div>
      </div>

      <!-- 题号胶囊导航 -->
      <ScrollPillBar
        :active-key="currentIndex"
        fade-from-class="from-[#FAF6ED]"
        track-class="flex items-center gap-1.5 pb-1"
      >
        <button
          v-for="(qItem, idx) in questions"
          :key="qItem.id"
          type="button"
          :data-pill-active="currentIndex === idx ? 'true' : undefined"
          class="btn-bounce shrink-0 min-w-[44px] h-11 rounded-xl font-extrabold text-sm border-2 transition"
          :class="navCapsuleClass(idx)"
          @click="emit('go', idx)"
        >
          {{ idx + 1 }}
        </button>
      </ScrollPillBar>
  </div>
</template>

<script setup>
import ScrollPillBar from '../common/ScrollPillBar.vue'

defineProps({
  session: { type: Object, required: true },
  showRuby: { type: Boolean, default: false },
  questions: { type: Array, default: () => [] },
  currentIndex: { type: Number, default: 0 },
  navCapsuleClass: { type: Function, default: () => '' },
})
const emit = defineEmits(['back', 'reshuffle', 'print-paper', 'toggle-ruby', 'submit', 'go'])
</script>
