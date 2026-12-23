<template>
  <svg viewBox="0 0 260 210" class="w-56 sm:w-64 h-auto mx-auto select-none">
    <!-- 底面阴影投影 -->
    <polygon points="130,185 45,142 130,102 215,142" fill="#E2E8F0" opacity="0.6" />

    <!-- 按画家算法绘制所有小正方体：从后往前 (y 增)、从左往右 (x 增)、从下往上 (z 增) -->
    <g v-for="cube in cubes" :key="cube.key">
      <!-- 顶面（最亮） -->
      <polygon
        :points="cube.top"
        fill="#93C5FD"
        stroke="#1E40AF"
        stroke-width="2"
        stroke-linejoin="round"
      />
      <!-- 左面（中等明度） -->
      <polygon
        :points="cube.left"
        fill="#60A5FA"
        stroke="#1E40AF"
        stroke-width="2"
        stroke-linejoin="round"
      />
      <!-- 右面（最暗） -->
      <polygon
        :points="cube.right"
        fill="#3B82F6"
        stroke="#1E40AF"
        stroke-width="2"
        stroke-linejoin="round"
      />
    </g>
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  grid: { type: Array, default: () => [] },
})

const dx = 34
const dy = 17
const dz = 32
const originX = 130
const originY = 128

function project(x, y, z) {
  return {
    sx: originX + (x - y) * dx,
    sy: originY + (x + y) * dy - z * dz,
  }
}

const cubes = computed(() => {
  const g = props.grid || []
  const list = []
  for (let z = 0; z < g.length; z++) {
    const layer = g[z] || []
    for (let y = 0; y < layer.length; y++) {
      const row = layer[y] || []
      for (let x = 0; x < row.length; x++) {
        if (row[x] !== 1) continue
        const p = project(x, y, z)
        const cx = p.sx
        const cy = p.sy
        const top = `${cx},${cy - dz} ${cx + dx},${cy - dz + dy} ${cx},${cy - dz + dy * 2} ${cx - dx},${cy - dz + dy}`
        const left = `${cx - dx},${cy - dz + dy} ${cx},${cy - dz + dy * 2} ${cx},${cy + dy * 2} ${cx - dx},${cy + dy}`
        const right = `${cx},${cy - dz + dy * 2} ${cx + dx},${cy - dz + dy} ${cx + dx},${cy + dy} ${cx},${cy + dy * 2}`
        list.push({ key: `${z}-${y}-${x}`, top, left, right })
      }
    }
  }
  return list
})
</script>
