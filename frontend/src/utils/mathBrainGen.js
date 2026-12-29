// =========================================================================
// T2-04｜小学数学课外思维拓展：16 类无限算法出题器（10 类基础 + 6 类进阶，纯 JS，可单测）
// =========================================================================

export const BRAIN_CATEGORIES = [
  { id: 'all', icon: '🎲', label: '综合随机', group: 'all' },
  { id: 'pattern', icon: '🔢', label: '找规律', group: 'basic' },
  { id: 'symbol', icon: '🍎', label: '图形代换', group: 'basic' },
  { id: 'queue', icon: '🧍', label: '排队问题', group: 'basic' },
  { id: 'cut', icon: '🪵', label: '间隔锯木', group: 'basic' },
  { id: 'reverse', icon: '🔄', label: '逆向猜数', group: 'basic' },
  { id: 'cycle', icon: '🔁', label: '周期规律', group: 'basic' },
  { id: 'sum_diff', icon: '⚖️', label: '和差问题', group: 'basic' },
  { id: 'multiple', icon: '✖️', label: '倍数问题', group: 'basic' },
  { id: 'time_logic', icon: '⏰', label: '时间推算', group: 'basic' },
  { id: 'smart_calc', icon: '⚡', label: '巧算凑整', group: 'basic' },
  { id: 'chicken_rabbit', icon: '🐔', label: '鸡兔同笼', group: 'advanced' },
  { id: 'travel', icon: '🚄', label: '行程相遇', group: 'advanced' },
  { id: 'surplus_deficit', icon: '🎁', label: '盈亏问题', group: 'advanced' },
  { id: 'tree_grid', icon: '🌲', label: '植树方阵', group: 'advanced' },
  { id: 'logic_deduce', icon: '🕵️', label: '逻辑推理', group: 'advanced' },
  { id: 'magic_square', icon: '🔢', label: '幻方数独', group: 'advanced' },
]

export const BRAIN_ADVANCED_CATS = ['chicken_rabbit', 'travel', 'surplus_deficit', 'tree_grid', 'logic_deduce', 'magic_square']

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

function makeTargetedOptions(ans, candidates = [], spread = 6) {
  const set = new Set([ans])
  for (const cand of candidates) {
    if (set.size >= 4) break
    if (Number.isInteger(cand) && cand >= 0 && cand !== ans) set.add(cand)
  }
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

function genChickenRabbit() {
  const scene = pick([
    { a: '鸡', b: '兔', aIcon: '🐔', bIcon: '🐰', aLeg: 2, bLeg: 4, unit: '只', legName: '脚', ask: 'b' },
    { a: '鸡', b: '兔', aIcon: '🐔', bIcon: '🐰', aLeg: 2, bLeg: 4, unit: '只', legName: '脚', ask: 'a' },
    { a: '自行车', b: '三轮车', aIcon: '🚲', bIcon: '🛵', aLeg: 2, bLeg: 3, unit: '辆', legName: '轮子', ask: 'b' },
    { a: '小船', b: '大船', aIcon: '🛶', bIcon: '⛵', aLeg: 4, bLeg: 6, unit: '条', legName: '人', ask: 'b' },
  ])
  const countA = randInt(3, 16)
  const countB = randInt(2, 13)
  const heads = countA + countB
  const totalLegs = countA * scene.aLeg + countB * scene.bLeg
  const assumed = heads * scene.aLeg
  const diff = totalLegs - assumed
  const stepDiff = scene.bLeg - scene.aLeg
  const ans = scene.ask === 'b' ? countB : countA
  const targetName = scene.ask === 'b' ? scene.b : scene.a
  const prompt = scene.a === '小船'
    ? `有 ${scene.a}（每条坐 ${scene.aLeg} 人）和 ${scene.b}（每条坐 ${scene.bLeg} 人）共 ${heads} 条，一共刚好坐了 ${totalLegs} 人。\n请问 ${targetName} 有多少${scene.unit}？`
    : `${scene.a}和${scene.b}一共有 ${heads} ${scene.unit}，共有 ${totalLegs} 个${scene.legName}。\n请问 ${targetName} 有多少${scene.unit}？`
  const steps = [
    `第 1 步：假设 ${heads} ${scene.unit}全是${scene.a}，一共只有 ${heads} × ${scene.aLeg} = ${assumed} 个${scene.legName}。`,
    `第 2 步：比实际少了 ${totalLegs} - ${assumed} = ${diff} 个${scene.legName}；每换 1 ${scene.unit}${scene.b}会多出 ${scene.bLeg} - ${scene.aLeg} = ${stepDiff} 个。`,
    `第 3 步：所以${scene.b} = ${diff} ÷ ${stepDiff} = ${countB} ${scene.unit}，${scene.a} = ${heads} - ${countB} = ${countA} ${scene.unit}！`,
  ]
  return {
    cat: 'chicken_rabbit',
    tag: '🐔 鸡兔同笼',
    prompt,
    answer: ans,
    options: makeTargetedOptions(ans, [scene.ask === 'b' ? countA : countB, countB + 1, Math.max(1, countB - 1), Math.round(diff / Math.max(1, scene.aLeg))]),
    explain: steps.join(' '),
    steps,
    visual: {
      type: 'assumption_bars',
      payload: { heads, totalLegs, assumed, diff, aName: scene.a, bName: scene.b, aIcon: scene.aIcon, bIcon: scene.bIcon, countA, countB, legName: scene.legName },
    },
  }
}

function genTravel() {
  const mode = pick(['meet_dist', 'meet_time', 'chase_time'])
  const v1 = randInt(4, 9) * 10
  let v2 = randInt(3, 8) * 10
  if (mode === 'chase_time' && v1 === v2) v2 = v1 - 10
  const fast = Math.max(v1, v2)
  const slow = Math.min(v1, v2)
  const t = randInt(2, 6)
  if (mode === 'meet_dist') {
    const dist = (v1 + v2) * t
    const steps = [
      `第 1 步：相向而行，速度和 = ${v1} + ${v2} = ${v1 + v2} 千米/时。`,
      `第 2 步：两地距离 = 速度和 × 相遇时间 = ${v1 + v2} × ${t} = ${dist} 千米。`,
    ]
    return {
      cat: 'travel',
      tag: '🚄 行程相遇',
      prompt: `甲车速度 ${v1} 千米/时，乙车速度 ${v2} 千米/时，两车同时从两地相对开出，${t} 小时后相遇。\n两地相距多少千米？`,
      answer: dist,
      options: makeTargetedOptions(dist, [(fast - slow) * t, v1 * t, (v1 + v2) * (t + 1), (v1 + v2) * (t - 1)], 40),
      explain: steps.join(' '),
      steps,
      visual: { type: 'travel_line', payload: { mode: 'meet', v1, v2, t, dist } },
    }
  }
  if (mode === 'meet_time') {
    const dist = (v1 + v2) * t
    const steps = [
      `第 1 步：两车每小时一共走 ${v1} + ${v2} = ${v1 + v2} 千米。`,
      `第 2 步：相遇时间 = 总路程 ÷ 速度和 = ${dist} ÷ ${v1 + v2} = ${t} 小时。`,
    ]
    return {
      cat: 'travel',
      tag: '🚄 行程相遇',
      prompt: `两地相距 ${dist} 千米，甲乙两车分别以 ${v1} 千米/时和 ${v2} 千米/时的速度同时相向开出。\n多少小时后两车相遇？`,
      answer: t,
      options: makeTargetedOptions(t, [t + 1, Math.max(1, t - 1), t + 2], 3),
      explain: steps.join(' '),
      steps,
      visual: { type: 'travel_line', payload: { mode: 'meet', v1, v2, t, dist } },
    }
  }
  const gap = (fast - slow) * t
  const steps = [
    `第 1 步：同向追及，速度差 = ${fast} - ${slow} = ${fast - slow} 千米/时。`,
    `第 2 步：追及时间 = 路程差 ÷ 速度差 = ${gap} ÷ ${fast - slow} = ${t} 小时。`,
  ]
  return {
    cat: 'travel',
    tag: '🚄 行程追及',
    prompt: `甲车在乙车前面 ${gap} 千米，乙车速度 ${fast} 千米/时，甲车速度 ${slow} 千米/时，两车同时同向出发。\n乙车需要多少小时追上甲车？`,
    answer: t,
    options: makeTargetedOptions(t, [t + 1, Math.max(1, t - 1), Math.max(1, Math.round(gap / Math.max(10, fast)))], 3),
    explain: steps.join(' '),
    steps,
    visual: { type: 'travel_line', payload: { mode: 'chase', v1: fast, v2: slow, t, dist: gap } },
  }
}

function genSurplusDeficit() {
  const n = randInt(4, 15)
  const a = randInt(2, 6)
  const d = randInt(1, 3)
  const b = a + d
  const variant = pick(['both', 'surplus', 'deficit'])
  let prompt = ''
  let steps = []
  let payload = {}
  if (variant === 'both') {
    const p = randInt(2, Math.max(3, d * n - 2))
    const q = d * n - p
    const total = a * n + p
    prompt = `老师给小朋友分贴纸。如果每人分 ${a} 张，还多 ${p} 张；如果每人分 ${b} 张，就少 ${q} 张。\n请问一共有多少个小朋友？`
    steps = [
      `第 1 步：两次每人多发 ${b} - ${a} = ${d} 张。`,
      `第 2 步：一盈一亏，总差额 = ${p} + ${q} = ${p + q} 张（贴纸总数是 ${total} 张）。`,
      `第 3 步：人数 = 总差额 ÷ 分配差 = ${p + q} ÷ ${d} = ${n} 人！`,
    ]
    payload = { mode: '一盈一亏', a, b, p, q, diffTotal: p + q, d, n }
  } else if (variant === 'surplus') {
    const q = randInt(1, 8)
    const p = q + d * n
    prompt = `分糖果时，每人分 ${a} 颗还多 ${p} 颗；每人分 ${b} 颗还多 ${q} 颗。\n请问一共有多少个小朋友？`
    steps = [
      `第 1 步：两次每人相差 ${b} - ${a} = ${d} 颗。`,
      `第 2 步：双盈问题，总差额 = 大盈 - 小盈 = ${p} - ${q} = ${p - q} 颗。`,
      `第 3 步：人数 = ${p - q} ÷ ${d} = ${n} 人！`,
    ]
    payload = { mode: '双盈', a, b, p, q, diffTotal: p - q, d, n }
  } else {
    const p = randInt(1, 8)
    const q = p + d * n
    prompt = `分苹果时，每人分 ${a} 个还差 ${p} 个；每人分 ${b} 个还差 ${q} 个。\n请问一共有多少个小朋友？`
    steps = [
      `第 1 步：两次每人相差 ${b} - ${a} = ${d} 个。`,
      `第 2 步：双亏问题，总差额 = 大亏 - 小亏 = ${q} - ${p} = ${q - p} 个。`,
      `第 3 步：人数 = ${q - p} ÷ ${d} = ${n} 人！`,
    ]
    payload = { mode: '双亏', a, b, p, q, diffTotal: q - p, d, n }
  }
  return {
    cat: 'surplus_deficit',
    tag: '🎁 盈亏问题',
    prompt,
    answer: n,
    options: makeTargetedOptions(n, [n + 1, Math.max(1, n - 1), n + 2], 4),
    explain: steps.join(' '),
    steps,
    visual: { type: 'surplus_bars', payload },
  }
}

function genTreeGrid() {
  const mode = pick(['both', 'one', 'none', 'square'])
  if (mode === 'square') {
    const side = randInt(4, 12)
    const ans = 4 * (side - 1)
    const steps = [
      `第 1 步：方阵每条边有 ${side} 人，但 4 个角上的同学会被数两次。`,
      `第 2 步：最外层总人数 = 4 × (${side} - 1) = ${ans} 人！`,
    ]
    return {
      cat: 'tree_grid',
      tag: '🌲 植树方阵',
      prompt: `小朋友排成一个每边 ${side} 人的实心正方形方阵。\n最外一圈一共有多少人？`,
      answer: ans,
      options: makeTargetedOptions(ans, [side * 4, side * 4 - 2, side * 4 - 8], 6),
      explain: steps.join(' '),
      steps,
      visual: { type: 'tree_line', payload: { mode: 'square', side, total: ans } },
    }
  }
  const gap = randInt(3, 8)
  const intervals = randInt(4, 8)
  const length = gap * intervals
  if (mode === 'both') {
    const ans = intervals + 1
    const steps = [`间隔数 = ${length} ÷ ${gap} = ${intervals} 段。`, `两端都栽要加 1：${intervals} + 1 = ${ans} 棵！`]
    return {
      cat: 'tree_grid',
      tag: '🌲 植树问题',
      prompt: `一条长 ${length} 米的小路，每隔 ${gap} 米栽一棵树，两端都要栽。\n一共需要栽多少棵树？`,
      answer: ans,
      options: makeTargetedOptions(ans, [intervals, intervals - 1, intervals + 2], 3),
      explain: steps.join(' '),
      steps,
      visual: { type: 'tree_line', payload: { mode: 'both', intervals, gap, length, trees: ans } },
    }
  }
  if (mode === 'one') {
    const ans = intervals
    const steps = [`环形封闭路线的棵数等于间隔数。`, `所以 ${length} ÷ ${gap} = ${ans} 棵！`]
    return {
      cat: 'tree_grid',
      tag: '🌲 环形植树',
      prompt: `一个周长 ${length} 米的圆形花坛，每隔 ${gap} 米放一盆花。\n一共要放多少盆花？`,
      answer: ans,
      options: makeTargetedOptions(ans, [intervals + 1, intervals - 1, intervals + 2], 3),
      explain: steps.join(' '),
      steps,
      visual: { type: 'tree_line', payload: { mode: 'ring', intervals, gap, length, trees: ans } },
    }
  }
  const ans = intervals - 1
  const steps = [`间隔数 = ${length} ÷ ${gap} = ${intervals} 段。`, `两端不栽要减 1：${intervals} - 1 = ${ans} 棵！`]
  return {
    cat: 'tree_grid',
    tag: '🌲 植树问题',
    prompt: `两座大楼之间相距 ${length} 米，每隔 ${gap} 米摆一盏路灯（大楼门口两端不摆）。\n一共要摆多少盏路灯？`,
    answer: ans,
    options: makeTargetedOptions(ans, [intervals, intervals + 1, Math.max(0, intervals - 2)], 3),
    explain: steps.join(' '),
    steps,
    visual: { type: 'tree_line', payload: { mode: 'none', intervals, gap, length, trees: ans } },
  }
}

function genLogicDeduce() {
  if (Math.random() < 0.55) {
    const names = shuffle(['小明', '小红', '小刚']).slice(0, 3)
    const roles = shuffle(['医生', '老师', '画家']).slice(0, 3)
    // 构造确定唯一解的 2 条排除线索
    const [n0, n1, n2] = names
    const [r0, r1, r2] = roles
    // 真值: n0->r0, n1->r1, n2->r2
    const clues = [
      `${n0}说：“我不是${r1}，也不是${r2}。”`,
      `${n1}说：“我不是${r2}。”`,
    ]
    // 穷举验证唯一解
    const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]
    const valid = perms.filter((p) => p[0] !== 1 && p[0] !== 2 && p[1] !== 2)
    if (valid.length !== 1) return genQueue(true)
    const askIdx = randInt(0, 2)
    const ans = roles[askIdx]
    const table = names.map((nm, i) => ({
      name: nm,
      cells: roles.map((_, j) => (i === j ? '✓' : '✗')),
    }))
    const steps = [
      `第 1 步：${n0}既不是${r1}也不是${r2}，所以 ${n0}一定是${r0}。`,
      `第 2 步：剩下 ${n1}和 ${n2} 对应${r1}和${r2}；${n1}不是${r2}，所以 ${n1}是${r1}。`,
      `第 3 步：最后一个 ${n2}就是${r2}啦！`,
    ]
    return {
      cat: 'logic_deduce',
      tag: '🕵️ 逻辑推理',
      prompt: `${names.join('、')}三人分别是${roles.join('、')}。\n${clues.join('\n')}\n请问 ${names[askIdx]} 是什么职业？`,
      answer: ans,
      options: shuffle([...roles, '警察']),
      explain: steps.join(' '),
      steps,
      visual: { type: 'logic_table', payload: { headers: roles, rows: table } },
    }
  }
  // 经典真假话：只有 1 人说真话
  const names = shuffle(['甲', '乙', '丙'])
  const [a, b, c] = names
  // 真值固定为 a 打碎：
  // a: "不是我干的" (假)
  // b: "是 c 干的" (假)
  // c: "不是我干的" (真) -> 恰好只有 1 人说真话！
  const clues = [
    `${a}说：“不是我打破的。”`,
    `${b}说：“是${c}打破的。”`,
    `${c}说：“不是我打破的。”`,
  ]
  const steps = [
    `第 1 步：${b}和${c}说的话正好相反，所以真话一定在${b}和${c}中间！`,
    `第 2 步：既然只有 1 人说真话，那么${a}一定在说假话。`,
    `第 3 步：${a}说“不是我”是假的，所以花瓶就是${a}打破的！`,
  ]
  return {
    cat: 'logic_deduce',
    tag: '🕵️ 真假侦探',
    prompt: `三个小朋友不小心打碎了花瓶，老师问是谁干的：\n${clues.join('\n')}\n已知只有 1 人说了真话，是谁打破的？`,
    answer: a,
    options: shuffle([a, b, c, '无法确定']),
    explain: steps.join(' '),
    steps,
    visual: {
      type: 'logic_table',
      payload: {
        headers: ['说真话', '打破花瓶'],
        rows: [
          { name: a, cells: ['✗', '✓'] },
          { name: b, cells: ['✗', '✗'] },
          { name: c, cells: ['✓', '✗'] },
        ],
      },
    },
  }
}

function genMagicSquare() {
  if (Math.random() < 0.7) {
    // 3x3 洛书变体幻方：线性缩放 k*x + b + 随机翻转/旋转
    const base = [
      [8, 1, 6],
      [3, 5, 7],
      [4, 9, 2],
    ]
    const k = randInt(1, 3)
    const b = randInt(0, 5)
    let grid = base.map((row) => row.map((v) => v * k + b))
    const rot = randInt(0, 3)
    for (let t = 0; t < rot; t++) {
      grid = [0, 1, 2].map((r) => [2, 1, 0].map((c) => grid[c][r]))
    }
    const magicSum = grid[1][1] * 3
    const hr = randInt(0, 2)
    const hc = randInt(0, 2)
    const ans = grid[hr][hc]
    const masked = grid.map((row, r) => row.map((v, c) => (r === hr && c === hc ? '?' : v)))
    const steps = [
      `第 1 步：九宫幻方的魔法口诀——幻和 = 中心数 × 3 = ${grid[1][1]} × 3 = ${magicSum}。`,
      `第 2 步：找到包含“?”的那一行，用 ${magicSum} 减去另外两个数即可得出 ${ans}！`,
    ]
    return {
      cat: 'magic_square',
      tag: '🔢 九宫幻方',
      prompt: `下图的九宫格每一行、每一列、每条对角线的和都相等（幻和 = ${magicSum}）。\n请问“?”处应该填几？`,
      answer: ans,
      options: makeTargetedOptions(ans, [ans + 1, Math.max(0, ans - 1), ans + k], 5),
      explain: steps.join(' '),
      steps,
      visual: { type: 'magic_grid', payload: { size: 3, grid: masked, magicSum, targetRow: hr, targetCol: hc } },
    }
  }
  // 4x4 迷你数独（拉丁方变形）
  const base4 = [
    [1, 2, 3, 4],
    [3, 4, 1, 2],
    [2, 1, 4, 3],
    [4, 3, 2, 1],
  ]
  const mapDigits = shuffle([1, 2, 3, 4])
  const grid = base4.map((r) => r.map((v) => mapDigits[v - 1]))
  const hr = randInt(0, 3)
  const hc = randInt(0, 3)
  const ans = grid[hr][hc]
  const masked = grid.map((row, r) => row.map((v, c) => (r === hr && c === hc ? '?' : v)))
  const steps = [
    `第 1 步：4×4 迷你数独要求每行、每列、每个 2×2 宫都恰好有 1、2、3、4。`,
    `第 2 步：看标红的“?”所在行已经缺的数，就是 ${ans}！`,
  ]
  return {
    cat: 'magic_square',
    tag: '🔢 迷你数独',
    prompt: `下面的 4×4 数独每行每列和每个 2×2 小宫都包含 1~4 不重复。\n请问标红“?”处应填几？`,
    answer: ans,
    options: shuffle([1, 2, 3, 4]),
    explain: steps.join(' '),
    steps,
    visual: { type: 'magic_grid', payload: { size: 4, grid: masked, targetRow: hr, targetCol: hc } },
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
  chicken_rabbit: genChickenRabbit,
  travel: genTravel,
  surplus_deficit: genSurplusDeficit,
  tree_grid: genTreeGrid,
  logic_deduce: genLogicDeduce,
  magic_square: genMagicSquare,
}

export function generateBrainQuestion(category = 'all', hard = false) {
  const key = category === 'all' || !GENERATORS[category] ? pick(SPECIFIC_CATS) : category
  return GENERATORS[key](hard)
}
