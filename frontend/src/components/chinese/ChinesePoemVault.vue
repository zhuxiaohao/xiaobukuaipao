<template>
  <div class="space-y-4">
    <!-- 按年级学期自由切换（盘活仓库全部 12 学期古诗） -->
    <div class="bg-orange-50/70 border-2 border-orange-200 rounded-2xl p-2">
      <ScrollPillBar
        :active-key="poemTermFilter"
        fade-from-class="from-orange-50"
        track-class="flex items-center gap-1.5"
      >
        <button
          type="button"
          :data-pill-active="poemTermFilter === 'current' ? 'true' : undefined"
          class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border touch-hit-expand"
          :class="poemTermFilter === 'current' ? 'bg-orange-500 text-white border-orange-500' : 'bg-white text-orange-700 border-orange-200'"
          @click="selectPoemTerm('current')"
        >
          本学期
        </button>
        <button
          v-for="t in ALL_POEM_TERMS"
          :key="t.id"
          type="button"
          :data-pill-active="poemTermFilter === t.id ? 'true' : undefined"
          class="btn-bounce shrink-0 px-2.5 py-1.5 rounded-xl text-xs font-bold border touch-hit-expand"
          :class="poemTermFilter === t.id ? 'bg-orange-500 text-white border-orange-500' : 'bg-white text-orange-700 border-orange-200'"
          @click="selectPoemTerm(t.id)"
        >
          {{ t.label }}
        </button>
      </ScrollPillBar>
    </div>

    <div v-if="poemLoading" class="text-center text-xs font-bold text-orange-600 py-4">古诗加载中...</div>

    <div v-else class="flex gap-2 justify-center flex-wrap">
      <button
        v-for="(p, i) in poems"
        :key="p.title"
        class="btn-bounce px-4 py-1.5 rounded-xl font-bold text-sm border-2 touch-hit-expand"
        :class="i === currentPoemIdx ? 'bg-orange-500 text-white border-orange-500' : 'bg-white text-orange-700 border-orange-200'"
        @click="selectPoem(i)"
      >
        《{{ p.title }}》
      </button>
    </div>

    <div
      v-if="poem"
      class="bg-white border-4 border-orange-200 rounded-3xl p-5 sm:p-6 shadow-sm"
      :class="poemNoteOpen || poemRetellOpen ? 'grid grid-cols-1 lg:grid-cols-2 gap-5 lg:items-start' : 'text-center'"
    >
      <div class="text-center">
      <div class="text-2xl font-extrabold text-stone-800">{{ poem.title }}</div>
      <div class="text-sm font-bold text-stone-500 mt-1 mb-4">{{ poem.author }}</div>
      <div class="space-y-2.5 sm:space-y-3 text-lg xs:text-xl md:text-2xl lg:text-3xl font-extrabold text-stone-800 leading-loose">
        <div v-for="(line, li) in poem.lines" :key="li">
          <template v-for="([ch, py], ci) in line" :key="ci">
            <span v-if="!py">{{ ch }}</span>
            <button
              v-else-if="poemBlankMode && ci % 2 === 1 && !revealed.has(li + '-' + ci)"
              class="inline-block bg-amber-100 text-amber-500 px-2 rounded-lg mx-0.5 border border-amber-300"
              @click="revealPoemChar(li, ci)"
            >
              ?
            </button>
            <ruby v-else>{{ ch }}<rt>{{ py }}</rt></ruby>
          </template>
        </div>
      </div>
      <div class="mt-6 flex flex-wrap justify-center gap-2.5">
        <button class="btn-bounce tablet-touch-btn bg-orange-500 text-white font-extrabold px-4 py-3 rounded-2xl shadow-sm text-sm" @click="readCurrentPoem">
          🔊 整首朗读
        </button>
        <button
          class="btn-bounce tablet-touch-btn font-extrabold px-4 py-3 rounded-2xl text-sm border-2"
          :class="poemBlankMode ? 'bg-orange-100 text-orange-800 border-orange-300' : 'bg-amber-100 text-amber-800 border-amber-300'"
          @click="togglePoemBlankMode"
        >
          {{ poemBlankMode ? '📖 显示全文' : '🧩 挖空背诵' }}
        </button>
        <button
          class="btn-bounce tablet-touch-btn font-extrabold px-4 py-3 rounded-2xl text-sm border-2"
          :class="poemRec.state.recording ? 'animate-pulse bg-rose-500 text-white border-rose-500' : 'bg-rose-50 text-rose-700 border-rose-300'"
          @click="poemRec.toggle"
        >
          {{ poemRec.state.recording ? '⏹️ 停止录音' : '🎙️ 跟读录音' }}
        </button>
        <button
          v-show="poemRec.state.hasUrl"
          class="btn-bounce tablet-touch-btn bg-sky-50 text-sky-700 border-2 border-sky-300 font-extrabold px-4 py-3 rounded-2xl text-sm"
          @click="poemRec.play"
        >
          ▶️ 听我读的
        </button>
        <button class="btn-bounce tablet-touch-btn bg-emerald-500 text-white font-extrabold px-4 py-3 rounded-2xl shadow-sm text-sm" @click="completePoemCheckin">
          ✅ 打卡 (+2⭐)
        </button>
      </div>

      <div class="mt-4 flex flex-wrap justify-center gap-2.5">
        <button
          class="btn-bounce tablet-touch-btn font-extrabold px-4 py-2 rounded-2xl text-sm border-2"
          :class="poemNoteOpen ? 'bg-sky-100 text-sky-800 border-sky-300' : 'bg-white text-sky-700 border-sky-200'"
          @click="poemNoteOpen = !poemNoteOpen"
        >
          {{ poemNoteOpen ? '📕 收起讲解' : '📖 看讲解' }}
        </button>
        <button
          class="btn-bounce tablet-touch-btn font-extrabold px-4 py-2 rounded-2xl text-sm border-2"
          :class="poemRetellOpen ? 'bg-rose-100 text-rose-800 border-rose-300' : 'bg-white text-rose-700 border-rose-200'"
          @click="poemRetellOpen = !poemRetellOpen"
        >
          {{ poemRetellOpen ? '🙈 收起提示' : '🗣️ 我讲给你听' }}
        </button>
      </div>
      </div>

      <div v-if="poemNoteOpen || poemRetellOpen" class="space-y-4">
      <div v-if="poemNoteOpen" class="text-left bg-sky-50/60 border-2 border-sky-100 rounded-2xl p-4 sm:p-5 space-y-3">
        <template v-if="poemNote">
          <div v-if="poemNote.translation">
            <div class="text-sm font-extrabold text-sky-800 mb-1">这首诗在说什么</div>
            <p class="text-sm text-stone-700 leading-relaxed">{{ poemNote.translation }}</p>
          </div>
          <div v-if="poemNote.notes && poemNote.notes.length">
            <div class="text-sm font-extrabold text-sky-800 mb-1">词语小注释</div>
            <div class="flex flex-wrap gap-2">
              <span
                v-for="(n, ni) in poemNote.notes"
                :key="ni"
                class="bg-white border border-sky-200 rounded-xl px-3 py-1.5 text-sm text-stone-700"
              >
                <b class="text-sky-700">{{ n.word }}</b>：{{ n.meaning }}
              </span>
            </div>
          </div>
          <div v-if="poemNote.famousLines && poemNote.famousLines.length">
            <div class="text-sm font-extrabold text-sky-800 mb-1">记住这两句</div>
            <p class="text-base font-bold text-stone-800">{{ poemNote.famousLines.join('　') }}</p>
          </div>
          <div v-if="poemNote.appreciation">
            <div class="text-sm font-extrabold text-sky-800 mb-1">好在哪里</div>
            <p class="text-sm text-stone-700 leading-relaxed">{{ poemNote.appreciation }}</p>
          </div>
          <div v-if="poemNote.background">
            <div class="text-sm font-extrabold text-sky-800 mb-1">小故事</div>
            <p class="text-sm text-stone-700 leading-relaxed">{{ poemNote.background }}</p>
          </div>
          <p class="text-xs text-stone-400 pt-1">讲解数据来源：PoeMath（Apache-2.0），由 poem-viz 整理</p>
        </template>
        <p v-else class="text-sm text-stone-500">这首诗暂时还没有讲解，先大声读几遍吧！</p>
      </div>

      <div v-if="poemRetellOpen" class="text-left bg-rose-50/60 border-2 border-rose-100 rounded-2xl p-4 sm:p-5">
        <div class="text-sm font-extrabold text-rose-800 mb-2">合上书，讲给爸爸妈妈听：</div>
        <ol class="list-decimal list-inside space-y-2 text-sm text-stone-700">
          <li v-for="(q, qi) in retellQuestions" :key="qi">{{ q }}</li>
        </ol>
        <p class="text-xs text-stone-400 mt-3">讲完再打卡，记得更牢哦</p>
      </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onDeactivated, onBeforeUnmount } from 'vue'
import { loadTermPoems } from '../../data/poems/builtin.js'
import { curriculum, activeTerm, todayStr, recordStat, rewardStars } from '../../store/app.js'
import { showToast, launchConfetti } from '../../store/ui.js'
import { speak, stopSpeaking, playCelebrateSound } from '../../utils/audio.js'
import { useVoiceRecorder } from '../../composables/useVoiceRecorder.js'
import ScrollPillBar from '../common/ScrollPillBar.vue'

const ALL_POEM_TERMS = [
  { id: 'g1_s1', label: '一上' }, { id: 'g1_s2', label: '一下' },
  { id: 'g2_s1', label: '二上' }, { id: 'g2_s2', label: '二下' },
  { id: 'g3_s1', label: '三上' }, { id: 'g3_s2', label: '三下' },
  { id: 'g4_s1', label: '四上' }, { id: 'g4_s2', label: '四下' },
  { id: 'g5_s1', label: '五上' }, { id: 'g5_s2', label: '五下' },
  { id: 'g6_s1', label: '六上' }, { id: 'g6_s2', label: '六下' },
]
const poemTermFilter = ref('current')
const extraPoems = ref([])
const poemLoading = ref(false)
const poems = computed(() => (poemTermFilter.value === 'current' ? curriculum.value.poems || [] : extraPoems.value))
const currentPoemIdx = ref(0)
const poemBlankMode = ref(false)
const revealed = ref(new Set())
const poemRec = useVoiceRecorder('poem')

async function selectPoemTerm(termId) {
  poemTermFilter.value = termId
  currentPoemIdx.value = 0
  poemBlankMode.value = false
  revealed.value = new Set()
  if (termId === 'current') {
    extraPoems.value = []
    return
  }
  poemLoading.value = true
  try {
    extraPoems.value = await loadTermPoems(termId)
  } finally {
    poemLoading.value = false
  }
}

const poem = computed(() => poems.value[currentPoemIdx.value] || poems.value[0] || null)
const poemNoteSlices = import.meta.glob('../../data/poem-notes/*.json')
const loadedNoteSlices = ref({})
const loadingSliceIds = new Set()

function normalizePoemKey(title) {
  return String(title || '').replace(/[《》（）()]/g, '').trim()
}

function activeNoteSliceId() {
  return poemTermFilter.value === 'current' ? (activeTerm.value || 'g1_s1') : poemTermFilter.value
}

function ensurePoemNotesLoaded(sliceId) {
  if (!sliceId || loadedNoteSlices.value[sliceId] || loadingSliceIds.has(sliceId)) return
  const key = `../../data/poem-notes/${sliceId}.json`
  const loader = poemNoteSlices[key]
  if (!loader) return
  loadingSliceIds.add(sliceId)
  loader()
    .then((mod) => {
      loadedNoteSlices.value = {
        ...loadedNoteSlices.value,
        [sliceId]: mod.default || mod,
      }
    })
    .catch(() => {})
    .finally(() => loadingSliceIds.delete(sliceId))
}

const poemNote = computed(() => {
  const title = poem.value?.title
  if (!title) return null
  const norm = normalizePoemKey(title)
  const sliceId = activeNoteSliceId()
  if (!loadedNoteSlices.value[sliceId]) {
    ensurePoemNotesLoaded(sliceId)
    // 也尝试扫描已加载的切片
    for (const slice of Object.values(loadedNoteSlices.value)) {
      if (slice?.[norm]) return slice[norm]
    }
    return null
  }
  const hit = loadedNoteSlices.value[sliceId]?.[norm]
  if (hit) return hit
  for (const slice of Object.values(loadedNoteSlices.value)) {
    if (slice?.[norm]) return slice[norm]
  }
  return null
})
const poemNoteOpen = ref(false)
const poemRetellOpen = ref(false)

watch(activeTerm, () => {
  if (poemTermFilter.value !== 'current') return
  stopSpeaking()
  currentPoemIdx.value = 0
  poemBlankMode.value = false
  revealed.value = new Set()
  if (poemNoteOpen.value) {
    ensurePoemNotesLoaded(activeNoteSliceId())
  }
})
const retellQuestions = [
  '这首诗写了什么？用自己的话说说看',
  '你最喜欢哪一句？为什么？',
  '诗里你看到了什么画面？',
]

function selectPoem(i) {
  currentPoemIdx.value = i
  poemBlankMode.value = false
  revealed.value = new Set()
  poemNoteOpen.value = false
  poemRetellOpen.value = false
}

function togglePoemBlankMode() {
  poemBlankMode.value = !poemBlankMode.value
  revealed.value = new Set()
}

function revealPoemChar(li, ci) {
  const next = new Set(revealed.value)
  next.add(`${li}-${ci}`)
  revealed.value = next
}

function readCurrentPoem() {
  if (!poem.value) return
  speak(poem.value.fullText, 'zh-CN', 0.78, `poem_${poem.value.title}`)
}

function completePoemCheckin() {
  const title = poem.value?.title || 'unknown'
  const refKey = `poem_checkin:${todayStr()}:${title}`
  const granted = rewardStars(2, 'chinese', { refKey, reason: `古诗打卡：${title}`, skillTrack: 'language' })
  if (granted) {
    recordStat('chinese', true, 'poem')
    playCelebrateSound()
    launchConfetti()
    showToast('🎉 古诗打卡成功！+2⭐')
  } else {
    showToast('🌟 这首诗今天已经打过卡啦，多读几遍更熟练！')
  }
}

onDeactivated(() => {
  stopSpeaking()
  poemRec.stop()
})
onBeforeUnmount(() => {
  stopSpeaking()
  poemRec.stop()
})
</script>
