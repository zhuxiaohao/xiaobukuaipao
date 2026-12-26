<template>
  <section class="space-y-4">
    <!-- 乘法锁 -->
    <div v-if="!ui.parentUnlocked" class="bg-white border-4 border-stone-200 rounded-3xl p-6 text-center space-y-4 shadow-sm max-w-md mx-auto">
      <div class="text-5xl">🔒</div>
      <h3 class="text-xl font-extrabold text-stone-800">家长专属后台</h3>
      <p class="text-sm text-stone-500">请回答下面这道乘法题解锁管理功能：</p>
      <div class="text-3xl font-extrabold text-amber-600">{{ lockQuestion.a }} × {{ lockQuestion.b }} = ?</div>
      <div class="flex justify-center gap-2 max-w-xs mx-auto">
        <input
          v-model="lockInput"
          type="number"
          inputmode="numeric"
          placeholder="输入答案"
          class="w-32 min-h-[48px] text-center text-xl font-bold border-2 border-stone-300 rounded-xl px-3 py-2 outline-none focus:border-amber-500"
          @keyup.enter="verifyLock"
        />
        <button class="btn-bounce min-h-[48px] bg-amber-500 text-white font-extrabold px-5 py-2 rounded-xl" @click="verifyLock">解锁</button>
      </div>
      <div class="text-sm font-bold text-red-500 h-5">{{ lockMsg }}</div>
    </div>

    <!-- 家长面板（按需异步加载 3 大子模块） -->
    <div v-else class="space-y-4">
      <div class="flex justify-between items-center bg-stone-800 text-white px-4 py-3 rounded-2xl">
        <span class="font-bold text-sm">🔓 家长模式 ({{ accountBadge }})</span>
        <button class="tablet-touch-btn text-xs bg-stone-600 px-3.5 py-2 rounded-xl font-bold" @click="lockPanel">重新锁定</button>
      </div>

      <ParentDiagnosisOverview @open-builder="customBuilderOpen = true" @open-print="openPrintStudio" />
      <ParentCustomCurriculum />
      <ParentBackupPanel />
      <ParentAccountSettings @logout="logout" />
    </div>

    <CustomPaperBuilderModal
      v-if="customBuilderOpen"
      :open="customBuilderOpen"
      default-subject="math"
      @close="customBuilderOpen = false"
      @start="onParentCustomStart"
      @print="onParentCustomPrint"
    />
    <PrintWorksheetModal v-if="printStudioOpen" :open="printStudioOpen" :preset="printPreset" :custom-paper="customPrintPaper" @close="closePrintStudio" />
  </section>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { defineResilientAsyncTab } from '../utils/asyncTab.js'
import { store, handleLogout } from '../store/app.js'
import { ui, showToast, switchTab } from '../store/ui.js'
import { playWrongSound } from '../utils/audio.js'

const CustomPaperBuilderModal = defineResilientAsyncTab(() => import('./papers/CustomPaperBuilderModal.vue'))
const PrintWorksheetModal = defineResilientAsyncTab(() => import('./PrintWorksheetModal.vue'))
const ParentDiagnosisOverview = defineResilientAsyncTab(() => import('./parent/ParentDiagnosisOverview.vue'))
const ParentCustomCurriculum = defineResilientAsyncTab(() => import('./parent/ParentCustomCurriculum.vue'))
const ParentBackupPanel = defineResilientAsyncTab(() => import('./parent/ParentBackupPanel.vue'))
const ParentAccountSettings = defineResilientAsyncTab(() => import('./parent/ParentAccountSettings.vue'))

const customBuilderOpen = ref(false)
const customPrintPaper = ref(null)
const printStudioOpen = ref(false)
const printPreset = ref(null)

const lockQuestion = reactive({ a: 6, b: 8, answer: 48 })
const lockInput = ref('')
const lockMsg = ref('')

const accountBadge = computed(() => {
  const s = store.session
  if (!s) return ''
  return s.mode === 'pocketbase' ? `云端: ${s.username}` : `本地: ${s.username}`
})

function genLock() {
  lockQuestion.a = Math.floor(Math.random() * 4) + 6
  lockQuestion.b = Math.floor(Math.random() * 4) + 6
  lockQuestion.answer = lockQuestion.a * lockQuestion.b
  lockInput.value = ''
  lockMsg.value = ''
}

function verifyLock() {
  if (parseInt(lockInput.value, 10) === lockQuestion.answer) {
    ui.parentUnlocked = true
  } else {
    playWrongSound()
    lockMsg.value = '答案不对哦，请家长来输入'
  }
}

function lockPanel() {
  ui.parentUnlocked = false
  genLock()
}

function openPrintStudio(preset) {
  printPreset.value = preset || null
  printStudioOpen.value = true
}

function closePrintStudio() {
  printStudioOpen.value = false
  printPreset.value = null
  customPrintPaper.value = null
}

function onParentCustomStart(paper) {
  customBuilderOpen.value = false
  ui.pendingCustomPaper = paper || null
  if (paper?.subject === 'chinese') {
    switchTab('chinese', 'paper')
    showToast('已启动自定义语文模拟卷')
  } else if (paper?.subject === 'english') {
    switchTab('english', 'paper')
    showToast('已启动自定义英语模拟卷')
  } else {
    switchTab('math', 'paper')
    showToast('已启动自定义数学互动卷')
  }
}

function onParentCustomPrint(paper) {
  customBuilderOpen.value = false
  customPrintPaper.value = paper
  printStudioOpen.value = true
}

function logout() {
  handleLogout()
  ui.parentUnlocked = false
  ui.busyQuiz = false
  ui.pendingCustomPaper = null
  ui.tab = 'today'
  Object.assign(ui.sub, {
    today: 'hub',
    study: 'math',
    math: 'calc',
    mathTopic: '',
    mathTopicForced: false,
    chinese: 'dictation',
    english: 'listen',
    vault: 'monsters',
  })
  showToast('已退出登录')
}

watch(() => ui.tab, (tab) => { if (tab === 'parent' && !ui.parentUnlocked) genLock() })
onMounted(() => { if (!ui.parentUnlocked) genLock() })
</script>
