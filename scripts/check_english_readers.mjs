#!/usr/bin/env node
/**
 * 英语分级短文阅读静态数据门禁（npm run check:en-readers）
 */
import { READER_LEVELS, loadReaderLevel } from '../frontend/src/data/english-readers/index.js'

const UNSAFE_EMOJI_RE = /[\u{1FA70}-\u{1FAFF}\u{1F9B0}-\u{1F9FF}]/u
const errors = []
const ids = new Set()
let total = 0

for (const lv of READER_LEVELS) {
  const list = await loadReaderLevel(lv.id)
  if (!Array.isArray(list) || list.length < 16) {
    errors.push(`${lv.id} 篇数不足 16（当前 ${list?.length || 0}）`)
    continue
  }
  total += list.length
  for (const st of list) {
    if (!st.id || ids.has(st.id)) errors.push(`重复或缺失 id: ${st.id}`)
    ids.add(st.id)
    if (!st.title || !st.titleCn) errors.push(`${st.id}: 缺少中英文标题`)
    if (!st.icon || UNSAFE_EMOJI_RE.test(st.icon)) errors.push(`${st.id}: 非法或高版本 Emoji "${st.icon}"`)
    if (!Array.isArray(st.sentences) || st.sentences.length < 4) errors.push(`${st.id}: sentences 少于 4 句`)
    if (!Array.isArray(st.questions) || st.questions.length < 2) errors.push(`${st.id}: questions 少于 2 题`)
    for (const [qi, q] of (st.questions || []).entries()) {
      if (!Array.isArray(q.options) || q.options.length < 2) errors.push(`${st.id} Q${qi + 1}: options 不足`)
      else if (new Set(q.options).size !== q.options.length) errors.push(`${st.id} Q${qi + 1}: options 重复`)
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= (q.options || []).length) {
        errors.push(`${st.id} Q${qi + 1}: answer 越界 (${q.answer})`)
      }
    }
    const serialized = JSON.stringify(st)
    if (/<\s*script|javascript:|onerror\s*=/i.test(serialized)) errors.push(`${st.id}: 含不安全 XSS 片段`)
  }
  console.log(`  - ${lv.id} ${list.length} 篇`)
}

if (errors.length) {
  console.error('\n❌ [check:en-readers] 失败：\n- ' + errors.join('\n- '))
  process.exit(1)
}
console.log(`\n✅ [check:en-readers] 通过：共 ${total} 篇英语分级短文`)
