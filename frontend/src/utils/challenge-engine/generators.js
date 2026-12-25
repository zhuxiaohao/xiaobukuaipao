// 关卡 → 题目统一入口
import { buildEngineChallengeQuestions } from '../engineChallengeAdapter.js'
import { buildChineseQuestions, buildPinyinQuestions, buildEnglishQuestions, buildPoemQuestions } from './languageGenerators.js'
import { buildMathQuestions } from './mathGenerators.js'

function buildLevelQuestions(level, cur) {
  if (!level || !level.playable || !cur) return []
  switch (level.subject) {
    case 'chinese':
      return level.kind === 'pinyin' ? buildPinyinQuestions(level) : buildChineseQuestions(level)
    case 'math':
      return buildEngineChallengeQuestions(level, level.termId) || buildMathQuestions(level)
    case 'english':
      return buildEnglishQuestions(level, cur)
    case 'poem':
      return buildPoemQuestions(level, cur)
    default:
      return []
  }
}

// ---------------- 语文：听音选字 ----------------

export { buildLevelQuestions }
