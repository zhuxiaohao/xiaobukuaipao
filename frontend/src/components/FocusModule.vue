<template>
  <section class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
    <div class="lg:col-span-7 tablet-compact-card bg-white border-4 border-teal-200 rounded-3xl p-5 sm:p-7 text-center shadow-sm">
      <div class="text-4xl mb-2">⏱️</div>
      <h3 class="text-xl font-extrabold text-teal-900">专注时刻</h3>
      <p class="text-xs text-stone-500 mt-1">安安静静学一会儿，结束说一说学会了什么</p>

      <div class="my-4 lg:my-5">
        <div class="text-5xl sm:text-6xl xl:text-7xl font-extrabold tabular-nums text-teal-700">{{ formatted }}</div>
        <div class="text-xs font-bold text-stone-400 mt-1">目标 {{ focusMinutes }} 分钟</div>
      </div>

      <div class="flex flex-wrap justify-center gap-2.5">
        <button
          v-if="!running && !reviewOpen && remaining === totalSeconds"
          class="btn-bounce tablet-touch-btn bg-teal-500 text-white font-extrabold px-6 py-3 rounded-2xl shadow-sm"
          @click="startTimer"
        >
          ▶️ 开始专注
        </button>
        <button
          v-else-if="!running && !reviewOpen"
          class="btn-bounce tablet-touch-btn bg-amber-500 text-white font-extrabold px-6 py-3 rounded-2xl shadow-sm"
          @click="resumeTimer"
        >
          ▶️ 继续
        </button>
        <button
          v-if="running"
          class="btn-bounce tablet-touch-btn bg-amber-100 text-amber-800 font-extrabold px-6 py-3 rounded-2xl border-2 border-amber-300"
          @click="pauseTimer"
        >
          ⏸️ 暂停一下
        </button>
        <button
          v-if="!running && !reviewOpen && remaining !== totalSeconds"
          class="btn-bounce tablet-touch-btn bg-stone-100 text-stone-600 font-extrabold px-5 py-3 rounded-2xl border-2 border-stone-200"
          @click="resetTimer"
        >
          🔄 重新开始
        </button>
      </div>

      <div class="mt-5 space-y-2">
        <div class="text-xs font-bold text-stone-400">选择时长（切换会重置计时）</div>
        <div class="flex flex-wrap items-center justify-center gap-2">
          <button
            v-for="m in [5, 10, 15, 20, 30]"
            :key="m"
            type="button"
            class="btn-bounce tablet-touch-btn px-3.5 py-2 rounded-xl border-2 text-xs sm:text-sm font-extrabold transition disabled:opacity-50"
            :class="focusMinutes === m ? 'bg-teal-500 text-white border-teal-500 shadow-xs' : 'bg-white text-stone-600 border-stone-200 hover:border-teal-300'"
            :disabled="running"
            @click="selectDuration(m)"
          >
            {{ m }} 分钟
          </button>
        </div>
      </div>
    </div>

    <div class="lg:col-span-5 space-y-4">
      <!-- 结束复盘 -->
      <div v-if="reviewOpen" class="bg-teal-50 border-4 border-teal-300 rounded-3xl p-5 space-y-3">
        <div class="text-center">
          <div class="text-4xl">🎉</div>
          <h4 class="text-lg font-extrabold text-teal-900 mt-1">专注完成！今天学会了什么？</h4>
          <p class="text-xs text-teal-700 mt-1">用自己的话说一说，记得更牢</p>
        </div>
        <textarea
          v-model="reflection"
          rows="3"
          placeholder="例如：我学会了 8 加 7 等于 15，还背了《咏鹅》"
          class="w-full border-2 border-teal-200 rounded-2xl px-4 py-3 text-sm font-bold text-stone-800 bg-white outline-none focus:border-teal-400 focus-visible:ring-2 focus-visible:ring-indigo-300 resize-none user-select-text"
        ></textarea>
        <div class="flex flex-wrap justify-center gap-2">
          <button
            class="btn-bounce tablet-touch-btn bg-teal-500 text-white font-extrabold px-6 py-2.5 rounded-2xl text-sm"
            @click="finishReview"
          >
            ✅ 保存复盘 (+5⭐)
          </button>
          <button
            class="btn-bounce tablet-touch-btn bg-white text-stone-600 font-extrabold px-5 py-2.5 rounded-2xl text-sm border-2 border-stone-200"
            @click="skipReview"
          >
            先不写
          </button>
        </div>
      </div>

      <!-- 最近专注记录 -->
      <div class="bg-white border-2 border-stone-200 rounded-2xl p-4">
        <h4 class="font-extrabold text-stone-700 text-sm mb-2">📖 最近的专注</h4>
        <div v-if="recentSessions.length" class="space-y-2">
          <div
            v-for="s in recentSessions"
            :key="s.date"
            class="bg-stone-50 border border-stone-100 rounded-xl px-3 py-2"
          >
            <div class="flex justify-between text-[11px] font-bold text-stone-400">
              <span>{{ s.date.slice(5) }}</span>
              <span>专注 {{ s.minutes }} 分钟</span>
            </div>
            <div class="text-sm font-bold text-stone-700 mt-0.5">{{ s.reflection || '（没有写复盘）' }}</div>
          </div>
        </div>
        <div v-else class="text-xs text-stone-400">还没有专注记录，开始一次试试吧！</div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, watch, onActivated, onDeactivated, onBeforeUnmount } from 'vue'
import { store, activeTerm, saveProfile, rewardStars, todayStr, noteFocusComplete } from '../store/app.js'
import { showToast } from '../store/ui.js'
import { playCelebrateSound } from '../utils/audio.js'
import { useManagedTimers } from '../composables/useManagedTimers.js'

const { setIntervalSafe, clearIntervalSafe } = useManagedTimers()

const focusMinutes = ref(store.profile?.focusMinutes || 15)
const totalSeconds = computed(() => focusMinutes.value * 60)
const remaining = ref(totalSeconds.value)
const running = ref(false)
const reviewOpen = ref(false)
const reflection = ref('')

let timer = null
let endsAt = 0
let startedAt = 0
let rewardedForSession = false
const FOCUS_SESSION_LIMIT = 120

const formatted = computed(() => {
  const s = Math.max(0, remaining.value)
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
})

const recentSessions = computed(() => {
  const all = store.profile?.focusSessions || {}
  return Object.entries(all)
    .sort(([a], [b]) => String(b).localeCompare(String(a)))
    .slice(0, 5)
    .map(([date, v]) => ({ date, ...(v || {}) }))
})

function clearTimer() {
  if (timer) clearIntervalSafe(timer)
  timer = null
}

function startTimer() {
  if (running.value) return
  rewardedForSession = false
  startedAt = Date.now()
  remaining.value = totalSeconds.value
  endsAt = Date.now() + totalSeconds.value * 1000
  running.value = true
  clearTimer()
  timer = setIntervalSafe(tick, 250)
  showToast('⏱️ 开始专注，加油！')
}

function resumeTimer() {
  if (running.value || reviewOpen.value) return
  endsAt = Date.now() + remaining.value * 1000
  running.value = true
  clearTimer()
  timer = setIntervalSafe(tick, 250)
}

function pauseTimer() {
  if (!running.value) return
  running.value = false
  clearTimer()
  showToast('已暂停，休息一下再继续')
}

function resetTimer() {
  clearTimer()
  running.value = false
  reviewOpen.value = false
  reflection.value = ''
  remaining.value = totalSeconds.value
}

function onDurationChange() {
  if (!store.profile) return
  store.profile.focusMinutes = focusMinutes.value
  saveProfile(false)
  resetTimer()
}

function selectDuration(m) {
  if (running.value) return
  focusMinutes.value = m
  onDurationChange()
}

function tick() {
  const left = Math.ceil((endsAt - Date.now()) / 1000)
  remaining.value = Math.max(0, left)
  if (left <= 0) {
    clearTimer()
    running.value = false
    reviewOpen.value = true
    playCelebrateSound()
    showToast('🎉 专注完成！说说学会了什么吧')
  }
}

function persistSession() {
  const p = store.profile
  if (!p) return
  if (!p.focusSessions || typeof p.focusSessions !== 'object') p.focusSessions = {}
  // 跨零点时归属到「开始专注」那天，避免 23:50 开始的 15 分钟记到第二天
  const start = startedAt ? new Date(startedAt) : new Date()
  const dateKey = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`
  const prev = p.focusSessions[dateKey] || null
  const nextReflection = String(reflection.value || '').trim()
  p.focusSessions[dateKey] = {
    minutes: (Number(prev?.minutes) || 0) + Number(focusMinutes.value || 0),
    count: (Number(prev?.count) || (prev ? 1 : 0)) + 1,
    reflection: nextReflection || String(prev?.reflection || ''),
    finishedAt: new Date().toISOString(),
  }
  const dates = Object.keys(p.focusSessions).sort()
  while (dates.length > FOCUS_SESSION_LIMIT) delete p.focusSessions[dates.shift()]
  saveProfile(false)
}

function finishReview() {
  if (!reviewOpen.value) return
  if (!rewardedForSession) {
    persistSession()
    rewardStars(5)
    noteFocusComplete()
    rewardedForSession = true
  }
  reviewOpen.value = false
  reflection.value = ''
  remaining.value = totalSeconds.value
  playCelebrateSound()
}

function skipReview() {
  if (!reviewOpen.value) return
  if (!rewardedForSession) {
    persistSession()
    rewardStars(3)
    noteFocusComplete()
    rewardedForSession = true
  }
  reviewOpen.value = false
  reflection.value = ''
  remaining.value = totalSeconds.value
  showToast('已记录本次专注，+3⭐')
}

watch(
  () => [store.profile?.childId, activeTerm.value],
  ([nextChildId], [prevChildId] = []) => {
    if (nextChildId !== prevChildId) {
      focusMinutes.value = store.profile?.focusMinutes || 15
    }
    resetTimer()
  },
)

onActivated(() => {
  if (running.value && !timer) {
    tick()
    if (running.value) timer = setIntervalSafe(tick, 250)
  }
})

onDeactivated(() => {
  clearTimer()
})

onBeforeUnmount(() => {
  clearTimer()
})
</script>
