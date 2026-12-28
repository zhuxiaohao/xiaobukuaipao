<template>
  <section class="space-y-4">
    <!-- 识字 · 古诗 · 描红 · 拼音 · 听写 · 趣学 · 读写 · 模拟卷 统一导航栏 -->
    <div class="bg-white border-2 border-rose-200 rounded-2xl p-1.5 shadow-2xs">
      <ScrollPillBar
        :active-key="activeStepKey"
        fade-from-class="from-white"
        track-class="flex items-center gap-1"
      >
        <button
          v-for="(step, idx) in learningSteps"
          :key="step.key"
          type="button"
          :data-pill-active="isStepActive(step) ? 'true' : undefined"
          class="btn-bounce tablet-touch-btn min-h-[44px] flex-auto shrink-0 whitespace-nowrap py-2 px-3 rounded-xl flex items-center justify-center gap-1 text-xs sm:text-sm font-extrabold transition"
          :class="
            isStepActive(step)
              ? 'bg-rose-500 text-white shadow-sm'
              : 'bg-rose-50/70 text-rose-700 hover:bg-rose-100'
          "
          @click="goLearningStep(step)"
        >
          <span class="w-5 h-5 rounded-full text-[11px] flex items-center justify-center shrink-0" :class="isStepActive(step) ? 'bg-white/25 text-white' : 'bg-white text-rose-600'">
            {{ idx + 1 }}
          </span>
          <span>{{ step.label }}</span>
        </button>
      </ScrollPillBar>
    </div>

    <!-- 5 大语文子模块按需懒加载（移除内层 KeepAlive，避免与 defineAsyncComponent + 动态学期 key 冲突白屏） -->
    <component
      :is="activeSubComponent"
      :key="`${activeTerm}:${ui.sub.chinese}`"
      :subject="ui.sub.chinese === 'paper' ? 'chinese' : undefined"
      :pinyin-view="pinyinView"
      @update:view="(v) => (pinyinView = v)"
    />
  </section>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { activeTerm } from '../store/app.js'
import { ui, switchSubTab } from '../store/ui.js'
import { stopSpeaking } from '../utils/audio.js'
import { defineResilientAsyncTab } from '../utils/asyncTab.js'
import { parseGradeNum, getGradeStage } from '../../../shared/grade-stage.mjs'
import { getChineseStepsForGrade } from '../utils/gradeNavConfig.js'
import ScrollPillBar from './common/ScrollPillBar.vue'

const SUB_COMPONENTS = {
  dictation: defineResilientAsyncTab(() => import('./chinese/ChineseDictation.vue')),
  hanzi: defineResilientAsyncTab(() => import('./chinese/ChineseHanziWriter.vue')),
  pinyin: defineResilientAsyncTab(() => import('./chinese/ChinesePinyinQuiz.vue')),
  poem: defineResilientAsyncTab(() => import('./chinese/ChinesePoemVault.vue')),
  fun: defineResilientAsyncTab(() => import('./ChineseFunModule.vue')),
  reading: defineResilientAsyncTab(() => import('./chinese/ChineseReadingHub.vue')),
  paper: defineResilientAsyncTab(() => import('./papers/SubjectPaperHall.vue')),
}

const pinyinView = ref('lab')
const currentGradeNum = computed(() => parseGradeNum(activeTerm.value))
const learningSteps = computed(() => getChineseStepsForGrade(currentGradeNum.value))

function isStepActive(step) {
  if (ui.sub.chinese !== step.sub) return false
  if (step.pinyinView) return pinyinView.value === step.pinyinView
  return true
}

const activeStepKey = computed(() => `${currentGradeNum.value}:${learningSteps.value.find((s) => isStepActive(s))?.key || ''}`)

function goLearningStep(step) {
  stopSpeaking()
  if (step.pinyinView) pinyinView.value = step.pinyinView
  switchSubTab('chinese', step.sub)
}

watch(
  () => ui.sub.chinese,
  () => stopSpeaking(),
)

watch(activeTerm, (next, prev) => {
  if (getGradeStage(prev) === 'low' && getGradeStage(next) !== 'low' && ui.sub.chinese === 'pinyin') {
    stopSpeaking()
    switchSubTab('chinese', 'reading')
  }
})

const activeSubComponent = computed(() => SUB_COMPONENTS[ui.sub.chinese] || SUB_COMPONENTS.dictation)
</script>
