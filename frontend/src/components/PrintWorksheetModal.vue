<template>
  <div v-if="open" class="fixed inset-0 z-[95] bg-black/50 flex items-center justify-center p-3 sm:p-5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] print:static print:bg-white print:p-0">
    <div class="bg-white rounded-3xl border-2 border-amber-200 shadow-2xl w-full max-w-4xl max-h-[92dvh] flex flex-col overflow-hidden print:max-w-none print:max-h-none print:border-0 print:shadow-none print:rounded-none">
      <!-- 顶部控制栏（打印时隐藏） -->
      <div class="no-print px-5 py-3.5 border-b border-stone-100 flex flex-wrap items-center justify-between gap-2 bg-amber-50/60">
        <div>
          <h3 class="text-base font-extrabold text-stone-800">🖨️ 混合学习印刷工坊</h3>
          <p class="text-[11px] text-stone-500">一键生成 A4 纸面练习纸，少盯屏、保留纸笔书写习惯</p>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" class="btn-bounce bg-emerald-500 text-white px-4 py-1.5 rounded-xl text-xs font-extrabold" @click="doPrint">
            🖨️ 打印当前练习纸
          </button>
          <button type="button" class="text-stone-400 hover:text-stone-700 font-bold text-xl px-2" @click="emit('close')">×</button>
        </div>
      </div>

      <!-- 类型切换与参数（打印时隐藏） -->
      <div class="no-print px-5 py-3 border-b border-stone-100 flex flex-wrap items-center gap-2 text-xs">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          class="px-3 py-1.5 rounded-xl font-extrabold border transition"
          :class="kind === tab.id ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-stone-600 border-stone-200 hover:bg-amber-50'"
          @click="kind = tab.id"
        >
          {{ tab.label }}
        </button>

        <template v-if="kind === 'hanzi'">
          <select v-model="selectedUnitIdx" class="ml-auto border border-stone-200 rounded-xl px-2.5 py-1.5 font-bold bg-white">
            <option v-for="(u, i) in chineseUnits" :key="u.id || i" :value="i">{{ u.title || `第 ${i + 1} 单元` }}</option>
          </select>
          <label class="inline-flex items-center gap-1.5 font-bold text-stone-600 cursor-pointer">
            <input v-model="showPinyinGrid" type="checkbox" class="accent-amber-500" />
            带拼音格
          </label>
        </template>

        <template v-else-if="kind === 'calc'">
          <div class="ml-auto flex items-center gap-2">
            <select v-model.number="calcRange" class="border border-stone-200 rounded-xl px-2.5 py-1.5 font-bold bg-white">
              <option :value="20">20 以内加减</option>
              <option :value="100">100 以内加减</option>
            </select>
            <button type="button" class="px-3 py-1.5 rounded-xl border border-sky-200 bg-sky-50 text-sky-700 font-bold" @click="refreshSeed">
              🔄 换一组题
            </button>
          </div>
        </template>
      </div>

      <!-- A4 打印预览区 -->
      <div class="flex-1 overflow-y-auto p-3 sm:p-6 bg-stone-50 print:bg-white print:p-0 print:overflow-visible">
        <div class="bg-white mx-auto max-w-[210mm] p-4 sm:p-8 shadow-sm border border-stone-200 print:border-0 print:shadow-none print:p-2 space-y-5">
          <!-- 抬头 -->
          <div class="border-b-2 border-stone-800 pb-3 flex flex-wrap items-end justify-between gap-2 sm:gap-4">
            <div>
              <h2 class="text-xl font-extrabold text-stone-900">{{ sheetTitle }}</h2>
              <p class="text-xs text-stone-500 mt-1">
                {{ store.profile?.nickname || '小朋友' }} · {{ gradeLabel }} · 日期：{{ today }}
              </p>
            </div>
            <div class="text-xs text-stone-600 font-mono text-right">
              <div v-if="kind === 'calc'">卷面种子：#{{ seed }}</div>
              <div>姓名：_________　得分：_____</div>
            </div>
          </div>

          <!-- 1. 田字格听写空白纸 -->
          <div v-if="kind === 'hanzi'" class="space-y-4">
            <div v-if="hanziChars.length" class="grid grid-cols-4 xs:grid-cols-5 sm:grid-cols-6 md:grid-cols-8 print:grid-cols-8 gap-2 sm:gap-3">
              <div v-for="(ch, idx) in hanziChars" :key="idx" class="flex flex-col items-center gap-1">
                <div v-if="showPinyinGrid" class="w-12 sm:w-14 h-5 border border-stone-400 border-b-0 bg-stone-50/40"></div>
                <div class="w-12 h-12 sm:w-14 sm:h-14 border-2 border-stone-600 tianzige relative flex items-center justify-center">
                  <span class="text-[10px] text-stone-400 absolute top-0.5 left-1">{{ idx + 1 }}</span>
                </div>
              </div>
            </div>
            <div v-else class="text-sm text-stone-500 py-8 text-center">当前单元暂无生字数据。</div>
            <div v-if="hanziChars.length" class="pt-4 border-t border-dashed border-stone-300 text-xs text-stone-600">
              <span class="font-bold">家长报听写参考（可折起）：</span>
              <span class="tracking-widest ml-1">{{ hanziChars.join('　') }}</span>
            </div>
          </div>

          <!-- 2. 到期错题重练卷 -->
          <div v-else-if="kind === 'wrong'" class="space-y-4">
            <div v-if="wrongItems.length" class="space-y-3">
              <div
                v-for="(q, i) in wrongItems"
                :key="q.id || i"
                class="border border-stone-300 rounded-xl p-3 flex items-center justify-between gap-4 break-inside-avoid"
              >
                <div class="text-sm font-bold text-stone-800">
                  <span class="inline-block w-6 text-stone-400">{{ i + 1 }}.</span>
                  <span class="text-[11px] bg-stone-100 px-1.5 py-0.5 rounded mr-1.5">{{ q.type || q.subject }}</span>
                  {{ q.prompt || q.q }}
                </div>
                <div class="w-28 border-b border-stone-500 h-6 shrink-0"></div>
              </div>
              <div class="pt-6 mt-6 border-t-2 border-dashed border-stone-400 break-before-page">
                <div class="text-xs font-extrabold text-stone-700 mb-2">✂️ 答案页（家长可沿虚线撕下批改）</div>
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs text-stone-700">
                  <div v-for="(q, i) in wrongItems" :key="'ans-' + i">
                    <b>{{ i + 1 }}.</b> {{ q.answer || q.a }}
                  </div>
                </div>
              </div>
            </div>
            <div v-else class="text-sm text-emerald-700 py-8 text-center font-bold">
              🎉 太棒啦！目前没有待复习错题，可以打印一份口算速算纸练练手。
            </div>
          </div>

          <!-- 3. 50 题口算速算纸 -->
          <div v-else-if="kind === 'calc'" class="space-y-4">
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-2.5 text-sm font-bold text-stone-800">
              <div v-for="(item, i) in calcQuestions" :key="i" class="flex items-center justify-between border-b border-dotted border-stone-300 pb-1">
                <span><span class="text-xs text-stone-400 mr-1">{{ i + 1 }}.</span>{{ item.text }} =</span>
                <span class="w-10 inline-block"></span>
              </div>
            </div>
            <div class="pt-4 border-t-2 border-dashed border-stone-400">
              <div class="text-[11px] font-extrabold text-stone-600 mb-1.5">参考答案（种子 #{{ seed }}）：</div>
              <div class="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-5 md:grid-cols-10 print:grid-cols-10 gap-1 text-[10px] font-mono text-stone-600">
                <span v-for="(item, i) in calcQuestions" :key="'ca-' + i">{{ i + 1 }}:{{ item.ans }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { store, curriculum, gradeLabel, todayStr } from '../store/app.js'
import { hashSeed, mulberry32, randInt } from '../../../shared/date-rng.mjs'

defineProps({
  open: { type: Boolean, default: false },
})
const emit = defineEmits(['close'])

const tabs = [
  { id: 'hanzi', label: '✍️ 田字格听写纸' },
  { id: 'wrong', label: '👾 错题重练卷' },
  { id: 'calc', label: '🔢 口算 50 题' },
]

const kind = ref('hanzi')
const today = computed(() => todayStr())
const selectedUnitIdx = ref(0)
const showPinyinGrid = ref(true)
const calcRange = ref(20)
const seed = ref(Math.floor(Math.random() * 9000) + 1000)

const chineseUnits = computed(() => curriculum.value?.chineseUnits || [])
const hanziChars = computed(() => {
  const unit = chineseUnits.value[selectedUnitIdx.value]
  if (!unit) return []
  return (unit.lessons || []).flatMap((l) => l.chars || []).slice(0, 40)
})

const wrongItems = computed(() => {
  const list = store.profile?.wrongQuestions || []
  const due = list.filter((q) => !q.review?.mastered && (!q.review?.dueDate || q.review.dueDate <= today.value))
  return (due.length ? due : list).slice(0, 20)
})

const calcQuestions = computed(() => {
  const rnd = mulberry32(hashSeed(`print-${calcRange.value}-${seed.value}`))
  const out = []
  for (let i = 0; i < 50; i++) {
    const isAdd = rnd() < 0.55
    if (isAdd) {
      const a = randInt(rnd, 1, calcRange.value - 1)
      const b = randInt(rnd, 1, calcRange.value - a)
      out.push({ text: `${a} + ${b}`, ans: a + b })
    } else {
      const a = randInt(rnd, 2, calcRange.value)
      const b = randInt(rnd, 1, a)
      out.push({ text: `${a} - ${b}`, ans: a - b })
    }
  }
  return out
})

const sheetTitle = computed(() => {
  if (kind.value === 'hanzi') {
    const u = chineseUnits.value[selectedUnitIdx.value]
    return `听写练习纸 · ${u?.title || '本单元'}`
  }
  if (kind.value === 'wrong') return '本周到期错题重练卷'
  return `${calcRange.value} 以内口算速算 50 题`
})

function refreshSeed() {
  seed.value = Math.floor(Math.random() * 9000) + 1000
}

function doPrint() {
  window.print()
}
</script>
