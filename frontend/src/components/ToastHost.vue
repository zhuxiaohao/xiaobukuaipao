<template>
  <div
    class="fixed top-16 left-1/2 -translate-x-1/2 bg-stone-800/90 text-white font-bold text-xs sm:text-sm px-5 py-2.5 rounded-full shadow-lg z-[110] whitespace-nowrap transition-opacity"
    :class="ui.toast.visible ? 'opacity-100' : 'opacity-0 pointer-events-none'"
  >
    {{ ui.toast.msg }}
  </div>
</template>

<script setup>
import { ui } from '../store/ui.js'
</script>
