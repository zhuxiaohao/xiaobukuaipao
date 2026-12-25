#!/usr/bin/env node
/**
 * 将 12 个学段内置数据安全合并到 backend/data/curriculum.json：
 * 仅补充缺失学段或空单元，绝不覆盖后台已编辑过的非空单元。
 */
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseTermId, termMeta } from '../shared/term-meta.mjs'

const ALL_TERMS = [
  'g1_s1', 'g1_s2', 'g2_s1', 'g2_s2',
  'g3_s1', 'g3_s2', 'g4_s1', 'g4_s2',
  'g5_s1', 'g5_s2', 'g6_s1', 'g6_s2',
]

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const CUR_FILE = path.join(ROOT, 'backend', 'data', 'curriculum.json')
const SEED_FILE = path.join(ROOT, 'backend', 'data', 'seed.json')

const data = JSON.parse(readFileSync(CUR_FILE, 'utf8'))
if (!data.terms || typeof data.terms !== 'object') data.terms = {}
const seed = JSON.parse(readFileSync(SEED_FILE, 'utf8'))
if (!seed.terms || typeof seed.terms !== 'object') seed.terms = {}

let added = 0
let filled = 0
for (const termId of ALL_TERMS) {
  const termUrl = pathToFileURL(path.join(ROOT, 'frontend', 'src', 'data', 'terms', `${termId}.js`)).href
  const mod = await import(termUrl)
  const exportKey = `${termId.toUpperCase()}_DATA`
  const builtin = mod[exportKey]
  if (!builtin) continue

  const meta = termMeta(termId)
  const parsed = parseTermId(termId)

  const applyTo = (bucket) => {
    const existing = bucket[termId]
    if (!existing) {
      bucket[termId] = {
        id: termId,
        grade: parsed.grade,
        semester: parsed.semester,
        label: meta.label,
        capabilities: meta.capabilities,
        chineseUnits: builtin.chineseUnits || [],
        englishUnits: builtin.englishUnits || [],
        poems: builtin.poems || [],
        phonics: builtin.phonics || [],
        pinyin: [],
      }
      return 'added'
    }
    let changed = false
    if ((!Array.isArray(existing.chineseUnits) || !existing.chineseUnits.length) && builtin.chineseUnits?.length) {
      existing.chineseUnits = builtin.chineseUnits
      changed = true
    } else if (Array.isArray(existing.chineseUnits) && Array.isArray(builtin.chineseUnits)) {
      const builtinWordByTitle = new Map()
      for (const bu of builtin.chineseUnits) {
        for (const bl of bu.lessons || []) {
          if (bl?.title && Array.isArray(bl.words) && bl.words.length) {
            builtinWordByTitle.set(bl.title, bl.words)
          }
        }
      }
      for (const eu of existing.chineseUnits) {
        for (const el of eu.lessons || []) {
          const bw = builtinWordByTitle.get(el?.title)
          if ((!Array.isArray(el.words) || !el.words.length) && bw?.length) {
            el.words = [...bw]
            changed = true
          }
        }
      }
    }
    if ((!Array.isArray(existing.englishUnits) || !existing.englishUnits.length) && builtin.englishUnits?.length) {
      existing.englishUnits = builtin.englishUnits
      changed = true
    }
    return changed ? 'filled' : 'kept'
  }

  const res = applyTo(data.terms)
  if (res === 'added') added++
  else if (res === 'filled') filled++
  applyTo(seed.terms)
}

writeFileSync(CUR_FILE, JSON.stringify(data, null, 2) + '\n', 'utf8')
writeFileSync(SEED_FILE, JSON.stringify(seed, null, 2) + '\n', 'utf8')
console.log(`✅ [sync:terms] 完成：新增学段 ${added}，补齐空单元 ${filled}，当前共 ${Object.keys(data.terms).length} 个学段（已同步 seed.json）`)
