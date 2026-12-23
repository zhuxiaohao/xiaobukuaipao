/**
 * 把内置 g2_s1 题库同步到管理后台数据 backend/data/curriculum.json，
 * 并 bump revision 触发前端内容增量同步。
 * 运行：node scripts/sync_g2_admin.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { DEFAULT_CURRICULUM } from '../frontend/src/data/curriculum.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const FILE = path.join(ROOT, 'backend', 'data', 'curriculum.json')

const data = JSON.parse(readFileSync(FILE, 'utf8'))
const src = DEFAULT_CURRICULUM.g2_s1
const old = data.terms.g2_s1 || {}

const merged = {
  ...old,
  id: 'g2_s1',
  label: old.label || '二年级·上册',
  chineseUnits: src.chineseUnits,
  englishUnits: src.englishUnits,
  poems: src.poems,
  phonics: src.phonics,
  pinyin: src.pinyin || [],
}

const same = JSON.stringify({ ...old, id: old.id, label: old.label }) === JSON.stringify({ ...merged, id: old.id, label: old.label })
if (same) {
  console.log('g2_s1 后台数据已是最新，未改动 revision')
} else {
  data.terms.g2_s1 = merged
  data.revision = Number(data.revision || 0) + 1
  data.updatedAt = new Date().toISOString()
  writeFileSync(FILE, JSON.stringify(data, null, 2) + '\n', 'utf8')
  console.log(`已更新后台 g2_s1：${merged.chineseUnits.length} 语文单元 / ${merged.englishUnits.length} 英语单元 / ${merged.poems.length} 首古诗`)
  console.log(`revision -> ${data.revision}, updatedAt -> ${data.updatedAt}`)
}
