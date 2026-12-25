// =========================================================================
// 一年级数学试卷兼容薄入口（实现已拆分至 math-paper-gen/）
// =========================================================================
export { isValidStepSequence, isValidCubeGrid, sumCubeGrid, hasHiddenBaseCube } from './math-paper-gen/sharedHelpers.js'
export {
  PAPER_UNITS, PAPER_MODES,
  generatePaper, gradeQuestion, formatPaperStarRating, formatUserAnswer, formatCorrectAnswer, toWrongQuestionEntry,
} from './math-paper-gen/index.js'
