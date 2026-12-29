import { watch, onBeforeUnmount } from 'vue'

/**
 * 统一弹窗无障碍与键盘体验：
 * - 打开时记录触发元素，关闭时恢复焦点
 * - 支持 Escape 键关闭（可通过 allowEscape: false 显式禁用，如护眼硬锁屏）
 */
export function useDialogA11y(isOpenRef, onClose, { allowEscape = true } = {}) {
  let prevFocus = null
  const isOpen = () => (typeof isOpenRef === 'function' ? Boolean(isOpenRef()) : Boolean(isOpenRef?.value))

  const handleKeydown = (e) => {
    if (!isOpen()) return
    if (e.key === 'Escape' && allowEscape && typeof onClose === 'function') {
      e.preventDefault()
      onClose()
    }
  }

  const restoreFocus = () => {
    if (prevFocus && typeof prevFocus.focus === 'function') {
      try {
        prevFocus.focus()
      } catch {}
    }
    prevFocus = null
  }

  watch(
    isOpenRef,
    (open) => {
      if (typeof window === 'undefined') return
      if (open) {
        prevFocus = document.activeElement
        window.addEventListener('keydown', handleKeydown)
      } else {
        window.removeEventListener('keydown', handleKeydown)
        restoreFocus()
      }
    },
    { immediate: true },
  )

  onBeforeUnmount(() => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', handleKeydown)
    }
    restoreFocus()
  })
}
