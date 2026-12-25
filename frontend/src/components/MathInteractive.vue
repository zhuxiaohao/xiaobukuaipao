<template>
  <div class="space-y-4">
    <!-- 顶部课程选择器（按当前年级智能排序） + 语音开关 -->
    <div class="space-y-2.5 bg-white border-2 border-indigo-200 rounded-2xl p-3 shadow-xs">
      <ScrollPillBar
        :active-key="topic"
        fade-from-class="from-white"
        track-class="flex items-center gap-1.5 pb-0.5"
      >
        <button
          v-for="t in sortedTopics"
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
        </button>
      </ScrollPillBar>
      <div class="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-indigo-50">
        <span class="text-[11px] font-bold text-stone-400">当前 {{ currentGradeNum }} 年级已置顶推荐玩法（共 {{ sortedTopics.length }} 个算理实验室）</span>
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
import { ref, computed, watch, defineAsyncComponent, onMounted, onDeactivated, onBeforeUnmount } from 'vue'
import { store, activeTerm, recordStat, rewardStars } from '../store/app.js'
import { ui, launchConfetti } from '../store/ui.js'
import { petInfo } from '../utils/game.js'
import { speak, stopSpeaking, playWrongSound, playCelebrateSound } from '../utils/audio.js'
import ScrollPillBar from './common/ScrollPillBar.vue'
import { NEW_LAB_IDS, parseGradeNum, sortTopicsForGrade } from './math-interactive/topicsConfig.js'

const LegacyLabs = defineAsyncComponent(() => import('./math-interactive/LegacyLabs.vue'))
const NEW_LAB_COMPONENTS = {
  bond: defineAsyncComponent(() => import('./math-interactive/NumberBondLab.vue')),
  frog_line: defineAsyncComponent(() => import('./math-interactive/FrogNumberLineLab.vue')),
  sticks: defineAsyncComponent(() => import('./math-interactive/BundleSticksLab.vue')),
  cookie_div: defineAsyncComponent(() => import('./math-interactive/CookieDivisionLab.vue')),
  pizza_frac: defineAsyncComponent(() => import('./math-interactive/PizzaFractionLab.vue')),
  geo_cut: defineAsyncComponent(() => import('./math-interactive/GeometryCutLab.vue')),
  eq_balance: defineAsyncComponent(() => import('./math-interactive/EquationBalanceLab.vue')),
}

const currentGradeNum = computed(() => parseGradeNum(activeTerm.value))
const sortedTopics = computed(() => sortTopicsForGrade(currentGradeNum.value))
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
  clearTimeout(voiceTimer)
  voiceTimer = setTimeout(() => {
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

watch(
  () => ui.sub.mathTopic,
  (next) => {
    if (next && sortedTopics.value.some((t) => t.id === next) && topic.value !== next) {
      topic.value = next
      replayScene()
    }
  },
)

onMounted(() => {
  if (ui.sub.mathTopic && sortedTopics.value.some((t) => t.id === ui.sub.mathTopic)) {
    topic.value = ui.sub.mathTopic
  } else {
    topic.value = sortedTopics.value[0]?.id || 'make10'
  }
  replayScene()
})

onDeactivated(() => {
  clearTimeout(voiceTimer)
  stopSpeaking()
})

onBeforeUnmount(() => {
  clearTimeout(voiceTimer)
  stopSpeaking()
})
</script>
