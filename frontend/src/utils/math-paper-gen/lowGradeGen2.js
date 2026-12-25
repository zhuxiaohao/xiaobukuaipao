// 一年级上册数学试卷题目生成器
import { ASSETS, ANIMALS, SHAPE_DEFS, randInt, pick, shuffle, uniqueId, normalizeToken, isValidStepSequence, isValidCubeGrid, sumCubeGrid, hasHiddenBaseCube } from './sharedHelpers.js'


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

export { genU3CompareNum, genU3Ordinal, genU3NumberBond, genBraceEquation, genU4ShapeClassify }
