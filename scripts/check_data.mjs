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

const ALL_TERMS = [
  'g1_s1', 'g1_s2', 'g2_s1', 'g2_s2',
  'g3_s1', 'g3_s2', 'g4_s1', 'g4_s2',
  'g5_s1', 'g5_s2', 'g6_s1', 'g6_s2',
]
const curTermIds = Object.keys(cur.terms || {})
assert.ok(curTermIds.length >= 12, `curriculum.json 至少应包含 12 个学段，实际 ${curTermIds.length}`)
for (const tid of ALL_TERMS) {
  assert.ok(cur.terms?.[tid], `curriculum.json 缺少学段 ${tid}`)
  const cnUnits = cur.terms[tid].chineseUnits || []
  const enUnits = cur.terms[tid].englishUnits || []
  assert.ok(cnUnits.length > 0, `学段 ${tid} 缺少语文单元`)
  assert.ok(enUnits.length > 0, `学段 ${tid} 缺少英语单元`)
  const lessonTitles = new Set()
  for (const u of cnUnits) {
    for (const l of u.lessons || []) {
      assert.ok(Array.isArray(l.chars) && l.chars.length > 0, `学段 ${tid} 存在空生字课文: ${u.title}/${l.title}`)
      assert.ok(!lessonTitles.has(l.title), `学段 ${tid} 课文标题重复: ${l.title}`)
      lessonTitles.add(l.title)
    }
  }
}

const unsafeEmojiRe = /[\u{1F7F0}\u{1FA70}-\u{1FAFF}]/u
for (const id of curTermIds) {
  const term = cur.terms[id]
  const res = validateTerm(term, { existing: term })
  assert.equal(res.ok, true, `curriculum.json 学段 ${id} 校验失败：${res.errors.join('；')}`)

  for (const u of term.englishUnits || []) {
    for (const w of u.words || []) {
      assert.ok(!unsafeEmojiRe.test(String(w.emoji || '')), `学段 ${id} 英语词 ${w.word} 含高版本不兼容 Emoji: ${w.emoji}`)
    }
  }

  for (const p of term.phonics || []) {
    const joined = (p.letters || []).join('').toLowerCase()
    assert.equal(joined, String(p.word || '').toLowerCase(), `学段 ${id} phonics 拼写不一致: ${p.word} vs ${joined}`)
    assert.ok(!unsafeEmojiRe.test(String(p.emoji || '')), `学段 ${id} phonics ${p.word} 含高版本不兼容 Emoji: ${p.emoji}`)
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

// 校验扩充题库（语文趣味拓展 + 英语日常情景对话 + 系统自然拼读）
const { CHINESE_FUN_BANK } = await import('../frontend/src/data/chineseFunBank.js')
assert.ok(CHINESE_FUN_BANK.length >= 650, `语文趣味拓展题量应 >= 650，实际 ${CHINESE_FUN_BANK.length}`)
const requiredFunCats = ['antonym', 'synonym', 'measure', 'idiom', 'riddle', 'polyphone', 'similar_char']
const seenFunIds = new Set()
const seenFunCats = new Set()
for (const q of CHINESE_FUN_BANK) {
  assert.ok(q.id && !seenFunIds.has(q.id), `重复或缺失题目 ID: ${q.id}`)
  seenFunIds.add(q.id)
  seenFunCats.add(q.cat)
  assert.ok(Array.isArray(q.options) && q.options.length === 4, `选项数不为 4: ${q.id}`)
  assert.equal(new Set(q.options).size, 4, `选项存在重复: ${q.id}`)
  assert.ok(q.options.includes(q.answer), `答案不在选项中: ${q.id}`)
}
for (const c of requiredFunCats) {
  assert.ok(seenFunCats.has(c), `语文趣味拓展缺少题型: ${c}`)
}
console.log(`✅ [check:data] chineseFunBank: ${CHINESE_FUN_BANK.length} 题 / ${requiredFunCats.length} 题型校验通过`)

const { PHONICS_BANK } = await import('../frontend/src/data/phonicsBank.js')
assert.ok(PHONICS_BANK.length >= 120, `自然拼读词库应 >= 120，实际 ${PHONICS_BANK.length}`)
for (const p of PHONICS_BANK) {
  assert.ok(p.stage && p.word && Array.isArray(p.letters) && p.letters.length >= 2, `自然拼读词条非法: ${JSON.stringify(p)}`)
  assert.equal(p.letters.join('').toLowerCase(), p.word.toLowerCase(), `自然拼读拼写不一致: ${p.word}`)
  assert.ok(!unsafeEmojiRe.test(String(p.emoji || '')), `phonicsBank ${p.word} 含高版本不兼容 Emoji: ${p.emoji}`)
}
console.log(`✅ [check:data] phonicsBank: ${PHONICS_BANK.length} 词校验通过`)

const { DIALOG_SCENES, DIALOG_SENTENCES, DIALOG_PAIRS } = await import('../frontend/src/data/englishDialogBank.js')
assert.ok(DIALOG_SCENES.length >= 12, `英语情景场景应 >= 12，实际 ${DIALOG_SCENES.length}`)
let sentenceCount = 0
let pairCount = 0
for (const s of DIALOG_SCENES) {
  const list = DIALOG_SENTENCES[s.id] || []
  assert.ok(list.length >= 10, `场景 ${s.id} 句型应 >= 10，实际 ${list.length}`)
  for (const item of list) {
    assert.ok(!unsafeEmojiRe.test(String(item.emoji || '')), `dialog ${s.id} 含高版本不兼容 Emoji: ${item.emoji}`)
  }
  sentenceCount += list.length
  const pairs = DIALOG_PAIRS[s.id] || []
  assert.ok(pairs.length >= 6, `场景 ${s.id} 对话应 >= 6 组，实际 ${pairs.length}`)
  pairCount += pairs.length
}
assert.ok(sentenceCount >= 140, `英语日常句型总数应 >= 140，实际 ${sentenceCount}`)
assert.ok(pairCount >= 80, `英语情景对话总数应 >= 80，实际 ${pairCount}`)
console.log(`✅ [check:data] englishDialogBank: ${DIALOG_SCENES.length} 场景 / ${sentenceCount} 句 / ${pairCount} 组对话校验通过`)
