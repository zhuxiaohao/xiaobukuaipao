<template>
  <svg :viewBox="`0 0 ${width} ${height}`" class="w-full max-w-md lg:max-w-lg mx-auto block" role="img" :aria-label="`分数条可视化 ${bars.length} 行`">
    <g v-for="(bar, bi) in bars" :key="bi" :transform="`translate(8, ${bi * (rowH + gap) + 8})`">
      <rect
        v-for="idx in bar.denominator"
        :key="idx"
        :x="(idx - 1) * ((innerW) / bar.denominator)"
        y="0"
        :width="Math.max(1, innerW / bar.denominator - 1.5)"
        :height="rowH"
        rx="6"
        :fill="idx <= bar.numerator ? bar.color || '#f59e0b' : '#f5f5f4'"
        stroke="#d6d3d1"
        stroke-width="1"
      />
      <text
        :x="innerW + 8"
        :y="rowH / 2"
        dominant-baseline="middle"
        font-size="12"
        font-weight="800"
        fill="#44403c"
      >
        {{ bar.numerator }}/{{ bar.denominator }}
      </text>
    </g>
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  bars: {
    type: Array,
    default: () => [
      { numerator: 1, denominator: 2, color: '#38bdf8' },
      { numerator: 2, denominator: 4, color: '#34d399' },
    ],
  },
})

const innerW = 280
const rowH = 30
const gap = 10
const width = 340
const height = computed(() => Math.max(1, props.bars.length) * (rowH + gap) + 12)
</script>
