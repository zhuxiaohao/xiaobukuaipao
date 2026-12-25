// =========================================================================
// 家长端全科薄弱点诊断与巩固包组装引擎（纯函数，无 Vue 依赖）
// =========================================================================
import { localDateStr } from '../../../shared/date-rng.mjs'
import { addDays, normalizeVocabRecord } from './vocabSrs.js'

function dayTotalDone(dailyRecords, dateStr) {
  const rec = dailyRecords?.[dateStr]
  if (!rec || typeof rec !== 'object') return 0
  let sum = 0
  for (const subj of Object.values(rec)) {
    sum += (Number(subj?.correct_count) || 0) + (Number(subj?.wrong_count) || 0)
  }
  return sum
}

/**
 * 构建学情薄弱点诊断报告与 A4 巩固卷素材包
 *
 * @param {Object} profile - store.profile
 * @param {string} [today] - YYYY-MM-DD
 */
export function buildLearningDiagnosis(profile, today = localDateStr()) {
  const p = profile && typeof profile === 'object' ? profile : {}
  const historySet = new Set(Array.isArray(p.historyDates) ? p.historyDates : [])
  const dailyRecords = p.dailyRecords && typeof p.dailyRecords === 'object' ? p.dailyRecords : {}

  // 1. 近 7 天 vs 上 7 天趋势
  let thisWeekDays = 0
  let lastWeekDays = 0
  let thisWeekDone = 0
  let lastWeekDone = 0
  for (let i = 0; i < 7; i++) {
    const dThis = addDays(today, -i)
    const dLast = addDays(today, -(i + 7))
    if (historySet.has(dThis)) thisWeekDays++
    if (historySet.has(dLast)) lastWeekDays++
    thisWeekDone += dayTotalDone(dailyRecords, dThis)
    lastWeekDone += dayTotalDone(dailyRecords, dLast)
  }

  const weakItems = []
  const wrongQuestions = Array.isArray(p.wrongQuestions) ? p.wrongQuestions : []
  const activeWrongs = wrongQuestions.filter((q) => !q?.review?.mastered)

  // 2. 数学薄弱点：单元掌握度 < 80% + 待消灭错题 >= 2
  const mathPaperMastery = p.mathPaperMastery && typeof p.mathPaperMastery === 'object' ? p.mathPaperMastery : {}
  for (const [modeKey, info] of Object.entries(mathPaperMastery)) {
    const bestPct = Number(info?.bestPct)
    if (!Number.isFinite(bestPct) || bestPct >= 80) continue
    const [, rawMode] = modeKey.includes('::') ? modeKey.split('::') : ['', modeKey]
    const label = rawMode ? `互动卷 ${rawMode.toUpperCase()}` : modeKey
    const severity = bestPct < 60 ? 'high' : 'medium'
    weakItems.push({
      id: `math_paper:${modeKey}`,
      subject: 'math',
      title: `数学 · ${label}`,
      reason: `最高得分 ${bestPct}%（已练 ${Number(info?.attempts) || 1} 次）`,
      severity,
      score: (severity === 'high' ? 100 : 70) + (80 - bestPct),
      actionType: 'go_module',
      targetTab: 'math',
      targetSub: 'paper',
      payload: { modeKey, bestPct },
    })
  }

  const mathWrongByType = new Map()
  const mathWrongPool = []
  for (const q of activeWrongs) {
    if (q?.subject === 'math') {
      mathWrongPool.push(q)
      const type = String(q.type || '数学错题')
      if (!mathWrongByType.has(type)) mathWrongByType.set(type, [])
      mathWrongByType.get(type).push(q)
    }
  }
  for (const [type, list] of mathWrongByType.entries()) {
    if (list.length < 2) continue
    const severity = list.length >= 4 ? 'high' : 'medium'
    weakItems.push({
      id: `math_wrong:${type}`,
      subject: 'math',
      title: `数学 · ${type}`,
      reason: `尚有 ${list.length} 道待消灭错题`,
      severity,
      score: (severity === 'high' ? 95 : 65) + Math.min(25, list.length * 4),
      actionType: 'print_consolidation',
      targetTab: 'vault',
      targetSub: 'monsters',
      payload: { type, count: list.length },
    })
  }

  // 3. 语文薄弱点：wrongDictationWords + chinese 错题频次聚合
  const chineseScoreMap = new Map()
  for (const item of Array.isArray(p.wrongDictationWords) ? p.wrongDictationWords : []) {
    const word = String(typeof item === 'string' ? item : item?.word || '').trim()
    if (!word) continue
    const cnt = Number(typeof item === 'object' ? item?.count : 1) || 1
    chineseScoreMap.set(word, (chineseScoreMap.get(word) || 0) + cnt)
  }
  const chineseWrongs = activeWrongs.filter((q) => q?.subject === 'chinese')
  for (const q of chineseWrongs) {
    const ans = String(q?.answer || '').trim()
    if (ans && ans.length <= 6 && /^[\u4e00-\u9fa5]+$/.test(ans)) {
      chineseScoreMap.set(ans, (chineseScoreMap.get(ans) || 0) + (Number(q.wrongCount) || 1))
    }
  }
  const topChineseWords = [...chineseScoreMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([word, count]) => ({ word, count }))
  if (topChineseWords.length) {
    const topSum = topChineseWords.reduce((s, x) => s + x.count, 0)
    const severity = topChineseWords.length >= 4 || topSum >= 6 ? 'high' : 'medium'
    weakItems.push({
      id: 'chinese:dictation_weak',
      subject: 'chinese',
      title: `语文 · 高频易错听写词（${topChineseWords.length} 词）`,
      reason: `重点复习：${topChineseWords.slice(0, 4).map((x) => x.word).join('、')}`,
      severity,
      score: (severity === 'high' ? 88 : 62) + Math.min(20, topChineseWords.length * 2),
      actionType: 'go_module',
      targetTab: 'chinese',
      targetSub: 'dictation',
      payload: { words: topChineseWords.map((x) => x.word) },
    })
  } else if (chineseWrongs.length >= 2) {
    weakItems.push({
      id: 'chinese:wrong_pool',
      subject: 'chinese',
      title: `语文 · 待消灭错题（${chineseWrongs.length} 题）`,
      reason: `建议前往错题本或趣味拓展集中巩固`,
      severity: chineseWrongs.length >= 4 ? 'high' : 'medium',
      score: chineseWrongs.length >= 4 ? 85 : 58,
      actionType: 'go_module',
      targetTab: 'vault',
      targetSub: 'monsters',
      payload: { count: chineseWrongs.length },
    })
  }

  // 4. 英语薄弱点：vocabMastery（wrong > 0 / bookmarked）+ english 错题
  const englishMap = new Map()
  const mastery = p.vocabMastery && typeof p.vocabMastery === 'object' ? p.vocabMastery : {}
  for (const [key, raw] of Object.entries(mastery)) {
    const rec = normalizeVocabRecord(raw)
    if (!rec) continue
    if (rec.wrong > 0 || (rec.bookmarked && rec.stage < 5)) {
      englishMap.set(key, {
        word: key,
        cn: '',
        weight: rec.wrong * 3 + (rec.bookmarked ? 2 : 0),
      })
    }
  }
  for (const q of activeWrongs) {
    if (q?.subject !== 'english') continue
    const m = /"([A-Za-z][A-Za-z0-9'\- ]*)"/.exec(String(q.prompt || ''))
    if (!m) continue
    const word = m[1].trim().toLowerCase()
    const cn = String(q.answer || '').replace(/^[^\u4e00-\u9fa5A-Za-z0-9]+/, '').trim()
    const prev = englishMap.get(word) || { word, cn: '', weight: 0 }
    prev.weight += (Number(q.wrongCount) || 1) * 2
    if (!prev.cn && cn) prev.cn = cn
    englishMap.set(word, prev)
  }
  const topEnglishWords = [...englishMap.values()]
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 12)
    .map(({ word, cn }) => ({ word, cn }))
  if (topEnglishWords.length) {
    const severity = topEnglishWords.length >= 4 ? 'high' : 'medium'
    weakItems.push({
      id: 'english:vocab_weak',
      subject: 'english',
      title: `英语 · 待巩固生词与易错词（${topEnglishWords.length} 词）`,
      reason: `重点巩固：${topEnglishWords.slice(0, 4).map((x) => x.word).join(', ')}`,
      severity,
      score: (severity === 'high' ? 86 : 60) + Math.min(20, topEnglishWords.length * 2),
      actionType: 'go_module',
      targetTab: 'english',
      targetSub: 'vocab',
      payload: { words: topEnglishWords },
    })
  }

  weakItems.sort((a, b) => b.score - a.score)

  // 5. 一键巩固包：最多 8 道数学错题 + 8 个语文易错词 + 8 个英语待巩固词（共 <= 24 题）
  const consolidationMath = mathWrongPool
    .slice()
    .sort((a, b) => (Number(b?.wrongCount) || 1) - (Number(a?.wrongCount) || 1))
    .slice(0, 8)
  const consolidationChinese = topChineseWords.slice(0, 8).map((x) => x.word)
  const consolidationEnglish = topEnglishWords.slice(0, 8)

  return {
    weeklyTrend: {
      thisWeekDays,
      lastWeekDays,
      thisWeekDone,
      lastWeekDone,
      deltaDone: thisWeekDone - lastWeekDone,
    },
    weakItems,
    consolidationPack: {
      mathQuestions: consolidationMath,
      chineseWords: consolidationChinese,
      englishWords: consolidationEnglish,
      totalCount: consolidationMath.length + consolidationChinese.length + consolidationEnglish.length,
    },
  }
}
