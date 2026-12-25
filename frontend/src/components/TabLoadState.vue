<template>
  <div
    v-if="mode === 'loading'"
    class="bg-white border-4 border-amber-200/80 rounded-3xl p-8 sm:p-10 text-center shadow-sm space-y-3"
    role="status"
    aria-live="polite"
  >
    <div class="text-5xl animate-float">🦁</div>
    <div class="text-base font-extrabold text-amber-900">小步正在准备课程...</div>
    <p class="text-xs font-bold text-stone-400">稍等一下，马上就好啦</p>
  </div>
  <div
    v-else
    class="bg-white border-4 border-rose-200 rounded-3xl p-6 sm:p-8 text-center shadow-sm space-y-4 max-w-lg mx-auto"
    role="alert"
  >
    <div class="text-5xl">🌧️</div>
    <div class="space-y-1">
      <h3 class="text-lg font-extrabold text-stone-800">网络开了个小差，课本没加载出来</h3>
      <p class="text-xs font-bold text-stone-500">别担心，做题进度都安全保存在本机</p>
    </div>
    <div class="flex flex-wrap justify-center gap-3 pt-1">
      <button
        type="button"
        class="btn-bounce tablet-touch-btn min-h-[48px] px-5 py-2.5 rounded-2xl bg-amber-500 text-white text-sm font-extrabold shadow-xs"
        @click="onRetry"
      >
        🔄 重新加载模块
      </button>
      <button
        type="button"
        class="btn-bounce tablet-touch-btn min-h-[48px] px-5 py-2.5 rounded-2xl bg-stone-100 border-2 border-stone-200 text-stone-700 text-sm font-extrabold"
        @click="onRefresh"
      >
        ✨ 刷新页面更新版本
      </button>
    </div>
  </div>
</template>

<script setup>
const props = defineProps({
  mode: { type: String, default: 'loading' },
  error: { type: [Object, Error, String], default: null },
  retry: { type: Function, default: null },
})

function onRetry() {
  if (typeof props.retry === 'function') props.retry()
  else window.location.reload()
}

function onRefresh() {
  if (typeof window !== 'undefined') window.location.reload()
}
</script>
