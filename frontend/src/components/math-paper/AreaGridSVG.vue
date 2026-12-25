<template>
  <div class="inline-flex flex-col items-center gap-2 max-w-full">
    <svg :viewBox="`0 0 ${svgW} ${svgH}`" class="w-full max-w-[320px] h-auto border-2 border-stone-200 rounded-2xl bg-white" role="img" :aria-label="`${cols}×${rows} 面积网格`">
      <rect
        v-for="cell in cells"
        :key="cell.key"
        :x="cell.x"
        :y="cell.y"
        :width="size"
        :height="size"
        :fill="selected.has(cell.key) ? '#fbbf24' : '#fafaf9'"
        stroke="#d6d3d1"
        stroke-width="1"
        class="cursor-pointer transition-colors"
        @click="toggle(cell.key)"
      />
    </svg>
    <div class="text-xs font-extrabold text-stone-600">
      已选面积：<span class="text-amber-600">{{ selected.size }}</span> 平方单位
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'

const props = defineProps({
  cols: { type: Number, default: 6 },
  rows: { type: Number, default: 4 },
  size: { type: Number, default: 36 },
})

const selected = ref(new Set())
const svgW = computed(() => props.cols * props.size)
const svgH = computed(() => props.rows * props.size)

const cells = computed(() => {
  const out = []
  for (let r = 0; r < props.rows; r++) {
    for (let c = 0; c < props.cols; c++) {
      out.push({ key: `${r}-${c}`, x: c * props.size, y: r * props.size })
    }
  }
  return out
})

function toggle(key) {
  const next = new Set(selected.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  selected.value = next
}
</script>
