// =========================================================================
// 一年级数学（人教版上册）平板交互试卷：生成器、校验器与判分引擎（纯 JS）
// - 按知识主题/单元解耦，支持专项练习与期中/期末综合模拟卷
// - 所有算式经过防超纲校验（无负数、中间结果不越界、被减数 >= 减数）
// - 3D 积木矩阵严格遵守重力规则（上层下方必有支撑）
// - 加法交换律等等价解法通过 validSets 全量兼容，避免误判
// =========================================================================

export const PAPER_UNITS = [
  { id: 'u1', unit: 1, icon: '🍎', title: '准备课', desc: '数一数、比多少、画一画', color: 'rose' },
  { id: 'u2', unit: 2, icon: '🧸', title: '位置', desc: '上下前后、左右站位', color: 'amber' },
  { id: 'u3', unit: 3, icon: '✋', title: '1~5的认识', desc: '比大小、第几、分与合、看图列式', color: 'emerald' },
  { id: 'u4', unit: 4, icon: '🧊', title: '认识图形', desc: '立体图形分类、3D 积木计数', color: 'cyan' },
  { id: 'u5', unit: 5, icon: '🚩', title: '6~10加减法', desc: '连加连减、划掉减法、凑十连线', color: 'sky' },
  { id: 'u6', unit: 6, icon: '🧮', title: '11~20认识', desc: '计数器拨珠、数的组成、排队之间', color: 'indigo' },
  { id: 'u7', unit: 7, icon: '⏰', title: '认识钟表', desc: '整时、快几时、刚过、再过1小时', color: 'violet' },
  { id: 'u8', unit: 8, icon: '💡', title: '20以内进位加', desc: '凑十法分步填空、图文应用题', color: 'orange' },
]

export const PAPER_MODES = [
  { id: 'midterm', icon: '📘', title: '期中模拟卷', desc: '覆盖第 1~5 单元（10 题）', units: [1, 2, 3, 4, 5], count: 10 },
  { id: 'final', icon: '🏆', title: '期末模拟卷', desc: '覆盖第 1~8 单元（16 题）', units: [1, 2, 3, 4, 5, 6, 7, 8], count: 16 },
]

const ASSETS = [
  { id: 'apple', name: '苹果', unit: '个' },
  { id: 'peach', name: '桃子', unit: '个' },
  { id: 'duck', name: '小鸭', unit: '只' },
  { id: 'pencil', name: '铅笔', unit: '支' },
  { id: 'star', name: '星星', unit: '颗' },
  { id: 'ball', name: '篮球', unit: '个' },
]

const ANIMALS = [
  { id: 'cat', name: '小猫', emoji: '🐱' },
  { id: 'dog', name: '小狗', emoji: '🐶' },
  { id: 'rabbit', name: '小兔', emoji: '🐰' },
  { id: 'duck', name: '小鸭', emoji: '🦆' },
  { id: 'panda', name: '熊猫', emoji: '🐼' },
  { id: 'bird', name: '小鸟', emoji: '🐦' },
  { id: 'bear', name: '小熊', emoji: '🐻' },
  { id: 'fox', name: '狐狸', emoji: '🦊' },
  { id: 'frog', name: '青蛙', emoji: '🐸' },
]

const SHAPE_DEFS = [
  { id: 'cuboid', name: '长方体' },
  { id: 'cube', name: '正方体' },
  { id: 'cylinder', name: '圆柱' },
  { id: 'ball', name: '球' },
]

function randInt(min, max, rng = Math.random) {
  return min + Math.floor(rng() * (max - min + 1))
}

function pick(arr, rng = Math.random) {
  return arr[randInt(0, arr.length - 1, rng)]
}

function shuffle(arr, rng = Math.random) {
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

function uniqueId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

// =========================================================================
// 校验工具（可供单元测试与生成器内部共同调用）
// =========================================================================

/** 校验连加连减/加减混合步骤是否全程在 [min, max] 内（无负数、不超纲） */
export function isValidStepSequence(start, steps, min = 0, max = 20) {
  if (start < min || start > max) return false
  let cur = start
  for (const s of steps) {
    if (s.op === '+') cur += s.n
    else if (s.op === '-') cur -= s.n
    else return false
    if (cur < min || cur > max) return false
  }
  return true
}

/** 校验 3D 积木矩阵是否遵守重力规则（上层下方必须有支撑） */
export function isValidCubeGrid(grid) {
  if (!Array.isArray(grid) || !grid.length) return false
  const height = grid.length
  const rows = grid[0].length
  const cols = grid[0][0].length
  for (let z = 0; z < height; z++) {
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const v = grid[z]?.[y]?.[x]
        if (v !== 0 && v !== 1) return false
        if (v === 1 && z > 0 && grid[z - 1]?.[y]?.[x] !== 1) return false
      }
    }
  }
  return true
}

export function sumCubeGrid(grid) {
  let total = 0
  for (const layer of grid) {
    for (const row of layer) {
      for (const cell of row) total += cell ? 1 : 0
    }
  }
  return total
}

/** 检查是否存在至少 1 块被上层压住的底层积木 */
export function hasHiddenBaseCube(grid) {
  if (!Array.isArray(grid) || grid.length < 2) return false
  for (let z = 1; z < grid.length; z++) {
    for (let y = 0; y < grid[z].length; y++) {
      for (let x = 0; x < grid[z][y].length; x++) {
        if (grid[z][y][x] === 1 && grid[z - 1]?.[y]?.[x] === 1) return true
      }
    }
  }
  return false
}

/** 规范化比较答案槽位数组（含全角符号替换与小数/负数数值等价归一化） */
function normalizeToken(val) {
  let s = String(val ?? '').trim()
  if (s === '＞') return '>'
  if (s === '＜') return '<'
  if (s === '＝') return '='
  if (s === '＋') return '+'
  if (s === '－' || s === '−') return '-'
  s = s.replaceAll('－', '-').replaceAll('−', '-').replaceAll('＋', '+').replaceAll('。', '.')
  if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s)) {
    const n = Number(s)
    if (Number.isFinite(n)) return Object.is(n, -0) || n === 0 ? '0' : String(n)
  }
  return s
}

// =========================================================================
// 各单元题目生成器
// =========================================================================

// U1: 数一数选数
function genU1CountMatch(rng) {
  const asset = pick(ASSETS, rng)
  const count = randInt(3, 10, rng)
  const opts = new Set([count])
  while (opts.size < 4) {
    const cand = Math.max(1, Math.min(10, count + randInt(-3, 3, rng)))
    opts.add(cand)
  }
  const options = shuffle([...opts], rng).map((n) => ({ value: String(n), label: `${n}` }))
  return {
    id: uniqueId('u1_cnt'),
    unit: 1,
    type: 'count_match',
    score: 10,
    title: `数一数，图里有多少个${asset.name}？`,
    ttsText: `数一数，图里有多少${asset.unit}${asset.name}？`,
    visual: {
      component: 'BraceEquationSVG',
      props: {
        asset: asset.id,
        mode: 'count_only',
        leftCount: count,
        rightCount: 0,
        bracePosition: 'none',
      },
    },
    interaction: {
      kind: 'choice',
      options,
    },
    answer: {
      validSets: [[String(count)]],
    },
    explanation: `按顺序一个一个地数，一共有 ${count} ${asset.unit}${asset.name}。`,
  }
}

// U1: 画一画（按要求添/减图形）
function genU1DrawCount(rng) {
  const shape = rng() > 0.5 ? 'circle' : 'triangle'
  const shapeName = shape === 'circle' ? '○' : '△'
  const shapeRead = shape === 'circle' ? '圆圈' : '三角形'
  const baseCount = randInt(2, 6, rng)
  const more = rng() > 0.4
  const delta = randInt(1, 3, rng)
  const target = more ? baseCount + delta : Math.max(1, baseCount - delta)
  const relation = more ? `多 ${delta} 个` : `少 ${baseCount - target} 个`
  return {
    id: uniqueId('u1_draw'),
    unit: 1,
    type: 'draw_count',
    score: 10,
    title: `画一画：${shapeName} 比苹果${relation}`,
    ttsText: `看一看左边有${baseCount}个苹果，请你画${shapeRead}，要比苹果${relation}。`,
    visual: {
      component: 'CompareRowSVG',
      props: {
        topAsset: 'apple',
        topCount: baseCount,
        bottomShape: shape,
        mode: 'draw',
      },
    },
    interaction: {
      kind: 'draw_count',
      shape,
      initialCount: 1,
      min: 0,
      max: 12,
    },
    answer: {
      validSets: [[String(target)]],
    },
    explanation: `苹果有 ${baseCount} 个，${shapeRead}比苹果${relation}，所以要画 ${target} 个${shapeRead}。`,
  }
}

// U1: 一一对应比多少
function genU1CompareQty(rng) {
  const a1 = pick(ASSETS, rng)
  let a2 = pick(ASSETS, rng)
  while (a2.id === a1.id) a2 = pick(ASSETS, rng)
  const c1 = randInt(2, 7, rng)
  let c2 = randInt(2, 7, rng)
  if (rng() > 0.25 && c1 === c2) c2 = c1 < 7 ? c1 + 1 : c1 - 1
  const correct = c1 > c2 ? a1.name : c2 > c1 ? a2.name : '同样多'
  return {
    id: uniqueId('u1_cmp'),
    unit: 1,
    type: 'compare_qty',
    score: 10,
    title: '比一比，谁多谁少？',
    ttsText: `比一比，上面的${a1.name}和下面的${a2.name}，哪个多，还是同样多？`,
    visual: {
      component: 'CompareRowSVG',
      props: {
        topAsset: a1.id,
        topCount: c1,
        bottomAsset: a2.id,
        bottomCount: c2,
        mode: 'compare',
      },
    },
    interaction: {
      kind: 'choice',
      options: [
        { value: a1.name, label: `${a1.name}多` },
        { value: a2.name, label: `${a2.name}多` },
        { value: '同样多', label: '同样多' },
      ],
    },
    answer: {
      validSets: [[correct]],
    },
    explanation: `${a1.name}有 ${c1} ${a1.unit}，${a2.name}有 ${c2} ${a2.unit}，一一对应后可知：${correct === '同样多' ? '一样多' : `${correct}多`}。`,
  }
}

// U2: 2D 储物柜/动物站位（3×3，统一观察者视角）
function genU2PositionGrid(rng) {
  const items = shuffle(ANIMALS, rng).slice(0, 9)
  const grid = [
    items.slice(0, 3),
    items.slice(3, 6),
    items.slice(6, 9),
  ]
  const dirs = [
    { key: 'left', dr: 0, dc: -1, label: '左边' },
    { key: 'right', dr: 0, dc: 1, label: '右边' },
    { key: 'up', dr: -1, dc: 0, label: '上面' },
    { key: 'down', dr: 1, dc: 0, label: '下面' },
  ]
  // 选取一个中间或有邻居的基准格
  const dir = pick(dirs, rng)
  const candidates = []
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const nr = r + dir.dr
      const nc = c + dir.dc
      if (nr >= 0 && nr < 3 && nc >= 0 && nc < 3) {
        candidates.push({ r, c, nr, nc })
      }
    }
  }
  const chosen = pick(candidates, rng)
  const base = grid[chosen.r][chosen.c]
  const target = grid[chosen.nr][chosen.nc]
  const distractors = shuffle(items.filter((it) => it.id !== target.id && it.id !== base.id), rng).slice(0, 3)
  const options = shuffle([target, ...distractors], rng).map((it) => ({
    value: it.id,
    label: `${it.emoji} ${it.name}`,
  }))
  return {
    id: uniqueId('u2_pos'),
    unit: 2,
    type: 'position_grid',
    score: 10,
    title: `（按看图方向）${base.name}的${dir.label}是谁？`,
    ttsText: `按你看图的方向，找到${base.name}，它的${dir.label}住着谁？`,
    visual: {
      component: 'PositionGridSVG',
      props: { grid, highlightPos: { r: chosen.r, c: chosen.c } },
    },
    interaction: {
      kind: 'choice',
      options,
    },
    answer: {
      validSets: [[target.id]],
    },
    explanation: `先找到高亮的${base.name}（第 ${chosen.r + 1} 行第 ${chosen.c + 1} 列），它的${dir.label}是${target.name}。`,
  }
}

// U2: 1D 排队前后
function genU2QueueOrder(rng) {
  const line = shuffle(ANIMALS, rng)
  const idx = randInt(1, 2, rng)
  const askFront = rng() > 0.5
  const target = askFront ? line[idx - 1] : line[idx + 1]
  return {
    id: uniqueId('u2_q'),
    unit: 2,
    type: 'queue_order',
    score: 10,
    title: `队伍从左往右排，${line[idx].name}的${askFront ? '前面' : '后面'}是谁？`,
    ttsText: `小动物们从左往右排成一队，最左边是第一，${line[idx].name}的${askFront ? '前面' : '后面'}是谁？`,
    visual: {
      component: 'QueueStripSVG',
      props: {
        mode: 'order',
        line,
        highlightIdx: idx,
      },
    },
    interaction: {
      kind: 'choice',
      options: line.map((it) => ({ value: it.id, label: `${it.emoji} ${it.name}` })),
    },
    answer: {
      validSets: [[target.id]],
    },
    explanation: `最左边是队伍前面，所以${line[idx].name}的${askFront ? '前面' : '后面'}是${target.name}。`,
  }
}

// U3: 0~5 比大小（> < =）
function genU3CompareNum(rng) {
  const a = randInt(0, 5, rng)
  const b = randInt(0, 5, rng)
  const sym = a > b ? '>' : a < b ? '<' : '='
  return {
    id: uniqueId('u3_cmp'),
    unit: 3,
    type: 'compare_num',
    score: 10,
    title: '比大小，填入 >、< 或 =',
    ttsText: `比一比，${a}和${b}谁大谁小？请在中间填大于、小于或等于。`,
    visual: null,
    interaction: {
      kind: 'slots',
      keyboardType: 'compare',
      slots: [
        { id: 'n1', slotType: 'number', fixedValue: String(a) },
        { id: 'op', slotType: 'operator' },
        { id: 'n2', slotType: 'number', fixedValue: String(b) },
      ],
    },
    answer: {
      validSets: [[String(a), sym, String(b)]],
    },
    explanation: a === b ? `${a} 和 ${b} 一样大，填 = 。` : `${a} ${a > b ? '大于' : '小于'} ${b}，填 ${sym} 。`,
  }
}

// U3: 几和第几（涂一涂）
function genU3Ordinal(rng) {
  const total = 5
  const pos = randInt(1, total, rng)
  const fromLeft = rng() > 0.35
  return {
    id: uniqueId('u3_ord'),
    unit: 3,
    type: 'paint_ordinal',
    score: 10,
    title: `从${fromLeft ? '左' : '右'}边数，把第 ${pos} 颗星星涂上颜色`,
    ttsText: `请你从${fromLeft ? '左' : '右'}边开始数，点一点第${pos}颗星星，把它涂上颜色。`,
    visual: null,
    interaction: {
      kind: 'paint_ordinal',
      asset: 'star',
      count: total,
      direction: fromLeft ? 'left' : 'right',
      maxSelect: 1,
    },
    answer: {
      validSets: [[String(fromLeft ? pos - 1 : total - pos)]],
    },
    explanation: `从${fromLeft ? '左' : '右'}边往${fromLeft ? '右' : '左'}边数：第 1、第 2……第 ${pos} 颗只有一个，点中它就好啦！`,
  }
}

// U3: 0~5 分与合（三节点 NumberBondSVG）
function genU3NumberBond(rng) {
  const whole = randInt(2, 5, rng)
  const left = randInt(1, whole - 1, rng)
  const right = whole - left
  const blankPos = pick(['whole', 'left', 'right'], rng)
  const answer = blankPos === 'whole' ? whole : blankPos === 'left' ? left : right
  return {
    id: uniqueId('u3_bond'),
    unit: 3,
    type: 'number_bond',
    score: 10,
    title: '分与合，填出空缺的数',
    ttsText:
      blankPos === 'whole'
        ? `${left}和${right}合起来是几？`
        : `${whole}可以分成${blankPos === 'left' ? `几和${right}` : `${left}和几`}？`,
    visual: {
      component: 'NumberBondSVG',
      props: {
        variant: 'tri',
        whole,
        left,
        right,
        blankPos,
      },
    },
    interaction: {
      kind: 'slots',
      keyboardType: 'digits',
      slots: [{ id: 's1', slotType: 'number' }],
    },
    answer: {
      validSets: [[String(answer)]],
    },
    explanation: `${whole} 可以分成 ${left} 和 ${right}，${left} 和 ${right} 合起来是 ${whole}。`,
  }
}

// U3/U5: 大括号看图列式
function genBraceEquation(rng, unit = 3) {
  const asset = pick(ASSETS, rng)
  const maxSum = unit === 3 ? 5 : 10
  const mode = unit === 3 ? (rng() > 0.35 ? 'add_total' : 'sub_cross') : pick(['add_total', 'sub_part', 'sub_cross'], rng)
  const total = randInt(unit === 3 ? 2 : 5, maxSum, rng)
  const leftCount = randInt(1, total - 1, rng)
  const rightCount = total - leftCount

  if (mode === 'add_total') {
    return {
      id: uniqueId(`u${unit}_brace_add`),
      unit,
      type: 'equation_fill',
      score: 10,
      title: '看图列式计算',
      ttsText: `看图列式计算，左边有${leftCount}${asset.unit}${asset.name}，右边有${rightCount}${asset.unit}${asset.name}，合起来一共有多少${asset.unit}？`,
      visual: {
        component: 'BraceEquationSVG',
        props: {
          asset: asset.id,
          mode: 'add_total',
          leftCount,
          rightCount,
          bracePosition: 'bottom',
          totalLabel: `?${asset.unit}`,
        },
      },
      interaction: {
        kind: 'slots',
        keyboardType: 'math_full',
        slots: [
          { id: 's1', slotType: 'number' },
          { id: 's2', slotType: 'operator' },
          { id: 's3', slotType: 'number' },
          { id: 's4', slotType: 'equals', fixedValue: '=' },
          { id: 's5', slotType: 'number' },
        ],
        unitSuffix: asset.unit,
      },
      answer: {
        validSets: [
          [String(leftCount), '+', String(rightCount), '=', String(total)],
          [String(rightCount), '+', String(leftCount), '=', String(total)],
        ],
      },
      explanation: `大括号在下面表示求总数，把两部分合起来用加法：${leftCount} + ${rightCount} = ${total}（${asset.unit}）。`,
    }
  }

  if (mode === 'sub_part') {
    return {
      id: uniqueId(`u${unit}_brace_part`),
      unit,
      type: 'equation_fill',
      score: 10,
      title: '看图列式计算（求部分）',
      ttsText: `一共有${total}${asset.unit}${asset.name}，左边有${leftCount}${asset.unit}，右边篮子里有几${asset.unit}？`,
      visual: {
        component: 'BraceEquationSVG',
        props: {
          asset: asset.id,
          mode: 'sub_part',
          leftCount,
          rightCount,
          bracePosition: 'bottom',
          totalLabel: `${total}${asset.unit}`,
          rightLabel: `?${asset.unit}`,
        },
      },
      interaction: {
        kind: 'slots',
        keyboardType: 'math_full',
        slots: [
          { id: 's1', slotType: 'number' },
          { id: 's2', slotType: 'operator' },
          { id: 's3', slotType: 'number' },
          { id: 's4', slotType: 'equals', fixedValue: '=' },
          { id: 's5', slotType: 'number' },
        ],
        unitSuffix: asset.unit,
      },
      answer: {
        validSets: [[String(total), '-', String(leftCount), '=', String(rightCount)]],
      },
      explanation: `知道总数是 ${total}，去掉左边的 ${leftCount}，求右边部分用减法：${total} - ${leftCount} = ${rightCount}（${asset.unit}）。`,
    }
  }

  // sub_cross 划掉减法
  return {
    id: uniqueId(`u${unit}_brace_cross`),
    unit,
    type: 'equation_fill',
    score: 10,
    title: '看图列式计算（划掉表示去掉）',
    ttsText: `原来有${total}${asset.unit}${asset.name}，划掉了${rightCount}${asset.unit}，还剩几${asset.unit}？`,
    visual: {
      component: 'BraceEquationSVG',
      props: {
        asset: asset.id,
        mode: 'sub_cross',
        leftCount,
        rightCount,
        bracePosition: 'none',
      },
    },
    interaction: {
      kind: 'slots',
      keyboardType: 'math_full',
      slots: [
        { id: 's1', slotType: 'number' },
        { id: 's2', slotType: 'operator' },
        { id: 's3', slotType: 'number' },
        { id: 's4', slotType: 'equals', fixedValue: '=' },
        { id: 's5', slotType: 'number' },
      ],
      unitSuffix: asset.unit,
    },
    answer: {
      validSets: [[String(total), '-', String(rightCount), '=', String(leftCount)]],
    },
    explanation: `原来一共有 ${total} ${asset.unit}，斜线划掉 ${rightCount} ${asset.unit}表示去掉，用减法：${total} - ${rightCount} = ${leftCount}（${asset.unit}）。`,
  }
}

// U4: 立体图形分类计数
function genU4ShapeClassify(rng) {
  const counts = {
    cuboid: randInt(1, 3, rng),
    cube: randInt(1, 3, rng),
    cylinder: randInt(1, 3, rng),
    ball: randInt(1, 3, rng),
  }
  const shapes = shuffle(
    SHAPE_DEFS.flatMap((s) => Array.from({ length: counts[s.id] }, () => s.id)),
    rng,
  )
  const target = pick(SHAPE_DEFS, rng)
  const ans = counts[target.id]
  return {
    id: uniqueId('u4_shape'),
    unit: 4,
    type: 'shape_classify',
    score: 10,
    title: `数一数，图中有几个${target.name}？`,
    ttsText: `看一看这些积木图形，数一数一共有几个${target.name}？`,
    visual: {
      component: 'ShapeGroupSVG',
      props: { shapes },
    },
    interaction: {
      kind: 'choice',
      options: [1, 2, 3, 4].map((n) => ({ value: String(n), label: `${n} 个` })),
    },
    answer: {
      validSets: [[String(ans)]],
    },
    explanation: `仔细辨认形状，图中的${target.name}一共有 ${ans} 个。`,
  }
}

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

// U6: 排队之间问题（公式 b - a - 1）
function genU6BetweenQueue(rng) {
  const a = randInt(2, 6, rng)
  const gap = randInt(2, 5, rng)
  const b = a + gap + 1
  return {
    id: uniqueId('u6_between'),
    unit: 6,
    type: 'between_queue',
    score: 10,
    title: `排队时，小美排第 ${a}，小明排第 ${b}，他们之间有几人？`,
    ttsText: `小朋友们排队，小美排第${a}，小明排第${b}，不算他们两个人，他们之间有几人？`,
    visual: {
      component: 'QueueStripSVG',
      props: {
        mode: 'between',
        startPos: a,
        endPos: b,
      },
    },
    interaction: {
      kind: 'slots',
      keyboardType: 'digits',
      slots: [{ id: 's1', slotType: 'number' }],
      unitSuffix: '人',
    },
    answer: {
      validSets: [[String(gap)]],
    },
    explanation: `“之间”不包括小美和小明本人：从第 ${a} 数到第 ${b}，中间有 ${gap} 个小圆点（${b} - ${a} - 1 = ${gap}）。`,
  }
}

// U7: 认钟表（整时 / 快几时了 / 几时刚过）
function genU7ClockRead(rng) {
  const hour = randInt(1, 11, rng)
  const kind = pick(['exact', 'almost', 'past'], rng)
  let minute = 0
  let label = `${hour}时`
  let explain = `分针指向 12，时针指向 ${hour}，是 ${hour} 时。`
  if (kind === 'almost') {
    minute = 55
    label = `快${hour}时了`
    const showHour = hour === 1 ? 12 : hour - 1
    explain = `分针快走到 12（在 11 附近），时针快到 ${hour}，所以是“快 ${hour} 时了”。`
    return buildClockRead(showHour, minute, label, explain, hour, rng)
  }
  if (kind === 'past') {
    minute = 5
    label = `${hour}时刚过`
    explain = `分针刚走过 12（在 1 附近），时针刚过 ${hour}，所以是“${hour} 时刚过”。`
  }
  return buildClockRead(hour, minute, label, explain, hour, rng)
}

function buildClockRead(hour, minute, correctLabel, explain, targetHour, rng) {
  const alt = targetHour === 12 ? 1 : targetHour + 1
  const rawOpts = [
    `${targetHour}时`,
    `快${targetHour}时了`,
    `${targetHour}时刚过`,
    `${alt}时`,
  ]
  const options = shuffle([...new Set(rawOpts)], rng).map((s) => ({ value: s, label: s }))
  return {
    id: uniqueId('u7_clk'),
    unit: 7,
    type: 'clock_read',
    score: 10,
    title: '看钟面，现在是什么时间？',
    ttsText: '看一看钟表上的时针和分针，现在是什么时间？',
    visual: {
      component: 'ClockSVG',
      props: { hour, minute },
    },
    interaction: {
      kind: 'choice',
      options,
    },
    answer: {
      validSets: [[correctLabel]],
    },
    explanation: explain,
  }
}

// U7: 再过 1 小时 / 1 小时前（含 12+1 -> 1 与 1-1 -> 12 循环）
function genU7ClockCalc(rng) {
  const hour = randInt(1, 12, rng)
  const isPlus = rng() > 0.3
  const ans = isPlus ? (hour % 12) + 1 : hour === 1 ? 12 : hour - 1
  return {
    id: uniqueId('u7_clk_calc'),
    unit: 7,
    type: 'clock_calc',
    score: 10,
    title: `${isPlus ? '再过 1 小时' : '1 小时前'}是几时？`,
    ttsText: `现在钟面上是${hour}时，${isPlus ? '再过1小时' : '1小时前'}是几时？`,
    visual: {
      component: 'ClockSVG',
      props: { hour, minute: 0 },
    },
    interaction: {
      kind: 'slots',
      keyboardType: 'digits',
      slots: [{ id: 's1', slotType: 'number' }],
      unitSuffix: '时',
    },
    answer: {
      validSets: [[String(ans)]],
    },
    explanation: `现在是 ${hour} 时，${isPlus ? '往后走 1 格' : '往前走 1 格'}（12 时再过 1 小时是 1 时），所以是 ${ans} 时。`,
  }
}

// U7: 认钟表连线
function genU7ClockMatch(rng) {
  const hours = shuffle([2, 4, 6, 8, 9, 10, 11], rng).slice(0, 3)
  const pairs = hours.map((h) => ({
    key: `clk_${h}`,
    hour: h,
    label: `${h}:00`,
  }))
  return {
    id: uniqueId('u7_match'),
    unit: 7,
    type: 'match_pairs',
    score: 10,
    title: '连一连：把钟面和对应的时间连起来',
    ttsText: '点左边的小钟表，再点右边对应的时间，把它们连起来。',
    visual: null,
    interaction: {
      kind: 'match_pairs',
      leftItems: pairs.map((p) => ({ id: p.key, label: `${p.hour}时钟`, clock: { hour: p.hour, minute: 0 } })),
      rightItems: shuffle(pairs.map((p) => ({ id: p.key, label: p.label })), rng),
    },
    answer: {
      validSets: [pairs.map((p) => `${p.key}:${p.key}`)],
    },
    explanation: pairs.map((p) => `时针指 ${p.hour}、分针指 12 是 ${p.label}`).join('；') + '。',
  }
}

// U8: 凑十法五节点分步填空（默认“拆小数、凑大数”）
function genU8MakeTen(rng) {
  const x = randInt(5, 9, rng)
  const y = randInt(11 - x, 9, rng)
  const a = Math.max(x, y)
  const b = Math.min(x, y)
  const need = 10 - a
  const rest = b - need
  const sum = a + b
  return {
    id: uniqueId('u8_m10'),
    unit: 8,
    type: 'make_ten',
    score: 10,
    title: `用“凑十法”算一算：${a} + ${b} = ?`,
    ttsText: `用凑十法算一算${a}加${b}，把${b}分成几和几，凑成十再相加？`,
    visual: {
      component: 'NumberBondSVG',
      props: {
        variant: 'make10',
        a,
        b,
        need,
        rest,
        sum,
      },
    },
    interaction: {
      kind: 'slots',
      keyboardType: 'digits',
      slots: [
        { id: 'need', slotType: 'number', placeholder: '拆' },
        { id: 'rest', slotType: 'number', placeholder: '剩' },
        { id: 'sum', slotType: 'number', placeholder: '得' },
      ],
      slotLabels: [`先把 ${b} 拆出`, '还剩下', `${a} + ${b} =`],
    },
    answer: {
      validSets: [[String(need), String(rest), String(sum)]],
    },
    explanation: `想 ${a} 加 ${need} 等于 10，所以把 ${b} 分成 ${need} 和 ${rest}；10 + ${rest} = ${sum}。`,
  }
}

// U8: 图文应用题（20以内进位加）
function genU8WordProblem(rng) {
  const asset = pick(ASSETS, rng)
  const a = randInt(6, 9, rng)
  const b = randInt(11 - a, 9, rng)
  const sum = a + b
  return {
    id: uniqueId('u8_wp'),
    unit: 8,
    type: 'word_problem',
    score: 10,
    title: `原来有 ${a} ${asset.unit}${asset.name}，又拿来 ${b} ${asset.unit}，现在一共有多少${asset.unit}？`,
    ttsText: `原来有${a}${asset.unit}${asset.name}，又拿来${b}${asset.unit}，现在一共有多少${asset.unit}？请你列算式。`,
    visual: {
      component: 'BraceEquationSVG',
      props: {
        asset: asset.id,
        mode: 'add_total',
        leftCount: a,
        rightCount: b,
        bracePosition: 'bottom',
        totalLabel: `?${asset.unit}`,
      },
    },
    interaction: {
      kind: 'slots',
      keyboardType: 'math_full',
      slots: [
        { id: 's1', slotType: 'number' },
        { id: 's2', slotType: 'operator' },
        { id: 's3', slotType: 'number' },
        { id: 's4', slotType: 'equals', fixedValue: '=' },
        { id: 's5', slotType: 'number' },
      ],
      unitSuffix: asset.unit,
    },
    answer: {
      validSets: [
        [String(a), '+', String(b), '=', String(sum)],
        [String(b), '+', String(a), '=', String(sum)],
      ],
    },
    explanation: `把原来的 ${a} 和又拿来的 ${b} 合起来，用加法：${a} + ${b} = ${sum}（${asset.unit}）。`,
  }
}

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
export function generatePaper(modeId, rng = Math.random) {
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

export function gradeQuestion(question, userVal) {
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

export function formatPaperStarRating(ratio) {
  if (ratio >= 0.9) return 3
  if (ratio >= 0.75) return 2
  if (ratio >= 0.4) return 1
  return 0
}

/** 格式化学生作答用于解析页对比展示 */
export function formatUserAnswer(question, userVal) {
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
export function formatCorrectAnswer(question) {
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
export function toWrongQuestionEntry(q) {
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
