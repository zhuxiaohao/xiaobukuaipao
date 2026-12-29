<template>
  <div class="bg-white border-4 border-violet-200 rounded-3xl p-5 shadow-sm">
    <div class="flex items-center justify-between gap-2">
      <button
        class="btn-bounce bg-stone-100 text-stone-600 font-extrabold text-xs px-3 py-2 rounded-xl border-2 border-stone-200"
        @click="emit('exit')"
      >
        ✕ 返回地图
      </button>
      <div class="text-xs font-extrabold text-stone-500">第 {{ qIndex + 1 }} / {{ questions.length }} 题</div>
    </div>
    <div class="mt-2 text-center text-xs font-bold text-violet-600">{{ quizLevel?.title }}</div>

    <!-- 关卡目标条 + 连击 -->
    <div
      data-testid="challenge-goal"
      class="mt-2 flex items-center gap-2 bg-violet-50 border border-violet-100 rounded-2xl px-3 py-2"
    >
      <img :src="petAssetUrl" alt="小步龙" class="w-8 h-8 object-contain shrink-0 pointer-events-none" draggable="false" />
      <span class="text-xs font-extrabold text-violet-800 leading-snug">{{ goalText }}</span>
      <span
        v-if="combo >= 2"
        data-testid="challenge-combo"
        class="ml-auto shrink-0 bg-amber-100 border border-amber-300 text-amber-700 text-[11px] font-extrabold px-2 py-1 rounded-full animate-pop"
      >
        🔥 连击 ×{{ combo }}
      </span>
      <button
        v-else-if="toy"
        type="button"
        class="btn-bounce ml-auto shrink-0 text-[11px] font-extrabold px-2.5 py-1 rounded-full border touch-hit-expand"
        :class="toy.badgeCls"
        @click="emit('open-toy', toy)"
      >
        {{ toy.label }} →
      </button>
    </div>

    <!-- 数学：过河搭桥 -->
    <div
      v-if="levelMode === 'math_bridge'"
      data-testid="bridge"
      class="mt-3 bg-sky-50 border-2 border-sky-100 rounded-2xl p-3"
    >
      <div class="flex items-center gap-1.5">
        <span class="text-xl shrink-0">🌳</span>
        <div
          class="grid flex-1 gap-1"
          :style="{ gridTemplateColumns: `repeat(${questions.length}, minmax(0, 1fr))` }"
        >
          <div
            v-for="(q, i) in questions"
            :key="i"
            :data-plank-state="plankState(i)"
            class="h-7 rounded-lg border-2 flex items-center justify-center text-xs font-extrabold transition-colors duration-300"
            :class="plankClass(i)"
          >
            {{ plankLabel(i) }}
          </div>
        </div>
        <span class="text-xl shrink-0">🏁</span>
      </div>
      <div class="mt-1.5 flex items-center justify-between text-[11px] font-bold text-sky-700">
        <span class="inline-flex items-center gap-1"><img :src="petAssetUrl" alt="小步龙" class="w-5 h-5 object-contain inline-block" draggable="false" /> 小步龙：已铺好 {{ resolvedCount }} / {{ questions.length }} 块桥板</span>
        <span>🌊 过河搭桥</span>
      </div>
    </div>

    <Transition name="quiz-slide" mode="out-in">
      <div :key="`${quizLevel?.key || 'q'}-${qIndex}`">
        <!-- 题干区（按玩法换皮肤） -->
        <div
          class="mt-3 border-2 rounded-2xl p-5 min-h-[120px] flex flex-col items-center justify-center text-center"
          :class="promptPanelClass"
        >
          <div class="text-[11px] font-extrabold mb-1 text-stone-500">{{ promptTag }}</div>
          <div
            data-testid="challenge-prompt"
            class="font-extrabold text-stone-800 whitespace-pre-wrap break-words"
            :class="promptTextClass"
          >
            {{ currentQ.prompt }}
          </div>
          <button
            v-if="currentQ.audioText"
            class="btn-bounce mt-3 bg-white border-2 border-violet-300 text-violet-700 font-extrabold px-5 py-2.5 rounded-2xl text-sm shadow-sm"
            @click="emit('play-audio')"
          >
            🔊 听一听
          </button>
          <div
            v-if="currentQ.visual"
            class="mt-3 w-full max-w-lg max-h-[34dvh] sm:max-h-[42dvh] flex items-center justify-center overflow-hidden [&>svg]:max-h-[32dvh] sm:[&>svg]:max-h-[40dvh] [&>svg]:w-auto [&>svg]:max-w-full"
          >
            <component
              v-if="parametricVisualComponents[currentQ.visual.component]"
              :is="parametricVisualComponents[currentQ.visual.component]"
              :props-data="currentQ.visual.props"
            />
            <component
              v-else-if="legacyVisualComponents[currentQ.visual.component]"
              :is="legacyVisualComponents[currentQ.visual.component]"
              v-bind="currentQ.visual.props"
            />
            <SceneVisuals
              v-else
              :component="currentQ.visual.component"
              :props-data="currentQ.visual.props"
            />
          </div>
          <span
            v-if="currentQ.difficultyLabel"
            class="mt-2 inline-block text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border"
            :class="currentQ.difficulty === 3 ? 'bg-rose-50 border-rose-200 text-rose-600' : currentQ.difficulty === 2 ? 'bg-amber-50 border-amber-200 text-amber-700' : 'bg-emerald-50 border-emerald-200 text-emerald-700'"
          >
            {{ currentQ.difficultyLabel }}
          </span>
        </div>

        <!-- 选项 -->
        <div :class="optionsGridClass">
          <button
            v-for="(opt, idx) in currentQ.options"
            :key="`${qIndex}-${idx}`"
            data-option
            :data-value="opt"
            class="btn-bounce border-2 font-extrabold transition-colors break-words relative"
            :class="[optionClass(opt), optionShapeClass(idx)]"
            :disabled="answered && !needsFix"
            @click="emit('choose', opt)"
          >
            <span
              v-if="levelMode === 'chinese_orchard'"
              aria-hidden="true"
              class="absolute -top-2 -right-1.5 text-lg leading-none select-none"
            >{{ fruitEmoji(idx) }}</span>
            <span>{{ opt }}</span>
          </button>
        </div>
      </div>
    </Transition>

    <!-- 语文果园：摘字篮子 -->
    <div
      v-if="levelMode === 'chinese_orchard'"
      data-testid="orchard-basket"
      class="mt-3 flex flex-wrap items-center gap-2 bg-amber-50 border-2 border-amber-100 rounded-2xl px-3 py-2"
    >
      <span class="text-xl leading-none">🧺</span>
      <span class="text-xs font-bold text-amber-800">已摘：</span>
      <span v-if="!basketItems.length" class="text-xs font-bold text-amber-400">还没有摘到字</span>
      <span
        v-for="(b, i) in basketItems"
        :key="i"
        class="text-sm font-extrabold text-stone-800 bg-white border border-amber-200 rounded-lg px-2 py-0.5"
      >
        {{ b.char }}<span v-if="b.state === 'fixed'" class="text-[10px]">🔧</span>
      </span>
    </div>

    <!-- 反馈 / 护盾订正提示 -->
    <div
      v-if="answered"
      data-testid="challenge-feedback"
      class="mt-3 text-center text-sm font-extrabold leading-snug"
      :class="feedbackClass"
    >
      {{ feedbackText }}
    </div>
    <div
      v-if="answered && (currentQ.methodTip || currentQ.steps?.length)"
      class="mt-2 bg-amber-50 border border-amber-200 rounded-2xl px-3 py-2 text-left text-xs text-stone-700 space-y-1"
    >
      <div v-if="currentQ.methodTip" class="font-bold text-amber-800">💡 {{ currentQ.methodTip }}</div>
      <ol v-if="currentQ.steps?.length" class="list-decimal list-inside text-stone-600">
        <li v-for="(s, i) in currentQ.steps" :key="i">{{ s }}</li>
      </ol>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { store } from '../../store/app.js'
import { petInfo } from '../../utils/game.js'
import { resolveLevelMode } from '../../utils/challenge.js'
import { parametricVisualComponents, legacyVisualComponents } from '../math-paper/visualRegistry.js'
import SceneVisuals from '../math-paper/SceneVisuals.vue'

const props = defineProps({
  quizLevel: { type: Object, default: null },
  questions: { type: Array, default: () => [] },
  qIndex: { type: Number, default: 0 },
  currentQ: { type: Object, default: null },
  answered: { type: Boolean, default: false },
  needsFix: { type: Boolean, default: false },
  lastCorrect: { type: Boolean, default: false },
  picked: { type: String, default: '' },
  combo: { type: Number, default: 0 },
  questionResults: { type: Array, default: () => [] },
  toy: { type: Object, default: null },
})

const emit = defineEmits(['choose', 'next', 'play-audio', 'exit', 'open-toy'])

const levelMode = computed(() => resolveLevelMode(props.quizLevel))
const petAssetUrl = computed(() => petInfo(store.profile?.pet || {}).assetUrl)
const goalText = computed(() => {
  const lv = props.quizLevel
  if (!lv) return ''
  if (lv.subject === 'math') return '小步龙要过河啦！答对题目搭桥板，带它到对岸'
  if (lv.subject === 'chinese') {
    if (lv.kind === 'pinyin') return '听字母，送它们上拼音小火车'
    return '听一听，把正确的字摘进篮子'
  }
  if (lv.subject === 'poem') return '补全诗句，给诗卷盖上印章'
  if (lv.subject === 'english') return '听音选词，帮小步龙找到正确的单词'
  return '闯关开始！'
})
const promptTag = computed(() => {
  const q = props.currentQ
  const lv = props.quizLevel
  if (!q || !lv) return ''
  if (levelMode.value === 'math_bridge') return '🧮 算一算'
  if (levelMode.value === 'chinese_orchard') return '🍎 听音摘字'
  if (levelMode.value === 'poem_scroll') return q.variant === 'fill' ? '🖋️ 补全诗句' : '📜 接下一句'
  if (lv.subject === 'chinese') return '🔤 拼音小火车'
  if (lv.subject === 'english') return '🔤 听音选词'
  return '🎯 闯关题'
})
const promptPanelClass = computed(() => {
  const m = levelMode.value
  if (m === 'math_bridge') return 'bg-sky-50 border-sky-100'
  if (m === 'chinese_orchard') return 'bg-emerald-50 border-emerald-200'
  if (m === 'poem_scroll') return 'bg-amber-50 border-amber-200'
  return 'bg-violet-50 border-violet-100'
})
const promptTextClass = computed(() =>
  levelMode.value === 'poem_scroll' ? 'font-serif text-xl sm:text-2xl leading-relaxed' : 'text-lg sm:text-xl',
)
const optionsGridClass = computed(() => {
  const q = props.currentQ
  if (levelMode.value === 'poem_scroll' && q?.variant === 'join') return 'grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-4'
  return 'grid grid-cols-1 xs:grid-cols-2 gap-2 sm:gap-2.5 mt-3 sm:mt-4'
})
const resolvedCount = computed(() => props.questionResults.filter(Boolean).length)
const basketItems = computed(() => {
  if (levelMode.value !== 'chinese_orchard') return []
  return props.questions
    .map((q, i) => ({ char: q.answer, state: props.questionResults[i] }))
    .filter((x) => x.state)
})
const feedbackText = computed(() => {
  if (!props.answered || !props.currentQ) return ''
  if (props.needsFix) return `🛡️ 小步龙护盾挡住啦！正确答案是「${props.currentQ.answer}」，点一下绿色卡片记住它再继续`
  if (!props.lastCorrect) return '✅ 订正成功，记住它啦！'
  if (props.combo >= 2) return `✅ 答对啦！连击 ×${props.combo}`
  return '✅ 答对啦！'
})
const feedbackClass = computed(() => (props.needsFix ? 'text-amber-600' : 'text-emerald-600'))

const FRUITS = ['🍎', '🍐', '🍊', '🍋', '🍇', '🍓', '🍑', '🥝']
function fruitEmoji(idx) {
  return FRUITS[idx % FRUITS.length]
}

function optionShapeClass(idx) {
  const m = levelMode.value
  if (m === 'chinese_orchard') return 'min-h-[76px] px-4 py-4 pr-6 text-xl'
  if (m === 'poem_scroll' && props.currentQ?.variant === 'fill') return 'min-h-[76px] px-3 py-3 text-2xl text-center'
  if (m === 'poem_scroll') return 'min-h-[64px] px-4 py-3 text-sm sm:text-base text-left leading-relaxed'
  return 'min-h-[64px] px-3 py-3 text-base sm:text-lg'
}

function optionClass(opt) {
  if (!props.answered) return 'bg-white border-violet-200 text-stone-800 hover:border-violet-400'
  const q = props.currentQ
  if (q && opt === q.answer) {
    if (props.needsFix) {
      return 'bg-emerald-100 border-emerald-500 text-emerald-800 animate-pop ring-2 ring-emerald-400'
    }
    return 'bg-emerald-100 border-emerald-400 text-emerald-800'
  }
  if (opt === props.picked) {
    return props.needsFix
      ? 'bg-rose-100 border-rose-400 text-rose-700'
      : 'bg-rose-50 border-rose-200 text-rose-400'
  }
  return 'bg-stone-50 border-stone-200 text-stone-400'
}

function plankState(i) {
  const r = props.questionResults[i]
  if (r === 'perfect') return 'perfect'
  if (r === 'fixed') return 'fixed'
  if (i === props.qIndex) return 'current'
  return 'future'
}

function plankClass(i) {
  const s = plankState(i)
  if (s === 'perfect') return 'bg-amber-200 border-amber-400 text-amber-800'
  if (s === 'fixed') return 'bg-stone-200 border-stone-400 text-stone-600'
  if (s === 'current') return 'bg-white border-sky-300 text-sky-500 border-dashed'
  return 'bg-sky-50 border-sky-200 text-sky-300 border-dashed'
}

function plankLabel(i) {
  const s = plankState(i)
  if (s === 'perfect') return '⭐'
  if (s === 'fixed') return '🔧'
  if (s === 'current') return '…'
  return ''
}
</script>
