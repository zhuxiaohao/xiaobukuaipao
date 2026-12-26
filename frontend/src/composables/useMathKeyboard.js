// =========================================================================
// composables/useMathKeyboard.js —— 数学高频练习页实体键盘快捷键
// 自动处理修饰键/表单聚焦/弹窗开启守卫，并在失活与卸载时自动解绑
// =========================================================================
import { onBeforeUnmount, onDeactivated, onMounted, onActivated } from 'vue'
import { ui } from '../store/ui.js'

export function useMathKeyboard(onKey) {
  function handler(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const target = e.target
    const tag = target?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return
    if (ui.modal?.visible || ui.eyeLock?.visible) return
    if (typeof document !== 'undefined' && document.querySelector('[role="dialog"][aria-modal="true"]')) return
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
