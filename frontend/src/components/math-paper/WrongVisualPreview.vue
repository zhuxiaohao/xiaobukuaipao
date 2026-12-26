<template>
  <div class="bg-amber-50/50 border border-amber-100 rounded-2xl p-3 flex justify-center items-center overflow-hidden [&>svg]:max-h-56 [&>svg]:w-auto [&>svg]:max-w-full">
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
    <svg v-else-if="visual?.type === 'travel_line' && visual.payload" viewBox="0 0 360 80" class="w-full max-w-sm h-auto">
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
  </div>
</template>

<script setup>
import SpriteDefs from './SpriteDefs.vue'
import SceneVisuals from './SceneVisuals.vue'
import { parametricVisualComponents, legacyVisualComponents } from './visualRegistry.js'

defineProps({
  visual: { type: Object, required: true },
})
</script>
