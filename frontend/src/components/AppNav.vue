<template>
  <nav
    class="fixed bottom-0 left-0 right-0 md:static md:w-20 lg:w-24 md:h-full md:overflow-y-auto no-scrollbar bg-white/95 backdrop-blur border-t-2 md:border-t-0 md:border-r-2 border-amber-200/80 px-1 py-1.5 md:py-4 md:pl-[max(0.25rem,env(safe-area-inset-left))] flex md:flex-col justify-around md:justify-start md:gap-1.5 lg:gap-2.5 items-center z-40 shadow-[0_-4px_12px_rgba(0,0,0,0.04)] md:shadow-none shrink-0 safe-bottom-nav"
  >
    <div class="nav-brand hidden md:flex flex-col items-center mb-3 shrink-0">
      <span class="text-3xl">🦁</span>
      <span class="text-[10px] lg:text-[11px] font-extrabold text-amber-800 mt-1 text-center leading-tight">小步乐园</span>
    </div>

    <button
      v-for="t in tabs"
      :key="t.id"
      class="nav-btn btn-bounce relative flex flex-col items-center justify-center flex-1 min-w-0 md:flex-none md:w-full lg:w-20 min-h-[52px] py-1 md:py-2 rounded-2xl shrink-0 touch-hit-expand transition-colors"
      :class="[
        isActiveTab(t.id) ? 'text-amber-600 bg-amber-50' : 'text-stone-500 hover:text-amber-700',
      ]"
      @click="switchTab(t.id)"
    >
      <span
        v-if="isActiveTab(t.id)"
        class="hidden md:block absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-6 bg-amber-500 rounded-full"
      ></span>
      <span
        v-if="isActiveTab(t.id)"
        class="md:hidden absolute top-0 left-1/2 -translate-x-1/2 h-[3px] w-6 bg-amber-500 rounded-full"
      ></span>
      <span class="relative inline-flex items-center justify-center">
        <span
          class="text-xl xs:text-2xl leading-none transition-transform duration-150"
          :class="isActiveTab(t.id) ? 'scale-110' : ''"
        >{{ t.icon }}</span>
        <span
          v-if="t.id === 'vault' && wrongCount > 0"
          class="absolute -top-0.5 -right-1.5 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white"
        ></span>
      </span>
      <span class="text-[10px] xs:text-[11px] md:text-xs font-extrabold mt-1 whitespace-nowrap">{{ t.label }}</span>
    </button>
  </nav>
</template>

<script setup>
import { computed } from 'vue'
import { store } from '../store/app.js'
import { ui, switchTab } from '../store/ui.js'

const tabs = [
  { id: 'today', icon: '🌟', label: '乐园' },
  { id: 'challenge', icon: '🎮', label: '冒险' },
  { id: 'study', icon: '📚', label: '学科' },
  { id: 'explore', icon: '🧭', label: '探索' },
  { id: 'growth', icon: '🌱', label: '成长' },
  { id: 'vault', icon: '🎁', label: '宝库' },
]

function isActiveTab(id) {
  if (id === 'study') return ['study', 'math', 'chinese', 'english'].includes(ui.tab)
  return ui.tab === id
}

const wrongCount = computed(() => store.profile?.wrongQuestions?.length || 0)
</script>
