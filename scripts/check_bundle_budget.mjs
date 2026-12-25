#!/usr/bin/env node
/**
 * 构建体积预算门禁脚本（npm run check:bundle）
 * 在 npm run build 之后扫描 frontend/dist/assets/*.js 并校验真实 gzip 体积。
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ASSETS_DIR = path.resolve(__dirname, '../frontend/dist/assets')

const MAX_ENTRY_RAW_KB = 260
const MAX_ENTRY_GZIP_KB = 85

if (!existsSync(ASSETS_DIR)) {
  console.error('❌ [check:bundle] 未找到 frontend/dist/assets，请先执行 npm run build')
  process.exit(1)
}

const files = readdirSync(ASSETS_DIR).filter((f) => f.endsWith('.js'))
const rows = files.map((file) => {
  const buf = readFileSync(path.join(ASSETS_DIR, file))
  const gz = gzipSync(buf)
  return {
    file,
    rawKB: buf.length / 1024,
    gzipKB: gz.length / 1024,
  }
}).sort((a, b) => b.rawKB - a.rawKB)

console.log('📦 [check:bundle] JS Chunk 体积排行（Top 15）：')
for (const r of rows.slice(0, 15)) {
  console.log(`  - ${r.file.padEnd(38)} raw=${r.rawKB.toFixed(2).padStart(7)} kB   gzip=${r.gzipKB.toFixed(2).padStart(6)} kB`)
}

const errors = []
const entry = rows.find((r) => /^index-.*\.js$/.test(r.file))
if (!entry) {
  errors.push('未找到主入口 index-*.js')
} else {
  if (entry.rawKB > MAX_ENTRY_RAW_KB) {
    errors.push(`主入口 ${entry.file} raw 体积 ${entry.rawKB.toFixed(2)} kB 超出预算 ${MAX_ENTRY_RAW_KB} kB`)
  }
  if (entry.gzipKB > MAX_ENTRY_GZIP_KB) {
    errors.push(`主入口 ${entry.file} gzip 体积 ${entry.gzipKB.toFixed(2)} kB 超出预算 ${MAX_ENTRY_GZIP_KB} kB`)
  }
}

for (const prefix of ['data-english-vocab', 'data-english-dialog', 'data-english-phonics', 'data-chinese-fun', 'data-explore']) {
  if (!rows.some((r) => r.file.startsWith(prefix))) {
    errors.push(`未检测到独立分包 ${prefix}-*.js，请检查 Vite manualChunks 或动态 import()`)
  }
}

if (errors.length) {
  console.error('\n❌ [check:bundle] 预算门禁未通过：\n- ' + errors.join('\n- '))
  process.exit(1)
}

console.log(`\n✅ [check:bundle] 通过：主入口 ${entry.file} raw=${entry.rawKB.toFixed(2)} kB / gzip=${entry.gzipKB.toFixed(2)} kB，5 个数据分包已独立拆分`)
