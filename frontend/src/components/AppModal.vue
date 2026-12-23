<template>
  <div
    v-show="ui.modal.visible"
    class="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
    @click.self="closeModal"
  >
    <div class="bg-white rounded-3xl max-w-sm w-full p-6 text-center shadow-xl border-4 border-amber-200 animate-pop space-y-4">
      <div class="text-5xl">{{ ui.modal.emoji }}</div>
      <h3 class="text-xl font-extrabold text-stone-800">{{ ui.modal.title }}</h3>
      <!-- eslint-disable-next-line vue/no-v-html -->
      <div class="text-sm text-stone-600 font-medium" v-html="ui.modal.bodyHtml"></div>
      <div class="flex justify-center gap-3 pt-2">
        <button
          v-for="(b, i) in ui.modal.buttons"
          :key="i"
          class="btn-bounce font-extrabold px-5 py-2.5 rounded-2xl text-sm"
          :class="b.cls || 'bg-amber-500 text-white'"
          @click="handleClick(b)"
        >
          {{ b.text }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ui, closeModal } from '../store/ui.js'

function handleClick(b) {
  closeModal()
  if (typeof b.onClick === 'function') b.onClick()
}
</script>
