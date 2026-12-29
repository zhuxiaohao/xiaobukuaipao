<template>
  <svg :viewBox="`0 0 440 ${vbH}`" class="w-full max-w-[480px] mx-auto block" role="img" :aria-label="caption || '立体图形'">
    <text v-if="caption" x="220" y="24" text-anchor="middle" font-size="15" font-weight="800" fill="#334155">{{ caption }}</text>

    <!-- 长方体 / 正方体（含切割示意） -->
    <g v-if="mode === 'cuboid' || mode === 'cuboid_cut'">
      <polygon points="90,110 285,110 325,78 130,78" fill="#e0f2fe" stroke="#0284c7" stroke-width="3" stroke-linejoin="round" />
      <polygon points="285,110 325,78 325,198 285,230" fill="#bae6fd" stroke="#0284c7" stroke-width="3" stroke-linejoin="round" />
      <rect x="90" y="110" width="195" height="120" fill="#dbeafe" stroke="#0284c7" stroke-width="3" />
      <g v-if="mode === 'cuboid_cut'">
        <line
          v-for="k in cutLines"
          :key="'cut' + k"
          :x1="90 + k * (195 / (cutCount + 1))"
          y1="110"
          :x2="90 + k * (195 / (cutCount + 1))"
          y2="230"
          stroke="#dc2626"
          stroke-width="2.5"
          stroke-dasharray="7 4"
        />
        <rect x="90" y="110" :width="195 / (cutCount + 1)" height="120" fill="rgba(249,115,22,0.22)" />
        <text x="220" y="268" text-anchor="middle" font-size="14" font-weight="800" fill="#b45309">
          切 {{ cutCount }} 刀，截成 {{ cutCount + 1 }} 段 · 新增 {{ cutCount * 2 }} 个截面
        </text>
      </g>
      <text x="188" y="252" text-anchor="middle" font-size="17" font-weight="900" class="halo">{{ dims.a ?? '长 a' }}</text>
      <text x="74" y="176" text-anchor="middle" font-size="17" font-weight="900" class="halo">{{ dims.h ?? '高 h' }}</text>
      <text x="312" y="94" text-anchor="middle" font-size="17" font-weight="900" class="halo">{{ dims.b ?? '宽 b' }}</text>
    </g>

    <!-- 圆柱 -->
    <g v-else-if="mode === 'cylinder'">
      <ellipse cx="220" cy="86" rx="96" ry="26" fill="#e0f2fe" stroke="#0284c7" stroke-width="3" />
      <path d="M 124 86 L 124 214 A 96 26 0 0 0 316 214 L 316 86 Z" fill="#dbeafe" stroke="#0284c7" stroke-width="3" />
      <ellipse cx="220" cy="86" rx="96" ry="26" fill="none" stroke="#0284c7" stroke-width="3" />
      <line x1="220" y1="86" x2="316" y2="86" stroke="#dc2626" stroke-width="2.5" />
      <text x="268" y="78" text-anchor="middle" font-size="16" font-weight="900" class="halo">{{ dims.r ? 'r=' + dims.r : 'r' }}</text>
      <line x1="336" y1="86" x2="336" y2="214" stroke="#475569" stroke-width="2" />
      <text x="356" y="154" text-anchor="middle" font-size="17" font-weight="900" class="halo">{{ dims.h ?? 'h' }}</text>
    </g>

    <!-- 圆锥 -->
    <g v-else-if="mode === 'cone'">
      <path d="M 220 58 L 124 212 A 96 26 0 0 0 316 212 Z" fill="#ede9fe" stroke="#7c3aed" stroke-width="3" stroke-linejoin="round" />
      <ellipse cx="220" cy="212" rx="96" ry="26" fill="none" stroke="#7c3aed" stroke-width="3" />
      <line x1="220" y1="58" x2="220" y2="212" stroke="#dc2626" stroke-width="2.5" stroke-dasharray="6 4" />
      <line x1="220" y1="212" x2="316" y2="212" stroke="#dc2626" stroke-width="2.5" />
      <text x="268" y="204" text-anchor="middle" font-size="16" font-weight="900" class="halo">{{ dims.r ? 'r=' + dims.r : 'r' }}</text>
      <text x="204" y="140" text-anchor="end" font-size="17" font-weight="900" class="halo">{{ dims.h ?? 'h' }}</text>
    </g>

    <!-- 正放 / 倒置水瓶求容积 -->
    <g v-else>
      <rect x="78" y="76" width="92" height="150" rx="14" fill="#f8fafc" stroke="#334155" stroke-width="3" />
      <rect x="106" y="50" width="36" height="28" rx="5" fill="#f8fafc" stroke="#334155" stroke-width="3" />
      <rect x="80" :y="226 - waterH1" width="88" :height="waterH1" rx="8" fill="rgba(56,189,248,0.55)" />
      <text x="124" :y="220 - waterH1" text-anchor="middle" font-size="15" font-weight="900" fill="#0369a1">h₁ = {{ dims.h1 ?? 0 }}</text>
      <text x="124" y="250" text-anchor="middle" font-size="13" font-weight="800" fill="#475569">正放（水）</text>

      <rect x="270" y="76" width="92" height="150" rx="14" fill="#f8fafc" stroke="#334155" stroke-width="3" />
      <rect x="298" y="50" width="36" height="28" rx="5" fill="#f8fafc" stroke="#334155" stroke-width="3" />
      <rect x="272" :y="226 - waterH1" width="88" :height="waterH1" rx="8" fill="rgba(56,189,248,0.55)" />
      <text x="316" :y="78 + Math.max(18, Math.round(waterH2 / 2))" text-anchor="middle" font-size="14" font-weight="900" fill="#475569">h₂={{ dims.h2 ?? 0 }}（空）</text>
      <text x="316" y="250" text-anchor="middle" font-size="13" font-weight="800" fill="#475569">倒放（上空下水）</text>
    </g>
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({ propsData: { type: Object, default: () => ({}) } })
const d = computed(() => props.propsData || {})
const mode = computed(() => d.value.mode || 'cuboid')
const dims = computed(() => d.value.dims || d.value)
const caption = computed(() => d.value.caption || '')
const vbH = computed(() => (mode.value === 'cuboid_cut' ? 290 : 270))
const cutCount = computed(() => Math.max(1, Math.min(4, Number(d.value.cutCount) || 1)))
const cutLines = computed(() => Array.from({ length: cutCount.value }, (_, i) => i + 1))
const waterH1 = computed(() => Math.max(12, Math.min(110, (Number(dims.value.h1) || 6) * 8)))
const waterH2 = computed(() => Math.max(12, Math.min(110, (Number(dims.value.h2) || 6) * 8)))
</script>

<style scoped>
.halo { paint-order: stroke; stroke: var(--xb-svg-halo); stroke-width: 5px; stroke-linejoin: round; }
</style>
