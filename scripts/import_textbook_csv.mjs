#!/usr/bin/env node
// =========================================================================
// T3-01｜极简 Markdown 教辅表 → 标准 Term JSON / curriculum.json 一键转换工具
// 用法：
//   node scripts/import_textbook_csv.mjs scripts/templates/textbook_template.md --out out.json
//   node scripts/import_textbook_csv.mjs <file.md> --write-curriculum
// =========================================================================
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateTerm } from '../backend/server/lib/validate.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const CURRICULUM_PATH = path.join(ROOT, 'backend', 'data', 'curriculum.json')
const POEM_CATALOG_PATH = path.join(ROOT, 'scripts', 'data', 'poemCatalog.js')

export function parseTextbookMarkdown(text) {
  let termId = ''
  let label = ''
  const chineseUnits = []
  const englishUnits = []
  const phonics = []

  let section = '' // chinese | english | phonics
  let curUnit = null

  for (const rawLine of String(text || '').split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line) continue
    const termMatch = /^#\s*term\s*:\s*([a-z0-9_]+)/i.exec(line)
    if (termMatch) { termId = termMatch[1].toLowerCase(); continue }
    const labelMatch = /^#\s*label\s*:\s*(.+)/i.exec(line)
    if (labelMatch) { label = labelMatch[1].trim(); continue }

    const cnUnit = /^##\s*chinese\s*:\s*([^|]+)\|\s*(.+)/i.exec(line)
    if (cnUnit) {
      section = 'chinese'
      curUnit = { id: cnUnit[1].trim(), title: cnUnit[2].trim(), lessons: [] }
      chineseUnits.push(curUnit)
      continue
    }
    const enUnit = /^##\s*english\s*:\s*([^|]+)\|\s*(.+)/i.exec(line)
    if (enUnit) {
      section = 'english'
      curUnit = { id: enUnit[1].trim(), title: enUnit[2].trim(), words: [] }
      englishUnits.push(curUnit)
      continue
    }
    if (/^##\s*phonics\b/i.test(line)) {
      section = 'phonics'
      curUnit = null
      continue
    }

    if (line.startsWith('-')) {
      const body = line.slice(1).trim()
      if (section === 'chinese' && curUnit) {
        const idx = body.indexOf(':')
        const lTitle = idx >= 0 ? body.slice(0, idx).trim() : '生字'
        const charsRaw = idx >= 0 ? body.slice(idx + 1) : body
        const chars = charsRaw.split(/[,，、\s]+/).map((s) => s.trim()).filter((c) => /^[\u4e00-\u9fa5]$/.test(c))
        if (chars.length) curUnit.lessons.push({ title: lTitle, chars })
      } else if (section === 'english' && curUnit) {
        const parts = body.split('|').map((s) => s.trim())
        if (parts[0] && parts[1]) {
          curUnit.words.push({ word: parts[0], cn: parts[1], emoji: parts[2] || '🌟' })
        }
      } else if (section === 'phonics') {
        const parts = body.split('|').map((s) => s.trim())
        const w = String(parts[0] || '').toLowerCase()
        if (/^[a-z]{2,15}$/.test(w)) {
          phonics.push({ word: w, letters: w.split(''), cn: parts[1] || '', emoji: parts[2] || '🌟' })
        }
      }
    }
  }

  return { termId, label, term: { chineseUnits, englishUnits, poems: [], phonics } }
}

async function loadTermPoemsFromCatalog(termId) {
  if (!existsSync(POEM_CATALOG_PATH)) return []
  try {
    const mod = await import(`file://${POEM_CATALOG_PATH.replace(/\\/g, '/')}`)
    const catalog = mod.POEM_CATALOG || mod.default || {}
    return Array.isArray(catalog[termId]) ? catalog[termId] : []
  } catch {
    return []
  }
}

async function main() {
  const args = process.argv.slice(2)
  const fileArg = args.find((a) => !a.startsWith('--'))
  if (!fileArg) {
    console.error('用法: node scripts/import_textbook_csv.mjs <template.md> [--out out.json] [--write-curriculum]')
    process.exit(1)
  }
  const md = readFileSync(path.resolve(fileArg), 'utf8')
  const parsed = parseTextbookMarkdown(md)
  if (!parsed.termId) throw new Error('缺少 # term: <termId> 头部声明')

  const poems = await loadTermPoemsFromCatalog(parsed.termId)
  if (poems.length) {
    parsed.term.poems = poems.map((p) => ({
      title: p.title,
      author: p.author || '',
      lines: Array.isArray(p.lines)
        ? p.lines.map((l) => (Array.isArray(l) ? l.map((x) => (Array.isArray(x) ? x[0] : x)).join('') : String(l)))
        : [],
    }))
  }

  const check = validateTerm(parsed.term)
  if (!check.ok) {
    console.error('[validate failed]', check.errors)
    process.exit(1)
  }

  const outIdx = args.indexOf('--out')
  if (outIdx >= 0 && args[outIdx + 1]) {
    const outPath = path.resolve(args[outIdx + 1])
    mkdirSync(path.dirname(outPath), { recursive: true })
    writeFileSync(outPath, JSON.stringify({ termId: parsed.termId, label: parsed.label, term: check.term }, null, 2), 'utf8')
    console.log(`[ok] 已导出标准学段包：${outPath}`)
  }

  if (args.includes('--write-curriculum')) {
    const cur = JSON.parse(readFileSync(CURRICULUM_PATH, 'utf8'))
    cur.terms = cur.terms || {}
    cur.terms[parsed.termId] = check.term
    cur.revision = (Number(cur.revision) || 1) + 1
    cur.updatedAt = new Date().toISOString()
    writeFileSync(CURRICULUM_PATH, JSON.stringify(cur, null, 2), 'utf8')
    const termJsPath = path.join(ROOT, 'frontend', 'src', 'data', 'terms', `${parsed.termId}.js`)
    const varName = `${parsed.termId.toUpperCase()}_DATA`
    writeFileSync(termJsPath, `// 由 scripts/import_textbook_csv.mjs 自动生成\nexport const ${varName} = ${JSON.stringify(check.term, null, 2)}\n`, 'utf8')
    console.log(`[ok] 已写入 ${CURRICULUM_PATH} 与 ${termJsPath}`)
  }

  console.log(`[summary] ${parsed.termId}: 语文 ${check.term.chineseUnits.length} 单元, 英语 ${check.term.englishUnits.length} 单元, 古诗 ${check.term.poems.length} 首, 拼读 ${check.term.phonics.length} 词`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error('[error]', err.message)
    process.exit(1)
  })
}
