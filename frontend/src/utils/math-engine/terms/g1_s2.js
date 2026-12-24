// =========================================================================
// 一年级下册（g1_s2）参数化 Templates：6 单元 × 4 = 24 个
// 蓝图来源：doc/xiaobukuaipao_parametric_math_engine_agent_spec.md §3.1
// =========================================================================
import { defineTemplate, buildQ, slotInterAndAnswer as S, choiceInterAndAnswer as C } from '../templateFactory.js'

const TERM = 'g1_s2'
const tpl = (unit, suffix, difficulty, section, methodTip, build, tags = []) =>
  defineTemplate({ id: `${TERM}_u${unit}_${suffix}`, termId: TERM, unit, difficulty, section, methodTip, tags, build })

const SHAPES = [
  { id: 'rect', name: '长方形' },
  { id: 'square', name: '正方形' },
  { id: 'triangle', name: '三角形' },
  { id: 'circle', name: '圆' },
  { id: 'parallelogram', name: '平行四边形' },
]
const GOODS = [
  ['小鸡', '小鸭', '只'], ['苹果', '梨', '个'], ['红花', '黄花', '朵'],
  ['铅笔', '橡皮', '支'], ['白兔', '灰兔', '只'], ['皮球', '足球', '个'],
]

export const termConfig = {
  termId: TERM,
  label: '一年级下',
  presets: { quick: 6, standard: 10, challenge: 15 },
  midtermCount: 16,
  finalCount: 24,
  units: [
    { unit: 1, icon: '🧩', title: '认识图形（二）', desc: '平面图形、补砖墙、七巧板与展开图', color: 'rose' },
    { unit: 2, icon: '✂️', title: '20以内的退位减法', desc: '破十法、多余条件、比多比少与最大填数', color: 'amber' },
    { unit: 3, icon: '🔢', title: '100以内数的认识', desc: '数位组成、百数表、相对大小与拨珠', color: 'emerald' },
    { unit: 4, icon: '🧮', title: '100以内数的加减法', desc: '口算笔算、竖式谜与装袋连减', color: 'sky' },
    { unit: 5, icon: '⚖️', title: '数量关系', desc: '多几少几、连续两问、移多补少与排队', color: 'indigo' },
    { unit: 6, icon: '💰', title: '认识人民币', desc: '复名数换算、购物找零、凑整与换币', color: 'orange' },
  ],
  templates: [
    // ---------------- U1 认识图形（二） ----------------
    tpl(1, 'shape_count', 1, '认识平面图形与组合计数', '按顺序边数边做记号，分清长方形和正方形', (ctx) => {
      const total = ctx.ri(6, 12)
      const target = ctx.pick(SHAPES)
      const items = []
      for (let i = 0; i < total; i++) items.push(ctx.pick(SHAPES).id)
      if (!items.includes(target.id)) items[ctx.ri(0, total - 1)] = target.id
      const count = items.filter((x) => x === target.id).length
      return buildQ(ctx, {
        title: `数一数，下面的图形中一共有几个${target.name}？`,
        key: `${items.join('')}:${target.id}`,
        visual: { component: 'Geometry2DSVG', props: { mode: 'shape_count', params: { items, questionShape: target.id } } },
        ...S([count], { unitSuffix: '个' }),
        explanation: `按从左到右、从上到下的顺序数，${target.name}一共有 ${count} 个。`,
        steps: [`确定要数的图形是：${target.name}`, `逐个辨认并做记号，避免重复或漏数`, `数得 ${target.name} 共 ${count} 个`],
      })
    }, ['shape_count']),

    tpl(1, 'brick_gap', 2, '补砖墙（缺了几块砖）', '先数完整的一行有几块，再一行一行算缺少的块数', (ctx) => {
      const rows = ctx.ri(4, 6)
      const cols = ctx.ri(5, 7)
      const gapRows = ctx.ri(2, 3)
      const startRow = ctx.ri(1, rows - gapRows - 1)
      const holes = []
      const gapInfo = []
      for (let r = startRow; r < startRow + gapRows; r++) {
        const gapLen = ctx.ri(2, Math.min(4, cols - 2))
        const startC = ctx.ri(1, cols - gapLen)
        for (let c = startC; c < startC + gapLen; c++) holes.push([r, c])
        gapInfo.push(`第 ${r + 1} 行缺 ${gapLen} 块`)
      }
      const missing = holes.length
      return buildQ(ctx, {
        title: `这面砖墙每行都有 ${cols} 块砖，数一数一共缺了几块砖？`,
        key: `${rows}:${cols}:${holes.map((h) => h.join(',')).join('|')}`,
        visual: { component: 'Geometry2DSVG', props: { mode: 'brick_wall', params: { rows, cols, holes } } },
        ...S([missing], { unitSuffix: '块' }),
        explanation: `完整的一行有 ${cols} 块砖；${gapInfo.join('，')}，合计 ${missing} 块。`,
        steps: [`先确认完整一行有 ${cols} 块砖`, `逐行数虚线缺口：${gapInfo.join('；')}`, `把各行缺的块数相加，得 ${missing} 块`],
      })
    }, ['visual_count', 'sum']),

    tpl(1, 'tangram_pair', 2, '七巧板拼组辨析', '两个完全一样的三角形，重合不同的边可拼成正方形、大三角形或平行四边形', (ctx) => {
      const variant = ctx.pick(['compose', 'identify'])
      if (variant === 'compose') {
        const correct = ctx.pick(['正方形', '大三角形', '平行四边形'])
        const others = ctx.shuffle(['长方形', '圆', '五边形', '正方形', '大三角形', '平行四边形']
          .filter((x) => x !== correct)).slice(0, 3)
        const ci = C(correct, others, ctx.rng)
        return buildQ(ctx, {
          title: '七巧板中两个完全一样的三角形，把相等的边重合，可以拼成下面哪种图形？',
          key: `compose:${correct}:${others.join(',')}`,
          visual: { component: 'Geometry2DSVG', props: { mode: 'tangram', params: { highlight: [0, 1] } } },
          ...ci,
          explanation: `两个完全一样的等腰直角三角形，重合不同的边能拼成正方形、大三角形或平行四边形，所以「${correct}」可以拼成。`,
          steps: ['七巧板里有 5 个三角形，其中 2 个大三角形完全相同', '把相等的直角边或斜边重合，试一试不同的拼法', `可以拼出正方形、大三角形、平行四边形，其中包括${correct}`],
        })
      }
      const ci = C('1号和2号', ['3号和4号', '5号和6号', '2号和5号', '4号和7号'], ctx.rng)
      return buildQ(ctx, {
        title: '观察七巧板，哪两块是完全相同的两个大三角形？',
        key: `identify:${ci.answer.validSets[0][0]}`,
        visual: { component: 'Geometry2DSVG', props: { mode: 'tangram', params: { highlight: [0, 1] } } },
        ...ci,
        explanation: '图中 1 号和 2 号是两块完全相同的大三角形（都是等腰直角三角形）。',
        steps: ['先找面积最大的两块三角形', '比较形状和大小：1 号与 2 号完全相同', '因此选「1号和2号」'],
      })
    }, ['tangram', 'shape_reasoning']),

    tpl(1, 'cube_opposite', 3, '展开图找对面（折正方体）', '同一排“隔一个就是对面”，剩下两头互为对面', (ctx) => {
      const labels = ctx.shuffle([1, 2, 3, 4, 5, 6])
      const opposites = [[0, 2], [1, 3], [4, 5]]
      const i = ctx.ri(0, 5)
      const partner = opposites.find(([a, b]) => a === i || b === i)
      const j = partner[0] === i ? partner[1] : partner[0]
      const ans = labels[j]
      return buildQ(ctx, {
        title: `把下面 1-4-1 型展开图折成正方体后，数字 ${labels[i]} 的对面是数字几？`,
        key: `${labels.join('')}:${i}`,
        visual: { component: 'Geometry2DSVG', props: { mode: 'cube_net', params: { labels, questionIndex: i } } },
        ...S([ans], { unitSuffix: '号' }),
        explanation: `中间一排从左到右是 ${labels[0]}、${labels[1]}、${labels[2]}、${labels[3]}，隔一个互为对面；上下的 ${labels[4]} 与 ${labels[5]} 互为对面。所以 ${labels[i]} 的对面是 ${ans}。`,
        steps: [
          `中间一排：${labels[0]}↔${labels[2]}，${labels[1]}↔${labels[3]}`,
          `上下两头：${labels[4]}↔${labels[5]}`,
          `因此 ${labels[i]} 的对面是 ${ans}`,
        ],
      })
    }, ['spatial', 'cube_net']),

    // ---------------- U2 20 以内退位减法 ----------------
    tpl(2, 'sub20_break10', 1, '20以内退位减法（破十法）', '破十法：把十几分成 10 和几，先用 10 减，再把剩下的合起来', (ctx) => {
      const a = ctx.ri(11, 18)
      const b = ctx.ri(Math.max(2, a - 9), 9)
      const ans = a - b
      const rest = a - 10
      return buildQ(ctx, {
        title: `算一算：${a} - ${b} = ?`,
        key: `${a}:${b}`,
        visual: { component: 'NumberBondSVG', props: { variant: 'tri', whole: a, left: 10, right: rest, blankPos: 'none' } },
        ...S([ans]),
        explanation: `破十法：把 ${a} 分成 10 和 ${rest}，先算 10 - ${b} = ${10 - b}，再算 ${rest} + ${10 - b} = ${ans}。`,
        steps: [`把 ${a} 分成 10 和 ${rest}`, `10 - ${b} = ${10 - b}`, `${rest} + ${10 - b} = ${ans}`],
      })
    }, ['subtraction', 'break10']),

    tpl(2, 'extra_cond', 2, '含多余条件的减法应用题', '先看问题问谁，划掉与问题无关的多余信息再列式', (ctx) => {
      const [aName, bName, unit] = ctx.pick(GOODS)
      const T = ctx.ri(11, 18)
      const k = ctx.ri(Math.max(2, T - 9), 9)
      const d = ctx.ri(3, 9)
      const ans = T - k
      return buildQ(ctx, {
        title: `草地上有 ${T} 只${aName}和 ${d} 只${bName}，跑走了 ${k} 只${aName}，草地上还剩几只${aName}？`,
        key: `${aName}:${T}:${d}:${k}`,
        ...S([ans], { unitSuffix: unit }),
        explanation: `求“还剩几只${aName}”与“${d} 只${bName}”无关，划掉多余条件：${T} - ${k} = ${ans}（${unit}）。`,
        steps: [`找出有效信息：原有${aName} ${T} ${unit}，跑走 ${k} ${unit}`, `识别多余条件：${d} 只${bName}与问题无关`, `列式计算：${T} - ${k} = ${ans}（${unit}）`],
      })
    }, ['word_problem', 'extra_cond']),

    tpl(2, 'compare_diff', 2, '求一个数比另一个数多/少几', '比多比少都用减法：大数减小数等于相差数', (ctx) => {
      const M = ctx.ri(11, 18)
      const m = ctx.ri(4, Math.min(9, M - 3))
      const diff = M - m
      const askMore = ctx.rng() < 0.5
      const asset = ctx.pick(['apple', 'star', 'duck'])
      const unit = asset === 'duck' ? '只' : asset === 'star' ? '颗' : '个'
      const noun = asset === 'apple' ? '苹果' : asset === 'star' ? '星星' : '小鸭'
      const title = askMore
        ? `小明有 ${M} ${unit}${noun}，小红有 ${m} ${unit}，小明比小红多几${unit}？`
        : `小明有 ${M} ${unit}${noun}，小红有 ${m} ${unit}，小红比小明少几${unit}？`
      return buildQ(ctx, {
        title,
        key: `${M}:${m}:${asset}:${askMore ? 'more' : 'less'}`,
        visual: { component: 'BraceEquationSVG', props: { mode: 'sub_part', asset, leftCount: M, rightCount: m, leftLabel: `${M}`, rightLabel: `${m}` } },
        ...S([diff], { unitSuffix: unit }),
        explanation: `求相差数用减法：${M} - ${m} = ${diff}（${unit}）。`,
        steps: [askMore ? '求“多几”用大数减小数' : '求“少几”也用大数减小数', `列式：${M} - ${m} = ${diff}（${unit}）`],
      })
    }, ['compare', 'subtraction']),

    tpl(2, 'max_fill', 3, '括号里最大能填几（20 以内）', '先把大于/小于号看成等号算出临界数，再减 1 得最大整数', (ctx) => {
      const form = ctx.pick(['sub', 'add'])
      if (form === 'sub') {
        const a = ctx.ri(13, 19)
        const c = ctx.ri(3, a - 3)
        const ans = a - c - 1
        return buildQ(ctx, {
          title: `${a} - □ > ${c}，□ 里最大能填几？`,
          key: `sub:${a}:${c}`,
          ...S([ans]),
          explanation: `先算临界：${a} - □ = ${c} 得 □ = ${a - c}；要大于 ${c}，最大整数是 ${a - c} - 1 = ${ans}。验算 ${a} - ${ans} = ${c + 1} > ${c}。`,
          steps: [`把 > 看成 =：${a} - □ = ${c}，解得 □ = ${a - c}`, `要比 ${c} 大，□ 必须小于 ${a - c}`, `最大整数为 ${a - c} - 1 = ${ans}`],
        })
      }
      const b = ctx.ri(3, 9)
      const d = ctx.ri(b + 4, 19)
      const ans = d - b - 1
      return buildQ(ctx, {
        title: `□ + ${b} < ${d}，□ 里最大能填几？`,
        key: `add:${b}:${d}`,
        ...S([ans]),
        explanation: `先算临界：□ + ${b} = ${d} 得 □ = ${d - b}；要小于 ${d}，最大整数是 ${d - b} - 1 = ${ans}。`,
        steps: [`把 < 看成 =：□ + ${b} = ${d}，解得 □ = ${d - b}`, `要比 ${d} 小，□ 必须小于 ${d - b}`, `最大整数为 ${d - b} - 1 = ${ans}`],
      })
    }, ['inequality', 'reverse_calc']),

    // ---------------- U3 100 以内数的认识 ----------------
    tpl(3, 'place_read', 1, '100 以内数的组成与读写', '几个十就在十位写几，几个一就在个位写几，没有用 0 占位', (ctx) => {
      const t = ctx.ri(2, 9)
      const o = ctx.ri(0, 9)
      const N = 10 * t + o
      const form = ctx.pick(['compose', 'read'])
      const visual = { component: 'CounterSVG', props: { tens: t, ones: o } }
      if (form === 'read') {
        return buildQ(ctx, {
          title: '计数器表示的数是由几个十和几个一组成的？分别填在十位和个位。',
          key: `read:${t}:${o}`,
          visual,
          ...S([t, o], { labels: ['十位', '个位'] }),
          explanation: `${N} 的十位是 ${t}，个位是 ${o}，所以由 ${t} 个十和 ${o} 个一组成。`,
          steps: [`十位上有 ${t} 颗珠子，表示 ${t} 个十`, `个位上有 ${o} 颗珠子，表示 ${o} 个一`, `合起来是 ${10 * t} + ${o} = ${N}`],
        })
      }
      return buildQ(ctx, {
        title: `${t} 个十和 ${o} 个一合起来是多少？`,
        key: `compose:${t}:${o}`,
        visual,
        ...S([N]),
        explanation: `${t} 个十是 ${10 * t}，再加 ${o} 个一，得 ${10 * t} + ${o} = ${N}。`,
        steps: [`${t} 个十 = ${10 * t}`, `加上 ${o} 个一：${10 * t} + ${o} = ${N}`],
      })
    }, ['place_value']),

    tpl(3, 'hundred_grid', 2, '百数表局部截块填数', '百数表里：左右相邻相差 1，上下相邻相差 10', (ctx) => {
      const r = ctx.ri(2, 8)
      const c = ctx.ri(2, 8)
      const val = (rr, cc) => (rr - 1) * 10 + cc
      const form = ctx.pick(['cross', 'block'])
      if (form === 'cross') {
        const coords = [[r - 1, c], [r, c - 1], [r, c + 1], [r + 1, c]]
        const labels = ['上', '左', '右', '下']
        const cells = Array.from({ length: 3 }, (_, ri_) => Array.from({ length: 3 }, (_, ci_) => {
          const rr = r - 1 + ri_
          const cc = c - 1 + ci_
          return { value: val(rr, cc), blank: coords.some(([x, y]) => x === rr && y === cc) }
        }))
        const ans = coords.map(([rr, cc]) => val(rr, cc))
        return buildQ(ctx, {
          title: `百数表中，中间方格是 ${val(r, c)}，想一想上、左、右、下四个空格里分别填几？`,
          key: `cross:${r}:${c}`,
          visual: { component: 'HundredGridSVG', props: { mode: 'hundred_slice', rows: 3, cols: 3, cells } },
          ...S(ans, { labels }),
          explanation: `上面是 ${val(r, c)} - 10 = ${ans[0]}，左面是 ${val(r, c)} - 1 = ${ans[1]}，右面是 ${val(r, c)} + 1 = ${ans[2]}，下面是 ${val(r, c)} + 10 = ${ans[3]}。`,
          steps: ['百数表左右相差 1，上下相差 10', `上：${val(r, c)}-10=${ans[0]}；左：${val(r, c)}-1=${ans[1]}`, `右：${val(r, c)}+1=${ans[2]}；下：${val(r, c)}+10=${ans[3]}`],
        })
      }
      const coords = [[r, c], [r, c + 1], [r + 1, c], [r + 1, c + 1]]
      const knownIdx = ctx.ri(0, 3)
      const [kr, kc] = coords[knownIdx]
      const cells = Array.from({ length: 2 }, (_, ri_) => Array.from({ length: 2 }, (_, ci_) => ({
        value: val(r + ri_, c + ci_),
        blank: !(r + ri_ === kr && c + ci_ === kc),
      })))
      const blanks = coords.filter((_, i) => i !== knownIdx)
      const ans = blanks.map(([rr, cc]) => val(rr, cc))
      return buildQ(ctx, {
        title: `百数表的一小块中已知 ${val(kr, kc)}，其余三个空格各应填几？（按从左到右、从上到下填写）`,
        key: `block:${r}:${c}:${knownIdx}`,
        visual: { component: 'HundredGridSVG', props: { mode: 'hundred_slice', rows: 2, cols: 2, cells } },
        ...S(ans, { labels: ['空格1', '空格2', '空格3'] }),
        explanation: `左右相差 1、上下相差 10，所以三个空格依次是 ${ans.join('、')}。`,
        steps: [`已知格为 ${val(kr, kc)}`, `向右 +1，向下 +10，逐个推算空格`, `得到 ${ans.join('、')}`],
      })
    }, ['hundred_grid', 'pattern']),

    tpl(3, 'relative_size', 2, '多一些/多得多/少一些/少得多', '相差很小用“多/少一些”，相差很大用“多/少得多”', (ctx) => {
      const x = ctx.ri(25, 75)
      const target = ctx.pick(['多一些', '多得多', '少一些', '少得多'])
      const closePlus = x + ctx.ri(3, 7)
      const farPlus = Math.min(99, x + ctx.ri(25, 45))
      const closeMinus = x - ctx.ri(3, 7)
      const farMinus = Math.max(1, x - ctx.ri(25, 45))
      const map = { '多一些': closePlus, '多得多': farPlus, '少一些': closeMinus, '少得多': farMinus }
      const correct = map[target]
      const decoys = Object.entries(map).filter(([k]) => k !== target).map(([, v]) => v)
      const ci = C(correct, decoys, ctx.rng)
      return buildQ(ctx, {
        title: `一（1）班有 ${x} 本书，下面哪个数比 ${x} ${target}？`,
        key: `${x}:${target}:${correct}:${decoys.join(',')}`,
        ...ci,
        explanation: `${correct} 与 ${x} 的差是 ${Math.abs(correct - x)}，符合「${target}」；其余选项的差距明显不同。`,
        steps: [`基准数是 ${x}`, `“${target}”对应的差距量级：${target.includes('一些') ? '相差较小' : '相差较大'}，且${target[0]}于 ${x}`, `对比四个选项，${correct} 最符合`],
      })
    }, ['comparison', 'language']),

    tpl(3, 'bead_make_num', 3, '用 k 颗珠子摆两位数（最值/个数）', '把珠子全放十位得最大数；十位放 1 颗其余放个位得最小数', (ctx) => {
      const k = ctx.ri(4, 9)
      const ask = ctx.pick(['max', 'min', 'count'])
      const ans = ask === 'max' ? 10 * k : ask === 'min' ? 10 + (k - 1) : k
      const t = ask === 'max' ? k : ask === 'min' ? 1 : ctx.ri(1, k)
      return buildQ(ctx, {
        title: ask === 'count'
          ? `在计数器的十位和个位上共拨 ${k} 颗珠子（十位至少 1 颗），一共能摆出几个不同的两位数？`
          : `在计数器的十位和个位上共拨 ${k} 颗珠子（十位至少 1 颗），能摆出的最${ask === 'max' ? '大' : '小'}两位数是多少？`,
        key: `${k}:${ask}`,
        visual: { component: 'CounterSVG', props: { tens: t, ones: k - t } },
        ...S([ans], { unitSuffix: ask === 'count' ? '个' : '' }),
        explanation: ask === 'count'
          ? `十位可以放 1~${k} 颗，共 ${k} 种摆法，即 ${k} 个不同的两位数。`
          : ask === 'max'
            ? `把 ${k} 颗珠子全放十位，得到最大两位数 ${ans}。`
            : `十位只放 1 颗，其余 ${k - 1} 颗放个位，得到最小两位数 ${ans}。`,
        steps: [
          `一共 ${k} 颗珠子，十位至少放 1 颗`,
          ask === 'count' ? '十位分别放 1、2、…、k 颗，每种唯一确定个位' : ask === 'max' ? `十位放 ${k} 颗、个位放 0 颗` : `十位放 1 颗、个位放 ${k - 1} 颗`,
          `答案是 ${ans}`,
        ],
      })
    }, ['combinatorics', 'place_value']),

    // ---------------- U4 100 以内数的加减法 ----------------
    tpl(4, 'oral_add_sub', 1, '100 以内口算加减（含进退位）', '相同数位才能相加减，个位满十向十位进 1，不够减向十位借 1', (ctx) => {
      const isAdd = ctx.rng() < 0.5
      if (isAdd) {
        const a = ctx.ri(24, 79)
        const b = ctx.ri(10 - (a % 10), 9)
        const ans = a + b
        return buildQ(ctx, {
          title: `口算：${a} + ${b} = ?`,
          key: `add:${a}:${b}`,
          ...S([ans]),
          explanation: `个位 ${a % 10} + ${b % 10} = ${(a % 10) + (b % 10)}，满十向十位进 1，结果 ${ans}。`,
          steps: [`个位相加：${a % 10} + ${b % 10} = ${(a % 10) + (b % 10)}`, `十位相加再加进位：${Math.floor(a / 10)} + ${Math.floor(b / 10)} + 1`, `得 ${ans}`],
        })
      }
      const a = ctx.ri(42, 99)
      const b = ctx.ri((a % 10) + 1, 9)
      const ans = a - b
      return buildQ(ctx, {
        title: `口算：${a} - ${b} = ?`,
        key: `sub:${a}:${b}`,
        ...S([ans]),
        explanation: `个位 ${a % 10} 不够减 ${b}，向十位借 1 当 10，结果 ${ans}。`,
        steps: [`个位不够减，向十位借 1：${a % 10 + 10} - ${b} = ${a % 10 + 10 - b}`, `十位剩 ${Math.floor(a / 10) - 1}`, `得 ${ans}`],
      })
    }, ['oral_calc']),

    tpl(4, 'vertical_calc', 2, '100 以内笔算竖式填空', '相同数位对齐，从个位算起，别忘了进位小 1 或退位点', (ctx) => {
      const isAdd = ctx.rng() < 0.5
      let a, b, ans, op
      if (isAdd) {
        op = '+'
        let tries = 0
        do {
          a = ctx.ri(25, 75); b = ctx.ri(15, 79)
          tries++
        } while ((a + b > 98 || a % 10 + b % 10 < 10) && tries < 100)
        ans = a + b
      } else {
        op = '-'
        let tries = 0
        do {
          a = ctx.ri(52, 98); b = ctx.ri(15, 75)
          tries++
        } while ((a - b < 12 || a % 10 >= b % 10) && tries < 100)
        ans = a - b
      }
      return buildQ(ctx, {
        title: `列竖式计算：${a} ${op} ${b} = ?`,
        key: `${op}:${a}:${b}`,
        visual: { component: 'VerticalAlgoSVG', props: { op, top: a, bottom: b, result: '', unknowns: [{ row: 'result', col: 0, symbol: '?' }, { row: 'result', col: 1, symbol: '?' }] } },
        ...S([ans]),
        explanation: `数位对齐从个位算起：${a} ${op} ${b} = ${ans}。`,
        steps: ['相同数位对齐，从个位算起', isAdd ? '个位满十向十位进 1' : '个位不够减向十位借 1', `算出结果 ${ans}`],
      })
    }, ['vertical_calc']),

    tpl(4, 'vertical_puzzle', 3, '竖式图形谜（求图形代表的数字）', '从个位入手推理，注意是否发生进位或退位', (ctx) => {
      const op = ctx.pick(['+', '-'])
      const aTens = ctx.ri(2, 7)
      const aOnes = ctx.ri(1, 8)
      const b = ctx.ri(12, 46)
      const a = aTens * 10 + aOnes
      const hideTens = ctx.rng() < 0.4
      const col = hideTens ? 1 : 0
      const hiddenDigit = hideTens ? aTens : aOnes
      const shownA = String(a).split('').map((ch, i) => (String(a).length - 1 - i === col ? ' ' : ch)).join('')
      const result = op === '+' ? a + b : a - b
      const symbol = ctx.pick(['★', '▲', '●'])
      return buildQ(ctx, {
        title: `竖式中 ${symbol} 代表哪个数字？`,
        key: `${op}:${a}:${b}:${col}:${symbol}`,
        visual: { component: 'VerticalAlgoSVG', props: { op, top: shownA, bottom: b, result, unknowns: [{ row: 'top', col, symbol }] } },
        ...S([hiddenDigit]),
        explanation: `由完整竖式唯一确定被加（减）数是 ${a}，所以 ${symbol} = ${hiddenDigit}。`,
        steps: [
          op === '+' ? `个位：${aOnes} + ${b % 10} = ${(aOnes + b % 10) % 10}${aOnes + b % 10 >= 10 ? '（进 1）' : ''}` : `用差加减数还原被减数：${result} + ${b} = ${a}`,
          `完整竖式唯一确定为 ${a} ${op} ${b} = ${result}`,
          `因此 ${symbol} = ${hiddenDigit}`,
        ],
      })
    }, ['vertical_puzzle', 'reasoning']),

    tpl(4, 'package_sub', 2, '同数连减（装袋问题）', '每次减去同样多的数，减了几次就能装满几袋，剩下的不够装一袋', (ctx) => {
      const m = ctx.ri(4, 8)
      const q = ctx.ri(3, 5)
      const r = ctx.ri(1, m - 1)
      const N = m * q + r
      const askQ = ctx.rng() < 0.65
      const ans = askQ ? q : r
      return buildQ(ctx, {
        title: `有 ${N} 个苹果，每袋装 ${m} 个，最多能装满几袋？还剩几个？请填写${askQ ? '装满的袋数' : '剩下的个数'}。`,
        key: `${m}:${q}:${r}:${askQ ? 'q' : 'r'}`,
        ...S([ans], { unitSuffix: askQ ? '袋' : '个' }),
        explanation: `${N} = ${m} × ${q} + ${r}，连续减去 ${m} 共减了 ${q} 次后剩 ${r} 个（不够再装一袋）。所以${askQ ? `最多装满 ${q} 袋` : `还剩 ${r} 个`}。`,
        steps: [`每次装 ${m} 个，从 ${N} 里连续减 ${m}`, `减 ${q} 次后：${N} - ${m * q} = ${r}，${r} < ${m}`, `因此装满 ${q} 袋，剩 ${r} 个`],
      })
    }, ['repeated_sub', 'division_intro']),

    // ---------------- U5 数量关系 ----------------
    tpl(5, 'qty_relation', 1, '求比一个数多/少几的数', '先判断求大数还是求小数：求大数用加法，求小数用减法', (ctx) => {
      const A = ctx.ri(15, 65)
      const more = ctx.rng() < 0.5
      const d = more ? ctx.ri(5, Math.min(25, 95 - A)) : ctx.ri(5, Math.min(25, A - 3))
      const ans = more ? A + d : A - d
      const asset = ctx.pick(['apple', 'star'])
      const unit = asset === 'apple' ? '个' : '颗'
      const noun = asset === 'apple' ? '苹果' : '星星'
      const visual = A <= 15 && d <= 10
        ? { component: 'BraceEquationSVG', props: { mode: more ? 'add_total' : 'sub_part', asset, leftCount: A, rightCount: d } }
        : {
            component: 'NumberLineSVG',
            props: {
              mode: 'segment',
              segments: 2,
              segmentLabels: more ? [`小明 ${A}${unit}`, `多 ${d}${unit}`] : [`小红 ?${unit}`, `少 ${d}${unit}`],
              totalLabel: more ? `小红 ?${unit}` : `小明 ${A}${unit}`,
            },
          }
      return buildQ(ctx, {
        title: `小明有 ${A} ${unit}${noun}，小红比小明${more ? '多' : '少'} ${d} ${unit}，小红有多少${unit}？`,
        key: `${A}:${d}:${more ? 'more' : 'less'}:${asset}`,
        visual,
        ...S([ans], { unitSuffix: unit }),
        explanation: `求比 ${A} ${more ? '多' : '少'} ${d} 的数，用${more ? '加' : '减'}法：${A} ${more ? '+' : '-'} ${d} = ${ans}（${unit}）。`,
        steps: [`判断：求${more ? '大数用加法' : '小数用减法'}`, `列式：${A} ${more ? '+' : '-'} ${d} = ${ans}（${unit}）`],
      })
    }, ['word_problem', 'add_sub']),

    tpl(5, 'two_step_rel', 2, '连续两问数量关系应用题', '第一问的结果就是第二问的条件，按顺序分两步算', (ctx) => {
      const A = ctx.ri(14, 45)
      const more = ctx.rng() < 0.5
      const d = more ? ctx.ri(4, 18) : ctx.ri(4, Math.min(18, A - 3))
      const B = more ? A + d : A - d
      const total = A + B
      const [place, n1, n2, unit, category] = ctx.pick([
        ['草地上', '小猫', '小狗', '只', '小动物'],
        ['教室里', '红气球', '蓝气球', '个', '气球'],
        ['书架上', '故事书', '图画书', '本', '书'],
      ])
      return buildQ(ctx, {
        title: `${place}有 ${A} ${unit}${n1}，${n2}比${n1}${more ? '多' : '少'} ${d} ${unit}。① ${n2}有多少${unit}？② 两种${category}一共有多少${unit}？（依次填两问答案）`,
        key: `${A}:${d}:${more}:${n1}`,
        ...S([B, total], { labels: ['第①问', '第②问'], unitSuffix: unit }),
        explanation: `第一问：${A} ${more ? '+' : '-'} ${d} = ${B}（${unit}）；第二问：${A} + ${B} = ${total}（${unit}）。`,
        steps: [`第一问求${n2}：${A} ${more ? '+' : '-'} ${d} = ${B}（${unit}）`, `第二问求合计：${A} + ${B} = ${total}（${unit}）`],
      })
    }, ['word_problem', 'two_step']),

    tpl(5, 'give_equal', 3, '移多补少（给几个同样多）', '先算出相差多少，再把相差的一半分给少的一方', (ctx) => {
      const B = ctx.ri(8, 30)
      const k = ctx.ri(3, 9)
      const A = B + 2 * k
      return buildQ(ctx, {
        title: `哥哥有 ${A} 张邮票，弟弟有 ${B} 张邮票。哥哥给弟弟几张，两人的邮票就同样多？`,
        key: `${A}:${B}`,
        visual: {
          component: 'NumberLineSVG',
          props: {
            mode: 'segment',
            segments: 2,
            segmentLabels: [`弟弟 ${B}张`, '相差 ?张'],
            totalLabel: `哥哥 ${A}张`,
          },
        },
        ...S([k], { unitSuffix: '张' }),
        explanation: `两人相差 ${A} - ${B} = ${2 * k} 张，把相差数的一半给弟弟：${2 * k} ÷ 2 = ${k} 张。`,
        steps: [`求相差：${A} - ${B} = ${2 * k}（张）`, `移多补少只需移动相差数的一半：${2 * k} ÷ 2 = ${k}（张）`, `验算：哥哥剩 ${A - k}，弟弟有 ${B + k}，相等`],
      })
    }, ['word_problem', 'transfer']),

    tpl(5, 'queue_overlap', 3, '排队问题（前后加自己 / 第几重复）', '“前有几、后有几”要加 1；“从前第几、从后第几”重复数了自己要减 1', (ctx) => {
      const form = ctx.pick(['around', 'ordinal'])
      const a = ctx.ri(4, 12)
      const b = ctx.ri(4, 12)
      if (form === 'around') {
        const ans = a + b + 1
        return buildQ(ctx, {
          title: `排队时，小步前面有 ${a} 人，后面有 ${b} 人，这一队一共有多少人？`,
          key: `around:${a}:${b}`,
          ...S([ans], { unitSuffix: '人' }),
          explanation: `前面 ${a} 人 + 后面 ${b} 人 + 自己 1 人 = ${ans} 人。`,
          steps: ['“前面有几人、后面有几人”不包含自己', `列式：${a} + ${b} + 1 = ${ans}（人）`],
        })
      }
      const ans = a + b - 1
      return buildQ(ctx, {
        title: `排队时，从前数小步排第 ${a}，从后数小步排第 ${b}，这一队一共有多少人？`,
        key: `ordinal:${a}:${b}`,
        ...S([ans], { unitSuffix: '人' }),
        explanation: `两次都数到了小步，自己被重复数了 1 次：${a} + ${b} - 1 = ${ans} 人。`,
        steps: ['“从前第几”与“从后第几”都包含自己', `自己重复数了一次要减 1：${a} + ${b} - 1 = ${ans}（人）`],
      })
    }, ['word_problem', 'overlap']),

    // ---------------- U6 认识人民币 ----------------
    tpl(6, 'rmb_convert', 1, '人民币复名数换算', '1 元 = 10 角，1 角 = 10 分，元换角添一个 0', (ctx) => {
      const form = ctx.pick(['yuan_to_jiao', 'jiao_to_yuan', 'jiao_to_fen'])
      const y = ctx.ri(1, 9)
      const j = ctx.ri(1, 9)
      const visual = { component: 'AbacusAndCoinSVG', props: { mode: 'coins', coins: [{ label: `${y}元`, count: 1 }, { label: `${j}角`, count: 1 }] } }
      if (form === 'yuan_to_jiao') {
        const ans = 10 * y + j
        return buildQ(ctx, {
          title: `${y} 元 ${j} 角 = ( ? ) 角`,
          key: `${form}:${y}:${j}`,
          visual,
          ...S([ans], { unitSuffix: '角' }),
          explanation: `${y} 元 = ${10 * y} 角，再加 ${j} 角，得 ${ans} 角。`,
          steps: [`1 元 = 10 角，${y} 元 = ${10 * y} 角`, `${10 * y} + ${j} = ${ans}（角）`],
        })
      }
      if (form === 'jiao_to_yuan') {
        const total = 10 * y + j
        return buildQ(ctx, {
          title: `${total} 角 = ( ? ) 元 ( ? ) 角`,
          key: `${form}:${y}:${j}`,
          visual,
          ...S([y, j], { labels: ['元', '角'] }),
          explanation: `${total} 角里面最多有 ${y} 个 10 角（即 ${y} 元），还剩 ${j} 角。`,
          steps: ['10 角 = 1 元', `${total} ÷ 10 = ${y} 元余 ${j} 角`],
        })
      }
      const ans = 10 * j
      return buildQ(ctx, {
        title: `${j} 角 = ( ? ) 分`,
        key: `${form}:${j}`,
        visual: { component: 'AbacusAndCoinSVG', props: { mode: 'coins', coins: [{ label: `${j}角`, count: 1 }] } },
        ...S([ans], { unitSuffix: '分' }),
        explanation: `1 角 = 10 分，${j} 角 = ${j} × 10 = ${ans} 分。`,
        steps: ['1 角 = 10 分', `${j} × 10 = ${ans}（分）`],
      })
    }, ['unit_convert', 'money']),

    tpl(6, 'rmb_change', 2, '欢乐购物街（付钱与找零）', '元加元、角加角，满 10 角换成 1 元；不够减时拆 1 元当 10 角', (ctx) => {
      const y1 = ctx.ri(2, 6), j1 = ctx.ri(1, 9)
      const y2 = ctx.ri(2, 6), j2 = ctx.ri(1, 9)
      const pay = ctx.pick([10, 20])
      const totalJiao = 10 * (y1 + y2) + j1 + j2
      const payable = totalJiao >= pay * 10 ? totalJiao - 100 : totalJiao
      const askPay = ctx.rng() < 0.4
      const yuan = askPay ? Math.floor(payable / 10) : pay - Math.floor(payable / 10) - (payable % 10 > 0 ? 1 : 0)
      const jiao = askPay ? payable % 10 : (payable % 10 === 0 ? 0 : 10 - (payable % 10))
      const visual = {
        component: 'AbacusAndCoinSVG',
        props: { mode: 'coins', coins: [{ label: `${y1}元${j1}角`, count: 1 }, { label: `${y2}元${j2}角`, count: 1 }, { label: `${pay}元`, count: 1 }] },
      }
      return buildQ(ctx, {
        title: askPay
          ? `买一本 ${y1} 元 ${j1} 角的书和一支 ${y2} 元 ${j2} 角的笔，一共应付多少钱？（填元和角）`
          : `买一本 ${y1} 元 ${j1} 角的书和一支 ${y2} 元 ${j2} 角的笔，付 ${pay} 元，应找回多少钱？（填元和角）`,
        key: `${y1}:${j1}:${y2}:${j2}:${pay}:${askPay ? 'pay' : 'change'}`,
        visual,
        ...S([yuan, jiao], { labels: ['元', '角'] }),
        explanation: askPay
          ? `${y1}元${j1}角 + ${y2}元${j2}角 = ${yuan}元${jiao}角。`
          : `应付 ${Math.floor(payable / 10)}元${payable % 10}角，${pay}元 - ${Math.floor(payable / 10)}元${payable % 10}角 = ${yuan}元${jiao}角。`,
        steps: [
          `元加元：${y1} + ${y2} = ${y1 + y2} 元；角加角：${j1} + ${j2} = ${j1 + j2} 角`,
          `满 10 角换 1 元：合计 ${Math.floor(payable / 10)} 元 ${payable % 10} 角`,
          askPay ? `所以应付 ${yuan} 元 ${jiao} 角` : `从 ${pay} 元里减去应付金额，找回 ${yuan} 元 ${jiao} 角`,
        ],
      })
    }, ['money', 'word_problem']),

    tpl(6, 'rmb_exact_pay', 3, '刚好买哪两样（组合凑整）', '固定一件商品，用总钱数减去它的价格，看剩下的是否正好对应另一件', (ctx) => {
      const T = ctx.ri(11, 19)
      let prices, pair
      for (let tries = 0; tries < 60; tries++) {
        const p1 = ctx.ri(2, T - 2)
        const p2 = T - p1
        if (p1 === p2 || p1 < 2 || p2 < 2) continue
        const pool = []
        for (let v = 2; v <= T - 1; v++) {
          if (![p1, p2].includes(v) && v !== T - p1 && v !== T - p2) pool.push(v)
        }
        if (pool.length < 2) continue
        const others = ctx.shuffle(pool).slice(0, 2)
        const cand = ctx.shuffle([p1, p2, ...others])
        let cnt = 0
        for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (cand[i] + cand[j] === T) cnt++
        if (cnt === 1) {
          prices = cand
          pair = [cand.indexOf(p1), cand.indexOf(p2)].sort((a, b) => a - b)
          break
        }
      }
      if (!prices) {
        prices = [2, 3, T - 2, T - 3]
        pair = [0, 2]
      }
      const names = prices.map((_, i) => `${'甲乙丙丁'[i]}商品（${prices[i]}元）`)
      const allPairs = []
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) allPairs.push([i, j])
      const correctLabel = `${'甲乙丙丁'[pair[0]]} + ${'甲乙丙丁'[pair[1]]}`
      const decoys = allPairs
        .filter(([i, j]) => !(i === pair[0] && j === pair[1]))
        .map(([i, j]) => `${'甲乙丙丁'[i]} + ${'甲乙丙丁'[j]}`)
      const ci = C(correctLabel, ctx.shuffle(decoys).slice(0, 3), ctx.rng)
      return buildQ(ctx, {
        title: `我正好有 ${T} 元，四件商品的价格分别是：${names.join('、')}。刚好买哪两样能把钱用完？`,
        key: `${T}:${prices.join(',')}:${correctLabel}`,
        visual: { component: 'AbacusAndCoinSVG', props: { mode: 'coins', coins: prices.map((p) => ({ label: `${p}元`, count: 1 })) } },
        ...ci,
        explanation: `逐对相加检验，只有 ${correctLabel} 的价格和恰好是 ${T} 元：${prices[pair[0]]} + ${prices[pair[1]]} = ${T}（元）。`,
        steps: [`预算是 ${T} 元`, `用 ${T} 减去甲商品价格，检查其余商品价格是否匹配`, `唯一符合的是 ${correctLabel}（${prices[pair[0]]} + ${prices[pair[1]]} = ${T} 元）`],
      })
    }, ['money', 'combinatorics']),

    tpl(6, 'rmb_exchange', 2, '人民币换币张数', '看大面值里包含几个小面值，用总数除以小面值', (ctx) => {
      const big = ctx.pick([20, 50, 100])
      const small = ctx.pick([5, 10, 20].filter((s) => big % s === 0 && s < big))
      const ans = big / small
      return buildQ(ctx, {
        title: `把 1 张 ${big} 元换成 ${small} 元的人民币，可以换几张？`,
        key: `${big}:${small}`,
        visual: { component: 'AbacusAndCoinSVG', props: { mode: 'coins', coins: [{ label: `${big}元`, count: 1 }, { label: `${small}元`, count: Math.min(4, ans) }] } },
        ...S([ans], { unitSuffix: '张' }),
        explanation: `${big} ÷ ${small} = ${ans}，所以可以换 ${ans} 张 ${small} 元。`,
        steps: [`求 ${big} 里面包含几个 ${small}，用除法`, `${big} ÷ ${small} = ${ans}（张）`],
      })
    }, ['money', 'division_intro']),
  ],
}
