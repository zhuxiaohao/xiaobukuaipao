// 一年级上册数学试卷题目生成器
import { ASSETS, ANIMALS, SHAPE_DEFS, randInt, pick, shuffle, uniqueId, normalizeToken, isValidStepSequence, isValidCubeGrid, sumCubeGrid, hasHiddenBaseCube } from './sharedHelpers.js'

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


export { genU6BetweenQueue, genU7ClockRead, buildClockRead, genU7ClockCalc, genU7ClockMatch, genU8MakeTen, genU8WordProblem }
