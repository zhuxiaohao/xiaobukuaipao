<template>
  <svg :viewBox="`0 0 ${size} ${size}`" :class="svgClass" role="img" :aria-label="`${hour}时${minute}分`">
    <!-- 外框与表盘 -->
    <circle cx="100" cy="100" r="90" fill="#FFFFFF" stroke="#6366F1" stroke-width="6" />
    <circle cx="100" cy="100" r="82" fill="#F8FAFC" />

    <!-- 60 个小刻度 -->
    <g>
      <line
        v-for="tick in 60"
        :key="'t' + tick"
        x1="100"
        :y1="tick % 5 === 0 ? 18 : 21"
        x2="100"
        y2="27"
        :stroke="tick % 5 === 0 ? '#334155' : '#CBD5E1'"
        :stroke-width="tick % 5 === 0 ? 3 : 1.5"
        stroke-linecap="round"
        :transform="`rotate(${tick * 6} 100 100)`"
      />
    </g>

    <!-- 1~12 数字刻度 -->
    <text
      v-for="n in 12"
      :key="'n' + n"
      :x="numPos(n).x"
      :y="numPos(n).y"
      text-anchor="middle"
      dominant-baseline="central"
      font-size="17"
      font-weight="800"
      fill="#1E293B"
    >
      {{ n }}
    </text>

    <!-- 时针（短而粗，统一红色） -->
    <line
      x1="100"
      y1="100"
      x2="100"
      y2="56"
      stroke="#EF4444"
      stroke-width="7.5"
      stroke-linecap="round"
      :transform="`rotate(${hourAngle} 100 100)`"
    />

    <!-- 分针（细而长，统一蓝色） -->
    <line
      x1="100"
      y1="100"
      x2="100"
      y2="34"
      stroke="#2563EB"
      stroke-width="4"
      stroke-linecap="round"
      :transform="`rotate(${minuteAngle} 100 100)`"
    />

    <!-- 中心圆点 -->
    <circle cx="100" cy="100" r="6" fill="#4F46E5" stroke="#FFFFFF" stroke-width="2" />
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  hour: { type: Number, default: 3 },
  minute: { type: Number, default: 0 },
  svgClass: { type: String, default: 'w-44 h-44 sm:w-52 sm:h-52 mx-auto' },
})

const size = 200
const minuteAngle = computed(() => props.minute * 6)
const hourAngle = computed(() => (props.hour % 12) * 30 + props.minute * 0.5)

function numPos(n) {
  const rad = ((n * 30 - 90) * Math.PI) / 180
  return {
    x: 100 + Math.cos(rad) * 63,
    y: 100 + Math.sin(rad) * 63,
  }
}
</script>
