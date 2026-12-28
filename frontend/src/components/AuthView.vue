<template>
  <div
    role="dialog"
    aria-modal="true"
    aria-label="登录或注册"
    class="fixed inset-0 z-[100] bg-[var(--xb-bg)] overflow-y-auto flex flex-col items-center p-3 xs:p-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
  >
    <div class="w-full max-w-md lg:max-w-3xl bg-white border-4 border-amber-200 rounded-3xl p-4 xs:p-6 sm:p-8 shadow-lg space-y-5 lg:space-y-0 lg:grid lg:grid-cols-12 lg:gap-6 lg:items-center animate-pop my-auto">
      <div class="text-center lg:col-span-5 lg:space-y-3">
        <div class="text-5xl lg:text-6xl mb-2 animate-float">🦁</div>
        <h1 class="text-2xl lg:text-3xl font-extrabold text-amber-900">
          小步成长乐园
        </h1>
        <p class="text-xs font-bold text-stone-500 mt-1">小学全科互动学习 · 手机/平板横屏自适应</p>
        <div class="hidden lg:flex flex-col gap-2 pt-2 text-xs font-bold text-amber-800/80">
          <div class="rounded-xl bg-amber-50 border border-amber-200/70 px-3 py-2">📚 语文 · 数学 · 英语全科同步</div>
          <div class="rounded-xl bg-emerald-50 border border-emerald-200/70 px-3 py-2">📶 离线可用 · 多终端自动同步</div>
          <div class="rounded-xl bg-sky-50 border border-sky-200/70 px-3 py-2">👀 定时护眼锁屏 · 家长安心</div>
        </div>
      </div>

      <div class="space-y-4 lg:col-span-7">

      <div class="flex bg-amber-50 p-1 rounded-2xl border border-amber-100">
        <button
          class="flex-1 py-2 rounded-xl text-sm font-extrabold transition-colors"
          :class="authMode === 'login' ? 'bg-white text-amber-700 shadow-xs' : 'text-stone-500'"
          @click="switchMode('login')"
        >
          账号登录
        </button>
        <button
          class="flex-1 py-2 rounded-xl text-sm font-extrabold transition-colors"
          :class="authMode === 'register' ? 'bg-white text-amber-700 shadow-xs' : 'text-stone-500'"
          @click="switchMode('register')"
        >
          新用户注册
        </button>
      </div>

      <div class="space-y-3">
        <div>
          <label class="block text-xs font-bold text-stone-600 mb-1">家长账号 / 邮箱</label>
          <input
            v-model="username"
            type="text"
            placeholder="例如：parent@home.com"
            autocomplete="username"
            class="w-full border-2 border-stone-200 rounded-2xl px-4 py-3 text-sm font-bold outline-none focus:border-amber-400"
          />
        </div>
        <div>
          <label class="block text-xs font-bold text-stone-600 mb-1">登录密码</label>
          <input
            v-model="password"
            type="password"
            placeholder="请输入至少 4 位密码"
            autocomplete="current-password"
            class="w-full border-2 border-stone-200 rounded-2xl px-4 py-3 text-sm font-bold outline-none focus:border-amber-400"
            @keyup.enter="handleSubmit"
          />
        </div>
        <div class="text-xs font-bold text-rose-500 min-h-[16px]">{{ error }}</div>
        <button
          class="w-full btn-bounce bg-amber-500 text-white font-extrabold py-3.5 rounded-2xl text-base shadow-sm disabled:opacity-60"
          :disabled="loading"
          @click="handleSubmit"
        >
          {{ loading ? '处理中...' : authMode === 'login' ? '登 录' : '注 册 并 登 录' }}
        </button>
      </div>

      <div class="relative flex items-center py-0.5">
        <div class="flex-grow border-t border-stone-200"></div>
        <span class="shrink-0 mx-3 text-xs font-bold text-stone-400">或者</span>
        <div class="flex-grow border-t border-stone-200"></div>
      </div>

      <button
        class="w-full btn-bounce bg-emerald-50 border-2 border-emerald-200 text-emerald-700 font-extrabold py-3 rounded-2xl text-sm"
        @click="handleGuest"
      >
        🚀 一键游客体验（免注册，立即试用）
      </button>

      <!-- 折叠：PocketBase 后端配置 -->
      <div class="pt-2 border-t border-stone-100">
        <button class="tablet-touch-btn w-full flex items-center justify-between text-xs font-bold text-stone-500 py-2.5" @click="showServerConfig = !showServerConfig">
          <span>⚙️ 自建 PocketBase 服务器配置</span>
          <span>{{ showServerConfig ? '▴' : '▾' }}</span>
        </button>
        <div v-show="showServerConfig" class="mt-2 bg-stone-50 p-3 rounded-2xl border border-stone-200 space-y-2">
          <p class="text-[11px] text-stone-500 leading-relaxed">
            留空时使用<b>本地多账号持久化</b>；填入你的 PocketBase 域名（如 <code>https://study.yourdomain.com</code>）即可云端同步。
          </p>
          <input
            v-model="pbUrl"
            type="url"
            placeholder="https://study.yourdomain.com"
            class="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs font-bold outline-none focus:border-amber-400"
          />
        </div>
      </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { submitAuth, guestLogin, store } from '../store/app.js'
import { useDialogA11y } from '../composables/useDialogA11y.js'

useDialogA11y(ref(true), null, { allowEscape: false })

const authMode = ref('login')
const username = ref('')
const password = ref('')
const pbUrl = ref(store.pbUrl || '')
const error = ref('')
const loading = ref(false)
const showServerConfig = ref(false)

function switchMode(mode) {
  authMode.value = mode
  error.value = ''
}

async function handleSubmit() {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    const res = await submitAuth(authMode.value, username.value, password.value, pbUrl.value)
    if (!res.ok) error.value = res.error
  } finally {
    loading.value = false
  }
}

function handleGuest() {
  guestLogin()
}
</script>
