<template>
  <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
    <div class="bg-white border-2 border-rose-200 rounded-3xl p-3.5 sm:p-5 shadow-sm space-y-3.5 sm:space-y-4">
      <!-- 单元选择 -->
      <ScrollPillBar
        v-if="unitFilterOptions.length > 2"
        :active-key="selectedUnitId"
        fade-from-class="from-white"
        track-class="flex gap-1.5 pb-1"
      >
        <button
          v-for="u in unitFilterOptions"
          :key="u.id"
          :data-pill-active="selectedUnitId === u.id ? 'true' : undefined"
          class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 touch-hit-expand"
          :class="selectedUnitId === u.id ? 'bg-rose-500 text-white border-rose-500' : 'bg-white text-rose-700 border-rose-200'"
          @click="selectDictationUnit(u.id)"
        >
          {{ u.short }}
        </button>
      </ScrollPillBar>

      <div class="flex flex-wrap gap-2 items-center justify-between">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="text-xs font-extrabold text-rose-700 bg-rose-50 px-2.5 py-1 rounded-xl border border-rose-200">
            {{ dictationBadge }}
          </span>
          <button
            v-if="hasDictationWords && !dictationWrongOnly"
            type="button"
            class="btn-bounce text-xs font-bold px-2.5 py-1 rounded-xl border-2 touch-hit-expand"
            :class="dictationMode === 'word' ? 'border-rose-500 bg-rose-500 text-white' : 'border-rose-300 bg-rose-50 text-rose-800'"
            @click="toggleDictationMode"
          >
            {{ dictationMode === 'word' ? '📖 词语听写' : '✏️ 单字听写' }}
          </button>
          <button
            class="btn-bounce text-xs font-bold px-2.5 py-1 rounded-xl border-2 touch-hit-expand"
            :class="dictationWrongOnly ? 'border-amber-500 bg-amber-500 text-white' : 'border-amber-300 bg-amber-50 text-amber-800'"
            @click="toggleDictationWrongOnly"
          >
            🎯 只听写错词
          </button>
        </div>
        <div class="flex items-center gap-1 text-xs font-bold text-stone-600 bg-stone-50 border border-stone-200 rounded-xl px-2 py-1">
          <span class="text-[11px] font-bold text-stone-500 mr-0.5 whitespace-nowrap">间隔</span>
          <button
            v-for="s in [3, 5, 8]"
            :key="s"
            class="tablet-touch-btn px-2 py-0.5 rounded-lg border"
            :class="dictationIntervalSec === s ? 'border-rose-500 bg-rose-500 text-white' : 'border-rose-200 bg-white text-rose-700'"
            @click="dictationIntervalSec = s"
          >
            {{ s }}秒
          </button>
        </div>
      </div>

      <div v-if="dictationPages > 1" class="flex items-center justify-between gap-2 text-[11px] sm:text-xs font-bold text-stone-600">
        <button
          class="btn-bounce px-2.5 py-1.5 rounded-xl border-2 border-rose-200 bg-rose-50 text-rose-700 disabled:opacity-40 touch-hit-expand"
          :disabled="dictationPageIdx === 0"
          @click="changeDictationPage(-1)"
        >
          ⬅️ 上一组
        </button>
        <span>第 {{ dictationPageIdx + 1 }} / {{ dictationPages }} 组（每组 {{ DICTATION_GROUP_SIZE }} 个）</span>
        <button
          class="btn-bounce px-2.5 py-1.5 rounded-xl border-2 border-rose-200 bg-rose-50 text-rose-700 disabled:opacity-40 touch-hit-expand"
          :disabled="dictationPageIdx >= dictationPages - 1"
          @click="changeDictationPage(1)"
        >
          下一组 ➡️
        </button>
      </div>

      <div class="bg-rose-50/80 border-2 border-rose-200 rounded-2xl p-3.5 sm:p-5 text-center">
        <div class="text-sm font-bold text-rose-600">{{ dictationProgressText }}</div>
        <div class="text-5xl sm:text-6xl my-2 sm:my-3">{{ dictationPlaying ? '🔊' : '🎧' }}</div>
        <div v-if="dictationHintMode === 'idle'" class="text-sm font-extrabold text-stone-700">
          点击“开始报”，纸上写完后在<span class="lg:hidden">下方</span><span class="hidden lg:inline">右侧</span>自查批改
        </div>
        <div v-else-if="dictationHintMode === 'done'" class="text-sm font-extrabold text-stone-700">
          🎉 全部报完啦！请在<span class="lg:hidden">下方</span><span class="hidden lg:inline">右侧</span>核对答案！
        </div>
        <div v-else class="text-sm font-extrabold text-stone-700">{{ dictationHint }}</div>
      </div>

      <div class="grid grid-cols-2 xs:grid-cols-4 gap-2">
        <button class="btn-bounce bg-stone-100 text-stone-700 font-bold py-3 rounded-2xl text-sm whitespace-nowrap" @click="stepDictationWord(-1)">
          ⬅️ 上词
        </button>
        <button
          class="col-span-2 order-first xs:order-none btn-bounce bg-rose-500 text-white font-extrabold py-3 rounded-2xl shadow-sm text-base whitespace-nowrap"
          @click="toggleDictationPlay"
        >
          {{ dictationPlaying ? '⏸️ 暂停' : '▶️ 开始报' }}
        </button>
        <button class="btn-bounce bg-stone-100 text-stone-700 font-bold py-3 rounded-2xl text-sm whitespace-nowrap" @click="stepDictationWord(1)">
          下词 ➡️
        </button>
      </div>
    </div>

    <!-- 右侧/下方：纸面自查批改卡片 -->
    <div class="bg-white border-2 border-rose-200 rounded-3xl p-3.5 sm:p-5 shadow-sm space-y-3">
      <div class="flex items-center justify-between">
        <h4 class="font-extrabold text-stone-800 text-sm">📝 纸面自查批改（点错自动入错题怪兽）</h4>
        <button
          class="text-xs font-bold bg-rose-50 text-rose-600 px-3 py-1 rounded-xl border border-rose-200 touch-hit-expand"
          @click="showAnswers = !showAnswers"
        >
          {{ showAnswers ? '🙈 隐藏答案' : '👁️ 显示答案' }}
        </button>
      </div>

      <div v-show="showAnswers" class="space-y-2 max-h-[340px] lg:max-h-[calc(100dvh-260px)] overflow-y-auto pr-1">
        <div
          v-for="(w, i) in dictationWords"
          :key="w + '-' + i"
          class="flex items-center justify-between bg-rose-50/70 border border-rose-200 px-3 py-2 rounded-2xl"
        >
          <button class="font-extrabold text-stone-800 text-base" @click="speak(w, 'zh-CN', 0.8, `dict_${w}`)">
            {{ i + 1 }}. {{ w }} 🔊
          </button>
          <div class="flex gap-1.5">
            <template v-if="!marked[w]">
              <button
                class="btn-bounce bg-emerald-100 text-emerald-700 text-xs font-extrabold px-2.5 py-1.5 rounded-xl touch-hit-expand"
                @click="markDictationWord(w, true)"
              >
                ✅ 对了
              </button>
              <button
                class="btn-bounce bg-rose-100 text-rose-700 text-xs font-extrabold px-2.5 py-1.5 rounded-xl touch-hit-expand"
                @click="markDictationWord(w, false)"
              >
                ❌ 错了
              </button>
            </template>
            <span v-else-if="marked[w] === 'right'" class="text-xs font-extrabold text-emerald-600">✅ 已掌握</span>
            <span v-else class="text-xs font-extrabold text-rose-500">👾 已入错题</span>
          </div>
        </div>
      </div>
      <div v-show="!showAnswers" class="py-10 text-center text-stone-500 text-xs font-bold">
        听写完成后，点击右上角“显示答案”逐词核对 ✅ / ❌
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onBeforeUnmount, onDeactivated } from 'vue'
import { pinyin } from 'pinyin-pro'
import { curriculum, store, gradeLabel, activeTerm, todayStr, recordStat, rewardStars, addWrongQuestion, saveProfile } from '../../store/app.js'
import { buildChineseUnits } from '../../data/curriculum.js'
import { showToast } from '../../store/ui.js'
import ScrollPillBar from '../common/ScrollPillBar.vue'
import { speak, stopSpeaking, playCorrectSound, playWrongSound, playCelebrateSound } from '../../utils/audio.js'
import { useManagedTimers } from '../../composables/useManagedTimers.js'

const { setTimeoutSafe, clearTimeoutSafe } = useManagedTimers()

const DICTATION_GROUP_SIZE = 10
const chineseUnits = computed(() => buildChineseUnits(curriculum.value, gradeLabel.value))
const selectedUnitId = ref('all')
const unitFilterOptions = computed(() => [
  { id: 'all', short: '全部' },
  ...chineseUnits.value.map((u) => ({ id: u.id, short: u.title.split('·')[0].trim() })),
])
const selectedUnit = computed(() => chineseUnits.value.find((u) => u.id === selectedUnitId.value) || null)
const currentUnitLabel = computed(() => selectedUnit.value?.title || gradeLabel.value)

const wrongSnapshot = ref([])
const dictationWrongOnly = ref(false)
const dictationMode = ref('char')
const dictationPageIdx = ref(0)
const unitWordsList = computed(() => {
  if (selectedUnit.value) return selectedUnit.value.words || []
  return [...new Set(chineseUnits.value.flatMap((u) => u.words || []))]
})
const hasDictationWords = computed(() => unitWordsList.value.length > 0)
const dictationPool = computed(() => {
  if (dictationWrongOnly.value) return wrongSnapshot.value
  if (dictationMode.value === 'word' && hasDictationWords.value) return unitWordsList.value
  if (selectedUnit.value) return selectedUnit.value.chars
  return chineseUnits.value.flatMap((u) => u.chars)
})
const dictationPages = computed(() => Math.max(1, Math.ceil(dictationPool.value.length / DICTATION_GROUP_SIZE)))
const dictationWords = computed(() => {
  const page = Math.min(dictationPageIdx.value, dictationPages.value - 1)
  return dictationPool.value.slice(page * DICTATION_GROUP_SIZE, (page + 1) * DICTATION_GROUP_SIZE)
})
const dictationIdx = ref(0)
const dictationIntervalSec = ref(5)
const dictationPlaying = ref(false)
const dictationHint = ref('')
const dictationHintMode = ref('idle')
const showAnswers = ref(false)
const marked = reactive({})
let dictationTimer = null

const dictationBadge = computed(() =>
  dictationWrongOnly.value
    ? `错词本 (${dictationPool.value.length}个)`
    : `${currentUnitLabel.value} (${dictationPool.value.length}${dictationMode.value === 'word' && hasDictationWords.value ? '词' : '字'})`,
)

const dictationProgressText = computed(() => {
  const total = dictationWords.value.length
  if (!total) return '暂无可听写内容'
  const scope = dictationWrongOnly.value ? '错词本 · ' : selectedUnit.value ? '' : `${currentUnitLabel.value} · `
  const group = dictationPages.value > 1 ? `第 ${dictationPageIdx.value + 1} 组 · ` : ''
  return `${scope}${group}第 ${Math.min(dictationIdx.value + 1, total)} / ${total} 个`
})

function resetDictationProgress() {
  stopDictationPlay()
  dictationIdx.value = 0
  Object.keys(marked).forEach((k) => delete marked[k])
}

function toggleDictationMode() {
  dictationMode.value = dictationMode.value === 'char' ? 'word' : 'char'
  dictationPageIdx.value = 0
  resetDictationProgress()
}

function selectDictationUnit(id) {
  selectedUnitId.value = id
  dictationWrongOnly.value = false
  dictationPageIdx.value = 0
  resetDictationProgress()
}

function changeDictationPage(step) {
  const next = dictationPageIdx.value + step
  if (next < 0 || next >= dictationPages.value) return
  dictationPageIdx.value = next
  resetDictationProgress()
}

function toggleDictationWrongOnly() {
  if (!dictationWrongOnly.value && (!store.profile.wrongDictationWords || !store.profile.wrongDictationWords.length)) {
    showToast('目前还没有听写错词，先正常听写吧！')
    return
  }
  dictationWrongOnly.value = !dictationWrongOnly.value
  if (dictationWrongOnly.value) wrongSnapshot.value = [...store.profile.wrongDictationWords]
  dictationPageIdx.value = 0
  resetDictationProgress()
}

function speakCurrentDictationWord() {
  const w = dictationWords.value[dictationIdx.value]
  if (!w) return
  dictationHintMode.value = 'playing'
  dictationHint.value = `正在播报第 ${dictationIdx.value + 1} 个词...`
  speak(`${w}，${w}`, 'zh-CN', 0.8, `dict_${w}`)
}

function stopDictationPlay() {
  dictationPlaying.value = false
  clearTimeoutSafe(dictationTimer)
  stopSpeaking()
}

function scheduleNextDictation() {
  clearTimeoutSafe(dictationTimer)
  dictationTimer = setTimeoutSafe(() => {
    if (!dictationPlaying.value) return
    dictationIdx.value++
    if (dictationIdx.value >= dictationWords.value.length) {
      stopDictationPlay()
      playCelebrateSound()
      dictationHintMode.value = 'done'
      dictationHint.value = '🎉 全部报完啦！'
      const scopeKey = dictationWrongOnly.value ? 'wrong' : selectedUnitId.value
      const refKey = `cn_dictation:${activeTerm.value}:${scopeKey}:${dictationMode.value}:${dictationPageIdx.value}:${todayStr()}`
      const granted = rewardStars(2, 'chinese', {
        refKey,
        reason: `听写完成：${dictationBadge.value}`,
        skillTrack: 'language',
      })
      showToast(granted ? '听写完成！奖励 +2⭐' : '听写完成！（本组今日奖励已领过）')
    } else {
      speakCurrentDictationWord()
      scheduleNextDictation()
    }
  }, dictationIntervalSec.value * 1000 + 1800)
}

function toggleDictationPlay() {
  if (!dictationWords.value.length) return
  if (dictationPlaying.value) {
    stopDictationPlay()
    return
  }
  if (dictationIdx.value >= dictationWords.value.length) dictationIdx.value = 0
  dictationPlaying.value = true
  showToast('🎧 开始报听写啦！')
  speakCurrentDictationWord()
  scheduleNextDictation()
}

function stepDictationWord(d) {
  const len = dictationWords.value.length
  if (!len) return
  dictationIdx.value = Math.max(0, Math.min(len - 1, dictationIdx.value + d))
  speakCurrentDictationWord()
  if (dictationPlaying.value) scheduleNextDictation()
}

function markDictationWord(word, isRight) {
  recordStat('chinese', isRight)
  if (isRight) {
    playCorrectSound()
    store.profile.wrongDictationWords = (store.profile.wrongDictationWords || []).filter((w) => w !== word)
    marked[word] = 'right'
    saveProfile()
  } else {
    playWrongSound()
    if (!store.profile.wrongDictationWords) store.profile.wrongDictationWords = []
    if (!store.profile.wrongDictationWords.includes(word)) store.profile.wrongDictationWords.push(word)
    const pool = [...new Set(curriculum.value.dictation || [])].filter((w) => w && w !== word)
    const distractors = pool.sort(() => Math.random() - 0.5).slice(0, 3)
    const opts = [word, ...distractors].sort(() => Math.random() - 0.5)
    let py = word
    try {
      py = pinyin(word, { toneType: 'symbol' })
    } catch {}
    addWrongQuestion({
      type: '语文听写',
      subject: 'chinese',
      prompt: `听音/看拼音“${py}”选字词`,
      audioText: word,
      answer: word,
      options: opts,
    })
    saveProfile()
    marked[word] = 'wrong'
  }
}

onDeactivated(stopDictationPlay)
onBeforeUnmount(stopDictationPlay)
</script>
