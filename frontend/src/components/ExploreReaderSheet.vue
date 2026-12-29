<template>
  <div>
    <!-- 详情视图（横屏 lg+ 左右 7/5 分栏，一屏边看要点边答题） -->
    <div v-if="activeItem" class="bg-white border-2 border-teal-200 rounded-3xl p-4 sm:p-6 shadow-sm space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          class="btn-bounce tablet-touch-btn bg-stone-100 text-stone-600 font-extrabold text-xs sm:text-sm px-3.5 py-2 rounded-xl border border-stone-200"
          @click="emit('close')"
        >
          ← 返回探索馆
        </button>
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="btn-bounce tablet-touch-btn text-xs sm:text-sm font-extrabold px-3.5 py-2 rounded-xl border-2"
            :class="isSpeaking ? 'bg-teal-500 border-teal-600 text-white animate-pulse' : 'bg-teal-50 border-teal-200 text-teal-800 hover:bg-teal-100'"
            @click="toggleReadAloud"
          >
            {{ isSpeaking ? '⏹️ 停止朗读' : '🔊 听科普' }}
          </button>
          <button
            type="button"
            class="btn-bounce tablet-touch-btn text-xs sm:text-sm font-extrabold px-3.5 py-2 rounded-xl border-2"
            :class="isFav(activeItem.id) ? 'bg-amber-100 border-amber-300 text-amber-800' : 'bg-white border-stone-200 text-stone-500'"
            @click="emit('toggle-fav', activeItem.id)"
          >
            {{ isFav(activeItem.id) ? '★ 已收藏' : '☆ 收藏' }}
          </button>
          <span
            v-if="isDone(activeItem.id)"
            class="text-xs font-extrabold bg-emerald-100 text-emerald-700 border border-emerald-200 px-2.5 py-1.5 rounded-full"
          >
            ✅ 已完成
          </span>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <!-- 左栏（7 列）：标题、要点（支持朗读逐句高亮）、居家小实践 -->
        <div class="lg:col-span-7 space-y-4 min-w-0">
          <div class="flex items-center gap-3">
            <span class="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-teal-50 border-2 border-teal-200 flex items-center justify-center text-3xl sm:text-4xl shrink-0">
              {{ activeItem.icon }}
            </span>
            <div class="min-w-0">
              <h4
                class="text-lg sm:text-xl font-extrabold text-stone-800 rounded-xl px-1 transition"
                :class="speakingIdx === 0 ? 'ring-2 ring-teal-400 bg-teal-50/60' : ''"
              >
                {{ activeItem.title }}
              </h4>
              <div class="text-xs font-bold text-stone-500 mt-1">
                {{ activeItem.grades }} · 约 {{ activeItem.durationMin }} 分钟 · {{ activeItem.difficulty }}
              </div>
              <div v-if="activeItem.tags?.length" class="flex flex-wrap gap-1 mt-1.5">
                <span
                  v-for="tag in activeItem.tags"
                  :key="tag"
                  class="text-[11px] font-bold bg-teal-50 text-teal-700 border border-teal-100 px-2 py-0.5 rounded-full"
                >
                  #{{ tag }}
                </span>
              </div>
            </div>
          </div>

          <p
            class="text-sm font-bold text-stone-600 leading-relaxed rounded-xl px-2 py-1 transition"
            :class="speakingIdx === 1 ? 'ring-2 ring-teal-400 bg-teal-50/60' : ''"
          >
            {{ activeItem.summary }}
          </p>

          <!-- 知识要点 -->
          <div class="bg-teal-50/60 border-2 border-teal-100 rounded-2xl p-4 space-y-2">
            <div class="text-xs font-extrabold text-teal-800">📖 探索小卡片</div>
            <ul class="space-y-2 text-sm text-stone-700 font-bold leading-relaxed">
              <li
                v-for="(pt, idx) in activeItem.points"
                :key="idx"
                class="rounded-xl px-2.5 py-1.5 transition"
                :class="speakingIdx === idx + 2 ? 'ring-2 ring-teal-400 bg-white' : ''"
              >
                <span class="text-teal-500 mr-1">{{ idx + 1 }}.</span>{{ pt }}
              </li>
            </ul>
          </div>

          <!-- 线下观察任务 + 来源声明 -->
          <div class="bg-sky-50/70 border border-sky-200 rounded-2xl p-3.5 text-xs text-sky-900 space-y-1">
            <div class="font-extrabold">🌱 居家小实践（可选）：</div>
            <div class="leading-relaxed">{{ activeItem.offlineTask }}</div>
          </div>
          <div class="text-[11px] text-stone-500">来源说明：{{ activeItem.source }}</div>
        </div>

        <!-- 右栏（5 列）：4 种互动挑战 -->
        <div class="lg:col-span-5 bg-amber-50/70 border-2 border-amber-200 rounded-2xl p-4 space-y-3 min-w-0">
          <div class="flex items-center justify-between gap-2">
            <div class="text-sm font-extrabold text-amber-900">
              🎮 {{ challengeTypeLabel(activeItem.challenge.type) }}（首次 +{{ activeItem.rewardStars }}⭐）
            </div>
            <button
              v-if="activeItem.challenge.type === 'order'"
              type="button"
              class="tablet-touch-btn min-h-[44px] flex items-center justify-center text-xs font-bold text-amber-700 bg-white border border-amber-200 px-3 py-1.5 rounded-xl"
              @click="resetOrder"
            >
              重排
            </button>
          </div>
          <div class="text-sm font-bold text-stone-700">{{ activeItem.challenge.prompt }}</div>

          <!-- 1. 排序题 -->
          <template v-if="activeItem.challenge.type === 'order'">
            <div class="min-h-[48px] bg-white rounded-xl border border-amber-200 p-2 flex flex-wrap gap-1.5 items-center">
              <span v-if="!pickedOrder.length" class="text-xs text-stone-500 font-bold">按顺序点击下面的卡片放到这里</span>
              <span
                v-for="(item, i) in pickedOrder"
                :key="item"
                class="bg-teal-500 text-white text-xs font-extrabold px-3 py-1 rounded-full"
              >
                {{ i + 1 }}. {{ item }}
              </span>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <button
                v-for="item in shuffledOrderItems"
                :key="item"
                type="button"
                class="btn-bounce tablet-touch-btn min-h-[48px] py-3 px-2 rounded-xl border-2 text-xs sm:text-sm font-extrabold transition"
                :class="pickedOrder.includes(item) ? 'bg-stone-100 border-stone-200 text-stone-500 line-through opacity-75' : 'bg-white border-amber-300 text-stone-800 hover:bg-amber-100'"
                :disabled="pickedOrder.includes(item)"
                @click="pickOrderItem(item)"
              >
                {{ item }}
              </button>
            </div>
          </template>

          <!-- 2. 真假小侦探（judge） -->
          <template v-else-if="activeItem.challenge.type === 'judge'">
            <div class="space-y-2.5">
              <div
                v-for="(st, si) in activeItem.challenge.statements"
                :key="si"
                class="bg-white rounded-2xl border-2 p-3 space-y-2 transition"
                :class="judgeState[si] === 'ok' ? 'border-emerald-300 bg-emerald-50/40' : judgeState[si] === 'bad' ? 'border-rose-300 animate-shake' : 'border-amber-200'"
              >
                <div class="text-xs sm:text-sm font-extrabold text-stone-800 leading-snug">{{ si + 1 }}. {{ st.text }}</div>
                <div class="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    class="btn-bounce tablet-touch-btn min-h-[44px] py-2 px-2 rounded-2xl border-2 text-xs font-extrabold transition"
                    :class="judgePicked[si] === true ? (st.isTrue ? 'bg-emerald-500 border-emerald-600 text-white' : 'bg-rose-500 border-rose-600 text-white') : 'bg-emerald-50 border-emerald-200 text-emerald-800'"
                    :disabled="judgeState[si] === 'ok'"
                    @click="answerJudge(si, true)"
                  >
                    ✅ 是真的
                  </button>
                  <button
                    type="button"
                    class="btn-bounce tablet-touch-btn min-h-[44px] py-2 px-2 rounded-2xl border-2 text-xs font-extrabold transition"
                    :class="judgePicked[si] === false ? (!st.isTrue ? 'bg-emerald-500 border-emerald-600 text-white' : 'bg-rose-500 border-rose-600 text-white') : 'bg-rose-50 border-rose-200 text-rose-800'"
                    :disabled="judgeState[si] === 'ok'"
                    @click="answerJudge(si, false)"
                  >
                    ❌ 是假的
                  </button>
                </div>
                <div v-if="judgeState[si] && st.explain" class="text-[11px] font-bold leading-snug" :class="judgeState[si] === 'ok' ? 'text-emerald-700' : 'text-rose-600'">
                  {{ judgeState[si] === 'ok' ? '答对啦！' : '再想想：' }}{{ st.explain }}
                </div>
              </div>
            </div>
          </template>

          <!-- 3. 趣味配对（match） -->
          <template v-else-if="activeItem.challenge.type === 'match'">
            <div class="grid grid-cols-2 gap-2.5">
              <div class="space-y-2">
                <button
                  v-for="item in matchLeftItems"
                  :key="'L-' + item"
                  type="button"
                  class="btn-bounce tablet-touch-btn w-full min-h-[48px] px-2 py-2.5 rounded-xl border-2 text-xs font-extrabold transition break-words"
                  :class="matchLeftClass(item)"
                  :disabled="matchedLefts.includes(item)"
                  @click="pickMatchLeft(item)"
                >
                  {{ item }}
                </button>
              </div>
              <div class="space-y-2">
                <button
                  v-for="item in matchRightItems"
                  :key="'R-' + item"
                  type="button"
                  class="btn-bounce tablet-touch-btn w-full min-h-[48px] px-2 py-2.5 rounded-xl border-2 text-xs font-extrabold transition break-words"
                  :class="matchRightClass(item)"
                  :disabled="matchedRights.includes(item)"
                  @click="pickMatchRight(item)"
                >
                  {{ item }}
                </button>
              </div>
            </div>
          </template>

          <!-- 4. 选择题（quiz，兼容字符串或 0-based 整数索引答案） -->
          <div v-else class="grid grid-cols-1 gap-2.5">
            <button
              v-for="(opt, oIdx) in activeItem.challenge.options"
              :key="opt"
              type="button"
              class="btn-bounce tablet-touch-btn min-h-[48px] py-3 px-3 rounded-xl border-2 text-sm font-extrabold bg-white border-amber-300 text-stone-800 hover:bg-amber-100 text-left"
              @click="answerQuiz(opt, oIdx)"
            >
              {{ opt }}
            </button>
          </div>

          <div v-if="challengeFeedback" class="text-sm font-extrabold leading-relaxed" :class="challengeOk ? 'text-emerald-600' : 'text-rose-500'">
            {{ challengeFeedback }}
          </div>
        </div>
      </div>
    </div>

  </div>
</template>

<script setup>
import { ref, computed, watch, onDeactivated, onBeforeUnmount } from 'vue'
import { completeExploreItem } from '../store/app.js'
import { speakParagraphs, stopSpeaking, playMagicMergeSound } from '../utils/audio.js'
import { useExploreChallenge } from './explore/useExploreChallenge.js'

const props = defineProps({
  activeItem: { type: Object, default: null },
  isDone: { type: Function, required: true },
  isFav: { type: Function, required: true },
  challengeTypeLabel: { type: Function, required: true },
})
const emit = defineEmits(['close', 'toggle-fav'])

const isSpeaking = ref(false)
const speakingIdx = ref(-1)

function stopAudio() {
  stopSpeaking()
  isSpeaking.value = false
  speakingIdx.value = -1
}

function toggleReadAloud() {
  const it = props.activeItem
  if (!it) return
  if (isSpeaking.value) { stopAudio(); return }
  const sentences = [it.title, it.summary, ...(it.points || []), `居家小实践：${it.offlineTask}`]
  isSpeaking.value = true
  speakParagraphs(sentences, {
    lang: 'zh-CN',
    rate: 0.9,
    onIndex: (idx) => { speakingIdx.value = idx },
    onDone: () => { isSpeaking.value = false; speakingIdx.value = -1 },
  })
}

function markCompleted(prefixText) {
  if (challengeOk.value) return
  challengeOk.value = true
  playMagicMergeSound()
  const res = completeExploreItem(props.activeItem)
  const cleanText = String(prefixText || '答对啦').replace(/[。！!？?；;，,、.\s]+$/, '')
  challengeFeedback.value = res.duplicate
    ? `🌟 复习完成！${cleanText}（已领过奖励）`
    : `🎉 ${cleanText}！获得 +${res.reward}⭐`
}

const {
  pickedOrder, shuffledOrderItems, judgePicked, judgeState, matchLeftItems, matchRightItems,
  selectedMatchLeft, matchedLefts, matchedRights, wrongMatchRight, challengeFeedback, challengeOk,
  resetChallengeState, resetOrder, pickOrderItem, answerJudge,
  matchLeftClass, matchRightClass, pickMatchLeft, pickMatchRight, answerQuiz,
} = useExploreChallenge({ activeItem: computed(() => props.activeItem), markCompleted })

watch(() => props.activeItem, (item) => { stopAudio(); resetChallengeState(item) }, { immediate: true })
onDeactivated(() => stopAudio())
onBeforeUnmount(() => stopAudio())

defineExpose({ stopAudio })
</script>
