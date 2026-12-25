// =========================================================================
// 数学标准套卷目录、确定性出卷、C 卷压轴思维题与错题重考卷引擎
// 复用 shared/date-rng.mjs + mathPaper.js + mathPaperHigher.js + mathBrainGen.js
// =========================================================================
import { hashSeed, mulberry32 } from '../../../../shared/date-rng.mjs'
import { PAPER_UNITS, generatePaper } from '../mathPaper.js'
import { hasTermEngine, getHigherTermUnits, generateHigherPaper, ALL_PAPER_TERMS } from '../mathPaperHigher.js'
import { generateBrainQuestion } from '../mathBrainGen.js'

const TEXT_BRAIN_CATS = [
  'pattern', 'symbol', 'queue', 'cut', 'reverse', 'cycle', 'sum_diff', 'multiple',
  'time_logic', 'smart_calc', 'chicken_rabbit', 'travel', 'surplus_deficit', 'tree_grid', 'logic_deduce',
]

function withSeededRandom(rnd, fn) {
  const orig = Math.random
  Math.random = rnd
  try {
    return fn()
  } finally {
    Math.random = orig
  }
}

/** 把 100 分整数精准均分到 count 道题（余数从前向后 +1） */
export function distributeScores(count, total = 100) {
  const n = Math.max(1, Number(count) || 1)
  const base = Math.floor(total / n)
  let rem = total - base * n
  return Array.from({ length: n }, () => {
    if (rem > 0) {
      rem--
      return base + 1
    }
    return base
  })
}

export function getTermGradeNum(termId) {
  const m = /^g([1-6])_s[12]$/.exec(String(termId || ''))
  return m ? Number(m[1]) : 1
}

export function getMathUnitsForTerm(termId) {
  return hasTermEngine(termId) ? getHigherTermUnits(termId) : PAPER_UNITS
}

/**
 * 构建当前学期的 16+ 套阶梯标准数学套卷清单
 * @returns {Array<{id, category, tier, title, subtitle, units, count, includeBrain}>}
 */
export function buildTermPaperCatalog(termId) {
  const meta = ALL_PAPER_TERMS.find((t) => t.id === termId)
  const termLabel = meta?.label || '一年级上'
  const units = getMathUnitsForTerm(termId)
  const unitNums = units.map((u) => Number(u.unit)).filter((n) => n > 0)
  const midCount = Math.max(1, Math.ceil(unitNums.length / 2))
  const midUnits = unitNums.slice(0, midCount)
  const catalog = []

  // 1. 单元过关卷（U1–U8，6–8 套，8 题 / 100 分）
  for (const u of units) {
    catalog.push({
      id: `math_${termId}_u${u.unit}`,
      subject: 'math',
      termId,
      category: 'unit',
      tier: 'A',
      icon: u.icon || '📐',
      title: `第 ${u.unit} 单元过关卷 · ${u.title}`,
      subtitle: `${termLabel} · ${u.desc || '单单元精准验收'} · 8 题 / 100 分`,
      units: [Number(u.unit)],
      count: 8,
      includeBrain: false,
    })
  }

  // 2. 月考卷（4 套，每 2 个单元阶段复盘，10 题 / 100 分）
  for (let m = 0; m < 4; m++) {
    const start = (m * 2) % Math.max(1, unitNums.length)
    const pair = [unitNums[start], unitNums[(start + 1) % Math.max(1, unitNums.length)]].filter(Boolean)
    const uniqPair = [...new Set(pair)]
    const rangeLabel = uniqPair.length > 1 ? `第 ${uniqPair.join('、')} 单元` : `第 ${uniqPair[0]} 单元`
    catalog.push({
      id: `math_${termId}_m${m + 1}`,
      subject: 'math',
      termId,
      category: 'monthly',
      tier: m >= 2 ? 'B' : 'A',
      icon: '🗓️',
      title: `第 ${m + 1} 次月考卷`,
      subtitle: `${rangeLabel}阶段复盘 · 10 题 / 100 分`,
      units: uniqPair,
      count: 10,
      includeBrain: false,
    })
  }

  // 3. 期中模拟卷 A / B（2 套，12 题 / 100 分）
  catalog.push(
    {
      id: `math_${termId}_mid_a`,
      subject: 'math',
      termId,
      category: 'midterm',
      tier: 'A',
      icon: '📘',
      title: '期中模拟卷 A（基础达标）',
      subtitle: `覆盖前 ${midUnits.length} 单元 · 12 题 / 100 分`,
      units: midUnits,
      count: 12,
      includeBrain: false,
    },
    {
      id: `math_${termId}_mid_b`,
      subject: 'math',
      termId,
      category: 'midterm',
      tier: 'B',
      icon: '📙',
      title: '期中模拟卷 B（易错培优）',
      subtitle: `覆盖前 ${midUnits.length} 单元 · 强化变式 · 12 题 / 100 分`,
      units: midUnits,
      count: 12,
      includeBrain: false,
    },
  )

  // 4. 期末模拟卷 A / B / C（3 套，16 题 / 100 分；C 卷含 2 题思维压轴）
  catalog.push(
    {
      id: `math_${termId}_final_a`,
      subject: 'math',
      termId,
      category: 'final',
      tier: 'A',
      icon: '📗',
      title: '期末模拟卷 A（基础达标）',
      subtitle: `全册 ${unitNums.length} 单元覆盖 · 16 题 / 100 分`,
      units: unitNums,
      count: 16,
      includeBrain: false,
    },
    {
      id: `math_${termId}_final_b`,
      subject: 'math',
      termId,
      category: 'final',
      tier: 'B',
      icon: '📕',
      title: '期末模拟卷 B（综合提优）',
      subtitle: `全册综合 · 进阶题型 · 16 题 / 100 分`,
      units: unitNums,
      count: 16,
      includeBrain: false,
    },
    {
      id: `math_${termId}_final_c`,
      subject: 'math',
      termId,
      category: 'final',
      tier: 'C',
      icon: '🏆',
      title: '期末模拟卷 C（压轴冲刺）',
      subtitle: `全册冲刺 + 2 道思维压轴题 · 16 题 / 100 分`,
      units: unitNums,
      count: 16,
      includeBrain: true,
    },
  )

  // 5. 专属错题重考卷（动态 1 套）
  catalog.push({
    id: `math_${termId}_wrong`,
    subject: 'math',
    termId,
    category: 'wrong',
    tier: 'B',
    icon: '⚡',
    title: '专属错题重考卷',
    subtitle: '聚合未消灭数学错题 + 同单元新题 · 8–12 题 / 100 分',
    units: unitNums,
    count: 10,
    includeBrain: false,
  })

  return catalog
}

function adaptBrainQuestion(raw, termId, unitFallback, seqIdx, seedTag) {
  const opts = (raw.options || []).map((v) => String(v))
  const ans = String(raw.answer)
  return {
    id: `brain_${seedTag}_${seqIdx}`,
    termId,
    unit: unitFallback || 1,
    type: '思维压轴',
    section: '压轴思维拓展',
    score: 0,
    difficulty: 3,
    title: `【压轴】${raw.prompt}`,
    ttsText: raw.prompt,
    visual: null,
    interaction: {
      kind: 'choice',
      options: opts.map((o) => ({ value: o, label: o })),
    },
    answer: {
      validSets: [[ans]],
    },
    explanation: raw.explain || '结合题意分步推理即可求解。',
    steps: Array.isArray(raw.steps) ? raw.steps : undefined,
    methodTip: `${raw.tag || '思维拓展'} · 压轴拉分题`,
  }
}

function adaptWrongQuestionItem(w, termId, seqIdx, seedTag) {
  const ans = String(w.answer ?? '')
  const rawOpts = Array.isArray(w.options) ? [...new Set(w.options.map(String).filter(Boolean))] : []
  const hasValidOpts = rawOpts.length >= 2 && rawOpts.includes(ans)
  if (hasValidOpts) {
    return {
      id: `wrong_${seedTag}_${seqIdx}`,
      termId,
      unit: 1,
      type: w.type || '错题重考',
      section: '历史错题复盘',
      score: 0,
      difficulty: 2,
      title: `【错题】${w.prompt}`,
      ttsText: w.prompt,
      visual: null,
      interaction: {
        kind: 'choice',
        options: rawOpts.map((o) => ({ value: o, label: o })),
      },
      answer: { validSets: [[ans]] },
      explanation: w.explanation || `正确答案是 ${ans}。`,
    }
  }
  return {
    id: `wrong_${seedTag}_${seqIdx}`,
    termId,
    unit: 1,
    type: w.type || '错题重考',
    section: '历史错题复盘',
    score: 0,
    difficulty: 2,
    title: `【错题】${w.prompt}`,
    ttsText: w.prompt,
    visual: null,
    interaction: {
      kind: 'slots',
      keyboardType: 'digits',
      slots: [{ id: 's1', slotType: 'number' }],
    },
    answer: { validSets: [[ans]] },
    explanation: w.explanation || `正确答案是 ${ans}。`,
  }
}

function makeDeterministicIdPrefix(questions, seedKey) {
  return questions.map((q, idx) => ({
    ...q,
    id: `${seedKey}_q${idx + 1}`,
  }))
}

function generateFromUnitsDeterministic(termId, units, count, seedStr, difficultyMix = null) {
  const rnd = mulberry32(hashSeed(seedStr))
  const safeUnits = Array.isArray(units) && units.length ? units : [1]
  const out = []

  if (hasTermEngine(termId)) {
    const perUnit = Math.max(1, Math.ceil(count / safeUnits.length))
    for (let uIdx = 0; uIdx < safeUnits.length && out.length < count; uIdx++) {
      const u = safeUnits[uIdx]
      const res = generateHigherPaper(termId, `u${u}`, {
        count: Math.min(perUnit, count - out.length),
        seed: hashSeed(`${seedStr}_u${u}_${uIdx}`),
        ...(difficultyMix ? { difficultyMix } : {}),
      })
      for (const q of res.questions || []) {
        if (out.length < count) out.push(q)
      }
    }
    let guard = 0
    while (out.length < count && guard++ < 8) {
      const u = safeUnits[Math.floor(rnd() * safeUnits.length)]
      const res = generateHigherPaper(termId, `u${u}`, {
        count: count - out.length,
        seed: hashSeed(`${seedStr}_extra_${guard}_${u}`),
      })
      if (!res.questions?.length) break
      out.push(...res.questions.slice(0, count - out.length))
    }
  } else {
    let guard = 0
    while (out.length < count && guard++ < 8) {
      const u = safeUnits[guard % safeUnits.length]
      const res = generatePaper(`u${u}`, rnd)
      for (const q of res.questions || []) {
        if (out.length < count) out.push(q)
      }
    }
  }

  return makeDeterministicIdPrefix(out.slice(0, count), `mp_${hashSeed(seedStr).toString(36)}`)
}

/** 确定性生成一套数学标准套卷（总分严格 100 分） */
export function generateCatalogMathPaper(paper, attemptSeed = 'std', profile = null) {
  if (!paper) return { id: 'empty', title: '数学试卷', subject: 'math', termId: 'g1_s1', totalScore: 100, questions: [] }
  if (paper.category === 'wrong') {
    return generateWrongRetryPaper(profile, paper.termId, attemptSeed)
  }
  const seedKey = `${paper.id}_${attemptSeed}`
  const rnd = mulberry32(hashSeed(seedKey))
  const brainCount = paper.includeBrain ? Math.min(2, Math.max(0, paper.count - 4)) : 0
  const mainCount = Math.max(1, paper.count - brainCount)

  const questions = generateFromUnitsDeterministic(paper.termId, paper.units, mainCount, seedKey)

  if (brainCount > 0) {
    const grade = getTermGradeNum(paper.termId)
    const hard = paper.tier === 'C' || grade >= 4
    const pool = [...TEXT_BRAIN_CATS]
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1))
      ;[pool[i], pool[j]] = [pool[j], pool[i]]
    }
    for (let i = 0; i < brainCount; i++) {
      const cat = pool[i % pool.length]
      const raw = withSeededRandom(rnd, () => generateBrainQuestion(cat, hard))
      questions.push(adaptBrainQuestion(raw, paper.termId, paper.units?.[paper.units.length - 1] || 1, i + 1, hashSeed(seedKey).toString(36)))
    }
  }

  const scores = distributeScores(questions.length, 100)
  const scored = questions.map((q, idx) => ({ ...q, score: scores[idx] }))
  return {
    id: paper.id,
    subject: 'math',
    termId: paper.termId,
    title: paper.title,
    subtitle: paper.subtitle,
    category: paper.category,
    tier: paper.tier,
    attemptSeed: String(attemptSeed),
    totalScore: 100,
    questions: scored,
  }
}

/** 专属错题重考卷：优先抽取未消灭数学错题，不足 8 题时补齐同单元新题 */
export function generateWrongRetryPaper(profile, termId, attemptSeed = 'std') {
  const seedKey = `math_${termId}_wrong_${attemptSeed}`
  const pending = (profile?.wrongQuestions || []).filter(
    (q) => q && q.subject === 'math' && !q.review?.mastered && q.prompt && q.answer !== undefined,
  )
  const pickedWrong = pending.slice(0, 12)
  const targetCount = Math.max(8, Math.min(12, pickedWrong.length))
  const seedTag = hashSeed(seedKey).toString(36)
  const questions = pickedWrong.map((w, idx) => adaptWrongQuestionItem(w, termId, idx + 1, seedTag))

  if (questions.length < targetCount) {
    const unitNums = getMathUnitsForTerm(termId).map((u) => Number(u.unit))
    const fill = generateFromUnitsDeterministic(termId, unitNums, targetCount - questions.length, `${seedKey}_fill`)
    questions.push(...fill)
  }

  const scores = distributeScores(questions.length, 100)
  return {
    id: `math_${termId}_wrong`,
    subject: 'math',
    termId,
    title: '专属错题重考卷',
    subtitle: `含 ${pickedWrong.length} 道待消灭错题 + ${questions.length - pickedWrong.length} 道同科变式题 · 100 分`,
    category: 'wrong',
    tier: 'B',
    attemptSeed: String(attemptSeed),
    totalScore: 100,
    questions: questions.map((q, idx) => ({ ...q, score: scores[idx] })),
  }
}

/** 自定义数学组卷（供 CustomPaperBuilderModal 在线开考与 A4 打印共用） */
export function buildCustomMathPaper({
  termId = 'g1_s1',
  units = [],
  difficulty = '标准均衡',
  count = 10,
  includeWrong = true,
  profile = null,
  attemptSeed = String(Date.now()),
} = {}) {
  const allUnits = getMathUnitsForTerm(termId).map((u) => Number(u.unit))
  const chosenUnits = units.length ? units.map(Number).filter((n) => n > 0) : allUnits
  const cleanCount = Math.max(5, Math.min(30, Number(count) || 10))
  const seedKey = `custom_math_${termId}_${chosenUnits.join('-')}_${difficulty}_${cleanCount}_${attemptSeed}`
  const questions = []

  if (includeWrong) {
    const maxWrong = Math.floor(cleanCount * 0.4)
    const pending = (profile?.wrongQuestions || []).filter(
      (q) => q && q.subject === 'math' && !q.review?.mastered && q.prompt && q.answer !== undefined,
    )
    const tag = hashSeed(seedKey).toString(36)
    for (const w of pending.slice(0, maxWrong)) {
      questions.push(adaptWrongQuestionItem(w, termId, questions.length + 1, tag))
    }
  }

  const remain = cleanCount - questions.length
  if (remain > 0) {
    const fill = generateFromUnitsDeterministic(termId, chosenUnits, remain, `${seedKey}_gen`)
    questions.push(...fill)
  }

  const scores = distributeScores(questions.length, 100)
  return {
    id: `custom_math_${termId}_${Date.now()}`,
    subject: 'math',
    termId,
    title: `自定义数学练习卷（${difficulty}）`,
    subtitle: `共 ${questions.length} 题 · 100 分`,
    category: 'custom',
    tier: difficulty === '培优冲刺' ? 'C' : difficulty === '基础巩固' ? 'A' : 'B',
    attemptSeed: String(attemptSeed),
    totalScore: 100,
    isCustom: true,
    questions: questions.map((q, idx) => ({ ...q, score: scores[idx] })),
  }
}

/** 将后端 papers.json 的固定数学真题卷转为 MathPaperModule 题目格式 */
export function adaptRemoteMathPaper(remote) {
  if (!remote || !Array.isArray(remote.sections)) return null
  const questions = []
  let idx = 0
  for (const sec of remote.sections) {
    const pts = Number(sec.pointsEach) || 0
    for (const q of sec.questions || []) {
      idx++
      const prompt = String(q.prompt || '').trim()
      const passage = String(q.passage || '').trim()
      const title = passage ? `${passage}\n\n${prompt}` : prompt
      if (q.type === 'judge') {
        const ans = q.answer === true || q.answer === 'true' || q.answer === '对' ? '对' : '错'
        questions.push({
          id: `${remote.id}_q${idx}`,
          termId: remote.termId,
          unit: 1,
          type: '真题判断',
          section: sec.title || '判断',
          score: pts,
          title,
          ttsText: prompt,
          visual: null,
          interaction: { kind: 'choice', options: [{ value: '对', label: '✅ 对' }, { value: '错', label: '❌ 错' }] },
          answer: { validSets: [[ans]] },
          explanation: q.explain || '',
        })
      } else if (q.type === 'fill') {
        const answers = Array.isArray(q.answer) ? q.answer.map(String) : [String(q.answer ?? '')]
        questions.push({
          id: `${remote.id}_q${idx}`,
          termId: remote.termId,
          unit: 1,
          type: '真题填空',
          section: sec.title || '填空',
          score: pts,
          title,
          ttsText: prompt,
          visual: null,
          interaction: { kind: 'slots', keyboardType: 'digits', slots: [{ id: 's1', slotType: 'number' }] },
          answer: { validSets: answers.map((a) => [a]) },
          explanation: q.explain || '',
        })
      } else {
        const opts = (q.options || []).map(String)
        const ansIdx = typeof q.answer === 'number' ? q.answer : opts.indexOf(String(q.answer))
        const ansStr = opts[ansIdx >= 0 ? ansIdx : 0] || ''
        questions.push({
          id: `${remote.id}_q${idx}`,
          termId: remote.termId,
          unit: 1,
          type: '真题精选',
          section: sec.title || '选择',
          score: pts,
          title,
          ttsText: prompt,
          visual: null,
          interaction: { kind: 'choice', options: opts.map((o) => ({ value: o, label: o })) },
          answer: { validSets: [[ansStr]] },
          explanation: q.explain || '',
        })
      }
    }
  }
  const hasAllScores = questions.length > 0 && questions.every((q) => q.score > 0)
  const scores = hasAllScores ? questions.map((q) => q.score) : distributeScores(questions.length, 100)
  const totalScore = scores.reduce((a, b) => a + b, 0)
  return {
    id: remote.id,
    subject: 'math',
    termId: remote.termId,
    title: remote.title,
    subtitle: `${remote.source || '真题精选'} · ${questions.length} 题 / ${totalScore} 分`,
    category: remote.paperType || 'final',
    tier: remote.difficulty === '培优' ? 'C' : remote.difficulty === '基础' ? 'A' : 'B',
    isRemote: true,
    totalScore,
    questions: questions.map((q, i) => ({ ...q, score: scores[i] })),
  }
}
