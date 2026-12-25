<template>
  <section class="space-y-4">
    <div class="relative">
      <div class="flex bg-violet-100/80 p-1.5 rounded-2xl gap-1 overflow-x-auto no-scrollbar snap-x snap-mandatory pr-8 sm:pr-1.5">
        <button
          class="flex-1 min-w-[76px] sm:min-w-[92px] snap-start py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap px-2"
          :class="ui.sub.english === 'vocab' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
          @click="switchSubTab('english', 'vocab')"
        >
          📚 单词图卡
        </button>
        <button
          class="flex-1 min-w-[76px] sm:min-w-[92px] snap-start py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap px-2"
          :class="ui.sub.english === 'listen' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
          @click="switchSubTab('english', 'listen')"
        >
          🎧 听音选图
        </button>
        <button
          class="flex-1 min-w-[82px] sm:min-w-[96px] snap-start py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap px-2"
          :class="ui.sub.english === 'match' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
          @click="onSwitchEnglishTab('match')"
        >
          🎯 词义连连看
        </button>
        <button
          class="flex-1 min-w-[76px] sm:min-w-[92px] snap-start py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap px-2"
          :class="ui.sub.english === 'spell' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
          @click="onSwitchEnglishTab('spell')"
        >
          ✏️ 字母拼词
        </button>
        <button
          class="flex-1 min-w-[86px] sm:min-w-[104px] snap-start py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap px-2"
          :class="ui.sub.english === 'phonics' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
          @click="switchSubTab('english', 'phonics')"
        >
          🔤 自然拼读
        </button>
        <button
          class="flex-1 min-w-[82px] sm:min-w-[100px] snap-start py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap px-2"
          :class="ui.sub.english === 'dialog' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
          @click="switchSubTab('english', 'dialog')"
        >
          💬 日常句型
        </button>
      </div>
      <div class="pointer-events-none sm:hidden absolute right-0 top-0 bottom-0 w-8 rounded-r-2xl bg-gradient-to-l from-violet-100 via-violet-100/80 to-transparent"></div>
    </div>

    <!-- ==================== 0. 常见英语单词图卡库 ==================== -->
    <EnglishVocabBank v-if="ui.sub.english === 'vocab'" />

    <!-- ==================== 1. 听音选图（防瞎蒙锁） ==================== -->
    <div v-show="ui.sub.english === 'listen'" class="space-y-3">
      <div v-if="englishUnitOptions.length > 2" class="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <button
          v-for="u in englishUnitOptions"
          :key="u.id"
          class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2"
          :class="
            selectedEngUnitId === u.id
              ? 'bg-violet-500 text-white border-violet-500'
              : 'bg-white text-violet-700 border-violet-200'
          "
          @click="selectEnglishUnit(u.id)"
        >
          {{ u.short }}
        </button>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
      <div class="bg-white border-4 border-violet-200 rounded-3xl p-5 text-center shadow-sm">
        <div class="flex justify-between items-center mb-2">
          <span class="text-xs font-bold text-violet-500">听英文选图 · {{ currentEngUnitLabel }} (+2⭐)</span>
          <button
            class="text-xs font-bold bg-violet-50 text-violet-700 px-3 py-1 rounded-full border border-violet-200"
            @click="showEngCn = !showEngCn"
          >
            {{ showEngCn ? '隐藏中文提示' : '显示中文提示' }}
          </button>
        </div>
        <button
          class="btn-bounce mx-auto w-20 h-20 rounded-full bg-gradient-to-br from-violet-400 to-purple-500 text-white text-3xl shadow-md flex items-center justify-center my-2 border-4 border-violet-200"
          @click="playEnglishAudio"
        >
          🔊
        </button>
        <div class="text-2xl font-extrabold text-violet-900 mt-1">{{ currentEngQ?.word || '—' }}</div>
        <div v-show="showEngCn" class="text-sm font-bold text-stone-500 h-5">{{ currentEngQ?.cn || '' }}</div>
        <div class="min-h-[24px] text-sm font-extrabold mt-2" :class="engFeedback.cls">{{ engFeedback.text }}</div>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <button
          v-for="opt in engOptions"
          :key="opt.word"
          class="btn-bounce bg-white border-2 border-violet-200 rounded-3xl py-6 text-6xl shadow-sm"
          @click="answerEnglish(opt)"
        >
          {{ opt.emoji || '🔤' }}
        </button>
      </div>
      </div>
    </div>

    <!-- ==================== 2. 自然拼读：CVC 拼词积木台 + 卡片跟读 ==================== -->
    <div v-show="ui.sub.english === 'phonics'" class="space-y-3">
      <div class="flex items-center justify-center gap-2">
        <button
          type="button"
          class="btn-bounce px-4 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold border-2"
          :class="phonicsView === 'lab' ? 'bg-indigo-500 text-white border-indigo-500' : 'bg-white text-indigo-700 border-indigo-200'"
          @click="phonicsView = 'lab'"
        >
          🧩 CVC 拼词台
        </button>
        <button
          type="button"
          class="btn-bounce px-4 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold border-2"
          :class="phonicsView === 'cards' ? 'bg-indigo-500 text-white border-indigo-500' : 'bg-white text-indigo-700 border-indigo-200'"
          @click="phonicsView = 'cards'"
        >
          🃏 拼读卡片 ({{ phonicsCards.length }})
        </button>
      </div>

      <PhonicsLab v-if="phonicsView === 'lab'" />

      <div v-show="phonicsView === 'cards'" class="space-y-3">
      <div class="flex gap-1.5 justify-center flex-wrap">
        <button
          v-for="st in phonicsStages"
          :key="st.id"
          type="button"
          class="btn-bounce px-3 py-1 rounded-full text-xs font-extrabold border-2 transition"
          :class="phonicsStage === st.id ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-indigo-700 border-indigo-200'"
          @click="selectPhonicsStage(st.id)"
        >
          {{ st.label }}
        </button>
      </div>
      <div v-if="phonicsCard" class="bg-white border-4 border-indigo-200 rounded-3xl p-6 text-center shadow-sm space-y-5 max-w-xl mx-auto">
        <div class="text-xs font-bold text-indigo-500">点击字母听自然拼读，点击麦克风跟读对比</div>
        <div class="text-7xl animate-float">{{ phonicsCard.emoji }}</div>
        <div class="flex items-center justify-center gap-2 sm:gap-3 flex-wrap">
          <template v-for="(l, i) in phonicsCard.letters" :key="l + i">
            <span v-if="i > 0" class="text-lg font-bold text-stone-300">-</span>
            <button
              class="btn-bounce w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border-2 font-extrabold text-2xl sm:text-3xl shadow-sm"
              :class="letterColors[i % letterColors.length]"
              @click="playLetter(l)"
            >
              {{ l }}
            </button>
          </template>
        </div>
        <div class="flex flex-wrap justify-center gap-2.5">
          <button
            class="btn-bounce bg-gradient-to-r from-indigo-500 to-violet-500 text-white font-extrabold text-2xl px-7 py-3.5 rounded-2xl shadow-md tracking-widest"
            @click="playPhonicsWhole"
          >
            {{ phonicsCard.word }} 🔊
          </button>
          <button
            class="btn-bounce font-extrabold px-4 py-3.5 rounded-2xl text-sm border-2"
            :class="
              phonicsRec.state.recording
                ? 'animate-pulse bg-rose-500 text-white border-rose-500'
                : 'bg-rose-50 text-rose-700 border-rose-300'
            "
            @click="phonicsRec.toggle"
          >
            {{ phonicsRec.state.recording ? '⏹️ 停止录音' : '🎙️ 跟读' }}
          </button>
          <button
            v-show="phonicsRec.state.hasUrl"
            class="btn-bounce bg-sky-50 text-sky-700 border-2 border-sky-300 font-extrabold px-4 py-3.5 rounded-2xl text-sm"
            @click="phonicsRec.play"
          >
            ▶️ 回放
          </button>
        </div>
        <div class="text-base font-bold text-stone-500">{{ phonicsCard.cn }}</div>
        <div class="flex justify-between pt-2">
          <button
            class="btn-bounce bg-indigo-50 text-indigo-700 font-bold px-5 py-3 rounded-2xl border-2 border-indigo-200"
            @click="changePhonicsCard(-1)"
          >
            ⬅️ 上一个
          </button>
          <span class="self-center font-bold text-stone-500 text-sm">{{ phonicsCounter }}</span>
          <button
            class="btn-bounce bg-indigo-50 text-indigo-700 font-bold px-5 py-3 rounded-2xl border-2 border-indigo-200"
            @click="changePhonicsCard(1)"
          >
            下一个 ➡️
          </button>
        </div>
      </div>
      <div v-else class="text-center text-sm font-bold text-stone-400 py-10">本学期暂无自然拼读卡片</div>
      </div>
    </div>

    <!-- ==================== 3. 词义连连看 ==================== -->
    <div v-show="ui.sub.english === 'match'" class="space-y-3">
      <div class="bg-white border-4 border-violet-200 rounded-3xl p-5 shadow-sm space-y-4">
        <div class="flex items-center justify-between flex-wrap gap-2">
          <div>
            <div class="font-extrabold text-violet-900">🎯 词义连连看</div>
            <div class="text-xs text-stone-500">先点左边英文，再点右边对应意思，全部消完 +3⭐</div>
          </div>
          <div class="flex items-center gap-2">
            <span v-if="matchCombo >= 2" class="bg-amber-100 text-amber-700 border border-amber-300 px-2.5 py-1 rounded-full text-xs font-extrabold animate-pop">
              🔥 连击 ×{{ matchCombo }}
            </span>
            <button class="btn-bounce bg-violet-100 text-violet-700 font-bold text-xs px-3 py-1.5 rounded-xl" @click="initMatchRound">
              🔄 换一组
            </button>
          </div>
        </div>

        <div v-if="matchLeft.length" class="grid grid-cols-2 gap-3">
          <div class="space-y-2.5">
            <button
              v-for="item in matchLeft"
              :key="'L-' + item.word"
              class="btn-bounce w-full py-3.5 px-3 rounded-2xl border-2 font-extrabold text-base sm:text-lg transition-all"
              :class="matchLeftClass(item)"
              :disabled="matchSolved.includes(item.word)"
              @click="pickMatchLeft(item)"
            >
              {{ item.word }}
            </button>
          </div>
          <div class="space-y-2.5">
            <button
              v-for="item in matchRight"
              :key="'R-' + item.word"
              class="btn-bounce w-full py-3.5 px-3 rounded-2xl border-2 font-extrabold text-sm sm:text-base transition-all flex items-center justify-center gap-1.5"
              :class="matchRightClass(item)"
              :disabled="matchSolved.includes(item.word)"
              @click="pickMatchRight(item)"
            >
              <span class="text-xl">{{ item.emoji || '🌟' }}</span>
              <span>{{ item.cn }}</span>
            </button>
          </div>
        </div>
        <div v-else class="text-center text-sm font-bold text-stone-400 py-8">词库数量不足，暂无法开启连连看</div>
        <div class="min-h-[24px] text-center text-sm font-extrabold" :class="matchFeedback.cls">{{ matchFeedback.text }}</div>
      </div>
    </div>

    <!-- ==================== 4. 字母拼词挑战 ==================== -->
    <div v-show="ui.sub.english === 'spell'" class="space-y-3">
      <div v-if="spellTarget" class="bg-white border-4 border-sky-200 rounded-3xl p-5 text-center shadow-sm space-y-4 max-w-xl mx-auto">
        <div class="flex items-center justify-between text-xs font-bold text-sky-600">
          <span>✏️ 看图听音拼单词 (+3⭐)</span>
          <button class="bg-sky-50 border border-sky-200 px-3 py-1 rounded-full" @click="nextSpellWord">换一个 ↻</button>
        </div>

        <div class="text-6xl animate-float">{{ spellTarget.emoji || '🔤' }}</div>
        <div class="text-lg font-extrabold text-stone-700">{{ spellTarget.cn }}</div>
        <button
          class="btn-bounce mx-auto px-5 py-2 rounded-2xl bg-sky-100 text-sky-700 font-extrabold text-sm border border-sky-200"
          @click="playSpellAudio"
        >
          🔊 听发音
        </button>

        <!-- 拼词槽位 -->
        <div class="flex items-center justify-center gap-2 flex-wrap py-2">
          <button
            v-for="(ch, idx) in spellChars"
            :key="idx"
            type="button"
            class="w-11 h-12 sm:w-12 sm:h-14 rounded-2xl border-2 font-extrabold text-xl sm:text-2xl flex items-center justify-center transition"
            :class="spellSlots[idx] ? 'bg-sky-500 text-white border-sky-600 shadow-sm' : 'bg-sky-50 text-sky-300 border-dashed border-sky-300'"
            @click="removeSpellSlot(idx)"
          >
            {{ spellSlots[idx] ? spellSlots[idx].ch : '_' }}
          </button>
        </div>

        <!-- 候选字母池 -->
        <div class="flex items-center justify-center gap-2 flex-wrap">
          <button
            v-for="tile in spellTiles"
            :key="tile.id"
            class="btn-bounce w-12 h-12 rounded-2xl border-2 font-extrabold text-xl shadow-xs"
            :class="tile.used ? 'bg-stone-100 border-stone-200 text-stone-300' : 'bg-white border-amber-300 text-stone-800 hover:bg-amber-50'"
            :disabled="tile.used || spellLocked"
            @click="pickSpellTile(tile)"
          >
            {{ tile.ch }}
          </button>
        </div>

        <div class="flex justify-center gap-2 pt-1">
          <button class="btn-bounce px-4 py-2 rounded-xl bg-stone-100 text-stone-600 text-xs font-bold" @click="clearSpellSlots">
            清空重拼
          </button>
        </div>
        <div class="min-h-[24px] text-sm font-extrabold" :class="spellFeedback.cls">{{ spellFeedback.text }}</div>
      </div>
      <div v-else class="text-center text-sm font-bold text-stone-400 py-10">暂无可拼写的单词</div>
    </div>
    <!-- ==================== 5. 日常情景小句型 ==================== -->
    <EnglishDialogModule v-if="ui.sub.english === 'dialog'" />
  </section>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onDeactivated, onBeforeUnmount } from 'vue'
import { curriculum, recordStat, rewardStars, addWrongQuestion, recordVocabReview } from '../store/app.js'
import { buildEnglishUnits } from '../data/curriculum.js'
import { ui, switchSubTab } from '../store/ui.js'
import { speak, stopSpeaking, playCorrectSound, playComboSound, playWrongSound, playCelebrateSound } from '../utils/audio.js'
import { launchConfetti } from '../store/ui.js'
import { useVoiceRecorder } from '../composables/useVoiceRecorder.js'
import PhonicsLab from './PhonicsLab.vue'
import EnglishDialogModule from './EnglishDialogModule.vue'
import EnglishVocabBank from './EnglishVocabBank.vue'

const phonicsView = ref('lab')

// =========================================================================
// 1. 听音选图（防瞎蒙：答错锁定 1.5 秒；错超过 1 次不给星并收录错题）
// =========================================================================
const currentEngQ = ref(null)
const engOptions = ref([])
const engFeedback = reactive({ text: '', cls: '' })
const showEngCn = ref(false)
const engWrongCount = ref(0)
const engLocked = ref(false)
let engNextTimer = null

const englishUnits = computed(() => buildEnglishUnits(curriculum.value))
const englishUnitOptions = computed(() => [
  { id: 'all', short: '全部' },
  ...englishUnits.value.map((u) => ({ id: u.id, short: u.title.split('·')[0].trim() })),
])
const selectedEngUnitId = ref('all')
const selectedEngUnit = computed(() => englishUnits.value.find((u) => u.id === selectedEngUnitId.value) || null)
const currentEngUnitLabel = computed(() => selectedEngUnit.value?.title || '全部词汇')
const englishPool = computed(() =>
  selectedEngUnit.value ? selectedEngUnit.value.words : englishUnits.value.flatMap((u) => u.words),
)

function selectEnglishUnit(id) {
  selectedEngUnitId.value = id
  nextEnglishQuestion()
}

function nextEnglishQuestion() {
  engFeedback.text = ''
  engFeedback.cls = ''
  engWrongCount.value = 0
  engLocked.value = false
  const bank = englishPool.value
  if (!bank.length) {
    currentEngQ.value = null
    engOptions.value = []
    return
  }
  const q = bank[Math.floor(Math.random() * bank.length)]
  currentEngQ.value = q
  const allWords = englishUnits.value.flatMap((u) => u.words)
  const optionPool = bank.length >= 4 ? bank : allWords
  const opts = [q]
  const wanted = Math.min(4, optionPool.length)
  let guard = 0
  while (opts.length < wanted && guard++ < 200) {
    const r = optionPool[Math.floor(Math.random() * optionPool.length)]
    if (!opts.some((o) => o.word === r.word)) opts.push(r)
  }
  engOptions.value = opts.sort(() => Math.random() - 0.5)
}

function playEnglishAudio() {
  if (!currentEngQ.value) return
  speak(currentEngQ.value.word, 'en-US', 0.85, `en_${currentEngQ.value.word.toLowerCase()}`)
}

function answerEnglish(opt) {
  if (engLocked.value || !currentEngQ.value) return
  const q = currentEngQ.value
  if (opt.word === q.word) {
    playCorrectSound()
    recordStat('english', true)
    recordVocabReview(q.word, true)
    if (engWrongCount.value <= 1) {
      engFeedback.text = `🎉 Great! ${q.word} = ${q.cn} (+2⭐)`
      rewardStars(2, 'english')
    } else {
      engFeedback.text = '✅ 答对啦（错超过1次不给星，已入错题）'
    }
    engFeedback.cls = 'text-emerald-600'
    clearTimeout(engNextTimer)
    engNextTimer = setTimeout(() => {
      nextEnglishQuestion()
      playEnglishAudio()
    }, 850)
  } else {
    engWrongCount.value++
    engLocked.value = true
    playWrongSound()
    recordStat('english', false)
    recordVocabReview(q.word, false)
    engFeedback.text = '💡 别急着乱点哦，再听一遍（锁定1.5秒）'
    engFeedback.cls = 'text-rose-500'
    addWrongQuestion({
      type: '英语单词',
      prompt: `"${q.word}" 的意思是？`,
      answer: `${q.emoji} ${q.cn}`,
      options: engOptions.value.map((o) => `${o.emoji} ${o.cn}`),
    })
    setTimeout(() => {
      engLocked.value = false
    }, 1500)
  }
}

// =========================================================================
// 2. 自然拼读 + 跟读录音
// =========================================================================
const phonicsStages = [
  { id: 'term', label: '本学期' },
  { id: 'abc', label: '26字母' },
  { id: 'cvc', label: '短元音CVC' },
  { id: 'magic_e', label: '长元音' },
  { id: 'blends', label: '字母组合' },
]
const phonicsStage = ref('term')
const phonicsBankData = ref([])
let phonicsBankLoading = null

async function selectPhonicsStage(stageId) {
  phonicsStage.value = stageId
  phonicsIdx.value = 0
  if (stageId !== 'term' && !phonicsBankData.value.length) {
    if (!phonicsBankLoading) {
      phonicsBankLoading = import('../data/phonicsBank.js')
        .then((m) => { phonicsBankData.value = m.PHONICS_BANK || [] })
        .finally(() => { phonicsBankLoading = null })
    }
    await phonicsBankLoading
  }
}

const phonicsCards = computed(() => {
  if (phonicsStage.value === 'term') return curriculum.value.phonics || []
  return phonicsBankData.value.filter((c) => c.stage === phonicsStage.value)
})
const phonicsIdx = ref(0)
const phonicsCard = computed(() => {
  const cards = phonicsCards.value
  return cards.length ? cards[phonicsIdx.value % cards.length] : null
})
const phonicsCounter = computed(() => {
  const len = phonicsCards.value.length
  return len ? `${(phonicsIdx.value % len) + 1} / ${len}` : '0 / 0'
})
const phonicsRec = useVoiceRecorder('phonics')
const letterColors = [
  'bg-rose-100 border-rose-300 text-rose-700',
  'bg-amber-100 border-amber-300 text-amber-700',
  'bg-sky-100 border-sky-300 text-sky-700',
  'bg-emerald-100 border-emerald-300 text-emerald-700',
]

function playLetter(l) {
  speak(l, 'en-US', 0.75, `ph_${l}`)
}

function playPhonicsWhole() {
  const c = phonicsCard.value
  if (c) speak(c.word, 'en-US', 0.8, `en_${c.word.toLowerCase()}`)
}

function changePhonicsCard(step) {
  const len = phonicsCards.value.length
  if (!len) return
  phonicsIdx.value = (phonicsIdx.value + step + len) % len
  playPhonicsWhole()
}

// =========================================================================
// 3. 词义连连看
// =========================================================================
const matchLeft = ref([])
const matchRight = ref([])
const matchSolved = ref([])
const matchPickedLeft = ref(null)
const matchWrongRight = ref('')
const matchCombo = ref(0)
const matchFeedback = reactive({ text: '', cls: '' })
let matchTimer = null

function initMatchRound() {
  clearTimeout(matchTimer)
  const bank = englishPool.value.filter((w) => w && w.word && w.cn)
  const pool = bank.length >= 4 ? bank : englishUnits.value.flatMap((u) => u.words).filter((w) => w && w.word && w.cn)
  if (pool.length < 2) {
    matchLeft.value = []
    matchRight.value = []
    return
  }
  const picked = [...pool].sort(() => Math.random() - 0.5).slice(0, Math.min(4, pool.length))
  matchLeft.value = [...picked].sort(() => Math.random() - 0.5)
  matchRight.value = [...picked].sort(() => Math.random() - 0.5)
  matchSolved.value = []
  matchPickedLeft.value = null
  matchWrongRight.value = ''
  matchCombo.value = 0
  matchFeedback.text = ''
  matchFeedback.cls = ''
}

function matchLeftClass(item) {
  if (matchSolved.value.includes(item.word)) return 'bg-emerald-50 border-emerald-200 text-emerald-500 opacity-60'
  if (matchPickedLeft.value?.word === item.word) return 'bg-violet-500 border-violet-600 text-white shadow-sm'
  return 'bg-white border-violet-200 text-violet-900'
}

function matchRightClass(item) {
  if (matchSolved.value.includes(item.word)) return 'bg-emerald-50 border-emerald-200 text-emerald-500 opacity-60'
  if (matchWrongRight.value === item.word) return 'bg-rose-100 border-rose-400 text-rose-700 animate-shake'
  return 'bg-amber-50/70 border-amber-200 text-stone-800'
}

function pickMatchLeft(item) {
  matchPickedLeft.value = item
  speak(item.word, 'en-US', 0.85, `en_${item.word.toLowerCase()}`)
}

function pickMatchRight(item) {
  if (!matchPickedLeft.value) {
    matchFeedback.text = '👆 请先点选左边的英文单词'
    matchFeedback.cls = 'text-amber-600'
    return
  }
  const target = matchPickedLeft.value
  if (target.word === item.word) {
    matchSolved.value.push(item.word)
    matchPickedLeft.value = null
    matchCombo.value++
    playComboSound(matchCombo.value)
    recordStat('english', true)
    if (matchSolved.value.length >= matchLeft.value.length) {
      rewardStars(3, 'english')
      playCelebrateSound()
      launchConfetti()
      matchFeedback.text = '🎉 全部配对成功！奖励 +3⭐，即将开始下一组'
      matchFeedback.cls = 'text-emerald-600'
      matchTimer = setTimeout(() => initMatchRound(), 1300)
    } else {
      matchFeedback.text = `✅ 配对成功！(${matchSolved.value.length}/${matchLeft.value.length})`
      matchFeedback.cls = 'text-emerald-600'
    }
  } else {
    matchCombo.value = 0
    matchWrongRight.value = item.word
    playWrongSound()
    recordStat('english', false)
    recordVocabReview(q.word, false)
    matchFeedback.text = '💡 再仔细看看，这个不是它的意思哦'
    matchFeedback.cls = 'text-rose-500'
    setTimeout(() => {
      if (matchWrongRight.value === item.word) matchWrongRight.value = ''
    }, 650)
  }
}

// =========================================================================
// 4. 字母拼词挑战
// =========================================================================
const spellTarget = ref(null)
const spellTiles = ref([])
const spellSlots = ref([])
const spellLocked = ref(false)
const spellFeedback = reactive({ text: '', cls: '' })
let spellTimer = null

const spellChars = computed(() =>
  String(spellTarget.value?.word || '')
    .replace(/[^a-zA-Z]/g, '')
    .toLowerCase()
    .split(''),
)

function playSpellAudio() {
  if (!spellTarget.value) return
  speak(spellTarget.value.word, 'en-US', 0.85, `en_${spellTarget.value.word.toLowerCase()}`)
}

function nextSpellWord() {
  clearTimeout(spellTimer)
  spellLocked.value = false
  spellFeedback.text = ''
  spellFeedback.cls = ''
  const bank = englishPool.value.filter((w) => /^[a-zA-Z]{2,12}$/.test(String(w?.word || '').trim()))
  const pool = bank.length ? bank : englishUnits.value.flatMap((u) => u.words).filter((w) => /^[a-zA-Z]{2,12}$/.test(String(w?.word || '').trim()))
  if (!pool.length) {
    spellTarget.value = null
    spellTiles.value = []
    spellSlots.value = []
    return
  }
  const picked = pool[Math.floor(Math.random() * pool.length)]
  spellTarget.value = picked
  const letters = picked.word.trim().toLowerCase().split('')
  spellSlots.value = letters.map(() => null)
  spellTiles.value = letters
    .map((ch, idx) => ({ id: `${idx}-${ch}`, ch, used: false }))
    .sort(() => Math.random() - 0.5)
}

function pickSpellTile(tile) {
  if (spellLocked.value || tile.used) return
  const emptyIdx = spellSlots.value.findIndex((s) => s === null)
  if (emptyIdx === -1) return
  tile.used = true
  spellSlots.value[emptyIdx] = tile
  speak(tile.ch, 'en-US', 0.85, `ph_${tile.ch}`)

  if (spellSlots.value.every((s) => s !== null)) {
    const attempt = spellSlots.value.map((s) => s.ch).join('')
    const expected = spellChars.value.join('')
    if (attempt === expected) {
      spellLocked.value = true
      playCorrectSound()
      recordStat('english', true)
      recordVocabReview(spellTarget.value.word, true)
      rewardStars(3, 'english')
      spellFeedback.text = `🎉 拼对啦！${spellTarget.value.word} (+3⭐)`
      spellFeedback.cls = 'text-emerald-600'
      playSpellAudio()
      spellTimer = setTimeout(() => nextSpellWord(), 1200)
    } else {
      playWrongSound()
      recordStat('english', false)
      recordVocabReview(spellTarget.value.word, false)
      spellFeedback.text = '💡 顺序不太对哦，点一下字母可以退回重拼'
      spellFeedback.cls = 'text-rose-500'
    }
  }
}

function removeSpellSlot(idx) {
  if (spellLocked.value) return
  const tile = spellSlots.value[idx]
  if (!tile) return
  tile.used = false
  spellSlots.value[idx] = null
  spellFeedback.text = ''
}

function clearSpellSlots() {
  if (spellLocked.value) return
  spellSlots.value = spellSlots.value.map(() => null)
  spellTiles.value.forEach((t) => {
    t.used = false
  })
  spellFeedback.text = ''
}

function onSwitchEnglishTab(tab) {
  switchSubTab('english', tab)
  if (tab === 'match' && !matchLeft.value.length) initMatchRound()
  if (tab === 'spell' && !spellTarget.value) nextSpellWord()
}

// =========================================================================
// 重置
// =========================================================================
function resetAll() {
  if (selectedEngUnitId.value !== 'all' && !englishUnits.value.some((u) => u.id === selectedEngUnitId.value)) {
    selectedEngUnitId.value = 'all'
  }
  nextEnglishQuestion()
  initMatchRound()
  nextSpellWord()
  phonicsIdx.value = 0
}

watch(curriculum, () => resetAll())

onMounted(() => resetAll())

function cleanupTimersAndAudio() {
  clearTimeout(engNextTimer)
  clearTimeout(matchTimer)
  clearTimeout(spellTimer)
  try { stopSpeaking() } catch {}
}

onDeactivated(cleanupTimersAndAudio)
onBeforeUnmount(cleanupTimersAndAudio)
</script>
