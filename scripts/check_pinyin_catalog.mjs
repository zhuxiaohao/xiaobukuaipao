#!/usr/bin/env node
/**
 * 拼音全集数据与拼读规则门禁（npm run check:pinyin）
 */
import assert from 'node:assert/strict'
import {
  PINYIN_INITIALS,
  PINYIN_FINALS,
  WHOLE_SYLLABLES,
  MEDIAL_COMBOS,
  SYLLABLE_EXAMPLES,
  CONFUSE_DRILLS,
  combinePinyin,
  inspectPinyinCombo,
} from '../frontend/src/data/pinyinCatalog.js'

const UNSAFE_EMOJI_RE = /[\u{1FA70}-\u{1FAFF}\u{1F9B0}-\u{1F9FF}]/u

assert.equal(PINYIN_INITIALS.length, 23, `声母数量应为 23，实际 ${PINYIN_INITIALS.length}`)
assert.equal(PINYIN_FINALS.length, 24, `韵母数量应为 24，实际 ${PINYIN_FINALS.length}`)
assert.equal(WHOLE_SYLLABLES.length, 16, `整体认读数量应为 16，实际 ${WHOLE_SYLLABLES.length}`)
assert.ok(MEDIAL_COMBOS.length >= 48, `三拼音节白名单不足 48，实际 ${MEDIAL_COMBOS.length}`)
assert.ok(SYLLABLE_EXAMPLES.length >= 240, `例字数量不足 240，实际 ${SYLLABLE_EXAMPLES.length}`)

for (const key of ['flat_retroflex', 'nasal', 'n_l', 'tones']) {
  const items = Array.isArray(CONFUSE_DRILLS[key]) ? CONFUSE_DRILLS[key] : CONFUSE_DRILLS[key]?.items
  assert.ok(Array.isArray(items) && items.length >= 8, `易混音 ${key} 题量不足`)
}

assert.equal(combinePinyin('j', '', 'ü', 1), 'jū')
assert.equal(combinePinyin('l', '', 'ü', 3), 'lǚ')
assert.equal(combinePinyin('d', '', 'iu', 1), 'diū')
assert.equal(combinePinyin('g', '', 'ui', 4), 'guì')
assert.equal(combinePinyin('n', '', 'ü', 3), 'nǚ')
assert.equal(combinePinyin('q', '', 'üe', 4), 'què')
assert.equal(combinePinyin('y', '', 'ün', 2), 'yún')

const tipCheck = inspectPinyinCombo('j', '', 'ü', 1)
assert.equal(tipCheck.valid, true)
assert.equal(tipCheck.strippedDots, true)
assert.ok(tipCheck.ruleTip, 'j+ü 应给出擦眼泪口诀提示')

for (const ex of SYLLABLE_EXAMPLES) {
  if (ex.emoji) assert.ok(!UNSAFE_EMOJI_RE.test(ex.emoji), `SYLLABLE_EXAMPLES 含高版本 Emoji: ${ex.char} ${ex.emoji}`)
}

console.log(`✅ [check:pinyin] 全部通过：声母 ${PINYIN_INITIALS.length} / 韵母 ${PINYIN_FINALS.length} / 整体认读 ${WHOLE_SYLLABLES.length} / 三拼 ${MEDIAL_COMBOS.length} / 例字 ${SYLLABLE_EXAMPLES.length}`)
