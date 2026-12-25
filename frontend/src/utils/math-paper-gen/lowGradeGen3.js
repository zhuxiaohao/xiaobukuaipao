// 一年级上册数学试卷题目生成器
import { ASSETS, ANIMALS, SHAPE_DEFS, randInt, pick, shuffle, uniqueId, normalizeToken, isValidStepSequence, isValidCubeGrid, sumCubeGrid, hasHiddenBaseCube } from './sharedHelpers.js'


// U4: 3D 等轴测积木计数（严格重力校验 + 4~9 块 + 至少 1 块被压住的底层块）
function genU4IsometricCubes(rng) {
  const size = 2
  const maxH = 2
  let grid = null
  for (let tries = 0; tries < 50; tries++) {
    const g = Array.from({ length: maxH }, () =>
      Array.from({ length: size }, () => Array.from({ length: size }, () => 0)),
    )
    // 随机填充底层 3~4 块
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        g[0][y][x] = 1
      }
    }
    if (rng() > 0.35) g[0][1][1] = 0 // 前角偶尔留空，增加立体变化
    // 上层在有支撑处放置 1~3 块，确保有被压住的底层积木
    const supportCoords = []
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (g[0][y][x] === 1) supportCoords.push([y, x])
      }
    }
    const upperCount = randInt(1, Math.min(3, supportCoords.length), rng)
    for (const [y, x] of shuffle(supportCoords, rng).slice(0, upperCount)) {
      g[1][y][x] = 1
    }
    const total = sumCubeGrid(g)
    if (total >= 4 && total <= 9 && isValidCubeGrid(g) && hasHiddenBaseCube(g)) {
      grid = g
      break
    }
  }
  if (!grid) {
    grid = [
      [
        [1, 1],
        [1, 0],
      ],
      [
        [1, 0],
        [0, 0],
      ],
    ]
  }
  const ans = sumCubeGrid(grid)
  const l1 = grid[0].flat().reduce((a, b) => a + b, 0)
  const l2 = grid[1].flat().reduce((a, b) => a + b, 0)
  return {
    id: uniqueId('u4_cube3d'),
    unit: 4,
    type: 'isometric_cubes',
    score: 10,
    title: '数一数，一共有几个小正方体？',
    ttsText: '仔细观察积木，别忘了下面被挡住的小正方体，一共有几个？',
    visual: {
      component: 'IsometricCubesSVG',
      props: { grid },
    },
    interaction: {
      kind: 'slots',
      keyboardType: 'digits',
      slots: [{ id: 's1', slotType: 'number' }],
      unitSuffix: '个',
    },
    answer: {
      validSets: [[String(ans)]],
    },
    explanation: `分层来数最不容易漏：第 1 层（底层）有 ${l1} 个，第 2 层有 ${l2} 个，合起来一共 ${ans} 个。`,
  }
}

// U5: 6~10 口算 / 填未知数
function genU5Equation(rng) {
  const sum = randInt(6, 10, rng)
  const a = randInt(1, sum - 1, rng)
  const b = sum - a
  const fillUnknown = rng() > 0.45
  if (fillUnknown) {
    return {
      id: uniqueId('u5_eq'),
      unit: 5,
      type: 'equation_fill',
      score: 10,
      title: '填一填，括号里是几？',
      ttsText: `${a}加几等于${sum}？`,
      visual: null,
      interaction: {
        kind: 'slots',
        keyboardType: 'digits',
        slots: [
          { id: 's1', slotType: 'number', fixedValue: String(a) },
          { id: 's2', slotType: 'operator', fixedValue: '+' },
          { id: 's3', slotType: 'number' },
          { id: 's4', slotType: 'equals', fixedValue: '=' },
          { id: 's5', slotType: 'number', fixedValue: String(sum) },
        ],
      },
      answer: {
        validSets: [[String(a), '+', String(b), '=', String(sum)]],
      },
      explanation: `想 ${sum} 可以分成 ${a} 和几：${a} + ${b} = ${sum}。`,
    }
  }
  return {
    id: uniqueId('u5_sub'),
    unit: 5,
    type: 'equation_fill',
    score: 10,
    title: '算一算，填出得数',
    ttsText: `${sum}减${a}等于几？`,
    visual: null,
    interaction: {
      kind: 'slots',
      keyboardType: 'digits',
      slots: [
        { id: 's1', slotType: 'number', fixedValue: String(sum) },
        { id: 's2', slotType: 'operator', fixedValue: '-' },
        { id: 's3', slotType: 'number', fixedValue: String(a) },
        { id: 's4', slotType: 'equals', fixedValue: '=' },
        { id: 's5', slotType: 'number' },
      ],
    },
    answer: {
      validSets: [[String(sum), '-', String(a), '=', String(b)]],
    },
    explanation: `因为 ${a} + ${b} = ${sum}，所以 ${sum} - ${a} = ${b}。`,
  }
}

// U5: 连加连减 / 加减混合夺旗接力（全程 0~10）
function genU5ChainCalc(rng) {
  let start = 0
  let steps = []
  let attempts = 0
  while (attempts < 40) {
    attempts++
    start = randInt(2, 9, rng)
    const op1 = pick(['+', '-'], rng)
    const n1 = randInt(1, 4, rng)
    const op2 = pick(['+', '-'], rng)
    const n2 = randInt(1, 4, rng)
    steps = [
      { op: op1, n: n1 },
      { op: op2, n: n2 },
    ]
    if (isValidStepSequence(start, steps, 0, 10)) break
  }
  const mid = steps[0].op === '+' ? start + steps[0].n : start - steps[0].n
  const end = steps[1].op === '+' ? mid + steps[1].n : mid - steps[1].n
  const expr = `${start} ${steps[0].op} ${steps[0].n} ${steps[1].op} ${steps[1].n}`
  return {
    id: uniqueId('u5_chain'),
    unit: 5,
    type: 'chain_calc',
    score: 10,
    title: '夺旗接力算一算',
    ttsText: `从左往右一步一步算：${start}${steps[0].op === '+' ? '加' : '减'}${steps[0].n}，再${steps[1].op === '+' ? '加' : '减'}${steps[1].n}，等于几？`,
    visual: null,
    interaction: {
      kind: 'slots',
      keyboardType: 'digits',
      slots: [
        { id: 's1', slotType: 'number', fixedValue: String(start) },
        { id: 'op1', slotType: 'operator', fixedValue: steps[0].op },
        { id: 's2', slotType: 'number', fixedValue: String(steps[0].n) },
        { id: 'op2', slotType: 'operator', fixedValue: steps[1].op },
        { id: 's3', slotType: 'number', fixedValue: String(steps[1].n) },
        { id: 'eq', slotType: 'equals', fixedValue: '=' },
        { id: 'ans', slotType: 'number' },
      ],
    },
    answer: {
      validSets: [[String(start), steps[0].op, String(steps[0].n), steps[1].op, String(steps[1].n), '=', String(end)]],
    },
    explanation: `按从左到右的顺序计算：先算 ${start} ${steps[0].op} ${steps[0].n} = ${mid}，再算 ${mid} ${steps[1].op} ${steps[1].n} = ${end}。`,
    meta: { expr, mid, end },
  }
}

// U5: 找朋友（凑 10 连线）
function genU5MatchPairs(rng) {
  const leftNums = shuffle([1, 2, 3, 4, 6, 7, 8, 9], rng).slice(0, 3)
  const pairs = leftNums.map((n) => ({
    key: `p_${n}`,
    leftLabel: `${n}`,
    rightLabel: `${10 - n}`,
  }))
  const rightItems = shuffle(
    pairs.map((p) => ({ id: p.key, label: p.rightLabel })),
    rng,
  )
  return {
    id: uniqueId('u5_match'),
    unit: 5,
    type: 'match_pairs',
    score: 10,
    title: '找朋友连线：把合起来是 10 的数连在一起',
    ttsText: '找朋友，点左边一个数，再点右边一个数，把合起来等于10的两个好朋友连在一起。',
    visual: null,
    interaction: {
      kind: 'match_pairs',
      leftItems: pairs.map((p) => ({ id: p.key, label: p.leftLabel })),
      rightItems,
    },
    answer: {
      validSets: [pairs.map((p) => `${p.key}:${p.key}`)],
    },
    explanation: pairs.map((p) => `${p.leftLabel} + ${p.rightLabel} = 10`).join('；') + '。',
  }
}

// U6: 计数器看图写数 / 交互拨珠
function genU6Counter(rng) {
  const tens = rng() > 0.2 ? 1 : 2
  const ones = tens === 2 ? 0 : randInt(1, 9, rng)
  const num = tens * 10 + ones
  const isBuild = rng() > 0.5
  if (isBuild) {
    return {
      id: uniqueId('u6_cnt_build'),
      unit: 6,
      type: 'counter_build',
      score: 10,
      title: `在计数器上拨出 ${num}`,
      ttsText: `请你在计数器上点击十位和个位的按钮，拨出数字${num}。`,
      visual: null,
      interaction: {
        kind: 'counter_build',
        targetTens: tens,
        targetOnes: ones,
      },
      answer: {
        validSets: [[String(tens), String(ones)]],
      },
      explanation: `${num} 里面有 ${tens} 个十和 ${ones} 个一，所以十位拨 ${tens} 颗珠子，个位拨 ${ones} 颗珠子。`,
    }
  }
  return {
    id: uniqueId('u6_cnt_read'),
    unit: 6,
    type: 'counter_read',
    score: 10,
    title: '看计数器写出它表示的数',
    ttsText: `看一看计数器的十位和个位上有几颗珠子，写出它表示的数。`,
    visual: {
      component: 'CounterSVG',
      props: { tens, ones, interactive: false },
    },
    interaction: {
      kind: 'slots',
      keyboardType: 'digits',
      slots: [{ id: 's1', slotType: 'number' }],
    },
    answer: {
      validSets: [[String(num)]],
    },
    explanation: `十位有 ${tens} 颗珠子表示 ${tens * 10}，个位有 ${ones} 颗珠子表示 ${ones}，合起来是 ${num}。`,
  }
}

// U6: 数的组成（1个十和几个一）
function genU6PlaceValue(rng) {
  const ones = randInt(1, 9, rng)
  const num = 10 + ones
  return {
    id: uniqueId('u6_pv'),
    unit: 6,
    type: 'place_value',
    score: 10,
    title: `1 个十和 ${ones} 个一合起来是（  ）`,
    ttsText: `1个十和${ones}个一合起来是多少？`,
    visual: {
      component: 'CounterSVG',
      props: { tens: 1, ones, interactive: false },
    },
    interaction: {
      kind: 'slots',
      keyboardType: 'digits',
      slots: [{ id: 's1', slotType: 'number' }],
    },
    answer: {
      validSets: [[String(num)]],
    },
    explanation: `1 个十是 10，再加上 ${ones} 个一就是 ${num}。`,
  }
}


export { genU4IsometricCubes, genU5Equation, genU5ChainCalc, genU5MatchPairs, genU6Counter, genU6PlaceValue }
