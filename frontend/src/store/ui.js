// =========================================================================
// 轻量 UI 状态：导航、Toast、通用弹窗、彩带、护眼硬锁屏、家长后台解锁标记
// =========================================================================
import { reactive } from 'vue'

const THEME_KEY = 'xiaobu_eye_theme'
const VALID_THEMES = ['default', 'green', 'dark']
function loadInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    if (saved && VALID_THEMES.includes(saved)) return saved
  } catch {}
  return 'default'
}
function applyTheme(t) {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = t === 'default' ? '' : t
  }
}

const initialTheme = loadInitialTheme()
applyTheme(initialTheme)

export const ui = reactive({
  tab: 'today',
  theme: initialTheme,
  sub: {
    today: 'hub',
    study: 'math',
    math: 'calc',
    mathTopic: '',
    mathTopicForced: false,
    chinese: 'dictation',
    english: 'listen',
    vault: 'monsters',
  },
  parentUnlocked: false,
  busyQuiz: false,
  pendingCustomPaper: null,
  toast: { visible: false, msg: '' },
  modal: { visible: false, emoji: '🎉', title: '', bodyText: '', bodyParts: [], textarea: null, buttons: [] },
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
// 通用弹窗（纯文本 / bodyParts 分段渲染 / 可选 textarea，禁用 v-html 防 XSS 与吞字）
// -------------------------------------------------------------------------
export function showModal({ emoji = '🎉', title = '', bodyText = '', bodyParts = [], textarea = null, buttons = [] }) {
  ui.modal.emoji = emoji
  ui.modal.title = title
  ui.modal.bodyText = bodyText
  ui.modal.bodyParts = Array.isArray(bodyParts) ? bodyParts : []
  ui.modal.textarea = textarea ? { placeholder: textarea.placeholder || '', value: textarea.value || '' } : null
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

export function setTheme(theme) {
  const next = VALID_THEMES.includes(theme) ? theme : 'default'
  ui.theme = next
  applyTheme(next)
  try {
    localStorage.setItem(THEME_KEY, next)
  } catch {}
  return next
}

export function cycleTheme() {
  const idx = VALID_THEMES.indexOf(ui.theme)
  const next = VALID_THEMES[(idx + 1) % VALID_THEMES.length]
  return setTheme(next)
}

export function closeEyeLock() {
  ui.eyeLock.visible = false
}
