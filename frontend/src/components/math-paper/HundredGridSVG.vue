<template>
  <svg :viewBox="`0 0 ${vbW} ${vbH}`" class="w-full max-w-[480px] mx-auto block" role="img" :aria-label="caption || '数表与格点图'">
    <text v-if="caption" :x="vbW / 2" y="22" text-anchor="middle" font-size="15" font-weight="800" fill="#334155">{{ caption }}</text>

    <!-- 网格背景 -->
    <g v-for="r in gridRows" :key="'row' + r">
      <g v-for="c in gridCols" :key="'cell' + r + '-' + c">
        <rect
          :x="pad + (c - 1) * cell"
          :y="topPad + (r - 1) * cell"
          :width="cell"
          :height="cell"
          :fill="cellBg(r, c)"
          :stroke="majorStroke(r, c) ? '#475569' : '#cbd5e1'"
          :stroke-width="majorStroke(r, c) ? 2.5 : 1"
        />
        <text
          v-if="cellText(r, c) !== ''"
          :x="pad + (c - 0.5) * cell"
          :y="topPad + (r - 0.5) * cell + 6"
          text-anchor="middle"
          font-size="16"
          font-weight="800"
          :fill="cellTextColor(r, c)"
        >
          {{ cellText(r, c) }}
        </text>
      </g>
    </g>

    <!-- 多边形 / 平移与旋转图形 -->
    <g v-for="(shape, sIdx) in safeShapes" :key="'shape' + sIdx">
      <polygon
        :points="shapePoints(shape)"
        :fill="shape.fill || (shape.dashed ? 'rgba(249,115,22,0.18)' : 'rgba(59,130,246,0.22)')"
        :stroke="shape.color || (shape.dashed ? '#ea580c' : '#2563eb')"
        :stroke-width="shape.dashed ? 3 : 3.5"
        :stroke-dasharray="shape.dashed ? '7 5' : undefined"
        stroke-linejoin="round"
      />
      <circle
        v-for="(p, pIdx) in shape.points || []"
        :key="'pt' + sIdx + '-' + pIdx"
        :cx="gx(p[0])"
        :cy="gy(p[1])"
        r="4.5"
        :fill="shape.color || (shape.dashed ? '#ea580c' : '#2563eb')"
      />
    </g>

    <!-- 旋转中心 -->
    <g v-if="centerPoint">
      <circle :cx="gx(centerPoint[0])" :cy="gy(centerPoint[1])" r="8" fill="#fef3c7" stroke="#d97706" stroke-width="3" />
      <text :x="gx(centerPoint[0])" :y="gy(centerPoint[1]) + 5" text-anchor="middle" font-size="13" font-weight="900" fill="#92400e">O</text>
    </g>

    <!-- 对称轴 -->
    <line
      v-if="axisLine"
      :x1="axisLine.x1" :y1="axisLine.y1" :x2="axisLine.x2" :y2="axisLine.y2"
      stroke="#dc2626" stroke-width="3" stroke-dasharray="8 5"
    />
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({ propsData: { type: Object, default: () => ({}) } })

const d = computed(() => props.propsData || {})
const caption = computed(() => d.value.caption || '')
const gridRows = computed(() => Math.max(1, Math.min(20, Number(d.value.rows) || (d.value.mode === 'sudoku_4x4' ? 4 : 10))))
const gridCols = computed(() => Math.max(1, Math.min(20, Number(d.value.cols) || (d.value.mode === 'sudoku_4x4' ? 4 : 10))))
const cell = computed(() => (gridCols.value > 8 ? 38 : 60))
const pad = computed(() => 20)
const topPad = computed(() => (caption.value ? 38 : 16))
const vbW = computed(() => gridCols.value * cell.value + pad.value * 2)
const vbH = computed(() => gridRows.value * cell.value + topPad.value + 18)
const safeShapes = computed(() => Array.isArray(d.value.shapes) ? d.value.shapes.filter((s) => Array.isArray(s?.points) && s.points.length >= 3) : [])
const centerPoint = computed(() => Array.isArray(d.value.center) && d.value.center.length === 2 ? d.value.center : null)
const axisLine = computed(() => {
  if (d.value.axis === 'vertical') return { x1: vbW.value / 2, y1: topPad.value - 4, x2: vbW.value / 2, y2: vbH.value - 12 }
  if (d.value.axis === 'horizontal') return { x1: pad.value - 4, y1: topPad.value + gridRows.value * cell.value / 2, x2: vbW.value - pad.value + 4, y2: topPad.value + gridRows.value * cell.value / 2 }
  return null
})

const cellMap = computed(() => {
  const m = new Map()
  const cells = d.value.cells
  if (Array.isArray(cells)) {
    cells.forEach((row, rIdx) => {
      if (Array.isArray(row)) {
        row.forEach((val, cIdx) => m.set(`${rIdx + 1}:${cIdx + 1}`, val))
      }
    })
  }
  return m
})

function cellInfo(r, c) {
  const raw = cellMap.value.get(`${r}:${c}`)
  if (raw && typeof raw === 'object') return raw
  return { value: raw }
}
function cellText(r, c) {
  const info = cellInfo(r, c)
  if (info.blank || info.blankCell) return '?'
  const v = info.value
  return v === undefined || v === null ? '' : String(v)
}
function cellBg(r, c) {
  const info = cellInfo(r, c)
  if (info.highlight || info.target) return '#fef08a'
  if (info.blank || info.blankCell) return '#fff7ed'
  return '#ffffff'
}
function cellTextColor(r, c) {
  const info = cellInfo(r, c)
  if (info.blank || info.blankCell) return '#dc2626'
  return '#1e293b'
}
function majorStroke(r, c) {
  return d.value.mode === 'sudoku_4x4' && (r === 1 || r === 3 || c === 1 || c === 3)
}
function gx(c) { return pad.value + (Number(c) + 0.5) * cell.value }
function gy(r) { return topPad.value + (Number(r) + 0.5) * cell.value }
function shapePoints(shape) {
  return (shape.points || []).map((p) => `${gx(p[0])},${gy(p[1])}`).join(' ')
}
</script>
