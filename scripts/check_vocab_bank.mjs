#!/usr/bin/env node
/**
 * 英语单词图卡词库与音频完整性校验脚本（T5）
 * 用法：
 *   node scripts/check_vocab_bank.mjs
 *   node scripts/check_vocab_bank.mjs --strict-audio
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  VOCAB_CATEGORIES,
  LEGACY_CATEGORY_IDS,
  ENGLISH_VOCAB_BANK,
} from '../frontend/src/data/englishBank.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const STRICT_AUDIO = process.argv.includes('--strict-audio')
const VALID_POS = new Set(['n.', 'v.', 'adj.', 'adv.', 'num.', 'prep.', 'phr.'])

// 1. 分类完整性
assert.ok(VOCAB_CATEGORIES.length >= 21, `VOCAB_CATEGORIES 应至少包含 all + 20 主题（>= 21），实际 ${VOCAB_CATEGORIES.length}`)
const catIds = new Set(VOCAB_CATEGORIES.map((c) => c.id))
assert.ok(catIds.has('all'), 'VOCAB_CATEGORIES 必须包含 all')
for (const legacyId of LEGACY_CATEGORY_IDS) {
  assert.ok(catIds.has(legacyId), `缺少历史保留主题分类: ${legacyId}`)
}

// 2. 词量达标与字段校验
assert.ok(ENGLISH_VOCAB_BANK.length >= 600, `词库总数应 >= 600，实际 ${ENGLISH_VOCAB_BANK.length}`)

const catCounts = new Map()
const levelCounts = new Map([[1, 0], [2, 0], [3, 0]])
const seenCatWord = new Set()
const uniqueWords = new Set()
const wordRe = /^[A-Za-z0-9'\- ]+$/
const unsafeEmojiRe = /[\u{1F7F0}\u{1FA70}-\u{1FAFF}]/u
const errors = []

for (const w of ENGLISH_VOCAB_BANK) {
  const label = `${w?.cat || '?'}:${w?.word || '?'}`
  if (!w || !catIds.has(w.cat) || w.cat === 'all') errors.push(`非法分类: ${label}`)
  if (![1, 2, 3].includes(w.level)) errors.push(`非法难度等级(${w.level}): ${label}`)
  else levelCounts.set(w.level, levelCounts.get(w.level) + 1)
  if (!VALID_POS.has(w.pos)) errors.push(`非法词性(${w.pos}): ${label}`)
  for (const field of ['cat', 'level', 'pos', 'word', 'ipa', 'cn', 'emoji', 'ex', 'exCn']) {
    if (w[field] === undefined || w[field] === null || String(w[field]).trim() === '') {
      errors.push(`缺失必填字段 ${field}: ${label}`)
    }
  }
  const word = String(w.word || '')
  if (!wordRe.test(word)) errors.push(`单词含非法字符: ${label}`)
  const ipa = String(w.ipa || '')
  if (!ipa.startsWith('/') || !ipa.endsWith('/')) errors.push(`音标格式错误(${ipa}): ${label}`)
  if (/[A-Za-z]/.test(String(w.exCn || ''))) errors.push(`中文例句含英文字母(${w.exCn}): ${label}`)
  if (unsafeEmojiRe.test(String(w.emoji || ''))) errors.push(`包含高版本不兼容 Emoji(${w.emoji}): ${label}`)

  const normWord = word.trim().toLowerCase()
  const catWordKey = `${w.cat}::${normWord}`
  if (seenCatWord.has(catWordKey)) errors.push(`同主题重复单词: ${label}`)
  seenCatWord.add(catWordKey)
  uniqueWords.add(normWord)
  catCounts.set(w.cat, (catCounts.get(w.cat) || 0) + 1)
}

if (errors.length) {
  console.error(`❌ [check:vocab] 发现 ${errors.length} 个错误：\n- ` + errors.slice(0, 30).join('\n- '))
  process.exit(1)
}

assert.ok(uniqueWords.size >= 600, `唯一英文词条应 >= 600，实际 ${uniqueWords.size}`)
for (const c of VOCAB_CATEGORIES) {
  if (c.id === 'all') continue
  const cnt = catCounts.get(c.id) || 0
  assert.ok(cnt >= 15, `主题 ${c.id} 词数应 >= 15，实际 ${cnt}`)
}
for (const lv of [1, 2, 3]) {
  const cnt = levelCounts.get(lv) || 0
  assert.ok(cnt >= 120, `等级 L${lv} 词数应 >= 120，实际 ${cnt}`)
}

console.log(
  `✅ [check:vocab] ${VOCAB_CATEGORIES.length - 1} 主题 / 总计 ${ENGLISH_VOCAB_BANK.length} 条 / 唯一词条 ${uniqueWords.size} 条`
  + `（L1=${levelCounts.get(1)} / L2=${levelCounts.get(2)} / L3=${levelCounts.get(3)}）校验通过`,
)

// 3. 音频覆盖率检查
const manifestPath = path.join(ROOT, 'backend', 'audio', 'manifest.json')
if (existsSync(manifestPath)) {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  const files = manifest?.files || {}
  const missing = []
  let covered = 0
  for (const normWord of uniqueWords) {
    const key = `en_${normWord}`
    const mp3File = path.join(ROOT, 'backend', 'audio', `${key}.mp3`)
    if (files[key] && existsSync(mp3File)) covered++
    else missing.push(key)
  }
  if (missing.length) {
    const msg = `[check:vocab] 音频覆盖 ${covered}/${uniqueWords.size}，缺失 ${missing.length} 个：${missing.slice(0, 20).join(', ')}`
    if (STRICT_AUDIO) {
      console.error(`❌ ${msg}`)
      process.exit(1)
    } else {
      console.warn(`⚠️  ${msg}`)
    }
  } else {
    console.log(`✅ [check:vocab] 音频覆盖率 100%（${covered}/${uniqueWords.size}）`)
  }
} else if (STRICT_AUDIO) {
  console.error('❌ [check:vocab] 未找到 backend/audio/manifest.json')
  process.exit(1)
} else {
  console.warn('⚠️  [check:vocab] 未找到 backend/audio/manifest.json，跳过音频覆盖检查')
}
