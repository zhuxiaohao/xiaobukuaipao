import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = path.dirname(fileURLToPath(import.meta.url))

// 管理后台界面独立构建：root=frontend/admin/，产物输出到 frontend/admin-dist/，由后台服务以 /admin/ 托管
export default defineConfig({
  root: dir,
  base: '/admin/',
  plugins: [vue(), tailwindcss()],
  resolve: {
    dedupe: ['vue'],
  },
  server: {
    host: true,
    port: 5174,
    strictPort: false,
    proxy: {
      '/manage-api': { target: 'http://127.0.0.1:8787', changeOrigin: true },
      '/audio': { target: 'http://127.0.0.1:8787', changeOrigin: true },
    },
  },
  preview: {
    host: true,
    port: 5175,
    proxy: {
      '/manage-api': { target: 'http://127.0.0.1:8787', changeOrigin: true },
      '/audio': { target: 'http://127.0.0.1:8787', changeOrigin: true },
    },
  },
  build: {
    outDir: path.resolve(dir, '../admin-dist'),
    emptyOutDir: true,
  },
})
