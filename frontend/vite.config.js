import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const dir = path.dirname(fileURLToPath(import.meta.url))

// 本地 dev / preview 时托管 backend/audio 下的自托管 MP3
// （线上由后台服务 / Caddy 的 /audio/* 托管，行为保持一致）
function pbAudioPlugin() {
  const audioDir = fileURLToPath(new URL('../backend/audio', import.meta.url))
  const middleware = (req, res, next) => {
    if (!req.url || !req.url.startsWith('/audio/')) return next()
    let name
    try {
      name = decodeURIComponent(req.url.split('?')[0].slice('/audio/'.length))
    } catch {
      return next()
    }
    const file = path.join(audioDir, name)
    if (!file.startsWith(audioDir + path.sep) || !existsSync(file) || !statSync(file).isFile()) return next()
    const ext = path.extname(file).toLowerCase()
    res.setHeader('Content-Type', ext === '.mp3' ? 'audio/mpeg' : ext === '.json' ? 'application/json; charset=utf-8' : 'application/octet-stream')
    res.setHeader('Cache-Control', 'public, max-age=2592000, immutable')
    createReadStream(file).pipe(res)
  }
  return {
    name: 'xiaobu-pb-audio',
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}

export default defineConfig({
  // 学生端前端工程根目录：frontend/（构建产物 frontend/dist/）
  root: dir,
  plugins: [
    vue(),
    tailwindcss(),
    pbAudioPlugin(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'],
      manifest: {
        name: '小步成长乐园',
        short_name: '小步成长乐园',
        description: '小学全科互动学习：口算、钟表、人民币、听写、描红、古诗、英语、错题怪兽与积分商城',
        lang: 'zh-CN',
        theme_color: '#FAF6ED',
        background_color: '#FAF6ED',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml' }
        ]
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        navigateFallback: '/index.html',
        // 放行管理后台、后端 API、PocketBase 与自托管音频，避免 SW 拦截 /admin/
        navigateFallbackDenylist: [/^\/admin/, /^\/manage-api/, /^\/api/, /^\/_/, /^\/audio/],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // 真题试卷库公开接口：网络优先（3s 超时回退缓存），保障断网平板可练近期同步试卷
            urlPattern: ({ url }) => url.pathname.startsWith('/manage-api/papers'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'xiaobu-papers-v1',
              networkTimeoutSeconds: 3,
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 7 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // 探索馆与 24 节气公开接口：网络优先（3s 超时回退缓存），保障断网平板可离线阅读
            urlPattern: ({ url }) => url.pathname.startsWith('/manage-api/explore'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'xiaobu-explore-v1',
              networkTimeoutSeconds: 3,
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 7 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // 宠物 20 阶立绘静态图：缓存优先，二次打开秒出
            urlPattern: ({ url }) => /^\/assets\/pets\/.+\.png$/i.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'xiaobu-pets-v1',
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // 实时管理与同步接口：仅走网络，禁止 SW 缓存拦截
            urlPattern: ({ url }) => url.pathname.startsWith('/manage-api/'),
            handler: 'NetworkOnly',
          },
          {
            // 页面导航：网络优先（3s 超时回退预缓存），确保拿到服务端注入的最新 index.html
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'xiaobu-pages-v1',
              networkTimeoutSeconds: 3,
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // 自托管 MP3 音频：缓存优先，离线可听
            urlPattern: ({ url }) => /\.mp3$/i.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'xiaobu-audio-v1',
              expiration: { maxEntries: 6000, maxAgeSeconds: 60 * 60 * 24 * 60 },
              cacheableResponse: { statuses: [0, 200] }
            }
          },
          {
            // 汉字笔顺数据 CDN 缓存
            urlPattern: ({ url }) => url.hostname === 'cdn.jsdelivr.net' && url.pathname.includes('hanzi-writer-data'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'xiaobu-hanzi-data-v1',
              expiration: { maxEntries: 3500, maxAgeSeconds: 60 * 60 * 24 * 180 },
              cacheableResponse: { statuses: [0, 200] }
            }
          }
        ]
      }
    })
  ],
  build: {
    // 沙箱环境下清理大量历史产物可能超时；本地可设 VITE_EMPTY_OUT_DIR=0 跳过清空，默认仍为 true
    emptyOutDir: process.env.VITE_EMPTY_OUT_DIR !== '0',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('vue')) return 'vendor-vue'
            if (id.includes('pocketbase')) return 'vendor-pb'
            if (id.includes('hanzi-writer')) return 'vendor-hanzi'
            if (id.includes('pinyin-pro')) return 'vendor-pinyin'
            return
          }
          if (id.includes('utils/math-engine/terms/')) return 'math-engine-terms'
          if (id.includes('data/englishBank/') && !id.includes('categories.js')) {
            return 'data-english-vocab'
          }
          if (id.includes('data/englishDialogBank.js')) return 'data-english-dialog'
          if (id.includes('data/phonicsBank.js')) return 'data-english-phonics'
          if (id.includes('data/chineseFunBank.js')) return 'data-chinese-fun'
          if (id.includes('data/pinyinCatalog.js')) return 'data-pinyin-catalog'
          if (id.includes('data/chineseWritingPrompts.js')) return 'data-chinese-writing'
          if (id.includes('data/english-readers/')) {
            const m = /data\/english-readers\/(level[123])\.js/.exec(id.replace(/\\/g, '/'))
            if (m) return `data-english-reader-${m[1]}`
            return 'data-english-reader-index'
          }
          if (id.includes('data/chinese-reading/')) {
            const m = /data\/chinese-reading\/(low|mid|high)\.js/.exec(id.replace(/\\/g, '/'))
            if (m) return `data-chinese-reading-${m[1]}`
            return 'data-chinese-reading-index'
          }
          if (id.includes('data/explore/')) {
            const m = /data\/explore\/([a-z]+)\.js/.exec(id.replace(/\\/g, '/'))
            if (m && m[1] !== 'index') return `data-explore-${m[1]}`
            return 'data-explore'
          }
          if (id.includes('data/exploreCatalog.js')) return 'data-explore'
        },
      },
    },
  },
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/api': { target: 'http://127.0.0.1:8090', changeOrigin: true },
      '/_': { target: 'http://127.0.0.1:8090', changeOrigin: true },
      // 数据管理后台服务（node server/index.mjs，默认 8787）
      '/manage-api': { target: 'http://127.0.0.1:8787', changeOrigin: true }
    }
  },
  preview: {
    host: true,
    port: 4173,
    proxy: {
      '/manage-api': { target: 'http://127.0.0.1:8787', changeOrigin: true }
    }
  }
})
