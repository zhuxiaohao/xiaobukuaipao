// 数学试卷公共辅助工具与校验器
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
function isValidStepSequence(start, steps, min = 0, max = 20) {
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
function isValidCubeGrid(grid) {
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

function sumCubeGrid(grid) {
  let total = 0
  for (const layer of grid) {
    for (const row of layer) {
      for (const cell of row) total += cell ? 1 : 0
    }
  }
  return total
}

/** 检查是否存在至少 1 块被上层压住的底层积木 */
function hasHiddenBaseCube(grid) {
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

function ri(min, max, rng = Math.random) {
  return min + Math.floor(rng() * (max - min + 1))
}
function pk(arr, rng = Math.random) {
  return arr[ri(0, arr.length - 1, rng)]
}
function uid(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
}

function makeSlotQ({ termId, unit, type, title, ttsText, ans, unitSuffix = '', explanation, keyboardType = 'digits' }) {
  return {
    id: uid(`${termId}_u${unit}_${type}`),
    termId,
    unit,
    type,
    score: 10,
    title,
    ttsText: ttsText || title,
    visual: null,
    interaction: {
      kind: 'slots',
      keyboardType,
      slots: [{ id: 's1', slotType: 'number' }],
      unitSuffix,
    },
    answer: {
      validSets: [[String(ans)]],
    },
    explanation,
  }
}

function makeChoiceQ({ termId, unit, type, title, ttsText, options, correct, explanation }) {
  return {
    id: uid(`${termId}_u${unit}_${type}`),
    termId,
    unit,
    type,
    score: 10,
    title,
    ttsText: ttsText || title,
    visual: null,
    interaction: {
      kind: 'choice',
      options: options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o)),
    },
    answer: {
      validSets: [[String(correct)]],
    },
    explanation,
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

function lcm(a, b) {
  return Math.abs(a * b) / gcd(a, b)
}

function runVariant(entry, rng) {
  return Array.isArray(entry) ? pk(entry, rng)(rng) : entry(rng)
}

// =========================================================================
// 各学期单元定义与多变体原创题库（g1_s2 ~ g6_s2）
// =========================================================================

export {
  ASSETS, ANIMALS, SHAPE_DEFS, randInt, pick, shuffle, uniqueId,
  isValidStepSequence, isValidCubeGrid, sumCubeGrid, hasHiddenBaseCube, normalizeToken,
  ri, pk, uid, makeSlotQ, makeChoiceQ, gcd, lcm, runVariant,
}
