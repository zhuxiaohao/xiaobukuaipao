<template>
    <div
          class="relative bg-white border-2 rounded-3xl p-3.5 shadow-2xs transition flex flex-col justify-between gap-2 select-none"
          :class="playing ? 'border-violet-500 ring-2 ring-violet-300/60 scale-[1.02]' : 'border-violet-100 hover:border-violet-300'"
        >
          <!-- 顶部收藏星标 + 掌握度与等级小徽标 -->
          <div class="flex items-center justify-between gap-1 -mt-1 -mx-0.5 min-h-[22px]">
            <button
              type="button"
              class="btn-bounce px-1.5 py-0.5 rounded-lg text-xs leading-none transition touch-hit-expand"
              :class="bookmarked ? 'bg-amber-100 text-amber-500' : 'text-stone-300 hover:text-amber-400'"
              :title="bookmarked ? '移出生词本' : '加入生词本'"
              @click.stop="emit('toggle-bookmark', w.word)"
            >
              {{ bookmarked ? '★' : '☆' }}
            </button>
            <div class="flex items-center gap-1 flex-wrap justify-end">
              <button
                type="button"
                class="px-1.5 py-0.5 rounded-md text-[9px] font-extrabold leading-none transition touch-hit-expand"
                :class="masteryBadgeClass(w.word)"
                :title="masteryTitle(w.word)"
                @click.stop="emit('toggle-known', w.word)"
              >
                {{ masteryLabel(w.word) }}
              </button>
              <span
                v-if="w.inCurrentTerm"
                class="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[9px] font-extrabold leading-none"
              >
                教材
              </span>
              <span
                v-if="w.level"
                class="px-1.5 py-0.5 rounded-md text-[9px] font-extrabold leading-none"
                :class="levelBadgeClass(w.level)"
              >
                L{{ w.level }}
              </span>
            </div>
          </div>

          <!-- 正面：点击读单词 -->
          <button
            type="button"
            class="btn-bounce w-full text-center space-y-1 focus:outline-none"
            @click="emit('speak-word', w)"
          >
            <div class="text-5xl leading-none py-1">{{ w.emoji || '📘' }}</div>
            <div class="text-lg font-extrabold text-violet-950 tracking-wide break-words">{{ w.word }}</div>
            <div class="text-[11px] font-bold text-stone-400 font-mono min-h-[16px]">
              <template v-if="w.ipa">{{ w.ipa }}</template>
            </div>
            <div class="text-sm font-extrabold text-violet-700">{{ w.cn }}</div>
          </button>

          <!-- 例句折叠展开 -->
          <div v-if="w.ex && expanded" class="bg-violet-50/80 border border-violet-100 rounded-2xl p-2 text-left space-y-1">
            <div class="text-[11px] font-extrabold text-violet-900 leading-snug">{{ w.ex }}</div>
            <div class="text-[10px] font-bold text-stone-500">{{ w.exCn }}</div>
            <button
              type="button"
              class="btn-bounce w-full mt-1 py-1 rounded-lg bg-white border border-violet-200 text-[10px] font-extrabold text-violet-700 touch-hit-expand"
              @click="emit('speak-sentence', w)"
            >
              🔊 读例句
            </button>
          </div>

          <!-- 底部操作：无例句时发音按钮占满整行 -->
          <div class="grid grid-cols-2 gap-1.5 pt-1 border-t border-stone-100">
            <button
              type="button"
              class="btn-bounce tablet-touch-btn py-1.5 rounded-xl bg-violet-100 text-violet-800 text-[11px] font-extrabold"
              :class="w.ex ? '' : 'col-span-2'"
              @click="emit('speak-word', w)"
            >
              🔊 发音
            </button>
            <button
              v-if="w.ex"
              type="button"
              class="btn-bounce tablet-touch-btn py-1.5 rounded-xl bg-stone-100 text-stone-600 text-[11px] font-extrabold"
              @click="emit('toggle-expand', wordKey)"
            >
              {{ expanded ? '收起' : '例句' }}
            </button>
          </div>
        </div>
</template>

<script setup>
defineProps({
  w: { type: Object, required: true },
  wordKey: { type: String, default: '' },
  playing: { type: Boolean, default: false },
  expanded: { type: Boolean, default: false },
  bookmarked: { type: Boolean, default: false },
  masteryBadgeClass: { type: Function, required: true },
  masteryTitle: { type: Function, required: true },
  masteryLabel: { type: Function, required: true },
  levelBadgeClass: { type: Function, required: true },
})
const emit = defineEmits(['toggle-bookmark', 'toggle-known', 'speak-word', 'speak-sentence', 'toggle-expand'])
</script>
