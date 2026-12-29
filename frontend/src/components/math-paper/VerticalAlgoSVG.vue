<template>
  <svg :viewBox="`0 0 ${vbW} ${vbH}`" class="w-full max-w-[420px] mx-auto block" role="img" :aria-label="caption || '竖式计算'">
    <text v-if="caption" x="200" y="24" text-anchor="middle" font-size="15" font-weight="800" fill="#334155">{{ caption }}</text>

    <g v-for="row in displayRows" :key="row.key">
      <text v-if="row.sign" :x="leftX - 24" :y="row.y + 8" text-anchor="middle" font-size="26" font-weight="900" fill="#0284c7">{{ row.sign }}</text>
      <g v-for="(cell, i) in row.cells" :key="row.key + '-' + i">
        <rect
          v-if="cell.unknown"
          :x="cell.x"
          :y="row.y - 24"
          width="32"
          height="36"
          rx="8"
          fill="#fef3c7"
          stroke="#f59e0b"
          stroke-width="2.5"
        />
        <text
          :x="cell.x + 16"
          :y="row.y + 4"
          text-anchor="middle"
          font-size="24"
          font-weight="900"
          :fill="cell.unknown ? '#b45309' : '#1e293b'"
        >
          {{ cell.char }}
        </text>
      </g>
    </g>

    <line :x1="leftX - 10" :y1="lineY" :x2="rightX + 10" :y2="lineY" stroke="#334155" stroke-width="3.5" stroke-linecap="round" />
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({ propsData: { type: Object, default: () => ({}) } })
const d = computed(() => props.propsData || {})
const caption = computed(() => d.value.caption || '')

const colW = 34
const leftX = 70
const lineY = 122
const vbW = 400
const vbH = 178

const unknownMap = computed(() => {
  const m = new Map()
  const list = d.value.unknowns || []
  for (const u of list) {
    if (typeof u === 'string') {
      const [row, col] = u.split(':')
      m.set(`${row}:${col}`, u.symbol || '?')
    } else if (u && typeof u === 'object') {
      m.set(`${u.row}:${u.col}`, u.symbol || '?')
    }
  }
  return m
})

function splitChars(val) {
  return String(val ?? '').replace(/\s/g, '').split('')
}

/** 按小数点对齐的最大列数 */
const width = computed(() => {
  const rows = [d.value.top, d.value.bottom, d.value.result].filter((v) => v !== undefined && v !== null)
  return Math.max(3, ...rows.map((v) => splitChars(v).length))
})

const displayRows = computed(() => {
  const w = width.value
  const spec = [
    { key: 'top', val: d.value.top, sign: '', y: 68 },
    { key: 'bottom', val: d.value.bottom, sign: d.value.op || '+', y: 104 },
    { key: 'result', val: d.value.result, sign: '', y: 158 },
  ]
  return spec.map((r) => {
    const chars = splitChars(r.val)
    const pad = Math.max(0, w - chars.length)
    const cells = []
    for (let i = 0; i < w; i++) {
      const colFromRight = w - 1 - i
      const char = i < pad ? '' : chars[i - pad]
      const sym = unknownMap.value.get(`${r.key}:${colFromRight}`)
      const unknown = sym !== undefined
      cells.push({ x: leftX + i * colW, char: unknown ? sym : char, unknown })
    }
    return { ...r, cells }
  })
})

const rightX = computed(() => leftX + width.value * colW)
</script>
