// 一年级上册数学试卷：生成器、校验器与判分引擎
import { randInt, pick, shuffle, uniqueId, normalizeToken, isValidStepSequence, isValidCubeGrid, sumCubeGrid, hasHiddenBaseCube } from './sharedHelpers.js'
import {
  genU1CountMatch, genU1DrawCount, genU1CompareQty, genU2PositionGrid, genU2QueueOrder,
  genU3CompareNum, genU3Ordinal, genU3NumberBond, genBraceEquation, genU4ShapeClassify,
  genU4IsometricCubes, genU5Equation, genU5ChainCalc, genU5MatchPairs, genU6Counter,
  genU6PlaceValue, genU6BetweenQueue, genU7ClockRead, buildClockRead, genU7ClockCalc,
  genU7ClockMatch, genU8MakeTen, genU8WordProblem,
} from './lowGradeGenBundle.js'

const PAPER_UNITS = [
  { id: 'u1', unit: 1, icon: '🍎', title: '准备课', desc: '数一数、比多少、画一画', color: 'rose' },
  { id: 'u2', unit: 2, icon: '🧸', title: '位置', desc: '上下前后、左右站位', color: 'amber' },
  { id: 'u3', unit: 3, icon: '✋', title: '1~5的认识', desc: '比大小、第几、分与合、看图列式', color: 'emerald' },
  { id: 'u4', unit: 4, icon: '🧊', title: '认识图形', desc: '立体图形分类、3D 积木计数', color: 'cyan' },
  { id: 'u5', unit: 5, icon: '🚩', title: '6~10加减法', desc: '连加连减、划掉减法、凑十连线', color: 'sky' },
  { id: 'u6', unit: 6, icon: '🧮', title: '11~20认识', desc: '计数器拨珠、数的组成、排队之间', color: 'indigo' },
  { id: 'u7', unit: 7, icon: '⏰', title: '认识钟表', desc: '整时、快几时、刚过、再过1小时', color: 'violet' },
  { id: 'u8', unit: 8, icon: '💡', title: '20以内进位加', desc: '凑十法分步填空、图文应用题', color: 'orange' },
]

const PAPER_MODES = [
  { id: 'midterm', icon: '📘', title: '期中模拟卷', desc: '覆盖第 1~5 单元（10 题）', units: [1, 2, 3, 4, 5], count: 10 },
  { id: 'final', icon: '🏆', title: '期末模拟卷', desc: '覆盖第 1~8 单元（16 题）', units: [1, 2, 3, 4, 5, 6, 7, 8], count: 16 },
]

const UNIT_GENERATORS = {
  1: [genU1CountMatch, genU1CompareQty, genU1DrawCount],
  2: [genU2PositionGrid, genU2QueueOrder],
  3: [genU3CompareNum, genU3Ordinal, genU3NumberBond, (r) => genBraceEquation(r, 3)],
  4: [genU4ShapeClassify, genU4IsometricCubes],
  5: [genU5Equation, genU5ChainCalc, (r) => genBraceEquation(r, 5), genU5MatchPairs],
  6: [genU6Counter, genU6PlaceValue, genU6BetweenQueue],
  7: [genU7ClockRead, genU7ClockCalc, genU7ClockMatch],
  8: [genU8MakeTen, genU8WordProblem],
}

/**
 * 生成一套专项练习或模拟试卷
 * @param {string} modeId 'u1'..'u8' | 'midterm' | 'final'
 */
function generatePaper(modeId, rng = Math.random) {
  if (modeId === 'midterm' || modeId === 'final') {
    const mode = PAPER_MODES.find((m) => m.id === modeId)
    const questions = []
    for (const u of mode.units) {
      const gens = UNIT_GENERATORS[u] || []
      const q = pick(gens, rng)(rng)
      questions.push(q)
    }
    while (questions.length < mode.count) {
      const u = pick(mode.units, rng)
      const gens = UNIT_GENERATORS[u] || []
      questions.push(pick(gens, rng)(rng))
    }
    return {
      modeId,
      title: mode.title,
      questions: questions.slice(0, mode.count),
    }
  }

  const unitDef = PAPER_UNITS.find((u) => u.id === modeId) || PAPER_UNITS[0]
  const gens = UNIT_GENERATORS[unitDef.unit] || UNIT_GENERATORS[1]
  const count = 6
  const questions = []
  // 先每类出 1 题保证覆盖全面，再随机补足
  for (let i = 0; i < gens.length && questions.length < count; i++) {
    questions.push(gens[i](rng))
  }
  while (questions.length < count) {
    questions.push(pick(gens, rng)(rng))
  }
  return {
    modeId: unitDef.id,
    title: `第${unitDef.unit}单元 · ${unitDef.title}`,
    questions,
  }
}

// =========================================================================
// 判分引擎
// =========================================================================

function gradeQuestion(question, userVal) {
  if (!question) return false
  const validSets = question.answer?.validSets || []
  const kind = question.interaction?.kind

  if (kind === 'draw_count') {
    const n = Number(Array.isArray(userVal) ? userVal[0] : userVal)
    if (!Number.isFinite(n)) return false
    const tc = question.answer?.targetCount
    if (tc && typeof tc === 'object') {
      if (tc.exact !== undefined) return n === tc.exact
      const okMin = tc.min === undefined || n >= tc.min
      const okMax = tc.max === undefined || n <= tc.max
      return okMin && okMax
    }
    return validSets.some((set) => Number(set[0]) === n)
  }

  if (kind === 'choice' || kind === 'paint_ordinal') {
    const actual = normalizeToken(Array.isArray(userVal) ? userVal[0] : userVal)
    return validSets.some((set) => normalizeToken(set[0]) === actual)
  }

  if (kind === 'counter_build') {
    const arr = Array.isArray(userVal) ? userVal : [0, 0]
    const t = String(Number(arr[0]) || 0)
    const o = String(Number(arr[1]) || 0)
    return validSets.some((set) => set[0] === t && set[1] === o)
  }

  if (kind === 'match_pairs') {
    const pairs = Array.isArray(userVal) ? userVal.slice().sort() : []
    return validSets.some((set) => {
      const target = set.slice().sort()
      return pairs.length === target.length && pairs.every((p, i) => p === target[i])
    })
  }

  if (kind === 'slots') {
    const slots = question.interaction.slots || []
    const mode = question.answer?.matchMode || 'exact'
    const actual = slots.map((s, idx) => {
      if (s.fixedValue !== undefined) return normalizeToken(s.fixedValue)
      return normalizeToken(Array.isArray(userVal) ? userVal[idx] : '')
    })
    const editableOnly = slots
      .map((s, idx) => (s.fixedValue !== undefined ? null : actual[idx]))
      .filter((v) => v !== null)

    return validSets.some((set) => {
      const cand = set.length === actual.length ? actual : editableOnly
      if (cand.length !== set.length) return false
      const target = set.map(normalizeToken)
      if (mode === 'numeric') {
        const tol = question.answer?.tolerance ?? 1e-6
        return target.every((v, i) => {
          const a = Number(v)
          const b = Number(cand[i])
          return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol
        })
      }
      if (mode === 'fraction_equiv') {
        const parse = (arr) => {
          if (arr.length === 2) return [Number(arr[0]), Number(arr[1])]
          const m = /^\s*(-?\d+)\s*\/\s*(-?\d+)\s*$/.exec(String(arr[0] ?? ''))
          return m ? [Number(m[1]), Number(m[2])] : null
        }
        const tn = parse(target)
        const an = parse(cand)
        if (!tn || !an || tn[1] <= 0 || an[1] <= 0) return false
        if (!Number.isInteger(tn[0]) || !Number.isInteger(tn[1]) || !Number.isInteger(an[0]) || !Number.isInteger(an[1])) return false
        if (question.answer?.requireReduced) {
          const g = (x, y) => {
            x = Math.abs(x); y = Math.abs(y)
            while (y) { const t = x % y; x = y; y = t }
            return x || 1
          }
          if (g(an[0], an[1]) !== 1) return false
        }
        return tn[0] * an[1] === an[0] * tn[1]
      }
      if (mode === 'unordered_set') {
        const a = cand.slice().sort()
        const b = target.slice().sort()
        return a.length === b.length && a.every((v, i) => v === b[i])
      }
      return target.every((v, i) => v === cand[i])
    })
  }

  return false
}

function formatPaperStarRating(ratio) {
  if (ratio >= 0.9) return 3
  if (ratio >= 0.75) return 2
  if (ratio >= 0.4) return 1
  return 0
}

/** 格式化学生作答用于解析页对比展示 */
function formatUserAnswer(question, userVal) {
  if (!question) return '未作答'
  const kind = question.interaction?.kind
  if (kind === 'choice') {
    const opt = question.interaction.options?.find((o) => o.value === userVal)
    return opt ? opt.label : userVal ? String(userVal) : '未作答'
  }
  if (kind === 'slots') {
    const arr = Array.isArray(userVal) ? userVal : []
    const inter = question.interaction || {}
    const vals = arr.map((v) => (v === '' || v === undefined || v === null ? '□' : String(v)))
    if (inter.slotLayout === 'fraction' && vals.length >= 2) return `${vals[0]}/${vals[1]}`
    if (inter.slotLabels?.length) {
      return vals.map((v, i) => (inter.slotLabels[i] ? `${inter.slotLabels[i]} ${v}` : v)).join(' · ')
    }
    return vals.join(' ').trim() || '未作答'
  }
  if (kind === 'counter_build') {
    const arr = Array.isArray(userVal) ? userVal : [0, 0]
    return `十位 ${arr[0] ?? 0} · 个位 ${arr[1] ?? 0}`
  }
  if (kind === 'match_pairs') {
    const arr = Array.isArray(userVal) ? userVal : []
    return arr.length ? `已连 ${arr.length} 对` : '未连线'
  }
  if (kind === 'draw_count') {
    return `${userVal ?? 0} 个`
  }
  if (kind === 'paint_ordinal') {
    return userVal === '' || userVal === undefined ? '未涂色' : `第 ${Number(userVal) + 1} 颗`
  }
  return String(userVal ?? '未作答')
}

/** 格式化标准答案用于解析页对比展示 */
function formatCorrectAnswer(question) {
  if (!question) return ''
  const kind = question.interaction?.kind
  const first = question.answer?.validSets?.[0] || []
  if (kind === 'choice') {
    const opt = question.interaction.options?.find((o) => o.value === first[0])
    return opt ? opt.label : String(first[0] ?? '')
  }
  if (kind === 'counter_build') {
    return `十位 ${first[0]} · 个位 ${first[1]}`
  }
  if (kind === 'match_pairs') {
    return first.length ? `全部 ${first.length} 对正确配对` : ''
  }
  if (kind === 'draw_count') {
    const tc = question.answer?.targetCount
    if (tc?.min !== undefined || tc?.max !== undefined) return `${tc.min ?? 0} ~ ${tc.max ?? '不限'} 个`
    return `${first[0]} 个`
  }
  if (kind === 'paint_ordinal') {
    const idx = Number(first[0])
    const total = question.interaction?.count || 0
    if (question.interaction?.direction === 'right' && total > 0) {
      return `从右数第 ${total - idx} 颗（从左数第 ${idx + 1} 颗）`
    }
    return `从左数第 ${idx + 1} 颗`
  }
  if (kind === 'slots') {
    const inter = question.interaction || {}
    if (inter.slotLayout === 'fraction' && first.length >= 2) return `${first[0]}/${first[1]}`
    if (inter.slotLabels?.length) {
      return first.map((v, i) => (inter.slotLabels[i] ? `${inter.slotLabels[i]} ${v}` : v)).join(' · ')
    }
  }
  return first.join(' ')
}

/**
 * 将数学互动卷题目转换为可独立复现于「错题怪兽」的错题记录：
 * - 始终输出合法 prompt、answer、options、explanation
 * - 纯图形/连线/拨珠题显式标记 reviewMode: 'self_check'，杜绝弹窗空白卡死
 */
function toWrongQuestionEntry(q) {
  const answer = formatCorrectAnswer(q)
  const prompt = (q?.ttsText && q.ttsText.length > (q.title || '').length ? q.ttsText : q?.title) || '数学互动卷错题'
  const kind = q?.interaction?.kind
  let explanation = q?.explanation || ''
  const extraNotes = []
  if (q?.methodTip) extraNotes.push(`思路锦囊：${q.methodTip}`)
  if (Array.isArray(q?.steps) && q.steps.length) {
    extraNotes.push(`分步解析：${q.steps.map((s, i) => `${i + 1}. ${s}`).join(' ')}`)
  }
  if (extraNotes.length) explanation = `${explanation}\n${extraNotes.join('\n')}`.trim()

  const base = {
    type: '数学互动卷',
    subject: 'math',
    prompt,
    answer,
    explanation,
    ...(q?.visual ? { visual: JSON.parse(JSON.stringify(q.visual)), visualSource: 'paper' } : {}),
  }

  if (kind === 'choice' && Array.isArray(q.interaction?.options) && q.interaction.options.length >= 2) {
    const opts = [...new Set(q.interaction.options.map((o) => String(o.label)))]
    if (!opts.includes(answer)) opts[0] = answer
    return { ...base, options: opts }
  }

  // 单数值答案（口算/应用题/计数/填数等）：生成 3 个合理范围干扰项
  const numCandidate = Number(q?.answer?.validSets?.[0]?.[0])
  const isSingleNum =
    kind === 'slots' &&
    (q.interaction?.slots?.length === 1 ||
      (q.interaction?.slots?.filter((s) => s.fixedValue === undefined).length === 1 && !['compare'].includes(q.interaction?.keyboardType))) &&
    q.answer?.validSets?.[0]?.length === 1 &&
    Number.isFinite(numCandidate)

  if (isSingleNum) {
    const opts = new Set([String(numCandidate)])
    const deltas = [1, -1, 2, -2, 3, -3, 10]
    for (const d of deltas) {
      if (opts.size >= 4) break
      const c = Number.isInteger(numCandidate) ? numCandidate + d : Number((numCandidate + d * 0.1).toFixed(2))
      if (c >= 0 && String(c) !== String(numCandidate)) opts.add(String(c))
    }
    return {
      ...base,
      answer: String(numCandidate),
      options: [...opts].sort(() => Math.random() - 0.5),
    }
  }

  // 其他图形/连线/拨珠/多槽位题：使用自查模式，避免脱离图形后无法盲选
  return {
    ...base,
    reviewMode: 'self_check',
    options: [answer],
  }
}

export { PAPER_UNITS, PAPER_MODES, generatePaper, gradeQuestion, formatPaperStarRating, formatUserAnswer, formatCorrectAnswer, toWrongQuestionEntry }
