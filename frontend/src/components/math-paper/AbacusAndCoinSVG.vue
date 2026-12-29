<template>
  <svg :viewBox="`0 0 ${vbW} ${vbH}`" class="w-full max-w-[460px] mx-auto block" role="img" :aria-label="caption || '算盘与人民币'">
    <text v-if="caption" :x="vbW / 2" y="24" text-anchor="middle" font-size="15" font-weight="800" fill="#334155">{{ caption }}</text>

    <!-- 人民币面额组合 -->
    <g v-if="mode === 'coins'">
      <g v-for="(item, i) in coinItems" :key="'coin' + i">
        <template v-for="k in item.count" :key="'c' + i + '-' + k">
          <rect
            v-if="item.kind === 'note'"
            :x="item.x + (k - 1) * 8"
            :y="item.y + (k - 1) * 5"
            width="96"
            height="52"
            rx="10"
            :fill="item.fill"
            :stroke="item.stroke"
            stroke-width="2.5"
          />
          <circle
            v-else
            :cx="item.x + (k - 1) * 34 + 18"
            :cy="item.y"
            r="17"
            :fill="item.fill"
            :stroke="item.stroke"
            stroke-width="2.5"
          />
          <text
            :x="item.kind === 'note' ? item.x + 48 + (k - 1) * 8 : item.x + (k - 1) * 34 + 18"
            :y="item.kind === 'note' ? item.y + 32 + (k - 1) * 5 : item.y + 5"
            text-anchor="middle"
            font-size="14"
            font-weight="900"
            fill="#1e293b"
          >
            {{ item.label }}
          </text>
        </template>
        <text :x="item.x + 48" :y="item.y + (item.kind === 'note' ? 76 : 38)" text-anchor="middle" font-size="13" font-weight="800" fill="#64748b">
          {{ item.count }} × {{ item.label }}
        </text>
      </g>
    </g>

    <!-- 传统算盘（上 1 珠表示 5，下 4 珠各表示 1） -->
    <g v-else>
      <rect x="24" y="38" width="392" height="210" rx="14" fill="#fef3c7" stroke="#b45309" stroke-width="4" />
      <rect x="34" y="48" width="372" height="190" rx="8" fill="#fffbeb" stroke="#d97706" stroke-width="2" />
      <line x1="34" y1="108" x2="406" y2="108" stroke="#92400e" stroke-width="6" />
      <g v-for="(digit, idx) in safeDigits" :key="'rod' + idx">
        <line :x1="rodX(idx)" y1="52" :x2="rodX(idx)" y2="234" stroke="#a16207" stroke-width="4" />
        <!-- 上珠 -->
        <ellipse
          :cx="rodX(idx)"
          :cy="digit >= 5 ? 96 : 70"
          rx="22"
          ry="11"
          :fill="digit >= 5 ? '#f97316' : '#fdba74'"
          stroke="#c2410c"
          stroke-width="2"
        />
        <!-- 下珠 4 颗 -->
        <ellipse
          v-for="b in 4"
          :key="'b' + idx + '-' + b"
          :cx="rodX(idx)"
          :cy="lowerBeadY(digit, b)"
          rx="22"
          ry="11"
          :fill="b <= digit % 5 ? '#38bdf8' : '#bae6fd'"
          stroke="#0369a1"
          stroke-width="2"
        />
        <text :x="rodX(idx)" y="270" text-anchor="middle" font-size="18" font-weight="900" fill="#1e293b">{{ digit }}</text>
      </g>
      <text :x="220" y="298" text-anchor="middle" font-size="13" font-weight="800" fill="#64748b">上珠 1 颗 = 5 · 下珠 1 颗 = 1（靠梁计数）</text>
    </g>
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({ propsData: { type: Object, default: () => ({}) } })
const d = computed(() => props.propsData || {})
const caption = computed(() => d.value.caption || '')
const mode = computed(() => d.value.mode === 'abacus' ? 'abacus' : 'coins')
const vbW = 440
const vbH = computed(() => mode.value === 'abacus' ? 315 : 220)
const safeDigits = computed(() => {
  const arr = Array.isArray(d.value.digits) ? d.value.digits : []
  return arr.slice(0, 4).map((v) => Math.max(0, Math.min(9, Number(v) || 0)))
})
function rodX(idx) { return 80 + idx * 94 }
function lowerBeadY(digit, b) {
  const active = digit % 5
  // 靠梁的珠子从上往下排，其余沉到底部
  return b <= active ? 122 + (b - 1) * 24 : 216 - (4 - b) * 24
}

const coinItems = computed(() => {
  const list = Array.isArray(d.value.coins) ? d.value.coins : []
  const palette = [
    { fill: '#fecdd3', stroke: '#e11d48', kind: 'note' },
    { fill: '#bbf7d0', stroke: '#16a34a', kind: 'note' },
    { fill: '#bfdbfe', stroke: '#2563eb', kind: 'note' },
    { fill: '#fde68a', stroke: '#d97706', kind: 'coin' },
    { fill: '#e9d5ff', stroke: '#9333ea', kind: 'coin' },
  ]
  return list.slice(0, 4).map((it, i) => {
    const p = palette[i % palette.length]
    const label = String(it.label ?? it.value ?? `${it.amount ?? 1}元`)
    const count = Math.max(1, Math.min(6, Number(it.count) || 1))
    const kind = it.kind || (label.includes('角') || label.includes('分') ? 'coin' : 'note')
    const col = i % 2
    const row = Math.floor(i / 2)
    return {
      ...p,
      kind,
      label,
      count,
      x: 36 + col * 200,
      y: 68 + row * 92,
    }
  })
})
</script>
