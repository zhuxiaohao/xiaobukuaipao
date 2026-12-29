<template>
  <div class="space-y-4">
    <!-- 顶部课程选择器（按当前年级智能排序） + 语音开关 -->
    <div class="space-y-2.5 bg-white border-2 border-indigo-200 rounded-2xl p-3 shadow-xs">
      <ScrollPillBar
        :active-key="`${activeTerm}:${topic}`"
        fade-from-class="from-white"
        track-class="flex items-center gap-1.5 pb-0.5"
      >
        <button
          v-for="t in visibleTopics"
          :key="t.id"
          type="button"
          :data-pill-active="topic === t.id ? 'true' : undefined"
          class="btn-bounce tablet-touch-btn shrink-0 min-h-[44px] px-3 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold border-2 transition whitespace-nowrap flex items-center gap-1"
          :class="topic === t.id ? 'bg-indigo-500 text-white border-indigo-500 shadow-xs' : 'bg-indigo-50/60 text-indigo-700 border-indigo-100 hover:border-indigo-300'"
          @click="selectTopic(t.id)"
        >
          <span>{{ t.icon }} {{ t.label }}</span>
          <span
            v-if="t.recommended"
            class="text-[10px] px-1.5 py-0.5 rounded-full leading-none font-extrabold"
            :class="topic === t.id ? 'bg-white/25 text-white' : 'bg-amber-100 text-amber-800'"
          >
            推荐
          </span>
          <span
            v-else
            class="text-[10px] px-1.5 py-0.5 rounded-full leading-none font-bold"
            :class="topic === t.id ? 'bg-white/20 text-white' : 'bg-stone-100 text-stone-500'"
          >
            {{ formatTermRange(t.minTerm, t.maxTerm) }}
          </span>
        </button>
      </ScrollPillBar>
      <div class="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-indigo-50">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-[11px] font-bold text-stone-400">
            {{ showAllTopics ? `已展开全部 ${sortedTopics.length} 个实验室（当前 ${activeTermLabel} 推荐置顶）` : `当前 ${activeTermLabel} 精选 ${visibleTopics.length} 个推荐玩法` }}
          </span>
          <button
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition"
            :class="showAllTopics ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 'bg-stone-50 text-stone-600 border-stone-200 hover:border-indigo-200'"
            @click="showAllTopics = !showAllTopics"
          >
            {{ showAllTopics ? `🎯 只看 ${activeTermShort} 推荐` : `📂 展开全部 ${sortedTopics.length} 个玩法` }}
          </button>
        </div>
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold border-2"
            :class="autoVoice ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-stone-100 text-stone-500 border-stone-200'"
            @click="toggleAutoVoice"
          >
            {{ autoVoice ? '🔊 语音讲解开' : '🔇 语音讲解关' }}
          </button>
          <button
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-50 text-amber-700 border-2 border-amber-200"
            @click="replayScene"
          >
            🔄 换一题 / 重播
          </button>
        </div>
      </div>
    </div>

    <!-- 新增 7 大算理实验室（按需异步懒加载独立分包） -->
    <div v-if="isNewLab" class="space-y-4">
      <div class="flex items-start gap-3 bg-white border-2 border-indigo-100 rounded-2xl p-3 shadow-2xs">
        <button
          type="button"
          class="btn-bounce tablet-touch-btn w-12 h-12 rounded-2xl bg-gradient-to-b from-amber-50 to-emerald-50 border border-emerald-200 flex items-center justify-center p-1 shrink-0"
          :class="{ 'animate-bounce': speakingNow }"
          title="点击重听语音"
          @click="say(newLabTeacherLine)"
        >
          <img :src="petAssetUrl" :alt="activePetName" class="w-full h-full object-contain pointer-events-none" draggable="false" />
        </button>
        <div class="flex-1 min-w-0">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[11px] font-extrabold text-indigo-500">{{ activePetName }}老师 · 动手玩算理</span>
            <button type="button" class="tablet-touch-btn min-h-[44px] text-xs font-bold text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-full" @click="say(newLabTeacherLine)">
              🔊 再听一遍
            </button>
          </div>
          <p class="text-sm sm:text-base font-extrabold text-stone-800 mt-1 leading-snug">
            {{ newLabTeacherLine }}
          </p>
        </div>
      </div>

      <component
        :is="activeNewLabComponent"
        :term="activeTerm"
        :grade-num="currentGradeNum"
        :auto-voice="autoVoice"
        :replay-key="replayKey"
        @update-teacher="onNewLabTeacher"
        @complete="onNewLabComplete"
        @wrong="onNewLabWrong"
      />
    </div>

    <!-- 4 个经典玩法按需懒加载 -->
    <LegacyLabs
      v-else
      :topic="topic"
      :replay-key="replayKey"
      :auto-voice="autoVoice"
      :speaking-now="speakingNow"
      :pet-asset-url="petAssetUrl"
      :active-pet-name="activePetName"
      @say="say"
      @request-replay="replayScene"
    />
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onDeactivated, onBeforeUnmount } from 'vue'
import { store, activeTerm, recordStat, rewardStars } from '../store/app.js'
import { ui, launchConfetti } from '../store/ui.js'
import { petInfo } from '../utils/game.js'
import { speak, stopSpeaking, playWrongSound, playCelebrateSound } from '../utils/audio.js'
import { defineResilientAsyncTab } from '../utils/asyncTab.js'
import { useManagedTimers } from '../composables/useManagedTimers.js'
import ScrollPillBar from './common/ScrollPillBar.vue'

const { setTimeoutSafe, clearTimeoutSafe } = useManagedTimers()
import {
  NEW_LAB_IDS,
  TERM_LABELS,
  TERM_SHORT_LABELS,
  parseGradeNum,
  formatTermRange,
  sortTopicsForTerm,
  filterTopicsForTerm,
} from './math-interactive/topicsConfig.js'

const LegacyLabs = defineResilientAsyncTab(() => import('./math-interactive/LegacyLabs.vue'))
const NEW_LAB_COMPONENTS = {
  bond: defineResilientAsyncTab(() => import('./math-interactive/NumberBondLab.vue')),
  frog_line: defineResilientAsyncTab(() => import('./math-interactive/FrogNumberLineLab.vue')),
  sticks: defineResilientAsyncTab(() => import('./math-interactive/BundleSticksLab.vue')),
  cookie_div: defineResilientAsyncTab(() => import('./math-interactive/CookieDivisionLab.vue')),
  pizza_frac: defineResilientAsyncTab(() => import('./math-interactive/PizzaFractionLab.vue')),
  geo_cut: defineResilientAsyncTab(() => import('./math-interactive/GeometryCutLab.vue')),
  decimal_shift: defineResilientAsyncTab(() => import('./math-interactive/DecimalShiftLab.vue')),
  eq_balance: defineResilientAsyncTab(() => import('./math-interactive/EquationBalanceLab.vue')),
  frac_area: defineResilientAsyncTab(() => import('./math-interactive/FractionAreaLab.vue')),
  solid_vol: defineResilientAsyncTab(() => import('./math-interactive/SolidVolumeLab.vue')),
  percent_ratio: defineResilientAsyncTab(() => import('./math-interactive/PercentRatioLab.vue')),
}

const currentGradeNum = computed(() => parseGradeNum(activeTerm.value))
const activeTermLabel = computed(() => TERM_LABELS[activeTerm.value] || `${currentGradeNum.value}年级`)
const activeTermShort = computed(() => TERM_SHORT_LABELS[activeTerm.value] || `${currentGradeNum.value}年级`)
const showAllTopics = ref(false)
const sortedTopics = computed(() => sortTopicsForTerm(activeTerm.value))
const recommendedTopics = computed(() => filterTopicsForTerm(activeTerm.value, false))
const visibleTopics = computed(() => filterTopicsForTerm(activeTerm.value, showAllTopics.value))
const topic = ref('make10')
const isNewLab = computed(() => NEW_LAB_IDS.has(topic.value))
const activeNewLabComponent = computed(() => NEW_LAB_COMPONENTS[topic.value] || null)
const replayKey = ref(0)
const newLabTeacherLine = ref('跟着引导亲手操作，边玩边懂算理！')
const autoVoice = ref(true)
const speakingNow = ref(false)
const lastSpokenLine = ref('')

const activePetInfo = computed(() => petInfo(store.profile?.pet || {}))
const petAssetUrl = computed(() => activePetInfo.value.assetUrl)
const activePetName = computed(() => activePetInfo.value.name || '小步龙')

let voiceTimer = null

function say(text) {
  if (!text) return
  lastSpokenLine.value = text
  if (!autoVoice.value) return
  speakingNow.value = true
  speak(text, 'zh-CN', 0.92)
  clearTimeoutSafe(voiceTimer)
  voiceTimer = setTimeoutSafe(() => {
    speakingNow.value = false
  }, Math.min(5000, Math.max(1500, text.length * 180)))
}

function toggleAutoVoice() {
  autoVoice.value = !autoVoice.value
  if (!autoVoice.value) {
    stopSpeaking()
    speakingNow.value = false
  } else {
    say(isNewLab.value ? newLabTeacherLine.value : lastSpokenLine.value)
  }
}

function selectTopic(id) {
  stopSpeaking()
  topic.value = id
  ui.sub.mathTopic = id
  replayScene()
}

function replayScene() {
  stopSpeaking()
  replayKey.value++
}

function onNewLabTeacher(line) {
  newLabTeacherLine.value = line || ''
  say(line)
}

function onNewLabComplete({ stars = 3, knowledgeKey = null } = {}) {
  playCelebrateSound()
  launchConfetti()
  recordStat('math', true, knowledgeKey)
  rewardStars(stars, 'math')
}

function onNewLabWrong({ knowledgeKey = null } = {}) {
  playWrongSound()
  recordStat('math', false, knowledgeKey)
}

function syncTopicForGrade() {
  const requested = ui.sub.mathTopic
  const forced = Boolean(ui.sub.mathTopicForced)
  if (forced && requested && sortedTopics.value.some((t) => t.id === requested)) {
    ui.sub.mathTopicForced = false
    if (!recommendedTopics.value.some((t) => t.id === requested)) {
      showAllTopics.value = true
    }
    topic.value = requested
    replayScene()
    return
  }
  ui.sub.mathTopicForced = false
  if (requested && recommendedTopics.value.some((t) => t.id === requested)) {
    topic.value = requested
  } else {
    ui.sub.mathTopic = ''
    showAllTopics.value = false
    topic.value = recommendedTopics.value[0]?.id || sortedTopics.value[0]?.id || 'make10'
  }
  replayScene()
}

watch(
  () => ui.sub.mathTopic,
  (next) => {
    if (!next || !sortedTopics.value.some((t) => t.id === next)) return
    if (ui.sub.mathTopicForced) {
      ui.sub.mathTopicForced = false
      if (!recommendedTopics.value.some((t) => t.id === next)) {
        showAllTopics.value = true
      }
    }
    if (topic.value !== next) {
      topic.value = next
      replayScene()
    }
  },
)

watch(activeTerm, () => {
  syncTopicForGrade()
})

onMounted(() => {
  syncTopicForGrade()
})

onDeactivated(() => {
  stopSpeaking()
})

onBeforeUnmount(() => {
  stopSpeaking()
})
</script>
