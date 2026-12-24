<template>
  <svg :viewBox="`0 0 440 ${vbH}`" class="w-full max-w-[460px] mx-auto block" role="img" :aria-label="caption || '分数示意图'">
    <text v-if="caption" x="220" y="24" text-anchor="middle" font-size="15" font-weight="800" fill="#334155">{{ caption }}</text>

    <!-- 圆形等分扇区 -->
    <g v-if="mode === 'pie'">
      <circle v-if="safeNum >= safeDen" cx="220" cy="145" r="92" fill="#fde68a" stroke="#d97706" stroke-width="3" />
      <template v-else>
        <path
          v-for="i in safeDen"
          :key="'sector' + i"
          :d="sectorPath(i - 1)"
          :fill="i <= safeNum ? '#fde68a' : '#ffffff'"
          stroke="#d97706"
          stroke-width="2"
        />
      </template>
      <circle cx="220" cy="145" r="92" fill="none" stroke="#b45309" stroke-width="3" />
      <text v-if="d.showFraction !== false" x="220" :y="vbH - 18" text-anchor="middle" font-size="18" font-weight="900" fill="#92400e">
        {{ safeNum }} / {{ safeDen }}
      </text>
    </g>

    <!-- 长条等分 -->
    <g v-else-if="mode === 'bar'">
      <g v-for="(part, pIdx) in barParts" :key="'bp' + pIdx">
        <text x="34" :y="barY(pIdx) + 28" font-size="14" font-weight="800" fill="#334155">{{ part.label }}</text>
        <rect
          v-for="i in part.den"
          :key="'seg' + pIdx + '-' + i"
          :x="110 + (i - 1) * segW(part.den)"
          :y="barY(pIdx)"
          :width="segW(part.den)"
          height="38"
          :fill="i <= part.num ? '#fde68a' : '#ffffff'"
          stroke="#d97706"
          stroke-width="2"
        />
        <text x="410" :y="barY(pIdx) + 25" text-anchor="end" font-size="15" font-weight="900" fill="#92400e">
          {{ part.num }}/{{ part.den }}
        </text>
      </g>
    </g>

    <!-- 喝果汁 / 加水进度杯 -->
    <g v-else>
      <g v-for="(cup, i) in cups" :key="'cup' + i">
        <rect :x="cup.x" y="64" width="72" height="128" rx="10" fill="#f8fafc" stroke="#334155" stroke-width="3" />
        <rect
          :x="cup.x + 3"
          :y="190 - cup.fill * 124"
          width="66"
          :height="Math.max(0, cup.fill * 124)"
          rx="6"
          :fill="cup.color"
        />
        <text :x="cup.x + 36" y="214" text-anchor="middle" font-size="13" font-weight="800" fill="#334155">{{ cup.label }}</text>
        <text :x="cup.x + 36" y="234" text-anchor="middle" font-size="12" font-weight="800" fill="#64748b">{{ cup.sub }}</text>
      </g>
    </g>
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({ propsData: { type: Object, default: () => ({}) } })
const d = computed(() => props.propsData || {})
const mode = computed(() => d.value.mode || 'pie')
const caption = computed(() => d.value.caption || '')
const safeDen = computed(() => Math.max(1, Math.min(24, Math.round(Number(d.value.den) || 4))))
const safeNum = computed(() => Math.max(0, Math.min(safeDen.value, Math.round(Number(d.value.num) || 0))))
const vbH = computed(() => {
  if (mode.value === 'pie') return d.value.showFraction === false ? 240 : 265
  if (mode.value === 'bar') return Math.max(120, 60 + barParts.value.length * 60)
  return 255
})

function sectorPath(i) {
  const cx = 220
  const cy = 145
  const r = 92
  const a1 = -Math.PI / 2 + (i * 2 * Math.PI) / safeDen.value
  const a2 = -Math.PI / 2 + ((i + 1) * 2 * Math.PI) / safeDen.value
  const x1 = cx + r * Math.cos(a1)
  const y1 = cy + r * Math.sin(a1)
  const x2 = cx + r * Math.cos(a2)
  const y2 = cy + r * Math.sin(a2)
  const largeArc = (a2 - a1) > Math.PI ? 1 : 0
  return `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`
}

const barParts = computed(() => {
  if (Array.isArray(d.value.parts) && d.value.parts.length) {
    return d.value.parts.slice(0, 4).map((p, i) => ({
      num: Math.max(0, Math.min(Number(p.den) || 1, Number(p.num) || 0)),
      den: Math.max(1, Math.min(24, Number(p.den) || 1)),
      label: p.label || `第${i + 1}步`,
    }))
  }
  return [{ num: safeNum.value, den: safeDen.value, label: d.value.label || '占比' }]
})
function barY(i) { return 44 + i * 60 }
function segW(den) { return 280 / den }

const cups = computed(() => {
  const ratios = Array.isArray(d.value.filledRatio) ? d.value.filledRatio : [1]
  const total = Math.max(1, Math.min(4, Number(d.value.totalCups) || ratios.length))
  const labels = Array.isArray(d.value.cupLabels) ? d.value.cupLabels : []
  const subs = Array.isArray(d.value.cupSubs) ? d.value.cupSubs : []
  const colors = ['rgba(251,146,60,0.75)', 'rgba(56,189,248,0.65)', 'rgba(251,146,60,0.75)', 'rgba(56,189,248,0.65)']
  return Array.from({ length: total }, (_, i) => {
    const gap = 100
    const startX = (440 - (total * 72 + (total - 1) * (gap - 72))) / 2
    return {
      x: startX + i * gap,
      fill: Math.max(0, Math.min(1, Number(ratios[i] ?? 1) || 0)),
      color: colors[i % colors.length],
      label: labels[i] || `第${i + 1}杯`,
      sub: subs[i] || '',
    }
  })
})
</script>
