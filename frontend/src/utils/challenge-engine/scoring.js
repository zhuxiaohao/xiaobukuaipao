// 星级、奖励与玩法模板
function rateLevel(correct, total) {
  if (!total || correct <= 0) return 0
  const wrong = total - correct
  if (wrong === 0) return 3
  if (wrong === 1) return 2
  if (wrong === 2) return 1
  return 0
}

function levelReward(stars) {
  if (stars >= 3) return 6
  if (stars === 2) return 4
  if (stars === 1) return 2
  return 0
}

/** 闯关科目 → 学习统计/错题本使用的学科字段（古诗归语文） */
function statSubject(subject) {
  if (subject === 'math') return 'math'
  if (subject === 'english') return 'english'
  return 'chinese'
}

function levelKey(termId, subject, itemId) {
  return `${termId}::${subject}::${itemId}`
}

/**
 * 关卡 → 玩法模板（只决定渲染皮肤与交互，不改变题目内容）
 * - math_bridge：数学过河搭桥
 * - chinese_orchard：语文课文/园地听音摘字
 * - poem_scroll：古诗补卷
 * - quiz：拼音课 / 英语等标准答题
 */
function resolveLevelMode(level) {
  if (!level) return 'quiz'
  if (level.subject === 'math') return 'math_bridge'
  if (
    level.subject === 'chinese' &&
    (level.kind === 'lesson' || level.kind === 'garden' || level.kind === 'prose' || level.kind === 'reading')
  ) {
    return 'chinese_orchard'
  }
  if (level.subject === 'poem') return 'poem_scroll'
  return 'quiz'
}

// -------------------------------------------------------------------------
// 目录 → 关卡
// -------------------------------------------------------------------------

export { rateLevel, levelReward, statSubject, levelKey, resolveLevelMode }
