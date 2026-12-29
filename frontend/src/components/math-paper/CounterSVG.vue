<template>
  <div class="space-y-2 text-center">
    <svg viewBox="0 0 260 190" class="w-60 sm:w-64 h-auto mx-auto select-none" role="img" :aria-label="`计数器：十位 ${tens} 颗，个位 ${ones} 颗`">
      <!-- 十位杆与个位杆 -->
      <rect x="74" y="24" width="12" height="122" rx="6" fill="#CBD5E1" stroke="#64748B" stroke-width="2" />
      <rect x="174" y="24" width="12" height="122" rx="6" fill="#CBD5E1" stroke="#64748B" stroke-width="2" />

      <!-- 底座 -->
      <rect x="24" y="142" width="212" height="20" rx="8" fill="#D97706" stroke="#92400E" stroke-width="2.5" />
      <text x="80" y="180" text-anchor="middle" font-size="14" font-weight="800" fill="#B45309">十位</text>
      <text x="180" y="180" text-anchor="middle" font-size="14" font-weight="800" fill="#0369A1">个位</text>

      <!-- 十位算珠（最多 9 颗，实际一年级通常 0~2） -->
      <g v-for="i in tens" :key="'t' + i">
        <ellipse
          cx="80"
          :cy="134 - (i - 1) * 12"
          rx="20"
          ry="6"
          fill="#F59E0B"
          stroke="#B45309"
          stroke-width="1.8"
        />
      </g>

      <!-- 个位算珠 -->
      <g v-for="i in ones" :key="'o' + i">
        <ellipse
          cx="180"
          :cy="134 - (i - 1) * 12"
          rx="20"
          ry="6"
          fill="#38BDF8"
          stroke="#0284C7"
          stroke-width="1.8"
        />
      </g>
    </svg>

    <!-- 交互拨珠大按钮（热区 >= 48px） -->
    <div v-if="interactive" class="grid grid-cols-2 gap-3 max-w-[260px] mx-auto">
      <div class="bg-amber-50 border-2 border-amber-200 rounded-2xl p-2 flex items-center justify-between gap-1">
        <button
          type="button"
          class="btn-bounce w-12 h-12 rounded-xl bg-white border border-amber-300 text-xl font-extrabold text-amber-800"
          @click="$emit('update:tens', Math.max(0, tens - 1))"
        >
          −
        </button>
        <span class="text-lg font-extrabold text-amber-900 tabular-nums">{{ tens }}</span>
        <button
          type="button"
          class="btn-bounce w-12 h-12 rounded-xl bg-amber-500 text-white text-xl font-extrabold"
          @click="$emit('update:tens', Math.min(3, tens + 1))"
        >
          ＋
        </button>
      </div>
      <div class="bg-sky-50 border-2 border-sky-200 rounded-2xl p-2 flex items-center justify-between gap-1">
        <button
          type="button"
          class="btn-bounce w-12 h-12 rounded-xl bg-white border border-sky-300 text-xl font-extrabold text-sky-800"
          @click="$emit('update:ones', Math.max(0, ones - 1))"
        >
          −
        </button>
        <span class="text-lg font-extrabold text-sky-900 tabular-nums">{{ ones }}</span>
        <button
          type="button"
          class="btn-bounce w-12 h-12 rounded-xl bg-sky-500 text-white text-xl font-extrabold"
          @click="$emit('update:ones', Math.min(9, ones + 1))"
        >
          ＋
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
defineProps({
  tens: { type: Number, default: 1 },
  ones: { type: Number, default: 0 },
  interactive: { type: Boolean, default: false },
})
defineEmits(['update:tens', 'update:ones'])
</script>
