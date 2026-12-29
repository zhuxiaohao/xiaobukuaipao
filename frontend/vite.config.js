import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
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
          if (id.includes('utils/math-engine/terms/')) {
            const m = /terms\/(g\d_s\d)\.js/.exec(id.replace(/\\/g, '/'))
            return m ? `math-engine-${m[1]}` : 'math-engine-terms'
          }
          if (id.includes('utils/math-engine/')) {
            return 'math-engine-core'
          }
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
