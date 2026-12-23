<template>
  <nav
    class="fixed bottom-0 left-0 right-0 md:static md:w-24 lg:w-28 md:h-full bg-white/95 backdrop-blur border-t-2 md:border-t-0 md:border-r-2 border-amber-200/80 px-1 py-1.5 md:py-5 flex md:flex-col justify-around md:justify-start md:gap-3 items-center z-40 shadow-[0_-4px_12px_rgba(0,0,0,0.04)] md:shadow-none shrink-0 safe-bottom-nav"
  >
    <div class="hidden md:flex flex-col items-center mb-3">
      <span class="text-3xl">🦁</span>
      <span class="text-[11px] font-extrabold text-amber-800 mt-1">小步成长乐园</span>
    </div>

    <button
      v-for="t in tabs"
      :key="t.id"
      class="nav-btn btn-bounce flex flex-col items-center justify-center flex-1 min-w-0 md:flex-none md:w-20 py-1 md:py-2.5 rounded-2xl relative"
      :class="[
        isActiveTab(t.id) ? 'text-amber-600 bg-amber-50' : 'text-stone-400',
      ]"
      @click="switchTab(t.id)"
    >
      <span class="text-2xl leading-none">{{ t.icon }}</span>
      <span class="text-[11px] md:text-xs font-extrabold mt-1 whitespace-nowrap">{{ t.label }}</span>
      <span
        v-if="t.id === 'vault' && wrongCount > 0"
        class="absolute top-1 right-4 md:right-3 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white"
      ></span>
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
