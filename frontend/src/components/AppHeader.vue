<template>
  <header class="safe-top-header bg-white/90 backdrop-blur shadow-xs border-b border-amber-200/70 px-1.5 xs:px-2.5 sm:px-5 pb-2 md:pb-1.5 flex items-center justify-between gap-1 xs:gap-1.5 z-30 shrink-0 min-w-0">
    <div class="flex items-center gap-1 xs:gap-1.5 sm:gap-2 relative min-w-0">
      <!-- 孩子头像快捷切换 -->
      <div class="relative shrink-0">
        <button
          class="btn-bounce flex items-center gap-0.5 xs:gap-1 bg-rose-50 border-2 border-rose-200 px-1.5 xs:px-2.5 py-0.5 xs:py-1 md:min-h-[38px] rounded-full text-rose-800 font-extrabold text-[11px] xs:text-xs sm:text-sm shrink-0 touch-hit-expand"
          title="切换小朋友档案"
          @click="gradeMenuOpen = false; childMenuOpen = !childMenuOpen"
        >
          <span class="text-sm xs:text-base leading-none">{{ store.profile?.avatar || '🦁' }}</span>
          <span class="hidden min-[360px]:inline max-w-[3.2rem] xs:max-w-[4.5rem] truncate">{{ store.profile?.nickname || '乐乐' }}</span>
          <span class="text-[11px]">▾</span>
        </button>
        <div
          v-if="childMenuOpen"
          class="fixed inset-0 z-40"
          aria-hidden="true"
          @click="childMenuOpen = false; addingChild = false"
        ></div>
        <Transition name="xb-drop">
        <div
          v-if="childMenuOpen"
          role="dialog"
          aria-modal="true"
          aria-label="切换学习小朋友"
          class="absolute left-0 top-full mt-1.5 w-56 max-w-[calc(100vw-1rem)] max-h-[70dvh] overflow-y-auto bg-white rounded-2xl shadow-xl border-2 border-amber-200 p-2 z-50 space-y-1 origin-top-left"
        >
          <div class="px-2 py-1 text-[11px] font-bold text-stone-500">切换学习小朋友</div>
          <button
            v-for="c in store.childrenList"
            :key="c.id"
            type="button"
            class="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left text-sm font-bold transition"
            :class="c.id === store.profile?.childId ? 'bg-amber-100 text-amber-900' : 'hover:bg-stone-100 text-stone-700'"
            @click="onPickChild(c.id)"
          >
            <span class="flex items-center gap-2 min-w-0">
              <span class="text-lg">{{ c.avatar || '🦁' }}</span>
              <span class="truncate">{{ c.nickname }}</span>
            </span>
            <span class="text-xs text-amber-600 shrink-0">⭐{{ c.stars }}</span>
          </button>
          <div class="border-t border-stone-100 pt-1.5 mt-1">
            <div v-if="addingChild" class="p-1.5 space-y-1.5">
              <div class="flex flex-wrap gap-1.5">
                <button
                  v-for="av in AVATARS"
                  :key="av"
                  type="button"
                  class="min-w-[40px] min-h-[40px] w-10 h-10 rounded-xl tablet-touch-btn text-base flex items-center justify-center border"
                  :class="newChild.avatar === av ? 'bg-amber-100 border-amber-400' : 'border-stone-200'"
                  @click="newChild.avatar = av"
                >
                  {{ av }}
                </button>
              </div>
              <input
                v-model.trim="newChild.nickname"
                type="text"
                placeholder="输入孩子昵称（如 二宝）"
                class="w-full border border-stone-300 rounded-lg px-2 py-1 text-xs"
              />
              <div class="flex gap-1.5">
                <button type="button" class="tablet-touch-btn flex-1 bg-amber-500 text-white rounded-lg py-2 text-xs font-bold" @click="onCreateChild">确定</button>
                <button type="button" class="tablet-touch-btn px-3 bg-stone-100 text-stone-600 rounded-lg py-2 text-xs font-bold" @click="addingChild = false">取消</button>
              </div>
            </div>
            <button
              v-else
              type="button"
              class="w-full text-center py-1.5 rounded-xl text-xs font-extrabold text-sky-600 hover:bg-sky-50 touch-hit-expand"
              @click="addingChild = true"
            >
              + 添加小朋友
            </button>
          </div>
        </div>
        </Transition>
      </div>
      <!-- 年级学期标签（直接下拉切换，与全站联动） -->
      <div class="relative shrink min-w-0">
        <button
          type="button"
          class="btn-bounce flex items-center gap-0.5 xs:gap-1 bg-sky-50 border-2 border-sky-200 px-1.5 xs:px-2.5 py-0.5 xs:py-1 md:min-h-[38px] rounded-full text-sky-800 font-extrabold text-[11px] xs:text-xs sm:text-sm min-w-0 max-w-full touch-hit-expand"
          title="切换当前年级学期"
          @click="childMenuOpen = false; gradeMenuOpen = !gradeMenuOpen"
        >
          <span class="max-w-[4rem] xs:max-w-none truncate">{{ gradeLabel }}</span>
          <span class="text-[11px] shrink-0">▾</span>
        </button>
        <div
          v-if="gradeMenuOpen"
          class="fixed inset-0 z-40"
          aria-hidden="true"
          @click="gradeMenuOpen = false"
        ></div>
        <Transition name="xb-drop">
        <div
          v-if="gradeMenuOpen"
          role="dialog"
          aria-modal="true"
          aria-label="切换当前年级学期"
          class="fixed sm:absolute left-2 sm:left-0 right-2 sm:right-auto top-14 sm:top-full sm:mt-1.5 sm:w-64 max-h-[70dvh] overflow-y-auto bg-white rounded-2xl shadow-xl border-2 border-sky-200 p-2.5 z-50 space-y-1.5 origin-top-left"
        >
          <div class="px-1.5 py-0.5 text-[11px] font-bold text-stone-500">切换当前年级学期（全站同步）</div>
          <div class="grid grid-cols-2 gap-1.5">
            <button
              v-for="t in termOptions"
              :key="t.id"
              type="button"
              class="btn-bounce tablet-touch-btn min-h-[44px] px-2 py-2 rounded-xl border-2 text-xs font-extrabold whitespace-nowrap transition"
              :class="t.id === activeTerm ? 'bg-sky-500 text-white border-sky-500 shadow-xs' : 'bg-sky-50/50 text-stone-700 border-sky-100 hover:border-sky-300 hover:bg-sky-100/70'"
              @click="onPickTerm(t)"
            >
              {{ t.label }}
            </button>
          </div>
        </div>
        </Transition>
      </div>
      <!-- 星星余额 -->
      <button
        class="btn-bounce flex items-center gap-0.5 xs:gap-1 bg-amber-50 border-2 border-amber-200 px-1.5 xs:px-2.5 py-0.5 xs:py-1 md:min-h-[38px] rounded-full shrink-0 touch-hit-expand"
        @click="switchTab('vault', 'shop')"
      >
        <span class="text-xs xs:text-base leading-none">⭐</span>
        <span class="font-extrabold text-amber-600 text-[11px] xs:text-sm leading-none tabular-nums">{{ store.profile?.stars ?? 0 }}</span>
      </button>
      <!-- 连续打卡（< 420px 隐藏，乐园首页已有大号连签卡） -->
      <button
        class="hidden xs:flex btn-bounce items-center gap-1 bg-orange-50 border-2 border-orange-200 px-2 py-0.5 sm:px-2.5 sm:py-1 md:min-h-[38px] rounded-full shrink-0 touch-hit-expand"
        title="连续学习打卡天数"
        @click="switchTab('today')"
      >
        <span class="text-sm sm:text-base leading-none">🔥</span>
        <span class="font-extrabold text-orange-600 text-xs sm:text-sm leading-none tabular-nums">{{ streakDays }}</span>
      </button>
      <!-- 离线 / 同步状态徽章 -->
      <button
        class="hidden lg:flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold btn-bounce border-2 shrink-0 touch-hit-expand"
        :class="syncBadgeClass"
        title="点击立即同步"
        @click="syncNow(false)"
      >
        <span :class="syncDotClass"></span>
        <span>{{ syncText }}</span>
      </button>
    </div>

    <div class="flex items-center gap-1 xs:gap-1.5 sm:gap-2 shrink-0 min-w-0">
      <!-- 今日三科打卡气泡 -->
      <div class="hidden md:flex items-center gap-1 bg-orange-50/80 px-2 py-1 rounded-full border-2 border-orange-100 shrink-0">
        <div v-for="s in subjects" :key="s.k" :class="bubbleClass(s)">{{ s.label }}</div>
      </div>

      <!-- 护眼主题切换 -->
      <button
        class="btn-bounce w-9 h-9 md:w-[44px] md:h-[44px] rounded-full bg-stone-100 border-2 border-stone-200 flex items-center justify-center text-xs sm:text-sm shrink-0 touch-hit-expand-xy"
        :title="themeTitle"
        :aria-label="themeTitle"
        @click="onCycleTheme"
      >
        {{ themeIcon }}
      </button>

      <!-- 一键静音开关 -->
      <button
        class="btn-bounce w-9 h-9 md:w-[44px] md:h-[44px] rounded-full bg-stone-100 border-2 border-stone-200 flex items-center justify-center text-xs sm:text-sm shrink-0 touch-hit-expand-xy"
        title="静音/开启声音"
        aria-label="静音或开启声音"
        @click="onToggleMute"
      >
        {{ audioState.muted ? '🔇' : '🔊' }}
      </button>

      <!-- 护眼倒计时（不可由孩子直接暂停，防绕过） -->
      <div class="flex items-center gap-0.5 xs:gap-1 bg-emerald-50 border-2 border-emerald-200 px-1.5 xs:px-2.5 py-0.5 xs:py-1 md:min-h-[38px] rounded-full shrink-0">
        <button
          class="flex items-center gap-0.5 xs:gap-1 text-emerald-700 font-bold text-[11px] xs:text-xs sm:text-sm btn-bounce"
          title="护眼计时中（调整请前往家长后台）"
          @click="$emit('toggle-eye')"
        >
          <span>{{ eyeRunning ? '👀' : '⏸️' }}</span>
          <span class="tabular-nums">{{ eyeFormatted }}</span>
        </button>
      </div>

      <!-- 家长后台入口（从底部主导航收拢至右上角，降低孩子误触） -->
      <button
        type="button"
        class="btn-bounce w-9 h-9 md:w-[44px] md:h-[44px] rounded-full border-2 flex items-center justify-center text-xs sm:text-sm shrink-0 touch-hit-expand-xy"
        :class="ui.tab === 'parent' ? 'bg-amber-500 border-amber-500 text-white shadow-xs' : 'bg-stone-100 border-stone-200 text-stone-600'"
        title="家长后台"
        aria-label="家长后台"
        @click="switchTab('parent')"
      >
        ⚙️
      </button>
    </div>
  </header>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { store, gradeLabel, isCloudMode, syncNow, streakDays, switchChildProfile, addChildProfile, activeTerm, termOptions, saveParentSettings } from '../store/app.js'
import { ui, switchTab, showToast, showModal, cycleTheme } from '../store/ui.js'
import { audioState, toggleMute, stopSpeaking } from '../utils/audio.js'
import { useDialogA11y } from '../composables/useDialogA11y.js'

const AVATARS = ['🦁', '🐰', '🐼', '🦊', '🐯', '🦄']
const childMenuOpen = ref(false)
const gradeMenuOpen = ref(false)
const addingChild = ref(false)
const newChild = reactive({ nickname: '', avatar: '🐰' })
useDialogA11y(computed(() => childMenuOpen.value || gradeMenuOpen.value), () => {
  childMenuOpen.value = false
  gradeMenuOpen.value = false
  addingChild.value = false
})

async function onPickChild(childId) {
  childMenuOpen.value = false
  addingChild.value = false
  await switchChildProfile(childId)
}

async function onCreateChild() {
  if (!newChild.nickname) {
    showToast('请先输入小朋友昵称')
    return
  }
  const ok = await addChildProfile({
    nickname: newChild.nickname,
    avatar: newChild.avatar,
    gradeTerm: activeTerm.value,
  })
  if (ok) {
    newChild.nickname = ''
    addingChild.value = false
    childMenuOpen.value = false
  }
}

defineProps({
  eyeFormatted: { type: String, default: '15:00' },
  eyeRunning: { type: Boolean, default: true },
})
defineEmits(['toggle-eye'])

const subjects = [
  { k: 'math', label: '数', doneCls: 'bg-sky-500 border-sky-500 text-white' },
  { k: 'chinese', label: '语', doneCls: 'bg-rose-500 border-rose-500 text-white' },
  { k: 'english', label: '英', doneCls: 'bg-indigo-500 border-indigo-500 text-white' },
]

function bubbleClass(s) {
  const done = (store.profile?.dailyTasks?.[s.k] || 0) >= 5
  return done
    ? `w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold border-2 scale-110 ${s.doneCls}`
    : 'w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold border-2 bg-white border-stone-200 text-stone-500'
}

const syncText = computed(() => {
  if (!store.online) return `离线 (${store.pendingSync}待同步)`
  if (store.syncing) return '同步中...'
  if (store.pendingSync > 0) return `${store.pendingSync}条待同步`
  return isCloudMode.value ? '已同步' : '本地已保存'
})

const syncDotClass = computed(() => {
  if (!store.online) return 'w-2 h-2 rounded-full bg-amber-500'
  if (store.syncing || store.pendingSync > 0) return 'w-2 h-2 rounded-full bg-sky-500 animate-pulse'
  return 'w-2 h-2 rounded-full bg-emerald-500'
})

const syncBadgeClass = computed(() => {
  if (!store.online) return 'bg-amber-50 border-amber-200 text-amber-700'
  if (store.syncing || store.pendingSync > 0) return 'bg-sky-50 border-sky-200 text-sky-700'
  return 'bg-emerald-50 border-emerald-200 text-emerald-700'
})

function onPickTerm(t) {
  gradeMenuOpen.value = false
  if (!t?.id || t.id === activeTerm.value) return
  const doSwitch = () => {
    ui.busyQuiz = false
    stopSpeaking()
    saveParentSettings({
      nickname: store.profile?.nickname,
      gradeTerm: t.id,
      eyeLimitMin: store.profile?.eyeLimitMin,
      avatar: store.profile?.avatar,
    })
    showToast(`已切换至 ${t.label}`)
  }
  if (ui.busyQuiz) {
    showModal({
      emoji: '⚠️',
      title: '切换学期会清空答题进度',
      bodyParts: [{ text: `当前试卷正在作答中，切换学期会清空本次答题进度，确定切换到「${t.label}」吗？` }],
      buttons: [
        { text: '继续答题', cls: 'bg-emerald-500 text-white' },
        { text: '确定切换', cls: 'bg-amber-500 text-white', onClick: doSwitch },
      ],
    })
    return
  }
  doSwitch()
}

const themeIcon = computed(() => (ui.theme === 'green' ? '🌿' : ui.theme === 'dark' ? '🌙' : '📜'))
const themeTitle = computed(() => (ui.theme === 'green' ? '护眼绿纸（点击切换）' : ui.theme === 'dark' ? '夜间暖暗（点击切换）' : '默认米白纸（点击切换）'))
function onCycleTheme() {
  const next = cycleTheme()
  showToast(next === 'green' ? '🌿 已切换为淡绿护眼纸' : next === 'dark' ? '🌙 已切换为夜间暖暗纸' : '📜 已切换为默认米白纸')
}

function onToggleMute() {
  const muted = toggleMute()
  showToast(muted ? '已开启静音模式' : '已开启声音')
}
</script>
