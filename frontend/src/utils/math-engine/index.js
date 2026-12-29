// =========================================================================
// 参数化数学出题引擎统一入口：同步注册 12 学期（兼容 Node 单测与工具脚本）
// 浏览器端按需懒加载可使用 ./runtime.js 的 ensureTermEngine(termId)
// =========================================================================
import {
  registerTermEngine,
  ensureTermEngine,
  hasTermEngine,
  getRegisteredTerms,
  getTermTemplates,
  getAllTemplates,
  getEngineUnits,
  getEngineModes,
  generateEnginePaper,
} from './runtime.js'
import { termConfig as g1_s1 } from './terms/g1_s1.js'
import { termConfig as g1_s2 } from './terms/g1_s2.js'
import { termConfig as g2_s1 } from './terms/g2_s1.js'
import { termConfig as g2_s2 } from './terms/g2_s2.js'
import { termConfig as g3_s1 } from './terms/g3_s1.js'
import { termConfig as g3_s2 } from './terms/g3_s2.js'
import { termConfig as g4_s1 } from './terms/g4_s1.js'
import { termConfig as g4_s2 } from './terms/g4_s2.js'
import { termConfig as g5_s1 } from './terms/g5_s1.js'
import { termConfig as g5_s2 } from './terms/g5_s2.js'
import { termConfig as g6_s1 } from './terms/g6_s1.js'
import { termConfig as g6_s2 } from './terms/g6_s2.js'

for (const cfg of [g1_s1, g1_s2, g2_s1, g2_s2, g3_s1, g3_s2, g4_s1, g4_s2, g5_s1, g5_s2, g6_s1, g6_s2]) {
  if (cfg) registerTermEngine(cfg.termId, cfg)
}

export {
  registerTermEngine,
  ensureTermEngine,
  hasTermEngine,
  getRegisteredTerms,
  getTermTemplates,
  getAllTemplates,
  getEngineUnits,
  getEngineModes,
  generateEnginePaper,
}
export { createSeededRng, ri, pick, shuffle, pickUnique } from './prng.js'
export {
  gcd, lcm, simplifyFrac, decAdd, decSub, decMul, decDiv, formatNum, makeNumericDistractors, toTts,
} from './mathHelpers.js'
export { assertValidQuestion, isValidQuestion } from './validators.js'
export { buildPaperFromTemplates, DEFAULT_DIFFICULTY_MIX, MIDTERM_DIFFICULTY_MIX, FINAL_DIFFICULTY_MIX } from './blueprint.js'
export { defineTemplate, buildQ, slotInterAndAnswer, choiceInterAndAnswer } from './templateFactory.js'
