/**
 * 导出音频词库 scripts/wordbank.json，供 scripts/gen_audio.py 批量生成 MP3 使用。
 * 数据来源优先级：
 *   1) 管理后台当前数据 backend/data/curriculum.json（后台修改后立即生效）
 *   2) 学生端内置题库 frontend/src/data/curriculum.js（后台数据文件不存在时回退）
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { DEFAULT_CURRICULUM, loadBuiltinTerm, buildChineseUnits, buildEnglishUnits } from '../frontend/src/data/curriculum.js'
import { loadTermPoems } from '../frontend/src/data/poems/builtin.js'
import { ENGLISH_VOCAB_BANK } from '../frontend/src/data/englishBank.js'
import { PHONICS_BANK } from '../frontend/src/data/phonicsBank.js'
import { expectedAudioEntries, TERM_ORDER, EN_VOICE } from '../backend/server/lib/term-format.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const ADMIN_DATA_FILE = path.join(ROOT, 'backend', 'data', 'curriculum.json')

async function loadTerms() {
  if (existsSync(ADMIN_DATA_FILE)) {
    try {
      const data = JSON.parse(readFileSync(ADMIN_DATA_FILE, 'utf8'))
      if (data?.terms && typeof data.terms === 'object') {
        return { source: '管理后台数据 backend/data/curriculum.json', terms: data.terms }
      }
    } catch (err) {
      console.warn(`[warn] 读取后台数据失败（${err.message}），回退到内置题库`)
    }
  }
  const terms = {}
  for (const id of TERM_ORDER) {
    const cur = DEFAULT_CURRICULUM[id] || (await loadBuiltinTerm(id))
    if (!cur) {
      terms[id] = { id, chineseUnits: [], englishUnits: [], poems: [], phonics: [], pinyin: [] }
      continue
    }
    let poems = cur.poems || []
    if (!poems.length) poems = (await loadTermPoems(id)) || []
    terms[id] = {
      id,
      chineseUnits: Array.isArray(cur.chineseUnits) && cur.chineseUnits.length ? cur.chineseUnits : buildChineseUnits(cur, '本学期'),
      englishUnits: Array.isArray(cur.englishUnits) && cur.englishUnits.length ? cur.englishUnits : buildEnglishUnits(cur),
      poems,
      phonics: cur.phonics || [],
      pinyin: cur.pinyin || [],
    }
  }
  return { source: '内置题库 frontend/src/data/curriculum.js', terms }
}

const { source, terms } = await loadTerms()
const baseEntries = expectedAudioEntries(terms).map(({ key, text, voice, kind }) => ({ key, text, voice, kind }))
const seenKeys = new Set(baseEntries.map((e) => e.key))
const extraEngEntries = []
for (const w of ENGLISH_VOCAB_BANK) {
  const word = String(w.word || '').trim()
  if (!word) continue
  const key = `en_${word.toLowerCase()}`
  if (seenKeys.has(key)) continue
  seenKeys.add(key)
  extraEngEntries.push({ key, text: word, voice: EN_VOICE, kind: 'english' })
}
for (const ph of PHONICS_BANK) {
  const word = String(ph.word || '').trim()
  if (word) {
    const key = `en_${word.toLowerCase()}`
    if (!seenKeys.has(key)) {
      seenKeys.add(key)
      extraEngEntries.push({ key, text: word, voice: EN_VOICE, kind: 'phonics' })
    }
  }
  for (const ch of ph.letters || []) {
    const letter = String(ch || '').trim().toLowerCase()
    if (!letter) continue
    const pKey = `ph_${letter}`
    if (!seenKeys.has(pKey)) {
      seenKeys.add(pKey)
      extraEngEntries.push({ key: pKey, text: letter, voice: EN_VOICE, kind: 'phonics' })
    }
  }
}
const entries = [...baseEntries, ...extraEngEntries]

const outFile = path.join(__dirname, 'wordbank.json')
writeFileSync(outFile, JSON.stringify(entries, null, 2), 'utf8')
console.log(`已从${source}导出 ${entries.length} 条音频词条（含图卡扩展词 ${extraEngEntries.length} 条） -> ${outFile}`)
