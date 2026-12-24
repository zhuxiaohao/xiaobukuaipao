// =========================================================================
// 三年级下册（g3_s2）参数化 Templates：8 单元共 26 个
// 蓝图来源：doc/xiaobukuaipao_parametric_math_engine_agent_spec.md §3.3
// =========================================================================
import { defineTemplate, buildQ, slotInterAndAnswer as S, choiceInterAndAnswer as C } from '../templateFactory.js'
import { decAdd, decSub, decDiv, formatNum } from '../mathHelpers.js'

const TERM = 'g3_s2'
const tpl = (unit, suffix, difficulty, section, methodTip, build, tags = []) =>
  defineTemplate({ id: `${TERM}_u${unit}_${suffix}`, termId: TERM, unit, difficulty, section, methodTip, tags, build })

const WEEKDAYS = ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日']
const SYM = [
  { shape: 'rect', name: '长方形', count: 2 },
  { shape: 'square', name: '正方形', count: 4 },
  { shape: 'triangle', name: '等边三角形', count: 3 },
  { shape: 'circle', name: '圆', count: '无数' },
  { shape: 'parallelogram', name: '平行四边形', count: 0 },
]

export const termConfig = {
  termId: TERM,
  label: '三年级下',
  presets: { quick: 6, standard: 10, challenge: 15 },
  midtermCount: 16,
  finalCount: 24,
  units: [
    { unit: 1, icon: '🦋', title: '轴对称与图形运动', desc: '对称轴、平移旋转与剪纸展开', color: 'rose' },
    { unit: 2, icon: '➗', title: '除数是一位数的除法', desc: '商的位数、商中间有 0、估算与归一归总', color: 'amber' },
    { unit: 3, icon: '📐', title: '长方形和正方形（周长）', desc: '周长正反求、靠墙围篱笆与剪拼转化', color: 'emerald' },
    { unit: 4, icon: '⬜', title: '面积', desc: '面积单位、铺地砖、扩建与重叠面积', color: 'sky' },
    { unit: 5, icon: '📊', title: '复式统计表', desc: '读表求和比差与补全缺失数据', color: 'indigo' },
    { unit: 6, icon: '📅', title: '年、月、日', desc: '平年闰年、24 时计时法、跨天与星期', color: 'violet' },
    { unit: 7, icon: '🔍', title: '小数的初步认识', desc: '小数比较、竖式加减与错看小数点', color: 'orange' },
    { unit: 8, icon: '🔗', title: '数学广角——重叠问题', desc: '容斥求总数与反求重叠长度', color: 'cyan' },
  ],
  templates: [
    // ---------------- U1 轴对称与图形运动 ----------------
    tpl(1, 'symmetry_id', 1, '轴对称图形与对称轴条数', '对折后两边完全重合就是轴对称图形，平行四边形不是轴对称图形', (ctx) => {
      const item = ctx.pick(SYM)
      const askCount = ctx.rng() < 0.7
      const visual = { component: 'Geometry2DSVG', props: { mode: 'symmetry', params: { shape: item.shape } } }
      if (askCount) {
        const correct = `${item.count}条`
        const decoys = ctx.shuffle(['0条', '1条', '2条', '3条', '4条', '无数条'].filter((x) => x !== correct)).slice(0, 3)
        const ci = C(correct, decoys, ctx.rng)
        return buildQ(ctx, {
          title: `下面图形（${item.name}）有几条对称轴？`,
          key: `count:${item.shape}:${correct}:${decoys.join(',')}`,
          visual,
          ...ci,
          explanation: `${item.name}有 ${item.count} 条对称轴。`,
          steps: ['试着沿不同方向对折，看两边能否完全重合', `数出所有折痕：${item.name}有 ${item.count} 条对称轴`],
        })
      }
      const correct = item.count === 0 ? '不是轴对称图形' : '是轴对称图形'
      const ci = C(correct, ['不是轴对称图形', '是轴对称图形'].filter((x) => x !== correct), ctx.rng)
      return buildQ(ctx, {
        title: `${item.name}是不是轴对称图形？`,
        key: `is:${item.shape}:${correct}`,
        visual,
        ...ci,
        explanation: `${item.name}${item.count === 0 ? '对折后两边不能完全重合，不是轴对称图形' : '沿对称轴对折两边完全重合，是轴对称图形'}。`,
        steps: ['沿任一直线对折，检验两边能否完全重合', `结论：${correct}`],
      })
    }, ['symmetry']),

    tpl(1, 'translate_rotate', 1, '平移与旋转现象辨析', '平移沿直线移动方向不变；旋转绕着固定点或轴转动', (ctx) => {
      const translations = ['电梯上下升降', '推拉窗左右滑动', '抽屉推拉', '传送带运送箱子']
      const rotations = ['风车转动', '时钟指针走动', '旋转门转动', '摩天轮转动']
      const want = ctx.pick(['平移', '旋转'])
      const pool = want === '平移' ? translations : rotations
      const other = want === '平移' ? rotations : translations
      const correct = ctx.pick(pool)
      const decoys = ctx.shuffle([...other.slice(0, 2), ...pool.filter((x) => x !== correct).slice(0, 1)])
      const ci = C(correct, decoys, ctx.rng)
      return buildQ(ctx, {
        title: `下面现象中，属于「${want}」的是哪一个？`,
        key: `${want}:${correct}:${decoys.join(',')}`,
        ...ci,
        explanation: `${correct}是${want}现象；${want === '平移' ? '平移沿直线移动，方向不变' : '旋转绕固定点或轴转动'}。`,
        steps: [`判断标准：${want === '平移' ? '沿直线移动、方向不变' : '绕固定点或轴转动'}`, `逐项分析，只有「${correct}」符合`],
      })
    }, ['motion']),

    tpl(1, 'paper_cut', 3, '剪纸展开图形推理', '找准折痕就是对称轴，展开后左右镜像对称', (ctx) => {
      const patterns = [
        { name: '半圆', mirror: '完整的圆' },
        { name: '直角三角形', mirror: '等腰三角形' },
        { name: '半个爱心', mirror: '完整的爱心' },
        { name: '半个五角星', mirror: '完整的五角星' },
        { name: '长方形的一半', mirror: '长方形' },
      ]
      const item = ctx.pick(patterns)
      const decoys = ctx.shuffle(patterns.filter((p) => p.name !== item.name).map((p) => p.mirror)).slice(0, 3)
      const ci = C(item.mirror, decoys, ctx.rng)
      return buildQ(ctx, {
        title: `把一张纸沿竖直虚线对折，在折痕一侧剪出「${item.name}」，展开后得到的完整图形是什么？`,
        key: `${item.name}:${item.mirror}:${decoys.join(',')}`,
        visual: { component: 'HundredGridSVG', props: { mode: 'grid_rotate', rows: 5, cols: 5, axis: 'vertical', shapes: [{ points: [[2, 1], [2, 3], [4, 3]], dashed: true }] } },
        ...ci,
        explanation: `折痕是对称轴，展开后左右两侧互为镜像，得到「${item.mirror}」。`,
        steps: ['折痕就是对称轴', '把剪出的形状沿对称轴做镜像', `展开后是「${item.mirror}」`],
      })
    }, ['symmetry', 'paper_cut']),

    // ---------------- U2 除数是一位数的除法 ----------------
    tpl(2, 'div_digits', 2, '判断商是几位数（□ 里填几）', '比较被除数最高位和除数：大于等于除数商是三位数，小于除数商是两位数', (ctx) => {
      const d = ctx.ri(4, 9)
      const tail = ctx.ri(0, 9) * 10 + ctx.ri(0, 9)
      const askThree = ctx.rng() < 0.5
      const ans = askThree ? d : d - 1
      return buildQ(ctx, {
        title: `□${String(tail).padStart(2, '0')} ÷ ${d}，要使商是${askThree ? '三' : '两'}位数，□ 里${askThree ? '最小' : '最大'}填几？`,
        key: `${d}:${tail}:${askThree ? '3' : '2'}`,
        ...S([ans]),
        explanation: `百位上的数与除数 ${d} 比较：${askThree ? `要商三位数，百位 ≥ ${d}，最小填 ${d}` : `要商两位数，百位 < ${d}，最大填 ${d - 1}`}。`,
        steps: [`除数是 ${d}`, askThree ? `百位 ≥ ${d} 时商是三位数，最小填 ${d}` : `百位 < ${d} 时商是两位数，最大填 ${d - 1}`, `验证：${ans}${String(tail).padStart(2, '0')} ÷ ${d}`],
      })
    }, ['division', 'place_value']),

    tpl(2, 'div_zero_mid', 2, '商中间或末尾有 0 的除法', '除到哪一位不够商 1，就在那一位上商 0 占位', (ctx) => {
      const d = ctx.ri(3, 8)
      const a = ctx.ri(1, 9)
      const midZero = ctx.rng() < 0.5
      const q = midZero ? 100 * a + ctx.ri(1, d - 1) : 100 * a + 10 * ctx.ri(1, 9)
      const N = d * q
      return buildQ(ctx, {
        title: `列竖式计算：${N} ÷ ${d} = ?`,
        key: `${d}:${q}:${midZero ? 'mid' : 'end'}`,
        visual: { component: 'VerticalAlgoSVG', props: { op: '÷', top: N, bottom: d, result: '', unknowns: [{ row: 'result', col: midZero ? 1 : 0, symbol: '?' }] } },
        ...S([q]),
        explanation: `${N} ÷ ${d} = ${q}，${midZero ? '十位不够商 1，要商 0 占位' : '个位不够商 1，要商 0 占位'}。`,
        steps: [`从最高位除起：${N} ÷ ${d} = ${q}`, `${midZero ? '十位' : '个位'}上商 0 占位`, `验算：${q} × ${d} = ${N}`],
      })
    }, ['division', 'zero_placeholder']),

    tpl(2, 'div_estimate', 1, '一位数除法估算', '把被除数看成最接近且能被除数整除的整百或几百几十数', (ctx) => {
      const d = ctx.ri(3, 9)
      const k = ctx.ri(2, 12)
      const base = d * 10 * k
      const delta = ctx.ri(1, 4)
      const sign = ctx.pick([-1, 1])
      const N = base + sign * delta
      const est = base / d
      return buildQ(ctx, {
        title: `估算：${N} ÷ ${d} ≈ ?（把 ${N} 看成最接近的能被 ${d} 整除的整十数）`,
        key: `${d}:${k}:${delta}:${sign}`,
        ...S([est]),
        explanation: `把 ${N} 看成 ${base}，${base} ÷ ${d} = ${est}，所以估算结果约是 ${est}。`,
        steps: [`找最接近 ${N} 且是 ${d} 的倍数的整十数：${base}`, `${base} ÷ ${d} = ${est}`],
      })
    }, ['division', 'estimate']),

    tpl(2, 'unitary_method', 3, '归一与归总两步应用题', '归一先用除法求“1 份量”；归总先用乘法求“总量”', (ctx) => {
      const form = ctx.pick(['unitary', 'total'])
      if (form === 'unitary') {
        const u = ctx.ri(12, 35)
        const n1 = ctx.ri(2, 5)
        const n2 = ctx.ri(3, 7)
        const ans = u * n2
        return buildQ(ctx, {
          title: `${n1} 台机器每小时共生产 ${u * n1} 个零件。照这样计算，${n2} 台机器每小时生产多少个零件？`,
          key: `unitary:${u}:${n1}:${n2}`,
          ...S([ans], { unitSuffix: '个' }),
          explanation: `先求 1 台机器每小时生产 ${u * n1} ÷ ${n1} = ${u} 个，再求 ${n2} 台：${u} × ${n2} = ${ans} 个。`,
          steps: [`归一：${u * n1} ÷ ${n1} = ${u}（个/台）`, `扩大：${u} × ${n2} = ${ans}（个）`],
        })
      }
      const a = ctx.ri(3, 8)
      const b = ctx.ri(4, 9)
      const T = a * b
      const divs = []
      for (let c = 2; c <= 9; c++) if (T % c === 0 && c !== a) divs.push(c)
      const c = ctx.pick(divs.length ? divs : [a])
      const ans = T / c
      return buildQ(ctx, {
        title: `同学们排队做操，每行 ${a} 人，正好排 ${b} 行。如果改成每行 ${c} 人，可以排几行？`,
        key: `total:${a}:${b}:${c}`,
        ...S([ans], { unitSuffix: '行' }),
        explanation: `先求总人数 ${a} × ${b} = ${T} 人，再按每行 ${c} 人排：${T} ÷ ${c} = ${ans} 行。`,
        steps: [`归总：总人数 = ${a} × ${b} = ${T}（人）`, `重新分组：${T} ÷ ${c} = ${ans}（行）`],
      })
    }, ['word_problem', 'unitary']),

    // ---------------- U3 长方形和正方形（周长） ----------------
    tpl(3, 'rect_perim', 1, '长方形和正方形周长（正反求）', '长方形周长 = (长+宽)×2；已知周长求宽先除以 2 再减长', (ctx) => {
      const a = ctx.ri(8, 25)
      const b = ctx.ri(4, a - 2)
      const P = 2 * (a + b)
      const reverse = ctx.rng() < 0.4
      const visual = { component: 'Geometry2DSVG', props: { mode: 'rect_dim', params: { a, b, labelA: reverse ? `长 ${a} 米` : `${a} 米`, labelB: reverse ? '宽 ?' : `${b} 米` } } }
      if (reverse) {
        return buildQ(ctx, {
          title: `一个长方形周长是 ${P} 米，长是 ${a} 米，它的宽是多少米？`,
          key: `rev:${a}:${b}`,
          visual,
          ...S([b], { unitSuffix: '米' }),
          explanation: `周长 ÷ 2 = ${P} ÷ 2 = ${a + b}（长与宽的和），宽 = ${a + b} - ${a} = ${b} 米。`,
          steps: [`长 + 宽 = ${P} ÷ 2 = ${a + b}（米）`, `宽 = ${a + b} - ${a} = ${b}（米）`],
        })
      }
      return buildQ(ctx, {
        title: `一个长方形长 ${a} 米、宽 ${b} 米，它的周长是多少米？`,
        key: `fwd:${a}:${b}`,
        visual,
        ...S([P], { unitSuffix: '米' }),
        explanation: `周长 = (${a} + ${b}) × 2 = ${P} 米。`,
        steps: [`长 + 宽 = ${a} + ${b} = ${a + b}（米）`, `周长 = ${a + b} × 2 = ${P}（米）`],
      })
    }, ['perimeter']),

    tpl(3, 'wall_fence', 2, '靠墙围篱笆最短问题', '要使篱笆最短，应把长边靠墙，只需算 1 条长 + 2 条宽', (ctx) => {
      const a = ctx.ri(12, 25)
      const b = ctx.ri(4, a - 3)
      const ans = a + 2 * b
      return buildQ(ctx, {
        title: `用篱笆靠墙围一个长 ${a} 米、宽 ${b} 米的长方形菜园，最少需要多长篱笆？`,
        key: `${a}:${b}`,
        visual: { component: 'Geometry2DSVG', props: { mode: 'rect_dim', params: { a, b, wallSide: 'bottom', labelA: `${a}米`, labelB: `${b}米` } } },
        ...S([ans], { unitSuffix: '米' }),
        explanation: `让长边 ${a} 米靠墙，只需围 1 条长和 2 条宽：${a} + ${b} × 2 = ${ans} 米。`,
        steps: ['长边靠墙用的篱笆最短', `列式：${a} + ${b} × 2 = ${ans}（米）`],
      })
    }, ['perimeter', 'optimization']),

    tpl(3, 'cut_max_sq', 3, '长方形剪最大正方形（求剩余周长）', '最大正方形的边长等于原长方形的宽，画图算出剩余部分的新长和新宽', (ctx) => {
      const a = ctx.ri(12, 24)
      const b = ctx.ri(6, a - 3)
      const restLen = a - b
      const ans = 2 * (b + restLen)
      return buildQ(ctx, {
        title: `从长 ${a} 厘米、宽 ${b} 厘米的长方形中剪下一个最大的正方形，剩下部分的周长是多少厘米？`,
        key: `${a}:${b}`,
        visual: { component: 'Geometry2DSVG', props: { mode: 'rect_dim', params: { a, b, cut: b, labelA: `${a}厘米`, labelB: `${b}厘米` } } },
        ...S([ans], { unitSuffix: '厘米' }),
        explanation: `最大正方形边长是 ${b} 厘米，剩下长方形长 ${b} 厘米、宽 ${a - b} 厘米，周长 = (${b} + ${a - b}) × 2 = ${ans} 厘米（恰好等于 2 × 原长）。`,
        steps: [`最大正方形边长 = 原宽 = ${b} 厘米`, `剩余长方形尺寸：${b} 厘米 × ${a - b} 厘米`, `周长 = (${b} + ${a - b}) × 2 = ${ans} 厘米`],
      })
    }, ['perimeter', 'cut']),

    tpl(3, 'stair_perim', 3, '凹凸/阶梯图形平移转化求周长', '用平移法把不规则线段移成完整长方形，凹进去的两条边别忘加上', (ctx) => {
      const a = ctx.ri(12, 24)
      const b = ctx.ri(6, 14)
      const notch = ctx.rng() < 0.5
      const h = ctx.ri(2, 5)
      const ans = notch ? 2 * (a + b) + 2 * h : 2 * (a + b)
      return buildQ(ctx, {
        title: notch
          ? `一个长 ${a} 厘米、宽 ${b} 厘米的长方形，在一条边上凹进去深 ${h} 厘米的缺口，它的周长是多少厘米？`
          : `一个阶梯形的外框长 ${a} 厘米、宽 ${b} 厘米，沿折线把凹凸线段平移后，它的周长是多少厘米？`,
        key: `${notch ? 'notch' : 'stair'}:${a}:${b}:${h}`,
        visual: { component: 'Geometry2DSVG', props: { mode: 'stair', params: { a, b, notch, h }, note: notch ? `凹槽深 ${h} 厘米` : '用平移法转化为长方形' } },
        ...S([ans], { unitSuffix: '厘米' }),
        explanation: notch
          ? `平移后为 ${a}×${b} 的长方形周长 ${2 * (a + b)}，再加凹槽两条竖边 ${2 * h}，共 ${ans} 厘米。`
          : `把阶梯线段平移可拼成长 ${a}、宽 ${b} 的长方形，周长 = (${a} + ${b}) × 2 = ${ans} 厘米。`,
        steps: notch
          ? [`长方形外框周长 = (${a} + ${b}) × 2 = ${2 * (a + b)} 厘米`, `凹槽多出两条深 ${h} 厘米的竖边`, `总周长 = ${2 * (a + b)} + ${2 * h} = ${ans} 厘米`]
          : ['用平移法把阶梯横竖线段分别移到外框', `转化为长 ${a}、宽 ${b} 的长方形`, `周长 = (${a} + ${b}) × 2 = ${ans} 厘米`],
      })
    }, ['perimeter', 'transformation']),

    // ---------------- U4 面积 ----------------
    tpl(4, 'area_unit', 1, '面积单位换算', '相邻常用面积单位进率是 100，大化小乘 100，小化大除以 100', (ctx) => {
      const pairs = [
        ['平方米', '平方分米', 100], ['平方分米', '平方厘米', 100], ['平方米', '平方厘米', 10000],
      ]
      const [big, small, rate] = ctx.pick(pairs)
      const k = ctx.ri(2, 9)
      const toSmall = ctx.rng() < 0.5
      const ans = toSmall ? k * rate : k
      const qBig = toSmall ? k : k * rate
      return buildQ(ctx, {
        title: toSmall ? `${k} ${big} = ( ? ) ${small}` : `${k * rate} ${small} = ( ? ) ${big}`,
        key: `${big}:${small}:${rate}:${k}:${toSmall ? 's' : 'b'}`,
        ...S([ans], { unitSuffix: toSmall ? small : big }),
        explanation: `1 ${big} = ${rate} ${small}，${toSmall ? `${k} × ${rate} = ${ans}` : `${k * rate} ÷ ${rate} = ${ans}`}。`,
        steps: [`相邻面积单位进率是 100，跨级是 10000`, `1 ${big} = ${rate} ${small}`, `${toSmall ? '大化小乘进率' : '小化大除以进率'}：${ans}`],
      })
    }, ['unit_convert', 'area']),

    tpl(4, 'area_basic', 2, '长方形和正方形面积（含铺地砖）', '铺地砖先统一单位，再用房间总面积除以一块地砖的面积', (ctx) => {
      const s = ctx.pick([2, 5])
      const m = ctx.ri(3, 8)
      const n = ctx.ri(3, 8)
      const A = s * m
      const B = s * n
      const ans = m * n
      return buildQ(ctx, {
        title: `一间教室长 ${A} 米、宽 ${B} 米，用边长 ${s} 分米的正方形地砖铺地，一共需要多少块地砖？`,
        key: `${s}:${A}:${B}`,
        visual: { component: 'Geometry2DSVG', props: { mode: 'rect_dim', params: { a: A, b: B, labelA: `${A}米`, labelB: `${B}米` } } },
        ...S([ans], { unitSuffix: '块' }),
        explanation: `先统一单位：${A} 米 = ${A * 10} 分米，${B} 米 = ${B * 10} 分米；房间面积 ${A * 10} × ${B * 10} = ${A * B * 100} 平方分米，一块砖 ${s} × ${s} = ${s * s} 平方分米，共 ${ans} 块。`,
        steps: [`统一成分米：长 ${A * 10} 分米，宽 ${B * 10} 分米`, `沿长可铺 ${A * 10} ÷ ${s} = ${m} 块，沿宽可铺 ${B * 10} ÷ ${s} = ${n} 块`, `共需 ${m} × ${n} = ${ans} 块`],
      })
    }, ['area', 'unit_convert']),

    tpl(4, 'area_expand', 3, '长/宽增加求原面积（冲A）', '画图看增加的小长方形：增加的面积 ÷ 增加的长 = 原来的宽', (ctx) => {
      const a = ctx.ri(8, 20)
      const b = ctx.ri(5, 14)
      const da = ctx.ri(2, 6)
      const dS = da * b
      const ans = a * b
      return buildQ(ctx, {
        title: `一个长方形长 ${a} 米。如果长增加 ${da} 米，面积就增加 ${dS} 平方米。原来这个长方形的面积是多少平方米？`,
        key: `${a}:${b}:${da}`,
        visual: { component: 'Geometry2DSVG', props: { mode: 'rect_dim', params: { a: a + da, b, cut: a, labelA: `原长 ${a} 米 + ${da} 米`, labelB: `${b} 米` } } },
        ...S([ans], { unitSuffix: '平方米' }),
        explanation: `增加的面积是「${da} × 原宽」，所以原宽 = ${dS} ÷ ${da} = ${b} 米，原面积 = ${a} × ${b} = ${ans} 平方米。`,
        steps: [`增加的小长方形面积 = ${dS} 平方米，长 = ${da} 米`, `原宽 = ${dS} ÷ ${da} = ${b}（米）`, `原面积 = ${a} × ${b} = ${ans}（平方米）`],
      })
    }, ['area', 'reverse_calc']),

    tpl(4, 'area_overlap', 3, '两个长方形重叠阴影/总面积', '重叠部分被算了两次，总覆盖面积等于两块面积之和减去重叠面积', (ctx) => {
      const a1 = ctx.ri(8, 16), b1 = ctx.ri(6, 12)
      const a2 = ctx.ri(8, 16), b2 = ctx.ri(6, 12)
      const ow = ctx.ri(2, Math.min(a1, a2) - 2)
      const oh = ctx.ri(2, Math.min(b1, b2) - 2)
      const s1 = a1 * b1, s2 = a2 * b2, so = ow * oh
      const ans = s1 + s2 - so
      return buildQ(ctx, {
        title: `两块长方形纸板，第一块长 ${a1} 厘米宽 ${b1} 厘米，第二块长 ${a2} 厘米宽 ${b2} 厘米。把它们钉在一起，重叠部分长 ${ow} 厘米宽 ${oh} 厘米，钉好后覆盖的总面积是多少平方厘米？`,
        key: `${a1}:${b1}:${a2}:${b2}:${ow}:${oh}`,
        visual: { component: 'Geometry2DSVG', props: { mode: 'rect_dim', params: { overlap: true, a: a1, b: a2 } } },
        ...S([ans], { unitSuffix: '平方厘米' }),
        explanation: `总面积 = ${s1} + ${s2} - ${so} = ${ans} 平方厘米。`,
        steps: [`第一块面积 = ${a1} × ${b1} = ${s1}`, `第二块面积 = ${a2} × ${b2} = ${s2}`, `减去重复计算的重叠面积 ${ow} × ${oh} = ${so}`, `总面积 = ${s1} + ${s2} - ${so} = ${ans}`],
      })
    }, ['area', 'overlap']),

    // ---------------- U5 复式统计表 ----------------
    tpl(5, 'double_table', 1, '复式统计表读数与求和/比差', '先横看项目、竖看分组，找准交叉格再计算', (ctx) => {
      const categories = ['阅读', '运动', '画画', '音乐']
      const boys = categories.map(() => ctx.ri(5, 20))
      const girls = categories.map(() => ctx.ri(5, 20))
      const ask = ctx.pick(['row_total', 'col_diff', 'max'])
      let title, ans, unit, diffIdx = -1
      if (ask === 'row_total') {
        ans = boys.reduce((a, b) => a + b, 0)
        title = '复式统计表记录了男生四项活动人数，男生一共有多少人？'
        unit = '人'
      } else if (ask === 'col_diff') {
        diffIdx = ctx.ri(0, 3)
        ans = Math.abs(boys[diffIdx] - girls[diffIdx])
        title = `在「${categories[diffIdx]}」这项活动中，男生和女生相差多少人？`
        unit = '人'
      } else {
        const totals = categories.map((_, i) => boys[i] + girls[i])
        const max = Math.max(...totals)
        const idx = totals.indexOf(max)
        title = '合计人数最多的活动是哪一项？'
        return buildQ(ctx, {
          title,
          key: `max:${boys.join(',')}:${girls.join(',')}`,
          visual: { component: 'DataChartSVG', props: { mode: 'double_table', title: '最喜欢的活动（人数）', categories, series: [{ name: '男生', values: boys }, { name: '女生', values: girls }], showTotal: true } },
          ...C(categories[idx], categories.filter((c) => c !== categories[idx]), ctx.rng),
          explanation: `各项合计分别是 ${categories.map((c, i) => `${c} ${totals[i]} 人`).join('、')}，最多的是「${categories[idx]}」。`,
          steps: ['分别计算每项男生 + 女生人数', '比较四个合计，找出最大值', `最多的是「${categories[idx]}」`],
        })
      }
      return buildQ(ctx, {
        title,
        key: `${ask}:${boys.join(',')}:${girls.join(',')}`,
        visual: { component: 'DataChartSVG', props: { mode: 'double_table', title: '最喜欢的活动（人数）', categories, series: [{ name: '男生', values: boys }, { name: '女生', values: girls }], showTotal: true } },
        ...S([ans], { unitSuffix: unit }),
        explanation: ask === 'row_total'
          ? `男生总人数 = ${boys.join(' + ')} = ${ans} 人。`
          : `「${categories[diffIdx]}」男生 ${boys[diffIdx]} 人、女生 ${girls[diffIdx]} 人，相差 ${ans} 人。`,
        steps: ask === 'row_total'
          ? ['横看男生这一行，把四项人数相加', `${boys.join(' + ')} = ${ans}（人）`]
          : [`找到「${categories[diffIdx]}」男生 ${boys[diffIdx]} 人与女生 ${girls[diffIdx]} 人`, `求相差用大数减小数：得 ${ans} 人`],
      })
    }, ['statistics', 'table']),

    tpl(5, 'table_missing', 2, '复式统计表补全缺失项', '用该行（或该列）的总计减去已知各项即可求出空缺数', (ctx) => {
      const categories = ['阅读', '运动', '画画', '音乐']
      const rowIdx = ctx.ri(0, 1)
      const colIdx = ctx.ri(0, 3)
      const vals = [[], []]
      for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) vals[r][c] = ctx.ri(4, 18)
      const missing = vals[rowIdx][colIdx]
      const total = vals[rowIdx].reduce((a, b) => a + b, 0)
      const knownSum = total - missing
      const series = [
        { name: '男生', values: vals[0] },
        { name: '女生', values: vals[1] },
      ]
      return buildQ(ctx, {
        title: `复式统计表中「${rowIdx === 0 ? '男生' : '女生'}」这一行合计是 ${total} 人，其中「${categories[colIdx]}」一格的数被遮住了，这一格应填几？`,
        key: `${rowIdx}:${colIdx}:${vals.map((r) => r.join(',')).join('|')}`,
        visual: { component: 'DataChartSVG', props: { mode: 'double_table', title: '最喜欢的活动（人数）', categories, series, showTotal: true, missingCell: { row: rowIdx + 1, col: colIdx + 1 } } },
        ...S([missing], { unitSuffix: '人' }),
        explanation: `用合计减去其余三项：${total} - ${knownSum} = ${missing} 人。`,
        steps: [`该行总计为 ${total} 人`, `已知三项之和为 ${knownSum} 人`, `缺失项 = ${total} - ${knownSum} = ${missing}（人）`],
      })
    }, ['statistics', 'reverse_calc']),

    // ---------------- U6 年、月、日 ----------------
    tpl(6, 'leap_year', 1, '平年与闰年判定（含整百年）', '普通年能被 4 整除是闰年；整百年必须能被 400 整除才是闰年', (ctx) => {
      const leaps = [1996, 2000, 2004, 2008, 2012, 2016, 2020, 2024, 2028]
      const plains = [1900, 2100, 1999, 2001, 2002, 2003, 2005, 2010, 2019, 2023, 2025]
      const leap = ctx.pick(leaps)
      const decoys = ctx.shuffle(plains).slice(0, 3)
      const ci = C(leap, decoys.map(String), ctx.rng)
      return buildQ(ctx, {
        title: '下面哪个年份是闰年？',
        key: `${leap}:${decoys.join(',')}`,
        ...ci,
        explanation: `${leap}${leap % 400 === 0 ? '是整百年且能被 400 整除' : '能被 4 整除且不是整百年'}，所以是闰年；其余都是平年（注意 1900、2100 是整百年但不能被 400 整除）。`,
        steps: ['普通年份 ÷ 4 无余数即闰年；整百年份要 ÷ 400 无余数', '逐项检验四个年份', `只有 ${leap} 是闰年`],
      })
    }, ['calendar']),

    tpl(6, '24h_convert', 1, '12 时与 24 时计时法互化', '下午/晚上转 24 时计时法：去掉时间词，小时数加 12', (ctx) => {
      const h = ctx.ri(1, 11)
      const m = ctx.pick([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55])
      const to24 = ctx.rng() < 0.7
      if (to24) {
        return buildQ(ctx, {
          title: `下午 ${h}:${String(m).padStart(2, '0')} 用 24 时计时法表示是几时几分？（填时、分）`,
          key: `to24:${h}:${m}`,
          visual: { component: 'ClockSVG', props: { hour: h, minute: m } },
          ...S([h + 12, m], { labels: ['时', '分'] }),
          explanation: `下午时刻换 24 时计时法，小时加 12：${h} + 12 = ${h + 12}，所以是 ${h + 12}:${String(m).padStart(2, '0')}。`,
          steps: ['保留分钟数不变', `小时数加 12：${h} + 12 = ${h + 12}`, `得 ${h + 12} 时 ${m} 分`],
        })
      }
      return buildQ(ctx, {
        title: `24 时计时法的 ${h + 12}:${String(m).padStart(2, '0')} 用普通计时法（下午/晚上）怎么表示？（填时、分）`,
        key: `to12:${h}:${m}`,
        visual: { component: 'ClockSVG', props: { hour: h, minute: m } },
        ...S([h, m], { labels: ['下午/晚上几时', '分'] }),
        explanation: `${h + 12} - 12 = ${h}，所以是下午（晚上）${h}:${String(m).padStart(2, '0')}。`,
        steps: ['小时数减去 12 并加上「下午」或「晚上」', `${h + 12} - 12 = ${h}`, `得下午 ${h} 时 ${m} 分`],
      })
    }, ['clock', 'time_format']),

    tpl(6, 'cross_day', 3, '跨午夜/跨日经过时间计算', '跨天时间分两段算：先算第一天到 24 时，再加第二天的时间', (ctx) => {
      const h1 = ctx.ri(20, 23)
      const m1 = ctx.pick([0, 10, 15, 20, 30, 40, 45])
      const h2 = ctx.ri(5, 8)
      const m2 = ctx.pick([0, 10, 15, 20, 30, 40, 45])
      const total = (24 * 60 - (h1 * 60 + m1)) + (h2 * 60 + m2)
      const H = Math.floor(total / 60)
      const M = total % 60
      return buildQ(ctx, {
        title: `一场电影从昨晚 ${h1}:${String(m1).padStart(2, '0')} 开始，到次日 ${h2}:${String(m2).padStart(2, '0')} 结束，一共经过多少时间？（填小时、分钟）`,
        key: `${h1}:${m1}:${h2}:${m2}`,
        visual: { component: 'NumberLineSVG', props: { mode: 'segment', segments: 2, segmentLabels: [`到 24:00`, `次日 ${h2}:${String(m2).padStart(2, '0')}`], totalLabel: '跨天分两段计算' } },
        ...S([H, M], { labels: ['小时', '分钟'] }),
        explanation: `第一天到 24:00 经过 ${24 * 60 - (h1 * 60 + m1)} 分，次日经过 ${h2 * 60 + m2} 分，共 ${total} 分 = ${H} 小时 ${M} 分。`,
        steps: [`第一段：24:00 - ${h1}:${String(m1).padStart(2, '0')} = ${24 * 60 - (h1 * 60 + m1)} 分`, `第二段：次日 0:00 到 ${h2}:${String(m2).padStart(2, '0')} = ${h2 * 60 + m2} 分`, `合计 ${total} 分 = ${H} 小时 ${M} 分`],
      })
    }, ['clock', 'cross_day']),

    tpl(6, 'weekday_calc', 3, '日历推算星期几', '经过天数 = 结束日期 - 开始日期，除以 7 看余数往后推', (ctx) => {
      const w = ctx.ri(1, 7)
      const d = ctx.ri(15, 31)
      const ansIdx = (w - 1 + d - 1) % 7
      const correct = WEEKDAYS[ansIdx]
      const decoys = ctx.shuffle(WEEKDAYS.filter((_, i) => i !== ansIdx)).slice(0, 3)
      const ci = C(correct, decoys, ctx.rng)
      return buildQ(ctx, {
        title: `某月 1 日是${WEEKDAYS[w - 1]}，这个月 ${d} 日是星期几？`,
        key: `${w}:${d}:${correct}`,
        ...ci,
        explanation: `从 1 日到 ${d} 日经过了 ${d - 1} 天，${d - 1} ÷ 7 余 ${(d - 1) % 7}，从${WEEKDAYS[w - 1]}往后推 ${(d - 1) % 7} 天是${correct}。`,
        steps: [`经过天数 = ${d} - 1 = ${d - 1} 天`, `${d - 1} ÷ 7 = ${Math.floor((d - 1) / 7)} …… ${(d - 1) % 7}`, `往后推 ${(d - 1) % 7} 天：${correct}`],
      })
    }, ['calendar', 'modulo']),

    // ---------------- U7 小数的初步认识 ----------------
    tpl(7, 'dec_compare', 1, '一位小数大小比较（含单位）', '先比整数部分，整数相同再比小数部分第一位；有单位先统一', (ctx) => {
      const withUnit = ctx.rng() < 0.4
      let left, right, leftTxt, rightTxt, op, leftVal, rightVal
      if (withUnit) {
        const m = ctx.ri(1, 9)
        const dm = ctx.ri(1, 9)
        const leftDm = m * 10 + dm
        const rightDm = leftDm + ctx.pick([-10, -2, 2, 10])
        leftTxt = `${formatNum(decDiv(leftDm, 10, 1))} 米`
        rightTxt = `${rightDm} 分米`
        leftVal = leftDm / 10
        rightVal = rightDm / 10
        op = leftDm > rightDm ? '>' : '<'
      } else {
        const a = ctx.ri(0, 9) * 10 + ctx.ri(0, 9)
        const b = a + ctx.pick([-15, -3, 3, 15])
        left = formatNum(decDiv(a, 10, 1))
        right = formatNum(decDiv(b, 10, 1))
        leftTxt = left
        rightTxt = right
        leftVal = a / 10
        rightVal = b / 10
        op = a > b ? '>' : '<'
      }
      return buildQ(ctx, {
        title: `比较大小：${leftTxt} ○ ${rightTxt}，○ 里填 > 还是 < ？`,
        key: `${leftTxt}:${rightTxt}:${op}`,
        visual: { component: 'NumberLineSVG', props: { mode: 'standard', min: 0, max: 12, step: 1, points: [{ value: Math.min(11, leftVal), label: leftTxt }, { value: Math.min(11, rightVal), label: rightTxt }] } },
        ...S([op], { keyboardType: 'compare' }),
        explanation: `统一比较数值：${leftTxt} ${op} ${rightTxt}，所以填「${op}」。`,
        steps: [withUnit ? '1 米 = 10 分米，先统一单位' : '先比整数部分，再比小数部分', `比较得到 ${leftTxt} ${op} ${rightTxt}`],
      })
    }, ['decimal', 'compare']),

    tpl(7, 'dec_add_sub', 2, '一位小数竖式加减（含整数减小数）', '小数点对齐就是相同数位对齐；整数减小数把整数补成 .0', (ctx) => {
      const isAdd = ctx.rng() < 0.5
      const borrowCase = !isAdd && ctx.rng() < 0.5
      let a, b, ans, op
      if (isAdd) {
        a = decAdd(ctx.ri(2, 12), decDiv(ctx.ri(0, 9), 10, 1), 1)
        b = decAdd(ctx.ri(1, 9), decDiv(ctx.ri(1, 9), 10, 1), 1)
        ans = decAdd(a, b, 1)
        op = '+'
      } else if (borrowCase) {
        a = String(ctx.ri(8, 15))
        b = decAdd(ctx.ri(1, 6), decDiv(ctx.ri(1, 9), 10, 1), 1)
        ans = decSub(a, b, 1)
        op = '-'
      } else {
        a = decAdd(ctx.ri(8, 15), decDiv(ctx.ri(1, 9), 10, 1), 1)
        b = decAdd(ctx.ri(1, 5), decDiv(ctx.ri(1, 9), 10, 1), 1)
        if (Number(decSub(a, b, 1)) < 0) [a, b] = [b, a]
        ans = decSub(a, b, 1)
        op = '-'
      }
      return buildQ(ctx, {
        title: `列竖式计算：${a} ${op} ${b} = ?`,
        key: `${op}:${a}:${b}`,
        visual: { component: 'VerticalAlgoSVG', props: { op, top: a, bottom: b, result: '', isDecimal: true } },
        ...S([ans], { keyboardType: 'decimal', matchMode: 'numeric', tolerance: 0.001 }),
        explanation: `小数点对齐，从最低位算起：${a} ${op} ${b} = ${ans}。`,
        steps: ['小数点对齐（整数末尾补 .0）', `按整数加减法逐位计算并点上小数点`, `得 ${ans}`],
      })
    }, ['decimal', 'vertical_calc']),

    tpl(7, 'dec_wrong_dot', 3, '错看小数位/错加反推原数', '先用错误结果倒推出另一个没看错的数，再代回正确算式', (ctx) => {
      const a = ctx.ri(5, 20)
      const bTenths = ctx.ri(1, 9)
      const b = formatNum(decDiv(bTenths, 10, 1))
      const mul10 = ctx.rng() < 0.6
      const wrongB = mul10 ? String(bTenths) : formatNum(decDiv(bTenths, 100, 2))
      const wrongSum = formatNum(decAdd(a, wrongB, 2))
      const correctSum = formatNum(decAdd(a, b, 1))
      return buildQ(ctx, {
        title: `计算 ${a} + 一个数时，把加数的小数点${mul10 ? '向右错移了一位' : '向左错移了一位'}，得到错误结果 ${wrongSum}。正确的和是多少？`,
        key: `${a}:${bTenths}:${mul10 ? 'r' : 'l'}`,
        ...S([correctSum], { keyboardType: 'decimal', matchMode: 'numeric', tolerance: 0.001 }),
        explanation: `错看的加数是 ${wrongSum} - ${a} = ${wrongB}；小数点还原后应为 ${b}，所以正确和 = ${a} + ${b} = ${correctSum}。`,
        steps: [`倒推错加数：${wrongSum} - ${a} = ${wrongB}`, `小数点${mul10 ? '向左移一位' : '向右移一位'}还原为 ${b}`, `正确和：${a} + ${b} = ${correctSum}`],
      })
    }, ['decimal', 'reverse_calc']),

    // ---------------- U8 重叠问题 ----------------
    tpl(8, 'venn_total', 2, '重叠问题（容斥原理求总人数）', '总人数 = 参加 A 的 + 参加 B 的 - 两项都参加的', (ctx) => {
      const A = ctx.ri(12, 28)
      const B = ctx.ri(12, 28)
      const C = ctx.ri(4, Math.min(A, B) - 3)
      const ans = A + B - C
      const onlyA = A - C
      const onlyB = B - C
      return buildQ(ctx, {
        title: `三（1）班参加跳绳的有 ${A} 人，参加踢毽的有 ${B} 人，两项都参加的有 ${C} 人。参加至少一项的共有多少人？`,
        key: `${A}:${B}:${C}`,
        visual: { component: 'Geometry2DSVG', props: { mode: 'venn', params: { A, B, overlap: C, labelA: '跳绳', labelB: '踢毽' } } },
        ...S([ans], { unitSuffix: '人' }),
        explanation: `两项人数相加时，两项都参加的 ${C} 人被算了两次，要减去一次：${A} + ${B} - ${C} = ${ans} 人。`,
        steps: [`只参加跳绳：${A} - ${C} = ${onlyA} 人`, `只参加踢毽：${B} - ${C} = ${onlyB} 人`, `总人数 = ${onlyA} + ${onlyB} + ${C} = ${ans} 人（即 ${A}+${B}-${C}）`],
      })
    }, ['venn', 'inclusion_exclusion']),

    tpl(8, 'venn_overlap', 3, '重叠问题反求重叠部分（木板拼接）', '重叠部分长度 = 两块木板原长之和 - 拼接后的总长度', (ctx) => {
      const L1 = ctx.ri(60, 140)
      const L2 = ctx.ri(60, 140)
      const overlap = ctx.ri(8, Math.min(L1, L2) - 20)
      const T = L1 + L2 - overlap
      const ans = L1 + L2 - T
      return buildQ(ctx, {
        title: `两块木板分别长 ${L1} 厘米和 ${L2} 厘米，把它们钉在一起后总长 ${T} 厘米，重叠部分长多少厘米？`,
        key: `${L1}:${L2}:${T}`,
        visual: { component: 'Geometry2DSVG', props: { mode: 'rect_dim', params: { overlap: true, a: L1, b: L2 } } },
        ...S([ans], { unitSuffix: '厘米' }),
        explanation: `不重叠时总长应为 ${L1} + ${L2} = ${L1 + L2} 厘米，实际只有 ${T} 厘米，重叠部分 = ${L1 + L2} - ${T} = ${ans} 厘米。`,
        steps: [`两块木板原长之和 = ${L1} + ${L2} = ${L1 + L2} 厘米`, `重叠使总长减少了 ${L1 + L2} - ${T} = ${ans} 厘米`, `所以重叠部分长 ${ans} 厘米`],
      })
    }, ['venn', 'reverse_calc']),
  ],
}
