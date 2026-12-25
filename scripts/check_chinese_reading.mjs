#!/usr/bin/env node
/**
 * 语文分学段短文阅读理解与写话提纲数据门禁（npm run check:cn-reading）
 */
import { READING_BANDS, loadReadingBand } from '../frontend/src/data/chinese-reading/index.js'
import { WRITING_PROMPTS } from '../frontend/src/data/chineseWritingPrompts.js'

const UNSAFE_EMOJI_RE = /[\u{1FA70}-\u{1FAFF}\u{1F9B0}-\u{1F9FF}]/u
const errors = []
const ids = new Set()
let total = 0

for (const b of READING_BANDS) {
  const list = await loadReadingBand(b.id)
  if (!Array.isArray(list) || list.length < 20) {
    errors.push(`${b.id} 篇数不足 20（当前 ${list?.length || 0}）`)
    continue
  }
  total += list.length
  for (const p of list) {
    if (!p.id || ids.has(p.id)) errors.push(`重复或缺失 id: ${p.id}`)
    ids.add(p.id)
    if (!p.title || !p.icon || UNSAFE_EMOJI_RE.test(p.icon)) errors.push(`${p.id}: 标题缺失或非法 Emoji "${p.icon}"`)
    if (!Array.isArray(p.paragraphs) || p.paragraphs.length < 3) errors.push(`${p.id}: paragraphs 少于 3 段`)
    if (!Array.isArray(p.questions) || p.questions.length < 2) errors.push(`${p.id}: questions 少于 2 题`)
    for (const [qi, q] of (p.questions || []).entries()) {
      if (!Array.isArray(q.options) || q.options.length < 2 || new Set(q.options).size !== q.options.length) {
        errors.push(`${p.id} Q${qi + 1}: options 不合法`)
      }
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= (q.options || []).length) {
        errors.push(`${p.id} Q${qi + 1}: answer 越界 (${q.answer})`)
      }
      if (typeof q.evidencePara === 'number' && (q.evidencePara < 0 || q.evidencePara >= (p.paragraphs || []).length)) {
        errors.push(`${p.id} Q${qi + 1}: evidencePara 越界 (${q.evidencePara})`)
      }
    }
    if (/<\s*script|javascript:|onerror\s*=/i.test(JSON.stringify(p))) errors.push(`${p.id}: 含 XSS 片段`)
  }
  console.log(`  - ${b.id.padEnd(4)} ${list.length} 篇`)
}

if (!Array.isArray(WRITING_PROMPTS) || WRITING_PROMPTS.length !== 24) {
  errors.push(`WRITING_PROMPTS 数量应为 24，实际 ${WRITING_PROMPTS?.length || 0}`)
} else {
  for (const w of WRITING_PROMPTS) {
    if (!w.icon || UNSAFE_EMOJI_RE.test(w.icon)) errors.push(`${w.id}: 非法 Emoji "${w.icon}"`)
    if (!Array.isArray(w.steps) || w.steps.length !== 5) errors.push(`${w.id}: steps 不为 5 步`)
  }
  console.log(`  - writingPrompts ${WRITING_PROMPTS.length} 个`)
}

if (errors.length) {
  console.error('\n❌ [check:cn-reading] 失败：\n- ' + errors.join('\n- '))
  process.exit(1)
}
console.log(`\n✅ [check:cn-reading] 全部通过：阅读 ${total} 篇 + 写话提纲 ${WRITING_PROMPTS.length} 个`)
