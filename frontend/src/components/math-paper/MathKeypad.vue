<template>
  <div class="bg-white/95 border-2 border-indigo-200 rounded-3xl p-2 sm:p-3 shadow-sm max-w-md lg:max-w-none w-full mx-auto space-y-2 sm:space-y-2.5 select-none touch-manipulation">
    <!-- 运算符行（比大小 / 完整算式 / 小数与负数） -->
    <div v-if="keyboardType === 'compare'" class="grid grid-cols-3 gap-1.5 sm:gap-2.5">
      <button
        v-for="op in ['>', '=', '<']"
        :key="op"
        type="button"
        class="btn-bounce h-11 xs:h-12 sm:h-14 rounded-2xl bg-amber-100 border-2 border-amber-300 text-xl sm:text-2xl font-extrabold text-amber-900"
        @click="$emit('input', op)"
      >
        {{ op }}
      </button>
    </div>

    <div v-else-if="keyboardType === 'math_full'" class="grid grid-cols-3 gap-1.5 sm:gap-2.5">
      <button
        v-for="op in ['+', '-', '=']"
        :key="op"
        type="button"
        class="btn-bounce h-11 xs:h-12 sm:h-14 rounded-2xl bg-amber-100 border-2 border-amber-300 text-xl sm:text-2xl font-extrabold text-amber-900"
        @click="$emit('input', op)"
      >
        {{ op }}
      </button>
    </div>

    <div v-else-if="keyboardType === 'fraction'" class="grid grid-cols-2 gap-1.5 sm:gap-2.5">
      <button
        type="button"
        class="btn-bounce h-11 xs:h-12 sm:h-14 rounded-2xl bg-amber-100 border-2 border-amber-300 text-lg sm:text-2xl font-extrabold text-amber-900"
        @click="$emit('input', '/')"
      >
        / 分数线
      </button>
      <button
        type="button"
        class="btn-bounce h-11 xs:h-12 sm:h-14 rounded-2xl bg-amber-100 border-2 border-amber-300 text-lg sm:text-2xl font-extrabold text-amber-900"
        @click="$emit('input', '-')"
      >
        − 负号
      </button>
    </div>

    <div v-else-if="keyboardType === 'time'" class="grid grid-cols-2 gap-1.5 sm:gap-2.5">
      <button
        type="button"
        class="btn-bounce h-11 xs:h-12 sm:h-14 rounded-2xl bg-amber-100 border-2 border-amber-300 text-lg sm:text-2xl font-extrabold text-amber-900"
        @click="$emit('input', ':')"
      >
        : 时/分
      </button>
      <button
        type="button"
        class="btn-bounce h-11 xs:h-12 sm:h-14 rounded-2xl bg-amber-100 border-2 border-amber-300 text-lg sm:text-2xl font-extrabold text-amber-900"
        @click="$emit('input', '-')"
      >
        − 负号
      </button>
    </div>

    <div v-else-if="keyboardType === 'decimal'" class="grid grid-cols-2 gap-1.5 sm:gap-2.5">
      <button
        type="button"
        class="btn-bounce h-11 xs:h-12 sm:h-14 rounded-2xl bg-amber-100 border-2 border-amber-300 text-lg sm:text-2xl font-extrabold text-amber-900"
        @click="$emit('input', '.')"
      >
        . 小数点
      </button>
      <button
        type="button"
        class="btn-bounce h-11 xs:h-12 sm:h-14 rounded-2xl bg-amber-100 border-2 border-amber-300 text-lg sm:text-2xl font-extrabold text-amber-900"
        @click="$emit('input', '-')"
      >
        − 负号
      </button>
    </div>

    <!-- 数字键（绝不唤起系统软键盘） -->
    <div v-if="keyboardType !== 'compare'" class="grid grid-cols-5 gap-1.5 sm:gap-2">
      <button
        v-for="n in [1, 2, 3, 4, 5, 6, 7, 8, 9, 0]"
        :key="n"
        type="button"
        class="btn-bounce h-11 xs:h-12 sm:h-14 rounded-2xl bg-sky-50 border-2 border-sky-200 text-lg sm:text-xl font-extrabold text-sky-900 active:bg-sky-200"
        @click="$emit('input', String(n))"
      >
        {{ n }}
      </button>
    </div>

    <div class="grid gap-1.5 sm:gap-2" :class="keyboardType === 'compare' ? 'grid-cols-2' : 'grid-cols-3'">
      <button
        type="button"
        class="btn-bounce h-11 xs:h-12 sm:h-14 rounded-2xl bg-stone-100 border-2 border-stone-200 text-xs sm:text-sm font-extrabold text-stone-700"
        @click="$emit('backspace')"
      >
        ⌫ 退格
      </button>
      <button
        type="button"
        class="btn-bounce h-11 xs:h-12 sm:h-14 rounded-2xl bg-rose-50 border-2 border-rose-200 text-xs sm:text-sm font-extrabold text-rose-700"
        @click="$emit('clear')"
      >
        清空
      </button>
      <button
        v-if="keyboardType !== 'compare'"
        type="button"
        class="btn-bounce h-11 xs:h-12 sm:h-14 rounded-2xl bg-indigo-100 border-2 border-indigo-300 text-xs sm:text-sm font-extrabold text-indigo-800"
        @click="$emit('next-slot')"
      >
        下一空 →
      </button>
    </div>
  </div>
</template>

<script setup>
defineProps({
  keyboardType: { type: String, default: 'digits' }, // digits | compare | math_full | decimal | fraction | time
})
defineEmits(['input', 'backspace', 'clear', 'next-slot'])
</script>
