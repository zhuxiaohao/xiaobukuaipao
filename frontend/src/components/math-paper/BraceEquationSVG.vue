<template>
  <svg :viewBox="`0 0 ${vbWidth} ${vbHeight}`" class="w-full max-w-[440px] mx-auto h-auto select-none" role="img" :aria-label="totalLabel ? `大括号图解：${totalLabel}` : '大括号图解算式'">
    <!-- 左组图标 -->
    <g>
      <rect
        v-if="mode === 'sub_part' && leftLabel"
        x="10"
        y="12"
        :width="leftBoxW"
        :height="boxH"
        rx="14"
        fill="#FEF3C7"
        fill-opacity="0.5"
        stroke="#D97706"
        stroke-width="2"
        stroke-dasharray="6 4"
      />
      <g v-for="(pt, idx) in leftPoints" :key="'L' + idx">
        <use :href="iconHref" :x="pt.x" :y="pt.y" width="34" height="34" />
      </g>
      <text
        v-if="leftLabel"
        :x="10 + leftBoxW / 2"
        :y="12 + boxH + 18"
        text-anchor="middle"
        font-size="16"
        font-weight="800"
        fill="#B45309"
      >
        {{ leftLabel }}
      </text>
    </g>

    <!-- 右组图标 -->
    <g v-if="rightCount > 0">
      <rect
        v-if="mode === 'sub_part'"
        :x="rightStartX - 6"
        y="12"
        :width="rightBoxW + 12"
        :height="boxH"
        rx="14"
        fill="#E0F2FE"
        fill-opacity="0.85"
        stroke="#0284C7"
        stroke-width="2.5"
        stroke-dasharray="6 4"
      />
      <!-- sub_part（求部分）隐藏右组图标，防止数图泄题且避免与 ?个 重叠 -->
      <template v-if="mode !== 'sub_part'">
        <g v-for="(pt, idx) in rightPoints" :key="'R' + idx">
          <use :href="iconHref" :x="pt.x" :y="pt.y" width="34" height="34" :opacity="mode === 'sub_cross' ? 0.55 : 1" />
          <!-- 划掉减法红斜线 -->
          <line
            v-if="mode === 'sub_cross'"
            :x1="pt.x + 4"
            :y1="pt.y + 30"
            :x2="pt.x + 30"
            :y2="pt.y + 4"
            stroke="#DC2626"
            stroke-width="3.5"
            stroke-linecap="round"
          />
        </g>
      </template>
      <text
        v-if="rightLabel"
        :x="rightStartX + rightBoxW / 2"
        :y="12 + boxH / 2 + 8"
        text-anchor="middle"
        font-size="24"
        font-weight="900"
        fill="#0369A1"
      >
        {{ rightLabel }}
      </text>
    </g>

    <!-- 底部大括号 -->
    <g v-if="bracePosition === 'bottom' && totalLabel">
      <path
        :d="bracePath"
        fill="none"
        stroke="#475569"
        stroke-width="3"
        stroke-linecap="round"
      />
      <rect
        :x="vbWidth / 2 - 34"
        :y="braceY + 14"
        width="68"
        height="28"
        rx="14"
        fill="#FEF3C7"
        stroke="#F59E0B"
        stroke-width="2"
      />
      <text
        :x="vbWidth / 2"
        :y="braceY + 34"
        text-anchor="middle"
        font-size="16"
        font-weight="900"
        fill="#92400E"
      >
        {{ totalLabel }}
      </text>
    </g>
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  asset: { type: String, default: 'apple' },
  mode: { type: String, default: 'add_total' }, // count_only | add_total | sub_part | sub_cross
  leftCount: { type: Number, default: 4 },
  rightCount: { type: Number, default: 3 },
  bracePosition: { type: String, default: 'bottom' },
  totalLabel: { type: String, default: '' },
  leftLabel: { type: String, default: '' },
  rightLabel: { type: String, default: '' },
})

const iconHref = computed(() => `#mp-icon-${props.asset}`)
const cols = 5
const cell = 38

function gridPoints(count, offsetX, offsetY) {
  const pts = []
  for (let i = 0; i < count; i++) {
    const r = Math.floor(i / cols)
    const c = i % cols
    pts.push({ x: offsetX + c * cell, y: offsetY + r * cell })
  }
  return pts
}

const leftCols = computed(() => Math.min(cols, Math.max(1, props.leftCount)))
const leftRows = computed(() => Math.max(1, Math.ceil(props.leftCount / cols)))
const rightCols = computed(() => (props.rightCount > 0 ? Math.min(cols, props.rightCount) : 0))
const rightRows = computed(() => (props.rightCount > 0 ? Math.ceil(props.rightCount / cols) : 0))
const maxRows = computed(() => Math.max(leftRows.value, rightRows.value, 1))

const leftBoxW = computed(() => leftCols.value * cell + 8)
// sub_part 模式下右框使用固定美观宽度，避免看框大小猜出答案数量
const rightBoxW = computed(() =>
  props.mode === 'sub_part' ? 96 : rightCols.value ? rightCols.value * cell + 8 : 0,
)
const gap = computed(() => (props.rightCount > 0 ? 28 : 0))
const rightStartX = computed(() => 20 + leftBoxW.value + gap.value)
const boxH = computed(() => maxRows.value * cell + 16)

const vbWidth = computed(() => Math.max(240, 20 + leftBoxW.value + gap.value + rightBoxW.value + 24))
const braceY = computed(() => 18 + boxH.value + (props.leftLabel ? 24 : 6))
const vbHeight = computed(() => (props.bracePosition === 'bottom' && props.totalLabel ? braceY.value + 48 : 20 + boxH.value + 16))

const leftPoints = computed(() => gridPoints(props.leftCount, 18, 20))
const rightPoints = computed(() => gridPoints(props.rightCount, rightStartX.value + 4, 20))

const bracePath = computed(() => {
  const x1 = 22
  const x2 = vbWidth.value - 22
  const xm = vbWidth.value / 2
  const y = braceY.value
  return `M ${x1} ${y - 4} Q ${x1} ${y + 6} ${x1 + 14} ${y + 6} L ${xm - 12} ${y + 6} Q ${xm} ${y + 6} ${xm} ${y + 14} Q ${xm} ${y + 6} ${xm + 12} ${y + 6} L ${x2 - 14} ${y + 6} Q ${x2} ${y + 6} ${x2} ${y - 4}`
})
</script>
