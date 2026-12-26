// =========================================================================
// 11 大互动算理实验室纯题目生成器（无 Vue 依赖，供组件与 QA 门禁复用）
// - 覆盖全 12 学期（g1_s1 ~ g6_s2）阶梯难度，无假分支
// - 包含 4 大四～六年级高段新生成器：小数点搬家 / 分数乘除网格 / 立体展开与体积 / 百分数与比例尺
// =========================================================================
import { TERM_ORDER, parseTermId } from '../../../../shared/term-meta.mjs'

export function parseTermContext(gradeOrTerm = 'g1_s1') {
  if (typeof gradeOrTerm === 'string' && /^g[1-6]_s[12]$/i.test(gradeOrTerm.trim())) {
    const termId = gradeOrTerm.trim().toLowerCase()
    const { grade, semester } = parseTermId(termId)
    return { termId, grade, semester, termIdx: TERM_ORDER.indexOf(termId) }
  }
  const grade = Math.max(1, Math.min(6, Number(gradeOrTerm) || 1))
  const semester = 2
  const termId = `g${grade}_s${semester}`
  return { termId, grade, semester, termIdx: TERM_ORDER.indexOf(termId) }
}

export function roundDec(n, digits = 2) {
  const f = 10 ** digits
  return Math.round((Number(n) + Number.EPSILON) * f) / f
}

function randInt(min, max, rnd = Math.random) {
  return min + Math.floor(rnd() * (max - min + 1))
}

function pickOne(arr, rnd = Math.random) {
  return arr[randInt(0, arr.length - 1, rnd)]
}

function gcd(a, b) {
  let x = Math.abs(a)
  let y = Math.abs(b)
  while (y) {
    const t = x % y
    x = y
    y = t
  }
  return x || 1
}

function makeChoiceOptions(ans, count = 4, minVal = 0, maxSpread = 5, rnd = Math.random) {
  const set = new Set([ans])
  let guard = 0
  while (set.size < count && guard++ < 80) {
    const delta = randInt(1, maxSpread, rnd) * (rnd() < 0.5 ? -1 : 1)
    const cand = ans + delta
    if (cand >= minVal && cand !== ans) set.add(cand)
  }
  let fallback = minVal
  while (set.size < count) {
    if (!set.has(fallback)) set.add(fallback)
    fallback++
  }
  return [...set].sort((a, b) => a - b)
}

export function makeDecimalChoiceOptions(ans, count = 4, step = 0.5, minVal = 0.01, rnd = Math.random) {
  const target = roundDec(ans, 3)
  const set = new Set([target])
  let guard = 0
  while (set.size < count && guard++ < 100) {
    const mult = randInt(1, 5, rnd) * (rnd() < 0.5 ? -1 : 1)
    const cand = roundDec(target + mult * step, 3)
    if (cand >= minVal && cand !== target) set.add(cand)
  }
  let k = 1
  while (set.size < count) {
    const cand = roundDec(target + k * step, 3)
    if (cand >= minVal) set.add(cand)
    k++
  }
  return [...set].sort((a, b) => a - b)
}

/** 1. 彩珠分合机（5–10 以内分与合） */
export function generateNumberBondQuestion(gradeNum = 1, rnd = Math.random) {
  const total = randInt(5, 10, rnd)
  const targetLeft = randInt(1, total - 1, rnd)
  const targetRight = total - targetLeft
  return {
    total,
    targetLeft,
    targetRight,
    options: makeChoiceOptions(targetRight, 4, 1, 3, rnd),
  }
}

/** 2. 青蛙跳数轴（1 年级 0–20，2 年级及以上 0–100 含 ±10 大跳） */
export function generateFrogLineQuestion(gradeNum = 1, rnd = Math.random) {
  const { grade } = parseTermContext(gradeNum)
  const high = grade >= 2
  const op = rnd() < 0.5 ? '+' : '-'
  if (!high) {
    if (op === '+') {
      const start = randInt(2, 12, rnd)
      const step = randInt(2, Math.min(8, 20 - start), rnd)
      const ans = start + step
      return { op, start, step, ans, min: 0, max: 20, allowBigJump: false, options: makeChoiceOptions(ans, 4, 0, 4, rnd) }
    }
    const start = randInt(8, 19, rnd)
    const step = randInt(2, Math.min(8, start - 1), rnd)
    const ans = start - step
    return { op, start, step, ans, min: 0, max: 20, allowBigJump: false, options: makeChoiceOptions(ans, 4, 0, 4, rnd) }
  }
  if (op === '+') {
    const start = randInt(12, 65, rnd)
    const tens = randInt(1, 2, rnd) * 10
    const ones = randInt(1, 6, rnd)
    const step = Math.min(99 - start, tens + ones)
    const ans = start + step
    const minAxis = Math.floor(start / 10) * 10
    const maxAxis = Math.min(100, Math.ceil((ans + 2) / 10) * 10)
    return { op, start, step, ans, min: minAxis, max: maxAxis, allowBigJump: true, options: makeChoiceOptions(ans, 4, minAxis, 12, rnd) }
  }
  const start = randInt(32, 92, rnd)
  const tens = randInt(1, 2, rnd) * 10
  const ones = randInt(1, 6, rnd)
  const step = Math.min(start - 2, tens + ones)
  const ans = start - step
  const minAxis = Math.max(0, Math.floor((ans - 2) / 10) * 10)
  const maxAxis = Math.min(100, Math.ceil(start / 10) * 10)
  return { op, start, step, ans, min: minAxis, max: maxAxis, allowBigJump: true, options: makeChoiceOptions(ans, 4, minAxis, 12, rnd) }
}

/** 3. 小棒捆十实验室（两位数进位加法 / 退位减法） */
export function generateBundleSticksQuestion(gradeNum = 1, rnd = Math.random) {
  const { grade } = parseTermContext(gradeNum)
  const mode = rnd() < 0.5 ? 'add' : 'sub'
  if (mode === 'add') {
    const a1 = randInt(4, 9, rnd)
    const b1 = randInt(10 - a1, 9, rnd)
    const a10 = randInt(1, grade >= 2 ? 4 : 3, rnd)
    const b10 = randInt(1, 3, rnd)
    const a = a10 * 10 + a1
    const b = b10 * 10 + b1
    const ans = a + b
    return { mode, a, b, a10, a1, b10, b1, ans, options: makeChoiceOptions(ans, 4, 10, 11, rnd) }
  }
  const a1 = randInt(0, 6, rnd)
  const b1 = randInt(a1 + 1, 9, rnd)
  const a10 = randInt(2, grade >= 2 ? 5 : 4, rnd)
  const b10 = randInt(1, a10 - 1, rnd)
  const a = a10 * 10 + a1
  const b = b10 * 10 + b1
  const ans = a - b
  return { mode, a, b, a10, a1, b10, b1, ans, options: makeChoiceOptions(ans, 4, 1, 11, rnd) }
}

/** 4. 小动物分饼干（平均分与余数） */
export function generateCookieDivisionQuestion(gradeNum = 2, rnd = Math.random) {
  const { grade } = parseTermContext(gradeNum)
  const divisor = randInt(2, grade >= 3 ? 5 : 4, rnd)
  const quotient = randInt(2, 5, rnd)
  const allowRemainder = rnd() < 0.7
  const remainder = allowRemainder ? randInt(1, divisor - 1, rnd) : 0
  const total = divisor * quotient + remainder
  return {
    total,
    divisor,
    quotient,
    remainder,
    qOptions: makeChoiceOptions(quotient, 4, 1, 3, rnd),
    rOptions: Array.from({ length: divisor }, (_, i) => i),
  }
}

/** 5. 切披萨玩分数（3 年级初识 -> 4 年级通分加 -> 5 年级减法与约分 -> 6 年级分小百互化） */
export function generatePizzaFractionQuestion(gradeOrTerm = 'g3_s1', rnd = Math.random) {
  const { grade } = parseTermContext(gradeOrTerm)
  let modes
  let tierLabel
  if (grade <= 3) {
    modes = ['equiv', 'compare']
    tierLabel = '三年级 · 分数初识'
  } else if (grade === 4) {
    modes = ['equiv', 'compare', 'add']
    tierLabel = '四年级 · 通分加减'
  } else if (grade === 5) {
    modes = ['add', 'sub', 'reduce']
    tierLabel = '五年级 · 异分母与约分'
  } else {
    modes = ['sub', 'reduce', 'convert']
    tierLabel = '六年级 · 分小百互化'
  }
  const mode = pickOne(modes, rnd)

  if (mode === 'equiv') {
    const bases = grade >= 4
      ? [
          { n: 1, d: 2, targets: [4, 6, 8, 12] },
          { n: 1, d: 3, targets: [6, 12] },
          { n: 2, d: 3, targets: [6, 12] },
          { n: 1, d: 4, targets: [8, 12] },
          { n: 3, d: 4, targets: [8, 12] },
        ]
      : [
          { n: 1, d: 2, targets: [4, 6, 8] },
          { n: 1, d: 3, targets: [6] },
          { n: 2, d: 3, targets: [6] },
          { n: 1, d: 4, targets: [8] },
          { n: 3, d: 4, targets: [8] },
        ]
    const pick = pickOne(bases, rnd)
    const targetDen = pickOne(pick.targets, rnd)
    const targetNum = (pick.n * targetDen) / pick.d
    return {
      mode,
      tierLabel,
      left: { n: pick.n, d: pick.d },
      targetDen,
      targetNum,
      cutChoices: grade >= 4 ? [2, 4, 6, 8, 12] : [2, 4, 6, 8],
    }
  }
  if (mode === 'compare') {
    const pairs = [
      [{ n: 1, d: 2 }, { n: 2, d: 4 }],
      [{ n: 2, d: 3 }, { n: 3, d: 6 }],
      [{ n: 3, d: 4 }, { n: 5, d: 8 }],
      [{ n: 1, d: 3 }, { n: 1, d: 2 }],
      [{ n: 2, d: 5 }, { n: 3, d: 5 }],
      [{ n: 3, d: 8 }, { n: 1, d: 2 }],
      [{ n: 4, d: 6 }, { n: 2, d: 3 }],
    ]
    const [a, b] = pickOne(pairs, rnd)
    const lv = a.n * b.d
    const rv = b.n * a.d
    const sign = lv > rv ? '>' : lv < rv ? '<' : '='
    return { mode, tierLabel, left: a, right: b, sign }
  }
  if (mode === 'add') {
    const presets = [
      { a: { n: 1, d: 4 }, b: { n: 1, d: 2 }, commonD: 4 },
      { a: { n: 1, d: 4 }, b: { n: 2, d: 4 }, commonD: 4 },
      { a: { n: 1, d: 3 }, b: { n: 1, d: 6 }, commonD: 6 },
      { a: { n: 1, d: 2 }, b: { n: 1, d: 6 }, commonD: 6 },
      { a: { n: 1, d: 8 }, b: { n: 2, d: 4 }, commonD: 8 },
      { a: { n: 3, d: 8 }, b: { n: 1, d: 4 }, commonD: 8 },
      ...(grade >= 5 ? [{ a: { n: 1, d: 3 }, b: { n: 1, d: 4 }, commonD: 12 }, { a: { n: 1, d: 6 }, b: { n: 1, d: 4 }, commonD: 12 }] : []),
    ]
    const p = pickOne(presets, rnd)
    const sumNum = (p.a.n * p.commonD) / p.a.d + (p.b.n * p.commonD) / p.b.d
    const g = gcd(sumNum, p.commonD)
    const answerStr = `${sumNum}/${p.commonD}`
    const opts = new Set([answerStr])
    for (const c of [`${Math.max(1, sumNum - 1)}/${p.commonD}`, `${Math.min(p.commonD, sumNum + 1)}/${p.commonD}`, `${sumNum}/${p.commonD * 2}`, `${Math.max(1, sumNum - 2)}/${p.commonD}`]) {
      if (opts.size < 4) opts.add(c)
    }
    return {
      mode,
      tierLabel,
      left: p.a,
      right: p.b,
      commonD: p.commonD,
      sumNum,
      reduced: { n: sumNum / g, d: p.commonD / g },
      options: [...opts].sort(() => rnd() - 0.5),
    }
  }
  if (mode === 'sub') {
    const presets = [
      { a: { n: 3, d: 4 }, b: { n: 1, d: 2 }, commonD: 4 },
      { a: { n: 5, d: 6 }, b: { n: 1, d: 3 }, commonD: 6 },
      { a: { n: 7, d: 8 }, b: { n: 1, d: 4 }, commonD: 8 },
      { a: { n: 2, d: 3 }, b: { n: 1, d: 6 }, commonD: 6 },
      { a: { n: 5, d: 6 }, b: { n: 1, d: 4 }, commonD: 12 },
      { a: { n: 3, d: 4 }, b: { n: 1, d: 3 }, commonD: 12 },
    ]
    const p = pickOne(presets, rnd)
    const diffNum = (p.a.n * p.commonD) / p.a.d - (p.b.n * p.commonD) / p.b.d
    const g = gcd(diffNum, p.commonD)
    const answerStr = `${diffNum}/${p.commonD}`
    const opts = new Set([answerStr])
    for (const c of [`${diffNum + 1}/${p.commonD}`, `${Math.max(1, diffNum - 1)}/${p.commonD}`, `${diffNum + 2}/${p.commonD}`, `${diffNum}/${p.commonD * 2}`]) {
      if (opts.size < 4 && c !== answerStr) opts.add(c)
    }
    return {
      mode,
      tierLabel,
      left: p.a,
      right: p.b,
      commonD: p.commonD,
      diffNum,
      reduced: { n: diffNum / g, d: p.commonD / g },
      options: [...opts].sort(() => rnd() - 0.5),
    }
  }
  if (mode === 'reduce') {
    const pairs = [
      { n: 6, d: 8, rn: 3, rd: 4 },
      { n: 4, d: 8, rn: 1, rd: 2 },
      { n: 9, d: 12, rn: 3, rd: 4 },
      { n: 8, d: 12, rn: 2, rd: 3 },
      { n: 6, d: 12, rn: 1, rd: 2 },
      { n: 4, d: 6, rn: 2, rd: 3 },
      { n: 6, d: 9, rn: 2, rd: 3 },
    ]
    const p = pickOne(pairs, rnd)
    const ansStr = `${p.rn}/${p.rd}`
    const opts = new Set([ansStr])
    for (const c of ['1/2', '1/3', '2/3', '1/4', '3/4', '2/5', '3/5']) {
      if (opts.size < 4) opts.add(c)
    }
    return {
      mode,
      tierLabel,
      left: { n: p.n, d: p.d },
      reduced: { n: p.rn, d: p.rd },
      ansStr,
      options: [...opts].sort(() => rnd() - 0.5),
    }
  }
  // mode === 'convert'（六年级分小百互化）
  const table = [
    { n: 1, d: 2, pct: 50, dec: 0.5 },
    { n: 1, d: 4, pct: 25, dec: 0.25 },
    { n: 3, d: 4, pct: 75, dec: 0.75 },
    { n: 1, d: 5, pct: 20, dec: 0.2 },
    { n: 2, d: 5, pct: 40, dec: 0.4 },
    { n: 3, d: 5, pct: 60, dec: 0.6 },
    { n: 4, d: 5, pct: 80, dec: 0.8 },
    { n: 1, d: 8, pct: 12.5, dec: 0.125 },
    { n: 3, d: 8, pct: 37.5, dec: 0.375 },
    { n: 5, d: 8, pct: 62.5, dec: 0.625 },
    { n: 7, d: 8, pct: 87.5, dec: 0.875 },
  ]
  const pick = pickOne(table, rnd)
  const askPct = rnd() < 0.5
  const ansStr = askPct ? `${pick.pct}%` : String(pick.dec)
  const opts = new Set([ansStr])
  while (opts.size < 4) {
    const other = pickOne(table, rnd)
    opts.add(askPct ? `${other.pct}%` : String(other.dec))
  }
  return {
    mode: 'convert',
    tierLabel,
    left: { n: pick.n, d: pick.d },
    pct: pick.pct,
    dec: pick.dec,
    askPct,
    ansStr,
    options: [...opts].sort(() => rnd() - 0.5),
  }
}

/** 6. 图形割补实验室（4 年级基础 -> 5 年级小数与 L 形组合 -> 6 年级圆与圆环） */
export function generateGeometryCutQuestion(gradeOrTerm = 'g4_s1', rnd = Math.random) {
  const { grade } = parseTermContext(gradeOrTerm)
  let shapes
  let tierLabel
  if (grade <= 4) {
    shapes = ['parallelogram', 'triangle', 'trapezoid']
    tierLabel = '四年级 · 基础割补'
  } else if (grade === 5) {
    shapes = ['parallelogram', 'triangle', 'trapezoid', 'composite']
    tierLabel = '五年级 · 小数与组合'
  } else {
    shapes = ['circle', 'ring', 'composite']
    tierLabel = '六年级 · 圆与圆环'
  }
  const shape = pickOne(shapes, rnd)

  if (shape === 'circle') {
    const r = pickOne([2, 3, 4, 5, 6, 8, 10], rnd)
    const area = roundDec(3.14 * r * r, 2)
    return {
      shape: 'circle',
      tierLabel,
      r,
      area,
      formula: 'S = πr² (π≈3.14)',
      options: makeDecimalChoiceOptions(area, 4, 3.14, 3.14, rnd),
    }
  }
  if (shape === 'ring') {
    const outerR = randInt(4, 8, rnd)
    const innerR = randInt(2, outerR - 2, rnd)
    const area = roundDec(3.14 * (outerR * outerR - innerR * innerR), 2)
    return {
      shape: 'ring',
      tierLabel,
      outerR,
      innerR,
      area,
      formula: 'S = π(R² - r²)',
      options: makeDecimalChoiceOptions(area, 4, 3.14, 3.14, rnd),
    }
  }
  if (shape === 'composite') {
    const W = randInt(8, 14, rnd)
    const H = randInt(6, 10, rnd)
    const w = randInt(2, Math.floor(W / 2) - 1, rnd)
    const h = randInt(2, Math.floor(H / 2) - 1, rnd)
    const area = W * H - w * h
    return {
      shape: 'composite',
      tierLabel,
      W,
      H,
      w,
      h,
      area,
      formula: 'S = W×H - w×h',
      options: makeChoiceOptions(area, 4, 8, 10, rnd),
    }
  }

  const useDec = grade === 5 && rnd() < 0.5
  if (shape === 'parallelogram') {
    const base = useDec ? randInt(12, 24, rnd) / 2 : randInt(6, 14, rnd)
    const height = useDec ? randInt(2, 5, rnd) * 2 : randInt(4, 10, rnd)
    const area = roundDec(base * height, 2)
    return {
      shape,
      tierLabel,
      base,
      height,
      area,
      formula: 'S = a × h',
      options: Number.isInteger(area) ? makeChoiceOptions(area, 4, 6, 8, rnd) : makeDecimalChoiceOptions(area, 4, 0.5, 1, rnd),
    }
  }
  if (shape === 'triangle') {
    const base = useDec ? randInt(12, 24, rnd) / 2 : randInt(3, 7, rnd) * 2
    const height = useDec ? randInt(2, 5, rnd) * 2 : randInt(4, 10, rnd)
    const area = roundDec((base * height) / 2, 2)
    return {
      shape,
      tierLabel,
      base,
      height,
      area,
      formula: 'S = a × h ÷ 2',
      options: Number.isInteger(area) ? makeChoiceOptions(area, 4, 4, 8, rnd) : makeDecimalChoiceOptions(area, 4, 0.5, 1, rnd),
    }
  }
  const topBase = randInt(3, 7, rnd)
  let bottomBase = randInt(topBase + 2, 12, rnd)
  const height = randInt(4, 8, rnd)
  if (((topBase + bottomBase) * height) % 2 !== 0) bottomBase += 1
  const area = ((topBase + bottomBase) * height) / 2
  return { shape, tierLabel, topBase, bottomBase, height, area, formula: 'S = (a + b) × h ÷ 2', options: makeChoiceOptions(area, 4, 6, 10, rnd) }
}

/** 7. 神秘礼盒方程天平（五上一步 -> 五下两步 -> 六上括号/小数 -> 六下双边/比例） */
export function generateEquationQuestion(gradeOrTerm = 'g5_s1', rnd = Math.random) {
  const { termId, grade } = parseTermContext(gradeOrTerm)

  if (termId === 'g5_s1' || grade < 5) {
    const type = pickOne(['add', 'sub', 'mul'], rnd)
    const tierLabel = '五上 · 一步方程'
    if (type === 'add') {
      const x = randInt(3, 18, rnd)
      const b = randInt(2, 12, rnd)
      const c = x + b
      return { type, tierLabel, k: 1, b, c, x, equation: `x + ${b} = ${c}`, checkText: `${x} + ${b} = ${c}`, stepsHint: `两边同时减 ${b}`, options: makeChoiceOptions(x, 4, 1, 5, rnd) }
    }
    if (type === 'sub') {
      const x = randInt(6, 18, rnd)
      const b = randInt(2, Math.min(9, x - 2), rnd)
      const c = x - b
      return { type, tierLabel, k: 1, b: -b, c, x, equation: `x - ${b} = ${c}`, checkText: `${x} - ${b} = ${c}`, stepsHint: `两边同时加 ${b}`, options: makeChoiceOptions(x, 4, 1, 5, rnd) }
    }
    const k = randInt(2, 6, rnd)
    const x = randInt(3, 12, rnd)
    const c = k * x
    return { type, tierLabel, k, b: 0, c, x, equation: `${k}x = ${c}`, checkText: `${k}×${x} = ${c}`, stepsHint: `两边同时除以 ${k}`, options: makeChoiceOptions(x, 4, 1, 4, rnd) }
  }

  if (termId === 'g5_s2') {
    const type = pickOne(['two_step_add', 'two_step_sub'], rnd)
    const tierLabel = '五下 · 两步方程'
    const k = randInt(2, 6, rnd)
    const x = randInt(2, 12, rnd)
    const b = randInt(2, 15, rnd)
    if (type === 'two_step_add') {
      const c = k * x + b
      return { type, tierLabel, k, b, c, x, equation: `${k}x + ${b} = ${c}`, checkText: `${k}×${x} + ${b} = ${c}`, stepsHint: `先两边减 ${b}，再除以 ${k}`, options: makeChoiceOptions(x, 4, 1, 5, rnd) }
    }
    const c = k * x - b
    if (c <= 0) {
      const c2 = k * x + b
      return { type: 'two_step_add', tierLabel, k, b, c: c2, x, equation: `${k}x + ${b} = ${c2}`, checkText: `${k}×${x} + ${b} = ${c2}`, stepsHint: `先两边减 ${b}，再除以 ${k}`, options: makeChoiceOptions(x, 4, 1, 5, rnd) }
    }
    return { type, tierLabel, k, b: -b, c, x, equation: `${k}x - ${b} = ${c}`, checkText: `${k}×${x} - ${b} = ${c}`, stepsHint: `先两边加 ${b}，再除以 ${k}`, options: makeChoiceOptions(x, 4, 1, 5, rnd) }
  }

  if (termId === 'g6_s1') {
    const type = pickOne(['paren', 'decimal_two_step'], rnd)
    const tierLabel = '六上 · 括号与小数'
    if (type === 'paren') {
      const a = randInt(2, 5, rnd)
      const b = randInt(2, 8, rnd)
      const x = randInt(2, 10, rnd)
      const c = a * (x + b)
      return {
        type,
        tierLabel,
        a,
        k: 1,
        b,
        c,
        innerTarget: x + b,
        x,
        equation: `${a}(x + ${b}) = ${c}`,
        checkText: `${a}×(${x}+${b}) = ${c}`,
        stepsHint: `先两边同时除以 ${a} 拆开箱子，再减 ${b}`,
        options: makeChoiceOptions(x, 4, 1, 4, rnd),
      }
    }
    const k = pickOne([0.5, 1.5, 2.5], rnd)
    const x = pickOne([2, 3, 4, 5, 6, 8, 2.5, 3.5, 4.5], rnd)
    const b = pickOne([1, 1.5, 2, 2.5, 3, 3.5, 4], rnd)
    const c = roundDec(k * x + b, 2)
    return {
      type,
      tierLabel,
      k,
      b,
      c,
      x,
      equation: `${k}x + ${b} = ${c}`,
      checkText: `${k}×${x} + ${b} = ${c}`,
      stepsHint: `先两边减 ${b}，再除以 ${k}`,
      options: Number.isInteger(x) ? makeChoiceOptions(x, 4, 1, 4, rnd) : makeDecimalChoiceOptions(x, 4, 0.5, 0.5, rnd),
    }
  }

  // g6_s2：双边方程与比例方程
  const type = pickOne(['both_sides', 'proportion'], rnd)
  const tierLabel = '六下 · 双边与比例'
  if (type === 'both_sides') {
    const cCoef = randInt(1, 3, rnd)
    const diff = randInt(1, 3, rnd)
    const aCoef = cCoef + diff
    const x = randInt(2, 10, rnd)
    const bConst = randInt(2, 8, rnd)
    const dConst = bConst + diff * x
    return {
      type,
      tierLabel,
      a: aCoef,
      cCoef,
      dConst,
      k: diff,
      b: bConst,
      c: dConst,
      x,
      equation: `${aCoef}x + ${bConst} = ${cCoef === 1 ? 'x' : `${cCoef}x`} + ${dConst}`,
      checkText: `${aCoef}×${x}+${bConst} = ${cCoef}×${x}+${dConst}`,
      stepsHint: `先两边同时拿走 ${cCoef}x，再减 ${bConst}，最后除以 ${diff}`,
      options: makeChoiceOptions(x, 4, 1, 4, rnd),
    }
  }
  const propCases = [
    { a: 4, b: 3, c: 2 },
    { a: 6, b: 5, c: 3 },
    { a: 8, b: 3, c: 4 },
    { a: 9, b: 4, c: 6 },
    { a: 10, b: 3, c: 5 },
    { a: 12, b: 5, c: 6 },
    { a: 6, b: 8, c: 4 },
    { a: 15, b: 2, c: 5 },
  ]
  const p = pickOne(propCases, rnd)
  const product = p.a * p.b
  const x = product / p.c
  return {
    type,
    tierLabel,
    a: p.a,
    propB: p.b,
    propC: p.c,
    k: p.c,
    b: 0,
    c: product,
    x,
    equation: `x : ${p.a} = ${p.b} : ${p.c}`,
    checkText: `${x}:${p.a} = ${p.b}:${p.c}（交叉相乘 ${p.c}x = ${product}）`,
    stepsHint: `内项积 = 外项积：${p.c}x = ${p.a}×${p.b} = ${product}，再除以 ${p.c}`,
    options: makeChoiceOptions(x, 4, 1, 5, rnd),
  }
}

/** 8. 小数点搬家实验室（g4_s1 ~ g5_s2） */
export function generateDecimalShiftQuestion(gradeOrTerm = 'g4_s2', rnd = Math.random) {
  const { grade } = parseTermContext(gradeOrTerm)
  const allowMulDec = grade >= 5 && rnd() < 0.4
  if (allowMulDec) {
    const pairs = [
      [0.4, 0.3], [1.2, 0.5], [2.5, 0.4], [0.6, 0.5], [1.5, 0.4], [0.8, 0.2], [0.7, 0.3], [1.5, 0.2],
    ]
    const [f1, f2] = pickOne(pairs, rnd)
    const intProd = Math.round(f1 * 10) * Math.round(f2 * 10)
    const answer = roundDec(f1 * f2, 3)
    return {
      mode: 'mul_decimal',
      tierLabel: '五年级 · 小数乘法移位',
      base: intProd,
      factorA: f1,
      factorB: f2,
      opLabel: '÷100',
      shiftSteps: -2,
      answer,
      answerStr: String(answer),
      formula: `${f1} × ${f2} = ${intProd} ÷ 100 = ${answer}`,
      options: makeDecimalChoiceOptions(answer, 4, 0.1, 0.01, rnd),
    }
  }
  const bases = [3.6, 0.45, 12.8, 7.05, 2.4, 0.8, 6.25, 15.3]
  const ops = [
    { label: '×10', steps: 1 },
    { label: '×100', steps: 2 },
    { label: '×1000', steps: 3 },
    { label: '÷10', steps: -1 },
    { label: '÷100', steps: -2 },
  ]
  let base = pickOne(bases, rnd)
  let op = pickOne(ops, rnd)
  let answer = roundDec(base * (10 ** op.steps), 4)
  if (answer > 9999 || answer < 0.001) {
    base = 3.6
    op = { label: '×10', steps: 1 }
    answer = 36
  }
  const opts = new Set([answer])
  for (const s of [-2, -1, 1, 2]) {
    if (opts.size >= 4) break
    const cand = roundDec(base * (10 ** (op.steps + s)), 4)
    if (cand >= 0.001 && cand <= 99999 && cand !== answer) opts.add(cand)
  }
  let extra = 1
  while (opts.size < 4) {
    opts.add(roundDec(answer + extra, 3))
    extra++
  }
  return {
    mode: 'shift',
    tierLabel: grade <= 4 ? '四年级 · 数位移位' : '五年级 · 数位移位',
    base,
    opLabel: op.label,
    shiftSteps: op.steps,
    answer,
    answerStr: String(answer),
    formula: `${base} ${op.label} = ${answer}`,
    options: [...opts].sort((a, b) => a - b),
  }
}

/** 9. 分数乘除网格实验室（g5_s2 ~ g6_s2） */
export function generateFractionAreaQuestion(gradeOrTerm = 'g6_s1', rnd = Math.random) {
  const { grade } = parseTermContext(gradeOrTerm)
  const modes = grade >= 6 ? ['mul', 'div_int', 'div_frac'] : ['mul']
  const mode = pickOne(modes, rnd)

  if (mode === 'mul') {
    const cases = [
      { a: { n: 2, d: 3 }, b: { n: 3, d: 4 } },
      { a: { n: 1, d: 2 }, b: { n: 2, d: 3 } },
      { a: { n: 3, d: 4 }, b: { n: 1, d: 3 } },
      { a: { n: 2, d: 5 }, b: { n: 1, d: 2 } },
      { a: { n: 3, d: 5 }, b: { n: 2, d: 3 } },
      { a: { n: 1, d: 2 }, b: { n: 3, d: 4 } },
      { a: { n: 2, d: 3 }, b: { n: 3, d: 5 } },
      { a: { n: 1, d: 3 }, b: { n: 3, d: 4 } },
    ]
    const pick = pickOne(cases, rnd)
    const rawN = pick.a.n * pick.b.n
    const rawD = pick.a.d * pick.b.d
    const g = gcd(rawN, rawD)
    const ansN = rawN / g
    const ansD = rawD / g
    const ansStr = `${ansN}/${ansD}`
    const opts = new Set([ansStr])
    for (const c of ['1/2', '1/3', '1/4', '2/5', '3/8', '1/5', '3/4', '2/3']) {
      if (opts.size < 4) opts.add(c)
    }
    return {
      mode: 'mul',
      tierLabel: grade <= 5 ? '五下 · 分数乘法网格' : '六年级 · 分数乘法网格',
      a: pick.a,
      b: pick.b,
      rawN,
      rawD,
      rawStr: `${rawN}/${rawD}`,
      ansStr,
      ansVal: rawN / rawD,
      formula: `${pick.a.n}/${pick.a.d} × ${pick.b.n}/${pick.b.d} = ${rawN}/${rawD} = ${ansStr}`,
      options: [...opts].sort(() => rnd() - 0.5),
    }
  }

  if (mode === 'div_int') {
    const cases = [
      { a: { n: 4, d: 5 }, b: 2, ansN: 2, ansD: 5 },
      { a: { n: 2, d: 3 }, b: 2, ansN: 1, ansD: 3 },
      { a: { n: 3, d: 4 }, b: 3, ansN: 1, ansD: 4 },
      { a: { n: 6, d: 7 }, b: 2, ansN: 3, ansD: 7 },
      { a: { n: 4, d: 6 }, b: 2, ansN: 1, ansD: 3 },
      { a: { n: 3, d: 5 }, b: 3, ansN: 1, ansD: 5 },
    ]
    const p = pickOne(cases, rnd)
    const ansStr = `${p.ansN}/${p.ansD}`
    const opts = new Set([ansStr])
    for (const c of ['1/2', '1/3', '1/4', '1/5', '2/5', '3/5', '3/7', '2/3']) {
      if (opts.size < 4) opts.add(c)
    }
    return {
      mode: 'div_int',
      tierLabel: '六年级 · 分数除以整数',
      a: p.a,
      b: p.b,
      rawStr: `${p.a.n}/${p.a.d * p.b}`,
      ansStr,
      ansVal: p.ansN / p.ansD,
      formula: `${p.a.n}/${p.a.d} ÷ ${p.b} = ${ansStr}`,
      options: [...opts].sort(() => rnd() - 0.5),
    }
  }

  // div_frac 包含除（商为正整数）
  const cases = [
    { a: { n: 3, d: 4 }, b: { n: 1, d: 4 }, q: 3 },
    { a: { n: 2, d: 3 }, b: { n: 1, d: 6 }, q: 4 },
    { a: { n: 1, d: 2 }, b: { n: 1, d: 6 }, q: 3 },
    { a: { n: 4, d: 5 }, b: { n: 1, d: 5 }, q: 4 },
    { a: { n: 3, d: 4 }, b: { n: 1, d: 8 }, q: 6 },
    { a: { n: 1, d: 2 }, b: { n: 1, d: 4 }, q: 2 },
  ]
  const p = pickOne(cases, rnd)
  const opts = makeChoiceOptions(p.q, 4, 1, 3, rnd).map(String)
  return {
    mode: 'div_frac',
    tierLabel: '六年级 · 分数包含除',
    a: p.a,
    b: p.b,
    rawStr: String(p.q),
    ansStr: String(p.q),
    ansVal: p.q,
    formula: `${p.a.n}/${p.a.d} ÷ ${p.b.n}/${p.b.d} = ${p.q}`,
    options: opts,
  }
}

/** 10. 立体展开与体积实验室（g5_s2 ~ g6_s2） */
export function generateSolidVolumeQuestion(gradeOrTerm = 'g5_s2', rnd = Math.random) {
  const { termId } = parseTermContext(gradeOrTerm)
  const shape = termId === 'g6_s2' && rnd() < 0.45 ? 'cylinder' : pickOne(['cuboid', 'cube'], rnd)
  const mode = rnd() < 0.5 ? 'surface' : 'volume'

  if (shape === 'cylinder') {
    const r = pickOne([2, 3, 4, 5], rnd)
    const h = pickOne([3, 4, 5, 6, 8], rnd)
    if (mode === 'volume') {
      const baseArea = roundDec(3.14 * r * r, 2)
      const answer = roundDec(baseArea * h, 2)
      return {
        shape,
        mode,
        tierLabel: '六下 · 圆柱体积',
        dims: { r, h, baseArea },
        answer,
        unit: 'cm³',
        formula: `V = πr²h = ${baseArea} × ${h} = ${answer}`,
        options: makeDecimalChoiceOptions(answer, 4, 3.14, 3.14, rnd),
      }
    }
    const baseArea = roundDec(3.14 * r * r, 2)
    const sideArea = roundDec(2 * 3.14 * r * h, 2)
    const answer = roundDec(2 * baseArea + sideArea, 2)
    return {
      shape,
      mode,
      tierLabel: '六下 · 圆柱表面积',
      dims: { r, h, baseArea, sideArea },
      answer,
      unit: 'cm²',
      formula: `S = 2πr² + 2πrh = ${answer}`,
      options: makeDecimalChoiceOptions(answer, 4, 6.28, 6.28, rnd),
    }
  }

  if (shape === 'cube') {
    const a = randInt(2, 6, rnd)
    if (mode === 'volume') {
      const answer = a * a * a
      return {
        shape,
        mode,
        tierLabel: '五下 · 正方体体积',
        dims: { l: a, w: a, h: a },
        answer,
        unit: 'cm³',
        formula: `V = a³ = ${a}×${a}×${a} = ${answer}`,
        options: makeChoiceOptions(answer, 4, 4, 12, rnd),
      }
    }
    const answer = 6 * a * a
    return {
      shape,
      mode,
      tierLabel: '五下 · 正方体表面积',
      dims: { l: a, w: a, h: a },
      answer,
      unit: 'cm²',
      formula: `S = 6a² = 6×${a}×${a} = ${answer}`,
      options: makeChoiceOptions(answer, 4, 12, 16, rnd),
    }
  }

  const l = randInt(3, 8, rnd)
  const w = randInt(2, 6, rnd)
  const h = randInt(2, 5, rnd)
  if (mode === 'volume') {
    const answer = l * w * h
    return {
      shape,
      mode,
      tierLabel: '五下 · 长方体体积',
      dims: { l, w, h },
      answer,
      unit: 'cm³',
      formula: `V = l×w×h = ${l}×${w}×${h} = ${answer}`,
      options: makeChoiceOptions(answer, 4, 6, 15, rnd),
    }
  }
  const answer = 2 * (l * w + l * h + w * h)
  return {
    shape,
    mode,
    tierLabel: '五下 · 长方体表面积',
    dims: { l, w, h },
    answer,
    unit: 'cm²',
    formula: `S = 2(lw+lh+wh) = ${answer}`,
    options: makeChoiceOptions(answer, 4, 16, 16, rnd),
  }
}

/** 11. 百分数与比例尺实验室（g6_s1 ~ g6_s2） */
export function generatePercentRatioQuestion(gradeOrTerm = 'g6_s1', rnd = Math.random) {
  const { termId } = parseTermContext(gradeOrTerm)
  const modes = termId === 'g6_s2' ? ['scale_map', 'discount'] : ['discount', 'reverse_percent']
  const mode = pickOne(modes, rnd)

  if (mode === 'scale_map') {
    const scaleDen = pickOne([50000, 100000, 200000, 500000], rnd)
    const mapCm = randInt(2, 8, rnd)
    const actualKm = roundDec((mapCm * scaleDen) / 100000, 2)
    const askActual = rnd() < 0.7
    if (askActual) {
      return {
        mode,
        tierLabel: '六下 · 比例尺求实际距离',
        scenarioTitle: `地图比例尺 1 : ${scaleDen.toLocaleString()}，量得 A→B 图上距离 ${mapCm} cm`,
        given: { scaleDen, mapCm, actualKm, askActual: true },
        answer: actualKm,
        unit: 'km',
        formula: `${mapCm} × ${scaleDen} ÷ 100000 = ${actualKm} km`,
        options: Number.isInteger(actualKm) ? makeChoiceOptions(actualKm, 4, 1, 5, rnd) : makeDecimalChoiceOptions(actualKm, 4, 0.5, 0.5, rnd),
      }
    }
    return {
      mode,
      tierLabel: '六下 · 比例尺求图上距离',
      scenarioTitle: `比例尺 1 : ${scaleDen.toLocaleString()}，实际距离 ${actualKm} km，图上应画几厘米？`,
      given: { scaleDen, mapCm, actualKm, askActual: false },
      answer: mapCm,
      unit: 'cm',
      formula: `${actualKm} × 100000 ÷ ${scaleDen} = ${mapCm} cm`,
      options: makeChoiceOptions(mapCm, 4, 1, 4, rnd),
    }
  }

  if (mode === 'reverse_percent') {
    const originals = [100, 200, 240, 300, 400, 500]
    const discounts = [50, 75, 80, 85, 90]
    const orig = pickOne(originals, rnd)
    const pct = pickOne(discounts, rnd)
    const salePrice = roundDec((orig * pct) / 100, 2)
    if (!Number.isInteger(salePrice)) {
      return {
        mode: 'discount',
        tierLabel: '六上 · 百分数折扣',
        scenarioTitle: `书包原价 200 元，打八折后现价多少元？`,
        given: { orig: 200, pct: 80, salePrice: 160, saved: 40 },
        answer: 160,
        unit: '元',
        formula: '200 × 80% = 160 元',
        options: makeChoiceOptions(160, 4, 40, 30, rnd),
      }
    }
    return {
      mode,
      tierLabel: '六上 · 已知现价求原价',
      scenarioTitle: `一件外套打 ${pct}% 出售，现价 ${salePrice} 元，原价是多少元？`,
      given: { orig, pct, salePrice, saved: orig - salePrice },
      answer: orig,
      unit: '元',
      formula: `${salePrice} ÷ ${pct}% = ${orig} 元`,
      options: makeChoiceOptions(orig, 4, 80, 60, rnd),
    }
  }

  // discount
  const orig = pickOne([100, 120, 160, 200, 240, 300, 400], rnd)
  const pct = pickOne([50, 75, 80, 85, 90], rnd)
  const salePrice = roundDec((orig * pct) / 100, 2)
  const saved = roundDec(orig - salePrice, 2)
  const askSaved = rnd() < 0.3
  const answer = askSaved ? saved : salePrice
  return {
    mode: 'discount',
    tierLabel: '六上 · 百分数折扣',
    scenarioTitle: `商品原价 ${orig} 元，打 ${pct}% 出售，${askSaved ? '便宜了多少元？' : '现价是多少元？'}`,
    given: { orig, pct, salePrice, saved, askSaved },
    answer,
    unit: '元',
    formula: askSaved ? `${orig} × (1 - ${pct}%) = ${saved} 元` : `${orig} × ${pct}% = ${salePrice} 元`,
    options: Number.isInteger(answer) ? makeChoiceOptions(answer, 4, 10, 25, rnd) : makeDecimalChoiceOptions(answer, 4, 5, 5, rnd),
  }
}
