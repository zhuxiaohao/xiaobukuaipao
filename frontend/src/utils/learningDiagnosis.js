// =========================================================================
// 家长端全科薄弱点诊断与巩固包组装引擎（纯函数，无 Vue 依赖）
// =========================================================================
import { localDateStr } from '../../../shared/date-rng.mjs'
import { parseGradeNum } from '../../../shared/grade-stage.mjs'
import { TERM_SHORT_LABELS } from '../../../shared/term-meta.mjs'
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

const EXPLORE_CAT_LABELS = {
  science: '科学探索',
  space: '宇宙天文',
  history: '历史文化',
  geo: '地理世界',
  coding: '编程创造',
  reading: '阅读故事',
  art: '艺术创意',
  life: '生活百科',
}
const EXPLORE_CAT_KEYS = Object.keys(EXPLORE_CAT_LABELS)

function calcAccuracy(right, wrong) {
  const total = right + wrong
  return total > 0 ? Math.round((right / total) * 100) : null
}

function extractMathBrainTag(q) {
  const rawType = String(q?.type || '')
  if (rawType.startsWith('数学思维·')) return rawType.slice('数学思维·'.length).trim() || '综合思维'
  if (rawType === '数学思维' || rawType === 'math_brain') return String(q?.tag || '综合思维').trim() || '综合思维'
  return ''
}

/**
 * 构建学情薄弱点诊断报告与 A4 巩固卷素材包
 *
 * @param {Object} profile - store.profile
 * @param {string} [today] - YYYY-MM-DD
 */
export function buildLearningDiagnosis(profile, today = localDateStr()) {
  const p = profile && typeof profile === 'object' ? profile : {}
  const currentTerm = String(p.gradeTerm || 'g1_s1')
  const gradeNum = parseGradeNum(currentTerm)
  const isUpperGrade = gradeNum >= 3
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

  // 2. 数学薄弱点：单元掌握度 < 80% + 待消灭错题 >= 2（优先聚焦当前学期）
  const mathPaperMastery = p.mathPaperMastery && typeof p.mathPaperMastery === 'object' ? p.mathPaperMastery : {}
  for (const [modeKey, info] of Object.entries(mathPaperMastery)) {
    const bestPct = Number(info?.bestPct)
    if (!Number.isFinite(bestPct) || bestPct >= 80) continue
    const [termPart, rawMode] = modeKey.includes('::') ? modeKey.split('::') : ['', modeKey]
    const isCurrentTerm = !termPart || termPart === currentTerm
    const termTag = termPart && !isCurrentTerm ? `${TERM_SHORT_LABELS[termPart] || termPart} ` : ''
    const label = rawMode ? `${termTag}互动卷 ${rawMode.toUpperCase()}` : modeKey
    const severity = bestPct < 60 ? 'high' : 'medium'
    const baseScore = (severity === 'high' ? 100 : 70) + (80 - bestPct)
    weakItems.push({
      id: `math_paper:${modeKey}`,
      subject: 'math',
      title: `数学 · ${label}`,
      reason: `最高得分 ${bestPct}%（已练 ${Number(info?.attempts) || 1} 次）${isCurrentTerm ? '' : ' · 跨学期记录'}`,
      severity,
      score: isCurrentTerm ? baseScore : Math.round(baseScore * 0.75),
      actionType: 'go_module',
      targetTab: 'math',
      targetSub: 'paper',
      payload: { modeKey, bestPct, termId: termPart || currentTerm },
    })
  }

  // 2.5 三科百分制套卷 < 85 分（3–6 年级优先提权）
  const paperHistory = Array.isArray(p.paperHistory)
    ? p.paperHistory
    : p.paperHistory && typeof p.paperHistory === 'object'
      ? Object.entries(p.paperHistory)
          .filter(([, rec]) => rec && typeof rec === 'object')
          .map(([id, rec]) => ({ id, ...rec }))
      : []
  for (const rec of paperHistory) {
    const bestScore = Number(rec?.bestScore)
    if (!Number.isFinite(bestScore) || bestScore >= 85) continue
    const pTerm = String(rec?.termId || '')
    const isCurrent = !pTerm || pTerm === currentTerm
    const subj = rec?.subject === 'chinese' ? 'chinese' : rec?.subject === 'english' ? 'english' : 'math'
    const subjLabel = subj === 'chinese' ? '语文' : subj === 'english' ? '英语' : '数学'
    const termPrefix = pTerm && !isCurrent ? `${TERM_SHORT_LABELS[pTerm] || pTerm} ` : ''
    const scoreVal = (bestScore < 70 ? 88 : 68) + (85 - bestScore) + (isUpperGrade && isCurrent ? 15 : 0)
    weakItems.push({
      id: `paper_hist:${rec?.id || subj}`,
      subject: subj,
      title: `${subjLabel} · ${termPrefix}${rec?.title || '模拟套卷'}`,
      reason: `最高 ${bestScore} 分（${isCurrent ? '本学期' : '历史学期'}，建议复盘错题）`,
      severity: bestScore < 70 ? 'high' : 'medium',
      score: isCurrent ? scoreVal : Math.round(scoreVal * 0.7),
      actionType: 'go_module',
      targetTab: subj,
      targetSub: 'paper',
      payload: { paperId: rec?.id, bestScore, termId: pTerm || currentTerm },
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
    const m = /["“]([A-Za-z][A-Za-z0-9'\- ]*)["”]/.exec(String(q.prompt || ''))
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

  // 4.5 拓展模块快照与智能诊断建议（兼容旧档与 p.counters 计数）
  const counters = p.counters && typeof p.counters === 'object' ? p.counters : {}
  const cnDone = Array.isArray(p.chineseReadingDone) ? [...new Set(p.chineseReadingDone)].length : 0
  const enDone = Array.isArray(p.englishReadingDone) ? [...new Set(p.englishReadingDone)].length : 0
  const writingWorks = Array.isArray(p.writingWorks) ? p.writingWorks.length : 0

  const pinyinConfuseCorrect = Math.max(0, Number(counters.pinyinConfuseRight) || 0)
  const pinyinConfuseWrong = Math.max(0, Number(counters.pinyinConfuseWrong) || 0)
  const phonicsCorrect = Math.max(0, Number(counters.phonicsRight) || 0)
  const phonicsWrong = Math.max(0, Number(counters.phonicsWrong) || 0)

  const brainCorrect = Math.max(0, Number(counters.mathBrainRight) || 0)
  const brainWrong = Math.max(0, Number(counters.mathBrainWrong) || 0)
  const brainWrongMap = new Map()
  for (const q of activeWrongs) {
    const tag = extractMathBrainTag(q)
    if (!tag) continue
    brainWrongMap.set(tag, (brainWrongMap.get(tag) || 0) + Math.max(1, Number(q?.wrongCount) || 1))
  }
  const weakCategories = [...brainWrongMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([name, count]) => ({ name, count }))

  const exploreIds = Array.isArray(p.exploreDone) ? [...new Set(p.exploreDone.map(String))] : []
  const categoryCounts = Object.fromEntries(EXPLORE_CAT_KEYS.map((k) => [k, 0]))
  for (const id of exploreIds) {
    const prefix = id.split('_')[0]
    if (prefix in categoryCounts) categoryCounts[prefix]++
  }
  const sortedCats = EXPLORE_CAT_KEYS.map((k) => ({ key: k, label: EXPLORE_CAT_LABELS[k], count: categoryCounts[k] }))
  const leastCat = [...sortedCats].sort((a, b) => a.count - b.count)[0]
  const topCat = [...sortedCats].sort((a, b) => b.count - a.count)[0]

  const pinyinConfuseAccuracy = calcAccuracy(pinyinConfuseCorrect, pinyinConfuseWrong)
  const phonicsAccuracy = calcAccuracy(phonicsCorrect, phonicsWrong)

  if (pinyinConfuseWrong >= 3 && pinyinConfuseAccuracy !== null && pinyinConfuseAccuracy < 70) {
    const rawScore = 80 + (70 - pinyinConfuseAccuracy)
    weakItems.push({
      id: 'chinese:pinyin_confuse',
      subject: 'chinese',
      title: isUpperGrade ? '语文 · 拼音平翘舌/前后鼻音易混（低段历史薄弱）' : '语文 · 拼音平翘舌/前后鼻音易混',
      reason: `易混音正确率 ${pinyinConfuseAccuracy}%（错 ${pinyinConfuseWrong} 题），建议去「语文 → 拼 → 易混音闯关」专项练习`,
      severity: isUpperGrade ? 'low' : (pinyinConfuseAccuracy < 50 ? 'high' : 'medium'),
      score: isUpperGrade ? Math.round(rawScore * 0.4) : rawScore,
      actionType: 'go_module',
      targetTab: 'chinese',
      targetSub: 'pinyin',
      payload: { pinyinConfuseCorrect, pinyinConfuseWrong, accuracy: pinyinConfuseAccuracy },
    })
  }

  if (cnDone + enDone === 0 && isUpperGrade) {
    weakItems.push({
      id: 'reading:not_started',
      subject: 'chinese',
      title: '阅读 · 尚未开启短文阅读理解',
      reason: '建议每周完成 2 篇语文/英语阅读，循序提升长文理解力',
      severity: 'medium',
      score: 52 + 15,
      actionType: 'go_module',
      targetTab: 'chinese',
      targetSub: 'reading',
      payload: { cnDone, enDone, gradeNum },
    })
  }

  if (weakCategories.length > 0) {
    const topWeak = weakCategories[0]
    weakItems.push({
      id: 'math:brain_weak',
      subject: 'math',
      title: `数学 · 思维拓展薄弱题型（${weakCategories.map((c) => c.name).join('、')}）`,
      reason: `待重点攻克：${weakCategories.map((c) => `${c.name} ${c.count} 次`).join('，')}`,
      severity: topWeak.count >= 3 ? 'high' : 'medium',
      score: (topWeak.count >= 3 ? 84 : 64) + Math.min(20, topWeak.count * 3) + (isUpperGrade ? 15 : 0),
      actionType: 'go_module',
      targetTab: 'math',
      targetSub: 'brain',
      payload: { weakCategories },
    })
  }

  if (exploreIds.length >= 5 && leastCat && leastCat.count === 0 && topCat && topCat.count > 0) {
    weakItems.push({
      id: 'explore:unbalanced',
      subject: 'explore',
      title: '探索 · 科普视野可继续拓展',
      reason: `孩子偏爱「${topCat.label}」类科普，可引导看看「${leastCat.label}」类拓展视野`,
      severity: 'medium',
      score: 45,
      actionType: 'go_module',
      targetTab: 'explore',
      targetSub: null,
      payload: { topCat: topCat.key, leastCat: leastCat.key },
    })
  }

  const moduleSnapshots = {
    reading: {
      cnDone,
      cnTotal: 60,
      enDone,
      enTotal: 48,
      writingWorks,
    },
    phonicsAndPinyin: {
      pinyinConfuseCorrect,
      pinyinConfuseWrong,
      pinyinConfuseAccuracy,
      phonicsCorrect,
      phonicsWrong,
      phonicsAccuracy,
    },
    mathBrain: {
      brainCorrect,
      brainWrong,
      weakCategories,
    },
    explore: {
      doneCount: exploreIds.length,
      totalCount: 160,
      categoryCounts,
      leastExploredCat: leastCat?.key || 'science',
      leastExploredLabel: leastCat?.label || '科学探索',
      topExploredCat: topCat?.key || '',
      topExploredLabel: topCat?.label || '',
    },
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
    moduleSnapshots,
  }
}
