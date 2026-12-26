<template>
  <section class="space-y-4">
    <!-- 顶部学段筛选 -->
    <div class="bg-white border-4 border-rose-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-3">
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 class="text-lg font-extrabold text-rose-900">📖 短文阅读理解（60 篇）</h4>
          <p class="text-xs text-stone-500 mt-0.5">按学段自动匹配 · 分段朗读高亮 · 证据段落定位解析</p>
        </div>
        <div class="bg-rose-50 border border-rose-200 rounded-2xl px-3 py-1.5 text-right shrink-0">
          <div class="text-[11px] font-bold text-rose-600">已完成阅读</div>
          <div class="text-sm font-extrabold text-rose-900 tabular-nums">{{ doneIds.length }} / 60</div>
        </div>
      </div>

      <div class="flex flex-wrap gap-2">
        <button
          v-for="b in bands"
          :key="b.id"
          type="button"
          class="btn-bounce tablet-touch-btn px-3.5 py-2 rounded-2xl text-xs sm:text-sm font-extrabold border-2 transition flex items-center gap-1.5"
          :class="activeBand === b.id ? 'bg-rose-500 border-rose-600 text-white shadow-xs' : 'bg-white border-rose-100 text-rose-800 hover:bg-rose-50'"
          @click="selectBand(b.id)"
        >
          <span>{{ b.icon }} {{ b.label }}</span>
          <span
            v-if="b.id === recommendedBand"
            class="text-[10px] px-1.5 py-0.5 rounded-full leading-none font-extrabold"
            :class="activeBand === b.id ? 'bg-white/25 text-white' : 'bg-amber-100 text-amber-800'"
          >
            当前年级
          </span>
        </button>
      </div>

      <ScrollPillBar
        v-if="!activePassage && genreOptions.length > 2"
        :active-key="activeGenre"
        fade-from-class="from-white"
        track-class="flex gap-1.5 pb-1"
      >
        <button
          v-for="g in genreOptions"
          :key="g"
          type="button"
          :data-pill-active="activeGenre === g ? 'true' : undefined"
          class="btn-bounce tablet-touch-btn shrink-0 px-3 py-1.5 rounded-full text-xs font-extrabold border whitespace-nowrap"
          :class="activeGenre === g ? 'bg-amber-400 border-amber-500 text-amber-950' : 'bg-amber-50 border-amber-100 text-amber-800'"
          @click="activeGenre = g"
        >
          {{ g }}
        </button>
      </ScrollPillBar>
    </div>

    <!-- 阅读详情（平板横屏 lg+ 左文右题 7/5） -->
    <div v-if="activePassage" class="bg-white border-4 border-rose-200 rounded-3xl p-4 sm:p-6 shadow-sm space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          class="btn-bounce tablet-touch-btn bg-stone-100 text-stone-600 font-extrabold text-xs sm:text-sm px-3.5 py-2 rounded-xl border border-stone-200"
          @click="closePassage"
        >
          ← 返回阅读列表
        </button>
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="btn-bounce tablet-touch-btn text-xs sm:text-sm font-extrabold px-3.5 py-2 rounded-xl border-2"
            :class="isReading ? 'bg-rose-500 border-rose-600 text-white animate-pulse' : 'bg-rose-50 border-rose-200 text-rose-800'"
            @click="toggleRead"
          >
            {{ isReading ? '⏹️ 停止朗读' : '🔊 分段朗读' }}
          </button>
          <button
            type="button"
            class="btn-bounce tablet-touch-btn text-xs font-extrabold px-3 py-2 rounded-xl border border-stone-200 bg-white text-stone-700"
            @click="largeFont = !largeFont"
          >
            {{ largeFont ? '字号：大' : '字号：中' }}
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <!-- 左栏：带编号正文 + 重点好词 -->
        <div class="lg:col-span-7 space-y-3 min-w-0">
          <div class="flex items-center gap-3">
            <span class="w-12 h-12 rounded-2xl bg-rose-50 border-2 border-rose-200 flex items-center justify-center text-3xl shrink-0">
              {{ activePassage.icon }}
            </span>
            <div class="min-w-0">
              <h5 class="text-lg sm:text-xl font-extrabold text-stone-800">{{ activePassage.title }}</h5>
              <div class="text-xs font-bold text-stone-500">{{ activePassage.genre }} · {{ activePassage.paragraphs.length }} 个自然段</div>
            </div>
          </div>

          <div class="bg-[#FFFDF7] border-2 border-amber-100 rounded-2xl p-4 space-y-3">
            <p
              v-for="(para, pi) in activePassage.paragraphs"
              :key="pi"
              class="rounded-xl px-2.5 py-1.5 leading-relaxed font-bold text-stone-800 transition indent-0"
              :class="[
                largeFont ? 'text-lg' : 'text-sm sm:text-base',
                readingIdx === pi ? 'ring-2 ring-rose-400 bg-rose-50/70' : highlightPara === pi ? 'ring-2 ring-emerald-400 bg-emerald-50/70' : '',
              ]"
            >
              <span class="text-xs font-extrabold text-rose-400 mr-1.5">{{ paraBadge(pi) }}</span>{{ para }}
            </p>
          </div>

          <div v-if="activePassage.keywords?.length" class="space-y-2">
            <div class="text-xs font-extrabold text-amber-900">💡 重点好词（点击看解释）</div>
            <div class="flex flex-wrap gap-1.5">
              <button
                v-for="kw in activePassage.keywords"
                :key="kw.word"
                type="button"
                class="btn-bounce tablet-touch-btn px-3 py-1.5 rounded-full text-xs font-extrabold border"
                :class="activeKeyword?.word === kw.word ? 'bg-amber-400 border-amber-500 text-amber-950' : 'bg-amber-50 border-amber-200 text-amber-900'"
                @click="activeKeyword = kw"
              >
                {{ kw.word }}
              </button>
            </div>
            <div v-if="activeKeyword" class="bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-xs font-bold text-amber-950">
              「{{ activeKeyword.word }}」：{{ activeKeyword.explain }}
            </div>
          </div>
        </div>

        <!-- 右栏：理解题 -->
        <div class="lg:col-span-5 bg-rose-50/60 border-2 border-rose-200 rounded-2xl p-4 space-y-3 min-w-0">
          <div class="flex items-center justify-between">
            <span class="text-sm font-extrabold text-rose-900">📝 阅读理解小测（首次 +4⭐）</span>
            <span v-if="doneIds.includes(activePassage.id)" class="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">✅ 已完成</span>
          </div>
          <div
            v-for="(q, qi) in activePassage.questions"
            :key="qi"
            class="bg-white rounded-2xl border-2 p-3 space-y-2"
            :class="qStatus[qi] === 'ok' ? 'border-emerald-300 bg-emerald-50/40' : qStatus[qi] === 'bad' ? 'border-rose-300' : 'border-rose-100'"
          >
            <div class="text-[10px] font-extrabold text-rose-500">{{ q.skill }} · {{ q.type === 'judge' ? '判断' : '单选' }}</div>
            <div class="text-xs sm:text-sm font-extrabold text-stone-800">{{ qi + 1 }}. {{ q.prompt }}</div>
            <div class="grid gap-1.5" :class="q.type === 'judge' ? 'grid-cols-2' : 'grid-cols-1'">
              <button
                v-for="(opt, oi) in q.options"
                :key="oi"
                type="button"
                class="btn-bounce tablet-touch-btn px-3 py-2 rounded-xl border-2 text-xs font-extrabold transition"
                :class="[
                  q.type === 'judge' ? 'text-center' : 'text-left',
                  qPicked[qi] === oi ? (oi === q.answer ? 'bg-emerald-500 border-emerald-600 text-white' : 'bg-rose-500 border-rose-600 text-white') : 'bg-rose-50/50 border-rose-100 text-stone-700 hover:bg-rose-100',
                ]"
                :disabled="qStatus[qi] === 'ok'"
                @click="answerQuestion(qi, oi)"
              >
                {{ opt }}
              </button>
            </div>
            <div v-if="qStatus[qi]" class="text-[11px] font-bold" :class="qStatus[qi] === 'ok' ? 'text-emerald-700' : 'text-rose-600'">
              {{ qStatus[qi] === 'ok' ? '答对啦！' : '再看看高亮段落：' }}{{ q.explain }}
            </div>
          </div>
          <div v-if="passageFeedback" class="text-sm font-extrabold text-emerald-700">{{ passageFeedback }}</div>
        </div>
      </div>
    </div>

    <div v-else-if="loading" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      <div v-for="n in 6" :key="n" class="bg-white border-2 border-rose-100 rounded-3xl p-4 h-28 animate-pulse"></div>
    </div>

    <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      <button
        v-for="p in filteredPassages"
        :key="p.id"
        type="button"
        class="btn-bounce tablet-touch-btn text-left bg-white border-2 rounded-3xl p-4 flex flex-col justify-between gap-2 shadow-sm transition"
        :class="doneIds.includes(p.id) ? 'border-emerald-300 bg-emerald-50/30' : 'border-rose-100 hover:border-rose-300'"
        @click="openPassage(p)"
      >
        <div class="flex items-start gap-3">
          <span class="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center text-2xl shrink-0">{{ p.icon }}</span>
          <div class="min-w-0">
            <div class="text-sm font-extrabold text-stone-800 line-clamp-1">{{ p.title }}</div>
            <div class="text-xs font-bold text-stone-400 mt-0.5">{{ p.genre }} · {{ p.paragraphs.length }} 段</div>
          </div>
        </div>
        <div class="flex items-center justify-between text-[11px] font-bold">
          <span class="text-stone-400">{{ p.questions.length }} 道理解题</span>
          <span class="px-2 py-0.5 rounded-full" :class="doneIds.includes(p.id) ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'">
            {{ doneIds.includes(p.id) ? '✅ 已读' : '+4⭐' }}
          </span>
        </div>
      </button>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, watch, onMounted, onDeactivated, onBeforeUnmount } from 'vue'
import { store, completeChineseReading, recordStat } from '../../store/app.js'
import { speakParagraphs, stopSpeaking, playMagicMergeSound, playWrongSound } from '../../utils/audio.js'
import { getGradeStage } from '../../../../shared/grade-stage.mjs'
import ScrollPillBar from '../common/ScrollPillBar.vue'

const bands = ref([])
const recommendedBand = computed(() => getGradeStage(store.profile?.gradeTerm || 'g1_s1'))
const activeBand = ref('low')
const activeGenre = ref('全部')
const loading = ref(true)
const passages = ref([])
const activePassage = ref(null)
const activeKeyword = ref(null)
const largeFont = ref(false)
const isReading = ref(false)
const readingIdx = ref(-1)
const highlightPara = ref(-1)
const qPicked = ref({})
const qStatus = ref({})
const passageFeedback = ref('')
let loaderMod = null

const doneIds = computed(() => store.profile?.chineseReadingDone || [])
const genreOptions = computed(() => ['全部', ...new Set(passages.value.map((p) => p.genre))])
const filteredPassages = computed(() =>
  passages.value.filter((p) => activeGenre.value === '全部' || p.genre === activeGenre.value),
)

const PARA_CIRCLES = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧']
const paraBadge = (i) => PARA_CIRCLES[i] || `(${i + 1})`

async function ensureLoader() {
  if (!loaderMod) {
    loaderMod = await import('../../data/chinese-reading/index.js')
    bands.value = loaderMod.READING_BANDS
  }
  return loaderMod
}

async function selectBand(band) {
  stopAudio()
  activeBand.value = band
  activePassage.value = null
  activeGenre.value = '全部'
  loading.value = true
  try {
    const mod = await ensureLoader()
    passages.value = await mod.loadReadingBand(band)
  } finally {
    loading.value = false
  }
}

function stopAudio() {
  stopSpeaking()
  isReading.value = false
  readingIdx.value = -1
}

function toggleRead() {
  if (!activePassage.value) return
  if (isReading.value) {
    stopAudio()
    return
  }
  isReading.value = true
  speakParagraphs(activePassage.value.paragraphs, {
    lang: 'zh-CN',
    rate: 0.9,
    onIndex: (i) => { readingIdx.value = i },
    onDone: () => { isReading.value = false; readingIdx.value = -1 },
  })
}

function openPassage(p) {
  stopAudio()
  activePassage.value = p
  activeKeyword.value = null
  highlightPara.value = -1
  qPicked.value = {}
  qStatus.value = {}
  passageFeedback.value = ''
}

function closePassage() {
  stopAudio()
  activePassage.value = null
  activeKeyword.value = null
  highlightPara.value = -1
}

function answerQuestion(qi, oi) {
  if (!activePassage.value || qStatus.value[qi] === 'ok') return
  const q = activePassage.value.questions[qi]
  qPicked.value = { ...qPicked.value, [qi]: oi }
  if (typeof q.evidencePara === 'number') highlightPara.value = q.evidencePara
  if (oi === q.answer) {
    playMagicMergeSound()
    qStatus.value = { ...qStatus.value, [qi]: 'ok' }
    recordStat('chinese', true, 'reading')
    if (activePassage.value.questions.every((_, i) => qStatus.value[i] === 'ok')) {
      const res = completeChineseReading(activePassage.value)
      passageFeedback.value = res.duplicate ? '🌟 复习完成！（已领过奖励）' : `🎉 全部答对！获得 +${res.reward}⭐`
    }
  } else {
    playWrongSound()
    qStatus.value = { ...qStatus.value, [qi]: 'bad' }
    recordStat('chinese', false, 'reading')
  }
}

watch(
  () => store.profile?.gradeTerm,
  async (nextTerm) => {
    stopAudio()
    activePassage.value = null
    const mod = await ensureLoader()
    const nextBand = mod.bandByGradeTerm(nextTerm || 'g1_s1')
    if (activeBand.value !== nextBand) {
      await selectBand(nextBand)
    }
  },
)

onMounted(async () => {
  const mod = await ensureLoader()
  const initBand = mod.bandByGradeTerm(store.profile?.gradeTerm || 'g1_s1')
  await selectBand(initBand)
})

onDeactivated(stopAudio)
onBeforeUnmount(stopAudio)
</script>
