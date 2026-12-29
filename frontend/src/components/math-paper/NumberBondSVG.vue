<template>
  <!-- 三节点分与合 -->
  <svg v-if="variant === 'tri'" viewBox="0 0 240 165" class="w-56 h-auto mx-auto select-none" role="img" :aria-label="`分与合图解：总数 ${blankPos === 'whole' ? '?' : whole}，分作 ${blankPos === 'left' ? '?' : left} 和 ${blankPos === 'right' ? '?' : right}`">
    <line x1="120" y1="54" x2="62" y2="118" stroke="#64748B" stroke-width="4" stroke-linecap="round" />
    <line x1="120" y1="54" x2="178" y2="118" stroke="#64748B" stroke-width="4" stroke-linecap="round" />

    <!-- 顶部总数 -->
    <circle cx="120" cy="36" r="26" :fill="blankPos === 'whole' ? '#FEF3C7' : '#DBEAFE'" :stroke="blankPos === 'whole' ? '#F59E0B' : '#2563EB'" stroke-width="3.5" />
    <text x="120" y="43" text-anchor="middle" font-size="22" font-weight="900" :fill="blankPos === 'whole' ? '#B45309' : '#1E3A8A'">
      {{ blankPos === 'whole' ? (slotValues[0] || '?') : whole }}
    </text>

    <!-- 左下 -->
    <circle cx="62" cy="126" r="24" :fill="blankPos === 'left' ? '#FEF3C7' : '#DCFCE7'" :stroke="blankPos === 'left' ? '#F59E0B' : '#16A34A'" stroke-width="3.5" />
    <text x="62" y="133" text-anchor="middle" font-size="20" font-weight="900" :fill="blankPos === 'left' ? '#B45309' : '#14532D'">
      {{ blankPos === 'left' ? (slotValues[0] || '?') : left }}
    </text>

    <!-- 右下 -->
    <circle cx="178" cy="126" r="24" :fill="blankPos === 'right' ? '#FEF3C7' : '#DCFCE7'" :stroke="blankPos === 'right' ? '#F59E0B' : '#16A34A'" stroke-width="3.5" />
    <text x="178" y="133" text-anchor="middle" font-size="20" font-weight="900" :fill="blankPos === 'right' ? '#B45309' : '#14532D'">
      {{ blankPos === 'right' ? (slotValues[0] || '?') : right }}
    </text>
  </svg>

  <!-- 凑十法五节点图解 -->
  <svg v-else viewBox="0 0 320 190" class="w-full max-w-[340px] h-auto mx-auto select-none" role="img" :aria-label="`凑十法图解：${a} + ${b}`">
    <!-- 顶部算式 -->
    <text x="72" y="40" text-anchor="middle" font-size="30" font-weight="900" fill="#1E293B">{{ a }}</text>
    <text x="115" y="38" text-anchor="middle" font-size="26" font-weight="900" fill="#64748B">+</text>
    <text x="158" y="40" text-anchor="middle" font-size="30" font-weight="900" fill="#1E293B">{{ b }}</text>
    <text x="200" y="38" text-anchor="middle" font-size="26" font-weight="900" fill="#64748B">=</text>
    <rect x="220" y="12" width="54" height="40" rx="10" fill="#FEF3C7" stroke="#F59E0B" stroke-width="3" />
    <text x="247" y="40" text-anchor="middle" font-size="24" font-weight="900" fill="#B45309">{{ slotValues[2] || '?' }}</text>

    <!-- 拆分 b -->
    <line x1="158" y1="50" x2="122" y2="96" stroke="#64748B" stroke-width="3.5" stroke-linecap="round" />
    <line x1="158" y1="50" x2="194" y2="96" stroke="#64748B" stroke-width="3.5" stroke-linecap="round" />

    <!-- 拆出 need 框 -->
    <rect x="98" y="96" width="48" height="38" rx="10" fill="#E0F2FE" stroke="#0284C7" stroke-width="3" />
    <text x="122" y="122" text-anchor="middle" font-size="22" font-weight="900" fill="#0369A1">{{ slotValues[0] || '?' }}</text>

    <!-- 剩下 rest 框 -->
    <rect x="170" y="96" width="48" height="38" rx="10" fill="#DCFCE7" stroke="#16A34A" stroke-width="3" />
    <text x="194" y="122" text-anchor="middle" font-size="22" font-weight="900" fill="#15803D">{{ slotValues[1] || '?' }}</text>

    <!-- a 与 need 连线汇成 10 -->
    <path d="M 72 52 L 72 152 L 122 152 L 122 136" fill="none" stroke="#0284C7" stroke-width="3.5" stroke-linejoin="round" />
    <rect x="74" y="140" width="46" height="30" rx="15" fill="#E0F2FE" stroke="#0284C7" stroke-width="2.5" />
    <text x="97" y="161" text-anchor="middle" font-size="18" font-weight="900" fill="#0369A1">10</text>

    <text x="205" y="164" text-anchor="middle" font-size="13" font-weight="800" fill="#64748B">10 + {{ slotValues[1] || '□' }} = {{ slotValues[2] || '□' }}</text>
  </svg>
</template>

<script setup>
defineProps({
  variant: { type: String, default: 'tri' }, // tri | make10
  whole: { type: Number, default: 5 },
  left: { type: Number, default: 2 },
  right: { type: Number, default: 3 },
  blankPos: { type: String, default: 'whole' },
  a: { type: Number, default: 9 },
  b: { type: Number, default: 4 },
  need: { type: Number, default: 1 },
  rest: { type: Number, default: 3 },
  sum: { type: Number, default: 13 },
  slotValues: { type: Array, default: () => [] },
})
</script>
