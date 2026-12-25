<template>
  <div class="space-y-4">
    <!-- ==================== 视图 B：单题聚焦做题流 ==================== -->
    <template v-if="mode === 'quiz' && currentQ">
      <!-- 顶部导航条 -->
      <div class="bg-white border-2 border-indigo-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0">
          <button
            type="button"
            class="btn-bounce px-3 py-1.5 rounded-xl bg-stone-100 text-stone-700 text-xs font-extrabold shrink-0 touch-hit-expand"
            @click="onBack"
          >
            ← 返回
          </button>
          <span class="font-extrabold text-indigo-900 text-sm truncate">{{ session.title }}</span>
        </div>
        <div class="flex items-center gap-1.5 flex-wrap">
          <button
            v-if="session.canReshuffle"
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] px-2.5 py-1.5 rounded-xl bg-sky-50 text-sky-700 border border-sky-200 text-xs font-extrabold"
            @click="emit('reshuffle')"
          >
            🎲 换一组新数字重考
          </button>
          <button
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] px-2.5 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-extrabold"
            @click="emit('print-paper', { title: session.title, totalScore: 100, questions })"
          >
            🖨️ 打印
          </button>
          <button
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-bold border"
            :class="showRuby ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 'bg-stone-50 text-stone-500 border-stone-200'"
            @click="emit('toggle-ruby')"
          >
            {{ showRuby ? '拼音开' : '拼音关' }}
          </button>
          <button
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] px-3.5 py-1.5 rounded-xl bg-emerald-500 text-white text-xs font-extrabold shadow-xs"
            @click="submitPaper"
          >
            交卷 ✓
          </button>
        </div>
      </div>

      <!-- 题号胶囊导航 -->
      <ScrollPillBar
        :active-key="currentIndex"
        fade-from-class="from-[#FAF6ED]"
        track-class="flex items-center gap-1.5 pb-1"
      >
        <button
          v-for="(qItem, idx) in questions"
          :key="qItem.id"
          type="button"
          :data-pill-active="currentIndex === idx ? 'true' : undefined"
          class="btn-bounce shrink-0 min-w-[44px] h-11 rounded-xl font-extrabold text-sm border-2 transition"
          :class="navCapsuleClass(idx)"
          @click="goTo(idx)"
        >
          {{ idx + 1 }}
        </button>
      </ScrollPillBar>

      <!-- 单题卡片 -->
      <div class="bg-white border-4 border-indigo-200 rounded-3xl p-4 sm:p-6 shadow-sm space-y-5">
        <div
          :class="
            currentQ.visual && currentQ.interaction.kind === 'slots'
              ? 'space-y-4 lg:space-y-0 lg:grid lg:grid-cols-12 lg:gap-5 lg:items-start'
              : 'space-y-4 sm:space-y-5'
          "
        >
          <div :class="currentQ.visual && currentQ.interaction.kind === 'slots' ? 'space-y-4 lg:col-span-7 min-w-0' : 'space-y-4 sm:space-y-5 min-w-0'">
            <!-- 题干与小喇叭朗读 -->
            <div class="flex items-start gap-2.5 sm:gap-3">
              <button
                type="button"
                class="btn-bounce w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-indigo-100 border-2 border-indigo-200 flex items-center justify-center text-xl sm:text-2xl shrink-0"
                title="点击朗读题目"
                @click="readCurrentQuestion"
              >
                🔊
              </button>
              <div class="flex-1 min-w-0">
                <div class="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] font-extrabold text-indigo-500">
                  <span>第 {{ currentIndex + 1 }} / {{ questions.length }} 题</span>
                  <span class="bg-indigo-50 px-2 py-0.5 rounded-full">第{{ currentQ.unit }}单元</span>
                  <span
                    v-if="currentQ.difficulty"
                    class="px-2 py-0.5 rounded-full"
                    :class="difficultyBadgeClass(currentQ.difficulty)"
                  >
                    {{ difficultyLabel(currentQ.difficulty) }}
                  </span>
                  <span v-if="currentQ.section" class="text-stone-400">{{ currentQ.section }}</span>
                </div>
                <h4 class="text-base xs:text-lg sm:text-xl font-extrabold text-stone-800 mt-1 break-words">
                  <RubyText v-if="showRuby" :text="currentQ.title" />
                  <span v-else>{{ currentQ.title }}</span>
                </h4>
              </div>
            </div>

            <!-- 参数化图形展示区 -->
            <div
              v-if="currentQ.visual"
              class="bg-[#FAF6ED] border-2 border-amber-100 rounded-2xl p-2.5 sm:p-4 max-h-[34dvh] sm:max-h-none flex justify-center items-center overflow-hidden [&>svg]:max-h-[30dvh] sm:[&>svg]:max-h-none [&>svg]:w-auto [&>svg]:max-w-full"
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
                :slot-values="currentQ.visual.component === 'NumberBondSVG' ? getCurrentSlots() : undefined"
              />
              <SceneVisuals
                v-else
                :component="currentQ.visual.component"
                :props-data="currentQ.visual.props"
              />
            </div>
          </div>

          <!-- 1. 槽位填空 -->
          <div
            v-if="currentQ.interaction.kind === 'slots'"
            :class="currentQ.visual ? 'space-y-3 sm:space-y-4 lg:col-span-5 min-w-0' : 'space-y-3 sm:space-y-4 min-w-0'"
          >
            <div v-if="isFractionLayout" class="flex items-center justify-center gap-3">
              <div class="flex flex-col items-center gap-1">
                <span v-if="currentQ.interaction.slotLabels?.[0]" class="text-[11px] font-bold text-stone-500">
                  {{ currentQ.interaction.slotLabels[0] }}
                </span>
                <button
                  type="button"
                  class="btn-bounce min-w-[60px] xs:min-w-[76px] h-12 xs:h-14 px-3 rounded-2xl border-3 text-xl xs:text-2xl font-extrabold transition tabular-nums"
                  :class="slotBtnClass(0)"
                  @click="activeSlotIdx = 0"
                >
                  {{ getCurrentSlots()[0] || '?' }}
                </button>
                <div class="w-16 xs:w-20 h-1 bg-stone-700 rounded-full my-0.5"></div>
                <button
                  type="button"
                  class="btn-bounce min-w-[60px] xs:min-w-[76px] h-12 xs:h-14 px-3 rounded-2xl border-3 text-xl xs:text-2xl font-extrabold transition tabular-nums"
                  :class="slotBtnClass(1)"
                  @click="activeSlotIdx = 1"
                >
                  {{ getCurrentSlots()[1] || '?' }}
                </button>
                <span v-if="currentQ.interaction.slotLabels?.[1]" class="text-[11px] font-bold text-stone-500">
                  {{ currentQ.interaction.slotLabels[1] }}
                </span>
              </div>
              <span v-if="currentQ.interaction.unitSuffix" class="text-base sm:text-lg font-extrabold text-stone-500">
                （{{ currentQ.interaction.unitSuffix }}）
              </span>
            </div>
            <div v-else class="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5">
              <template v-for="(slot, sIdx) in currentQ.interaction.slots" :key="slot.id">
                <span v-if="slot.fixedValue !== undefined" class="text-xl xs:text-2xl sm:text-3xl font-extrabold text-stone-700 px-1">
                  {{ slot.fixedValue }}
                </span>
                <div v-else class="flex flex-col items-center gap-1">
                  <span v-if="currentQ.interaction.slotLabels?.[sIdx]" class="text-[11px] font-bold text-stone-500">
                    {{ currentQ.interaction.slotLabels[sIdx] }}
                  </span>
                  <button
                    type="button"
                    class="btn-bounce min-w-[48px] xs:min-w-[60px] h-12 xs:h-14 px-2.5 xs:px-3 rounded-2xl border-3 text-xl xs:text-2xl font-extrabold transition tabular-nums"
                    :class="slotBtnClass(sIdx)"
                    @click="activeSlotIdx = sIdx"
                  >
                    {{ getCurrentSlots()[sIdx] || (slot.placeholder || '?') }}
                  </button>
                </div>
              </template>
              <span v-if="currentQ.interaction.unitSuffix" class="text-base sm:text-lg font-extrabold text-stone-500">
                （{{ currentQ.interaction.unitSuffix }}）
              </span>
            </div>

            <MathKeypad
              :keyboard-type="currentQ.interaction.keyboardType || 'digits'"
              @input="onKeypadInput"
              @backspace="onKeypadBackspace"
              @clear="onKeypadClear"
              @next-slot="focusNextSlot"
            />
          </div>

          <!-- 2. 大圆角选择题 -->
          <div v-else-if="currentQ.interaction.kind === 'choice'" class="grid grid-cols-1 xs:grid-cols-2 gap-2.5 sm:gap-3 max-w-md lg:max-w-none w-full mx-auto">
            <button
              v-for="opt in currentQ.interaction.options"
              :key="opt.value"
              type="button"
              class="btn-bounce min-h-[64px] px-4 py-3 rounded-2xl border-3 text-xl font-extrabold transition"
              :class="
                answers[currentQ.id] === opt.value
                  ? 'bg-indigo-500 border-indigo-600 text-white shadow-sm scale-[1.02]'
                  : 'bg-stone-50 border-stone-200 text-stone-800 hover:border-indigo-300'
              "
              @click="setAnswer(opt.value)"
            >
              {{ opt.label }}
            </button>
          </div>

          <!-- 3. 点击配对连线题 -->
          <MatchPairsBoard
            v-else-if="currentQ.interaction.kind === 'match_pairs'"
            :left-items="currentQ.interaction.leftItems"
            :right-items="currentQ.interaction.rightItems"
            :model-value="Array.isArray(answers[currentQ.id]) ? answers[currentQ.id] : []"
            @update:model-value="setAnswer($event)"
          />

          <!-- 4. 画一画 -->
          <div v-else-if="currentQ.interaction.kind === 'draw_count'" class="space-y-4 max-w-md lg:max-w-none w-full mx-auto text-center">
            <div class="bg-emerald-50/70 border-2 border-emerald-200 rounded-2xl p-4 min-h-[84px] flex items-center justify-center flex-wrap gap-2">
              <svg v-for="i in drawCurrentCount" :key="i" viewBox="0 0 40 40" class="w-10 h-10 animate-pop">
                <use :href="`#mp-icon-${currentQ.interaction.shape}`" />
              </svg>
              <span v-if="drawCurrentCount === 0" class="text-xs font-bold text-stone-400">还没有画，点下面「添一个」</span>
            </div>
            <div class="flex items-center justify-center gap-4">
              <button type="button" class="btn-bounce h-14 px-6 rounded-2xl bg-white border-2 border-stone-300 text-base font-extrabold text-stone-700" @click="updateDrawCount(-1)">
                − 减一个
              </button>
              <span class="text-2xl font-extrabold text-emerald-800 tabular-nums min-w-[40px]">{{ drawCurrentCount }}</span>
              <button type="button" class="btn-bounce h-14 px-6 rounded-2xl bg-emerald-500 text-white text-base font-extrabold shadow-xs" @click="updateDrawCount(1)">
                ＋ 添一个
              </button>
            </div>
          </div>

          <!-- 5. 涂一涂 / 圈一圈 -->
          <div v-else-if="currentQ.interaction.kind === 'paint_ordinal'" class="space-y-3 max-w-md lg:max-w-none w-full mx-auto text-center">
            <div class="flex items-center justify-center gap-3 flex-wrap bg-amber-50/60 border-2 border-amber-200 rounded-2xl p-4">
              <button
                v-for="idx in currentQ.interaction.count"
                :key="idx"
                type="button"
                class="btn-bounce w-14 h-14 rounded-2xl border-3 flex items-center justify-center transition"
                :class="
                  String(answers[currentQ.id]) === String(idx - 1)
                    ? 'bg-amber-300 border-amber-500 scale-110 shadow-sm'
                    : 'bg-white border-stone-200 opacity-50 hover:opacity-80'
                "
                @click="setAnswer(String(idx - 1))"
              >
                <svg viewBox="0 0 40 40" class="w-10 h-10">
                  <use :href="`#mp-icon-${currentQ.interaction.asset || 'star'}`" />
                </svg>
              </button>
            </div>
            <div class="flex justify-between text-[11px] font-bold text-stone-400 px-2">
              <span>← 左边</span>
              <span class="text-stone-500">从{{ currentQ.interaction.direction === 'left' ? '左' : '右' }}边数，点选那一颗</span>
              <span>右边 →</span>
            </div>
          </div>

          <!-- 6. 计数器拨珠 -->
          <div v-else-if="currentQ.interaction.kind === 'counter_build'" class="max-w-md lg:max-w-none w-full mx-auto">
            <CounterSVG
              :tens="getCounterVal()[0]"
              :ones="getCounterVal()[1]"
              :interactive="true"
              @update:tens="setCounterVal($event, getCounterVal()[1])"
              @update:ones="setCounterVal(getCounterVal()[0], $event)"
            />
          </div>
        </div>

        <!-- 难点突破锦囊 -->
        <div v-if="currentQ.methodTip" class="max-w-md lg:max-w-none w-full mx-auto">
          <button
            type="button"
            class="btn-bounce w-full px-4 py-2.5 rounded-2xl bg-amber-50 border-2 border-amber-200 text-xs font-extrabold text-amber-800"
            @click="showMethodTip = !showMethodTip"
          >
            {{ showMethodTip ? '💡 收起思路锦囊' : '💡 难点突破（看思路）' }}
          </button>
          <div v-if="showMethodTip" class="mt-2 px-4 py-3 rounded-2xl bg-amber-50/70 border-2 border-amber-100 text-xs font-bold text-amber-900 leading-relaxed">
            {{ currentQ.methodTip }}
          </div>
        </div>

        <!-- 上一题 / 下一题 -->
        <div class="flex items-center justify-between gap-3 pt-2 border-t border-stone-100">
          <button
            type="button"
            class="btn-bounce px-5 h-12 rounded-2xl bg-stone-100 text-stone-700 font-extrabold text-sm disabled:opacity-40"
            :disabled="currentIndex === 0"
            @click="goTo(currentIndex - 1)"
          >
            ← 上一题
          </button>
          <button
            v-if="currentIndex < questions.length - 1"
            type="button"
            class="btn-bounce px-6 h-12 rounded-2xl bg-indigo-500 text-white font-extrabold text-sm shadow-xs"
            @click="goTo(currentIndex + 1)"
          >
            下一题 →
          </button>
          <button
            v-else
            type="button"
            class="btn-bounce px-6 h-12 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm shadow-xs"
            @click="submitPaper"
          >
            完成并交卷 🎉
          </button>
        </div>
      </div>
    </template>

    <!-- ==================== 视图 C：交卷结算与错题解析 ==================== -->
    <template v-else-if="mode === 'result'">
      <div class="bg-white border-4 border-amber-300 rounded-3xl p-5 sm:p-6 text-center space-y-3 shadow-sm">
        <div class="text-5xl">{{ resultStars >= 2 ? '🎉' : '💪' }}</div>
        <h3 class="text-2xl font-extrabold text-stone-800">{{ session.title }} · 成绩单</h3>
        <div class="text-4xl font-extrabold text-amber-500 tracking-wider">
          {{ '⭐'.repeat(resultStars) }}{{ '☆'.repeat(3 - resultStars) }}
        </div>
        <div class="flex items-center justify-center gap-4 text-sm font-extrabold">
          <span class="bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 rounded-full">
            答对 {{ resultCorrect }} / {{ questions.length }} 题
          </span>
          <span class="bg-amber-50 text-amber-700 border border-amber-200 px-3 py-1 rounded-full">
            {{ resultPct }} 分
          </span>
          <span v-if="resultReward > 0" class="bg-indigo-50 text-indigo-700 border border-indigo-200 px-3 py-1 rounded-full">
            奖励 +{{ resultReward }}⭐<span v-if="resultDroppedFruit"> · 掉落 1 个 🍎 数学小果</span>
          </span>
        </div>
        <p class="text-sm font-bold text-stone-500">{{ resultMessage }}</p>
        <div class="flex flex-wrap justify-center gap-2.5 pt-2">
          <button
            v-if="wrongQuestionsList.length"
            type="button"
            class="btn-bounce px-5 h-12 rounded-2xl bg-rose-500 text-white font-extrabold text-sm shadow-xs"
            @click="emit('retry-wrong', wrongQuestionsList)"
          >
            🔁 只重做错题（{{ wrongQuestionsList.length }}）
          </button>
          <button
            type="button"
            class="btn-bounce px-5 h-12 rounded-2xl bg-indigo-500 text-white font-extrabold text-sm shadow-xs"
            @click="emit('restart-mode', session.modeId)"
          >
            🔄 再来一套新题
          </button>
          <button
            type="button"
            class="btn-bounce px-5 h-12 rounded-2xl bg-stone-100 text-stone-700 font-extrabold text-sm"
            @click="onBack"
          >
            返回选题
          </button>
        </div>
      </div>

      <div class="flex items-center justify-between px-1">
        <span class="text-sm font-extrabold text-stone-700">
          逐题解析（{{ onlyWrongReview ? `错题 ${wrongQuestionsList.length}` : `全部 ${resultDetails.length}` }}）
        </span>
        <button
          v-if="wrongQuestionsList.length"
          type="button"
          class="btn-bounce px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 touch-hit-expand"
          :class="onlyWrongReview ? 'bg-rose-500 text-white border-rose-500' : 'bg-white text-rose-600 border-rose-200'"
          @click="onlyWrongReview = !onlyWrongReview"
        >
          {{ onlyWrongReview ? '显示全部' : '只看错题' }}
        </button>
      </div>
      <div class="space-y-2.5">
        <div
          v-for="r in filteredResultDetails"
          :key="r.q.id"
          class="bg-white rounded-2xl border-2 p-4 space-y-2"
          :class="r.ok ? 'border-emerald-200' : 'border-rose-200'"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="font-extrabold text-sm text-stone-800">
              <span class="mr-1.5">{{ r.ok ? '✅' : '❌' }}</span>
              <span>第 {{ r.index + 1 }} 题：{{ r.q.title }}</span>
            </div>
            <span
              class="shrink-0 text-[11px] font-extrabold px-2 py-0.5 rounded-full"
              :class="r.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'"
            >
              {{ r.ok ? '答对啦' : '再看看' }}
            </span>
          </div>
          <div v-if="!r.ok" class="flex flex-wrap gap-2 text-xs font-bold">
            <span class="bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-1 rounded-lg">
              你的作答：{{ formatUserAnswer(r.q, r.userVal) }}
            </span>
            <span class="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded-lg">
              正确答案：{{ formatCorrectAnswer(r.q) }}
            </span>
          </div>
          <div v-if="r.q.explanation" class="text-xs font-bold text-stone-600 bg-stone-50 border border-stone-100 rounded-xl px-3 py-2 leading-relaxed">
            💡 {{ r.q.explanation }}
          </div>
          <ol v-if="r.q.steps?.length" class="list-decimal list-inside space-y-1 text-xs font-bold text-indigo-800 bg-indigo-50/60 border border-indigo-100 rounded-xl px-3 py-2 leading-relaxed">
            <li v-for="(step, sIdx) in r.q.steps" :key="sIdx">{{ step }}</li>
          </ol>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onDeactivated, onBeforeUnmount } from 'vue'
import ScrollPillBar from '../common/ScrollPillBar.vue'
import RubyText from './RubyText.vue'
import CounterSVG from './CounterSVG.vue'
import SceneVisuals from './SceneVisuals.vue'
import { parametricVisualComponents, legacyVisualComponents } from './visualRegistry.js'
import MathKeypad from './MathKeypad.vue'
import MatchPairsBoard from './MatchPairsBoard.vue'
import {
  gradeQuestion,
  formatPaperStarRating,
  formatUserAnswer,
  formatCorrectAnswer,
  toWrongQuestionEntry,
} from '../../utils/mathPaper.js'
import { savePaperRecord } from '../../utils/papers/paperHistory.js'
import {
  store,
  recordStat,
  rewardStars,
  addWrongQuestion,
  recordMathPaperResult,
  rewardPetFromActivity,
  ensureDailyExtra,
  saveProfile,
} from '../../store/app.js'
import { launchConfetti, showToast } from '../../store/ui.js'
import { speak, stopSpeaking, playClickSfx, playCelebrateSound, playCorrectSound, playWrongSound } from '../../utils/audio.js'

const props = defineProps({
  selectedTerm: { type: String, required: true },
  showRuby: { type: Boolean, default: false },
  session: { type: Object, required: true },
})
const emit = defineEmits(['back-lobby', 'reshuffle', 'print-paper', 'toggle-ruby', 'retry-wrong', 'restart-mode'])

const mode = ref('quiz') // quiz | result
const questions = ref([])
const currentIndex = ref(0)
const answers = reactive({})
const activeSlotIdx = ref(0)
const showMethodTip = ref(false)
const resultDetails = ref([])
const resultReward = ref(0)
const resultDroppedFruit = ref(false)
const onlyWrongReview = ref(false)

const currentQ = computed(() => questions.value[currentIndex.value] || null)
const isFractionLayout = computed(() => currentQ.value?.interaction?.slotLayout === 'fraction' && (currentQ.value.interaction.slots?.length || 0) >= 2)
const filteredResultDetails = computed(() => {
  const withIdx = resultDetails.value.map((d, index) => ({ ...d, index }))
  return onlyWrongReview.value ? withIdx.filter((d) => !d.ok) : withIdx
})
const resultCorrect = computed(() => resultDetails.value.filter((d) => d.ok).length)
const resultPct = computed(() => (questions.value.length ? Math.round((resultCorrect.value / questions.value.length) * 100) : 0))
const resultStars = computed(() => formatPaperStarRating(questions.value.length ? resultCorrect.value / questions.value.length : 0))
const wrongQuestionsList = computed(() => resultDetails.value.filter((d) => !d.ok).map((d) => d.q))
const resultMessage = computed(() => {
  if (resultStars.value === 3) return '太厉害了！全盘思路清晰，继续保持！'
  if (resultStars.value === 2) return '很棒的进步！看看下面几道解析就满分啦！'
  if (resultStars.value === 1) return '敢于动手挑战就很赞，再试一次会更好！'
  return '没关系，先听听小喇叭讲解，我们一起再练一次！'
})

function difficultyLabel(d) { return d === 3 ? '🔥 冲A' : d === 2 ? '⭐ 变式' : '🌱 基础' }
function difficultyBadgeClass(d) { return d === 3 ? 'bg-rose-50 text-rose-700' : d === 2 ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700' }
function slotBtnClass(sIdx) {
  return activeSlotIdx.value === sIdx ? 'bg-amber-100 border-amber-500 text-amber-900 scale-105 shadow-sm' : 'bg-sky-50 border-sky-300 text-sky-900'
}

function initQuestionAnswer(q) {
  if (!q) return
  if (q.interaction.kind === 'slots') answers[q.id] = q.interaction.slots.map((s) => (s.fixedValue !== undefined ? s.fixedValue : ''))
  else if (q.interaction.kind === 'draw_count') answers[q.id] = String(q.interaction.initialCount ?? 0)
  else if (q.interaction.kind === 'counter_build') answers[q.id] = [1, 0]
  else if (q.interaction.kind === 'match_pairs') answers[q.id] = []
  else answers[q.id] = ''
}

function focusFirstEditableSlot(q) {
  if (!q || q.interaction.kind !== 'slots') return
  const idx = q.interaction.slots.findIndex((s) => s.fixedValue === undefined)
  activeSlotIdx.value = idx >= 0 ? idx : 0
}

watch(
  () => props.session?.attemptId,
  () => {
    const list = props.session?.questions || []
    questions.value = list
    for (const k of Object.keys(answers)) delete answers[k]
    for (const q of list) initQuestionAnswer(q)
    currentIndex.value = 0
    showMethodTip.value = false
    onlyWrongReview.value = false
    resultDetails.value = []
    mode.value = 'quiz'
    focusFirstEditableSlot(list[0])
  },
  { immediate: true },
)

function goTo(idx) {
  if (idx < 0 || idx >= questions.value.length) return
  currentIndex.value = idx
  showMethodTip.value = false
  focusFirstEditableSlot(questions.value[idx])
}

function isAnswered(q) {
  const v = answers[q.id]
  if (q.interaction.kind === 'slots') return q.interaction.slots.every((s, i) => s.fixedValue !== undefined || (Array.isArray(v) && v[i] !== ''))
  if (q.interaction.kind === 'match_pairs') return Array.isArray(v) && v.length === q.interaction.leftItems.length
  if (q.interaction.kind === 'counter_build') return Array.isArray(v) && (v[0] > 0 || v[1] > 0)
  return v !== '' && v !== undefined
}

function navCapsuleClass(idx) {
  const q = questions.value[idx]
  if (idx === currentIndex.value) return 'bg-indigo-500 text-white border-indigo-600 shadow-xs'
  if (q && isAnswered(q)) return 'bg-emerald-50 text-emerald-700 border-emerald-300'
  return 'bg-white text-stone-500 border-stone-200'
}

function readCurrentQuestion() {
  if (currentQ.value) speak(currentQ.value.ttsText || currentQ.value.title, 'zh-CN', 0.85)
}

function getCurrentSlots() {
  if (!currentQ.value) return []
  if (!Array.isArray(answers[currentQ.value.id])) initQuestionAnswer(currentQ.value)
  return answers[currentQ.value.id]
}

function setAnswer(val) {
  if (!currentQ.value) return
  playClickSfx()
  answers[currentQ.value.id] = val
}

function onKeypadInput(ch) {
  const q = currentQ.value
  if (!q || q.interaction.kind !== 'slots') return
  const slots = q.interaction.slots
  const arr = [...getCurrentSlots()]
  let idx = activeSlotIdx.value
  if (slots[idx]?.fixedValue !== undefined) {
    idx = slots.findIndex((s) => s.fixedValue === undefined)
    if (idx < 0) return
    activeSlotIdx.value = idx
  }
  const slot = slots[idx]
  const kt = q.interaction.keyboardType || 'digits'
  if (['+', '-', '>', '<', '='].includes(ch) && !['decimal', 'fraction', 'time'].includes(kt)) {
    arr[idx] = ch
  } else if (['decimal', 'fraction', 'time'].includes(kt)) {
    const cur = String(arr[idx] || '')
    if (ch === '-') arr[idx] = cur.startsWith('-') ? cur.slice(1) : `-${cur}`
    else if (ch === '.' && kt === 'decimal') arr[idx] = cur.includes('.') ? cur : `${cur || '0'}.`
    else if (ch === '/' && kt === 'fraction') arr[idx] = cur.includes('/') ? cur : `${cur || '0'}/`
    else if (ch === ':' && kt === 'time') arr[idx] = cur.includes(':') ? cur : `${cur || '0'}:`
    else arr[idx] = cur.length >= 8 ? ch : cur + ch
  } else {
    const cur = slot.slotType === 'operator' ? '' : String(arr[idx] || '')
    const maxLen = props.selectedTerm === 'g1_s1' ? 2 : 6
    arr[idx] = cur.length >= maxLen ? ch : cur + ch
  }
  answers[q.id] = arr
  playClickSfx()
  if (!['decimal', 'fraction', 'time'].includes(q.interaction.keyboardType) && (slot.slotType === 'operator' || ['+', '-', '>', '<', '='].includes(ch))) {
    const nextIdx = slots.findIndex((s, i) => i > idx && s.fixedValue === undefined)
    if (nextIdx >= 0) activeSlotIdx.value = nextIdx
  }
}

function onKeypadBackspace() {
  const q = currentQ.value
  if (!q || q.interaction.kind !== 'slots' || q.interaction.slots[activeSlotIdx.value]?.fixedValue !== undefined) return
  const arr = [...getCurrentSlots()]
  arr[activeSlotIdx.value] = String(arr[activeSlotIdx.value] || '').slice(0, -1)
  answers[q.id] = arr
}

function onKeypadClear() {
  const q = currentQ.value
  if (!q || q.interaction.kind !== 'slots' || q.interaction.slots[activeSlotIdx.value]?.fixedValue !== undefined) return
  const arr = [...getCurrentSlots()]
  arr[activeSlotIdx.value] = ''
  answers[q.id] = arr
}

function focusNextSlot() {
  const q = currentQ.value
  if (!q || q.interaction.kind !== 'slots') return
  const slots = q.interaction.slots
  let next = slots.findIndex((s, i) => i > activeSlotIdx.value && s.fixedValue === undefined)
  if (next < 0) next = slots.findIndex((s) => s.fixedValue === undefined)
  if (next >= 0) activeSlotIdx.value = next
}

const drawCurrentCount = computed(() => (!currentQ.value ? 0 : Math.max(0, Number(answers[currentQ.value.id]) || 0)))
function updateDrawCount(delta) {
  const q = currentQ.value
  if (!q) return
  answers[q.id] = String(Math.max(q.interaction.min ?? 0, Math.min(q.interaction.max ?? 12, drawCurrentCount.value + delta)))
  playClickSfx()
}

function getCounterVal() {
  if (!currentQ.value) return [1, 0]
  const v = answers[currentQ.value.id]
  return Array.isArray(v) ? v : [1, 0]
}
function setCounterVal(tens, ones) {
  if (!currentQ.value) return
  answers[currentQ.value.id] = [tens, ones]
  playClickSfx()
}

function submitPaper() {
  const details = questions.value.map((q) => {
    const ok = gradeQuestion(q, answers[q.id])
    recordStat('math', ok)
    if (!ok) addWrongQuestion(toWrongQuestionEntry(q))
    return { q, ok, userVal: answers[q.id] }
  })
  resultDetails.value = details
  onlyWrongReview.value = false
  const correct = details.filter((d) => d.ok).length
  const pct = questions.value.length ? Math.round((correct / questions.value.length) * 100) : 0
  const stars = formatPaperStarRating(questions.value.length ? correct / questions.value.length : 0)

  if (!props.session.isRetryWrong) {
    recordMathPaperResult(`${props.selectedTerm}::${props.session.modeId}`, pct, stars, questions.value.length)
    savePaperRecord(store.profile, props.session.modeId, pct, {
      subject: 'math',
      termId: props.selectedTerm,
      title: props.session.title,
    })
  }

  const reward = correct > 0 ? Math.min(10, Math.max(2, correct)) : 0
  resultReward.value = reward
  resultDroppedFruit.value = false
  if (reward > 0) {
    rewardStars(reward, 'math', {
      refKey: `math_paper:${props.session.attemptId}`,
      reason: `数学互动卷：${props.session.title}（${correct}/${questions.value.length}）`,
      skillTrack: 'math',
      skipPetExp: true,
      skipFoodDrop: true,
    })
    const dropFood = !props.session.isRetryWrong && pct >= 60
    const p = store.profile
    let allowFood = false
    if (dropFood && p) {
      const extra = ensureDailyExtra(p)
      const cnt = Number(extra.mathPaperFruits) || 0
      if (cnt < 3) {
        extra.mathPaperFruits = cnt + 1
        allowFood = true
        saveProfile()
      }
    }
    if (allowFood) {
      resultDroppedFruit.value = true
      rewardPetFromActivity({ rawExp: Math.max(10, Math.round(pct * 0.4)), subject: 'math', moodDelta: 10 })
    } else {
      rewardPetFromActivity({ rawExp: Math.max(5, Math.round(pct * 0.2)), subject: null, moodDelta: 5 })
    }
  }

  mode.value = 'result'
  if (stars >= 2) { playCelebrateSound(); launchConfetti() }
  else if (correct > 0) playCorrectSound()
  else playWrongSound()
  showToast(correct > 0 ? `交卷成功！得分 ${pct} 分` : '还没有答对题目哦，看看解析再试一次！')
}

function onBack() {
  stopSpeaking()
  emit('back-lobby')
}

onDeactivated(stopSpeaking)
onBeforeUnmount(stopSpeaking)
</script>
