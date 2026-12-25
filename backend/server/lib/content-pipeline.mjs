// =========================================================================
// 内容流水线兼容薄入口（实现已拆分至 pipeline/）
// =========================================================================
export { localDateStr } from '../../../shared/date-rng.mjs'
export { weekStartStr, solarTermsOfYear } from './pipeline/weekly-topic.mjs'
export { genDailyQuestions } from './pipeline/daily-pack.mjs'
export { validatePack } from './pipeline/pack-validators.mjs'
export { createContentPipeline } from './pipeline/index.mjs'
