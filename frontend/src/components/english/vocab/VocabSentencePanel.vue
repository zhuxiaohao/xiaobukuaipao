<template>
    <!-- 本学期单元核心句型速览（教材同步模式） -->
    <div
      v-if="units.length"
      class="bg-emerald-50/70 border-2 border-emerald-200 rounded-2xl p-3 space-y-2"
    >
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs font-extrabold text-emerald-900">📘 本学期单元核心句型速览</span>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-emerald-200 text-emerald-700 text-xs font-extrabold"
          @click="emit('update:expanded', !expanded)"
        >
          {{ expanded ? '收起' : '展开速览' }}
        </button>
      </div>
      <div v-if="expanded" class="space-y-2">
        <div v-for="u in units" :key="u.id" class="bg-white border border-emerald-100 rounded-xl p-2.5 space-y-1">
          <div class="text-xs font-extrabold text-emerald-800">{{ u.title }}</div>
          <div v-for="(s, si) in u.keySentences" :key="si" class="flex items-center justify-between gap-2 text-xs">
            <span class="font-bold text-stone-700 min-w-0 break-words">{{ s.en }} <span class="text-stone-500">({{ s.cn }})</span></span>
            <button type="button" aria-label="朗读例句" class="tablet-touch-btn min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 shrink-0" @click="emit('speak', s.en, 'en-US', 0.85, sentenceAudioKey(s.en))">🔊</button>
          </div>
        </div>
      </div>
    </div>
</template>

<script setup>
import { sentenceAudioKey } from '../../../../../shared/audio-keys.mjs'

defineProps({
  units: { type: Array, default: () => [] },
  expanded: { type: Boolean, default: false },
})
const emit = defineEmits(['update:expanded', 'speak'])
</script>
