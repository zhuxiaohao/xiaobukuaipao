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
  <div v-else class="app-root h-dvh w-full overflow-hidden flex flex-col bg-[#FAF6ED]">
    <div class="flex-1 flex flex-col md:flex-row h-full overflow-hidden">
      <AppNav />

      <!-- 右侧主容器（顶部状态栏 + 滚动内容区） -->
      <div class="flex-1 flex flex-col h-full overflow-hidden min-w-0">
        <AppHeader :eye-formatted="eyeFormatted" :eye-running="eyeRunning" @toggle-eye="toggleEye" />

        <div
          v-if="isOffline"
          role="status"
          class="bg-amber-100 border-b border-amber-300 text-amber-900 px-3 py-1.5 text-center text-xs font-extrabold shrink-0"
        >
          📡 当前离线模式 · 做题进度已安全保存在本机
        </div>

        <main
          id="main-content"
          class="@container flex-1 overflow-y-auto no-scrollbar p-3 sm:p-4 lg:p-5 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-6 pr-[max(0.75rem,env(safe-area-inset-right))] sm:pr-[max(1rem,env(safe-area-inset-right))] lg:pr-[max(1.25rem,env(safe-area-inset-right))] max-w-6xl w-full mx-auto"
        >
          <div
            v-if="tabCrash"
            class="bg-white border-4 border-amber-200 rounded-3xl p-6 sm:p-8 text-center shadow-sm space-y-4 max-w-lg mx-auto my-6"
            role="alert"
          >
            <div class="text-5xl">😴</div>
            <div class="space-y-1">
              <h3 class="text-lg font-extrabold text-stone-800">哎呀，这一页刚才打了个盹</h3>
              <p class="text-xs font-bold text-stone-500">别担心，星星和学习记录都好好的</p>
            </div>
            <div class="flex flex-wrap justify-center gap-3 pt-1">
              <button
                type="button"
                class="btn-bounce tablet-touch-btn min-h-[48px] px-5 py-2.5 rounded-2xl bg-amber-500 text-white text-sm font-extrabold shadow-xs"
                @click="recoverCurrentTab"
              >
                🔄 重新打开这一页
              </button>
              <button
                type="button"
                class="btn-bounce tablet-touch-btn min-h-[48px] px-5 py-2.5 rounded-2xl bg-emerald-50 border-2 border-emerald-200 text-emerald-800 text-sm font-extrabold"
                @click="recoverToToday"
              >
                🏠 回到今日成长
              </button>
            </div>
          </div>
          <KeepAlive v-else :key="store.profile?.childId || 'default'" :max="4">
            <component :is="activeTabComponent" :key="ui.tab" />
          </KeepAlive>
        </main>
      </div>
    </div>
  </div>

  <!-- 全屏护眼硬锁屏 / 通用弹窗 / 小步龙进化庆典 / 顶部 Toast -->
  <div
    v-if="needRefresh"
    class="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-5 left-1/2 -translate-x-1/2 z-[90] w-[calc(100%-1.5rem)] max-w-md bg-amber-500 text-white px-4 py-2.5 rounded-2xl shadow-xl flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold"
  >
    <span>✨ 发现新版本，做完当前题可点此升级</span>
    <button type="button" class="tablet-touch-btn bg-white text-amber-700 px-4 py-2 rounded-xl font-extrabold" @click="applyPwaUpdate">
      立即刷新
    </button>
    <button type="button" class="opacity-80 hover:opacity-100" @click="needRefresh = false">稍后</button>
  </div>
  <EyeLockModal @unlocked="onEyeUnlocked" />
  <AppModal />
  <EvolutionCelebrationModal />
  <ToastHost />
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, onErrorCaptured } from 'vue'
import { registerSW } from 'virtual:pwa-register'
import AuthView from './components/AuthView.vue'
import OnboardingView from './components/OnboardingView.vue'
import AppNav from './components/AppNav.vue'
import AppHeader from './components/AppHeader.vue'
import DailyHub from './components/DailyHub.vue'
import EyeLockModal from './components/EyeLockModal.vue'
import AppModal from './components/AppModal.vue'
import EvolutionCelebrationModal from './components/pet/EvolutionCelebrationModal.vue'
import ToastHost from './components/ToastHost.vue'

import { store, initStore, checkDayRollover, todayStr, syncNow, checkContentSync, installCrossTabStorageSync } from './store/app.js'
import { ui, openEyeLock, showToast, switchTab } from './store/ui.js'
import { speak, stopSpeaking, unlockAudio } from './utils/audio.js'
import { defineResilientAsyncTab } from './utils/asyncTab.js'

// PWA 温和更新提示：避免做题中途静默刷新丢失状态
const needRefresh = ref(false)
let updateSW = null
try {
  updateSW = registerSW({
    onNeedRefresh() {
      needRefresh.value = true
    },
  })
} catch {}

function applyPwaUpdate() {
  needRefresh.value = false
  if (typeof updateSW === 'function') updateSW(true)
  else window.location.reload()
}

// 首屏仅静态加载 DailyHub，其余重型模块按需异步加载，配合防白屏错误边界与 KeepAlive
const TAB_COMPONENTS = {
  today: DailyHub,
  challenge: defineResilientAsyncTab(() => import('./components/ChallengeModule.vue')),
  explore: defineResilientAsyncTab(() => import('./components/ExploreModule.vue')),
  growth: defineResilientAsyncTab(() => import('./components/GrowthCenter.vue')),
  study: defineResilientAsyncTab(() => import('./components/StudyHub.vue')),
  math: defineResilientAsyncTab(() => import('./components/MathModule.vue')),
  chinese: defineResilientAsyncTab(() => import('./components/ChineseModule.vue')),
  english: defineResilientAsyncTab(() => import('./components/EnglishModule.vue')),
  focus: defineResilientAsyncTab(() => import('./components/FocusModule.vue')),
  vault: defineResilientAsyncTab(() => import('./components/VaultModule.vue')),
  parent: defineResilientAsyncTab(() => import('./components/ParentDashboard.vue')),
}

const tabCrash = ref(null)
const isOffline = ref(typeof navigator !== 'undefined' ? !navigator.onLine : false)
let reconnectSyncTimer = null
let uninstallStorageSync = null

onErrorCaptured((err, _instance, info) => {
  const payload = {
    tab: ui.tab,
    message: err?.message || '未知错误',
    info: String(info || ''),
    time: new Date().toISOString(),
  }
  try {
    sessionStorage.setItem('xiaobu_last_error', JSON.stringify(payload))
  } catch {}
  stopSpeaking()
  tabCrash.value = payload
  return false
})

function recoverCurrentTab() {
  tabCrash.value = null
}

function recoverToToday() {
  tabCrash.value = null
  switchTab('today')
}

function onNetworkOffline() {
  isOffline.value = true
  clearTimeout(reconnectSyncTimer)
}

function onNetworkOnline() {
  isOffline.value = false
  clearTimeout(reconnectSyncTimer)
  reconnectSyncTimer = setTimeout(async () => {
    if (!store.session) return
    try {
      const jobs = []
      if (store.pendingSync > 0) jobs.push(syncNow(true))
      jobs.push(checkContentSync({ silent: true }))
      const results = await Promise.allSettled(jobs)
      if (results.some((r) => r.status === 'fulfilled')) {
        showToast('网络已恢复，学习进度已同步')
      }
    } catch {}
  }, 1500)
}

const activeTabComponent = computed(() => TAB_COMPONENTS[ui.tab] || DailyHub)

const view = computed(() => {
  if (!store.booted) return 'loading'
  if (!store.session || !store.profile) return 'auth'
  if (!store.profile.onboarded) return 'onboarding'
  return 'app'
})

// =========================================================================
// 护眼倒计时与硬锁屏（按 childId 持久化，防刷新/切后台绕过）
// =========================================================================
const eyeSecondsLeft = ref(15 * 60)
const eyeRunning = ref(false)
const eyeLocked = ref(false)
let eyeTimer = null
let lastTickMs = Date.now()

function eyeStorageKey() {
  return `xiaobu_v2_eye_${store.profile?.childId || 'default'}`
}

function defaultEyeSec() {
  return Math.max(1, Number(store.profile?.eyeLimitMin || 15)) * 60
}

function persistEyeState() {
  try {
    localStorage.setItem(eyeStorageKey(), JSON.stringify({
      date: todayStr(),
      remainingSec: Math.max(0, Math.floor(eyeSecondsLeft.value)),
      locked: !!eyeLocked.value,
      lastActiveAt: Date.now(),
    }))
  } catch {}
}

function restoreEyeState() {
  const def = defaultEyeSec()
  const today = todayStr()
  try {
    const raw = localStorage.getItem(eyeStorageKey())
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed.date === today) {
        eyeSecondsLeft.value = Math.min(def, Math.max(0, Number(parsed.remainingSec ?? def)))
        eyeLocked.value = !!parsed.locked || eyeSecondsLeft.value === 0
        lastTickMs = Date.now()
        if (eyeLocked.value) {
          eyeRunning.value = false
          openEyeLock()
        } else {
          eyeRunning.value = true
        }
        return
      }
    }
  } catch {}
  eyeSecondsLeft.value = def
  eyeLocked.value = false
  eyeRunning.value = true
  lastTickMs = Date.now()
  persistEyeState()
}

const eyeFormatted = computed(() => {
  const m = String(Math.floor(eyeSecondsLeft.value / 60)).padStart(2, '0')
  const s = String(eyeSecondsLeft.value % 60).padStart(2, '0')
  return `${m}:${s}`
})

function resetEyeTimer() {
  eyeSecondsLeft.value = defaultEyeSec()
  eyeLocked.value = false
  eyeRunning.value = true
  lastTickMs = Date.now()
  persistEyeState()
}

function toggleEye() {
  if (eyeLocked.value) {
    openEyeLock()
    return
  }
  showToast('👀 护眼计时中，如需调整时长请到家长后台')
}

function triggerHardLock() {
  eyeRunning.value = false
  eyeLocked.value = true
  eyeSecondsLeft.value = 0
  persistEyeState()
  openEyeLock()
  speak('小朋友，眼睛累啦，休息一下吧！')
}
ui.triggerHardLock = triggerHardLock

function onEyeUnlocked() {
  resetEyeTimer()
  showToast('已解锁并续时')
}

function syncEyeTick() {
  const now = Date.now()
  if (view.value !== 'app' || !eyeRunning.value || eyeLocked.value || ui.eyeLock.visible) {
    lastTickMs = now
    return
  }
  if (document.visibilityState !== 'visible') {
    lastTickMs = now
    return
  }
  const deltaSec = Math.floor((now - lastTickMs) / 1000)
  if (deltaSec <= 0) return
  lastTickMs += deltaSec * 1000
  eyeSecondsLeft.value = Math.max(0, eyeSecondsLeft.value - deltaSec)
  if (eyeSecondsLeft.value === 0) {
    triggerHardLock()
  } else if (eyeSecondsLeft.value % 5 === 0) {
    persistEyeState()
  }
}

function onVisibilityChange() {
  if (document.visibilityState === 'hidden') {
    persistEyeState()
    lastTickMs = Date.now()
    return
  }
  lastTickMs = Date.now()
  if (view.value === 'app') {
    if (checkDayRollover()) {
      resetEyeTimer()
    } else if (eyeLocked.value && !ui.eyeLock.visible) {
      openEyeLock()
    }
  }
}

function onWindowFocus() {
  if (view.value === 'app' && checkDayRollover()) {
    resetEyeTimer()
  }
}

watch(view, (v) => {
  if (v === 'app') {
    checkDayRollover()
    restoreEyeState()
  } else {
    eyeRunning.value = false
    stopSpeaking()
  }
})

// 切换孩子档案时切换对应的护眼状态
watch(
  () => store.profile?.childId,
  () => {
    if (view.value === 'app') restoreEyeState()
  },
)

// 切换功能模块时立即停止上一个模块的朗读/音频并重置异常恢复态
watch(() => ui.tab, () => {
  stopSpeaking()
  tabCrash.value = null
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
  uninstallStorageSync = installCrossTabStorageSync()
  window.addEventListener('pointerdown', onFirstGesture)
  document.addEventListener('visibilitychange', onVisibilityChange)
  window.addEventListener('focus', onWindowFocus)
  window.addEventListener('online', onNetworkOnline)
  window.addEventListener('offline', onNetworkOffline)
  eyeTimer = setInterval(syncEyeTick, 1000)
})

onBeforeUnmount(() => {
  persistEyeState()
  clearInterval(eyeTimer)
  clearTimeout(reconnectSyncTimer)
  uninstallStorageSync?.()
  window.removeEventListener('pointerdown', onFirstGesture)
  document.removeEventListener('visibilitychange', onVisibilityChange)
  window.removeEventListener('focus', onWindowFocus)
  window.removeEventListener('online', onNetworkOnline)
  window.removeEventListener('offline', onNetworkOffline)
})
</script>
