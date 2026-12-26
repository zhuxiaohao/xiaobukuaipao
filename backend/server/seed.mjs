/**
 * 管理后台初始数据种子
 * 从学生端内置题库（frontend/src/data/curriculum.js）抽取出规范化的后台数据：
 *   backend/data/seed.json       初始快照（用于「恢复初始版本」）
 *   backend/data/curriculum.json 当前生效数据（仅在不存在时写入，加 --reset 覆盖）
 *
 * 运行：node backend/server/seed.mjs [--reset]   （或 npm run seed:server）
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { DEFAULT_CURRICULUM, loadBuiltinTerm } from '../../frontend/src/data/curriculum.js'
import { loadTermPoems } from '../../frontend/src/data/poems/builtin.js'
import { TERM_LABELS, TERM_ORDER, clone, termStats } from './lib/term-format.mjs'
import { validateTerm } from './lib/validate.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.join(__dirname, '..', 'data')
const DATA_FILE = path.join(DATA_DIR, 'curriculum.json')
const SEED_FILE = path.join(DATA_DIR, 'seed.json')

const CJK_RE = /^[\u4e00-\u9fa5]+$/

function toChineseUnits(cur, id) {
  if (Array.isArray(cur.chineseUnits) && cur.chineseUnits.length) {
    return cur.chineseUnits.map((u) => ({
      id: u.id,
      title: u.title,
      ...(Array.isArray(u.garden) && u.garden.length ? { garden: clone(u.garden) } : {}),
      lessons: (u.lessons || []).map((l) => ({
        title: l.title,
        chars: [...(l.chars || [])],
        ...(Array.isArray(l.recognizeChars) && l.recognizeChars.length ? { recognizeChars: [...l.recognizeChars] } : {}),
        ...(Array.isArray(l.words) && l.words.length ? { words: [...l.words] } : {}),
      })),
    }))
  }
  // 旧版扁平示例数据（二年级上册）：把示例生字收进一个单元
  const chars = Array.from(new Set((cur.hanzi || []).filter((c) => typeof c === 'string' && CJK_RE.test(c))))
  const flat = (cur.dictation || []).filter((c) => typeof c === 'string' && CJK_RE.test(c))
  const merged = chars.length ? chars : flat
  return merged.length
    ? [{ id: 'u1', title: '第一单元 · 示例识字', lessons: [{ title: '示例生字', chars: merged }] }]
    : []
}

function toEnglishUnits(cur) {
  if (Array.isArray(cur.englishUnits) && cur.englishUnits.length) {
    return cur.englishUnits.map((u) => ({
      id: u.id,
      title: u.title,
      words: (u.words || []).map((w) => ({ word: w.word, cn: w.cn ?? '', emoji: w.emoji || '🌟' })),
      ...(Array.isArray(u.keySentences) && u.keySentences.length ? { keySentences: clone(u.keySentences) } : {}),
    }))
  }
  const words = (cur.english || []).map((w) => ({ word: w.word, cn: w.cn ?? '', emoji: w.emoji || '🌟' }))
  return words.length ? [{ id: 'u1', title: '示例词汇', words }] : []
}

export async function buildSeedTerms() {
  const terms = {}
  for (const id of TERM_ORDER) {
    const cur = DEFAULT_CURRICULUM[id] || (await loadBuiltinTerm(id))
    if (!cur) throw new Error(`内置题库缺少学段 ${id}`)
    let poems = clone(cur.poems || [])
    if (!poems.length) {
      const extraPoems = await loadTermPoems(id)
      if (Array.isArray(extraPoems) && extraPoems.length) poems = clone(extraPoems)
    }
    const raw = {
      id,
      label: TERM_LABELS[id],
      chineseUnits: toChineseUnits(cur, id),
      poems,
      englishUnits: toEnglishUnits(cur),
      phonics: (cur.phonics || []).map((p) => ({
        word: String(p.word || '').toLowerCase(),
        letters: Array.isArray(p.letters) && p.letters.length ? [...p.letters] : String(p.word || '').toLowerCase().split(''),
        emoji: p.emoji || '🌟',
        cn: p.cn || '',
      })),
      pinyin: clone(cur.pinyin || []),
    }
    // 统一过一遍校验/规范化（重建古诗逐字拼音与全文），保证种子数据与后台保存结果完全一致
    const result = validateTerm(raw, { existing: raw })
    if (!result.ok) throw new Error(`种子数据 ${id} 校验失败：${result.errors.join('；')}`)
    terms[id] = { id, label: TERM_LABELS[id], ...result.term }
  }
  return terms
}

export async function runSeed({ reset = false, silent = false } = {}) {
  mkdirSync(DATA_DIR, { recursive: true })
  const terms = await buildSeedTerms()
  const now = new Date().toISOString()
  const seed = { format: 'xiaobu-curriculum', version: 1, createdAt: now, terms }
  writeFileSync(SEED_FILE, JSON.stringify(seed, null, 2), 'utf8')

  const shouldWrite = reset || !existsSync(DATA_FILE)
  if (shouldWrite) {
    let revision = 1
    if (reset && existsSync(DATA_FILE)) {
      try {
        revision = (JSON.parse(readFileSync(DATA_FILE, 'utf8')).revision || 0) + 1
      } catch {}
    }
    const current = { format: 'xiaobu-curriculum', version: 1, revision, updatedAt: now, terms }
    writeFileSync(DATA_FILE, JSON.stringify(current, null, 2), 'utf8')
  }

  if (!silent) {
    for (const id of TERM_ORDER) {
      const s = termStats(terms[id])
      console.log(
        `[seed] ${TERM_LABELS[id]} (${id}): 语文 ${s.chineseUnits} 单元 / ${s.lessons} 课 / ${s.chars} 写字 / ${s.recognizeChars} 认读 / ${s.garden} 园地 / ${s.poems} 诗；英语 ${s.englishUnits} 单元 / ${s.words} 词 / ${s.keySentences} 句型；拼读 ${s.phonics} 卡`,
      )
    }
    console.log(`[seed] 初始快照 -> ${SEED_FILE}`)
    console.log(`[seed] 当前数据${shouldWrite ? (reset ? '已重置为' : '已初始化') : '已存在，保持'}：${DATA_FILE}`)
  }
  return { seed, terms }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  await runSeed({ reset: process.argv.includes('--reset') })
}
