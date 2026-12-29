<template>
    <!-- ==================== 1. 听音选图 ==================== -->
    <div v-show="active" class="space-y-3">
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        <div class="tablet-compact-card bg-white border-4 border-violet-200 rounded-3xl p-5 text-center shadow-sm flex flex-col justify-center">
          <div class="flex justify-between items-center gap-2 flex-wrap mb-2">
            <span class="text-xs font-bold text-violet-500">听英文选图 · {{ sourceLabel }} (+2⭐)</span>
            <div class="flex items-center gap-1.5 flex-wrap">
              <span v-if="engStreak >= 2" class="text-[11px] font-extrabold bg-amber-100 text-amber-700 border border-amber-300 px-2 py-0.5 rounded-full">
                🔥 ×{{ engStreak }}
              </span>
              <span class="text-[11px] font-bold text-stone-400">已练 {{ engPracticed }} 题</span>
            </div>
          </div>
          <div class="flex justify-center gap-2 flex-wrap mb-2">
            <button
              type="button"
              class="text-xs font-bold bg-violet-50 text-violet-700 px-3 py-1 rounded-full border border-violet-200 touch-hit-expand"
              @click="showEngCn = !showEngCn"
            >
              {{ showEngCn ? '隐藏中文提示' : '显示中文提示' }}
            </button>
            <button
              type="button"
              class="text-xs font-bold bg-indigo-50 text-indigo-700 px-3 py-1 rounded-full border border-indigo-200 touch-hit-expand"
              @click="showOptCn = !showOptCn"
            >
              {{ showOptCn ? '隐藏选项中文' : '显示选项中文' }}
            </button>
          </div>
          <button
            type="button"
            class="btn-bounce mx-auto w-20 h-20 rounded-full bg-gradient-to-br from-violet-400 to-purple-500 text-white text-3xl shadow-md flex items-center justify-center my-2 border-4 border-violet-200"
            @click="playEnglishAudio"
          >
            🔊
          </button>
          <div class="text-2xl font-extrabold text-violet-900 mt-1">{{ currentEngQ?.word || '—' }}</div>
          <div v-if="currentEngQ?.ipa" class="text-xs font-mono text-stone-400 mt-0.5">{{ currentEngQ.ipa }}</div>
          <div v-show="showEngCn" class="text-sm font-bold text-stone-500 h-5">{{ currentEngQ?.cn || '' }}</div>
          <div class="min-h-[24px] text-sm font-extrabold mt-2" :class="engFeedback.cls">{{ engFeedback.text }}</div>
          <div class="hidden sm:block text-[10px] font-bold text-stone-400 mt-1">键盘快捷键：Space 重播 · 1–4 选图</div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <button
            v-for="(opt, idx) in engOptions"
            :key="opt.word"
            type="button"
            class="relative btn-bounce tablet-touch-btn bg-white border-2 border-violet-200 rounded-3xl py-5 lg:py-6 px-2 flex flex-col items-center justify-center gap-1 shadow-sm hover:border-violet-400"
            @click="answerEnglish(opt)"
          >
            <span class="hidden sm:inline-block absolute top-2 left-2.5 text-[10px] font-mono font-bold text-stone-400">{{ idx + 1 }}</span>
            <span class="text-5xl sm:text-6xl leading-none">{{ opt.emoji || '📘' }}</span>
            <span v-if="showOptCn || opt.showCnOnOption" class="text-xs font-extrabold text-stone-600 mt-1">{{ opt.cn }}</span>
          </button>
        </div>
      </div>
    </div>

</template>

<script setup>
import { ref, reactive, onActivated, onDeactivated, onBeforeUnmount } from 'vue'
import { recordStat, rewardStars, addWrongQuestion, recordVocabReview } from '../../store/app.js'
import { pickListenQuestion } from '../../utils/englishGamePool.js'
import { speak, stopSpeaking, playCorrectSound, playWrongSound } from '../../utils/audio.js'
import { useMathKeyboard } from '../../composables/useMathKeyboard.js'
import { useManagedTimers } from '../../composables/useManagedTimers.js'

const { setTimeoutSafe, clearTimeoutSafe } = useManagedTimers()

const props = defineProps({ active: { type: Boolean, default: true }, activeTab: { type: String, default: 'listen' }, buildPoolFor: { type: Function, required: true }, fallbackPool: { type: Array, default: () => [] }, sourceLabel: { type: String, default: '本学期全部词汇' } })
// 1. 听音选图
const currentEngQ = ref(null)
const engOptions = ref([])
const engFeedback = reactive({ text: '', cls: '' })
const showEngCn = ref(false)
const showOptCn = ref(false)
const engWrongCount = ref(0)
const engLocked = ref(false)
const engStreak = ref(0)
const engPracticed = ref(0)
const recentListenWords = []
let engNextTimer = null
let engLockTimer = null

function nextEnglishQuestion() {
  clearTimeoutSafe(engNextTimer)
  clearTimeoutSafe(engLockTimer)
  engFeedback.text = ''
  engFeedback.cls = ''
  engWrongCount.value = 0
  engLocked.value = false
  const picked = pickListenQuestion(props.buildPoolFor('listen'), props.fallbackPool, recentListenWords)
  if (!picked) { currentEngQ.value = null; engOptions.value = []; return }
  currentEngQ.value = picked.target
  engOptions.value = picked.options
  recentListenWords.push(picked.target.word)
  if (recentListenWords.length > 5) recentListenWords.shift()
}
function playEnglishAudio() {
  if (currentEngQ.value) speak(currentEngQ.value.word, 'en-US', 0.85, `en_${currentEngQ.value.word.toLowerCase()}`)
}
function answerEnglish(opt) {
  if (engLocked.value || !currentEngQ.value) return
  const q = currentEngQ.value
  if (opt.word === q.word) {
    engLocked.value = true
    playCorrectSound()
    recordStat('english', true)
    recordVocabReview(q.word, true)
    engPracticed.value++
    engStreak.value++
    if (engWrongCount.value <= 1) { engFeedback.text = `🎉 Great! ${q.word} = ${q.cn} (+2⭐)`; rewardStars(2, 'english') }
    else engFeedback.text = '✅ 答对啦（错超过1次不给星，已入错题）'
    engFeedback.cls = 'text-emerald-600'
    clearTimeoutSafe(engNextTimer)
    engNextTimer = setTimeoutSafe(() => { nextEnglishQuestion(); playEnglishAudio() }, 850)
  } else {
    engWrongCount.value++
    engStreak.value = 0
    engLocked.value = true
    playWrongSound()
    recordStat('english', false)
    recordVocabReview(q.word, false)
    engFeedback.text = '💡 别急着乱点哦，再听一遍（锁定1.5秒）'
    engFeedback.cls = 'text-rose-500'
    addWrongQuestion({
      type: '英语单词',
      subject: 'english',
      prompt: `"${q.word}" 的意思是？`,
      answer: `${q.emoji} ${q.cn}`,
      options: engOptions.value.map((o) => `${o.emoji} ${o.cn}`),
      audioText: q.word,
      audioLang: 'en-US',
      audioKey: `en_${String(q.word || '').toLowerCase()}`,
    })
    clearTimeoutSafe(engLockTimer)
    engLockTimer = setTimeoutSafe(() => { engLocked.value = false }, 1500)
  }
}

// 2. 词义连连看

useMathKeyboard((e) => {
  if (!props.active || props.activeTab !== 'listen') return
  if (e.code === 'Space') { e.preventDefault(); playEnglishAudio(); return }
  const num = Number(e.key)
  if (num >= 1 && num <= 4 && engOptions.value[num - 1]) answerEnglish(engOptions.value[num - 1])
})
function cleanup() { clearTimeoutSafe(engNextTimer); clearTimeoutSafe(engLockTimer); stopSpeaking() }
onActivated(() => {
  if (!engLocked.value) return
  if (engFeedback.cls === 'text-emerald-600') nextEnglishQuestion()
  else engLocked.value = false
})
onDeactivated(() => cleanup())
onBeforeUnmount(() => cleanup())
defineExpose({ nextEnglishQuestion, playEnglishAudio, answerEnglish })
</script>
