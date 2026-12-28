<template>
  <div class="fixed top-16 inset-x-0 z-[110] flex justify-center px-3 pointer-events-none">
    <Transition name="xb-toast">
      <div
        v-if="ui.toast.visible"
        class="bg-stone-800/90 text-white font-bold text-xs sm:text-sm px-5 py-2.5 rounded-full shadow-lg whitespace-nowrap"
      >
        {{ ui.toast.msg }}
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { ui } from '../store/ui.js'
</script>
