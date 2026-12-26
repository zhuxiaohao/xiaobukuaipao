<template>
  <div class="relative min-w-0">
    <div
      ref="trackRef"
      class="overflow-x-auto no-scrollbar scroll-smooth"
      :class="trackClass"
      @scroll.passive="updateScrollState"
    >
      <slot />
    </div>

    <!-- 动态左侧渐隐遮罩：仅在可左滑时出现 -->
    <div
      aria-hidden="true"
      class="pointer-events-none absolute left-0 top-0 bottom-0 w-6 rounded-l-2xl bg-gradient-to-r to-transparent transition-opacity duration-200"
      :class="[leftFadeClass, canScrollLeft ? 'opacity-100' : 'opacity-0']"
    ></div>

    <!-- 动态右侧渐隐遮罩（可选轻箭头提示）：滑到末尾自动消失，不遮挡选中项 -->
    <div
      aria-hidden="true"
      class="pointer-events-none absolute right-0 top-0 bottom-0 rounded-r-2xl bg-gradient-to-l to-transparent flex items-center justify-end pr-0.5 transition-opacity duration-200"
      :class="[rightFadeClass, showChevronHint ? 'w-8' : 'w-7', canScrollRight ? 'opacity-100' : 'opacity-0']"
    >
      <span v-if="showChevronHint" class="text-[11px] font-black text-stone-400/90 leading-none select-none">›</span>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onActivated, onBeforeUnmount } from 'vue'
import { useManagedTimers } from '../../composables/useManagedTimers.js'

const { setTimeoutSafe } = useManagedTimers()

const props = defineProps({
  /** 当前激活项标识；变化时自动居中对应 [data-pill-active="true"] 按钮 */
  activeKey: { type: [String, Number], default: '' },
  /** 渐隐遮罩起色类（需与容器背景一致） */
  fadeFromClass: { type: String, default: 'from-white' },
  /** 可选左侧渐隐起色（用于渐变背景容器，默认复用 fadeFromClass） */
  fadeLeftClass: { type: String, default: '' },
  /** 可选右侧渐隐起色（用于渐变背景容器，默认复用 fadeFromClass） */
  fadeRightClass: { type: String, default: '' },
  /** 滚动轨道额外 class */
  trackClass: { type: String, default: 'flex items-center gap-1.5 pb-1' },
  /** 可右滑时是否展示极轻量右箭头提示 */
  showChevronHint: { type: Boolean, default: false },
})

const leftFadeClass = computed(() => props.fadeLeftClass || props.fadeFromClass)
const rightFadeClass = computed(() => props.fadeRightClass || props.fadeFromClass)

const trackRef = ref(null)
const canScrollLeft = ref(false)
const canScrollRight = ref(false)
let resizeObserver = null
let rafId = null

function updateScrollState() {
  const el = trackRef.value
  if (!el) return
  canScrollLeft.value = el.scrollLeft > 4
  canScrollRight.value = el.scrollLeft + el.clientWidth < el.scrollWidth - 4
}

function centerActivePill(smooth = true) {
  const el = trackRef.value
  if (!el) return
  const active = el.querySelector('[data-pill-active="true"], [aria-selected="true"]')
  if (!active) {
    updateScrollState()
    return
  }
  const elRect = el.getBoundingClientRect()
  const activeRect = active.getBoundingClientRect()
  const currentScroll = el.scrollLeft
  const activeLeftInTrack = activeRect.left - elRect.left + currentScroll
  const targetLeft = activeLeftInTrack - (el.clientWidth - activeRect.width) / 2
  const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth)
  const clamped = Math.max(0, Math.min(maxScroll, targetLeft))
  el.scrollTo({ left: clamped, behavior: smooth ? 'smooth' : 'auto' })
  if (rafId) cancelAnimationFrame(rafId)
  rafId = requestAnimationFrame(updateScrollState)
  setTimeoutSafe(updateScrollState, smooth ? 320 : 60)
}

watch(
  () => props.activeKey,
  () => {
    nextTick(() => centerActivePill(true))
  },
)

onMounted(() => {
  nextTick(() => {
    updateScrollState()
    centerActivePill(false)
  })
  if (typeof ResizeObserver !== 'undefined' && trackRef.value) {
    resizeObserver = new ResizeObserver(() => {
      updateScrollState()
    })
    resizeObserver.observe(trackRef.value)
  }
})

onActivated(() => {
  nextTick(() => {
    updateScrollState()
    centerActivePill(false)
  })
})

onBeforeUnmount(() => {
  if (rafId) cancelAnimationFrame(rafId)
  if (resizeObserver) {
    resizeObserver.disconnect()
    resizeObserver = null
  }
})

defineExpose({ updateScrollState, centerActivePill })
</script>
