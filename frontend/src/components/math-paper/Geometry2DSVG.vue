<template>
  <svg :viewBox="`0 0 440 ${vbH}`" class="w-full max-w-[480px] mx-auto block" role="img" :aria-label="caption || '几何图形'">
    <text v-if="caption" x="220" y="24" text-anchor="middle" font-size="15" font-weight="800" fill="#334155">{{ caption }}</text>

    <!-- 0. 平面图形组合计数 -->
    <g v-if="mode === 'shape_count'">
      <g v-for="(item, i) in safeShapeItems" :key="'sc' + i" :transform="`translate(0, ${Math.floor(i / 6) * 76})`">
        <rect
          v-if="item === 'rect'"
          :x="shapeX(i) + 10" :y="top + 12" width="58" height="38" rx="4"
          :fill="shapeFill(item)" stroke="#334155" stroke-width="2.5"
        />
        <rect
          v-else-if="item === 'square'"
          :x="shapeX(i) + 14" :y="top + 12" width="46" height="46" rx="4"
          :fill="shapeFill(item)" stroke="#334155" stroke-width="2.5"
        />
        <polygon
          v-else-if="item === 'triangle'"
          :points="`${shapeX(i) + 38},${top + 10} ${shapeX(i) + 12},${top + 58} ${shapeX(i) + 64},${top + 58}`"
          :fill="shapeFill(item)" stroke="#334155" stroke-width="2.5"
        />
        <circle
          v-else-if="item === 'circle'"
          :cx="shapeX(i) + 38" :cy="top + 36" r="24"
          :fill="shapeFill(item)" stroke="#334155" stroke-width="2.5"
        />
        <polygon
          v-else
          :points="`${shapeX(i) + 16},${top + 58} ${shapeX(i) + 46},${top + 58} ${shapeX(i) + 62},${top + 14} ${shapeX(i) + 32},${top + 14}`"
          :fill="shapeFill(item)" stroke="#334155" stroke-width="2.5"
        />
      </g>
      <text x="220" :y="top + 152" text-anchor="middle" font-size="14" font-weight="800" fill="#64748b">
        按顺序边数边做记号，注意区分长方形和正方形
      </text>
    </g>

    <!-- 1. 错缝砖墙 -->
    <g v-else-if="mode === 'brick_wall'">
      <rect x="20" :y="top" :width="400" :height="rows * bh" fill="#fef2f2" stroke="#b91c1c" stroke-width="3" rx="6" />
      <g v-for="r in rows" :key="'br' + r">
        <g v-for="c in cols" :key="'bc' + r + '-' + c">
          <rect
            :x="brickX(r, c)"
            :y="top + (r - 1) * bh + 2"
            :width="bw - 4"
            :height="bh - 4"
            rx="3"
            :fill="isHole(r - 1, c - 1) ? '#fffbeb' : '#fca5a5'"
            :stroke="isHole(r - 1, c - 1) ? '#f59e0b' : '#dc2626'"
            :stroke-width="isHole(r - 1, c - 1) ? 2.5 : 1.5"
            :stroke-dasharray="isHole(r - 1, c - 1) ? '6 4' : undefined"
          />
          <text
            v-if="isHole(r - 1, c - 1)"
            :x="brickX(r, c) + (bw - 4) / 2"
            :y="top + (r - 1) * bh + bh / 2 + 6"
            text-anchor="middle"
            font-size="16"
            font-weight="900"
            fill="#d97706"
          >
            ?
          </text>
        </g>
      </g>
      <text x="220" :y="top + rows * bh + 26" text-anchor="middle" font-size="13" font-weight="800" fill="#64748b">虚线框表示缺少的砖</text>
    </g>

    <!-- 2. 七巧板 -->
    <g v-else-if="mode === 'tangram'">
      <g v-for="(p, i) in tangramPieces" :key="'tg' + i">
        <polygon
          :points="p.points"
          :fill="highlightSet.includes(i) ? '#fde68a' : p.fill"
          :stroke="highlightSet.includes(i) ? '#d97706' : '#475569'"
          :stroke-width="highlightSet.includes(i) ? 3.5 : 2"
          stroke-linejoin="round"
        />
        <text :x="p.cx" :y="p.cy" text-anchor="middle" font-size="17" font-weight="900" fill="#1e293b">{{ i + 1 }}</text>
      </g>
      <text x="220" :y="top + 240" text-anchor="middle" font-size="13" font-weight="800" fill="#64748b">5 个三角形 + 1 个正方形 + 1 个平行四边形</text>
    </g>

    <!-- 3. 正方体 1-4-1 展开图 -->
    <g v-else-if="mode === 'cube_net'">
      <g v-for="(pos, i) in netPositions" :key="'net' + i">
        <rect
          :x="pos.x" :y="pos.y" width="64" height="64" rx="6"
          :fill="i === p.questionIndex ? '#fef08a' : '#dbeafe'"
          :stroke="i === p.questionIndex ? '#d97706' : '#2563eb'"
          :stroke-width="i === p.questionIndex ? 3.5 : 2.5"
        />
        <text :x="pos.x + 32" :y="pos.y + 40" text-anchor="middle" font-size="26" font-weight="900" fill="#1e293b">
          {{ p.labels?.[i] ?? i + 1 }}
        </text>
      </g>
      <text x="220" :y="top + 222" text-anchor="middle" font-size="13" font-weight="800" fill="#64748b">同一排隔一个互为对面，剩下两头互为对面</text>
    </g>

    <!-- 4. 长方形 / 靠墙 / 切割 / 重叠 -->
    <g v-else-if="mode === 'rect_dim'">
      <g v-if="p.overlap">
        <rect :x="70" :y="top + 50" width="180" height="110" fill="#bfdbfe" stroke="#2563eb" stroke-width="2.5" />
        <rect :x="190" :y="top + 90" width="180" height="110" fill="#bbf7d0" stroke="#16a34a" stroke-width="2.5" />
        <rect x="190" :y="top + 90" width="60" height="70" fill="#fde68a" stroke="#d97706" stroke-width="2" />
        <text x="160" :y="top + 110" text-anchor="middle" font-size="16" font-weight="900" fill="#1e40af">{{ p.a ?? '' }}</text>
        <text x="280" :y="top + 150" text-anchor="middle" font-size="16" font-weight="900" fill="#166534">{{ p.b ?? '' }}</text>
        <text x="220" :y="top + 128" text-anchor="middle" font-size="15" font-weight="900" fill="#b45309">重叠</text>
      </g>
      <g v-else>
        <rect x="80" :y="top + 40" width="280" height="150" fill="#e0f2fe" stroke="#0284c7" stroke-width="3.5" />
        <rect v-if="p.wallSide" :x="p.wallSide === 'left' ? 68 : p.wallSide === 'right' ? 364 : 74" :y="p.wallSide === 'top' ? top + 28 : p.wallSide === 'bottom' ? top + 194 : top + 30" :width="p.wallSide === 'left' || p.wallSide === 'right' ? 8 : 292" :height="p.wallSide === 'left' || p.wallSide === 'right' ? 170 : 8" fill="#64748b" />
        <line v-if="p.cut" :x1="80 + 280 * cutRatio" :y1="top + 40" :x2="80 + 280 * cutRatio" :y2="top + 190" stroke="#dc2626" stroke-width="3" stroke-dasharray="8 5" />
        <text x="220" :y="top + 28" text-anchor="middle" font-size="18" font-weight="900" class="halo">{{ p.labelA || p.a }}</text>
        <text x="62" :y="top + 120" text-anchor="middle" font-size="18" font-weight="900" class="halo">{{ p.labelB || p.b }}</text>
        <text v-if="p.wallSide" x="220" :y="top + 218" text-anchor="middle" font-size="13" font-weight="800" fill="#64748b">灰色粗线表示靠墙的一边</text>
      </g>
    </g>

    <!-- 5. 三角形（边长与角） -->
    <g v-else-if="mode === 'triangle'">
      <polygon points="70,225 370,225 210,65" fill="#ede9fe" stroke="#7c3aed" stroke-width="3.5" stroke-linejoin="round" />
      <text x="220" y="248" text-anchor="middle" font-size="18" font-weight="900" class="halo">{{ p.a ?? p.base ?? '' }}</text>
      <text x="112" y="150" text-anchor="middle" font-size="18" font-weight="900" class="halo">{{ p.b ?? p.left ?? '' }}</text>
      <text x="305" y="150" text-anchor="middle" font-size="18" font-weight="900" class="halo">{{ p.c ?? p.right ?? '' }}</text>
      <text v-if="p.angles?.[0] !== undefined && p.angles?.[0] !== null && p.angles?.[0] !== ''" x="100" y="212" text-anchor="middle" font-size="15" font-weight="900" fill="#b45309">{{ p.angles[0] === '?' ? '?' : `${p.angles[0]}°` }}</text>
      <text v-if="p.angles?.[1] !== undefined && p.angles?.[1] !== null && p.angles?.[1] !== ''" x="340" y="212" text-anchor="middle" font-size="15" font-weight="900" fill="#b45309">{{ p.angles[1] === '?' ? '?' : `${p.angles[1]}°` }}</text>
      <text v-if="p.angles?.[2] !== undefined && p.angles?.[2] !== null && p.angles?.[2] !== ''" x="210" y="92" text-anchor="middle" font-size="15" font-weight="900" fill="#b45309">{{ p.angles[2] === '?' ? '?' : `${p.angles[2]}°` }}</text>
    </g>

    <!-- 6. 韦恩图（重叠问题） -->
    <g v-else-if="mode === 'venn'">
      <circle cx="168" cy="132" r="94" fill="rgba(59,130,246,0.22)" stroke="#2563eb" stroke-width="3" />
      <circle cx="272" cy="132" r="94" fill="rgba(16,185,129,0.22)" stroke="#059669" stroke-width="3" />
      <text x="122" y="138" text-anchor="middle" font-size="20" font-weight="900" fill="#1e40af">{{ leftOnly }}</text>
      <text x="220" y="138" text-anchor="middle" font-size="20" font-weight="900" fill="#b45309">{{ overlap }}</text>
      <text x="318" y="138" text-anchor="middle" font-size="20" font-weight="900" fill="#065f46">{{ rightOnly }}</text>
      <text x="122" y="82" text-anchor="middle" font-size="14" font-weight="800" fill="#1e40af">{{ p.labelA || 'A' }}</text>
      <text x="318" y="82" text-anchor="middle" font-size="14" font-weight="800" fill="#065f46">{{ p.labelB || 'B' }}</text>
    </g>

    <!-- 7b. 对称轴辨识 -->
    <g v-else-if="mode === 'symmetry'">
      <g v-if="p.params?.shape === 'circle'">
        <circle cx="220" cy="140" r="90" fill="#dbeafe" stroke="#2563eb" stroke-width="3" />
        <line x1="220" y1="40" x2="220" y2="240" stroke="#dc2626" stroke-width="2.5" stroke-dasharray="7 5" />
        <line x1="120" y1="140" x2="320" y2="140" stroke="#dc2626" stroke-width="2.5" stroke-dasharray="7 5" />
        <text x="220" y="272" text-anchor="middle" font-size="14" font-weight="800" fill="#64748b">圆有无数条对称轴</text>
      </g>
      <g v-else-if="p.params?.shape === 'square'">
        <rect x="130" y="50" width="180" height="180" fill="#dbeafe" stroke="#2563eb" stroke-width="3" />
        <line x1="220" y1="40" x2="220" y2="240" stroke="#dc2626" stroke-width="2" stroke-dasharray="6 4" />
        <line x1="120" y1="140" x2="320" y2="140" stroke="#dc2626" stroke-width="2" stroke-dasharray="6 4" />
        <line x1="130" y1="50" x2="310" y2="230" stroke="#dc2626" stroke-width="2" stroke-dasharray="6 4" />
        <line x1="310" y1="50" x2="130" y2="230" stroke="#dc2626" stroke-width="2" stroke-dasharray="6 4" />
        <text x="220" y="272" text-anchor="middle" font-size="14" font-weight="800" fill="#64748b">正方形有 4 条对称轴</text>
      </g>
      <g v-else-if="p.params?.shape === 'triangle'">
        <polygon points="220,50 120,225 320,225" fill="#dbeafe" stroke="#2563eb" stroke-width="3" />
        <line x1="220" y1="40" x2="220" y2="235" stroke="#dc2626" stroke-width="2" stroke-dasharray="6 4" />
        <text x="220" y="272" text-anchor="middle" font-size="14" font-weight="800" fill="#64748b">等边三角形有 3 条对称轴</text>
      </g>
      <g v-else-if="p.params?.shape === 'parallelogram'">
        <polygon points="110,220 270,220 330,80 170,80" fill="#dbeafe" stroke="#2563eb" stroke-width="3" />
        <text x="220" y="272" text-anchor="middle" font-size="14" font-weight="800" fill="#64748b">一般平行四边形不是轴对称图形</text>
      </g>
      <g v-else>
        <rect x="90" y="70" width="260" height="140" fill="#dbeafe" stroke="#2563eb" stroke-width="3" />
        <line x1="220" y1="58" x2="220" y2="222" stroke="#dc2626" stroke-width="2" stroke-dasharray="6 4" />
        <line x1="78" y1="140" x2="362" y2="140" stroke="#dc2626" stroke-width="2" stroke-dasharray="6 4" />
        <text x="220" y="272" text-anchor="middle" font-size="14" font-weight="800" fill="#64748b">长方形有 2 条对称轴</text>
      </g>
    </g>

    <!-- 7c. 阶梯 / 凹槽图形 -->
    <g v-else-if="mode === 'stair'">
      <polygon
        :points="stairPoints"
        fill="#e0f2fe"
        stroke="#0284c7"
        stroke-width="3.5"
        stroke-linejoin="round"
      />
      <text x="220" y="258" text-anchor="middle" font-size="14" font-weight="800" fill="#64748b">{{ p.note || '' }}</text>
    </g>

    <!-- 7d. 正多边形（多边形内角和） -->
    <g v-else-if="mode === 'polygon'">
      <polygon :points="polygonPoints" fill="#ede9fe" stroke="#7c3aed" stroke-width="3" stroke-linejoin="round" />
      <circle v-for="(pt, i) in polygonVertexList" :key="'pv' + i" :cx="pt.x" :cy="pt.y" r="5" fill="#f59e0b" />
      <text x="220" :y="top + 222" text-anchor="middle" font-size="15" font-weight="900" fill="#5b21b6">
        {{ p.params?.n || 5 }} 边形 · 可分成 {{ Math.max(1, (p.params?.n || 5) - 2) }} 个三角形
      </text>
    </g>

    <!-- 7. 组合阴影（方中圆 / 圆中方 / 半圆减三角） -->
    <g v-else-if="mode === 'combo_shadow'">
      <template v-if="p.kind === 'square_in_circle'">
        <circle cx="220" cy="140" r="105" fill="#fef3c7" stroke="#d97706" stroke-width="3" />
        <rect x="145" :y="65" width="150" height="150" :fill="p.shaded === 'circle' ? '#fde68a' : '#dbeafe'" stroke="#2563eb" stroke-width="3" />
        <text x="220" y="146" text-anchor="middle" font-size="17" font-weight="900" fill="#1e40af">边长 2r</text>
        <text x="220" y="290" text-anchor="middle" font-size="14" font-weight="800" fill="#64748b">r = {{ p.r }}（π 取 3.14）</text>
      </template>
      <template v-else-if="p.kind === 'circle_in_square'">
        <rect x="115" :y="35" width="210" height="210" fill="#fef3c7" stroke="#d97706" stroke-width="3" />
        <circle cx="220" cy="140" r="105" :fill="p.shaded === 'square' ? '#fde68a' : '#dbeafe'" stroke="#2563eb" stroke-width="3" />
        <text x="220" y="146" text-anchor="middle" font-size="17" font-weight="900" fill="#1e40af">半径 r</text>
        <text x="220" y="290" text-anchor="middle" font-size="14" font-weight="800" fill="#64748b">r = {{ p.r }}（π 取 3.14）</text>
      </template>
      <template v-else>
        <path d="M 95 210 A 125 125 0 0 1 345 210 Z" fill="#dbeafe" stroke="#2563eb" stroke-width="3" />
        <polygon points="95,210 220,85 345,210" :fill="p.shaded === 'triangle' ? '#fde68a' : '#fef3c7'" stroke="#d97706" stroke-width="3" />
        <text x="220" y="235" text-anchor="middle" font-size="14" font-weight="800" fill="#64748b">半圆半径 r = {{ p.r }} · 阴影为半圆减三角形</text>
      </template>
    </g>
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({ propsData: { type: Object, default: () => ({}) } })
const p = computed(() => props.propsData || {})
const mode = computed(() => p.value.mode || 'rect_dim')
const caption = computed(() => p.value.caption || '')
const top = computed(() => (caption.value ? 42 : 24))
const vbH = computed(() => (mode.value === 'tangram' || mode.value === 'cube_net' || mode.value === 'shape_count' || mode.value === 'combo_shadow' ? 305 : 280))
const safeShapeItems = computed(() => (Array.isArray(p.value.params?.items) ? p.value.params.items : []).slice(0, 12))
const shapeTarget = computed(() => p.value.params?.questionShape || '')
function shapeX(i) { return 24 + (i % 6) * 68 }
function shapeFill(item) {
  return item === shapeTarget.value ? '#fde68a' : '#dbeafe'
}

// 砖墙
const rows = computed(() => Math.max(1, Math.min(8, Number(p.value.params?.rows) || 5)))
const cols = computed(() => Math.max(2, Math.min(10, Number(p.value.params?.cols) || 6)))
const bh = computed(() => Math.min(40, 185 / rows.value))
const bw = computed(() => 400 / cols.value)
const holes = computed(() => new Set((p.value.params?.holes || []).map((h) => `${h[0]}:${h[1]}`)))
function isHole(r, c) { return holes.value.has(`${r}:${c}`) }
function brickX(r, c) {
  const shift = r % 2 === 1 ? -bw.value / 2 : 0
  return 20 + shift + (c - 1) * bw.value
}

// 七巧板
const tangramPieces = computed(() => [
  { points: '80,200 220,60 220,200', fill: '#fca5a5', cx: 165, cy: 155 },
  { points: '220,60 360,200 220,200', fill: '#fdba74', cx: 275, cy: 155 },
  { points: '80,200 150,130 220,200', fill: '#86efac', cx: 150, cy: 180 },
  { points: '220,200 290,130 360,200', fill: '#67e8f9', cx: 290, cy: 180 },
  { points: '150,130 220,60 290,130 220,200', fill: '#c4b5fd', cx: 220, cy: 130 },
  { points: '80,200 150,200 150,270 80,270', fill: '#fde047', cx: 115, cy: 235 },
  { points: '290,200 360,200 320,270 250,270', fill: '#f9a8d4', cx: 305, cy: 235 },
])
const highlightSet = computed(() => p.value.params?.highlight || [])

// 展开图：顺序 [mid0, mid1, mid2, mid3, top, bottom]
const netPositions = computed(() => [
  { x: 76, y: 90 },
  { x: 140, y: 90 },
  { x: 204, y: 90 },
  { x: 268, y: 90 },
  { x: 140, y: 26 },
  { x: 140, y: 154 },
])

const cutRatio = computed(() => {
  const a = Number(p.value.params?.a) || 1
  const b = Number(p.value.params?.b) || 0
  return Math.max(0.1, Math.min(0.9, b / a))
})

const polygonVertexList = computed(() => {
  const n = Math.max(3, Math.min(10, Number(p.value.params?.n) || 5))
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n
    return { x: 220 + 100 * Math.cos(a), y: 125 + 95 * Math.sin(a) }
  })
})
const polygonPoints = computed(() => polygonVertexList.value.map((v) => `${v.x.toFixed(1)},${v.y.toFixed(1)}`).join(' '))
const stairPoints = computed(() => {
  if (p.value.params?.notch) {
    return '70,70 370,70 370,210 260,210 260,150 180,150 180,210 70,210'
  }
  return '70,70 180,70 180,110 280,110 280,150 370,150 370,210 70,210'
})
const overlap = computed(() => Math.max(0, Number(p.value.params?.overlap) || 0))
const leftOnly = computed(() => p.value.params?.onlyA ?? Math.max(0, (Number(p.value.params?.A) || 0) - overlap.value))
const rightOnly = computed(() => p.value.params?.onlyB ?? Math.max(0, (Number(p.value.params?.B) || 0) - overlap.value))
</script>

<style scoped>
.halo { paint-order: stroke; stroke: var(--xb-svg-halo); stroke-width: 5px; stroke-linejoin: round; }
</style>
