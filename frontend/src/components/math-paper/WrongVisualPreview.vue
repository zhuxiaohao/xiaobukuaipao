<template>
  <div v-if="hasSupportedVisual" class="bg-amber-50/50 border border-amber-100 rounded-2xl p-3 flex justify-center items-center overflow-hidden [&>svg]:max-h-56 [&>svg]:w-auto [&>svg]:max-w-full">
    <SpriteDefs />
    <component
      v-if="visual?.component && parametricVisualComponents[visual.component]"
      :is="parametricVisualComponents[visual.component]"
      :props-data="visual.props || {}"
    />
    <component
      v-else-if="visual?.component && legacyVisualComponents[visual.component]"
      :is="legacyVisualComponents[visual.component]"
      v-bind="visual.props || {}"
    />
    <SceneVisuals
      v-else-if="visual?.component"
      :component="visual.component"
      :props-data="visual.props || {}"
    />
    <div v-else-if="visual?.type === 'magic_grid' && visual.payload?.grid" class="flex flex-col items-center gap-1.5">
      <div class="text-xs font-extrabold text-sky-900">
        {{ visual.payload.size === 3 ? `幻和 = ${visual.payload.magicSum}` : '4×4 迷你数独' }}
      </div>
      <div
        class="grid gap-1 bg-sky-200/70 p-1.5 rounded-xl"
        :style="{ gridTemplateColumns: `repeat(${visual.payload.size || visual.payload.grid.length}, minmax(0, 1fr))` }"
      >
        <template v-for="(row, ri) in visual.payload.grid" :key="ri">
          <div
            v-for="(val, ci) in row"
            :key="`${ri}-${ci}`"
            class="w-10 h-10 rounded-lg flex items-center justify-center text-base font-extrabold border-2"
            :class="val === '?' ? 'bg-rose-100 border-rose-400 text-rose-600' : 'bg-white border-sky-100 text-stone-800'"
          >
            {{ val }}
          </div>
        </template>
      </div>
    </div>
    <svg v-else-if="visual?.type === 'travel_line' && visual.payload" viewBox="0 0 360 80" class="w-full max-w-sm h-auto" role="img" :aria-label="visual.payload.mode === 'meet' ? `行程相遇图：总距离 ${visual.payload.dist} 千米` : `行程追及图：相距 ${visual.payload.dist} 千米`">
      <line x1="28" y1="48" x2="332" y2="48" stroke="#0284c7" stroke-width="4" stroke-linecap="round" />
      <circle cx="28" cy="48" r="7" fill="#ef4444" />
      <circle cx="332" cy="48" r="7" fill="#10b981" />
      <text x="28" y="24" text-anchor="middle" font-size="11" font-weight="bold" fill="#991b1b">{{ visual.payload.v1 }} km/h</text>
      <text x="332" y="24" text-anchor="middle" font-size="11" font-weight="bold" fill="#065f46">{{ visual.payload.v2 }} km/h</text>
      <text x="180" y="70" text-anchor="middle" font-size="11" font-weight="bold" fill="#0369a1">
        {{ visual.payload.mode === 'meet' ? `总距离 ${visual.payload.dist} 千米（相遇）` : `相距 ${visual.payload.dist} 千米（追及）` }}
      </text>
    </svg>
    <div v-else-if="visual?.type === 'tree_line' && visual.payload" class="text-xs font-extrabold text-emerald-800">
      {{ visual.payload.mode === 'square' ? `正方形方阵每边 ${visual.payload.side} 人` : `全长 ${visual.payload.length} 米 · 每隔 ${visual.payload.gap} 米 · ${visual.payload.intervals} 个间隔` }}
    </div>
    <div v-else-if="visual?.type === 'assumption_bars' && visual.payload" class="w-full max-w-sm space-y-1.5 text-xs font-bold text-stone-700">
      <div class="text-sky-900 font-extrabold">假设法对照条</div>
      <div>假设全是{{ visual.payload.aName }}（{{ visual.payload.aIcon }} × {{ visual.payload.heads }}）：共 {{ visual.payload.assumed }} {{ visual.payload.legName }}</div>
      <div class="h-3 bg-sky-200 rounded-full overflow-hidden">
        <div class="h-full bg-sky-500 rounded-full transition-[width] duration-300 ease-out" :style="{ width: Math.min(100, Math.round((visual.payload.assumed / Math.max(1, visual.payload.totalLegs)) * 100)) + '%' }"></div>
      </div>
      <div>实际共有：{{ visual.payload.totalLegs }} {{ visual.payload.legName }}（相差 {{ visual.payload.diff }}）</div>
    </div>
    <div v-else-if="visual?.type === 'surplus_bars' && visual.payload" class="w-full max-w-sm space-y-1.5 text-xs font-bold text-stone-700">
      <div class="text-sky-900 font-extrabold">盈亏分配对比（{{ visual.payload.mode }}）</div>
      <div>方案一：每人 {{ visual.payload.a }} 个，{{ visual.payload.mode === '双亏' ? '差' : '余' }} {{ visual.payload.p }} 个</div>
      <div>方案二：每人 {{ visual.payload.b }} 个，{{ visual.payload.mode === '双盈' ? '余' : '差' }} {{ visual.payload.q }} 个</div>
      <div class="text-emerald-700">总差额 = {{ visual.payload.diffTotal }}，每人分配差 = {{ visual.payload.d }}</div>
    </div>
    <div v-else-if="visual?.type === 'logic_table' && visual.payload && revealAnswer" class="w-full overflow-x-auto">
      <table class="w-full text-xs font-bold text-center border-collapse">
        <thead>
          <tr class="bg-sky-100 text-sky-900">
            <th class="p-1.5 border border-sky-200">人物</th>
            <th v-for="h in visual.payload.headers" :key="h" class="p-1.5 border border-sky-200">{{ h }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in visual.payload.rows" :key="row.name" class="bg-white">
            <td class="p-1.5 border border-sky-200">{{ row.name }}</td>
            <td v-for="(c, ci) in row.cells" :key="ci" class="p-1.5 border border-sky-200" :class="c === '✓' ? 'text-emerald-600 font-extrabold' : 'text-stone-500'">{{ c }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-else-if="visual?.type === 'logic_table' && visual.payload" class="w-full text-xs font-bold text-sky-800 space-y-1.5">
      <div>💡 人物与属性排除框架（作答后可对照答案）：</div>
      <div class="flex flex-wrap gap-1.5">
        <span v-for="h in visual.payload.headers" :key="h" class="px-2 py-0.5 rounded-lg bg-white border border-sky-200 text-sky-700">{{ h }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import SpriteDefs from './SpriteDefs.vue'
import SceneVisuals from './SceneVisuals.vue'
import { parametricVisualComponents, legacyVisualComponents } from './visualRegistry.js'

const SUPPORTED_TYPES = new Set(['magic_grid', 'travel_line', 'tree_line', 'assumption_bars', 'surplus_bars', 'logic_table'])

const props = defineProps({
  visual: { type: Object, required: true },
  revealAnswer: { type: Boolean, default: false },
})

const hasSupportedVisual = computed(() => {
  const v = props.visual
  if (!v || typeof v !== 'object') return false
  if (v.component) return true
  if (SUPPORTED_TYPES.has(v.type) && v.payload && typeof v.payload === 'object') {
    if (v.type === 'magic_grid') return Boolean(v.payload.grid)
    return true
  }
  return false
})
</script>
