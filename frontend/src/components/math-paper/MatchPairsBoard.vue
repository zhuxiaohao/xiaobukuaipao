<template>
  <div class="max-w-md lg:max-w-none w-full mx-auto select-none space-y-3">
    <div ref="boardRef" class="relative">
      <div class="grid grid-cols-2 gap-6 xs:gap-8 sm:gap-12 items-center relative z-10">
        <!-- 左侧卡片 -->
        <div class="space-y-2.5 sm:space-y-3 min-w-0">
          <button
            v-for="item in leftItems"
            :key="'L-' + item.id"
            :ref="(el) => setLeftRef(item.id, el)"
            type="button"
            class="btn-bounce w-full h-16 sm:h-20 rounded-2xl border-2 px-1.5 sm:px-2 py-2 flex items-center justify-center font-extrabold text-base xs:text-xl sm:text-2xl transition overflow-hidden"
            :class="leftCardClass(item.id)"
            @click="onSelectLeft(item.id)"
          >
            <ClockSVG v-if="item.clock" :hour="item.clock.hour" :minute="item.clock.minute" svg-class="w-12 h-12 sm:w-16 sm:h-16" />
            <span v-else class="truncate">{{ item.label }}</span>
          </button>
        </div>

        <!-- 右侧卡片 -->
        <div class="space-y-2.5 sm:space-y-3 min-w-0">
          <button
            v-for="item in rightItems"
            :key="'R-' + item.id"
            :ref="(el) => setRightRef(item.id, el)"
            type="button"
            class="btn-bounce w-full h-16 sm:h-20 rounded-2xl border-2 px-1.5 sm:px-2 py-2 flex items-center justify-center font-extrabold text-base xs:text-xl sm:text-2xl transition overflow-hidden"
            :class="rightCardClass(item.id)"
            @click="onSelectRight(item.id)"
          >
            <span class="truncate">{{ item.label }}</span>
          </button>
        </div>
      </div>

      <!-- 中间动态 SVG 连线（基于真实渲染卡片边缘坐标，任意屏宽精准对齐） -->
      <svg
        class="absolute inset-0 w-full h-full pointer-events-none z-0"
        :viewBox="`0 0 ${svgBox.w} ${svgBox.h}`"
        preserveAspectRatio="none"
      >
        <line
          v-for="(line, idx) in svgLines"
          :key="idx"
          :x1="line.x1"
          :y1="line.y1"
          :x2="line.x2"
          :y2="line.y2"
          :stroke="line.color"
          stroke-width="3"
          stroke-linecap="round"
          class="transition-opacity duration-200"
        />
      </svg>
    </div>

    <div class="text-center text-xs font-bold text-stone-400">
      先点左边，再点右边连线；再点已连线卡片可取消
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import ClockSVG from './ClockSVG.vue'

const props = defineProps({
  leftItems: { type: Array, default: () => [] },
  rightItems: { type: Array, default: () => [] },
  modelValue: { type: Array, default: () => [] }, // ["leftId:rightId", ...]
})
const emit = defineEmits(['update:modelValue'])

const COLORS = ['#0284C7', '#10B981', '#F59E0B', '#EC4899']
const selectedLeft = ref(null)
const boardRef = ref(null)
const leftEls = new Map()
const rightEls = new Map()
const svgBox = reactive({ w: 300, h: 200 })
const layoutTick = ref(0)
let ro = null

function setLeftRef(id, el) {
  if (el) leftEls.set(id, el)
  else leftEls.delete(id)
}
function setRightRef(id, el) {
  if (el) rightEls.set(id, el)
  else rightEls.delete(id)
}

function measureBoard() {
  const board = boardRef.value
  if (!board) return
  const rect = board.getBoundingClientRect()
  if (rect.width > 0 && rect.height > 0) {
    svgBox.w = rect.width
    svgBox.h = rect.height
    layoutTick.value++
  }
}

onMounted(() => {
  nextTick(measureBoard)
  if (typeof ResizeObserver !== 'undefined' && boardRef.value) {
    ro = new ResizeObserver(measureBoard)
    ro.observe(boardRef.value)
  }
})
onBeforeUnmount(() => {
  if (ro) {
    ro.disconnect()
    ro = null
  }
})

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

watch([() => props.leftItems, () => props.rightItems, () => props.modelValue], () => {
  nextTick(measureBoard)
})

const svgLines = computed(() => {
  // 依赖 layoutTick 以在视口缩放后重算真实卡片边缘
  void layoutTick.value
  const board = boardRef.value
  const boardRect = board ? board.getBoundingClientRect() : null
  const out = []
  let colorIdx = 0
  for (const [l, r] of pairMap.value.entries()) {
    const lEl = leftEls.get(l)
    const rEl = rightEls.get(r)
    if (boardRect && lEl && rEl && boardRect.width > 0 && boardRect.height > 0) {
      const lr = lEl.getBoundingClientRect()
      const rr = rEl.getBoundingClientRect()
      out.push({
        x1: lr.right - boardRect.left,
        y1: lr.top - boardRect.top + lr.height / 2,
        x2: rr.left - boardRect.left,
        y2: rr.top - boardRect.top + rr.height / 2,
        color: COLORS[colorIdx++ % COLORS.length],
      })
    }
  }
  return out
})

function leftCardClass(id) {
  if (selectedLeft.value === id) return 'bg-sky-100 border-sky-500 text-sky-900 ring-2 ring-sky-400 shadow-sm'
  if (pairMap.value.has(id)) return 'bg-emerald-50 border-emerald-400 text-emerald-900'
  return 'bg-white border-stone-200 text-stone-800'
}

function rightCardClass(id) {
  if (rightToLeft.value.has(id)) return 'bg-emerald-50 border-emerald-400 text-emerald-900'
  return 'bg-white border-stone-200 text-stone-800'
}

function onSelectLeft(id) {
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
