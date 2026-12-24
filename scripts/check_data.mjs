#!/usr/bin/env node
/**
 * 数据一致性门禁脚本（npm run check:data）
 * 1) 校验 backend/data/curriculum.json 所有学段通过 validateTerm()
 * 2) 校验每个 phonics 条目满足 letters.join('').toLowerCase() === word
 * 3) 校验 backend/data/seed.json 与 curriculum.json 学段及单元数量一致
 * 4) 校验 textbookToc.js 可玩关卡在对应学段能正常生成非空题目
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateTerm } from '../backend/server/lib/validate.mjs'
import { DEFAULT_CURRICULUM } from '../frontend/src/data/curriculum.js'
import { getTextbookToc } from '../frontend/src/data/textbookToc.js'
import { buildChallengeSubjects, buildLevelQuestions } from '../frontend/src/utils/challenge.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

const cur = JSON.parse(readFileSync(path.join(ROOT, 'backend/data/curriculum.json'), 'utf8'))
const seed = JSON.parse(readFileSync(path.join(ROOT, 'backend/data/seed.json'), 'utf8'))

const curTermIds = Object.keys(cur.terms || {})
assert.ok(curTermIds.length >= 3, 'curriculum.json 至少应包含 3 个学段')

for (const id of curTermIds) {
  const term = cur.terms[id]
  const res = validateTerm(term, { existing: term })
  assert.equal(res.ok, true, `curriculum.json 学段 ${id} 校验失败：${res.errors.join('；')}`)

  for (const p of term.phonics || []) {
    const joined = (p.letters || []).join('').toLowerCase()
    assert.equal(joined, String(p.word || '').toLowerCase(), `学段 ${id} phonics 拼写不一致: ${p.word} vs ${joined}`)
  }

  assert.ok(seed.terms?.[id], `seed.json 缺少学段 ${id}`)
  assert.equal(
    (seed.terms[id].chineseUnits || []).length,
    (term.chineseUnits || []).length,
    `seed.json 与 curriculum.json 的 ${id} 语文单元数不一致`,
  )
  assert.equal(
    (seed.terms[id].englishUnits || []).length,
    (term.englishUnits || []).length,
    `seed.json 与 curriculum.json 的 ${id} 英语单元数不一致`,
  )

  const toc = getTextbookToc(id)
  if (toc && DEFAULT_CURRICULUM[id]) {
    const { subjects } = buildChallengeSubjects(DEFAULT_CURRICULUM[id], toc, id)
    let checkedLevels = 0
    for (const s of subjects) {
      for (const grp of s.groups || []) {
        for (const it of grp.items || []) {
          if (it.placeholder) continue
          const qs = buildLevelQuestions(it, DEFAULT_CURRICULUM[id], id)
          assert.ok(Array.isArray(qs) && qs.length > 0, `关卡无法生成题目: ${id} / ${s.id} / ${it.title}`)
          checkedLevels++
        }
      }
    }
    console.log(`✅ [check:data] ${id}: 数据校验通过，闯关可玩关卡 ${checkedLevels} 关`)
  } else {
    console.log(`✅ [check:data] ${id}: 数据校验通过`)
  }
}

console.log('✅ check_data.mjs 全部通过')

// 校验扩充题库（语文趣味拓展 + 英语日常情景对话）
const { CHINESE_FUN_BANK } = await import('../frontend/src/data/chineseFunBank.js')
assert.ok(CHINESE_FUN_BANK.length >= 350, `语文趣味拓展题量应 >= 350，实际 ${CHINESE_FUN_BANK.length}`)
const seenFunIds = new Set()
for (const q of CHINESE_FUN_BANK) {
  assert.ok(q.id && !seenFunIds.has(q.id), `重复或缺失题目 ID: ${q.id}`)
  seenFunIds.add(q.id)
  assert.ok(Array.isArray(q.options) && q.options.length === 4, `选项数不为 4: ${q.id}`)
  assert.equal(new Set(q.options).size, 4, `选项存在重复: ${q.id}`)
  assert.ok(q.options.includes(q.answer), `答案不在选项中: ${q.id}`)
}
console.log(`✅ [check:data] chineseFunBank: ${CHINESE_FUN_BANK.length} 题校验通过`)

const { DIALOG_SCENES, DIALOG_SENTENCES, DIALOG_PAIRS } = await import('../frontend/src/data/englishDialogBank.js')
assert.ok(DIALOG_SCENES.length >= 12, `英语情景场景应 >= 12，实际 ${DIALOG_SCENES.length}`)
let sentenceCount = 0
for (const s of DIALOG_SCENES) {
  const list = DIALOG_SENTENCES[s.id] || []
  assert.ok(list.length >= 10, `场景 ${s.id} 句型应 >= 10，实际 ${list.length}`)
  sentenceCount += list.length
}
assert.ok(sentenceCount >= 140, `英语日常句型总数应 >= 140，实际 ${sentenceCount}`)
assert.ok(Object.keys(DIALOG_PAIRS).length >= 5, '应包含多组 A/B 情景对话')
console.log(`✅ [check:data] englishDialogBank: ${DIALOG_SCENES.length} 场景 / ${sentenceCount} 句校验通过`)
