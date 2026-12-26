<template>
  <section class="space-y-4">
    <div class="flex flex-wrap gap-2 justify-center bg-rose-50/80 p-1.5 rounded-2xl border border-rose-200">
      <button
        type="button"
        class="btn-bounce tablet-touch-btn px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition"
        :class="tab === 'read' ? 'bg-white text-rose-700 shadow-xs' : 'text-rose-700/70'"
        @click="tab = 'read'"
      >
        📖 短文阅读理解（分学段共 60 篇）
      </button>
      <button
        type="button"
        class="btn-bounce tablet-touch-btn px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition"
        :class="tab === 'write' ? 'bg-white text-amber-700 shadow-xs' : 'text-amber-700/70'"
        @click="tab = 'write'"
      >
        ✏️ 看图写话 / 作文提纲
      </button>
    </div>

    <KeepAlive>
      <ChineseReadingLab v-if="tab === 'read'" />
      <ChineseWritingCoach v-else />
    </KeepAlive>
  </section>
</template>

<script setup>
import { ref } from 'vue'
import ChineseReadingLab from './ChineseReadingLab.vue'
import ChineseWritingCoach from './ChineseWritingCoach.vue'

const tab = ref('read')
</script>
