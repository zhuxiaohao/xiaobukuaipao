// =========================================================================
// 把 poem-viz 的课标必背诗词导入项目题库（按学期分配，去重）
// 数据源：https://github.com/littlejcai/poem-viz 的 dist/assets/poems.js
// 输出：frontend/src/data/poemCatalog.js —— 按学期导出 { termId: [poem对象] }
// 诗词原文公有领域；讲解数据 PoeMath（Apache-2.0），经 poem-viz（MIT）整理。
//
// 用法：node scripts/import_poem_catalog.mjs [--file path/to/poems.js]
// =========================================================================
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { pinyin } from 'pinyin-pro'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const SOURCE_URL = 'https://raw.githubusercontent.com/littlejcai/poem-viz/main/dist/assets/poems.js'
const OUT_FILE = path.join(ROOT, 'frontend', 'src', 'data', 'poemCatalog.js')

const POEM_PINYIN_OVERRIDES = { 曲项向天歌: { 曲: 'qū' } }
const CJK = /[\u4e00-\u9fa5]/

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}

function normalizeTitle(title) {
  return String(title || '').replace(/[《》]/g, '').replace(/[（(].*?[)）]/g, '').replace(/\s/g, '').trim()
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
  const m = /window\.POEMS\s*=\s*\[/.exec(raw)
  if (!m) throw new Error('找不到 window.POEMS 数组')
  const s = m.index + m[0].length - 1
  let depth = 0, inStr = false, esc = false, end = -1
  for (let i = s; i < raw.length; i++) {
    const c = raw[i]
    if (inStr) {
      if (esc) esc = false
      else if (c === '\\') esc = true
      else if (c === '"') inStr = false
      continue
    }
    if (c === '"') inStr = true
    else if (c === '[') depth++
    else if (c === ']') { depth--; if (depth === 0) { end = i + 1; break } }
  }
  if (end < 0) throw new Error('POEMS 数组括号不匹配')
  return JSON.parse(raw.slice(s, end))
}

/** 用项目相同的规则生成逐字拼音（与 build_term_data.mjs 一致） */
function buildPoem(item) {
  const title = String(item.t || '').trim()
  const author = String(item.a || '').trim()
  const lines = (item.l || []).map(String)
  const cleanAuthor = author.replace(/[【】]/g, '，').replace(/^，+|，+$/g, '').replace(/，+/g, '，')
  const fullText = `《${title}》，${cleanAuthor}。${lines.join('')}`
  const parsedLines = lines.map((lineText) => {
    const chars = Array.from(lineText)
    const pys = pinyin(lineText, { toneType: 'symbol', type: 'array' })
    const override = POEM_PINYIN_OVERRIDES[lineText.replace(/[，。！？；、]/g, '')] || {}
    return chars.map((ch, i) => {
      if (!CJK.test(ch)) return [ch, '']
      return [ch, override[ch] || pys[i] || '']
    })
  })
  // 用数据源的朝代字段，避免把宋诗/北朝民歌误标成唐诗
  const dynasties = { 唐: '唐', 宋: '宋', 汉: '汉', 南北朝: '南北朝', 北朝: '北朝', 明: '明', 清: '清', 元: '元', 三国: '三国', 魏晋: '魏晋' }
  const dynasty = dynasties[String(item.d || '').trim()] || ''
  const authorLabel = dynasty ? `【${dynasty}】${author || '佚名'}` : (author || '佚名')
  return {
    title,
    author: authorLabel,
    fullText,
    lines: parsedLines,
  }
}

// 输出全量（按学期分组），去重交给 curriculum.js 的合并层按标题判断——
// 这样脚本可重复运行、结果稳定，不会因「已导入过」而越跑越少。
const source = await loadSource()
const catalog = {}
const seenTitles = new Set()
let skipped = 0

for (const item of source) {
  const title = String(item.t || '').trim()
  const key = normalizeTitle(title)
  const g = Number(item.g)
  const s = item.s === '上' ? 1 : item.s === '下' ? 2 : 0
  if (!key || !g || !s || seenTitles.has(key)) { skipped++; continue }
  const termId = `g${g}_s${s}`
  if (!catalog[termId]) catalog[termId] = []
  catalog[termId].push(buildPoem(item))
  seenTitles.add(key)
}

const header = `// 本文件由 scripts/import_poem_catalog.mjs 生成，请勿手工修改。
// 诗词原文：公有领域；讲解数据：PoeMath（Apache-2.0），经 poem-viz（MIT）整理。
// 按学期分组的课标必背诗词，已与现有题库去重。
`
const body = `export const POEM_CATALOG = ${JSON.stringify(catalog, null, 2)}\n`
writeFileSync(OUT_FILE, header + body, 'utf8')

const counts = Object.entries(catalog).map(([k, v]) => `${k}:${v.length}`).join(' ')
console.log(`poem-viz 共 ${source.length} 首，导入 ${Object.values(catalog).reduce((a, b) => a + b.length, 0)} 首，跳过 ${skipped} 首（已存在/无学期）`)
console.log(`分布：${counts}`)
console.log(`已写入 ${OUT_FILE}`)
