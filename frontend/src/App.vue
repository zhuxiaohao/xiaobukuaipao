<template>
  <!-- 启动加载 -->
  <div v-if="view === 'loading'" class="h-full w-full flex flex-col items-center justify-center bg-[#FAF6ED] text-stone-500 gap-3">
    <div class="text-5xl animate-float">🦁</div>
    <div class="text-sm font-extrabold">小步成长乐园 加载中...</div>
  </div>

  <!-- 视图 1：登录 / 注册 -->
  <AuthView v-else-if="view === 'auth'" />

  <!-- 视图 2：首次登录引导 -->
  <OnboardingView v-else-if="view === 'onboarding'" />

  <!-- 视图 3：主应用（手机竖屏底部导航 / 平板横屏左侧固定侧边栏） -->
  <div v-else class="app-root h-screen w-screen overflow-hidden flex flex-col bg-[#FAF6ED]">
    <div class="flex-1 flex flex-col md:flex-row h-full overflow-hidden">
      <AppNav />

      <!-- 右侧主容器（顶部状态栏 + 滚动内容区） -->
      <div class="flex-1 flex flex-col h-full overflow-hidden min-w-0">
        <AppHeader :eye-formatted="eyeFormatted" :eye-running="eyeRunning" @toggle-eye="toggleEye" />

        <main
          id="main-content"
          class="flex-1 overflow-y-auto no-scrollbar p-3 sm:p-5 pb-24 md:pb-8 max-w-5xl w-full mx-auto"
        >
          <KeepAlive :max="4">
            <component :is="activeTabComponent" :key="ui.tab" />
          </KeepAlive>
        </main>
      </div>
    </div>
  </div>

  <!-- 全屏护眼硬锁屏 / 通用弹窗 / 小步龙进化庆典 / 顶部 Toast -->
  <EyeLockModal @unlocked="onEyeUnlocked" />
  <AppModal />
  <EvolutionCelebrationModal />
  <ToastHost />
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, defineAsyncComponent } from 'vue'
import AuthView from './components/AuthView.vue'
import OnboardingView from './components/OnboardingView.vue'
import AppNav from './components/AppNav.vue'
import AppHeader from './components/AppHeader.vue'
import DailyHub from './components/DailyHub.vue'
import EyeLockModal from './components/EyeLockModal.vue'
import AppModal from './components/AppModal.vue'
import EvolutionCelebrationModal from './components/pet/EvolutionCelebrationModal.vue'
import ToastHost from './components/ToastHost.vue'

import { store, initStore } from './store/app.js'
import { ui, openEyeLock, showToast } from './store/ui.js'
import { speak, stopSpeaking, unlockAudio } from './utils/audio.js'

// 首屏仅静态加载 DailyHub，其余重型模块按需异步加载，配合 KeepAlive 兼顾首屏速度与切换状态
const TAB_COMPONENTS = {
  today: DailyHub,
  challenge: defineAsyncComponent(() => import('./components/ChallengeModule.vue')),
  explore: defineAsyncComponent(() => import('./components/ExploreModule.vue')),
  growth: defineAsyncComponent(() => import('./components/GrowthCenter.vue')),
  study: defineAsyncComponent(() => import('./components/StudyHub.vue')),
  math: defineAsyncComponent(() => import('./components/MathModule.vue')),
  chinese: defineAsyncComponent(() => import('./components/ChineseModule.vue')),
  english: defineAsyncComponent(() => import('./components/EnglishModule.vue')),
  focus: defineAsyncComponent(() => import('./components/FocusModule.vue')),
  vault: defineAsyncComponent(() => import('./components/VaultModule.vue')),
  parent: defineAsyncComponent(() => import('./components/ParentDashboard.vue')),
}

const activeTabComponent = computed(() => TAB_COMPONENTS[ui.tab] || DailyHub)

const view = computed(() => {
  if (!store.booted) return 'loading'
  if (!store.session || !store.profile) return 'auth'
  if (!store.profile.onboarded) return 'onboarding'
  return 'app'
})

// =========================================================================
// 护眼倒计时与硬锁屏
// =========================================================================
const eyeSecondsLeft = ref(15 * 60)
const eyeRunning = ref(false)
let eyeTimer = null

const eyeFormatted = computed(() => {
  const m = String(Math.floor(eyeSecondsLeft.value / 60)).padStart(2, '0')
  const s = String(eyeSecondsLeft.value % 60).padStart(2, '0')
  return `${m}:${s}`
})

function resetEyeTimer() {
  eyeSecondsLeft.value = (store.profile?.eyeLimitMin || 15) * 60
  eyeRunning.value = true
}

function toggleEye() {
  eyeRunning.value = !eyeRunning.value
}

function triggerHardLock() {
  eyeRunning.value = false
  openEyeLock()
  speak('小朋友，眼睛累啦，休息一下吧！')
}
ui.triggerHardLock = triggerHardLock

function onEyeUnlocked() {
  resetEyeTimer()
  showToast('已解锁并续时')
}

watch(view, (v) => {
  if (v === 'app') {
    resetEyeTimer()
  } else {
    eyeRunning.value = false
    stopSpeaking()
  }
})

// 切换功能模块时立即停止上一个模块的朗读/音频
watch(() => ui.tab, () => {
  stopSpeaking()
})

// =========================================================================
// 生命周期
// =========================================================================
function onFirstGesture() {
  unlockAudio()
  window.removeEventListener('pointerdown', onFirstGesture)
}

onMounted(() => {
  initStore()
  window.addEventListener('pointerdown', onFirstGesture)
  eyeTimer = setInterval(() => {
    if (view.value !== 'app' || !eyeRunning.value || ui.eyeLock.visible) return
    if (eyeSecondsLeft.value > 0) {
      eyeSecondsLeft.value--
      if (eyeSecondsLeft.value === 0) triggerHardLock()
    }
  }, 1000)
})

onBeforeUnmount(() => {
  clearInterval(eyeTimer)
  window.removeEventListener('pointerdown', onFirstGesture)
})
</script>
