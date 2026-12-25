#!/usr/bin/env node
/**
 * 将前端内置分包 frontend/src/data/poems/g2_s2~g6_s2.js 的 108 首古诗无损同步至 backend/data/curriculum.json
 * - 仅回填 poems 为空的学期（不动 g1_s1~g2_s1 现有数据）
 * - 逐学期通过 backend/server/lib/validate.mjs validateTerm() 强校验
 * - 原子写入（写 .tmp 后 renameSync）并自动递增 revision
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadTermPoems } from '../frontend/src/data/poems/builtin.js'
import { validateTerm } from '../backend/server/lib/validate.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DATA_FILE = path.resolve(__dirname, '../backend/data/curriculum.json')
const UPPER_TERMS = ['g2_s2', 'g3_s1', 'g3_s2', 'g4_s1', 'g4_s2', 'g5_s1', 'g5_s2', 'g6_s1', 'g6_s2']

const cur = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'))
let updatedTerms = 0
let addedPoems = 0

for (const termId of UPPER_TERMS) {
  const term = cur.terms?.[termId]
  if (!term) continue
  if (Array.isArray(term.poems) && term.poems.length > 0) {
    console.log(`  - ${termId} 已有 ${term.poems.length} 首，跳过`)
    continue
  }
  const poems = await loadTermPoems(termId)
  if (!Array.isArray(poems) || poems.length === 0) continue
  const checked = validateTerm({ ...term, poems }, { existing: term })
  if (!checked.ok) {
    console.error(`❌ ${termId} 校验失败：`, checked.errors)
    process.exit(1)
  }
  term.poems = poems
  updatedTerms += 1
  addedPoems += poems.length
  console.log(`  + ${termId} (${term.label}): 已回填 ${poems.length} 首`)
}

if (updatedTerms === 0) {
  console.log('ℹ️ 所有二下~六下学期已包含古诗，无需修改')
  process.exit(0)
}

cur.revision = (Number(cur.revision) || 1) + 1
cur.updatedAt = new Date().toISOString()

const tmp = `${DATA_FILE}.tmp`
fs.writeFileSync(tmp, JSON.stringify(cur, null, 2), 'utf8')
fs.renameSync(tmp, DATA_FILE)
console.log(`\n✅ 完成：已更新 ${updatedTerms} 个学期，回填 ${addedPoems} 首古诗，curriculum.json revision -> ${cur.revision}`)
