<template>
  <section class="space-y-4 lg:space-y-3">
    <!-- 顶部学科切换条（含返回课程冒险按钮） -->
    <div class="tablet-compact-header bg-white border-2 border-amber-200 rounded-2xl p-1.5 flex items-center gap-1.5 shadow-2xs">
      <button
        type="button"
        class="btn-bounce tablet-touch-btn min-h-[44px] shrink-0 py-2 px-2.5 rounded-xl font-extrabold text-xs text-violet-700 bg-violet-50 border border-violet-200 hover:bg-violet-100"
        title="返回课程冒险地图"
        @click="backToAdventure"
      >
        ← 冒险
      </button>
      <button
        v-for="s in SUBJECTS"
        :key="s.id"
        type="button"
        class="btn-bounce tablet-touch-btn min-h-[44px] flex-1 min-w-0 py-2 px-1.5 sm:px-2 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1 sm:gap-1.5 transition whitespace-nowrap"
        :class="
          activeSubject === s.id
            ? s.activeCls
            : 'text-stone-500 hover:bg-stone-50'
        "
        @click="selectSubject(s.id)"
      >
        <span class="text-base leading-none">{{ s.icon }}</span>
        <span>{{ s.label }}</span>
      </button>
    </div>

    <Transition name="xb-page" mode="out-in">
      <KeepAlive>
        <component :is="currentComponent" :key="activeSubject" />
      </KeepAlive>
    </Transition>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { ui, switchSubTab, switchTab } from '../store/ui.js'
import { stopSpeaking } from '../utils/audio.js'
import { defineResilientAsyncTab } from '../utils/asyncTab.js'

function backToAdventure() {
  stopSpeaking()
  switchTab('challenge')
}

const SUBJECTS = [
  { id: 'math', icon: '🧮', label: '数学', activeCls: 'bg-sky-500 text-white shadow-sm' },
  { id: 'chinese', icon: '📖', label: '语文', activeCls: 'bg-rose-500 text-white shadow-sm' },
  { id: 'english', icon: '🔤', label: '英语', activeCls: 'bg-indigo-500 text-white shadow-sm' },
]

const COMPONENTS = {
  math: defineResilientAsyncTab(() => import('./MathModule.vue')),
  chinese: defineResilientAsyncTab(() => import('./ChineseModule.vue')),
  english: defineResilientAsyncTab(() => import('./EnglishModule.vue')),
}

const activeSubject = computed(() => ui.sub.study || 'math')
const currentComponent = computed(() => COMPONENTS[activeSubject.value] || COMPONENTS.math)

function selectSubject(id) {
  stopSpeaking()
  if (id === activeSubject.value) return
  switchSubTab('study', id)
}
</script>
