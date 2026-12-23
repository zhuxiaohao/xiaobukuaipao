// =========================================================================
// 轻量 UI 状态：导航、Toast、通用弹窗、彩带、护眼硬锁屏、家长后台解锁标记
// =========================================================================
import { reactive } from 'vue'

export const ui = reactive({
  tab: 'today',
  sub: {
    today: 'hub',
    study: 'math',
    math: 'calc',
    mathTopic: 'make10',
    chinese: 'dictation',
    english: 'listen',
    vault: 'monsters',
  },
  parentUnlocked: false,
  toast: { visible: false, msg: '' },
  modal: { visible: false, emoji: '🎉', title: '', bodyHtml: '', buttons: [] },
  eyeLock: { visible: false, a: 8, b: 7, answer: 56 },
})

// -------------------------------------------------------------------------
// Toast
// -------------------------------------------------------------------------
let toastTimer = null
export function showToast(msg) {
  ui.toast.msg = msg
  ui.toast.visible = true
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    ui.toast.visible = false
  }, 2200)
}

// -------------------------------------------------------------------------
// 通用弹窗（bodyHtml 支持富文本；按钮可携带 onClick 回调）
// -------------------------------------------------------------------------
export function showModal({ emoji = '🎉', title = '', bodyHtml = '', buttons = [] }) {
  ui.modal.emoji = emoji
  ui.modal.title = title
  ui.modal.bodyHtml = bodyHtml
  ui.modal.buttons = buttons
  ui.modal.visible = true
}

export function closeModal() {
  ui.modal.visible = false
}

// -------------------------------------------------------------------------
// 彩带庆祝
// -------------------------------------------------------------------------
export function launchConfetti() {
  const colors = ['#F59E0B', '#EF4444', '#10B981', '#3B82F6', '#EC4899', '#8B5CF6']
  for (let i = 0; i < 20; i++) {
    const el = document.createElement('div')
    el.className = 'confetti-piece'
    el.style.left = 20 + Math.random() * 60 + 'vw'
    el.style.top = 20 + Math.random() * 20 + 'vh'
    el.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)]
    document.body.appendChild(el)
    setTimeout(() => el.remove(), 1200)
  }
}

// -------------------------------------------------------------------------
// 导航
// -------------------------------------------------------------------------
export function switchTab(tabName, subTabName = null) {
  // 兼容旧的学科直达调用：math / chinese / english 统一归入 study 聚合页
  if (tabName === 'math' || tabName === 'chinese' || tabName === 'english') {
    ui.tab = 'study'
    ui.sub.study = tabName
    if (subTabName && ui.sub[tabName] !== undefined) ui.sub[tabName] = subTabName
  } else if (tabName === 'focus') {
    ui.tab = 'vault'
    ui.sub.vault = 'focus'
  } else {
    ui.tab = tabName
    if (subTabName && ui.sub[tabName] !== undefined) ui.sub[tabName] = subTabName
  }
  const main = document.getElementById('main-content')
  if (main) main.scrollTop = 0
}

export function switchSubTab(parent, sub) {
  ui.sub[parent] = sub
}

// -------------------------------------------------------------------------
// 护眼硬锁屏（乘法题由家长解答）
// -------------------------------------------------------------------------
export function openEyeLock() {
  const a = Math.floor(Math.random() * 4) + 6
  const b = Math.floor(Math.random() * 4) + 6
  ui.eyeLock = { visible: true, a, b, answer: a * b }
}

export function closeEyeLock() {
  ui.eyeLock.visible = false
}
