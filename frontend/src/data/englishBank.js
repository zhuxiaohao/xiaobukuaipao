// =========================================================================
// 小学常见英语高频单词图卡库兼容出口（T2）
// - 保持 VOCAB_CATEGORIES / ENGLISH_VOCAB_BANK 同步导出，兼容脚本与单测
// - 新增 VOCAB_LEVELS 与 loadEnglishVocabBank() 供页面异步分包加载
// =========================================================================

export { VOCAB_CATEGORIES, VOCAB_LEVELS, TEXTBOOK_CATEGORY, LEGACY_CATEGORY_IDS } from './englishBank/categories.js'
export { ENGLISH_VOCAB_BANK } from './englishBank/index.js'

let cachedBankPromise = null
export function loadEnglishVocabBank() {
  if (!cachedBankPromise) {
    cachedBankPromise = import('./englishBank/index.js').then((m) => m.ENGLISH_VOCAB_BANK)
  }
  return cachedBankPromise
}
