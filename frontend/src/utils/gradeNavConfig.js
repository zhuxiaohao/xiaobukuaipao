// =========================================================================
// 全科按年级动态导航配置（纯函数导出，零 Vue 依赖，便于单测）
// =========================================================================
import { parseGradeNum, getGradeStage } from '../../../shared/grade-stage.mjs'

const MATH_TAB_MAP = {
  paper: { id: 'paper', label: '📝 模拟卷' },
  interactive: { id: 'interactive', label: '🍎 玩算理' },
  sandbox: { id: 'sandbox', label: '🧰 教具箱' },
  brain: { id: 'brain', label: '🧠 思维拓展' },
  market: { id: 'market', label: '🏪 小店' },
  clock: { id: 'clock', label: '⏰ 钟表' },
}

const MATH_DRILL_TABS = [
  { id: 'calc', label: '🔢 口算' },
  { id: 'sprint', label: '⚡ 闪电算' },
]

export function getMathTabsForGrade(gradeNum) {
  const stage = getGradeStage(gradeNum)
  if (stage === 'low') {
    return {
      playTabs: ['paper', 'interactive', 'sandbox', 'brain', 'market', 'clock'].map((id) => MATH_TAB_MAP[id]),
      drillTabs: MATH_DRILL_TABS,
      reviewTabs: [],
    }
  }
  if (stage === 'mid') {
    return {
      playTabs: ['paper', 'interactive', 'brain', 'sandbox'].map((id) => MATH_TAB_MAP[id]),
      drillTabs: MATH_DRILL_TABS,
      reviewTabs: ['market', 'clock'].map((id) => MATH_TAB_MAP[id]),
    }
  }
  return {
    playTabs: ['paper', 'brain', 'interactive', 'sandbox'].map((id) => MATH_TAB_MAP[id]),
    drillTabs: MATH_DRILL_TABS,
    reviewTabs: ['market', 'clock'].map((id) => MATH_TAB_MAP[id]),
  }
}

const CHINESE_STEP_MAP = {
  know: { key: 'know', label: '识字', sub: 'pinyin', pinyinView: 'quiz' },
  read: { key: 'read', label: '古诗', sub: 'poem' },
  write: { key: 'write', label: '描红', sub: 'hanzi' },
  spell: { key: 'spell', label: '拼音', sub: 'pinyin', pinyinView: 'lab' },
  practice: { key: 'practice', label: '听写', sub: 'dictation' },
  fun: { key: 'fun', label: '趣学', sub: 'fun' },
  reading: { key: 'reading', label: '读写', sub: 'reading' },
  paper: { key: 'paper', label: '模拟卷', sub: 'paper' },
}

export function getChineseStepsForGrade(gradeNum) {
  const stage = getGradeStage(gradeNum)
  const keys =
    stage === 'low'
      ? ['know', 'read', 'write', 'spell', 'practice', 'fun', 'reading', 'paper']
      : ['reading', 'paper', 'read', 'practice', 'fun', 'write', 'know', 'spell']
  return keys.map((k) => CHINESE_STEP_MAP[k])
}

export function getEnglishTabsForGrade(gradeNum) {
  const stage = getGradeStage(gradeNum)
  const isLow = stage === 'low'
  const byId = {
    vocab: { id: 'vocab', label: '📚 单词图卡' },
    listen: { id: 'listen', label: '🎧 听音选图' },
    match: { id: 'match', label: '🎯 词义连连看' },
    spell: { id: 'spell', label: '✏️ 字母拼词' },
    phonics: { id: 'phonics', label: '🔤 自然拼读' },
    dialog: { id: 'dialog', label: isLow ? '💬 日常句型' : '💬 核心句型' },
    reader: { id: 'reader', label: '📖 分级阅读' },
    paper: { id: 'paper', label: '📝 模拟卷' },
  }
  const order = isLow
    ? ['vocab', 'listen', 'phonics', 'reader', 'match', 'dialog', 'spell', 'paper']
    : ['vocab', 'dialog', 'reader', 'paper', 'spell', 'listen', 'match', 'phonics']
  return order.map((id) => byId[id])
}

export function levelForGradeTerm(gradeTerm) {
  const stage = getGradeStage(gradeTerm)
  if (stage === 'high') return 'L3'
  if (stage === 'mid') return 'L2'
  return 'L1'
}

export function exploreGradeForTerm(gradeTerm) {
  return getGradeStage(gradeTerm)
}

export function chineseFunGradeForTerm(term) {
  return parseGradeNum(term) <= 2 ? '1-2' : '3-6'
}

export function englishReaderLevelForTerm(term) {
  return levelForGradeTerm(term)
}

export function phonicsLevelForTerm(term) {
  const g = parseGradeNum(term)
  return g <= 2 ? 'cvc' : g <= 4 ? 'cvce' : 'digraph'
}

export function mathBrainGroupForTerm(term) {
  return parseGradeNum(term) <= 3 ? 'basic' : 'advanced'
}
