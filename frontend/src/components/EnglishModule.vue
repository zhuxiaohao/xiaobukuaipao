<template>
  <section class="space-y-4">
    <div class="bg-violet-100/80 p-1.5 rounded-2xl">
      <ScrollPillBar
        :active-key="ui.sub.english"
        fade-from-class="from-violet-100"
        track-class="flex gap-1 snap-x snap-mandatory"
      >
        <button
          :data-pill-active="ui.sub.english === 'vocab' ? 'true' : undefined"
          class="flex-auto shrink-0 snap-start py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap px-2.5 md:px-2 lg:px-3"
          :class="ui.sub.english === 'vocab' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
          @click="onSwitchEnglishTab('vocab')"
        >
          📚 单词图卡
        </button>
        <button
          :data-pill-active="ui.sub.english === 'listen' ? 'true' : undefined"
          class="flex-auto shrink-0 snap-start py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap px-2.5 md:px-2 lg:px-3"
          :class="ui.sub.english === 'listen' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
          @click="onSwitchEnglishTab('listen')"
        >
          🎧 听音选图
        </button>
        <button
          :data-pill-active="ui.sub.english === 'match' ? 'true' : undefined"
          class="flex-auto shrink-0 snap-start py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap px-2.5 md:px-2 lg:px-3"
          :class="ui.sub.english === 'match' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
          @click="onSwitchEnglishTab('match')"
        >
          🎯 词义连连看
        </button>
        <button
          :data-pill-active="ui.sub.english === 'spell' ? 'true' : undefined"
          class="flex-auto shrink-0 snap-start py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap px-2.5 md:px-2 lg:px-3"
          :class="ui.sub.english === 'spell' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
          @click="onSwitchEnglishTab('spell')"
        >
          ✏️ 字母拼词
        </button>
        <button
          :data-pill-active="ui.sub.english === 'phonics' ? 'true' : undefined"
          class="flex-auto shrink-0 snap-start py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap px-2.5 md:px-2 lg:px-3"
          :class="ui.sub.english === 'phonics' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
          @click="onSwitchEnglishTab('phonics')"
        >
          🔤 自然拼读
        </button>
        <button
          :data-pill-active="ui.sub.english === 'dialog' ? 'true' : undefined"
          class="flex-auto shrink-0 snap-start py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap px-2.5 md:px-2 lg:px-3"
          :class="ui.sub.english === 'dialog' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
          @click="onSwitchEnglishTab('dialog')"
        >
          💬 日常句型
        </button>
        <button
          :data-pill-active="ui.sub.english === 'reader' ? 'true' : undefined"
          class="flex-auto shrink-0 snap-start py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap px-2.5 md:px-2 lg:px-3"
          :class="ui.sub.english === 'reader' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
          @click="onSwitchEnglishTab('reader')"
        >
          📖 分级阅读
        </button>
        <button
          :data-pill-active="ui.sub.english === 'paper' ? 'true' : undefined"
          class="flex-auto shrink-0 snap-start py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap px-2.5 md:px-2 lg:px-3"
          :class="ui.sub.english === 'paper' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
          @click="onSwitchEnglishTab('paper')"
        >
          📝 英语模拟卷
        </button>
      </ScrollPillBar>
    </div>

    <!-- 0. 单词图卡库 -->
    <EnglishVocabBank v-if="ui.sub.english === 'vocab'" />

    <!-- 1 / 3 / 4. 听音选图 / 词义连连看 / 字母拼词（独立异步分包） -->
    <EnglishWordGames v-if="isWordGameTab" :active-tab="ui.sub.english" />

    <!-- 2. 自然拼读：CVC 拼词台 + 卡片跟读 + 拼读闯关 -->
    <div v-show="ui.sub.english === 'phonics'" class="space-y-3">
      <div class="flex items-center justify-center gap-2 flex-wrap">
        <button
          type="button"
          class="btn-bounce px-4 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold border-2 touch-hit-expand"
          :class="phonicsView === 'lab' ? 'bg-indigo-500 text-white border-indigo-500' : 'bg-white text-indigo-700 border-indigo-200'"
          @click="phonicsView = 'lab'"
        >
          🧩 CVC 拼词台
        </button>
        <button
          type="button"
          class="btn-bounce px-4 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold border-2 touch-hit-expand"
          :class="phonicsView === 'cards' ? 'bg-indigo-500 text-white border-indigo-500' : 'bg-white text-indigo-700 border-indigo-200'"
          @click="phonicsView = 'cards'"
        >
          🃏 拼读卡片 ({{ phonicsCards.length }})
        </button>
        <button
          type="button"
          class="btn-bounce px-4 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold border-2 touch-hit-expand"
          :class="phonicsView === 'quiz' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-emerald-700 border-emerald-200'"
          @click="phonicsView = 'quiz'"
        >
          🎮 拼读闯关
        </button>
      </div>

      <PhonicsLab v-if="phonicsView === 'lab'" />
      <PhonicsQuiz v-else-if="phonicsView === 'quiz'" />

      <div v-show="phonicsView === 'cards'" class="space-y-3">
        <div class="flex gap-1.5 justify-center flex-wrap">
          <button
            v-for="st in phonicsStages"
            :key="st.id"
            type="button"
            class="btn-bounce px-3 py-1 rounded-full text-xs font-extrabold border-2 transition touch-hit-expand"
            :class="phonicsStage === st.id ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-indigo-700 border-indigo-200'"
            @click="selectPhonicsStage(st.id)"
          >
            {{ st.label }}
          </button>
        </div>
        <div v-if="phonicsCard" class="tablet-compact-card bg-white border-4 border-indigo-200 rounded-3xl p-5 sm:p-6 text-center shadow-sm max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6 items-center">
          <div class="space-y-3">
            <div class="text-xs font-bold text-indigo-500">点击字母听自然拼读，点击麦克风跟读对比</div>
            <div class="tablet-compact-emoji text-7xl animate-float">{{ phonicsCard.emoji }}</div>
            <div class="flex flex-wrap justify-center gap-2.5">
              <button
                class="btn-bounce tablet-touch-btn bg-gradient-to-r from-indigo-500 to-violet-500 text-white font-extrabold text-2xl px-7 py-3 rounded-2xl shadow-md tracking-widest"
                @click="playPhonicsWhole"
              >
                {{ phonicsCard.word }} 🔊
              </button>
              <button
                class="btn-bounce tablet-touch-btn font-extrabold px-4 py-3 rounded-2xl text-sm border-2"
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
                class="btn-bounce tablet-touch-btn bg-sky-50 text-sky-700 border-2 border-sky-300 font-extrabold px-4 py-3 rounded-2xl text-sm"
                @click="phonicsRec.play"
              >
                ▶️ 回放
              </button>
            </div>
            <div class="text-base font-bold text-stone-500">{{ phonicsCard.cn }}</div>
          </div>

          <div class="space-y-4">
            <div class="flex items-center justify-center gap-2 sm:gap-3 flex-wrap">
              <template v-for="(l, i) in phonicsCard.letters" :key="l + i">
                <span v-if="i > 0" class="text-lg font-bold text-stone-300">-</span>
                <button
                  class="btn-bounce tablet-touch-btn w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border-2 font-extrabold text-2xl sm:text-3xl shadow-sm"
                  :class="letterColors[i % letterColors.length]"
                  @click="playLetter(l)"
                >
                  {{ l }}
                </button>
              </template>
            </div>
            <div class="flex justify-between pt-2">
              <button
                class="btn-bounce tablet-touch-btn bg-indigo-50 text-indigo-700 font-bold px-5 py-3 rounded-2xl border-2 border-indigo-200"
                @click="changePhonicsCard(-1)"
              >
                ⬅️ 上一个
              </button>
              <span class="self-center font-bold text-stone-500 text-sm">{{ phonicsCounter }}</span>
              <button
                class="btn-bounce tablet-touch-btn bg-indigo-50 text-indigo-700 font-bold px-5 py-3 rounded-2xl border-2 border-indigo-200"
                @click="changePhonicsCard(1)"
              >
                下一个 ➡️
              </button>
            </div>
          </div>
        </div>
        <div v-else class="text-center text-sm font-bold text-stone-400 py-10">当前拼读阶段暂无卡片</div>
      </div>
    </div>

    <!-- 5. 日常情景小句型 -->
    <EnglishDialogModule v-if="ui.sub.english === 'dialog'" />

    <!-- 6. L1-L3 分级小短文阅读 -->
    <EnglishReaderModule v-if="ui.sub.english === 'reader'" />

    <!-- 7. 英语 100 分模拟卷 -->
    <SubjectPaperHall v-if="ui.sub.english === 'paper'" subject="english" />
  </section>
</template>

<script setup>
import { ref, computed, watch, defineAsyncComponent, onDeactivated, onBeforeUnmount } from 'vue'
import { activeTermMeta, curriculum } from '../store/app.js'
import { ui, switchSubTab } from '../store/ui.js'
import { speak, stopSpeaking } from '../utils/audio.js'
import { useVoiceRecorder } from '../composables/useVoiceRecorder.js'
import PhonicsLab from './PhonicsLab.vue'
import PhonicsQuiz from './PhonicsQuiz.vue'
import EnglishDialogModule from './EnglishDialogModule.vue'
import EnglishVocabBank from './EnglishVocabBank.vue'
import ScrollPillBar from './common/ScrollPillBar.vue'

const EnglishWordGames = defineAsyncComponent(() => import('./english/EnglishWordGames.vue'))
const EnglishReaderModule = defineAsyncComponent(() => import('./EnglishReaderModule.vue'))
const SubjectPaperHall = defineAsyncComponent(() => import('./papers/SubjectPaperHall.vue'))

const isWordGameTab = computed(() => ['listen', 'match', 'spell'].includes(ui.sub.english))

const phonicsView = ref('lab')
const phonicsStages = [
  { id: 'term', label: '本学期' },
  { id: 'abc', label: '26字母' },
  { id: 'cvc', label: '短元音CVC' },
  { id: 'magic_e', label: '长元音' },
  { id: 'blends', label: '字母组合' },
]
const phonicsStage = ref('term')
const phonicsBankData = ref([])
const phonicsIdx = ref(0)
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

function autoEnsurePhonicsStage() {
  if (!(curriculum.value?.phonics || []).length && phonicsStage.value === 'term') {
    const grade = Number(activeTermMeta.value?.grade) || 1
    selectPhonicsStage(grade <= 2 ? 'abc' : grade <= 4 ? 'magic_e' : 'blends')
  }
}

const phonicsCards = computed(() => (phonicsStage.value === 'term' ? (curriculum.value.phonics || []) : phonicsBankData.value.filter((c) => c.stage === phonicsStage.value)))
const phonicsCard = computed(() => (phonicsCards.value.length ? phonicsCards.value[phonicsIdx.value % phonicsCards.value.length] : null))
const phonicsCounter = computed(() => (phonicsCards.value.length ? `${(phonicsIdx.value % phonicsCards.value.length) + 1} / ${phonicsCards.value.length}` : '0 / 0'))
const phonicsRec = useVoiceRecorder('phonics')
const letterColors = [
  'bg-rose-100 border-rose-300 text-rose-700',
  'bg-amber-100 border-amber-300 text-amber-700',
  'bg-sky-100 border-sky-300 text-sky-700',
  'bg-emerald-100 border-emerald-300 text-emerald-700',
]

function playLetter(l) { speak(l, 'en-US', 0.75, `ph_${l}`) }
function playPhonicsWhole() { if (phonicsCard.value) speak(phonicsCard.value.word, 'en-US', 0.8, `en_${phonicsCard.value.word.toLowerCase()}`) }
function changePhonicsCard(step) {
  const len = phonicsCards.value.length
  if (!len) return
  phonicsIdx.value = (phonicsIdx.value + step + len) % len
  playPhonicsWhole()
}

function onSwitchEnglishTab(tab) {
  stopSpeaking()
  switchSubTab('english', tab)
}

watch(curriculum, () => { phonicsIdx.value = 0; autoEnsurePhonicsStage() })
watch(() => ui.sub.english, (tab) => { if (tab === 'phonics') autoEnsurePhonicsStage() })
onDeactivated(() => { try { stopSpeaking() } catch {} })
onBeforeUnmount(() => { try { stopSpeaking() } catch {} })
</script>
