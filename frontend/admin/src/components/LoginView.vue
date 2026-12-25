<template>
  <div class="min-h-dvh w-full relative overflow-hidden flex items-center justify-center bg-[#FAF6ED] px-4 py-6 sm:py-10">
    <!-- 背景装饰 -->
    <div class="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-amber-200/40 blur-3xl"></div>
    <div class="pointer-events-none absolute -bottom-32 -right-16 w-[28rem] h-[28rem] rounded-full bg-orange-200/40 blur-3xl"></div>
    <div class="pointer-events-none absolute top-10 right-16 text-6xl opacity-20 rotate-12 select-none">📚</div>
    <div class="pointer-events-none absolute bottom-14 left-12 text-6xl opacity-20 -rotate-12 select-none">✏️</div>

    <div class="relative w-full max-w-md soft-pop">
      <div class="bg-white/95 backdrop-blur rounded-3xl border border-[#EFE4D2] shadow-[0_24px_60px_-24px_rgba(120,80,30,0.35)] p-8">
        <div class="flex flex-col items-center text-center">
          <div class="w-20 h-20 rounded-2xl bg-linear-to-br from-amber-400 to-orange-500 flex items-center justify-center text-5xl shadow-lg shadow-orange-200/70 mb-4">
            🦁
          </div>
          <h1 class="text-2xl font-extrabold tracking-tight text-stone-800">小步成长乐园 · 数据后台</h1>
          <p class="mt-2 text-sm text-stone-500 leading-relaxed">管理学期题库 · 古诗拼音 · 英语词汇 · 自然拼读 · 朗读音频</p>
        </div>

        <form class="mt-7 space-y-4" @submit.prevent="submit">
          <div>
            <label for="admin-password" class="block text-sm font-bold text-stone-600 mb-1.5">管理密码</label>
            <div class="relative">
              <input
                id="admin-password"
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
                placeholder="请输入管理密码"
                class="w-full rounded-xl border border-[#E5D9C6] bg-[#FCFAF5] px-4 py-3 pr-12 text-base text-stone-800 outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
                :disabled="busy"
              />
              <button
                type="button"
                class="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-stone-400 hover:text-stone-600 px-1.5 py-1 touch-hit-expand"
                tabindex="-1"
                @click="showPassword = !showPassword"
              >
                {{ showPassword ? '隐藏' : '显示' }}
              </button>
            </div>
          </div>

          <div v-if="error" class="rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm px-3.5 py-2.5 flex items-start gap-2">
            <span class="mt-0.5">⚠️</span><span class="leading-relaxed">{{ error }}</span>
          </div>

          <button
            type="submit"
            class="w-full rounded-xl bg-linear-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 active:scale-[0.99] text-white font-bold text-base py-3 shadow-lg shadow-orange-200/60 transition disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            :disabled="busy || !password"
          >
            <span v-if="busy" class="inline-block w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin"></span>
            {{ busy ? '登录中...' : '进入管理后台' }}
          </button>
        </form>

        <div class="mt-5 rounded-xl bg-amber-50/80 border border-amber-200/70 px-3.5 py-3 text-xs leading-relaxed text-amber-800">
          <div class="font-bold mb-0.5">🔐 本地默认密码：<span class="font-mono bg-white/70 px-1.5 py-0.5 rounded">admin123</span></div>
          <div class="text-amber-700/80">正式部署请通过环境变量 <span class="font-mono">XIAOBU_ADMIN_PASSWORD</span> 修改。</div>
        </div>
      </div>

      <p class="mt-4 text-center text-xs text-stone-400">
        修改保存后立即发布到学生端 · 数据存储于 backend/data/curriculum.json
      </p>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { setToken, clearToken } from '../api.js'

const props = defineProps({
  initialError: { type: String, default: '' },
})
const emit = defineEmits(['success'])

const password = ref('')
const showPassword = ref(false)
const busy = ref(false)
const error = ref(props.initialError || '')

async function submit() {
  if (busy.value || !password.value) return
  busy.value = true
  error.value = ''
  try {
    const res = await fetch('/manage-api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ password: password.value }),
    })
    let data = null
    try {
      data = await res.json()
    } catch {}
    if (!res.ok) {
      error.value = res.status === 401 ? '管理密码不正确，请重新输入' : data?.error || `登录失败（${res.status}）`
      return
    }
    setToken(data.token || '')
    emit('success', { passwordIsDefault: !!data.passwordIsDefault })
  } catch {
    clearToken()
    error.value = '无法连接到后台服务，请确认已运行 npm run server'
  } finally {
    busy.value = false
  }
}
</script>
