<template>
  <svg :viewBox="`0 0 440 ${vbH}`" class="w-full max-w-[480px] mx-auto block" role="img" :aria-label="caption || title || '统计图表'">
    <text v-if="title || caption" x="220" y="24" text-anchor="middle" font-size="15" font-weight="800" fill="#334155">{{ title || caption }}</text>

    <!-- 复式统计表 -->
    <g v-if="mode === 'double_table'">
      <g v-for="(row, rIdx) in tableRows" :key="'tr' + rIdx">
        <g v-for="(cell, cIdx) in row" :key="'tc' + rIdx + '-' + cIdx">
          <rect
            :x="28 + cIdx * colW"
            :y="topY + rIdx * rowH"
            :width="colW"
            :height="rowH"
            :fill="rIdx === 0 ? '#e0f2fe' : (cell.missing ? '#fef3c7' : '#ffffff')"
            stroke="#94a3b8"
            stroke-width="1.5"
          />
          <text
            :x="28 + (cIdx + 0.5) * colW"
            :y="topY + (rIdx + 0.5) * rowH + 6"
            text-anchor="middle"
            font-size="15"
            font-weight="800"
            :fill="cell.missing ? '#d97706' : '#1e293b'"
          >
            {{ cell.text }}
          </text>
        </g>
      </g>
    </g>

    <!-- 复式条形图 -->
    <g v-else-if="mode === 'double_bar'">
      <line x1="58" :y1="plotTop" x2="58" :y2="plotBottom" stroke="#475569" stroke-width="2.5" />
      <line x1="58" :y1="plotBottom" x2="418" :y2="plotBottom" stroke="#475569" stroke-width="2.5" />
      <g v-for="tick in yTicks" :key="'yt' + tick">
        <line x1="58" :y1="tickY(tick)" x2="418" :y2="tickY(tick)" stroke="#e2e8f0" stroke-width="1" />
        <text x="50" :y="tickY(tick) + 5" text-anchor="end" font-size="12" font-weight="700" fill="#64748b">{{ tick }}</text>
      </g>
      <g v-for="(cat, cIdx) in safeCategories" :key="'cat' + cIdx">
        <g v-for="(s, sIdx) in safeSeries" :key="'bar' + cIdx + '-' + sIdx">
          <rect
            :x="barX(cIdx, sIdx)"
            :y="barY(s.values[cIdx])"
            :width="barW"
            :height="Math.max(1, plotBottom - barY(s.values[cIdx]))"
            rx="3"
            :fill="s.color"
            stroke="#334155"
            stroke-width="1"
          />
          <text :x="barX(cIdx, sIdx) + barW / 2" :y="barY(s.values[cIdx]) - 4" text-anchor="middle" font-size="12" font-weight="800" fill="#1e293b">
            {{ s.values[cIdx] }}
          </text>
        </g>
        <text :x="groupX(cIdx) + groupW / 2" :y="plotBottom + 20" text-anchor="middle" font-size="13" font-weight="800" fill="#334155">{{ cat }}</text>
      </g>
      <g v-for="(s, i) in safeSeries" :key="'leg' + i">
        <rect :x="legendX(i)" :y="legendY(i)" width="14" height="14" rx="3" :fill="s.color" />
        <text :x="legendX(i) + 20" :y="legendY(i) + 11" font-size="13" font-weight="800" fill="#334155">{{ s.name }}</text>
      </g>
    </g>

    <!-- 单式 / 复式折线图 -->
    <g v-else>
      <line x1="58" :y1="plotTop" x2="58" :y2="plotBottom" stroke="#475569" stroke-width="2.5" />
      <line x1="58" :y1="plotBottom" x2="418" :y2="plotBottom" stroke="#475569" stroke-width="2.5" />
      <g v-for="tick in yTicks" :key="'lyt' + tick">
        <line x1="58" :y1="tickY(tick)" x2="418" :y2="tickY(tick)" stroke="#e2e8f0" stroke-width="1" />
        <text x="50" :y="tickY(tick) + 5" text-anchor="end" font-size="12" font-weight="700" fill="#64748b">{{ tick }}</text>
      </g>
      <g v-for="(cat, cIdx) in safeCategories" :key="'lx' + cIdx">
        <text :x="pointX(cIdx)" :y="plotBottom + 20" text-anchor="middle" font-size="13" font-weight="800" fill="#334155">{{ cat }}</text>
      </g>
      <g v-for="(s, sIdx) in safeSeries" :key="'ln' + sIdx">
        <polyline
          :points="linePoints(s)"
          fill="none"
          :stroke="s.color"
          :stroke-width="3"
          :stroke-dasharray="sIdx > 0 ? '8 4' : undefined"
          stroke-linejoin="round"
          stroke-linecap="round"
        />
        <g v-for="(v, i) in s.values" :key="'pt' + sIdx + '-' + i">
          <circle :cx="pointX(i)" :cy="tickY(v)" r="5" :fill="s.color" stroke="#ffffff" stroke-width="2" />
          <text :x="pointX(i)" :y="tickY(v) - 11" text-anchor="middle" font-size="12" font-weight="800" fill="#1e293b">{{ v }}</text>
        </g>
      </g>
      <g v-for="(s, i) in safeSeries" :key="'lleg' + i">
        <line :x1="legendX(i)" :y1="legendY(i) + 6" :x2="legendX(i) + 22" :y2="legendY(i) + 6" :stroke="s.color" :stroke-width="3.5" :stroke-dasharray="i > 0 ? '6 3' : undefined" />
        <text :x="legendX(i) + 28" :y="legendY(i) + 11" font-size="13" font-weight="800" fill="#334155">{{ s.name }}</text>
      </g>
    </g>
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({ propsData: { type: Object, default: () => ({}) } })
const d = computed(() => props.propsData || {})
const mode = computed(() => d.value.mode || 'double_table')
const title = computed(() => d.value.title || '')
const caption = computed(() => d.value.caption || '')
const unit = computed(() => d.value.unit || '')
const topY = computed(() => (title.value || caption.value ? 42 : 22))
const vbH = computed(() => (mode.value === 'double_table' ? topY.value + tableRows.value.length * 40 + 16 : (safeSeries.value.length > 2 ? 324 : 300)))

const safeCategories = computed(() => (Array.isArray(d.value.categories) ? d.value.categories : []).slice(0, 8))
const safeSeries = computed(() => {
  const palette = ['#3b82f6', '#f97316', '#10b981', '#a855f7']
  return (Array.isArray(d.value.series) ? d.value.series : []).slice(0, 4).map((s, i) => ({
    name: s.name || `第${i + 1}组`,
    color: s.color || palette[i],
    values: (Array.isArray(s.values) ? s.values : []).map((v) => Math.max(0, Number(v) || 0)),
  }))
})
const colW = computed(() => 384 / Math.max(2, safeCategories.value.length + 1 + (d.value.showTotal ? 1 : 0)))
const rowH = 40
const tableRows = computed(() => {
  const header = [{ text: d.value.rowHeader || '分组', missing: false }]
    .concat(safeCategories.value.map((c) => ({ text: String(c), missing: false })))
  if (d.value.showTotal) header.push({ text: '合计', missing: false })
  const mc = d.value.missingCell || {}
  const rows = safeSeries.value.map((s, rIdx) => {
    const cells = [s.name].concat(s.values.map((v, cIdx) => ({
      text: mc.row === rIdx + 1 && mc.col === cIdx + 1 ? '?' : String(v),
      missing: mc.row === rIdx + 1 && mc.col === cIdx + 1,
    })))
    if (d.value.showTotal) cells.push({ text: String(s.values.reduce((a, b) => a + b, 0)), missing: false })
    return cells.map((c) => (typeof c === 'string' ? { text: c, missing: false } : c))
  })
  return [header, ...rows]
})

const plotTop = 50
const plotBottom = 240
const maxVal = computed(() => {
  const vals = safeSeries.value.flatMap((s) => s.values)
  const raw = Math.max(5, ...vals)
  const step = raw <= 20 ? 5 : raw <= 50 ? 10 : raw <= 100 ? 20 : 50
  return Math.ceil(raw / step) * step
})
const yTicks = computed(() => {
  const m = maxVal.value
  return [0, m / 4, m / 2, (3 * m) / 4, m].map((v) => Math.round(v))
})
function tickY(v) { return plotBottom - (Math.max(0, Number(v) || 0) / maxVal.value) * (plotBottom - plotTop) }

const groupW = computed(() => 340 / Math.max(1, safeCategories.value.length))
function groupX(cIdx) { return 62 + cIdx * groupW.value }
const barW = computed(() => Math.min(26, (groupW.value - 12) / Math.max(1, safeSeries.value.length)))
function barX(cIdx, sIdx) { return groupX(cIdx) + 6 + sIdx * (barW.value + 3) }
function barY(v) { return tickY(v) }
function pointX(i) {
  const n = safeCategories.value.length
  return 70 + (n > 1 ? (i * 332) / (n - 1) : 166)
}
function linePoints(s) { return s.values.map((v, i) => `${pointX(i)},${tickY(v)}`).join(' ') }
function legendX(i) { return 70 + (i % 2) * 180 }
function legendY(i) { return 274 + Math.floor(i / 2) * 24 }
</script>
