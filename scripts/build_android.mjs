#!/usr/bin/env node
/**
 * Capacitor Android 平板一键构建同步脚本
 * 1. 执行学生端构建 npm run build
 * 2. 校验产物中不存在误写的本地调试地址
 * 3. 若已安装 @capacitor/cli，则执行 npx cap sync android
 */
import { execSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const distIndex = path.join(root, 'frontend', 'dist', 'index.html')

console.log('[android] 1/3 构建学生端前端...')
execSync('npm run build', { stdio: 'inherit' })

if (!existsSync(distIndex)) {
  console.error('[android] 构建失败：缺少 frontend/dist/index.html')
  process.exit(1)
}

console.log('[android] 2/3 校验产物无本地调试地址...')
const html = readFileSync(distIndex, 'utf8')
if (/localhost:(5173|5174|8787|8090)/i.test(html)) {
  console.error('[android] 检测到产物包含本地调试地址，请检查配置')
  process.exit(1)
}

console.log('[android] 3/3 检查 Capacitor 环境并同步...')
if (!existsSync(path.join(root, 'android'))) {
  console.log('[android] 尚未初始化 android 工程，请先执行：')
  console.log('  npm i -D @capacitor/cli && npm i @capacitor/core @capacitor/android && npx cap add android')
  console.log('[android] 并在 AndroidManifest.xml 添加 RECORD_AUDIO / INTERNET 权限后重跑本脚本。')
  process.exit(0)
}
execSync('npx cap sync android', { stdio: 'inherit' })
console.log('[android] 同步完成！')
