#!/usr/bin/env node
// =========================================================================
// T1-03｜英语开源词典（skywind3000/ECDICT）清洗与转换脚本
// 注意：仅用于离线词表扩充参考，学生端默认词库以 frontend/src/data/englishBank/ 精编数据为准。
// 用法：
//   node scripts/import_ecdict.mjs           # 读取 scripts/.cache/ecdict.csv
//   node scripts/import_ecdict.mjs --fetch   # 尝试从 GitHub 拉取精简版并转换
// =========================================================================
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const CACHE_CSV = path.join(ROOT, 'scripts', '.cache', 'ecdict.csv')
const OUT_FILE = path.join(ROOT, 'frontend', 'src', 'data', 'englishBankExtended.js')
const FETCH = process.argv.includes('--fetch')

const RAW_URL = 'https://raw.githubusercontent.com/skywind3000/ECDICT/master/ecdict.csv'

const CAT_KEYWORDS = [
  ['animals', /猫|狗|鸟|鱼|牛|羊|猪|兔|熊|虎|狮|猴|象|鹿|鸭|鸡|蛇|蛙|马|虫|蝶|蜂|狼|狐/],
  ['food', /吃|喝|饭|菜|果|苹果|香蕉|橙|奶|水|茶|面包|蛋|肉|鱼|糖|饼|面|汤|汁|米|梨|瓜/],
  ['family', /爸|妈|父|母|兄|弟|姐|妹|爷|奶|叔|姨|家|友|师|生|人|男|女|孩|宝宝/],
  ['school', /书|笔|本|桌|椅|课|学|校|包|尺|纸|字|读|写|画|题|班|纸/],
  ['body', /头|眼|耳|鼻|嘴|口|手|脚|腿|臂|身|心|发|牙|脸|背|指|颈/],
  ['clothes', /衣|裤|裙|帽|鞋|袜|衫|外套|围巾|手套|戴|穿/],
  ['nature', /天|地|山|水|河|海|湖|树|花|草|叶|林|石|风|云|雨|雪|日|月|星|土|沙/],
  ['colors', /红|黄|蓝|绿|白|黑|紫|橙|粉|棕|灰|色/],
  ['numbers', /一|二|三|四|五|六|七|八|九|十|百|千/],
  ['transport', /车|船|机|飞|骑|开|路|桥|站|票/],
  ['nature', /晴|阴|冷|热|暖|凉|温|湿|干|雾|雷|电/],
  ['home', /房|门|窗|床|灯|锅|碗|杯|勺|电视|电话|沙发|厨房|客厅|屋|家/],
]

const CAT_EMOJI = {
  animals: '🐾', food: '🍽️', family: '👨‍👩‍👧', school: '🎒', body: '🧍',
  clothes: '👕', nature: '🌿', colors: '🎨', numbers: '🔢', transport: '🚗',
  home: '🏠', verbs: '⚡',
}

function parseCsvLine(line) {
  const out = []
  let cur = ''
  let inQ = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') { cur += '"'; i++ }
      else inQ = !inQ
    } else if (ch === ',' && !inQ) {
      out.push(cur); cur = ''
    } else {
      cur += ch
    }
  }
  out.push(cur)
  return out
}

function inferCat(cn) {
  for (const [cat, re] of CAT_KEYWORDS) {
    if (re.test(cn)) return cat
  }
  return 'verbs'
}

function cleanCn(trans) {
  const firstLine = String(trans || '').split(/\\n|\n/)[0] || ''
  return firstLine.replace(/^[a-z]+\.\s*/i, '').split(/[；;,，]/)[0].trim().slice(0, 8)
}

function buildExample(word, cat) {
  const templates = {
    animals: [`I see a cute ${word}.`, `我看见一只可爱的 ${word}。`],
    food: [`I like ${word}.`, `我喜欢 ${word}。`],
    school: [`This is my ${word}.`, `这是我的 ${word}。`],
    nature: [`Look at the ${word}!`, `快看这个 ${word}！`],
    colors: [`It is ${word}.`, `它是 ${word}。`],
    numbers: [`I count ${word}.`, `我数到了 ${word}。`],
  }
  return templates[cat] || [`Let's learn the word ${word}.`, `我们一起来学 ${word}。`]
}

async function main() {
  if (!existsSync(CACHE_CSV)) {
    if (!FETCH) {
      console.log(`[skip] 未找到本地缓存 ${CACHE_CSV}。可下载 skywind3000/ECDICT 的 ecdict.csv 至 scripts/.cache/ecdict.csv 或加 --fetch 运行。`)
      return
    }
    mkdirSync(path.dirname(CACHE_CSV), { recursive: true })
    console.log(`[fetch] ${RAW_URL}`)
    const res = await fetch(RAW_URL)
    if (!res.ok) throw new Error(`下载失败 HTTP ${res.status}`)
    writeFileSync(CACHE_CSV, await res.text(), 'utf8')
  }

  const lines = readFileSync(CACHE_CSV, 'utf8').split(/\r?\n/)
  const out = []
  const seen = new Set()
  for (let i = 1; i < lines.length && out.length < 700; i++) {
    const line = lines[i]
    if (!line) continue
    const cols = parseCsvLine(line)
    const word = String(cols[0] || '').trim().toLowerCase()
    const phonetic = String(cols[1] || '').trim()
    const trans = String(cols[3] || '').trim()
    const tag = String(cols[7] || '')
    const frq = Number(cols[10] || 0)
    if (!/^[a-z]{2,12}$/.test(word) || seen.has(word)) continue
    const isBasic = /\b(zk|primary)\b/.test(tag) || (frq > 0 && frq <= 2000)
    if (!isBasic) continue
    const cn = cleanCn(trans)
    if (!cn) continue
    seen.add(word)
    const cat = inferCat(cn)
    const [ex, exCn] = buildExample(word, cat)
    out.push({
      word,
      ipa: phonetic ? `/${phonetic.replace(/^\/|\/$/g, '')}/` : `/${word}/`,
      cn,
      cat,
      emoji: CAT_EMOJI[cat] || '🌟',
      ex,
      exCn,
    })
  }

  writeFileSync(
    OUT_FILE,
    `// 由 scripts/import_ecdict.mjs 自动生成（MIT 协议：skywind3000/ECDICT）\nexport const ECDICT_EXTENDED_WORDS = ${JSON.stringify(out, null, 2)}\n`,
    'utf8',
  )
  console.log(`[ok] 已生成 ${OUT_FILE}（共 ${out.length} 词）`)
}

main().catch((err) => {
  console.error('[error]', err.message)
  process.exit(1)
})
