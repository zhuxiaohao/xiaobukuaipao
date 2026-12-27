<template>
  <section class="space-y-4">
    <!-- 顶部说明 + 难度分层 & 题型筛选 -->
    <div class="bg-white border-4 border-purple-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-3">
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 class="text-lg sm:text-xl font-extrabold text-purple-900">🧠 课外思维拓展（16 大题型）</h3>
          <p class="text-xs text-stone-500 mt-1">含鸡兔同笼、行程相遇、盈亏、植树方阵、逻辑推理与幻方数独 · 配图解分步解析</p>
        </div>
        <div class="flex bg-purple-50 p-1 rounded-2xl border border-purple-100 gap-1 flex-wrap">
          <button
            v-for="g in GROUPS"
            :key="g.id"
            type="button"
            class="tablet-touch-btn px-3 py-1.5 rounded-xl text-xs font-extrabold transition"
            :class="groupFilter === g.id ? 'bg-purple-500 text-white shadow-2xs' : 'text-purple-700'"
            @click="setGroup(g.id)"
          >
            {{ g.label }}
          </button>
        </div>
      </div>

      <ScrollPillBar
        :active-key="category"
        fade-from-class="from-white"
        track-class="flex gap-1.5 pb-1"
      >
        <button
          v-for="cat in visibleCategories"
          :key="cat.id"
          type="button"
          :data-pill-active="category === cat.id ? 'true' : undefined"
          class="btn-bounce tablet-touch-btn shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 whitespace-nowrap"
          :class="
            category === cat.id
              ? 'bg-purple-500 border-purple-500 text-white shadow-2xs'
              : 'bg-white border-purple-100 text-purple-800 hover:bg-purple-50'
          "
          @click="setCategory(cat.id)"
        >
          {{ cat.icon }} {{ cat.label }}
        </button>
      </ScrollPillBar>
    </div>

    <!-- 主答题区（横屏 lg+ 左右 7/5 分栏） -->
    <div v-if="q" class="bg-white border-4 border-purple-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
        <span class="bg-purple-50 text-purple-700 border border-purple-200 px-3 py-1 rounded-full">
          {{ q.tag }}
        </span>
        <span class="text-amber-600">已解对 {{ solved }} 题 · 答对 +3⭐</span>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <!-- 左栏：题干 + 可视化图示 -->
        <div class="lg:col-span-7 space-y-3 min-w-0">
          <div class="bg-purple-50/60 border-2 border-purple-100 rounded-2xl p-4 sm:p-5 text-center space-y-2.5">
            <div class="text-base sm:text-xl font-extrabold text-stone-800 leading-relaxed whitespace-pre-line">
              {{ q.prompt }}
            </div>
            <div class="flex justify-center flex-wrap gap-2">
              <button
                type="button"
                class="tablet-touch-btn text-xs font-bold text-purple-700 bg-white border border-purple-200 px-3 py-1.5 rounded-xl"
                @click="speakPrompt"
              >
                🔊 读一读题目
              </button>
              <button
                v-if="q.visual && q.visual.type !== 'magic_grid'"
                type="button"
                class="tablet-touch-btn text-xs font-bold text-amber-800 bg-amber-50 border border-amber-300 px-3 py-1.5 rounded-xl"
                @click="showHint = !showHint"
              >
                {{ showHint ? '收起画图提示' : '💡 看画图提示' }}
              </button>
            </div>
          </div>

          <!-- 可视化模型渲染 -->
          <div v-if="q.visual && (q.visual.type === 'magic_grid' || showHint || answered)" class="bg-sky-50/60 border-2 border-sky-200 rounded-2xl p-4">
            <!-- 1. 幻方 / 数独棋盘 -->
            <div v-if="q.visual.type === 'magic_grid'" class="flex flex-col items-center gap-2">
              <div class="text-xs font-extrabold text-sky-900">
                {{ q.visual.payload.size === 3 ? `幻和 = ${q.visual.payload.magicSum}` : '4×4 迷你数独' }}
              </div>
              <div
                class="grid gap-1.5 bg-sky-200/70 p-2 rounded-2xl"
                :style="{ gridTemplateColumns: `repeat(${q.visual.payload.size}, minmax(0, 1fr))` }"
              >
                <template v-for="(row, ri) in q.visual.payload.grid" :key="ri">
                  <div
                    v-for="(val, ci) in row"
                    :key="`${ri}-${ci}`"
                    class="w-12 h-12 sm:w-14 sm:h-14 rounded-xl flex items-center justify-center text-lg sm:text-xl font-extrabold border-2"
                    :class="val === '?' ? 'bg-rose-100 border-rose-400 text-rose-600' : 'bg-white border-sky-100 text-stone-800'"
                  >
                    {{ val }}
                  </div>
                </template>
              </div>
            </div>

            <!-- 2. 行程相遇/追及 SVG 线段图 -->
            <div v-else-if="q.visual.type === 'travel_line'" class="space-y-2">
              <div class="text-xs font-extrabold text-sky-900">
                {{ q.visual.payload.mode === 'meet' ? '相向相遇示意图' : '同向追及示意图' }}
              </div>
              <svg viewBox="0 0 360 80" class="w-full max-w-md mx-auto h-auto">
                <line x1="28" y1="48" x2="332" y2="48" stroke="#0284c7" stroke-width="4" stroke-linecap="round" />
                <circle cx="28" cy="48" r="7" fill="#ef4444" />
                <circle cx="332" cy="48" r="7" fill="#10b981" />
                <text x="28" y="24" text-anchor="middle" font-size="11" font-weight="bold" fill="#991b1b">{{ q.visual.payload.v1 }} km/h</text>
                <text x="332" y="24" text-anchor="middle" font-size="11" font-weight="bold" fill="#065f46">{{ q.visual.payload.v2 }} km/h</text>
                <text x="180" y="70" text-anchor="middle" font-size="11" font-weight="bold" fill="#0369a1">
                  {{ q.visual.payload.mode === 'meet' ? `总距离 ${q.visual.payload.dist} 千米（相遇）` : `相距 ${q.visual.payload.dist} 千米（同向追及）` }}
                </text>
                <path d="M 55 38 L 120 38" stroke="#ef4444" stroke-width="3" marker-end="url(#arrR)" />
                <path :d="q.visual.payload.mode === 'meet' ? 'M 305 38 L 240 38' : 'M 255 38 L 310 38'" stroke="#10b981" stroke-width="3" marker-end="url(#arrG)" />
                <defs>
                  <marker id="arrR" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="#ef4444" /></marker>
                  <marker id="arrG" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="#10b981" /></marker>
                </defs>
              </svg>
            </div>

            <!-- 3. 植树/方阵标尺图 -->
            <div v-else-if="q.visual.type === 'tree_line'" class="space-y-1.5 text-center">
              <div class="text-xs font-extrabold text-sky-900">
                {{ q.visual.payload.mode === 'square' ? `正方形方阵每边 ${q.visual.payload.side} 人` : `全长 ${q.visual.payload.length} 米 · 每隔 ${q.visual.payload.gap} 米 · 共 ${q.visual.payload.intervals} 个间隔` }}
              </div>
              <svg v-if="q.visual.payload.mode !== 'square'" viewBox="0 0 360 54" class="w-full max-w-md mx-auto h-auto">
                <line x1="24" y1="30" x2="336" y2="30" stroke="#16a34a" stroke-width="3" />
                <circle
                  v-for="i in (q.visual.payload.intervals + 1)"
                  :key="i"
                  :cx="24 + ((i - 1) * 312) / q.visual.payload.intervals"
                  cy="30"
                  r="6"
                  :fill="q.visual.payload.mode === 'none' && (i === 1 || i === q.visual.payload.intervals + 1) ? '#cbd5e1' : q.visual.payload.mode === 'ring' && i === q.visual.payload.intervals + 1 ? '#fde68a' : '#16a34a'"
                />
                <text x="180" y="48" text-anchor="middle" font-size="11" font-weight="bold" fill="#166534">
                  {{ q.visual.payload.mode === 'both' ? '两端都栽：棵数 = 间隔 + 1' : q.visual.payload.mode === 'ring' ? '环形封闭：棵数 = 间隔' : '两端不栽：棵数 = 间隔 - 1' }}
                </text>
              </svg>
              <div v-else class="text-xs font-bold text-emerald-700">四角人数会被两条边各数一次，所以公式是 4 × (边长 - 1)。</div>
            </div>

            <!-- 4. 假设法 / 盈亏对比条 -->
            <div v-else-if="q.visual.type === 'assumption_bars'" class="space-y-1.5 text-xs font-bold text-stone-700">
              <div class="text-sky-900 font-extrabold">假设法对照条</div>
              <div>假设全是{{ q.visual.payload.aName }}（{{ q.visual.payload.aIcon }} × {{ q.visual.payload.heads }}）：共 {{ q.visual.payload.assumed }} {{ q.visual.payload.legName }}</div>
              <div class="h-3 bg-sky-200 rounded-full overflow-hidden">
                <div class="h-full bg-sky-500 rounded-full" :style="{ width: Math.min(100, Math.round((q.visual.payload.assumed / Math.max(1, q.visual.payload.totalLegs)) * 100)) + '%' }"></div>
              </div>
              <div>实际共有：{{ q.visual.payload.totalLegs }} {{ q.visual.payload.legName }}（相差 {{ q.visual.payload.diff }}）</div>
            </div>

            <div v-else-if="q.visual.type === 'surplus_bars'" class="space-y-1.5 text-xs font-bold text-stone-700">
              <div class="text-sky-900 font-extrabold">盈亏分配对比（{{ q.visual.payload.mode }}）</div>
              <div>方案一：每人 {{ q.visual.payload.a }} 个，{{ q.visual.payload.mode === '双亏' ? '差' : '余' }} {{ q.visual.payload.p }} 个</div>
              <div>方案二：每人 {{ q.visual.payload.b }} 个，{{ q.visual.payload.mode === '双盈' ? '余' : '差' }} {{ q.visual.payload.q }} 个</div>
              <div class="text-emerald-700">总差额 = {{ q.visual.payload.diffTotal }}，每人分配差 = {{ q.visual.payload.d }}</div>
            </div>

            <!-- 5. 逻辑排除表（答案揭晓后展示） -->
            <div v-else-if="q.visual.type === 'logic_table' && answered" class="overflow-x-auto">
              <table class="w-full text-xs font-bold text-center border-collapse">
                <thead>
                  <tr class="bg-sky-100 text-sky-900">
                    <th class="p-1.5 border border-sky-200">人物</th>
                    <th v-for="h in q.visual.payload.headers" :key="h" class="p-1.5 border border-sky-200">{{ h }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in q.visual.payload.rows" :key="row.name" class="bg-white">
                    <td class="p-1.5 border border-sky-200">{{ row.name }}</td>
                    <td v-for="(c, ci) in row.cells" :key="ci" class="p-1.5 border border-sky-200" :class="c === '✓' ? 'text-emerald-600 font-extrabold' : 'text-stone-300'">{{ c }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div v-else-if="q.visual.type === 'logic_table'" class="text-xs font-bold text-sky-800">
              💡 小提示：试着画一张表格，把“不是”的格子打 ✗，答完后展开完整排除表！
            </div>
          </div>
        </div>

        <!-- 右栏：选项与分步解析 -->
        <div class="lg:col-span-5 space-y-3 min-w-0">
          <div class="grid grid-cols-2 gap-3">
            <button
              v-for="opt in q.options"
              :key="String(opt)"
              type="button"
              class="btn-bounce tablet-touch-btn py-4 rounded-2xl border-2 text-xl sm:text-2xl font-extrabold transition"
              :class="optionClass(opt)"
              :disabled="answered && isRight"
              @click="pickOption(opt)"
            >
              {{ opt }}
            </button>
          </div>

          <div
            v-if="answered"
            class="rounded-2xl border-2 p-4 space-y-1.5"
            :class="isRight ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'"
          >
            <div class="text-sm font-extrabold">
              {{ isRight ? `🎉 思路太棒了！答对啦${rewardHint ? `（${rewardHint}）` : ''}` : '💡 再想一想，给你一个小提示：' }}
            </div>
            <ul v-if="q.steps?.length" class="space-y-1 text-xs font-bold leading-relaxed list-disc list-inside">
              <li v-for="(st, si) in q.steps" :key="si">{{ st }}</li>
            </ul>
            <div v-else class="text-xs sm:text-sm font-bold leading-relaxed">{{ q.explain }}</div>
          </div>

          <div class="flex justify-center gap-3 pt-1">
            <button
              type="button"
              class="btn-bounce tablet-touch-btn bg-purple-500 text-white font-extrabold px-6 py-3 rounded-2xl text-sm shadow-sm w-full"
              @click="nextQuestion"
            >
              {{ isRight ? '🚀 挑战下一题' : '🎲 换一道新题' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, watch, onMounted, onDeactivated, onBeforeUnmount } from 'vue'
import { store, activeTerm, recordStat, rewardStars, addWrongQuestion } from '../store/app.js'
import { speak, stopSpeaking, playMagicMergeSound, playWrongSound } from '../utils/audio.js'
import { BRAIN_CATEGORIES, BRAIN_ADVANCED_CATS, generateBrainQuestion } from '../utils/mathBrainGen.js'
import { mathBrainGroupForTerm } from '../utils/gradeNavConfig.js'
import ScrollPillBar from './common/ScrollPillBar.vue'

const GROUPS = [
  { id: 'all', label: '全部题型' },
  { id: 'basic', label: '1-3 年级启蒙' },
  { id: 'advanced', label: '4-6 年级进阶' },
]

const groupFilter = ref('all')
const category = ref('all')
const q = ref(null)
const answered = ref(false)
const picked = ref(null)
const isRight = ref(false)
const showHint = ref(false)
const solved = ref(0)
const wrongAttempts = ref(0)
const rewardHint = ref('')

const visibleCategories = computed(() => {
  if (groupFilter.value === 'all') return BRAIN_CATEGORIES
  return BRAIN_CATEGORIES.filter((c) => c.id === 'all' || c.group === groupFilter.value)
})

function nextQuestion() {
  const isHard = groupFilter.value === 'advanced'
  let targetCat = category.value
  if (targetCat === 'all' && groupFilter.value === 'advanced') {
    targetCat = BRAIN_ADVANCED_CATS[Math.floor(Math.random() * BRAIN_ADVANCED_CATS.length)]
  } else if (targetCat === 'all' && groupFilter.value === 'basic') {
    const basics = BRAIN_CATEGORIES.filter((c) => c.group === 'basic').map((c) => c.id)
    targetCat = basics[Math.floor(Math.random() * basics.length)]
  }
  q.value = generateBrainQuestion(targetCat, isHard)
  answered.value = false
  picked.value = null
  isRight.value = false
  showHint.value = false
  wrongAttempts.value = 0
  rewardHint.value = ''
}

function setGroup(next) {
  groupFilter.value = next
  category.value = 'all'
  nextQuestion()
}

function setCategory(next) {
  category.value = next
  nextQuestion()
}

function speakPrompt() {
  if (!q.value) return
  speak(q.value.prompt.replace(/\n/g, '，'), 'zh-CN', 0.9)
}

function optionClass(opt) {
  if (!answered.value) return 'bg-purple-50 hover:bg-purple-100 border-purple-200 text-purple-900'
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
    recordStat('math', true, 'math_brain')
    if (wrongAttempts.value === 0) {
      rewardStars(3, 'math', { reason: `思维拓展：${q.value.tag}`, skillTrack: 'math' })
      rewardHint.value = '+3⭐'
    } else if (wrongAttempts.value === 1) {
      rewardStars(1, 'math', { reason: `思维拓展订正：${q.value.tag}`, skillTrack: 'math' })
      rewardHint.value = '订正成功 +1⭐'
    } else {
      rewardHint.value = '已订正（错超过1次不给星，已入错题本）'
    }
  } else {
    isRight.value = false
    wrongAttempts.value += 1
    playWrongSound()
    recordStat('math', false, 'math_brain')
    addWrongQuestion({
      type: `数学思维·${q.value.tag}`,
      subject: 'math',
      prompt: q.value.prompt.replace(/\n/g, ' '),
      answer: String(q.value.answer),
      options: q.value.options.map(String),
      ...(q.value.visual ? { visual: JSON.parse(JSON.stringify(q.value.visual)), visualSource: 'brain' } : {}),
    })
  }
}

function syncGroupForGrade() {
  groupFilter.value = mathBrainGroupForTerm(activeTerm.value)
  category.value = visibleCategories.value[0]?.id || 'all'
  nextQuestion()
}

watch(activeTerm, () => {
  syncGroupForGrade()
})

onMounted(() => {
  syncGroupForGrade()
})

onDeactivated(stopSpeaking)
onBeforeUnmount(stopSpeaking)
</script>
