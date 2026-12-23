<template>
  <div class="max-w-md mx-auto select-none space-y-3">
    <div class="relative">
      <div class="grid grid-cols-2 gap-12 items-center relative z-10">
        <!-- 左侧卡片 -->
        <div class="space-y-3">
          <button
            v-for="item in leftItems"
            :key="'L-' + item.id"
            type="button"
            class="btn-bounce w-full h-20 rounded-2xl border-3 p-2 flex items-center justify-center font-extrabold text-2xl transition"
            :class="leftCardClass(item.id)"
            @click="onSelectLeft(item.id)"
          >
            <ClockSVG v-if="item.clock" :hour="item.clock.hour" :minute="item.clock.minute" svg-class="w-16 h-16" />
            <span v-else>{{ item.label }}</span>
          </button>
        </div>

        <!-- 右侧卡片 -->
        <div class="space-y-3">
          <button
            v-for="item in rightItems"
            :key="'R-' + item.id"
            type="button"
            class="btn-bounce w-full h-20 rounded-2xl border-3 p-2 flex items-center justify-center font-extrabold text-2xl transition"
            :class="rightCardClass(item.id)"
            @click="onSelectRight(item.id)"
          >
            {{ item.label }}
          </button>
        </div>
      </div>

      <!-- 中间动态 SVG 连线（仅覆盖卡片区域，端点精准居中对齐） -->
      <svg class="absolute inset-0 w-full h-full pointer-events-none z-0" viewBox="0 0 100 100" preserveAspectRatio="none">
        <line
          v-for="(line, idx) in svgLines"
          :key="idx"
          :x1="44"
          :y1="line.y1"
          :x2="56"
          :y2="line.y2"
          :stroke="line.color"
          stroke-width="2.5"
          stroke-linecap="round"
          vector-effect="non-scaling-stroke"
        />
      </svg>
    </div>

    <div class="text-center text-xs font-bold text-stone-400">
      先点左边，再点右边连线；再点已连线卡片可取消
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import ClockSVG from './ClockSVG.vue'

const props = defineProps({
  leftItems: { type: Array, default: () => [] },
  rightItems: { type: Array, default: () => [] },
  modelValue: { type: Array, default: () => [] }, // ["leftId:rightId", ...]
})
const emit = defineEmits(['update:modelValue'])

const COLORS = ['#6366F1', '#10B981', '#F59E0B', '#EC4899']
const selectedLeft = ref(null)

const pairMap = computed(() => {
  const m = new Map()
  for (const p of props.modelValue || []) {
    const [l, r] = String(p).split(':')
    if (l && r) m.set(l, r)
  }
  return m
})

const rightToLeft = computed(() => {
  const m = new Map()
  for (const [l, r] of pairMap.value.entries()) m.set(r, l)
  return m
})

const svgLines = computed(() => {
  const out = []
  const lLen = Math.max(1, props.leftItems.length)
  const rLen = Math.max(1, props.rightItems.length)
  let colorIdx = 0
  for (const [l, r] of pairMap.value.entries()) {
    const li = props.leftItems.findIndex((it) => it.id === l)
    const ri = props.rightItems.findIndex((it) => it.id === r)
    if (li < 0 || ri < 0) continue
    out.push({
      y1: ((li + 0.5) / lLen) * 100,
      y2: ((ri + 0.5) / rLen) * 100,
      color: COLORS[colorIdx++ % COLORS.length],
    })
  }
  return out
})

function leftCardClass(id) {
  if (selectedLeft.value === id) return 'bg-indigo-100 border-indigo-500 text-indigo-900 scale-105'
  if (pairMap.value.has(id)) return 'bg-emerald-50 border-emerald-400 text-emerald-900'
  return 'bg-white border-stone-200 text-stone-800'
}

function rightCardClass(id) {
  if (rightToLeft.value.has(id)) return 'bg-emerald-50 border-emerald-400 text-emerald-900'
  return 'bg-white border-stone-200 text-stone-800'
}

function onSelectLeft(id) {
  // 点击已连线的左侧卡片则取消该连线
  if (pairMap.value.has(id)) {
    emit(
      'update:modelValue',
      (props.modelValue || []).filter((p) => !String(p).startsWith(`${id}:`)),
    )
    return
  }
  selectedLeft.value = selectedLeft.value === id ? null : id
}

function onSelectRight(rid) {
  if (!selectedLeft.value) {
    // 没选中左侧时，点击已连线右侧可取消
    if (rightToLeft.value.has(rid)) {
      emit(
        'update:modelValue',
        (props.modelValue || []).filter((p) => !String(p).endsWith(`:${rid}`)),
      )
    }
    return
  }
  const lid = selectedLeft.value
  const cleaned = (props.modelValue || []).filter((p) => {
    const [l, r] = String(p).split(':')
    return l !== lid && r !== rid
  })
  cleaned.push(`${lid}:${rid}`)
  selectedLeft.value = null
  emit('update:modelValue', cleaned)
}
</script>
