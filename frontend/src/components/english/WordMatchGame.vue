<template>
    <!-- ==================== 2. 词义连连看 ==================== -->
    <div v-show="active" class="space-y-3">
      <div class="bg-white border-4 border-indigo-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
        <div class="flex items-center justify-between flex-wrap gap-2">
          <div>
            <div class="font-extrabold text-indigo-900">🎯 词义连连看</div>
            <div class="text-xs text-stone-500">先点左边{{ matchMode === 'audio' ? '播音按钮' : '英文' }}，再点右边对应意思，全部消完 +3⭐</div>
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            <span class="bg-stone-100 text-stone-600 px-2.5 py-1 rounded-full text-xs font-extrabold font-mono">⏱ {{ matchElapsedSec }}s</span>
            <span v-if="matchCombo >= 2" class="bg-amber-100 text-amber-700 border border-amber-300 px-2.5 py-1 rounded-full text-xs font-extrabold animate-pop">
              🔥 连击 ×{{ matchCombo }}
            </span>
            <button type="button" class="btn-bounce tablet-touch-btn bg-indigo-100 text-indigo-700 font-bold text-xs px-3.5 py-2 rounded-xl" @click="initMatchRound">
              🔄 换一组
            </button>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="flex items-center gap-1 bg-indigo-50 p-1 rounded-xl">
            <button
              v-for="sz in [4, 6, 8]"
              :key="sz"
              type="button"
              class="px-2.5 py-1 rounded-lg font-extrabold transition touch-hit-expand"
              :class="matchSize === sz ? 'bg-indigo-600 text-white' : 'text-indigo-700'"
              @click="selectMatchSize(sz)"
            >
              {{ sz }} 对{{ sz === 4 ? '（轻松）' : sz === 6 ? '（标准）' : '（挑战）' }}
            </button>
          </div>
          <div class="flex items-center gap-1 bg-indigo-50 p-1 rounded-xl">
            <button
              type="button"
              class="px-2.5 py-1 rounded-lg font-extrabold transition touch-hit-expand"
              :class="matchMode === 'word' ? 'bg-indigo-600 text-white' : 'text-indigo-700'"
              @click="matchMode = 'word'"
            >
              看词连义
            </button>
            <button
              type="button"
              class="px-2.5 py-1 rounded-lg font-extrabold transition touch-hit-expand"
              :class="matchMode === 'audio' ? 'bg-indigo-600 text-white' : 'text-indigo-700'"
              @click="matchMode = 'audio'"
            >
              🎧 听音连义
            </button>
          </div>
        </div>

        <div v-if="matchLeft.length" class="grid grid-cols-2 gap-3 lg:gap-4">
          <div :class="matchSize === 8 ? 'space-y-2' : 'space-y-2.5'">
            <button
              v-for="(item, idx) in matchLeft"
              :key="'L-' + item.word"
              type="button"
              class="btn-bounce w-full px-3 rounded-2xl border-2 font-extrabold text-sm sm:text-lg transition-[transform,background-color,border-color]"
              :class="[matchLeftClass(item), matchSize === 8 ? 'py-2 lg:py-2.5' : 'py-3.5']"
              :disabled="matchSolved.includes(item.word)"
              @click="pickMatchLeft(item)"
            >
              {{ matchMode === 'audio' && !matchSolved.includes(item.word) ? `🔊 词 ${idx + 1}` : item.word }}
            </button>
          </div>
          <div :class="matchSize === 8 ? 'space-y-2' : 'space-y-2.5'">
            <button
              v-for="item in matchRight"
              :key="'R-' + item.word"
              type="button"
              class="btn-bounce w-full px-3 rounded-2xl border-2 font-extrabold text-xs sm:text-base transition-[transform,background-color,border-color] flex items-center justify-center gap-1.5"
              :class="[matchRightClass(item), matchSize === 8 ? 'py-2 lg:py-2.5' : 'py-3.5']"
              :disabled="matchSolved.includes(item.word)"
              @click="pickMatchRight(item)"
            >
              <span class="text-xl">{{ item.emoji || '📘' }}</span>
              <span class="truncate">{{ item.cn }}</span>
            </button>
          </div>
        </div>
        <div v-else class="text-center text-sm font-bold text-stone-400 py-8">当前词源数量不足，请切换词源或添加生词后再试</div>
        <div class="min-h-[24px] text-center text-sm font-extrabold" :class="matchFeedback.cls">{{ matchFeedback.text }}</div>
      </div>
    </div>

</template>

<script setup>
import { ref, reactive, onActivated, onDeactivated, onBeforeUnmount } from 'vue'
import { recordStat, rewardStars, recordVocabReview } from '../../store/app.js'
import { pickMatchPairs } from '../../utils/englishGamePool.js'
import { launchConfetti } from '../../store/ui.js'
import { speak, stopSpeaking, playWrongSound, playComboSound, playCelebrateSound } from '../../utils/audio.js'
import { useManagedTimers } from '../../composables/useManagedTimers.js'

const { setTimeoutSafe, clearTimeoutSafe, setIntervalSafe, clearIntervalSafe } = useManagedTimers()

const props = defineProps({
  active: { type: Boolean, default: false },
  activeTab: { type: String, default: 'match' },
  buildPoolFor: { type: Function, required: true },
  fallbackPool: { type: Array, default: () => [] },
})
const matchSize = ref(4)
const matchMode = ref('word')
const matchLeft = ref([])
const matchRight = ref([])
const matchSolved = ref([])
const matchPickedLeft = ref(null)
const matchWrongRight = ref('')
const matchCombo = ref(0)
const matchElapsedSec = ref(0)
const matchFeedback = reactive({ text: '', cls: '' })
let matchTimer = null
let matchWrongTimer = null
let matchClock = null

function stopMatchClock() { clearIntervalSafe(matchClock); matchClock = null }
function startMatchClock() {
  stopMatchClock()
  matchElapsedSec.value = 0
  matchClock = setIntervalSafe(() => {
    if (props.activeTab === 'match' && matchLeft.value.length && matchSolved.value.length < matchLeft.value.length) matchElapsedSec.value++
  }, 1000)
}
function selectMatchSize(sz) { matchSize.value = sz; initMatchRound() }
function initMatchRound() {
  clearTimeoutSafe(matchTimer)
  clearTimeoutSafe(matchWrongTimer)
  stopMatchClock()
  const pool = props.buildPoolFor('match')
  const pairs = pickMatchPairs(pool.length >= 2 ? pool : props.fallbackPool, matchSize.value)
  if (pairs.length < 2) { matchLeft.value = []; matchRight.value = []; return }
  matchLeft.value = [...pairs].sort(() => Math.random() - 0.5)
  matchRight.value = [...pairs].sort(() => Math.random() - 0.5)
  matchSolved.value = []
  matchPickedLeft.value = null
  matchWrongRight.value = ''
  matchCombo.value = 0
  matchFeedback.text = ''
  matchFeedback.cls = ''
  startMatchClock()
}
function matchLeftClass(item) {
  if (matchSolved.value.includes(item.word)) return 'bg-emerald-50 border-emerald-200 text-emerald-500 opacity-60'
  if (matchPickedLeft.value?.word === item.word) return 'bg-indigo-500 border-indigo-600 text-white shadow-sm'
  return 'bg-white border-indigo-200 text-indigo-900'
}
function matchRightClass(item) {
  if (matchSolved.value.includes(item.word)) return 'bg-emerald-50 border-emerald-200 text-emerald-500 opacity-60'
  if (matchWrongRight.value === item.word) return 'bg-rose-100 border-rose-400 text-rose-700 animate-shake'
  return 'bg-amber-50/70 border-amber-200 text-stone-800'
}
function pickMatchLeft(item) { matchPickedLeft.value = item; speak(item.word, 'en-US', 0.85, `en_${item.word.toLowerCase()}`) }
function pickMatchRight(item) {
  if (!matchPickedLeft.value) { matchFeedback.text = '👆 请先点选左边的单词'; matchFeedback.cls = 'text-amber-600'; return }
  const target = matchPickedLeft.value
  if (target.word === item.word) {
    matchSolved.value.push(item.word)
    matchPickedLeft.value = null
    matchCombo.value++
    playComboSound(matchCombo.value)
    recordStat('english', true)
    recordVocabReview(target.word, true)
    if (matchSolved.value.length >= matchLeft.value.length) {
      stopMatchClock()
      const bonusText = matchElapsedSec.value <= 20 ? '⚡ 速度超快！' : ''
      rewardStars(3, 'english')
      playCelebrateSound()
      launchConfetti()
      matchFeedback.text = `🎉 全部配对成功！用时 ${matchElapsedSec.value} 秒 ${bonusText}奖励 +3⭐`
      matchFeedback.cls = 'text-emerald-600'
      matchTimer = setTimeoutSafe(() => initMatchRound(), 1500)
    } else {
      matchFeedback.text = `✅ 配对成功！(${matchSolved.value.length}/${matchLeft.value.length})`
      matchFeedback.cls = 'text-emerald-600'
    }
  } else {
    matchCombo.value = 0
    matchWrongRight.value = item.word
    playWrongSound()
    recordStat('english', false)
    recordVocabReview(target.word, false)
    matchFeedback.text = '💡 再仔细看看，这个不是它的意思哦'
    matchFeedback.cls = 'text-rose-500'
    clearTimeoutSafe(matchWrongTimer)
    matchWrongTimer = setTimeoutSafe(() => { if (matchWrongRight.value === item.word) matchWrongRight.value = '' }, 650)
  }
}

// 3. 字母拼词挑战

function resumeIfNeeded() {
  if (!matchLeft.value.length) return
  if (matchSolved.value.length >= matchLeft.value.length) initMatchRound()
  else startMatchClock()
}
onActivated(() => {
  if (props.active && props.activeTab === 'match') resumeIfNeeded()
})
onDeactivated(() => { clearTimeoutSafe(matchTimer); clearTimeoutSafe(matchWrongTimer); stopMatchClock(); stopSpeaking() })
onBeforeUnmount(() => { clearTimeoutSafe(matchTimer); clearTimeoutSafe(matchWrongTimer); stopMatchClock(); stopSpeaking() })
defineExpose({ initMatchRound, startMatchClock, stopMatchClock, hasRound: () => matchLeft.value.length > 0, resumeIfNeeded })
</script>
