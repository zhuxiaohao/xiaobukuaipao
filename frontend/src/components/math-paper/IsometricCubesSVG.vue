<template>
  <svg :viewBox="viewBox" class="w-56 sm:w-64 h-auto mx-auto select-none" role="img" :aria-label="`立体小正方体堆叠图（${cubes.length} 个）`">
    <!-- 按底面实际格子动态绘制阴影 -->
    <polygon
      v-for="sh in baseShadows"
      :key="sh.key"
      :points="sh.points"
      fill="#CBD5E1"
      opacity="0.55"
    />

    <!-- 按画家算法绘制所有小正方体：从下往上 (z 增)、从后往前 (y 增)、从左往右 (x 增) -->
    <g v-for="cube in cubes" :key="cube.key">
      <polygon
        :points="cube.top"
        fill="#93C5FD"
        stroke="#1E40AF"
        stroke-width="2"
        stroke-linejoin="round"
      />
      <polygon
        :points="cube.left"
        fill="#60A5FA"
        stroke="#1E40AF"
        stroke-width="2"
        stroke-linejoin="round"
      />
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

function project(x, y, z) {
  return {
    sx: (x - y) * dx,
    sy: (x + y) * dy - z * dz,
  }
}

const scene = computed(() => {
  const g = props.grid || []
  const cubes = []
  const baseShadows = []
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity

  const touch = (px, py) => {
    if (px < minX) minX = px
    if (px > maxX) maxX = px
    if (py < minY) minY = py
    if (py > maxY) maxY = py
  }

  for (let z = 0; z < g.length; z++) {
    const layer = g[z] || []
    for (let y = 0; y < layer.length; y++) {
      const row = layer[y] || []
      for (let x = 0; x < row.length; x++) {
        if (row[x] !== 1) continue
        const p = project(x, y, z)
        const cx = p.sx
        const cy = p.sy
        if (z === 0) {
          const shY = cy + dy * 2 + 4
          baseShadows.push({
            key: `sh-${y}-${x}`,
            points: `${cx},${shY - dy} ${cx + dx},${shY} ${cx},${shY + dy} ${cx - dx},${shY}`,
          })
          touch(cx - dx, shY - dy)
          touch(cx + dx, shY + dy)
        }
        touch(cx - dx, cy - dz)
        touch(cx + dx, cy + dy * 2)
        const top = `${cx},${cy - dz} ${cx + dx},${cy - dz + dy} ${cx},${cy - dz + dy * 2} ${cx - dx},${cy - dz + dy}`
        const left = `${cx - dx},${cy - dz + dy} ${cx},${cy - dz + dy * 2} ${cx},${cy + dy * 2} ${cx - dx},${cy + dy}`
        const right = `${cx},${cy - dz + dy * 2} ${cx + dx},${cy - dz + dy} ${cx + dx},${cy + dy} ${cx},${cy + dy * 2}`
        cubes.push({ key: `${z}-${y}-${x}`, top, left, right })
      }
    }
  }

  if (!cubes.length) {
    return { cubes: [], baseShadows: [], viewBox: '0 0 260 210' }
  }
  const pad = 16
  const vw = Math.max(180, maxX - minX + pad * 2)
  const vh = Math.max(140, maxY - minY + pad * 2)
  return {
    cubes,
    baseShadows,
    viewBox: `${minX - pad} ${minY - pad} ${vw} ${vh}`,
  }
})

const cubes = computed(() => scene.value.cubes)
const baseShadows = computed(() => scene.value.baseShadows)
const viewBox = computed(() => scene.value.viewBox)
</script>
