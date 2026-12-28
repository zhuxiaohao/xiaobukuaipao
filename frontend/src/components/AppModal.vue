<template>
  <Transition name="xb-modal">
  <div
    v-show="ui.modal.visible"
    role="dialog"
    aria-modal="true"
    :aria-label="ui.modal.title || '提示弹窗'"
    class="fixed inset-0 bg-black/50 backdrop-blur-xs z-[90] flex items-center justify-center p-3 sm:p-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
    @click.self="closeModal"
  >
    <div class="xb-modal-panel bg-white rounded-3xl max-w-sm w-full max-h-[92dvh] flex flex-col overflow-hidden p-5 sm:p-6 text-center shadow-xl border-2 border-amber-200">
      <div class="flex-1 overflow-y-auto space-y-4">
        <div class="text-5xl">{{ ui.modal.emoji }}</div>
        <h3 class="text-xl font-extrabold text-stone-800">{{ ui.modal.title }}</h3>
        <div v-if="ui.modal.bodyParts?.length" class="text-sm text-stone-600 font-medium break-words">
          <template v-for="(part, idx) in ui.modal.bodyParts" :key="idx">
            <b v-if="part.bold">{{ part.text }}</b>
            <span v-else>{{ part.text }}</span>
          </template>
        </div>
        <div v-else-if="ui.modal.bodyText" class="text-sm text-stone-600 font-medium break-words">
          {{ ui.modal.bodyText }}
        </div>
        <textarea
          v-if="ui.modal.textarea"
          v-model="ui.modal.textarea.value"
          rows="4"
          class="w-full border-2 border-stone-200 rounded-xl p-2 text-xs font-mono"
          :placeholder="ui.modal.textarea.placeholder"
        ></textarea>
      </div>
      <div class="flex justify-center gap-3 pt-4 shrink-0">
        <button
          v-for="(b, i) in ui.modal.buttons"
          :key="i"
          class="btn-bounce tablet-touch-btn font-extrabold px-5 py-2.5 rounded-2xl text-sm"
          :class="b.cls || 'bg-amber-500 text-white'"
          @click="handleClick(b)"
        >
          {{ b.text }}
        </button>
      </div>
    </div>
  </div>
  </Transition>
</template>

<script setup>
import { computed } from 'vue'
import { ui, closeModal } from '../store/ui.js'
import { useDialogA11y } from '../composables/useDialogA11y.js'

useDialogA11y(computed(() => ui.modal.visible), closeModal)

function handleClick(b) {
  const inputValue = ui.modal.textarea ? ui.modal.textarea.value : undefined
  closeModal()
  if (typeof b.onClick === 'function') b.onClick(inputValue)
}
</script>
