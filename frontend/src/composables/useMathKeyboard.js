// =========================================================================
// composables/useMathKeyboard.js —— 数学高频练习页实体键盘快捷键
// 自动处理修饰键/表单聚焦/弹窗开启守卫，并在失活与卸载时自动解绑
// =========================================================================
import { onBeforeUnmount, onDeactivated, onMounted, onActivated } from 'vue'
import { ui } from '../store/ui.js'

/** 统一全局快捷键阻断守卫：修饰键 / 输入法合成 / 表单聚焦 / 活跃弹窗 */
export function isGlobalShortcutBlocked(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return true
  const target = e.target
  const tag = String(target?.tagName || '').toLowerCase()
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) return true
  if (ui.modal?.visible || ui.eyeLock?.visible) return true
  if (typeof document !== 'undefined' && document.querySelector('[role="dialog"][aria-modal="true"]')) return true
  return false
}

export function useMathKeyboard(onKey) {
  function handler(e) {
    if (isGlobalShortcutBlocked(e)) return
    onKey(e)
  }

  let attached = false
  function attach() {
    if (attached || typeof window === 'undefined') return
    window.addEventListener('keydown', handler)
    attached = true
  }
  function detach() {
    if (!attached || typeof window === 'undefined') return
    window.removeEventListener('keydown', handler)
    attached = false
  }

  onMounted(attach)
  onActivated(attach)
  onDeactivated(detach)
  onBeforeUnmount(detach)
}
