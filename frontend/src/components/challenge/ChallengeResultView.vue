<template>
  <div class="bg-white border-4 border-amber-200 rounded-3xl p-6 text-center shadow-sm">
    <div class="text-xs font-bold text-stone-400">{{ quizLevel?.title }}</div>
    <div class="text-4xl sm:text-5xl my-3 tracking-widest">{{ starSlots(result.stars) }}</div>
    <div class="text-xl font-extrabold text-stone-800">
      {{ result.stars === 3 ? '完美通关！' : result.stars >= 1 ? '闯关成功！' : '差一点点，再试一次吧！' }}
    </div>
    <div class="text-sm font-bold text-stone-500 mt-1.5">一次答对 {{ result.correct }} / {{ result.total }} 题</div>
    <div v-if="result.maxCombo >= 2" class="text-xs font-bold text-amber-600 mt-1">
      🔥 最高连击 ×{{ result.maxCombo }}
    </div>

    <div
      data-testid="result-chest"
      class="mt-3 inline-flex flex-col items-center gap-1 bg-amber-50 border-2 border-amber-200 rounded-2xl px-4 py-2.5"
    >
      <div class="text-3xl leading-none" :class="{ 'animate-pop': result.stars >= 1 }">{{ chestIcon }}</div>
      <div class="text-xs font-extrabold text-amber-700">{{ chestText }}</div>
    </div>

    <div
      v-if="result.stars >= 1 && quizLevel?.subject === 'poem'"
      class="mt-2 text-[11px] font-bold text-amber-700"
    >
      🏮 诗卷盖章成功（诗卷册收集后续开放）
    </div>
  </div>

  <div v-if="result.wrong.length" class="bg-white border-2 border-rose-100 rounded-2xl p-4">
    <h4 class="font-extrabold text-rose-600 text-sm mb-2">📝 错题回顾（已收进错题本）</h4>
    <div class="space-y-2">
      <div
        v-for="(w, idx) in result.wrong"
        :key="idx"
        class="bg-rose-50/60 border border-rose-100 rounded-xl px-3 py-2"
      >
        <div class="text-xs font-bold text-stone-500 break-words">{{ w.prompt }}</div>
        <div class="text-sm font-extrabold text-emerald-700 mt-0.5 break-words">✅ {{ w.answer }}</div>
      </div>
    </div>
  </div>

  <div class="flex flex-wrap justify-center gap-2.5">
    <button
      class="btn-bounce bg-violet-500 text-white font-extrabold px-5 py-3 rounded-2xl text-sm shadow-sm"
      @click="emit('retry')"
    >
      🔄 再来一次
    </button>
    <button
      v-if="result.stars >= 1 && nextLevel"
      class="btn-bounce bg-emerald-500 text-white font-extrabold px-5 py-3 rounded-2xl text-sm shadow-sm"
      :title="nextLevel.title"
      @click="emit('next', nextLevel)"
    >
      ➡️ 下一关
    </button>
    <button
      class="btn-bounce bg-white text-stone-600 font-extrabold px-5 py-3 rounded-2xl text-sm border-2 border-stone-200"
      @click="emit('back-to-map')"
    >
      🗺️ 返回地图
    </button>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  result: { type: Object, required: true },
  quizLevel: { type: Object, default: null },
  nextLevel: { type: Object, default: null },
})

const emit = defineEmits(['retry', 'next', 'back-to-map'])

function starSlots(stars) {
  const s = Math.max(0, Math.min(3, Number(stars) || 0))
  return '⭐'.repeat(s) + '☆'.repeat(3 - s)
}

const chestIcon = computed(() => (props.result?.stars >= 1 ? '🎁' : '📦'))

const chestText = computed(() => {
  const r = props.result
  if (!r) return ''
  if (r.gainedStars > 0) return `宝箱打开！获得 +${r.gainedStars}⭐`
  if (r.stars >= 1) return '宝箱已经开过啦，不重复发星'
  return '宝箱还差一点点，再来一次就能打开'
})
</script>
