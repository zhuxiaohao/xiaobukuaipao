#!/usr/bin/env node
// =========================================================================
// T1-01｜语文开源数据（chinese-xinhua）清洗与成语/歇后语导入脚本
// 用法：
//   node scripts/import_xinhua.mjs            # 读取 scripts/.cache/xinhua/ 下本地缓存
//   node scripts/import_xinhua.mjs --fetch    # 尝试从 GitHub 拉取并缓存后转换
// 输出：
//   打印统计或写入 frontend/src/data/chineseFunExtended.js（仅当存在缓存时覆盖）
// =========================================================================
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const CACHE_DIR = path.join(ROOT, 'scripts', '.cache', 'xinhua')
const OUT_FILE = path.join(ROOT, 'frontend', 'src', 'data', 'chineseFunExtended.js')
const FETCH = process.argv.includes('--fetch')

const RAW_BASE = 'https://raw.githubusercontent.com/pwxcoo/chinese-xinhua/master/data'
const BANNED_RE = /死|杀|鬼|淫|嫖|赌|毒|屎|尿|屁|蠢|笨蛋|滚|骂|狗腿|混蛋|婊|奸|淫|血|尸/

async function ensureFile(name) {
  const fp = path.join(CACHE_DIR, name)
  if (existsSync(fp)) return fp
  if (!FETCH) {
    console.log(`[skip] 未找到本地缓存 ${fp}。可将 pwxcoo/chinese-xinhua 的 data/${name} 放入 scripts/.cache/xinhua/ 或加 --fetch 参数运行。`)
    return null
  }
  mkdirSync(CACHE_DIR, { recursive: true })
  const url = `${RAW_BASE}/${name}`
  console.log(`[fetch] ${url}`)
  const res = await fetch(url)
  if (!res.ok) throw new Error(`下载失败 HTTP ${res.status}: ${url}`)
  const text = await res.text()
  writeFileSync(fp, text, 'utf8')
  return fp
}

function cleanExplain(s, maxLen = 58) {
  const t = String(s || '')
    .replace(/\s+/g, ' ')
    .replace(/[。；;]+$/g, '')
    .trim()
  return t.length > maxLen ? t.slice(0, maxLen) + '…' : t
}

function pickDistractors(pool, ans, count = 3) {
  const set = new Set([ans])
  const cands = pool.filter((x) => x !== ans && x.length === ans.length)
  for (let i = cands.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[cands[i], cands[j]] = [cands[j], cands[i]]
  }
  for (const c of cands) {
    if (set.size >= count + 1) break
    set.add(c)
  }
  return [...set].sort(() => Math.random() - 0.5)
}

async function main() {
  const idiomPath = await ensureFile('idiom.json')
  const xhyPath = await ensureFile('xiehouyu.json')
  if (!idiomPath && !xhyPath) {
    console.log('[done] 无可用缓存文件，保留现有 builtin chineseFunBank.js 不变。')
    return
  }

  const outIdioms = []
  const outRiddles = []

  if (idiomPath) {
    const raw = JSON.parse(readFileSync(idiomPath, 'utf8'))
    const fourChar = raw.filter((it) => {
      const w = String(it?.word || '').trim()
      return /^[\u4e00-\u9fa5]{4}$/.test(w) && it.explanation && !BANNED_RE.test(w + it.explanation)
    })
    const charPool = [...new Set(fourChar.flatMap((it) => [...it.word]))]
    for (const it of fourChar.slice(0, 200)) {
      const chars = [...it.word]
      const blankIdx = 3
      const answer = chars[blankIdx]
      const prompt = chars.map((c, i) => (i === blankIdx ? '( ? )' : c)).join('')
      const options = pickDistractors(charPool, answer, 3)
      if (options.length < 4) continue
      outIdioms.push({
        id: `xh_id_${outIdioms.length + 1}`,
        cat: 'idiom',
        tag: '📜 成语填空',
        grade: '3-6',
        prompt,
        options,
        answer,
        explain: `${it.word}：${cleanExplain(it.explanation)}`,
      })
    }
  }

  if (xhyPath) {
    const raw = JSON.parse(readFileSync(xhyPath, 'utf8'))
    const filtered = raw.filter((it) => {
      const r = String(it?.riddle || '').trim()
      const a = String(it?.answer || '').trim()
      return r.length >= 3 && r.length <= 14 && a.length >= 2 && a.length <= 6 && !BANNED_RE.test(r + a)
    })
    const ansPool = [...new Set(filtered.map((it) => String(it.answer).trim()))]
    for (const it of filtered.slice(0, 150)) {
      const answer = String(it.answer).trim()
      const options = pickDistractors(ansPool, answer, 3)
      if (options.length < 4) continue
      outRiddles.push({
        id: `xh_rd_${outRiddles.length + 1}`,
        cat: 'riddle',
        tag: '😄 歇后语',
        grade: '3-6',
        prompt: `${String(it.riddle).trim()} —— ( ? )`,
        options,
        answer,
        explain: `${it.riddle} —— ${answer}。`,
      })
    }
  }

  const content = `// 由 scripts/import_xinhua.mjs 自动生成（MIT 协议：pwxcoo/chinese-xinhua）\nexport const XINHUA_EXTENDED_BANK = ${JSON.stringify([...outIdioms, ...outRiddles], null, 2)}\n`
  writeFileSync(OUT_FILE, content, 'utf8')
  console.log(`[ok] 已生成 ${OUT_FILE}：成语 ${outIdioms.length} 条，歇后语 ${outRiddles.length} 条。`)
}

main().catch((err) => {
  console.error('[error]', err.message)
  process.exit(1)
})
