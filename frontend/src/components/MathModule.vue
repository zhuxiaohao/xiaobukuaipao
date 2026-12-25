<template>
  <section class="space-y-4">
    <!-- 顶部信息条 -->
    <div class="tablet-compact-header flex flex-col lg:flex-row lg:items-center justify-between gap-2 bg-gradient-to-r from-sky-100 to-blue-50 border-2 border-sky-200 rounded-3xl px-4 py-3">
      <div class="shrink-0">
        <div class="text-xs font-bold text-sky-600">{{ store.profile?.nickname }} · {{ gradeLabel }}数学</div>
        <div class="text-base sm:text-lg font-extrabold text-sky-900 whitespace-nowrap">
          今日数学打卡：<span>{{ store.profile?.dailyTasks?.math || 0 }}</span> / 5
        </div>
      </div>
      <div class="min-w-0 flex-1 lg:max-w-[70%]">
        <ScrollPillBar
          :active-key="ui.sub.math"
          fade-left-class="from-sky-100"
          fade-right-class="from-blue-50"
          track-class="flex items-center gap-1.5"
        >
          <div class="flex shrink-0 bg-white/85 p-1 rounded-2xl gap-1 shadow-xs border border-sky-100">
            <button
              v-for="t in playTabs"
              :key="t.id"
              :data-pill-active="ui.sub.math === t.id ? 'true' : undefined"
              class="shrink-0 whitespace-nowrap px-2.5 sm:px-3 py-1.5 rounded-xl font-extrabold text-xs sm:text-sm transition touch-hit-expand"
              :class="ui.sub.math === t.id ? 'bg-amber-500 text-white shadow-xs' : 'text-amber-800/80 hover:bg-amber-50'"
              @click="selectMathTab(t.id)"
            >
              {{ t.label }}
            </button>
          </div>
          <div class="flex shrink-0 bg-white/85 p-1 rounded-2xl gap-1 shadow-xs border border-sky-100">
            <button
              v-for="t in drillTabs"
              :key="t.id"
              :data-pill-active="ui.sub.math === t.id ? 'true' : undefined"
              class="shrink-0 whitespace-nowrap px-2.5 sm:px-3 py-1.5 rounded-xl font-extrabold text-xs sm:text-sm transition touch-hit-expand"
              :class="ui.sub.math === t.id ? 'bg-sky-500 text-white shadow-xs' : 'text-sky-800/80 hover:bg-sky-50'"
              @click="selectMathTab(t.id)"
            >
              {{ t.label }}
            </button>
          </div>
        </ScrollPillBar>
      </div>
    </div>

    <!-- 7 子模块按需懒加载 + KeepAlive（切换学期自动重建 key 重置子状态） -->
    <KeepAlive :max="4">
      <component :is="activeSubComponent" :key="`${activeTerm}:${ui.sub.math}`" />
    </KeepAlive>
  </section>
</template>

<script setup>
import { computed, defineAsyncComponent } from 'vue'
import { store, gradeLabel, activeTerm } from '../store/app.js'
import { ui, switchSubTab } from '../store/ui.js'
import { stopSpeaking } from '../utils/audio.js'
import ScrollPillBar from './common/ScrollPillBar.vue'

function selectMathTab(id) {
  stopSpeaking()
  switchSubTab('math', id)
}

const SUB_COMPONENTS = {
  calc: defineAsyncComponent(() => import('./math/MathCalcPractice.vue')),
  clock: defineAsyncComponent(() => import('./math/MathClockLab.vue')),
  market: defineAsyncComponent(() => import('./math/MathMarketGame.vue')),
  sprint: defineAsyncComponent(() => import('./math/MathSprintGame.vue')),
  interactive: defineAsyncComponent(() => import('./MathInteractive.vue')),
  brain: defineAsyncComponent(() => import('./MathBrainModule.vue')),
  paper: defineAsyncComponent(() => import('./MathPaperModule.vue')),
  sandbox: defineAsyncComponent(() => import('./math/MathSandbox.vue')),
}

const playTabs = [
  { id: 'paper', label: '📝 互动卷' },
  { id: 'interactive', label: '🍎 玩算理' },
  { id: 'sandbox', label: '🧰 教具箱' },
  { id: 'brain', label: '🧠 思维拓展' },
  { id: 'market', label: '🏪 小店' },
  { id: 'clock', label: '⏰ 钟表' },
]
const drillTabs = [
  { id: 'calc', label: '🔢 口算' },
  { id: 'sprint', label: '⚡ 冲刺' },
]

const activeSubComponent = computed(() => SUB_COMPONENTS[ui.sub.math] || SUB_COMPONENTS.calc)
</script>
