#!/usr/bin/env node
/**
 * 数学思维拓展新增 6 类奥数题型压力测试（3000 题，npm run test:math-brain）
 */
import assert from 'node:assert/strict'
import { BRAIN_ADVANCED_CATS, generateBrainQuestion } from '../frontend/src/utils/mathBrainGen.js'

for (const cat of BRAIN_ADVANCED_CATS) {
  for (let i = 0; i < 500; i++) {
    const q = generateBrainQuestion(cat, true)
    assert.equal(q.cat, cat)
    assert.ok(q.prompt && q.explain, `${cat}: 缺少题干或解析`)
    assert.ok(Array.isArray(q.options) && q.options.length === 4, `${cat}: 选项数不为 4`)
    assert.equal(new Set(q.options.map(String)).size, 4, `${cat}: 选项有重复 (${q.options})`)
    assert.ok(q.options.includes(q.answer), `${cat}: 答案不在选项内 (${q.answer} not in ${q.options})`)
    assert.ok(!String(q.prompt).includes('NaN') && !String(q.explain).includes('NaN'), `${cat}: 出现 NaN`)
    assert.ok(q.visual && q.visual.type, `${cat}: 缺少 visual 图示对象`)

    if (cat === 'magic_square') {
      const { size, grid, magicSum, targetRow, targetCol } = q.visual.payload
      const restored = grid.map((r, ri) => r.map((v, ci) => (ri === targetRow && ci === targetCol ? q.answer : v)))
      if (size === 3) {
        for (let r = 0; r < 3; r++) assert.equal(restored[r][0] + restored[r][1] + restored[r][2], magicSum, '幻方行和不等')
        for (let c = 0; c < 3; c++) assert.equal(restored[0][c] + restored[1][c] + restored[2][c], magicSum, '幻方列和不等')
        assert.equal(restored[0][0] + restored[1][1] + restored[2][2], magicSum, '主对角线和不等')
        assert.equal(restored[0][2] + restored[1][1] + restored[2][0], magicSum, '副对角线和不等')
      } else {
        for (let r = 0; r < 4; r++) assert.equal(new Set(restored[r]).size, 4, '数独行含重复')
        for (let c = 0; c < 4; c++) assert.equal(new Set([0, 1, 2, 3].map((r) => restored[r][c])).size, 4, '数独列含重复')
      }
    }
  }
  console.log(`  - ${cat.padEnd(16)} 500 题压力测试通过`)
}
console.log(`\n✅ [test:math-brain] 全部通过（${BRAIN_ADVANCED_CATS.length * 500} 题零异常）`)
