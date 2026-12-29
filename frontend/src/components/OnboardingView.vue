<template>
  <div
    role="dialog"
    aria-modal="true"
    aria-label="首次使用引导"
    class="fixed inset-0 z-[100] bg-[var(--xb-bg)] overflow-y-auto flex flex-col items-center p-3 xs:p-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
  >
    <div class="w-full max-w-md sm:max-w-xl lg:max-w-2xl bg-white border-2 border-sky-200 rounded-3xl p-4 xs:p-6 sm:p-8 shadow-lg space-y-5 animate-pop my-auto">
      <div class="text-center">
        <div class="text-5xl mb-2">🎒</div>
        <h2 class="text-2xl font-extrabold text-sky-900">欢迎来到小步成长乐园！</h2>
        <p class="text-xs font-bold text-stone-500 mt-1">设置小朋友昵称和当前学期，全科内容自动匹配</p>
      </div>
      <div class="space-y-4">
        <div>
          <label class="block text-xs font-bold text-stone-600 mb-1.5">小朋友昵称</label>
          <input
            v-model="nickname"
            type="text"
            placeholder="输入昵称"
            class="w-full border-2 border-sky-200 rounded-2xl px-4 py-3 text-base font-extrabold text-stone-800 outline-none focus:border-sky-400"
          />
        </div>
        <div>
          <label class="block text-xs font-bold text-stone-600 mb-1.5">选择当前年级与学期</label>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              v-for="g in termOptions"
              :key="g.id"
              class="btn-bounce text-left p-3.5 rounded-2xl border-2 flex items-center justify-between"
              :class="selected === g.id ? 'border-sky-500 bg-sky-50' : 'border-stone-200 bg-white'"
              @click="selected = g.id"
            >
              <div>
                <div class="font-extrabold" :class="selected === g.id ? 'text-sky-900' : 'text-stone-800'">{{ g.title }}</div>
                <div class="text-xs mt-0.5" :class="selected === g.id ? 'text-sky-700' : 'text-stone-500'">{{ g.desc }}</div>
              </div>
              <span class="text-xl" :class="selected === g.id ? '' : 'opacity-0'">✅</span>
            </button>
          </div>
        </div>
        <button
          class="w-full btn-bounce bg-sky-500 text-white font-extrabold py-3.5 rounded-2xl text-base shadow-sm"
          @click="finish"
        >
          开启学习之旅 🚀
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { completeOnboarding, store, termOptions } from '../store/app.js'
import { useDialogA11y } from '../composables/useDialogA11y.js'

useDialogA11y(ref(true), null, { allowEscape: false })

const nickname = ref(store.profile?.nickname || '乐乐')
const selected = ref(store.profile?.gradeTerm || 'g1_s1')

function finish() {
  completeOnboarding(nickname.value, selected.value)
}
</script>
