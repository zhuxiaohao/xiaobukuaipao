// =========================================================================
// composables/useManagedTimers.js —— 受生命周期管理的定时器集合
// 在 onDeactivated（<KeepAlive> 切页）与 onBeforeUnmount 时自动清理全部句柄
// =========================================================================
import { onBeforeUnmount, onDeactivated } from 'vue'

export function useManagedTimers() {
  const timeouts = new Set()
  const intervals = new Set()

  function setTimeoutSafe(fn, ms) {
    const id = setTimeout(() => {
      timeouts.delete(id)
      fn()
    }, ms)
    timeouts.add(id)
    return id
  }

  function clearTimeoutSafe(id) {
    if (id !== undefined && id !== null) {
      clearTimeout(id)
      timeouts.delete(id)
    }
  }

  function setIntervalSafe(fn, ms) {
    const id = setInterval(fn, ms)
    intervals.add(id)
    return id
  }

  function clearIntervalSafe(id) {
    if (id !== undefined && id !== null) {
      clearInterval(id)
      intervals.delete(id)
    }
  }

  function clearAll() {
    for (const id of timeouts) clearTimeout(id)
    timeouts.clear()
    for (const id of intervals) clearInterval(id)
    intervals.clear()
  }

  onDeactivated(clearAll)
  onBeforeUnmount(clearAll)

  return {
    setTimeoutSafe,
    clearTimeoutSafe,
    setIntervalSafe,
    clearIntervalSafe,
    clearAll,
  }
}
