<template>
  <Transition name="modal-fade">
  <div v-if="open" role="dialog" aria-modal="true" aria-label="自定义组卷器" class="fixed inset-0 z-[90] bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 pb-[calc(0.75rem+env(safe-area-inset-bottom))]" @click.self="emit('close')">
    <div class="xb-modal-panel bg-white rounded-3xl border-2 border-indigo-200 shadow-2xl w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden">
      <div class="px-5 py-4 bg-indigo-50 border-b border-indigo-100 flex items-center justify-between gap-2">
        <div>
          <h3 class="text-base sm:text-lg font-extrabold text-indigo-950">🎛️ 自定义组卷器</h3>
          <p class="text-xs font-bold text-stone-500">{{ termLabel }} · 支持平板在线开考与 A4 打印双用</p>
        </div>
        <button
          type="button"
          aria-label="关闭"
          class="btn-bounce tablet-touch-btn min-w-[44px] min-h-[44px] rounded-xl text-stone-500 hover:bg-white text-xl font-bold"
          @click="emit('close')"
        >
          ×
        </button>
      </div>

      <div class="flex-1 overflow-y-auto p-5 space-y-5">
        <!-- 1. 选择学科 -->
        <div class="space-y-2">
          <div class="text-xs font-extrabold text-stone-600">1. 选择学科</div>
          <div class="grid grid-cols-3 gap-2">
            <button
              v-for="s in SUBJECTS"
              :key="s.id"
              type="button"
              class="btn-bounce tablet-touch-btn min-h-[46px] rounded-xl border-2 text-sm font-extrabold transition"
              :class="subject === s.id ? 'bg-indigo-500 text-white border-indigo-600' : 'bg-white text-stone-600 border-stone-200'"
              @click="subject = s.id"
            >
              {{ s.label }}
            </button>
          </div>
        </div>

        <!-- 2. 选择范围 -->
        <div v-if="subject === 'math'" class="space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-xs font-extrabold text-stone-600">2. 选择单元（可多选，默认全选）</span>
            <button type="button" class="tablet-touch-btn text-xs font-extrabold text-indigo-600 min-h-[44px] px-2 touch-hit-expand" @click="toggleAllMathUnits">
              {{ selectedMathUnits.length === mathUnits.length ? '清空重选' : '全选' }}
            </button>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <button
              v-for="u in mathUnits"
              :key="u.unit"
              type="button"
              class="btn-bounce tablet-touch-btn min-h-[44px] px-3 py-2 rounded-xl border-2 text-xs font-extrabold text-left truncate"
              :class="selectedMathUnits.includes(Number(u.unit)) ? 'bg-sky-50 border-sky-400 text-sky-900' : 'bg-stone-50 border-stone-200 text-stone-500'"
              @click="toggleMathUnit(Number(u.unit))"
            >
              {{ u.icon }} 第{{ u.unit }}单元 {{ u.title }}
            </button>
          </div>
        </div>

        <div v-else class="space-y-2">
          <div class="text-xs font-extrabold text-stone-600">2. 勾选大题板块</div>
          <div class="grid grid-cols-2 gap-2">
            <button
              v-for="sec in currentSections"
              :key="sec.id"
              type="button"
              class="btn-bounce tablet-touch-btn min-h-[44px] px-3 py-2 rounded-xl border-2 text-xs font-extrabold text-left"
              :class="selectedSections.includes(sec.id) ? 'bg-amber-50 border-amber-400 text-amber-900' : 'bg-stone-50 border-stone-200 text-stone-500'"
              @click="toggleSection(sec.id)"
            >
              {{ selectedSections.includes(sec.id) ? '☑️' : '⬜' }} {{ sec.label }}
            </button>
          </div>
        </div>

        <!-- 3. 难度与题量 -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="space-y-2">
            <div class="text-xs font-extrabold text-stone-600">3. 难度档位</div>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="d in DIFFICULTIES"
                :key="d"
                type="button"
                class="btn-bounce tablet-touch-btn min-h-[44px] px-3 py-2 rounded-xl border-2 text-xs font-extrabold"
                :class="difficulty === d ? 'bg-amber-400 border-amber-500 text-amber-950' : 'bg-white border-stone-200 text-stone-600'"
                @click="difficulty = d"
              >
                {{ d }}
              </button>
            </div>
          </div>

          <div class="space-y-2">
            <div class="text-xs font-extrabold text-stone-600">4. 题量与时长</div>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="c in COUNTS"
                :key="c.value"
                type="button"
                class="btn-bounce tablet-touch-btn min-h-[44px] px-3 py-2 rounded-xl border-2 text-xs font-extrabold"
                :class="count === c.value ? 'bg-emerald-500 border-emerald-600 text-white' : 'bg-white border-stone-200 text-stone-600'"
                @click="count = c.value"
              >
                {{ c.label }}
              </button>
            </div>
          </div>
        </div>

        <!-- 4. 错题混入 -->
        <label class="flex items-center gap-2.5 bg-rose-50 border-2 border-rose-100 rounded-2xl px-4 py-3 cursor-pointer">
          <input v-model="includeWrong" type="checkbox" class="w-5 h-5 accent-rose-500" />
          <span class="text-xs sm:text-sm font-extrabold text-rose-900">优先混入近期未消灭的错题（最多占 40%）</span>
        </label>
      </div>

      <!-- 双输出按钮 -->
      <div class="px-5 py-4 border-t border-stone-100 bg-stone-50 flex flex-wrap items-center justify-end gap-2.5">
        <button
          type="button"
          :disabled="building"
          class="btn-bounce tablet-touch-btn min-h-[46px] px-5 py-2.5 rounded-2xl bg-amber-500 text-white text-sm font-extrabold disabled:opacity-50"
          @click="build('print')"
        >
          🖨️ 直接打印 A4 纸质卷
        </button>
        <button
          type="button"
          :disabled="building"
          class="btn-bounce tablet-touch-btn min-h-[46px] px-5 py-2.5 rounded-2xl bg-indigo-500 text-white text-sm font-extrabold disabled:opacity-50"
          @click="build('start')"
        >
          ✍️ 立即在平板开考
        </button>
      </div>
    </div>
  </div>
  </Transition>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { store, activeTerm, activeTermMeta } from '../../store/app.js'
import { showToast } from '../../store/ui.js'
import { getMathUnitsForTerm, buildCustomMathPaper } from '../../utils/papers/mathPaperCatalog.js'
import { buildCustomChinesePaper } from '../../utils/papers/chinesePaperGen.js'
import { buildCustomEnglishPaper } from '../../utils/papers/englishPaperGen.js'
import { useDialogA11y } from '../../composables/useDialogA11y.js'

const SUBJECTS = [
  { id: 'math', label: '🧮 数学' },
  { id: 'chinese', label: '📖 语文' },
  { id: 'english', label: '🔤 英语' },
]
const CN_SECTIONS = [
  { id: 'pinyin', label: '拼音字词' },
  { id: 'fun', label: '趣味语文与成语' },
  { id: 'poem', label: '古诗默写赏析' },
  { id: 'reading', label: '短文阅读理解' },
]
const EN_SECTIONS = [
  { id: 'listening', label: '听音选词' },
  { id: 'phonics', label: '自然拼读' },
  { id: 'dialog', label: '日常情景问答' },
  { id: 'reading', label: '分级短文阅读' },
]
const DIFFICULTIES = ['基础巩固', '标准均衡', '培优冲刺']
const COUNTS = [
  { value: 10, label: '10 题（约 10 分钟）' },
  { value: 15, label: '15 题（约 15 分钟）' },
  { value: 20, label: '20 题（约 25 分钟）' },
]

const props = defineProps({
  open: { type: Boolean, default: false },
  defaultSubject: { type: String, default: 'math' },
})
const emit = defineEmits(['close', 'start', 'print'])
useDialogA11y(computed(() => props.open), () => emit('close'))

const subject = ref(props.defaultSubject || 'math')
const selectedMathUnits = ref([])
const selectedSections = ref([])
const difficulty = ref('标准均衡')
const count = ref(10)
const includeWrong = ref(true)
const building = ref(false)

const termLabel = computed(() => activeTermMeta.value?.label || '一年级上')
const mathUnits = computed(() => getMathUnitsForTerm(activeTerm.value))
const currentSections = computed(() => (subject.value === 'english' ? EN_SECTIONS : CN_SECTIONS))

function resetScope() {
  selectedMathUnits.value = mathUnits.value.map((u) => Number(u.unit))
  selectedSections.value = currentSections.value.map((s) => s.id)
}

watch(
  () => [props.open, props.defaultSubject, activeTerm.value],
  ([isOpen, defSubj]) => {
    if (!isOpen) return
    subject.value = defSubj || 'math'
    resetScope()
  },
  { immediate: true },
)

watch(subject, () => {
  selectedSections.value = currentSections.value.map((s) => s.id)
})

function toggleMathUnit(u) {
  const idx = selectedMathUnits.value.indexOf(u)
  if (idx >= 0) selectedMathUnits.value.splice(idx, 1)
  else selectedMathUnits.value.push(u)
}

function toggleAllMathUnits() {
  selectedMathUnits.value = selectedMathUnits.value.length === mathUnits.value.length
    ? []
    : mathUnits.value.map((u) => Number(u.unit))
}

function toggleSection(id) {
  const idx = selectedSections.value.indexOf(id)
  if (idx >= 0) selectedSections.value.splice(idx, 1)
  else selectedSections.value.push(id)
}

async function build(action) {
  if (subject.value === 'math' && !selectedMathUnits.value.length) {
    showToast('请至少选择一个数学单元')
    return
  }
  if (subject.value !== 'math' && !selectedSections.value.length) {
    showToast('请至少勾选一个大题板块')
    return
  }
  building.value = true
  try {
    let paper
    if (subject.value === 'math') {
      paper = buildCustomMathPaper({
        termId: activeTerm.value,
        units: selectedMathUnits.value,
        difficulty: difficulty.value,
        count: count.value,
        includeWrong: includeWrong.value,
        profile: store.profile,
      })
    } else if (subject.value === 'english') {
      paper = await buildCustomEnglishPaper({
        termId: activeTerm.value,
        sections: selectedSections.value,
        difficulty: difficulty.value,
        count: count.value,
        includeWrong: includeWrong.value,
        profile: store.profile,
      })
    } else {
      paper = await buildCustomChinesePaper({
        termId: activeTerm.value,
        sections: selectedSections.value,
        difficulty: difficulty.value,
        count: count.value,
        includeWrong: includeWrong.value,
        profile: store.profile,
      })
    }
    emit(action, paper)
  } catch (err) {
    showToast(`组卷失败：${err?.message || '请重试'}`)
  } finally {
    building.value = false
  }
}
</script>
