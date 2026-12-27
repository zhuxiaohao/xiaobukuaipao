<template>
  <section class="space-y-4">
    <!-- 顶部说明 + 分类筛选 -->
    <div class="bg-white border-4 border-rose-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="text-lg sm:text-xl font-extrabold text-rose-900">🎯 语文趣味拓展</h3>
          <p class="text-xs text-stone-500 mt-1">课外积累：反义词、近义词、量词搭配、成语填空、歇后语、多音字、形近字（共 {{ totalCount }} 题）</p>
        </div>
        <div class="flex bg-rose-50 p-1 rounded-2xl border border-rose-100 gap-1">
          <button
            v-for="gf in GRADE_FILTERS"
            :key="gf.id"
            type="button"
            class="px-2.5 py-1 rounded-xl text-[11px] font-extrabold transition touch-hit-expand flex items-center gap-1"
            :class="gradeFilter === gf.id ? 'bg-rose-500 text-white shadow-2xs' : 'text-rose-700'"
            @click="setGradeFilter(gf.id)"
          >
            <span>{{ gf.label }}</span>
            <span
              v-if="gf.id === recommendedGrade"
              class="text-[9px] px-1 py-0.5 rounded-full leading-none font-extrabold"
              :class="gradeFilter === gf.id ? 'bg-white/25 text-white' : 'bg-amber-100 text-amber-800'"
            >
              本年级
            </span>
          </button>
        </div>
      </div>
      <ScrollPillBar
        :active-key="category"
        fade-from-class="from-white"
        track-class="flex gap-1.5 pb-1"
      >
        <button
          v-for="cat in CATEGORIES"
          :key="cat.id"
          type="button"
          :data-pill-active="category === cat.id ? 'true' : undefined"
          class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 touch-hit-expand"
          :class="
            category === cat.id
              ? 'bg-rose-500 border-rose-500 text-white shadow-2xs'
              : 'bg-white border-rose-100 text-rose-800 hover:bg-rose-50'
          "
          @click="setCategory(cat.id)"
        >
          {{ cat.icon }} {{ cat.label }}
        </button>
      </ScrollPillBar>
    </div>

    <!-- 主答题区 -->
    <div v-if="q" class="tablet-compact-card bg-white border-4 border-rose-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
      <div class="flex items-center justify-between text-xs font-extrabold">
        <span class="bg-rose-50 text-rose-700 border border-rose-200 px-3 py-1 rounded-full">{{ q.tag }}</span>
        <span class="text-amber-600">已答对 {{ solved }} 题 · 答对 +2⭐</span>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:items-center">
        <div class="space-y-3">
          <div class="bg-rose-50/60 border-2 border-rose-100 rounded-2xl p-5 text-center space-y-2">
            <div class="text-xl sm:text-2xl font-extrabold text-stone-800 leading-relaxed">{{ q.prompt }}</div>
            <button type="button" class="tablet-touch-btn text-xs font-bold text-rose-600 hover:underline px-2" @click="speakPrompt">
              🔊 听一听题目
            </button>
          </div>
          <div
            v-if="answered"
            class="rounded-2xl border-2 p-4 space-y-1"
            :class="isRight ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'"
          >
            <div class="text-sm font-extrabold">{{ isRight ? `🎉 答对啦！${rewardHint}` : '💡 再试试看，小提示：' }}</div>
            <div class="text-xs sm:text-sm font-bold leading-relaxed">{{ q.explain }}</div>
          </div>
        </div>

        <div class="space-y-3">
          <div class="grid grid-cols-1 xs:grid-cols-2 gap-2.5 sm:gap-3">
            <button
              v-for="opt in q.options"
              :key="opt"
              type="button"
              class="btn-bounce tablet-touch-btn min-h-[56px] py-4 px-2 rounded-2xl border-2 text-lg sm:text-xl font-extrabold transition"
              :class="optionClass(opt)"
              :disabled="answered && isRight"
              @click="pickOption(opt)"
            >
              {{ opt }}
            </button>
          </div>

          <div class="flex justify-center pt-1">
            <button
              type="button"
              class="btn-bounce tablet-touch-btn bg-rose-500 text-white font-extrabold px-6 py-3 rounded-2xl text-sm shadow-sm"
              @click="nextQuestion"
            >
              {{ isRight ? '🚀 下一题' : '🎲 换一题' }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 语文园地 · 日积月累（当前学期单元积累） -->
    <div v-if="gardenUnits.length" class="bg-white border-4 border-emerald-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 class="text-base sm:text-lg font-extrabold text-emerald-900">🌱 语文园地 · 日积月累</h4>
          <p class="text-xs text-stone-500 mt-0.5">当前学期共 {{ gardenTotal }} 条名言、古诗与成语积累，点击可朗读或展开释义</p>
        </div>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[44px] px-3.5 py-2 rounded-xl border-2 text-xs font-extrabold"
          :class="gardenExpanded ? 'bg-emerald-500 text-white border-emerald-500' : 'bg-emerald-50 text-emerald-700 border-emerald-200'"
          @click="gardenExpanded = !gardenExpanded"
        >
          {{ gardenExpanded ? '收起积累卡' : '展开全部' }}
        </button>
      </div>
      <div v-if="gardenExpanded" class="space-y-3">
        <div v-for="u in gardenUnits" :key="u.id" class="bg-emerald-50/50 border border-emerald-100 rounded-2xl p-3 space-y-2">
          <div class="text-xs font-extrabold text-emerald-800">{{ u.title }}</div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
            <div v-for="(g, gi) in u.garden" :key="gi" class="bg-white border border-emerald-100 rounded-xl p-3 space-y-1.5">
              <div class="flex items-start justify-between gap-2">
                <span class="text-xs sm:text-sm font-bold text-stone-800 leading-relaxed">{{ g.text }}</span>
                <button
                  type="button"
                  class="btn-bounce tablet-touch-btn min-w-[44px] min-h-[44px] rounded-xl bg-emerald-50 text-emerald-700 text-sm shrink-0"
                  title="朗读"
                  @click="speak(g.text, 'zh-CN', 0.85, gardenAudioKey(g.text))"
                >
                  🔊
                </button>
              </div>
              <div v-if="g.note" class="text-[11px] font-bold text-stone-500 leading-snug">
                <button
                  type="button"
                  class="text-emerald-700 hover:underline mr-1"
                  @click="toggleGardenNote(`${u.id}_${gi}`)"
                >
                  {{ openNotes[`${u.id}_${gi}`] ? '隐藏释义' : '查看释义' }}
                </button>
                <span v-if="openNotes[`${u.id}_${gi}`]">{{ g.note }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, reactive, watch, onMounted, onDeactivated, onBeforeUnmount } from 'vue'
import { activeTerm, curriculum, recordStat, rewardStars, addWrongQuestion } from '../store/app.js'
import { speak, stopSpeaking, playMagicMergeSound, playWrongSound } from '../utils/audio.js'
import { chineseFunGradeForTerm } from '../utils/gradeNavConfig.js'
import { gardenAudioKey } from '../../../shared/audio-keys.mjs'
import ScrollPillBar from './common/ScrollPillBar.vue'

const CATEGORIES = ref([
  { id: 'all', icon: '🎲', label: '综合随机' },
  { id: 'antonym', icon: '↔️', label: '反义词' },
  { id: 'synonym', icon: '≈', label: '近义词' },
  { id: 'measure', icon: '📏', label: '量词搭配' },
  { id: 'idiom', icon: '📜', label: '成语填空' },
  { id: 'riddle', icon: '😄', label: '歇后语' },
  { id: 'polyphone', icon: '🔊', label: '多音字' },
  { id: 'similar_char', icon: '🔍', label: '形近字' },
])
const GRADE_FILTERS = [
  { id: 'all', label: '全部' },
  { id: '1-2', label: '1-2年级' },
  { id: '3-6', label: '3-6年级' },
]
const gardenExpanded = ref(false)
const openNotes = reactive({})
const gardenUnits = computed(() =>
  (curriculum.value?.chineseUnits || []).filter((u) => Array.isArray(u.garden) && u.garden.length),
)
const gardenTotal = computed(() => gardenUnits.value.reduce((s, u) => s + u.garden.length, 0))
function toggleGardenNote(key) {
  openNotes[key] = !openNotes[key]
}

let bankData = []
const totalCount = ref(0)
const recommendedGrade = computed(() => chineseFunGradeForTerm(activeTerm.value))
const gradeFilter = ref(chineseFunGradeForTerm(activeTerm.value))
const recentIds = []
const category = ref('all')
const q = ref(null)
const answered = ref(false)
const picked = ref('')
const isRight = ref(false)
const solved = ref(0)
const wrongAttempts = ref(0)
const rewardHint = ref('')

const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5)

function nextQuestion() {
  if (!bankData.length) return
  let pool = category.value === 'all' ? bankData : bankData.filter((it) => it.cat === category.value)
  if (gradeFilter.value !== 'all') {
    const byGrade = pool.filter((it) => it.grade === gradeFilter.value)
    if (byGrade.length) pool = byGrade
  }
  const fresh = pool.filter((it) => !recentIds.includes(it.id))
  const pickPool = fresh.length ? fresh : pool
  const item = pickPool[Math.floor(Math.random() * pickPool.length)]
  if (item.id) {
    recentIds.push(item.id)
    if (recentIds.length > Math.min(40, Math.floor(pool.length / 2))) recentIds.shift()
  }
  q.value = { ...item, options: shuffle(item.options) }
  answered.value = false
  picked.value = ''
  isRight.value = false
  wrongAttempts.value = 0
  rewardHint.value = ''
}

function setGradeFilter(id) {
  gradeFilter.value = id
  nextQuestion()
}

function setCategory(id) {
  category.value = id
  nextQuestion()
}

function speakPrompt() {
  if (!q.value) return
  speak(q.value.prompt.replace(/\(\s*\?\s*\)/g, '什么'), 'zh-CN', 0.9)
}

function optionClass(opt) {
  if (!answered.value) return 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-900'
  if (opt === q.value.answer && isRight.value) return 'bg-emerald-100 border-emerald-400 text-emerald-800'
  if (opt === picked.value && !isRight.value) return 'bg-rose-100 border-rose-400 text-rose-700 animate-shake'
  return 'bg-stone-50 border-stone-200 text-stone-400'
}

function pickOption(opt) {
  if (!q.value || (answered.value && isRight.value)) return
  picked.value = opt
  answered.value = true
  if (opt === q.value.answer) {
    isRight.value = true
    solved.value += 1
    playMagicMergeSound()
    recordStat('chinese', true)
    if (wrongAttempts.value === 0) {
      rewardStars(2, 'chinese', { reason: `语文趣味：${q.value.tag}`, skillTrack: 'language' })
      rewardHint.value = '+2⭐'
    } else if (wrongAttempts.value === 1) {
      rewardStars(1, 'chinese', { reason: `语文趣味订正：${q.value.tag}`, skillTrack: 'language' })
      rewardHint.value = '订正成功 +1⭐'
    } else {
      rewardHint.value = '已订正（错超过1次不给星，已入错题本）'
    }
  } else {
    isRight.value = false
    wrongAttempts.value += 1
    playWrongSound()
    recordStat('chinese', false)
    addWrongQuestion({
      type: '语文趣味',
      subject: 'chinese',
      prompt: q.value.prompt,
      answer: q.value.answer,
      options: q.value.options,
    })
  }
}

watch(activeTerm, (next) => {
  stopSpeaking()
  gradeFilter.value = chineseFunGradeForTerm(next)
  nextQuestion()
})

onMounted(async () => {
  const mod = await import('../data/chineseFunBank.js')
  bankData = mod.CHINESE_FUN_BANK || []
  totalCount.value = bankData.length
  if (Array.isArray(mod.CHINESE_FUN_CATEGORIES)) {
    CATEGORIES.value = mod.CHINESE_FUN_CATEGORIES
  }
  nextQuestion()
})

onDeactivated(stopSpeaking)
onBeforeUnmount(stopSpeaking)
</script>
