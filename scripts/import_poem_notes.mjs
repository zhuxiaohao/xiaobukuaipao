// =========================================================================
// 导入 poem-viz 的小学必背古诗讲解数据 → frontend/src/data/poem-notes/<termId>.json
// 数据源：https://github.com/littlejcai/poem-viz 的 dist/assets/poems.js
//   - 诗词原文：公有领域
//   - 结构化讲解数据：PoeMath（Apache-2.0），经 poem-viz（MIT）整理
// 用法：
//   node scripts/import_poem_notes.mjs
//   node scripts/import_poem_notes.mjs --file /path/to/poems.js
// 按学段输出到 poem-notes/g{grade}_s{sem}.json，消除旧版单一 poemNotes.js 冗余。
// =========================================================================
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const SOURCE_URL = 'https://raw.githubusercontent.com/littlejcai/poem-viz/main/dist/assets/poems.js'
const OUT_DIR = path.join(ROOT, 'frontend', 'src', 'data', 'poem-notes')

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}

function normalizeTitle(title) {
  return String(title || '')
    .replace(/[《》]/g, '')
    .replace(/[（(].*?[)）]/g, '')
    .replace(/\s/g, '')
    .trim()
}

async function loadSource() {
  const localFile = arg('file', '')
  const raw = localFile
    ? readFileSync(path.resolve(localFile), 'utf8')
    : await (async () => {
        const res = await fetch(SOURCE_URL, { signal: AbortSignal.timeout(30000) })
        if (!res.ok) throw new Error(`下载失败：HTTP ${res.status}（可用 --file 指定本地文件）`)
        return res.text()
      })()
  const prefix = /window\.POEMS\s*=\s*\[/.exec(raw)
  if (!prefix) throw new Error('无法从 poems.js 中找到 window.POEMS 数组')
  const start = prefix.index + prefix[0].length - 1
  let depth = 0
  let inString = false
  let escaped = false
  let end = -1
  for (let i = start; i < raw.length; i++) {
    const ch = raw[i]
    if (inString) {
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') inString = true
    else if (ch === '[') depth++
    else if (ch === ']') {
      depth--
      if (depth === 0) { end = i + 1; break }
    }
  }
  if (end < 0) throw new Error('window.POEMS 数组括号不匹配')
  return JSON.parse(raw.slice(start, end))
}

function existingTitles() {
  const titles = new Set()
  const file = path.join(ROOT, 'backend', 'data', 'curriculum.json')
  if (!existsSync(file)) return titles
  try {
    const data = JSON.parse(readFileSync(file, 'utf8'))
    for (const term of Object.values(data.terms || {})) {
      for (const p of term.poems || []) titles.add(normalizeTitle(p.title))
    }
  } catch {}
  return titles
}

const source = await loadSource()
if (!Array.isArray(source)) throw new Error('数据源格式不对：应为数组')

const notes = {}
const matched = new Set()
let skipped = 0
const existing = existingTitles()

for (const item of source) {
  const title = String(item.t || '').trim()
  const key = normalizeTitle(title)
  if (!key || notes[key]) { skipped++; continue }
  const translation = String(item.tr || '').trim()
  const appreciation = String(item.ap || '').trim()
  const background = String(item.bg || '').trim()
  const famousLines = Array.isArray(item.fl) ? item.fl.filter(Boolean).map(String) : []
  const noteList = Array.isArray(item.an)
    ? item.an.filter((n) => n && n.w && n.m).map((n) => ({ word: String(n.w), meaning: String(n.m) }))
    : []
  if (!translation && !noteList.length && !appreciation && !background && !famousLines.length) { skipped++; continue }
  notes[key] = {
    title,
    author: String(item.a || '').trim(),
    dynasty: String(item.d || '').trim(),
    grade: Number(item.g) || null,
    term: item.s ? String(item.s) : '',
    translation,
    notes: noteList,
    appreciation,
    background,
    famousLines,
  }
  if (existing.has(key)) matched.add(key)
}

mkdirSync(OUT_DIR, { recursive: true })
const byTerm = new Map()
for (const [key, note] of Object.entries(notes)) {
  const g = Math.max(1, Math.min(6, Number(note.grade) || 1))
  const s = note.term === '下册' || String(note.term) === '2' ? 2 : 1
  const termId = `g${g}_s${s}`
  if (!byTerm.has(termId)) byTerm.set(termId, {})
  byTerm.get(termId)[key] = note
}

for (const [termId, bucket] of [...byTerm.entries()].sort()) {
  const target = path.join(OUT_DIR, `${termId}.json`)
  writeFileSync(target, JSON.stringify(bucket, null, 2) + '\n', 'utf8')
}

console.log(`poem-viz 共 ${source.length} 首，生成讲解 ${Object.keys(notes).length} 条，跳过 ${skipped} 条`)
console.log(`与现有题库标题匹配：${matched.size} / ${existing.size}`)
console.log(`已按学段写入 ${byTerm.size} 个 JSON 文件至 ${OUT_DIR}`)
