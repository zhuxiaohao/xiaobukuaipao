<template>
  <svg :viewBox="`0 0 440 ${vbH}`" class="w-full max-w-[480px] mx-auto block" role="img" :aria-label="caption || '数轴与线段图'">
    <text v-if="caption" x="220" y="24" text-anchor="middle" font-size="15" font-weight="800" fill="#334155">{{ caption }}</text>

    <!-- 标准数轴 -->
    <g v-if="mode === 'standard'">
      <line x1="24" :y1="axisY" x2="416" :y2="axisY" stroke="#334155" stroke-width="3" />
      <polygon :points="`416,${axisY} 405,${axisY - 7} 405,${axisY + 7}`" fill="#334155" />
      <g v-for="t in ticks" :key="'nt' + t">
        <line :x1="posX(t)" :y1="axisY - (t === 0 ? 14 : 9)" :x2="posX(t)" :y2="axisY + (t === 0 ? 14 : 9)" :stroke="t === 0 ? '#dc2626' : '#475569'" :stroke-width="t === 0 ? 3 : 2" />
        <text :x="posX(t)" :y="axisY + 32" text-anchor="middle" font-size="14" font-weight="800" :fill="t === 0 ? '#dc2626' : '#334155'">{{ t }}</text>
      </g>
      <g v-for="(pt, i) in safePoints" :key="'np' + i">
        <line :x1="posX(pt.value)" :y1="axisY" :x2="posX(pt.value)" :y2="axisY - 46" :stroke="pt.color || '#2563eb'" stroke-width="2" stroke-dasharray="4 3" />
        <circle :cx="posX(pt.value)" :cy="axisY" r="7" :fill="pt.color || '#2563eb'" stroke="#ffffff" stroke-width="2" />
        <text :x="posX(pt.value)" :y="axisY - 54" text-anchor="middle" font-size="15" font-weight="900" :fill="pt.color || '#1d4ed8'">
          {{ pt.label ?? pt.value }}
        </text>
      </g>
      <g v-for="(ar, i) in safeArrows" :key="'na' + i">
        <line :x1="posX(ar.from)" :y1="axisY - 86" :x2="posX(ar.to)" :y2="axisY - 86" :stroke="ar.color || '#f97316'" stroke-width="3" />
        <polygon :points="arrowHead(ar.from, ar.to, axisY - 86)" :fill="ar.color || '#f97316'" />
        <text :x="(posX(ar.from) + posX(ar.to)) / 2" :y="axisY - 96" text-anchor="middle" font-size="14" font-weight="900" fill="#b45309">{{ ar.label }}</text>
      </g>
    </g>

    <!-- 线段图 / 分段（剪绳、植树、间隔） -->
    <g v-else-if="mode === 'segment'">
      <line x1="40" :y1="axisY" x2="400" :y2="axisY" stroke="#334155" stroke-width="4" />
      <g v-for="i in segCount + 1" :key="'tick' + i">
        <line :x1="40 + (i - 1) * segW" :y1="axisY - 14" :x2="40 + (i - 1) * segW" :y2="axisY + 14" stroke="#dc2626" stroke-width="3" />
        <text v-if="i <= segCount" :x="40 + (i - 0.5) * segW" :y="axisY - 22" text-anchor="middle" font-size="14" font-weight="800" fill="#2563eb">
          {{ segLabels[i - 1] || '' }}
        </text>
      </g>
      <text v-if="d.totalLabel" x="220" :y="axisY + 40" text-anchor="middle" font-size="15" font-weight="800" fill="#334155">{{ d.totalLabel }}</text>
      <text v-if="d.note" x="220" :y="axisY + 64" text-anchor="middle" font-size="13" font-weight="700" fill="#64748b">{{ d.note }}</text>
    </g>

    <!-- 杠杆平衡 -->
    <g v-else>
      <line :x1="40" :y1="axisY" x2="400" :y2="axisY" stroke="#334155" stroke-width="5" />
      <polygon :points="`220,${axisY + 4} 195,${axisY + 62} 245,${axisY + 62}`" fill="#64748b" />
      <text x="220" :y="axisY + 82" text-anchor="middle" font-size="13" font-weight="800" fill="#475569">支点</text>
      <g v-for="n in 5" :key="'lt' + n">
        <line :x1="220 - n * 34" :y1="axisY - 7" :x2="220 - n * 34" :y2="axisY + 7" stroke="#475569" stroke-width="2" />
        <text :x="220 - n * 34" :y="axisY + 24" text-anchor="middle" font-size="13" font-weight="800" fill="#334155">{{ n }}</text>
      </g>
      <g v-for="n in 5" :key="'rt' + n">
        <line :x1="220 + n * 34" :y1="axisY - 7" :x2="220 + n * 34" :y2="axisY + 7" stroke="#475569" stroke-width="2" />
        <text :x="220 + n * 34" :y="axisY + 24" text-anchor="middle" font-size="13" font-weight="800" fill="#334155">{{ n }}</text>
      </g>
      <g v-for="(piece, i) in leverPieces" :key="'wp' + i">
        <circle :cx="piece.x" :cy="axisY - 22 - i * 22" r="9" :fill="piece.color" stroke="#1e293b" stroke-width="2" />
      </g>
      <text x="220" :y="vbH - 10" text-anchor="middle" font-size="13" font-weight="800" fill="#64748b">
        左：{{ d.leftScale }} × {{ d.leftCount }} = 右：{{ d.rightScale }} × {{ d.rightCount }}
      </text>
    </g>
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({ propsData: { type: Object, default: () => ({}) } })
const d = computed(() => props.propsData || {})
const caption = computed(() => d.value.caption || '')
const mode = computed(() => d.value.mode || 'standard')
const axisY = 140
const vbH = computed(() => (mode.value === 'lever' ? 215 : d.value.mode === 'segment' && d.value.note ? 220 : 195))

const min = computed(() => {
  const n = Number(d.value.min)
  return Number.isFinite(n) ? n : -10
})
const max = computed(() => {
  const n = Number(d.value.max)
  return Number.isFinite(n) && n > min.value ? n : 10
})
const ticks = computed(() => {
  const step = Number(d.value.step) || (max.value - min.value > 30 ? 5 : 1)
  const arr = []
  for (let v = min.value; v <= max.value + 1e-9; v += step) {
    arr.push(Number(v.toFixed(4)))
    if (arr.length > 24) break
  }
  return arr
})
function posX(v) {
  const clamped = Math.max(min.value, Math.min(max.value, Number(v) || 0))
  return 34 + ((clamped - min.value) / (max.value - min.value)) * 368
}
const safePoints = computed(() => (Array.isArray(d.value.points) ? d.value.points : []).slice(0, 6))
const safeArrows = computed(() => (Array.isArray(d.value.arrows) ? d.value.arrows : []).slice(0, 4))
function arrowHead(from, to, y) {
  const x = posX(to)
  const dir = posX(to) >= posX(from) ? 1 : -1
  return `${x},${y} ${x - dir * 10},${y - 6} ${x - dir * 10},${y + 6}`
}

const segCount = computed(() => Math.max(1, Math.min(12, Number(d.value.segments) || Number(d.value.parts) || 4)))
const segW = computed(() => 360 / segCount.value)
const segLabels = computed(() => Array.isArray(d.value.segmentLabels) ? d.value.segmentLabels : [])

const leverPieces = computed(() => {
  const out = []
  const lp = Math.max(0, Math.min(9, Number(d.value.leftCount) || 0))
  const rp = Math.max(0, Math.min(9, Number(d.value.rightCount) || 0))
  const ls = Math.max(1, Math.min(5, Number(d.value.leftScale) || 1))
  const rs = Math.max(1, Math.min(5, Number(d.value.rightScale) || 1))
  for (let i = 0; i < lp; i++) out.push({ x: 220 - ls * 34, color: '#f97316' })
  for (let i = 0; i < rp; i++) out.push({ x: 220 + rs * 34, color: '#3b82f6' })
  return out
})
</script>
