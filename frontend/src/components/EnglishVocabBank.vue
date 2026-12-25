<template>
  <section class="space-y-4">
    <!-- 顶部说明 + 三层筛选 + 搜索 + 小测入口 -->
    <div class="bg-gradient-to-r from-violet-50 via-purple-50 to-pink-50 border-3 border-violet-200 rounded-3xl p-4 space-y-3">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div class="min-w-0">
          <h3 class="text-lg font-extrabold text-violet-950">📚 常见英语单词图卡（{{ loading ? '加载中…' : `${mergedStats.total} 词` }}）</h3>
          <p class="text-xs font-bold text-stone-500 mt-0.5">
            {{ categoryCount }} 大新课标核心主题 · 教材同步 · 难度分级 · 点击卡片听发音
          </p>
        </div>
        <div class="flex items-center gap-1.5 flex-wrap shrink-0">
          <div
            v-if="filteredWords.length >= 20"
            class="inline-flex bg-white border-2 border-violet-200 rounded-xl p-0.5 text-[11px] font-extrabold"
          >
            <button
              type="button"
              class="px-2 py-1 rounded-lg transition touch-hit-expand"
              :class="quizLength === 5 ? 'bg-violet-600 text-white' : 'text-violet-700'"
              @click="quizLength = 5"
            >
              5题快测
            </button>
            <button
              type="button"
              class="px-2 py-1 rounded-lg transition touch-hit-expand"
              :class="quizLength === 10 ? 'bg-violet-600 text-white' : 'text-violet-700'"
              @click="quizLength = 10"
            >
              10题挑战
            </button>
          </div>
          <button
            type="button"
            class="btn-bounce shrink-0 px-4 py-2.5 rounded-2xl bg-violet-600 text-white text-xs sm:text-sm font-extrabold shadow-xs disabled:opacity-50"
            :disabled="loading || !allMergedWords.length"
            @click="startQuiz"
          >
            🎧 本主题小测 (掉英语糖果)
          </button>
        </div>
      </div>

      <!-- 复习进度条（艾宾浩斯 SRS） -->
      <div class="flex items-center justify-between gap-2 flex-wrap bg-white/80 border border-violet-200/80 rounded-2xl px-3 py-2 text-xs font-extrabold">
        <div class="flex items-center gap-2 sm:gap-3 flex-wrap text-stone-700">
          <span class="text-rose-600">⏰ 今日待复习 {{ srsSummary.dueCount }}</span>
          <span class="text-amber-600">⭐ 生词本 {{ srsSummary.bookmarkedCount }}</span>
          <span class="text-emerald-700">✅ 已掌握 {{ srsSummary.mastered }} / {{ srsSummary.total }}</span>
        </div>
        <button
          v-if="srsSummary.dueCount > 0"
          type="button"
          class="btn-bounce px-3 py-1 rounded-xl bg-rose-500 text-white text-[11px] font-extrabold shadow-2xs"
          @click="startDueQuiz"
        >
          🚀 开始今日复习小测（{{ Math.min(10, srsSummary.dueCount) }} 词）
        </button>
      </div>

      <!-- 第一层：来源切换（全部 / 当前学期教材 / 全部教材） -->
      <div class="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          class="btn-bounce px-3 py-1 rounded-full text-xs font-extrabold border-2 transition touch-hit-expand"
          :class="activeSource === 'all' ? 'bg-violet-600 text-white border-violet-600' : 'bg-white text-violet-700 border-violet-100'"
          @click="activeSource = 'all'"
        >
          全部词库
        </button>
        <button
          v-if="mergedStats.currentTermCount > 0"
          type="button"
          class="btn-bounce px-3 py-1 rounded-full text-xs font-extrabold border-2 transition"
          :class="activeSource === 'current_term' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-emerald-700 border-emerald-200'"
          @click="activeSource = 'current_term'"
        >
          当前学期教材
          <span class="ml-1 opacity-85">{{ mergedStats.currentTermCount }}</span>
        </button>
        <button
          v-if="mergedStats.textbookTotal > 0"
          type="button"
          class="btn-bounce px-3 py-1 rounded-full text-xs font-extrabold border-2 transition"
          :class="activeSource === 'textbook' ? 'bg-sky-600 text-white border-sky-600' : 'bg-white text-sky-700 border-sky-200'"
          @click="activeSource = 'textbook'"
        >
          全部教材词
          <span class="ml-1 opacity-85">{{ mergedStats.textbookTotal }}</span>
        </button>
      </div>

      <!-- 第二层：难度分级与复习状态胶囊 -->
      <ScrollPillBar
        :active-key="activeStatus !== 'all' ? 'st:' + activeStatus : 'lv:' + activeLevel"
        fade-left-class="from-violet-50"
        fade-right-class="from-pink-50"
        track-class="flex items-center gap-1.5 pb-0.5"
      >
        <button
          v-for="lv in VOCAB_LEVELS"
          :key="lv.id"
          type="button"
          :data-pill-active="activeStatus === 'all' && activeLevel === lv.id ? 'true' : undefined"
          class="btn-bounce shrink-0 px-3 py-1 rounded-xl text-[11px] font-extrabold border-2 transition touch-hit-expand"
          :class="activeLevel === lv.id ? levelActiveClass(lv.id) : 'bg-white text-stone-600 border-stone-200'"
          @click="activeLevel = lv.id"
        >
          {{ lv.short }}
        </button>
        <span class="w-px h-4 bg-violet-200 shrink-0 mx-0.5"></span>
        <button
          v-for="st in STATUS_FILTERS"
          :key="st.id"
          type="button"
          :data-pill-active="activeStatus !== 'all' && activeStatus === st.id ? 'true' : undefined"
          class="btn-bounce shrink-0 px-2.5 py-1 rounded-xl text-[11px] font-extrabold border-2 transition touch-hit-expand"
          :class="activeStatus === st.id ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-stone-600 border-stone-200'"
          @click="activeStatus = st.id"
        >
          {{ st.label }}
        </button>
      </ScrollPillBar>

      <!-- 第三层：20 大主题横向滚动胶囊（带动态词数） -->
      <ScrollPillBar
        :active-key="activeCat"
        fade-left-class="from-violet-50"
        fade-right-class="from-pink-50"
        track-class="flex gap-1.5 pb-0.5"
      >
        <button
          v-for="c in displayCategories"
          :key="c.id"
          type="button"
          :data-pill-active="activeCat === c.id ? 'true' : undefined"
          class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition touch-hit-expand"
          :class="activeCat === c.id ? 'bg-violet-600 text-white border-violet-600' : 'bg-white text-violet-700 border-violet-100'"
          @click="activeCat = c.id"
        >
          {{ c.emoji }} {{ c.label }}
          <span class="ml-0.5 text-[10px] opacity-75">{{ categoryCounts[c.id] || 0 }}</span>
        </button>
      </ScrollPillBar>

      <!-- 搜索框 -->
      <div class="flex items-center gap-2">
        <input
          v-model="keyword"
          type="search"
          placeholder="搜索英文、中文、例句或词性，如 apple / 苹果 / n. ..."
          class="flex-1 min-w-0 bg-white border-2 border-violet-200 rounded-2xl px-3.5 py-2 text-sm font-bold outline-none focus:border-violet-400"
        />
        <span class="text-xs font-extrabold text-violet-600 shrink-0">{{ filteredWords.length }} 个</span>
      </div>
    </div>

    <!-- 本学期单元核心句型速览（教材同步模式） -->
    <div
      v-if="activeSource === 'current_term' && termSentenceUnits.length"
      class="bg-emerald-50/70 border-2 border-emerald-200 rounded-2xl p-3 space-y-2"
    >
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs font-extrabold text-emerald-900">📘 本学期单元核心句型速览</span>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[36px] px-3 py-1 rounded-xl bg-white border border-emerald-200 text-emerald-700 text-[11px] font-extrabold"
          @click="showTermSentences = !showTermSentences"
        >
          {{ showTermSentences ? '收起' : '展开速览' }}
        </button>
      </div>
      <div v-if="showTermSentences" class="space-y-2">
        <div v-for="u in termSentenceUnits" :key="u.id" class="bg-white border border-emerald-100 rounded-xl p-2.5 space-y-1">
          <div class="text-[11px] font-extrabold text-emerald-800">{{ u.title }}</div>
          <div v-for="(s, si) in u.keySentences" :key="si" class="flex items-center justify-between gap-2 text-xs">
            <span class="font-bold text-stone-700 min-w-0 break-words">{{ s.en }} <span class="text-stone-400">({{ s.cn }})</span></span>
            <button type="button" class="tablet-touch-btn min-w-[36px] min-h-[36px] rounded-lg bg-emerald-50 text-emerald-700 shrink-0" @click="speak(s.en, 'en-US', 0.85, sentenceAudioKey(s.en))">🔊</button>
          </div>
        </div>
      </div>
    </div>

    <!-- 异步加载骨架态 -->
    <div v-if="loading" class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
      <div
        v-for="n in 9"
        :key="n"
        class="bg-white border-2 border-violet-100 rounded-3xl p-3.5 h-52 animate-pulse flex flex-col items-center justify-between"
      >
        <div class="w-14 h-14 rounded-2xl bg-violet-100/80"></div>
        <div class="w-24 h-4 rounded-full bg-violet-100/80"></div>
        <div class="w-16 h-3 rounded-full bg-stone-100"></div>
        <div class="w-20 h-3.5 rounded-full bg-violet-50"></div>
        <div class="w-full h-7 rounded-xl bg-stone-100"></div>
      </div>
    </div>

    <!-- 单词图卡网格（每页 24 张渐进渲染） -->
    <template v-else-if="filteredWords.length">
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
        <div
          v-for="w in displayedWords"
          :key="cardKey(w)"
          class="relative bg-white border-2 rounded-3xl p-3.5 shadow-2xs transition flex flex-col justify-between gap-2 select-none"
          :class="playingKey === cardKey(w) ? 'border-violet-500 ring-2 ring-violet-300/60 scale-[1.02]' : 'border-violet-100 hover:border-violet-300'"
        >
          <!-- 顶部收藏星标 + 掌握度与等级小徽标 -->
          <div class="flex items-center justify-between gap-1 -mt-1 -mx-0.5 min-h-[22px]">
            <button
              type="button"
              class="btn-bounce px-1.5 py-0.5 rounded-lg text-xs leading-none transition touch-hit-expand"
              :class="isBookmarked(w.word) ? 'bg-amber-100 text-amber-500' : 'text-stone-300 hover:text-amber-400'"
              :title="isBookmarked(w.word) ? '移出生词本' : '加入生词本'"
              @click.stop="toggleVocabBookmark(w.word)"
            >
              {{ isBookmarked(w.word) ? '★' : '☆' }}
            </button>
            <div class="flex items-center gap-1 flex-wrap justify-end">
              <button
                type="button"
                class="px-1.5 py-0.5 rounded-md text-[9px] font-extrabold leading-none transition touch-hit-expand"
                :class="masteryBadgeClass(w.word)"
                :title="masteryTitle(w.word)"
                @click.stop="toggleVocabKnown(w.word)"
              >
                {{ masteryLabel(w.word) }}
              </button>
              <span
                v-if="w.inCurrentTerm"
                class="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[9px] font-extrabold leading-none"
              >
                教材
              </span>
              <span
                v-if="w.level"
                class="px-1.5 py-0.5 rounded-md text-[9px] font-extrabold leading-none"
                :class="levelBadgeClass(w.level)"
              >
                L{{ w.level }}
              </span>
            </div>
          </div>

          <!-- 正面：点击读单词 -->
          <button
            type="button"
            class="btn-bounce w-full text-center space-y-1 focus:outline-none"
            @click="speakWord(w)"
          >
            <div class="text-5xl leading-none py-1">{{ w.emoji || '📘' }}</div>
            <div class="text-lg font-extrabold text-violet-950 tracking-wide break-words">{{ w.word }}</div>
            <div class="text-[11px] font-bold text-stone-400 font-mono min-h-[16px]">
              <template v-if="w.ipa">{{ w.ipa }}</template>
            </div>
            <div class="text-sm font-extrabold text-violet-700">{{ w.cn }}</div>
          </button>

          <!-- 例句折叠展开 -->
          <div v-if="w.ex && expandedKey === cardKey(w)" class="bg-violet-50/80 border border-violet-100 rounded-2xl p-2 text-left space-y-1">
            <div class="text-[11px] font-extrabold text-violet-900 leading-snug">{{ w.ex }}</div>
            <div class="text-[10px] font-bold text-stone-500">{{ w.exCn }}</div>
            <button
              type="button"
              class="btn-bounce w-full mt-1 py-1 rounded-lg bg-white border border-violet-200 text-[10px] font-extrabold text-violet-700 touch-hit-expand"
              @click="speakSentence(w)"
            >
              🔊 读例句
            </button>
          </div>

          <!-- 底部操作：无例句时发音按钮占满整行 -->
          <div class="grid grid-cols-2 gap-1.5 pt-1 border-t border-stone-100">
            <button
              type="button"
              class="btn-bounce tablet-touch-btn py-1.5 rounded-xl bg-violet-100 text-violet-800 text-[11px] font-extrabold"
              :class="w.ex ? '' : 'col-span-2'"
              @click="speakWord(w)"
            >
              🔊 发音
            </button>
            <button
              v-if="w.ex"
              type="button"
              class="btn-bounce tablet-touch-btn py-1.5 rounded-xl bg-stone-100 text-stone-600 text-[11px] font-extrabold"
              @click="toggleExpand(cardKey(w))"
            >
              {{ expandedKey === cardKey(w) ? '收起' : '例句' }}
            </button>
          </div>
        </div>
      </div>

      <!-- 渐进加载更多 -->
      <div
        v-if="displayedWords.length < filteredWords.length"
        class="flex flex-wrap items-center justify-center gap-2 pt-1"
      >
        <button
          type="button"
          class="btn-bounce px-5 py-3 rounded-2xl bg-violet-600 text-white text-xs sm:text-sm font-extrabold shadow-xs"
          @click="loadMore"
        >
          展开更多单词（已显示 {{ displayedWords.length }} / {{ filteredWords.length }}，再加载 {{ PAGE_SIZE }} 个）
        </button>
        <button
          v-if="remainingCount <= 120"
          type="button"
          class="btn-bounce px-4 py-3 rounded-2xl bg-white border-2 border-violet-200 text-violet-700 text-xs sm:text-sm font-extrabold"
          @click="visibleCount = filteredWords.length"
        >
          查看全部
        </button>
      </div>
    </template>

    <div v-else class="bg-white border-2 border-dashed border-stone-200 rounded-3xl p-8 text-center text-sm font-bold text-stone-400">
      没有找到匹配的单词，换个筛选条件或关键词试试吧～
    </div>

    <!-- 本主题听音小测弹窗 -->
    <div
      v-if="quiz"
      role="dialog"
      aria-modal="true"
      aria-label="英语单词听音小测"
      class="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
      @click.self="closeQuiz"
    >
      <div class="bg-white border-4 border-violet-200 rounded-3xl max-w-md w-full max-h-[92dvh] flex flex-col overflow-hidden p-4 sm:p-6 shadow-2xl">
        <template v-if="!quiz.done">
          <div class="flex items-center justify-between text-xs font-extrabold text-violet-600 shrink-0 pb-3">
            <span>听音小测 · 第 {{ quiz.idx + 1 }} / {{ quiz.items.length }} 题</span>
            <button type="button" aria-label="关闭" class="tablet-touch-btn min-w-[44px] min-h-[44px] text-stone-400 font-bold px-2" @click="closeQuiz">关闭</button>
          </div>
          <div class="flex-1 overflow-y-auto space-y-4">
            <div class="text-center space-y-2">
              <button
                type="button"
                class="btn-bounce w-20 h-20 rounded-full bg-violet-500 text-white text-3xl shadow-md mx-auto flex items-center justify-center"
                @click="speakWord(quiz.items[quiz.idx].target)"
              >
                🔊
              </button>
              <div class="text-xl font-extrabold text-violet-950">{{ quiz.items[quiz.idx].target.word }}</div>
              <div v-if="quiz.items[quiz.idx].target.ipa" class="text-xs font-bold text-stone-400">{{ quiz.items[quiz.idx].target.ipa }}</div>
            </div>
            <div class="grid grid-cols-2 gap-2.5">
              <button
                v-for="opt in quiz.items[quiz.idx].options"
                :key="cardKey(opt)"
                type="button"
                class="btn-bounce tablet-touch-btn rounded-2xl border-3 py-4 px-2 flex flex-col items-center gap-1 transition"
                :class="quizOptClass(opt)"
                @click="answerQuiz(opt)"
              >
                <span class="text-4xl">{{ opt.emoji || '📘' }}</span>
                <span class="text-xs font-extrabold text-stone-700">{{ opt.cn }}</span>
              </button>
            </div>
          </div>
        </template>

        <template v-else>
          <div class="text-center space-y-3">
            <div class="text-5xl">{{ quiz.correct >= Math.ceil(quiz.items.length * 0.8) ? '🏆' : '🎉' }}</div>
            <h4 class="text-2xl font-extrabold text-stone-800">答对 {{ quiz.correct }} / {{ quiz.items.length }} 题！</h4>
            <div class="text-sm font-extrabold text-violet-700">
              {{ quiz.reward > 0 ? `奖励 +${quiz.reward}⭐` : quiz.limitReached ? '今日该主题奖励已领满，练习真认真！' : '再多练练就能拿星星哦！' }}
              <span v-if="quiz.droppedCandy"> · 掉落 1 颗 🍬 英语糖果</span>
            </div>
            <div v-if="quiz.wrongAddedCount > 0" class="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5">
              答错的 {{ quiz.wrongAddedCount }} 个词已自动加入 ⭐ 生词本，下次优先复习！
            </div>
            <button
              type="button"
              class="btn-bounce w-full h-12 rounded-2xl bg-violet-600 text-white font-extrabold"
              @click="quiz = null"
            >
              开心收下！
            </button>
          </div>
        </template>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, watch, onMounted, onDeactivated, onBeforeUnmount } from 'vue'
import { VOCAB_CATEGORIES, VOCAB_LEVELS, TEXTBOOK_CATEGORY } from '../data/englishBank/categories.js'
import { DEFAULT_CURRICULUM } from '../data/curriculum.js'
import { mergeVocabWithCurriculum, normalizeEnglishAudioKey } from '../utils/englishVocabMerger.js'
import { normalizeVocabKey, normalizeVocabRecord, isVocabDue, getVocabSrsSummary } from '../utils/vocabSrs.js'
import {
  store,
  activeTerm,
  curriculum,
  recordStat,
  rewardStars,
  rewardPetFromActivity,
  todayStr,
  ensureDailyExtra,
  addWrongQuestion,
  saveProfile,
  toggleVocabBookmark,
  toggleVocabKnown,
  recordVocabReview,
} from '../store/app.js'
import { launchConfetti } from '../store/ui.js'
import { speak, stopSpeaking, playCorrectSound, playWrongSound, playCelebrateSound } from '../utils/audio.js'
import { sentenceAudioKey } from '../../../shared/audio-keys.mjs'
import { useDialogA11y } from '../composables/useDialogA11y.js'
import ScrollPillBar from './common/ScrollPillBar.vue'

const PAGE_SIZE = 24
const showTermSentences = ref(false)
const termSentenceUnits = computed(() =>
  (curriculum.value?.englishUnits || []).filter((u) => Array.isArray(u.keySentences) && u.keySentences.length),
)
let cachedBankPromise = null
function loadBankChunk() {
  if (!cachedBankPromise) {
    cachedBankPromise = import('../data/englishBank/index.js').then((m) => m.ENGLISH_VOCAB_BANK)
  }
  return cachedBankPromise
}

const STATUS_FILTERS = [
  { id: 'all', label: '全部状态' },
  { id: 'due', label: '⏰ 待复习' },
  { id: 'bookmarked', label: '⭐ 生词本' },
  { id: 'unmastered', label: '🌱 未掌握' },
  { id: 'mastered', label: '✅ 已掌握' },
]

const staticBank = ref([])
const loading = ref(true)
const activeSource = ref('all')
const activeLevel = ref(0)
const activeStatus = ref('all')
const activeCat = ref('all')
const keyword = ref('')
const expandedKey = ref('')
const playingKey = ref('')
const visibleCount = ref(PAGE_SIZE)
const quizLength = ref(5)
let playTimer = null

const categoryCount = computed(() => VOCAB_CATEGORIES.filter((c) => c.id !== 'all').length)

const mergedResult = computed(() =>
  mergeVocabWithCurriculum(staticBank.value, {
    remoteTerms: store.remoteTerms,
    defaultCurriculum: DEFAULT_CURRICULUM,
    customCurriculum: store.profile?.customCurriculum,
    currentTermId: activeTerm.value,
  }),
)

const allMergedWords = computed(() => mergedResult.value.words)
const mergedStats = computed(() => mergedResult.value.stats)
const masteryMap = computed(() => store.profile?.vocabMastery || {})
const srsSummary = computed(() => getVocabSrsSummary(allMergedWords.value, masteryMap.value, todayStr()))

function getWordRecord(word) {
  return normalizeVocabRecord(masteryMap.value[normalizeVocabKey(word)])
}

function isBookmarked(word) {
  return Boolean(getWordRecord(word)?.bookmarked)
}

function masteryLabel(word) {
  const rec = getWordRecord(word)
  if (!rec) return '未学'
  if (rec.stage >= 5) return '已掌握'
  if (isVocabDue(rec, todayStr())) return '待复习'
  return `Lv.${rec.stage}`
}

function masteryBadgeClass(word) {
  const rec = getWordRecord(word)
  if (!rec) return 'bg-stone-100 text-stone-500 hover:bg-emerald-100 hover:text-emerald-700'
  if (rec.stage >= 5) return 'bg-emerald-500 text-white'
  if (isVocabDue(rec, todayStr())) return 'bg-rose-100 text-rose-700'
  return 'bg-sky-100 text-sky-700'
}

function masteryTitle(word) {
  const rec = getWordRecord(word)
  if (!rec || rec.stage < 4) return '点击标记为已掌握'
  return '点击重置为待巩固'
}

function matchStatus(w) {
  if (activeStatus.value === 'all') return true
  const rec = getWordRecord(w.word)
  if (activeStatus.value === 'due') return isVocabDue(rec, todayStr())
  if (activeStatus.value === 'bookmarked') return Boolean(rec?.bookmarked)
  if (activeStatus.value === 'mastered') return Boolean(rec && rec.stage >= 5)
  if (activeStatus.value === 'unmastered') return !rec || rec.stage < 5
  return true
}

function matchSource(w) {
  if (activeSource.value === 'current_term') return w.inCurrentTerm
  if (activeSource.value === 'textbook') return w.inTextbook
  return true
}

function matchKeyword(w, kw) {
  if (!kw) return true
  return (
    String(w.word || '').toLowerCase().includes(kw)
    || String(w.cn || '').includes(kw)
    || String(w.ex || '').toLowerCase().includes(kw)
    || String(w.pos || '').toLowerCase().includes(kw)
  )
}

const baseFilteredWords = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return allMergedWords.value.filter((w) => {
    if (!matchSource(w)) return false
    if (!matchStatus(w)) return false
    if (activeLevel.value && w.level !== activeLevel.value) return false
    return matchKeyword(w, kw)
  })
})

const categoryCounts = computed(() => {
  const counts = { all: baseFilteredWords.value.length }
  for (const w of baseFilteredWords.value) {
    counts[w.cat] = (counts[w.cat] || 0) + 1
  }
  return counts
})

const showTextbookCatPill = computed(
  () => (activeSource.value === 'all' || activeSource.value === 'textbook') && mergedStats.value.textbookExtraCount > 0,
)

const displayCategories = computed(() =>
  showTextbookCatPill.value ? [...VOCAB_CATEGORIES, TEXTBOOK_CATEGORY] : VOCAB_CATEGORIES,
)

const filteredWords = computed(() => {
  if (activeCat.value === 'all') return baseFilteredWords.value
  return baseFilteredWords.value.filter((w) => w.cat === activeCat.value)
})

const displayedWords = computed(() => filteredWords.value.slice(0, visibleCount.value))
const remainingCount = computed(() => Math.max(0, filteredWords.value.length - displayedWords.value.length))

watch([activeSource, activeLevel, activeStatus, activeCat, keyword], () => {
  visibleCount.value = PAGE_SIZE
  expandedKey.value = ''
})

watch(() => mergedStats.value.currentTermCount, (cnt) => {
  if (cnt === 0 && activeSource.value === 'current_term') activeSource.value = 'all'
})

watch(showTextbookCatPill, (show) => {
  if (!show && activeCat.value === 'textbook') activeCat.value = 'all'
})

function cardKey(w) {
  return `${w.source || 'bank'}-${w.cat}-${w.word}`
}

function levelBadgeClass(level) {
  if (level === 1) return 'bg-emerald-100 text-emerald-700'
  if (level === 2) return 'bg-sky-100 text-sky-700'
  return 'bg-violet-100 text-violet-700'
}

function levelActiveClass(level) {
  if (level === 1) return 'bg-emerald-600 text-white border-emerald-600'
  if (level === 2) return 'bg-sky-600 text-white border-sky-600'
  if (level === 3) return 'bg-violet-600 text-white border-violet-600'
  return 'bg-stone-700 text-white border-stone-700'
}

function loadMore() {
  visibleCount.value = Math.min(filteredWords.value.length, visibleCount.value + PAGE_SIZE)
}

function speakWord(w) {
  if (!w) return
  playingKey.value = cardKey(w)
  clearTimeout(playTimer)
  playTimer = setTimeout(() => {
    playingKey.value = ''
  }, 900)
  speak(w.word, 'en-US', 0.85, w.audioKey || normalizeEnglishAudioKey(w.word))
}

function speakSentence(w) {
  if (!w?.ex) return
  speak(w.ex, 'en-US', 0.85)
}

function toggleExpand(key) {
  expandedKey.value = expandedKey.value === key ? '' : key
}

// ---- 本主题听音小测 ----
const quiz = ref(null)
const quizScopeKey = computed(() => (activeSource.value === 'current_term' ? 'current_term' : activeCat.value))
let quizTimer = null
useDialogA11y(computed(() => Boolean(quiz.value)), closeQuiz)

function closeQuiz() {
  clearTimeout(quizTimer)
  quiz.value = null
}

function shuffle(arr) {
  return [...arr].sort(() => Math.random() - 0.5)
}

function dedupeByWord(list) {
  const seen = new Set()
  const out = []
  for (const item of list) {
    const k = String(item.word || '').toLowerCase()
    if (!k || seen.has(k)) continue
    seen.add(k)
    out.push(item)
  }
  return out
}

function pickDistractors(target, preferredPool, globalPool) {
  const picked = []
  const usedWords = new Set([String(target.word || '').toLowerCase()])
  const usedCns = new Set([String(target.cn || '').trim()])
  const tryAddFrom = (candidates) => {
    for (const cand of shuffle(candidates)) {
      if (picked.length >= 3) break
      const wKey = String(cand.word || '').toLowerCase()
      const cnKey = String(cand.cn || '').trim()
      if (!wKey || usedWords.has(wKey)) continue
      if (cnKey && usedCns.has(cnKey)) continue
      usedWords.add(wKey)
      if (cnKey) usedCns.add(cnKey)
      picked.push(cand)
    }
  }
  tryAddFrom(preferredPool.filter((x) => x.cat === target.cat && x.level === target.level))
  if (picked.length < 3) tryAddFrom(preferredPool.filter((x) => x.cat === target.cat || x.level === target.level))
  if (picked.length < 3) tryAddFrom(preferredPool)
  if (picked.length < 3) tryAddFrom(globalPool)
  return picked
}

function startQuizWithPool(rawPool, scopeKey, fixedCount = null) {
  clearTimeout(quizTimer)
  const globalPool = dedupeByWord(allMergedWords.value)
  if (globalPool.length < 2) return
  const pool = dedupeByWord(rawPool.length >= 2 ? rawPool : globalPool)
  const count = fixedCount
    ? Math.min(fixedCount, pool.length)
    : Math.min(pool.length >= 20 ? quizLength.value : 5, pool.length)
  const targets = shuffle(pool).slice(0, count)
  const items = targets.map((t) => {
    const distractors = pickDistractors(t, pool, globalPool)
    return { target: t, options: shuffle([t, ...distractors]) }
  })
  quiz.value = {
    idx: 0,
    scopeKey,
    items,
    correct: 0,
    wrongAddedCount: 0,
    locked: false,
    selected: null,
    done: false,
    reward: 0,
  }
  speakWord(items[0].target)
}

function startQuiz() {
  const rawPool = filteredWords.value.length >= 4 ? filteredWords.value : allMergedWords.value
  startQuizWithPool(rawPool, quizScopeKey.value)
}

function startDueQuiz() {
  const today = todayStr()
  const duePool = allMergedWords.value.filter((w) => isVocabDue(getWordRecord(w.word), today))
  if (!duePool.length) return
  startQuizWithPool(duePool, 'srs_due', 10)
}

function quizOptClass(opt) {
  const qz = quiz.value
  if (!qz || !qz.locked) return 'bg-violet-50/50 border-violet-200 hover:border-violet-400'
  const t = qz.items[qz.idx].target
  if (opt.word === t.word) return 'bg-emerald-100 border-emerald-400'
  if (opt.word === qz.selected) return 'bg-rose-100 border-rose-400'
  return 'bg-stone-50 border-stone-200 opacity-50'
}

function answerQuiz(opt) {
  const qz = quiz.value
  if (!qz || qz.locked) return
  qz.locked = true
  qz.selected = opt.word
  const ok = opt.word === qz.items[qz.idx].target.word
  const target = qz.items[qz.idx].target
  recordStat('english', ok)
  recordVocabReview(target.word, ok)
  if (ok) {
    qz.correct++
    playCorrectSound()
  } else {
    qz.wrongAddedCount = (qz.wrongAddedCount || 0) + 1
    playWrongSound()
    const item = qz.items[qz.idx]
    addWrongQuestion({
      type: '英语单词',
      subject: 'english',
      prompt: `"${target.word}" 的意思是？`,
      answer: `${target.emoji || '📘'} ${target.cn}`,
      options: item.options.map((o) => `${o.emoji || '📘'} ${o.cn}`),
    })
  }
  clearTimeout(quizTimer)
  quizTimer = setTimeout(() => {
    if (!quiz.value) return
    if (qz.idx + 1 >= qz.items.length) {
      qz.done = true
      // 防刷：0 分不给星星与糖果；每个主题每日最多领 2 次奖励
      const scope = qz.scopeKey || 'all'
      const today = todayStr()
      const extra = ensureDailyExtra(store.profile)
      const used = Number(extra?.engVocabCounts?.[scope]) || 0
      const stars = qz.correct > 0 && used < 2 ? qz.correct : 0
      qz.reward = stars
      qz.limitReached = qz.correct > 0 && used >= 2
      qz.droppedCandy = false
      if (stars > 0) {
        const attemptNo = used + 1
        if (extra?.engVocabCounts) extra.engVocabCounts[scope] = attemptNo
        saveProfile()
        rewardStars(stars, 'english', {
          refKey: `eng_vocab_quiz:${scope}:${today}:${attemptNo}`,
          reason: `英语单词图卡小测（${qz.correct}/${qz.items.length}）`,
          skillTrack: 'english',
          skipPetExp: true,
          skipFoodDrop: true,
        })
        if (qz.correct >= 3) {
          qz.droppedCandy = true
          rewardPetFromActivity({
            rawExp: Math.max(10, qz.correct * 6),
            subject: 'english',
            moodDelta: 10,
          })
        } else {
          rewardPetFromActivity({
            rawExp: Math.max(4, qz.correct * 3),
            subject: null,
            moodDelta: 5,
          })
        }
        playCelebrateSound()
        launchConfetti()
      }
    } else {
      qz.idx++
      qz.locked = false
      qz.selected = null
      speakWord(qz.items[qz.idx].target)
    }
  }, 700)
}

onMounted(async () => {
  try {
    staticBank.value = await loadBankChunk()
  } finally {
    loading.value = false
  }
})

onDeactivated(() => {
  stopSpeaking()
  clearTimeout(playTimer)
  clearTimeout(quizTimer)
})

onBeforeUnmount(() => {
  stopSpeaking()
  clearTimeout(playTimer)
  clearTimeout(quizTimer)
})
</script>
