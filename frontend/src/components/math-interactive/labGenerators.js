// =========================================================================
// 7 大新互动算理实验室纯题目生成器（无 Vue 依赖，供组件与 QA 门禁复用）
// =========================================================================

function randInt(min, max, rnd = Math.random) {
  return min + Math.floor(rnd() * (max - min + 1))
}

function makeChoiceOptions(ans, count = 4, minVal = 0, maxSpread = 5, rnd = Math.random) {
  const set = new Set([ans])
  let guard = 0
  while (set.size < count && guard++ < 60) {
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

/** 1. 彩珠分合机（5–10 以内分与合） */
export function generateNumberBondQuestion(gradeNum = 1, rnd = Math.random) {
  const total = randInt(5, gradeNum >= 2 ? 10 : 10, rnd)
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
  const high = Number(gradeNum) >= 2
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
  const mode = rnd() < 0.5 ? 'add' : 'sub'
  if (mode === 'add') {
    const a1 = randInt(4, 9, rnd)
    const b1 = randInt(10 - a1, 9, rnd)
    const a10 = randInt(1, gradeNum >= 2 ? 4 : 3, rnd)
    const b10 = randInt(1, 3, rnd)
    const a = a10 * 10 + a1
    const b = b10 * 10 + b1
    const ans = a + b
    return { mode, a, b, a10, a1, b10, b1, ans, options: makeChoiceOptions(ans, 4, 10, 11, rnd) }
  }
  const a1 = randInt(0, 6, rnd)
  const b1 = randInt(a1 + 1, 9, rnd)
  const a10 = randInt(2, gradeNum >= 2 ? 5 : 4, rnd)
  const b10 = randInt(1, a10 - 1, rnd)
  const a = a10 * 10 + a1
  const b = b10 * 10 + b1
  const ans = a - b
  return { mode, a, b, a10, a1, b10, b1, ans, options: makeChoiceOptions(ans, 4, 1, 11, rnd) }
}

/** 4. 小动物分饼干（平均分与余数，保证余数 < 除数且总块数便于平板点选） */
export function generateCookieDivisionQuestion(gradeNum = 2, rnd = Math.random) {
  const divisor = randInt(2, Number(gradeNum) >= 3 ? 5 : 4, rnd)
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

/** 5. 切披萨玩分数（等值分数 / 比大小 / 拼盘加法） */
export function generatePizzaFractionQuestion(gradeNum = 3, rnd = Math.random) {
  const modes = Number(gradeNum) >= 4 ? ['equiv', 'compare', 'add'] : ['equiv', 'compare']
  const mode = modes[randInt(0, modes.length - 1, rnd)]
  if (mode === 'equiv') {
    const bases = [
      { n: 1, d: 2, targets: [4, 6, 8] },
      { n: 1, d: 3, targets: [6] },
      { n: 2, d: 3, targets: [6] },
      { n: 1, d: 4, targets: [8] },
      { n: 3, d: 4, targets: [8] },
    ]
    const pick = bases[randInt(0, bases.length - 1, rnd)]
    const targetDen = pick.targets[randInt(0, pick.targets.length - 1, rnd)]
    const targetNum = (pick.n * targetDen) / pick.d
    return {
      mode,
      left: { n: pick.n, d: pick.d },
      targetDen,
      targetNum,
      cutChoices: [2, 4, 6, 8],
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
    const [a, b] = pairs[randInt(0, pairs.length - 1, rnd)]
    const lv = a.n * b.d
    const rv = b.n * a.d
    const sign = lv > rv ? '>' : lv < rv ? '<' : '='
    return { mode, left: a, right: b, sign }
  }
  // 异分母/同分母直观加法，保证和 <= 1 且通分分母 <= 8
  const presets = [
    { a: { n: 1, d: 4 }, b: { n: 1, d: 2 }, commonD: 4 },
    { a: { n: 1, d: 4 }, b: { n: 2, d: 4 }, commonD: 4 },
    { a: { n: 1, d: 3 }, b: { n: 1, d: 6 }, commonD: 6 },
    { a: { n: 1, d: 2 }, b: { n: 1, d: 6 }, commonD: 6 },
    { a: { n: 1, d: 8 }, b: { n: 2, d: 4 }, commonD: 8 },
    { a: { n: 3, d: 8 }, b: { n: 1, d: 4 }, commonD: 8 },
  ]
  const p = presets[randInt(0, presets.length - 1, rnd)]
  const sumNum = (p.a.n * p.commonD) / p.a.d + (p.b.n * p.commonD) / p.b.d
  const g = gcd(sumNum, p.commonD)
  return {
    mode,
    left: p.a,
    right: p.b,
    commonD: p.commonD,
    sumNum,
    reduced: { n: sumNum / g, d: p.commonD / g },
    options: [
      `${sumNum}/${p.commonD}`,
      `${Math.max(1, sumNum - 1)}/${p.commonD}`,
      `${Math.min(p.commonD, sumNum + 1)}/${p.commonD}`,
      `${sumNum}/${p.commonD * 2}`,
    ].filter((v, i, arr) => arr.indexOf(v) === i),
  }
}

/** 6. 图形割补实验室（平行四边形 / 三角形 / 梯形面积推导） */
export function generateGeometryCutQuestion(gradeNum = 4, rnd = Math.random) {
  const shapes = Number(gradeNum) >= 5 ? ['parallelogram', 'triangle', 'trapezoid'] : ['parallelogram', 'triangle', 'trapezoid']
  const shape = shapes[randInt(0, shapes.length - 1, rnd)]
  if (shape === 'parallelogram') {
    const base = randInt(4, 9, rnd)
    const height = randInt(3, 6, rnd)
    const area = base * height
    return { shape, base, height, area, formula: 'S = a × h', options: makeChoiceOptions(area, 4, 6, 8, rnd) }
  }
  if (shape === 'triangle') {
    const base = randInt(2, 5, rnd) * 2
    const height = randInt(3, 7, rnd)
    const area = (base * height) / 2
    return { shape, base, height, area, formula: 'S = a × h ÷ 2', options: makeChoiceOptions(area, 4, 4, 8, rnd) }
  }
  const topBase = randInt(2, 5, rnd)
  let bottomBase = randInt(topBase + 2, 9, rnd)
  let height = randInt(2, 6, rnd)
  if (((topBase + bottomBase) * height) % 2 !== 0) bottomBase += 1
  const area = ((topBase + bottomBase) * height) / 2
  return { shape, topBase, bottomBase, height, area, formula: 'S = (a + b) × h ÷ 2', options: makeChoiceOptions(area, 4, 6, 10, rnd) }
}

/** 7. 神秘礼盒方程天平（保证正整数解） */
export function generateEquationQuestion(gradeNum = 5, rnd = Math.random) {
  const types = Number(gradeNum) >= 6 ? ['add', 'mul', 'two_step'] : ['add', 'mul', 'two_step']
  const type = types[randInt(0, types.length - 1, rnd)]
  if (type === 'add') {
    const x = randInt(2, 12, rnd)
    const b = randInt(2, 7, rnd)
    const c = x + b
    return { type, k: 1, b, c, x, equation: `x + ${b} = ${c}`, options: makeChoiceOptions(x, 4, 1, 4, rnd) }
  }
  if (type === 'mul') {
    const k = randInt(2, 4, rnd)
    const x = randInt(2, 6, rnd)
    const c = k * x
    return { type, k, b: 0, c, x, equation: `${k}x = ${c}`, options: makeChoiceOptions(x, 4, 1, 4, rnd) }
  }
  const k = randInt(2, 3, rnd)
  const x = randInt(2, 5, rnd)
  const b = randInt(1, 5, rnd)
  const c = k * x + b
  return { type, k, b, c, x, equation: `${k}x + ${b} = ${c}`, options: makeChoiceOptions(x, 4, 1, 4, rnd) }
}
