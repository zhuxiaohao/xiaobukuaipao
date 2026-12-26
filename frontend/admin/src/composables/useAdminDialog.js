// =========================================================================
// 管理后台弹窗无障碍 composable（Escape 关闭 + 焦点恢复）
// =========================================================================
import { watch, onBeforeUnmount } from 'vue'

export function useAdminDialog(isOpenRef, onClose) {
  let prevFocus = null

  function handleKeydown(e) {
    if (e.key === 'Escape' && isOpenRef.value) {
      e.preventDefault()
      onClose?.()
    }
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
        if (prevFocus && typeof prevFocus.focus === 'function') {
          prevFocus.focus()
          prevFocus = null
        }
      }
    },
    { immediate: true },
  )

  onBeforeUnmount(() => {
    if (typeof window !== 'undefined') window.removeEventListener('keydown', handleKeydown)
  })
}
