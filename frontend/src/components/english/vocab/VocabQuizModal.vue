<template>
    <!-- 本主题听音小测弹窗 -->
    <Transition name="xb-modal">
    <div
      v-if="quiz"
      role="dialog"
      aria-modal="true"
      aria-label="英语单词听音小测"
      class="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
      @click.self="emit('close')"
    >
      <div class="xb-modal-panel bg-white border-2 border-indigo-200 rounded-3xl max-w-md w-full max-h-[92dvh] flex flex-col overflow-hidden p-4 sm:p-6 shadow-2xl">
        <template v-if="!quiz.done">
          <div class="flex items-center justify-between text-xs font-extrabold text-indigo-600 shrink-0 pb-3">
            <span>听音小测 · 第 {{ quiz.idx + 1 }} / {{ quiz.items.length }} 题</span>
            <button type="button" aria-label="关闭" class="tablet-touch-btn min-w-[44px] min-h-[44px] text-stone-500 font-bold px-2" @click="emit('close')">关闭</button>
          </div>
          <div class="flex-1 overflow-y-auto space-y-4">
            <div class="text-center space-y-2">
              <button
                type="button"
                class="btn-bounce w-20 h-20 rounded-full bg-indigo-500 text-white text-3xl shadow-md mx-auto flex items-center justify-center"
                @click="emit('speak-word', quiz.items[quiz.idx].target)"
              >
                🔊
              </button>
              <div class="text-xl font-extrabold text-indigo-950">{{ quiz.items[quiz.idx].target.word }}</div>
              <div v-if="quiz.items[quiz.idx].target.ipa" class="text-xs font-bold text-stone-500">{{ quiz.items[quiz.idx].target.ipa }}</div>
            </div>
            <div class="grid grid-cols-2 gap-2.5">
              <button
                v-for="opt in quiz.items[quiz.idx].options"
                :key="cardKey(opt)"
                type="button"
                class="btn-bounce tablet-touch-btn rounded-2xl border-2 py-4 px-2 flex flex-col items-center gap-1 transition"
                :class="quizOptClass(opt)"
                @click="emit('answer', opt)"
              >
                <span class="text-4xl">{{ opt.emoji || '📘' }}</span>
                <span class="text-xs font-extrabold text-stone-700">{{ opt.cn }}</span>
              </button>
            </div>
          </div>
        </template>

        <template v-else>
          <div class="text-center space-y-3">
            <div class="text-5xl">{{ quiz.correct >= Math.ceil(quiz.items.length * 0.8) ? '🏆' : '🎉' }}</div>
            <h4 class="text-2xl font-extrabold text-stone-800">答对 {{ quiz.correct }} / {{ quiz.items.length }} 题！</h4>
            <div class="text-sm font-extrabold text-indigo-700">
              {{ quiz.reward > 0 ? `奖励 +${quiz.reward}⭐` : quiz.limitReached ? '今日该主题奖励已领满，练习真认真！' : '再多练练就能拿星星哦！' }}
              <span v-if="quiz.droppedCandy"> · 掉落 1 颗 🍬 英语糖果</span>
            </div>
            <div v-if="quiz.wrongAddedCount > 0" class="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5">
              答错的 {{ quiz.wrongAddedCount }} 个词已自动加入 ⭐ 生词本，下次优先复习！
            </div>
            <button
              type="button"
              class="btn-bounce w-full h-12 rounded-2xl bg-indigo-600 text-white font-extrabold"
              @click="emit('close')"
            >
              开心收下！
            </button>
          </div>
        </template>
      </div>
    </div>
    </Transition>
</template>

<script setup>
import { computed } from 'vue'
import { useDialogA11y } from '../../../composables/useDialogA11y.js'

const props = defineProps({
  quiz: { type: Object, default: null },
  quizOptClass: { type: Function, required: true },
  cardKey: { type: Function, required: true },
})
const emit = defineEmits(['close', 'answer', 'speak-word'])

useDialogA11y(
  computed(() => Boolean(props.quiz)),
  () => emit('close'),
)
</script>
