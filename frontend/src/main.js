import { createApp } from 'vue'
import App from './App.vue'
import './style.css'

// 1. 清理历史版本遗留的 PWA Service Worker 与 Cache Storage（不触碰 localStorage 存档）
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((regs) => Promise.all(regs.map((r) => r.unregister())))
    .catch(() => {})
  if ('caches' in window) {
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .catch(() => {})
  }
}

// 2. 发版后旧标签页加载已失效懒加载 chunk 时自动刷新一次拿最新入口
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault()
    const KEY = 'xiaobu_preload_reload_at'
    const now = Date.now()
    let last = 0
    try {
      last = Number(sessionStorage.getItem(KEY) || 0)
    } catch {}
    if (now - last > 15000) {
      try {
        sessionStorage.setItem(KEY, String(now))
      } catch {}
      window.location.reload()
    }
  })
}

createApp(App).mount('#app')
