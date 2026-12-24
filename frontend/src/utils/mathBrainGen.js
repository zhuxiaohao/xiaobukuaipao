// =========================================================================
// T2-04｜小学数学课外思维拓展：10 类无限算法出题器（纯 JS，可单测）
// =========================================================================

export const BRAIN_CATEGORIES = [
  { id: 'all', icon: '🎲', label: '综合随机' },
  { id: 'pattern', icon: '🔢', label: '找规律' },
  { id: 'symbol', icon: '🍎', label: '图形代换' },
  { id: 'queue', icon: '🧍', label: '排队问题' },
  { id: 'cut', icon: '🪵', label: '间隔锯木' },
  { id: 'reverse', icon: '🔄', label: '逆向猜数' },
  { id: 'cycle', icon: '🔁', label: '周期规律' },
  { id: 'sum_diff', icon: '⚖️', label: '和差问题' },
  { id: 'multiple', icon: '✖️', label: '倍数问题' },
  { id: 'time_logic', icon: '⏰', label: '时间推算' },
  { id: 'smart_calc', icon: '⚡', label: '巧算凑整' },
]

const SPECIFIC_CATS = BRAIN_CATEGORIES.filter((c) => c.id !== 'all').map((c) => c.id)

const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5)

function makeNumOptions(ans, spread = 4) {
  const set = new Set([ans])
  let guard = 0
  while (set.size < 4 && guard++ < 60) {
    const d = randInt(-Math.max(3, spread), Math.max(3, spread))
    const cand = ans + d
    if (d !== 0 && cand >= 0) set.add(cand)
  }
  let extra = ans + 1
  while (set.size < 4) {
    if (!set.has(extra)) set.add(extra)
    extra++
  }
  return shuffle([...set])
}

function genPattern(hard) {
  if (!hard || Math.random() < 0.5) {
    const start = randInt(1, hard ? 15 : 6)
    const step = randInt(2, hard ? 8 : 4)
    const seq = [start, start + step, start + step * 2, start + step * 3]
    const ans = start + step * 4
    return {
      cat: 'pattern',
      tag: '🔢 找规律填数',
      prompt: `${seq.join(' , ')} , ( ? )`,
      answer: ans,
      options: makeNumOptions(ans, step + 2),
      explain: `观察相邻两个数，每次都加 ${step}！所以 ${seq[3]} + ${step} = ${ans}。`,
    }
  }
  const start = randInt(1, 5)
  const seq = [start, start + 1, start + 3, start + 6]
  const ans = start + 10
  return {
    cat: 'pattern',
    tag: '🔢 找规律填数',
    prompt: `${seq.join(' , ')} , ( ? )`,
    answer: ans,
    options: makeNumOptions(ans, 5),
    explain: `步长在慢慢变大：依次 +1、+2、+3，下一步要 +4，所以 ${seq[3]} + 4 = ${ans}！`,
  }
}

function genSymbol(hard) {
  const [aIcon, bIcon] = pick([['🍎', '🍌'], ['⭐', '🌙'], ['🐱', '🐶'], ['🍓', '🍊']])
  const aVal = randInt(2, hard ? 9 : 6)
  const bVal = randInt(1, hard ? 9 : 5)
  const sum1 = aVal * 2
  const sum2 = aVal + bVal
  return {
    cat: 'symbol',
    tag: '🍎 图形代换',
    prompt: `${aIcon} + ${aIcon} = ${sum1}\n${aIcon} + ${bIcon} = ${sum2}\n请问 ${bIcon} = ( ? )`,
    answer: bVal,
    options: makeNumOptions(bVal, 4),
    explain: `两个 ${aIcon} 加起来是 ${sum1}，所以一个 ${aIcon} = ${aVal}；再用 ${sum2} - ${aVal} = ${bVal}，得到 ${bIcon} = ${bVal}！`,
  }
}

function genQueue(hard) {
  if (!hard || Math.random() < 0.6) {
    const front = randInt(2, hard ? 12 : 6)
    const back = randInt(2, hard ? 12 : 6)
    const ans = front + back + 1
    return {
      cat: 'queue',
      tag: '🧍 排队问题',
      prompt: `小朋友排成一排做操。\n小明前面有 ${front} 人，后面有 ${back} 人。\n这一排一共有多少人？`,
      answer: ans,
      options: makeNumOptions(ans, 4),
      explain: `前面的 ${front} 人 + 后面的 ${back} 人 + 小明自己 1 人 = ${ans} 人！`,
    }
  }
  const fromFront = randInt(3, 12)
  const fromBack = randInt(3, 12)
  const ans = fromFront + fromBack - 1
  return {
    cat: 'queue',
    tag: '🧍 排队问题',
    prompt: `小朋友排成一队买票。\n从前往后数小红排第 ${fromFront} 个，\n从后往前数她排第 ${fromBack} 个。\n这一队共有多少人？`,
    answer: ans,
    options: makeNumOptions(ans, 4),
    explain: `小红被数了两次，要减掉重复的 1 次：${fromFront} + ${fromBack} - 1 = ${ans} 人！`,
  }
}

function genCut(hard) {
  if (Math.random() < 0.55) {
    const parts = randInt(3, hard ? 10 : 6)
    const ans = parts - 1
    return {
      cat: 'cut',
      tag: '🪵 间隔锯木',
      prompt: `把一根木头锯成 ${parts} 段，\n一共需要锯几次？`,
      answer: ans,
      options: makeNumOptions(ans, 3),
      explain: `锯 1 次分成 2 段，所以“锯的次数 = 段数 - 1”：${parts} - 1 = ${ans} 次！`,
    }
  }
  const trees = randInt(3, hard ? 10 : 6)
  const gap = hard ? randInt(2, 5) : 2
  const ans = (trees - 1) * gap
  return {
    cat: 'cut',
    tag: '🪵 植树间隔',
    prompt: `路边种了 ${trees} 棵树，\n每相邻两棵树之间隔 ${gap} 米。\n从第 1 棵到最后一棵有多远？`,
    answer: ans,
    options: makeNumOptions(ans, gap + 2),
    explain: `${trees} 棵树之间有 ${trees - 1} 个间隔，每个间隔 ${gap} 米，(${trees} - 1) × ${gap} = ${ans} 米！`,
  }
}

function genReverse(hard) {
  if (!hard) {
    const x = randInt(2, 10)
    const add = randInt(2, 8)
    const res = x + add
    return {
      cat: 'reverse',
      tag: '🔄 逆向猜数',
      prompt: `我心里想了一个数，\n把它加上 ${add} 等于 ${res}。\n我想的数是几？`,
      answer: x,
      options: makeNumOptions(x, 4),
      explain: `倒过来算就行：${res} - ${add} = ${x}。`,
    }
  }
  const x = randInt(3, 12)
  const add = randInt(2, 8)
  const sub = randInt(1, 5)
  const res = x + add - sub
  return {
    cat: 'reverse',
    tag: '🔄 逆向猜数',
    prompt: `我心里想了一个数，\n先加 ${add}，再减 ${sub}，最后等于 ${res}。\n我想的数是几？`,
    answer: x,
    options: makeNumOptions(x, 4),
    explain: `从后往前倒推：${res} + ${sub} = ${res + sub}，再 ${res + sub} - ${add} = ${x}！`,
  }
}

function genCycle(hard) {
  const palettes = [
    ['红', '黄', '蓝', '绿'],
    ['苹果', '香蕉', '橙子', '桃子'],
    ['⭐', '🌙', '☀️', '☁️'],
  ]
  const pool = pick(palettes)
  const period = hard ? 4 : 3
  const pattern = pool.slice(0, period)
  const n = randInt(period * 2 + 1, hard ? 35 : 18)
  const idx = (n - 1) % period
  const ans = pattern[idx]
  const options = shuffle([...pool])
  const rem = n % period
  return {
    cat: 'cycle',
    tag: '🔁 周期规律',
    prompt: `按「${pattern.join('、')}」的顺序循环排列，\n第 ${n} 个是什么？`,
    answer: ans,
    options,
    explain: `每 ${period} 个为一组，${n} ÷ ${period} = ${Math.floor(n / period)} 组余 ${rem}，${rem === 0 ? '正好是每组最后一个' : `是每组第 ${rem} 个`}「${ans}」！`,
  }
}

function genSumDiff(hard) {
  const small = randInt(hard ? 8 : 3, hard ? 25 : 12)
  const diff = randInt(2, hard ? 12 : 6)
  const big = small + diff
  const sum = small + big
  const askBig = Math.random() < 0.5
  const ans = askBig ? big : small
  return {
    cat: 'sum_diff',
    tag: '⚖️ 和差问题',
    prompt: `哥哥和弟弟共有 ${sum} 颗糖，\n哥哥比弟弟多 ${diff} 颗。\n请问${askBig ? '哥哥' : '弟弟'}有几颗糖？`,
    answer: ans,
    options: makeNumOptions(ans, 4),
    explain: askBig
      ? `大数 = (和 + 差) ÷ 2 = (${sum} + ${diff}) ÷ 2 = ${big} 颗！`
      : `小数 = (和 - 差) ÷ 2 = (${sum} - ${diff}) ÷ 2 = ${small} 颗！`,
  }
}

function genMultiple(hard) {
  const base = randInt(2, hard ? 10 : 6)
  const times = randInt(2, hard ? 5 : 3)
  const other = base * times
  const askTotal = Math.random() < 0.6
  const ans = askTotal ? base + other : other
  return {
    cat: 'multiple',
    tag: '✖️ 倍数问题',
    prompt: `苹果有 ${base} 个，橘子是苹果的 ${times} 倍。\n请问${askTotal ? '苹果和橘子一共有几个' : '橘子有几个'}？`,
    answer: ans,
    options: makeNumOptions(ans, Math.max(4, base)),
    explain: askTotal
      ? `橘子有 ${base} × ${times} = ${other} 个，一共 ${base} + ${other} = ${ans} 个！`
      : `橘子是苹果的 ${times} 倍，所以 ${base} × ${times} = ${other} 个！`,
  }
}

function fmtTime(totalMin) {
  const normalized = ((totalMin % 1440) + 1440) % 1440
  const h = Math.floor(normalized / 60)
  const m = normalized % 60
  return `${h}:${String(m).padStart(2, '0')}`
}

function genTimeLogic(hard) {
  const startH = randInt(7, 17)
  const startM = pick([0, 10, 15, 20, 25, 30, 35, 40, 45, 50])
  const delta = hard ? pick([25, 35, 40, 45, 50, 75, 80]) : pick([10, 15, 20, 30, 40])
  const baseTotal = startH * 60 + startM
  const ansTotal = baseTotal + delta
  const ans = fmtTime(ansTotal)
  const set = new Set([ans])
  const offsets = [10, -10, 15, -15, 30, -30, 60, -20]
  for (const off of shuffle(offsets)) {
    if (set.size >= 4) break
    set.add(fmtTime(ansTotal + off))
  }
  return {
    cat: 'time_logic',
    tag: '⏰ 时间推算',
    prompt: `现在是 ${fmtTime(baseTotal)}，\n再过 ${delta} 分钟是几点几分？`,
    answer: ans,
    options: shuffle([...set]),
    explain: `从 ${fmtTime(baseTotal)} 往后拨 ${delta} 分钟，满 60 分钟就进 1 小时，答案是 ${ans}！`,
  }
}

function genSmartCalc(hard) {
  const base = pick(hard ? [20, 30, 40, 50, 100] : [10, 20, 30])
  const tail = randInt(1, 9)
  const a = base - tail
  const c = randInt(0, hard ? 3 : 1) * 10 + tail
  const b = randInt(hard ? 12 : 5, hard ? 48 : 25)
  const ans = a + b + c
  return {
    cat: 'smart_calc',
    tag: '⚡ 巧算凑整',
    prompt: `${a} + ${b} + ${c} = ( ? )`,
    answer: ans,
    options: makeNumOptions(ans, 6),
    explain: `先把能凑整的数放一起：(${a} + ${c}) + ${b} = ${a + c} + ${b} = ${ans}！`,
  }
}

const GENERATORS = {
  pattern: genPattern,
  symbol: genSymbol,
  queue: genQueue,
  cut: genCut,
  reverse: genReverse,
  cycle: genCycle,
  sum_diff: genSumDiff,
  multiple: genMultiple,
  time_logic: genTimeLogic,
  smart_calc: genSmartCalc,
}

export function generateBrainQuestion(category = 'all', hard = false) {
  const key = category === 'all' || !GENERATORS[category] ? pick(SPECIFIC_CATS) : category
  return GENERATORS[key](hard)
}
