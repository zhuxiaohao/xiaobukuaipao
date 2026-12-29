<template>
  <section class="space-y-4">
    <!-- ==================== 答题界面 ==================== -->
    <template v-if="phase === 'quiz' && currentQ">
      <div class="bg-white border-2 border-indigo-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0">
          <button
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] px-3 py-2 rounded-xl bg-stone-100 text-stone-700 text-xs font-extrabold shrink-0"
            @click="onBack"
          >
            ← 返回
          </button>
          <div class="min-w-0">
            <div class="font-extrabold text-indigo-950 text-sm truncate">{{ paper.title }}</div>
            <div class="text-[11px] font-bold text-stone-500">已答 {{ answeredCount }} / {{ paper.questions.length }} 题 · 满分 {{ paper.totalScore || 100 }} 分</div>
          </div>
        </div>
        <div class="flex items-center gap-1.5 flex-wrap">
          <button
            v-if="!paper.isRemote && !paper.isCustom && allowReshuffle"
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] px-3 py-2 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 text-xs font-extrabold"
            @click="emit('reshuffle')"
          >
            🎲 换一组新数字重考
          </button>
          <button
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-extrabold"
            @click="emit('print', paper)"
          >
            🖨️ 打印
          </button>
          <button
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] px-4 py-2 rounded-xl bg-emerald-500 text-white text-xs font-extrabold shadow-xs"
            @click="submitPaper"
          >
            交卷批改 ✓
          </button>
        </div>
      </div>

      <!-- 题号导航条 -->
      <ScrollPillBar
        :active-key="currentIndex"
        fade-from-class="from-[#FAF6ED]"
        track-class="flex items-center gap-1.5 pb-1"
      >
        <button
          v-for="(q, idx) in paper.questions"
          :key="q.id"
          type="button"
          :data-pill-active="currentIndex === idx ? 'true' : undefined"
          class="btn-bounce tablet-touch-btn shrink-0 min-w-[44px] h-11 rounded-xl font-extrabold text-sm border-2 transition"
          :class="
            currentIndex === idx
              ? 'bg-indigo-500 text-white border-indigo-600'
              : hasAnswer(q)
                ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                : 'bg-white text-stone-500 border-stone-200'
          "
          @click="goTo(idx)"
        >
          {{ idx + 1 }}
        </button>
      </ScrollPillBar>

      <!-- 主作答卡片（平板横屏 lg+ 阅读题左短文右答题卡） -->
      <Transition name="quiz-slide" mode="out-in">
      <div
        :key="`${currentQ.id}-${currentIndex}`"
        class="bg-white border-2 border-indigo-200 rounded-3xl p-4 sm:p-6 shadow-sm"
        :class="currentQ.passage ? 'grid grid-cols-1 lg:grid-cols-12 gap-5' : 'space-y-4'"
      >
        <!-- 短文材料（仅阅读理解或带材料模拟卷显示） -->
        <div
          v-if="currentQ.passage"
          class="lg:col-span-6 bg-amber-50/70 border-2 border-amber-200 rounded-2xl p-4 max-h-[45dvh] lg:max-h-[60dvh] overflow-y-auto space-y-2"
        >
          <div class="text-xs font-extrabold text-amber-800">📖 {{ currentQ.passageTitle || '阅读短文' }}</div>
          <p class="text-sm sm:text-base leading-relaxed text-stone-800 whitespace-pre-wrap">{{ currentQ.passage }}</p>
        </div>

        <!-- 题干与作答区 -->
        <div :class="currentQ.passage ? 'lg:col-span-6 space-y-4 min-w-0' : 'space-y-4 min-w-0'">
          <div class="flex flex-wrap items-center gap-2 text-[11px] font-extrabold">
            <span class="bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-full">{{ currentQ.section || '综合题' }}</span>
            <span class="bg-amber-50 text-amber-700 px-2.5 py-1 rounded-full">{{ currentQ.score }} 分</span>
            <span class="text-stone-500">第 {{ currentIndex + 1 }} / {{ paper.questions.length }} 题</span>
          </div>

          <div class="flex items-start gap-3">
            <button
              v-if="currentQ.audioText"
              type="button"
              class="btn-bounce tablet-touch-btn min-w-[48px] min-h-[48px] rounded-2xl bg-violet-100 border-2 border-violet-300 text-violet-800 text-xl shrink-0"
              title="播放音频"
              @click="playAudio(currentQ)"
            >
              🔊
            </button>
            <div class="flex-1 min-w-0">
              <div class="text-base sm:text-lg font-extrabold text-stone-800 leading-relaxed whitespace-pre-wrap break-words">
                {{ currentQ.prompt }}
              </div>
              <button
                v-if="currentQ.audioText"
                type="button"
                class="btn-bounce mt-2 px-3 py-1.5 min-h-[36px] rounded-xl bg-violet-50 border border-violet-200 text-violet-700 text-xs font-extrabold touch-hit-expand"
                @click="playAudio(currentQ)"
              >
                🔁 重播语音
              </button>
            </div>
          </div>

          <!-- 选择 / 判断 -->
          <div v-if="currentQ.type !== 'fill'" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              v-for="(opt, oIdx) in currentQ.options"
              :key="oIdx"
              type="button"
              class="btn-bounce tablet-touch-btn min-h-[56px] px-4 py-3 rounded-2xl border-2 text-left font-bold text-sm sm:text-base transition flex items-start gap-2"
              :class="
                answers[currentQ.id] === oIdx
                  ? 'bg-indigo-500 text-white border-indigo-600 shadow-xs'
                  : 'bg-white text-stone-800 border-stone-200 hover:border-indigo-300'
              "
              @click="pickOption(currentQ.id, oIdx)"
            >
              <span class="font-extrabold shrink-0">{{ OPTION_LETTERS[oIdx] || oIdx + 1 }}.</span>
              <span class="break-words">{{ opt }}</span>
            </button>
          </div>

          <!-- 填空题 -->
          <div v-else class="space-y-2 pt-1">
            <input
              v-model.trim="answers[currentQ.id]"
              type="text"
              placeholder="请输入你的答案"
              class="w-full min-h-[48px] border-2 border-indigo-200 rounded-2xl px-4 py-2.5 text-base font-bold outline-none focus:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-300"
            />
          </div>

          <div class="flex items-center justify-between gap-2 pt-3 border-t border-stone-100">
            <button
              type="button"
              :disabled="currentIndex === 0"
              class="btn-bounce tablet-touch-btn min-h-[44px] px-4 py-2 rounded-xl bg-stone-100 text-stone-700 text-sm font-extrabold disabled:opacity-40"
              @click="goTo(currentIndex - 1)"
            >
              ← 上一题
            </button>
            <button
              v-if="currentIndex + 1 < paper.questions.length"
              type="button"
              class="btn-bounce tablet-touch-btn min-h-[44px] px-5 py-2 rounded-xl bg-indigo-500 text-white text-sm font-extrabold"
              @click="goTo(currentIndex + 1)"
            >
              下一题 →
            </button>
            <button
              v-else
              type="button"
              class="btn-bounce tablet-touch-btn min-h-[44px] px-5 py-2 rounded-xl bg-emerald-500 text-white text-sm font-extrabold"
              @click="submitPaper"
            >
              完成并交卷 ✓
            </button>
          </div>
        </div>
      </div>
      </Transition>
    </template>

    <!-- ==================== 红笔批改报告 ==================== -->
    <template v-else-if="phase === 'result'">
      <div class="bg-white border-2 border-rose-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div class="text-xs font-extrabold text-rose-600">红笔批改报告 · {{ paper.title }}</div>
            <div class="flex items-baseline gap-3 mt-1">
              <span class="text-4xl sm:text-5xl font-extrabold text-rose-600 tabular-nums">{{ totalEarned }}</span>
              <span class="text-lg font-extrabold text-stone-500">/ {{ paper.totalScore || 100 }} 分</span>
              <span v-if="totalEarned >= 95" class="bg-amber-100 border-2 border-amber-400 text-amber-800 px-3 py-1 rounded-full text-xs font-extrabold">
                💯 满分/卓越印章
              </span>
            </div>
            <div class="text-sm font-bold text-stone-600 mt-1">
              {{ '⭐'.repeat(resultStars) }}{{ '☆'.repeat(3 - resultStars) }} · 答对 {{ correctCount }} / {{ paper.questions.length }} 题
              <span v-if="earnedStars > 0" class="text-amber-600 font-extrabold"> · +{{ earnedStars }}⭐</span>
            </div>
          </div>
          <div class="flex flex-wrap gap-2">
            <button
              v-if="wrongItems.length && !wrongImported"
              type="button"
              class="btn-bounce tablet-touch-btn min-h-[44px] px-4 py-2 rounded-xl bg-rose-500 text-white text-xs sm:text-sm font-extrabold"
              @click="importAllWrong"
            >
              📥 将全部错题收入错题怪兽（{{ wrongItems.length }}）
            </button>
            <span v-else-if="wrongImported" class="inline-flex items-center px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-extrabold">
              ✅ 已收录至错题怪兽
            </span>
            <button
              type="button"
              class="btn-bounce tablet-touch-btn min-h-[44px] px-4 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs sm:text-sm font-extrabold"
              @click="emit('print', paper)"
            >
              🖨️ 打印 A4 卷
            </button>
            <button
              type="button"
              class="btn-bounce tablet-touch-btn min-h-[44px] px-4 py-2 rounded-xl bg-stone-100 text-stone-700 text-xs sm:text-sm font-extrabold"
              @click="onBack"
            >
              返回大厅
            </button>
          </div>
        </div>

        <!-- 各大题得分条 -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-stone-100">
          <div v-for="sec in sectionBreakdown" :key="sec.title" class="bg-stone-50 rounded-2xl p-3 space-y-1.5">
            <div class="flex items-center justify-between text-xs font-extrabold">
              <span class="text-stone-700 truncate">{{ sec.title }}</span>
              <span class="text-rose-600 tabular-nums shrink-0">{{ sec.earned }} / {{ sec.total }} 分</span>
            </div>
            <div class="h-2 bg-stone-200 rounded-full overflow-hidden">
              <div
                class="h-full rounded-full transition-[width] duration-300 ease-out"
                :class="sec.earned === sec.total ? 'bg-emerald-500' : sec.earned >= sec.total * 0.6 ? 'bg-amber-500' : 'bg-rose-500'"
                :style="{ width: `${sec.total ? Math.round((sec.earned / sec.total) * 100) : 0}%` }"
              ></div>
            </div>
          </div>
        </div>
      </div>

      <!-- 逐题红笔解析 -->
      <div class="space-y-2.5">
        <div
          v-for="(item, idx) in gradedItems"
          :key="item.q.id"
          class="bg-white rounded-2xl border-2 p-4 space-y-2"
          :class="item.ok ? 'border-emerald-200' : 'border-rose-200'"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="font-extrabold text-sm text-stone-800 whitespace-pre-wrap break-words">
              <span class="mr-1.5">{{ item.ok ? '✅' : '❌' }}</span>
              <span>{{ idx + 1 }}. {{ item.q.prompt }}</span>
            </div>
            <span class="shrink-0 text-xs font-extrabold tabular-nums px-2 py-0.5 rounded-full" :class="item.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'">
              {{ item.ok ? `+${item.q.score}` : '0' }} / {{ item.q.score }} 分
            </span>
          </div>
          <div v-if="!item.ok" class="flex flex-wrap gap-2 text-xs font-bold">
            <span class="bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-1 rounded-lg">你的作答：{{ item.userText || '未作答' }}</span>
            <span class="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded-lg">参考答案：{{ item.answerText }}</span>
          </div>
          <div v-if="item.q.explain" class="text-xs font-bold text-stone-600 bg-stone-50 border border-stone-100 rounded-xl px-3 py-2 leading-relaxed">
            💡 {{ item.q.explain }}
          </div>
        </div>
      </div>
    </template>
  </section>
</template>

<script setup>
import { ref, reactive, computed, watch, onDeactivated, onBeforeUnmount } from 'vue'
import ScrollPillBar from '../common/ScrollPillBar.vue'
import { store, recordStat, rewardStars, addWrongQuestion, saveProfile } from '../../store/app.js'
import { savePaperRecord } from '../../utils/papers/paperHistory.js'
import { normalizeFill } from '../../utils/papers/fillNormalize.js'
import { speak, stopSpeaking, playClickSfx, playCelebrateSound } from '../../utils/audio.js'
import { ui, launchConfetti, showToast, showModal } from '../../store/ui.js'

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

const props = defineProps({
  paper: { type: Object, required: true },
  allowReshuffle: { type: Boolean, default: true },
})

const emit = defineEmits(['back', 'reshuffle', 'print', 'completed'])

const phase = ref('quiz')
const currentIndex = ref(0)
const answers = reactive({})
const gradedItems = ref([])
const totalEarned = ref(0)
const resultStars = ref(0)
const earnedStars = ref(0)
const wrongImported = ref(false)

watch(
  () => props.paper?.id + ':' + (props.paper?.attemptSeed || ''),
  () => {
    stopSpeaking()
    phase.value = 'quiz'
    currentIndex.value = 0
    gradedItems.value = []
    totalEarned.value = 0
    resultStars.value = 0
    earnedStars.value = 0
    wrongImported.value = false
    for (const k of Object.keys(answers)) delete answers[k]
  },
  { immediate: true },
)

const currentQ = computed(() => props.paper?.questions?.[currentIndex.value] || null)
const answeredCount = computed(() => (props.paper?.questions || []).filter((q) => hasAnswer(q)).length)
const correctCount = computed(() => gradedItems.value.filter((x) => x.ok).length)
const wrongItems = computed(() => gradedItems.value.filter((x) => !x.ok))

const sectionBreakdown = computed(() => {
  const map = new Map()
  for (const item of gradedItems.value) {
    const title = String(item.q.section || '综合题').split(' · 《')[0]
    if (!map.has(title)) map.set(title, { title, earned: 0, total: 0 })
    const entry = map.get(title)
    entry.total += Number(item.q.score) || 0
    if (item.ok) entry.earned += Number(item.q.score) || 0
  }
  return [...map.values()]
})

function hasAnswer(q) {
  const v = answers[q.id]
  if (q.type === 'fill') return typeof v === 'string' && v.trim().length > 0
  return typeof v === 'number' && v >= 0
}

function goTo(idx) {
  stopSpeaking()
  if (idx < 0 || idx >= (props.paper?.questions?.length || 0)) return
  currentIndex.value = idx
}

function pickOption(qId, oIdx) {
  playClickSfx()
  answers[qId] = oIdx
}

function playAudio(q) {
  if (!q?.audioText) return
  speak(q.audioText, q.audioLang || (props.paper?.subject === 'english' ? 'en-US' : 'zh-CN'), 0.85)
}

function onBack() {
  stopSpeaking()
  emit('back')
}

function gradeOne(q) {
  const val = answers[q.id]
  if (q.type === 'fill') {
    const raw = normalizeFill(val)
    const valid = (q.fillAnswers || []).map(normalizeFill)
    return {
      q,
      ok: Boolean(raw) && valid.includes(raw),
      userText: String(val || '').trim(),
      answerText: (q.fillAnswers || [])[0] || '',
    }
  }
  const ansIdx = Number(q.answer)
  const opts = q.options || []
  const ok = typeof val === 'number' && val === ansIdx
  return {
    q,
    ok,
    userText: typeof val === 'number' ? `${OPTION_LETTERS[val] || ''}. ${opts[val] ?? ''}` : '',
    answerText: `${OPTION_LETTERS[ansIdx] || ''}. ${opts[ansIdx] ?? ''}`,
  }
}

function submitPaper() {
  const list = props.paper?.questions || []
  const unansweredIndices = list.map((q, idx) => (hasAnswer(q) ? -1 : idx)).filter((idx) => idx >= 0)
  if (!unansweredIndices.length) {
    doSubmitPaper()
    return
  }
  const preview = unansweredIndices.slice(0, 5).map((i) => i + 1).join('、')
  showModal({
    emoji: '📝',
    title: `还有 ${unansweredIndices.length} 道题没写完哦`,
    bodyParts: [{ text: `第 ${preview} 题${unansweredIndices.length > 5 ? '等' : ''}还没有填答案，现在交卷空题会算错哦！` }],
    buttons: [
      { text: `🔍 去检查第 ${unansweredIndices[0] + 1} 题`, cls: 'bg-emerald-500 text-white', onClick: () => goTo(unansweredIndices[0]) },
      { text: '仍然交卷', cls: 'bg-amber-500 text-white', onClick: () => doSubmitPaper() },
    ],
  })
}

function doSubmitPaper() {
  if (phase.value !== 'quiz') return
  phase.value = 'result'
  stopSpeaking()
  ui.busyQuiz = false
  const items = (props.paper?.questions || []).map(gradeOne)
  gradedItems.value = items
  const earned = items.reduce((s, it) => s + (it.ok ? Number(it.q.score) || 0 : 0), 0)
  totalEarned.value = earned
  const subj = props.paper?.subject === 'english' ? 'english' : 'chinese'
  for (const it of items) recordStat(subj, it.ok)
  const saved = savePaperRecord(store.profile, props.paper.id, earned, {
    subject: props.paper.subject,
    termId: props.paper.termId,
    title: props.paper.title,
  })
  resultStars.value = saved.stars
  earnedStars.value = saved.rewardStars
  if (saved.rewardStars > 0) {
    rewardStars(saved.rewardStars, subj, {
      refKey: `subject_paper:${props.paper.id}:${props.paper.attemptSeed || 'default'}`,
      reason: `${props.paper.title} 得分 ${earned}`,
      skillTrack: subj === 'english' ? 'english' : 'language',
    })
  }
  saveProfile()
  if (earned >= 85) {
    playCelebrateSound()
    launchConfetti()
  }
  emit('completed', { paperId: props.paper.id, score: earned, stars: saved.stars })
}

function importAllWrong() {
  if (wrongImported.value || !wrongItems.value.length) return
  wrongImported.value = true
  const subj = props.paper?.subject === 'english' ? 'english' : 'chinese'
  let added = 0
  for (const item of wrongItems.value) {
    const ansIdx = Number(item.q.answer)
    addWrongQuestion({
      type: `${subj === 'english' ? '英语' : '语文'}模拟卷`,
      subject: subj,
      prompt: item.q.prompt,
      answer: item.q.type === 'fill' ? (item.q.fillAnswers?.[0] || '') : (item.q.options?.[ansIdx] || ''),
      options: item.q.options?.length ? item.q.options : undefined,
      explanation: item.q.explain || '',
      ...(item.q.visual ? { visual: JSON.parse(JSON.stringify(item.q.visual)), visualSource: 'paper' } : {}),
    })
    added++
  }
  showToast(`已将 ${added} 道错题收入错题怪兽`)
}

watch(
  () => [phase.value, answeredCount.value],
  ([p, cnt]) => {
    ui.busyQuiz = p === 'quiz' && cnt > 0
  },
  { immediate: true },
)

onDeactivated(() => {
  ui.busyQuiz = false
  stopSpeaking()
})
onBeforeUnmount(() => {
  ui.busyQuiz = false
  stopSpeaking()
})
</script>
