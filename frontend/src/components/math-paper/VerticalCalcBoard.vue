<template>
  <div class="inline-flex flex-col items-end bg-amber-50/70 border-2 border-amber-200 rounded-2xl p-4 font-mono select-none">
    <div class="flex items-center gap-1 mb-1">
      <button
        v-for="col in cols"
        :key="'c-' + col"
        type="button"
        class="w-11 h-7 touch-hit-expand rounded-full text-[11px] font-bold flex items-center justify-center border transition"
        :class="carries[col] ? 'bg-rose-500 text-white border-rose-500' : 'bg-white text-stone-300 border-stone-200 hover:border-rose-300'"
        :title="`点击标记/取消进位或退位点`"
        @click="toggleCarry(col)"
      >
        {{ carries[col] ? '•' : '+' }}
      </button>
    </div>
    <div class="flex items-center gap-1 text-2xl font-extrabold text-stone-800 tracking-wider">
      <span class="w-11 text-center"></span>
      <span v-for="(d, i) in padDigits(a)" :key="'a-' + i" class="w-11 text-center">{{ d }}</span>
    </div>
    <div class="flex items-center gap-1 text-2xl font-extrabold text-stone-800 tracking-wider border-b-4 border-stone-700 pb-1.5 mb-2">
      <span class="w-11 text-center text-orange-600">{{ op }}</span>
      <span v-for="(d, i) in padDigits(b)" :key="'b-' + i" class="w-11 text-center">{{ d }}</span>
    </div>
    <div class="flex items-center gap-1">
      <span class="w-11"></span>
      <input
        v-for="(_, i) in cols"
        :key="'r-' + i"
        v-model="answers[i]"
        type="text"
        maxlength="1"
        inputmode="numeric"
        class="w-11 h-11 text-center text-xl font-extrabold bg-white border-2 border-sky-200 rounded-xl outline-none focus:border-sky-500"
      />
    </div>
  </div>
</template>

<script setup>
import { computed, reactive } from 'vue'

const props = defineProps({
  a: { type: [Number, String], default: 38 },
  b: { type: [Number, String], default: 25 },
  op: { type: String, default: '+' },
})

const width = computed(() => Math.max(String(props.a).length, String(props.b).length, 2) + 1)
const cols = computed(() => Array.from({ length: width.value }, (_, i) => i))
const carries = reactive({})
const answers = reactive({})

function padDigits(val) {
  return String(val).padStart(width.value, ' ').split('')
}

function toggleCarry(col) {
  carries[col] = !carries[col]
}
</script>
