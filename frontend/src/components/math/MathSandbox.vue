<template>
  <div class="space-y-4">
    <div class="bg-white border-2 border-indigo-200 rounded-3xl p-4 flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 class="text-base font-extrabold text-indigo-900">🧰 数学自由教具箱</h3>
        <p class="text-xs text-stone-500">无计时、无打分，方便家长辅导作业时随时演示算理</p>
      </div>
      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="t in sortedTools"
          :key="t.id"
          type="button"
          class="btn-bounce px-3 py-1.5 rounded-xl text-xs font-extrabold border touch-hit-expand flex items-center gap-1"
          :class="activeTool === t.id ? 'bg-indigo-500 text-white border-indigo-500' : 'bg-indigo-50/50 text-indigo-700 border-indigo-200'"
          @click="activeTool = t.id"
        >
          <span>{{ t.label }}</span>
          <span
            v-if="t.recommended"
            class="text-[10px] px-1.5 py-0.5 rounded-full leading-none font-extrabold"
            :class="activeTool === t.id ? 'bg-white/25 text-white' : 'bg-amber-100 text-amber-800'"
          >
            推荐
          </span>
        </button>
      </div>
    </div>

    <!-- 1. 自由拨动钟表 -->
    <div v-if="activeTool === 'clock'" class="bg-white border-2 border-stone-200 rounded-3xl p-6 text-center space-y-4">
      <ClockSVG :hour="clockHour" :minute="clockMin" />
      <div class="text-2xl font-extrabold text-indigo-700 tabular-nums">
        {{ String(clockHour).padStart(2, '0') }} : {{ String(clockMin).padStart(2, '0') }}
      </div>
      <div class="flex flex-wrap justify-center gap-2">
        <button type="button" class="btn-bounce bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-xl text-xs font-bold" @click="clockHour = clockHour === 1 ? 12 : clockHour - 1">-1 时</button>
        <button type="button" class="btn-bounce bg-rose-500 text-white px-3 py-2 rounded-xl text-xs font-bold" @click="clockHour = clockHour === 12 ? 1 : clockHour + 1">+1 时</button>
        <button type="button" class="btn-bounce bg-sky-50 border border-sky-200 text-sky-700 px-3 py-2 rounded-xl text-xs font-bold" @click="clockMin = (clockMin + 55) % 60">-5 分</button>
        <button type="button" class="btn-bounce bg-sky-500 text-white px-3 py-2 rounded-xl text-xs font-bold" @click="clockMin = (clockMin + 5) % 60">+5 分</button>
        <button type="button" class="btn-bounce bg-emerald-50 border border-emerald-200 text-emerald-700 px-3 py-2 rounded-xl text-xs font-bold" @click="clockMin = (clockMin + 1) % 60">+1 分</button>
      </div>
    </div>

    <!-- 2. 位值计数器 -->
    <div v-else-if="activeTool === 'counter'" class="bg-white border-2 border-stone-200 rounded-3xl p-6 text-center space-y-3">
      <div class="text-2xl font-extrabold text-amber-700 tabular-nums">
        当前表示：{{ tens * 10 + ones }}（{{ tens }} 个十 + {{ ones }} 个一）
      </div>
      <CounterSVG :tens="tens" :ones="ones" interactive @update:tens="tens = $event" @update:ones="ones = $event" />
    </div>

    <!-- 3. 凑十法 / 分合图解 -->
    <div v-else-if="activeTool === 'bond'" class="bg-white border-2 border-stone-200 rounded-3xl p-6 text-center space-y-4">
      <div class="flex flex-wrap justify-center items-center gap-3 text-sm font-bold">
        <div class="flex items-center gap-1.5">
          <span>加数 A</span>
          <button type="button" class="btn-bounce tablet-touch-btn w-10 h-10 rounded-xl bg-stone-100 border border-stone-200 text-lg font-extrabold" @click="bondA = Math.max(1, (bondA || 1) - 1)">−</button>
          <input v-model.number="bondA" type="number" inputmode="numeric" min="1" max="9" class="w-12 h-10 border-2 border-stone-200 rounded-lg px-1 py-1 text-center" />
          <button type="button" class="btn-bounce tablet-touch-btn w-10 h-10 rounded-xl bg-indigo-100 border border-indigo-200 text-indigo-700 text-lg font-extrabold" @click="bondA = Math.min(9, (bondA || 1) + 1)">+</button>
        </div>
        <div class="flex items-center gap-1.5">
          <span>加数 B</span>
          <button type="button" class="btn-bounce tablet-touch-btn w-10 h-10 rounded-xl bg-stone-100 border border-stone-200 text-lg font-extrabold" @click="bondB = Math.max(1, (bondB || 1) - 1)">−</button>
          <input v-model.number="bondB" type="number" inputmode="numeric" min="1" max="9" class="w-12 h-10 border-2 border-stone-200 rounded-lg px-1 py-1 text-center" />
          <button type="button" class="btn-bounce tablet-touch-btn w-10 h-10 rounded-xl bg-indigo-100 border border-indigo-200 text-indigo-700 text-lg font-extrabold" @click="bondB = Math.min(9, (bondB || 1) + 1)">+</button>
        </div>
      </div>
      <NumberBondSVG
        variant="make10"
        :a="bondA"
        :b="bondB"
        :need="bondNeed"
        :rest="bondRest"
        :sum="bondA + bondB"
        :slot-values="[String(bondNeed), String(bondRest), String(bondA + bondB)]"
      />
      <div class="text-xs font-bold text-stone-500">
        凑十演示：把 {{ bondB }} 拆成 {{ bondNeed }} 和 {{ bondRest }}，先算 {{ bondA }} + {{ bondNeed }} = 10，再算 10 + {{ bondRest }} = {{ bondA + bondB }}
      </div>
    </div>

    <!-- 4. 分数墙 -->
    <div v-else-if="activeTool === 'fraction'" class="bg-white border-2 border-stone-200 rounded-3xl p-6 text-center space-y-4">
      <FractionBarSVG :bars="fractionBars" />
      <div class="text-xs font-bold text-stone-500">等值分数直观对比：1/2 = 2/4 = 3/6 = 4/8</div>
    </div>

    <!-- 5. 面积方格 -->
    <div v-else-if="activeTool === 'area'" class="bg-white border-2 border-stone-200 rounded-3xl p-4 sm:p-6 text-center space-y-3">
      <p class="text-xs font-bold text-stone-500">点击方格自由涂色，感受图形面积与周长变化</p>
      <div class="max-w-full overflow-x-auto flex justify-center">
        <AreaGridSVG :cols="8" :rows="5" :size="36" />
      </div>
    </div>

    <!-- 6. 竖式草稿板 -->
    <div v-else-if="activeTool === 'vertical'" class="bg-white border-2 border-stone-200 rounded-3xl p-6 text-center space-y-4">
      <div class="flex flex-wrap justify-center items-center gap-2 text-xs font-bold">
        <div class="flex items-center gap-1">
          <button type="button" class="btn-bounce tablet-touch-btn w-10 h-10 rounded-xl bg-stone-100 border border-stone-200 text-base font-extrabold" @click="vA = Math.max(0, (vA || 0) - 1)">−</button>
          <input v-model.number="vA" type="number" inputmode="numeric" class="w-16 h-10 border-2 border-stone-200 rounded-xl px-2 py-1.5 text-center" />
          <button type="button" class="btn-bounce tablet-touch-btn w-10 h-10 rounded-xl bg-indigo-100 border border-indigo-200 text-indigo-700 text-base font-extrabold" @click="vA = Math.min(999, (vA || 0) + 1)">+</button>
        </div>
        <select v-model="vOp" class="h-10 border-2 border-stone-200 rounded-xl px-2 py-1.5 font-extrabold">
          <option value="+">+</option>
          <option value="-">−</option>
          <option value="×">×</option>
        </select>
        <div class="flex items-center gap-1">
          <button type="button" class="btn-bounce tablet-touch-btn w-10 h-10 rounded-xl bg-stone-100 border border-stone-200 text-base font-extrabold" @click="vB = Math.max(0, (vB || 0) - 1)">−</button>
          <input v-model.number="vB" type="number" inputmode="numeric" class="w-16 h-10 border-2 border-stone-200 rounded-xl px-2 py-1.5 text-center" />
          <button type="button" class="btn-bounce tablet-touch-btn w-10 h-10 rounded-xl bg-indigo-100 border border-indigo-200 text-indigo-700 text-base font-extrabold" @click="vB = Math.min(999, (vB || 0) + 1)">+</button>
        </div>
      </div>
      <VerticalCalcBoard :a="vA" :b="vB" :op="vOp" />
      <p class="text-[11px] text-stone-400">上方圆点可点击标记进位 / 退位小圆点</p>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch, onMounted } from 'vue'
import { activeTerm } from '../../store/app.js'
import { getGradeStage } from '../../../../shared/grade-stage.mjs'
import ClockSVG from '../math-paper/ClockSVG.vue'
import CounterSVG from '../math-paper/CounterSVG.vue'
import NumberBondSVG from '../math-paper/NumberBondSVG.vue'
import FractionBarSVG from '../math-paper/FractionBarSVG.vue'
import AreaGridSVG from '../math-paper/AreaGridSVG.vue'
import VerticalCalcBoard from '../math-paper/VerticalCalcBoard.vue'

const tools = [
  { id: 'clock', label: '⏰ 钟表', stages: ['low'], lowOrder: 1, highOrder: 5 },
  { id: 'counter', label: '🧮 计数器', stages: ['low', 'mid'], lowOrder: 2, highOrder: 4 },
  { id: 'bond', label: '🔟 凑十法', stages: ['low'], lowOrder: 3, highOrder: 6 },
  { id: 'fraction', label: '🍕 分数墙', stages: ['mid', 'high'], lowOrder: 5, highOrder: 1 },
  { id: 'area', label: '📐 面积格', stages: ['mid', 'high'], lowOrder: 6, highOrder: 2 },
  { id: 'vertical', label: '📝 竖式板', stages: ['low', 'mid', 'high'], lowOrder: 4, highOrder: 3 },
]

const currentStage = computed(() => getGradeStage(activeTerm.value))
const sortedTools = computed(() => {
  const st = currentStage.value
  const orderKey = st === 'low' ? 'lowOrder' : 'highOrder'
  return tools
    .map((t) => ({ ...t, recommended: t.stages.includes(st) }))
    .sort((a, b) => {
      if (a.recommended !== b.recommended) return a.recommended ? -1 : 1
      return a[orderKey] - b[orderKey]
    })
})

const activeTool = ref('clock')

function syncDefaultTool() {
  activeTool.value = sortedTools.value[0]?.id || 'clock'
}

watch(activeTerm, () => {
  syncDefaultTool()
})

onMounted(() => {
  syncDefaultTool()
})
const clockHour = ref(9)
const clockMin = ref(15)
const tens = ref(1)
const ones = ref(4)
const bondA = ref(9)
const bondB = ref(4)
const bondNeed = computed(() => Math.max(0, 10 - bondA.value))
const bondRest = computed(() => bondB.value - bondNeed.value)
const vA = ref(38)
const vB = ref(25)
const vOp = ref('+')

const fractionBars = [
  { numerator: 1, denominator: 2, color: '#38bdf8' },
  { numerator: 2, denominator: 4, color: '#34d399' },
  { numerator: 3, denominator: 6, color: '#fbbf24' },
  { numerator: 4, denominator: 8, color: '#f472b6' },
]
</script>
