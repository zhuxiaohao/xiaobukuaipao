<template>
  <div class="fixed top-[calc(3.75rem+env(safe-area-inset-top))] inset-x-0 z-[110] flex justify-center px-4 pointer-events-none">
    <Transition name="xb-toast">
      <div
        v-if="ui.toast.visible"
        role="status"
        aria-live="polite"
        class="max-w-[calc(100vw-2rem)] bg-stone-800/92 text-white font-bold text-xs sm:text-sm px-4 sm:px-5 py-2.5 rounded-2xl shadow-lg text-center break-words"
      >
        {{ ui.toast.msg }}
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { ui } from '../store/ui.js'
</script>
