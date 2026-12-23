// =========================================================================
// 抓取/筛选《唐诗三百首》→ 本项目古诗格式
// 数据源：https://github.com/josechanfm/300 的 300.json（简体中文，字段 title/author/contents/type）
// 输出：scripts/tang_poems_picked.json —— 元素形如 { title, author, lines }，
//       可直接粘进 scripts/build_term_data.mjs 的 G1_S1_POEMS / G1_S2_POEMS。
// 拼音不用生成：build_term_data.mjs / validate.mjs 会用 pinyin-pro 自动生成逐字拼音。
//
// 用法：
//   node scripts/fetch_tang_poems.mjs --limit 40
//   node scripts/fetch_tang_poems.mjs --types 五言绝句,七言绝句 --out scripts/tang_poems_picked.json
//   node scripts/fetch_tang_poems.mjs --file /path/to/300.json   # 离线使用本地文件
// =========================================================================
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const SOURCE_URL = 'https://raw.githubusercontent.com/josechanfm/300/master/300.json'

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}
const limit = Math.max(1, Number(arg('limit', '40')) || 40)
const types = arg('types', '五言绝句,七言绝句').split(',').map((s) => s.trim()).filter(Boolean)
const outFile = path.resolve(ROOT, arg('out', 'scripts/tang_poems_picked.json'))
const localFile = arg('file', '')

async function loadSource() {
  if (localFile) return JSON.parse(readFileSync(path.resolve(localFile), 'utf8'))
  const res = await fetch(SOURCE_URL, { signal: AbortSignal.timeout(30000) })
  if (!res.ok) throw new Error(`下载失败：HTTP ${res.status}（可用 --file 指定本地 300.json）`)
  return res.json()
}

/** 与现有题库按标题去重；括号里的“（其二）”等后缀不算差异 */
function normalizeTitle(title) {
  return String(title || '').replace(/[（(].*?[)）]/g, '').replace(/\s/g, '').trim()
}

// 数据源里残留的少数异体字/繁体字，转成简体，避免描红和拼音出错
const VARIANTS = { 馀: '余', 峯: '峰', 畧: '略', 恠: '怪', 眞: '真', 氷: '冰' }
function fixVariants(text) {
  return String(text || '').replace(/[馀峯畧恠眞氷]/g, (ch) => VARIANTS[ch] || ch)
}

function firstLineKey(p) {
  const line = p?.lines?.[0]
  if (!line) return ''
  const text = typeof line === 'string'
    ? line
    : line.map((pair) => (Array.isArray(pair) ? pair[0] : pair)).join('')
  return String(text).replace(/[，。！？；、？!?,.;\s]/g, '')
}

function existingKeys() {
  const titles = new Set()
  const firstLines = new Set()
  const file = path.join(ROOT, 'backend', 'data', 'curriculum.json')
  if (!existsSync(file)) return { titles, firstLines }
  try {
    const data = JSON.parse(readFileSync(file, 'utf8'))
    for (const term of Object.values(data.terms || {})) {
      for (const p of term.poems || []) {
        titles.add(normalizeTitle(p.title))
        const key = firstLineKey(p)
        if (key) firstLines.add(key)
      }
    }
  } catch {}
  return { titles, firstLines }
}

function normalizeLines(contents) {
  // 数据源每行是一联（两句），项目里是一句一行，需要拆开：
  // "空山不见人，但闻人语响。" → ["空山不见人，", "但闻人语响。"]
  const lines = String(contents || '')
    .split(/\r?\n/)
    .flatMap((row) => row.match(/[^，。！？；]+[，。！？；]?/g) || [])
    .map((s) => s.trim())
    .filter(Boolean)
  if (![4, 8].includes(lines.length)) return null
  const cleaned = lines.map((line, i) => {
    const body = line.replace(/[，。！？；、？!?,.;]/g, '')
    if (!/^[\u4e00-\u9fa5]{5}$/.test(body) && !/^[\u4e00-\u9fa5]{7}$/.test(body)) return null
    if (!/[，。！？；？!?]$/.test(line)) return line + (i === lines.length - 1 ? '。' : '，')
    return line
  })
  if (cleaned.some((x) => x === null)) return null
  return cleaned
}

const source = await loadSource()
if (!Array.isArray(source)) throw new Error('数据源格式不对：应为诗词数组')

const { titles: seen, firstLines } = existingKeys()
const picked = []
for (const item of source) {
  if (picked.length >= limit) break
  if (types.length && !types.includes(item.type)) continue
  const title = String(item.title || '').trim()
  const key = normalizeTitle(title)
  if (!title || title.length > 20 || seen.has(key)) continue
  const lines = normalizeLines(item.contents)
  if (!lines) continue
  const lineKey = firstLineKey({ lines })
  if (lineKey && firstLines.has(lineKey)) continue
  const author = String(item.author || '').trim()
  seen.add(key)
  if (lineKey) firstLines.add(lineKey)
  picked.push({
    title: fixVariants(title),
    author: fixVariants(/唐/.test(author) ? author : `【唐】${author || '佚名'}`),
    lines: lines.map(fixVariants),
  })
}

writeFileSync(outFile, JSON.stringify(picked, null, 2) + '\n', 'utf8')
console.log(`筛选 ${types.join('/') || '全部'}，命中 ${picked.length} 首（上限 ${limit}），已写入 ${outFile}`)
console.log(picked.map((p) => `  ${p.title} — ${p.author}`).join('\n'))
console.log('\n下一步：把 JSON 内容粘进 scripts/build_term_data.mjs 的 POEMS 数组；')
console.log('       npm run gen:data && npm run seed:server -- --reset && npm run gen:wordbank && npm run gen:audio')
