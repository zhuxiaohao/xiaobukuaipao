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
          <div class="flex shrink-0 bg-white/85 p-1.5 rounded-2xl gap-1 shadow-xs border-2 border-sky-200">
            <button
              v-for="t in playTabs"
              :key="t.id"
              :data-pill-active="ui.sub.math === t.id ? 'true' : undefined"
              class="btn-bounce shrink-0 whitespace-nowrap tablet-touch-btn min-h-[44px] px-3 py-2 rounded-xl font-extrabold text-xs sm:text-sm transition touch-hit-expand"
              :class="ui.sub.math === t.id ? 'bg-sky-500 text-white shadow-xs' : 'text-sky-800/80 hover:bg-sky-50'"
              @click="selectMathTab(t.id)"
            >
              {{ t.label }}
            </button>
          </div>
          <div class="flex shrink-0 bg-white/85 p-1.5 rounded-2xl gap-1 shadow-xs border-2 border-sky-200">
            <button
              v-for="t in drillTabs"
              :key="t.id"
              :data-pill-active="ui.sub.math === t.id ? 'true' : undefined"
              class="btn-bounce shrink-0 whitespace-nowrap tablet-touch-btn min-h-[44px] px-3 py-2 rounded-xl font-extrabold text-xs sm:text-sm transition touch-hit-expand"
              :class="ui.sub.math === t.id ? 'bg-sky-500 text-white shadow-xs' : 'text-sky-800/80 hover:bg-sky-50'"
              @click="selectMathTab(t.id)"
            >
              {{ t.label }}
            </button>
          </div>
          <button
            v-if="reviewTabs.length"
            type="button"
            :data-pill-active="isReviewTabActive ? 'true' : undefined"
            class="btn-bounce shrink-0 whitespace-nowrap tablet-touch-btn min-h-[44px] px-3 py-1.5 rounded-2xl font-extrabold text-xs sm:text-sm border transition flex items-center gap-1 touch-hit-expand"
            :class="isReviewTabActive || showReviewBar ? 'bg-amber-100 text-amber-900 border-amber-300 shadow-xs' : 'bg-white/75 text-stone-600 border-sky-100 hover:bg-amber-50'"
            @click="showReviewBar = !showReviewBar"
          >
            {{ reviewBtnLabel }}
          </button>
        </ScrollPillBar>
      </div>
    </div>

    <!-- 中高段「低段复习」轻量展开条 -->
    <Transition name="xb-drop">
    <div
      v-if="reviewTabs.length && showReviewBar"
      class="flex flex-wrap items-center justify-end gap-2 bg-amber-50/90 border-2 border-amber-200 rounded-2xl px-3 py-2"
    >
      <span class="text-xs font-bold text-amber-800 mr-auto">低段具象复习（1–2 年级）：</span>
      <button
        v-for="t in reviewTabs"
        :key="t.id"
        type="button"
        class="btn-bounce tablet-touch-btn min-h-[44px] px-3.5 py-1.5 rounded-xl font-extrabold text-xs sm:text-sm border transition touch-hit-expand"
        :class="ui.sub.math === t.id ? 'bg-amber-500 text-white border-amber-500 shadow-xs' : 'bg-white text-amber-800 border-amber-200 hover:bg-amber-100'"
        @click="selectMathTab(t.id)"
      >
        {{ t.label }}
      </button>
    </div>
    </Transition>

    <!-- 模拟卷显式挂载防嵌套异步挂起白屏，其余子模块按需懒加载 -->
    <Transition name="xb-page" mode="out-in">
      <MathPaperModule v-if="ui.sub.math === 'paper'" :key="`paper:${activeTerm}`" />
      <component v-else :is="activeSubComponent" :key="`${activeTerm}:${ui.sub.math}`" />
    </Transition>
  </section>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { store, gradeLabel, activeTerm } from '../store/app.js'
import { ui, switchSubTab } from '../store/ui.js'
import { stopSpeaking } from '../utils/audio.js'
import { defineResilientAsyncTab } from '../utils/asyncTab.js'
import { parseGradeNum, getGradeStage } from '../../../shared/grade-stage.mjs'
import { getMathTabsForGrade } from '../utils/gradeNavConfig.js'
import ScrollPillBar from './common/ScrollPillBar.vue'
import MathPaperModule from './MathPaperModule.vue'

const showReviewBar = ref(false)
const currentGradeNum = computed(() => parseGradeNum(activeTerm.value))
const mathTabConfig = computed(() => getMathTabsForGrade(currentGradeNum.value))
const playTabs = computed(() => mathTabConfig.value.playTabs)
const drillTabs = computed(() => mathTabConfig.value.drillTabs)
const reviewTabs = computed(() => mathTabConfig.value.reviewTabs)
const activeReviewTab = computed(() => reviewTabs.value.find((t) => t.id === ui.sub.math) || null)
const isReviewTabActive = computed(() => Boolean(activeReviewTab.value))
const reviewBtnLabel = computed(() =>
  activeReviewTab.value
    ? `📚 低段复习 · ${activeReviewTab.value.label.replace(/^\S+\s*/, '')}`
    : '📚 低段复习',
)

function selectMathTab(id) {
  stopSpeaking()
  if (!reviewTabs.value.some((t) => t.id === id)) {
    showReviewBar.value = false
  }
  switchSubTab('math', id)
}

watch(activeTerm, (next, prev) => {
  const prevStage = getGradeStage(prev)
  const nextStage = getGradeStage(next)
  if (nextStage === 'low') {
    showReviewBar.value = false
    return
  }
  if (prevStage === 'low' && (ui.sub.math === 'market' || ui.sub.math === 'clock')) {
    stopSpeaking()
    showReviewBar.value = false
    switchSubTab('math', 'paper')
  }
})

const SUB_COMPONENTS = {
  calc: defineResilientAsyncTab(() => import('./math/MathCalcPractice.vue')),
  clock: defineResilientAsyncTab(() => import('./math/MathClockLab.vue')),
  market: defineResilientAsyncTab(() => import('./math/MathMarketGame.vue')),
  sprint: defineResilientAsyncTab(() => import('./math/MathSprintGame.vue')),
  interactive: defineResilientAsyncTab(() => import('./MathInteractive.vue')),
  brain: defineResilientAsyncTab(() => import('./MathBrainModule.vue')),
  sandbox: defineResilientAsyncTab(() => import('./math/MathSandbox.vue')),
}

const activeSubComponent = computed(() => SUB_COMPONENTS[ui.sub.math] || SUB_COMPONENTS.calc)
</script>
