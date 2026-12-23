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
