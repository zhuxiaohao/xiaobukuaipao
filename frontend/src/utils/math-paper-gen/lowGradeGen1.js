// 一年级上册数学试卷题目生成器
import { ASSETS, ANIMALS, SHAPE_DEFS, randInt, pick, shuffle, uniqueId, normalizeToken, isValidStepSequence, isValidCubeGrid, sumCubeGrid, hasHiddenBaseCube } from './sharedHelpers.js'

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

export { genU1CountMatch, genU1DrawCount, genU1CompareQty, genU2PositionGrid, genU2QueueOrder }
