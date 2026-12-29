import { defineAsyncComponent, h } from 'vue'
import TabLoadState from '../components/TabLoadState.vue'

function isChunkError(err) {
  const msg = String(err?.message || err || '')
  return /fetch|import|chunk|network|load|timeout/i.test(msg)
}

/**
 * 封装防白屏异步 Tab 加载器：
 * - delay: 180ms 内加载完不闪烁骨架屏
 * - timeout: 12s 超时转友好错误态
 * - 网络/Chunk 错误自动退避重试 1 次（延迟 800ms）
 */
export function defineResilientAsyncTab(loader) {
  let retryFn = null
  let retryTimer = null
  const clearRetryTimer = () => {
    if (retryTimer !== null) {
      clearTimeout(retryTimer)
      retryTimer = null
    }
  }
  return defineAsyncComponent({
    loader: () => Promise.resolve().then(loader).finally(clearRetryTimer),
    delay: 80,
    timeout: 12000,
    loadingComponent: {
      render: () => h(TabLoadState, { mode: 'loading' }),
    },
    errorComponent: {
      props: { error: { type: [Object, Error, String], default: null } },
      beforeUnmount: clearRetryTimer,
      render() {
        return h(TabLoadState, {
          mode: 'error',
          error: this.error,
          retry: () => {
            clearRetryTimer()
            if (typeof retryFn === 'function') retryFn()
            else if (typeof window !== 'undefined') window.location.reload()
          },
        })
      },
    },
    onError(error, retry, fail, attempts) {
      console.error('[asyncTab] load failed:', error)
      retryFn = retry
      clearRetryTimer()
      if (isChunkError(error) && attempts <= 1) {
        retryTimer = setTimeout(() => {
          retryTimer = null
          retry()
        }, 800)
      } else {
        fail()
      }
    },
  })
}
