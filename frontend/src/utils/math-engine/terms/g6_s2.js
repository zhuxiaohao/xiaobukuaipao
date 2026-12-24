// =========================================================================
// 六年级下册（g6_s2）参数化 Templates：6 单元（含总复习）共 28 个
// 蓝图来源：doc/xiaobukuaipao_parametric_math_engine_agent_spec.md §3.6
// 所有含 π 的题目统一显式注明（π 取 3.14）并使用定点小数运算
// =========================================================================
import { defineTemplate, buildQ, slotInterAndAnswer as S, choiceInterAndAnswer as C } from '../templateFactory.js'
import { gcd, lcm, decAdd, decSub, decMul, decDiv, formatNum } from '../mathHelpers.js'

const TERM = 'g6_s2'
const tpl = (unit, suffix, difficulty, section, methodTip, build, tags = []) =>
  defineTemplate({ id: `${TERM}_u${unit}_${suffix}`, termId: TERM, unit, difficulty, section, methodTip, tags, build })

const PI = 3.14
const numSlot = (ans, extra = {}) => S([ans], { keyboardType: 'decimal', matchMode: 'numeric', tolerance: 0.001, ...extra })

export const termConfig = {
  termId: TERM,
  label: '六年级下',
  presets: { quick: 6, standard: 10, challenge: 15 },
  midtermCount: 16,
  finalCount: 24,
  units: [
    { unit: 1, icon: '🌡️', title: '负数', desc: '数轴读写、温差、正负偏差与数轴移动', color: 'rose' },
    { unit: 2, icon: '🏷️', title: '百分数（二）', desc: '折扣成数、利率税率与满减打折决策', color: 'amber' },
    { unit: 3, icon: '🥫', title: '圆柱与圆锥', desc: '侧面积体积、倒置水瓶与切割增面', color: 'emerald' },
    { unit: 4, icon: '⚖️', title: '比例', desc: '解比例、正反判定、比例尺与面积变化', color: 'sky' },
    { unit: 5, icon: '🐦', title: '数学广角——鸽巢问题', desc: '抽屉原理正推与最不利摸球反推', color: 'indigo' },
    { unit: 6, icon: '🎓', title: '整理和复习 · 综合实践', desc: '数与代数、图形、统计、平衡与分段计费', color: 'violet' },
  ],
  templates: [
    // ---------------- U1 负数 ----------------
    tpl(1, 'neg_line', 1, '负数在数轴上的读写与温差', '0 既不是正数也不是负数；求正负温差把两数绝对值相加', (ctx) => {
      const a = ctx.ri(2, 15)
      const b = ctx.ri(3, 22)
      const ans = a + b
      return buildQ(ctx, {
        title: `某地一天最低气温是 -${a}℃，最高气温是 +${b}℃，这一天的温差是多少摄氏度？`,
        key: `${a}:${b}`,
        visual: { component: 'NumberLineSVG', props: { mode: 'standard', min: -a - 2, max: b + 2, step: 2, points: [{ value: -a, label: `-${a}℃`, color: '#2563eb' }, { value: b, label: `+${b}℃`, color: '#dc2626' }] } },
        ...numSlot(ans, { unitSuffix: '℃' }),
        explanation: `温差 = 最高温 - 最低温 = ${b} - (-${a}) = ${b} + ${a} = ${ans}℃。`,
        steps: ['0 既不是正数也不是负数', `跨过 0 计算：${a} + ${b} = ${ans}（℃）`],
      })
    }, ['negative', 'number_line']),

    tpl(1, 'std_deviation', 2, '标准值与正负偏差记录', '超过标准记正，低于标准记负，实际值 = 标准值 + 偏差', (ctx) => {
      const M = ctx.pick([250, 500, 1000])
      const a = ctx.ri(2, 18)
      const b = ctx.ri(2, 18)
      const askActual = ctx.rng() < 0.5
      if (askActual) {
        const isPlus = ctx.rng() < 0.5
        const dev = isPlus ? a : -b
        const ans = M + dev
        return buildQ(ctx, {
          title: `一袋食品标准质量是 ${M} 克，超过记为正，不足记为负。若记作 ${isPlus ? '+' : '-'}${Math.abs(dev)} 克，这袋食品实际质量是多少克？`,
          key: `act:${M}:${dev}`,
          visual: { component: 'NumberLineSVG', props: { mode: 'standard', min: -25, max: 25, step: 5, points: [{ value: dev, label: `${isPlus ? '+' : '-'}${Math.abs(dev)}`, color: '#f97316' }] } },
          ...numSlot(ans, { unitSuffix: '克' }),
          explanation: `实际质量 = ${M} + (${dev}) = ${ans} 克。`,
          steps: [`偏差为 ${dev} 克`, `标准值 + 偏差 = ${M} + (${dev}) = ${ans} 克`],
        })
      }
      const ans = a + b
      return buildQ(ctx, {
        title: `两袋食品的标准质量都是 ${M} 克，一袋记作 +${a} 克，另一袋记作 -${b} 克，两袋实际质量相差多少克？`,
        key: `diff:${M}:${a}:${b}`,
        visual: { component: 'NumberLineSVG', props: { mode: 'standard', min: -25, max: 25, step: 5, points: [{ value: -b, label: `-${b}` }, { value: a, label: `+${a}` }] } },
        ...numSlot(ans, { unitSuffix: '克' }),
        explanation: `两袋相差 ${a} - (-${b}) = ${a} + ${b} = ${ans} 克。`,
        steps: [`两袋偏差分别为 +${a} 与 -${b}`, `相差 = ${a} + ${b} = ${ans} 克`],
      })
    }, ['negative', 'deviation']),

    tpl(1, 'neg_compare', 2, '负数大小比较与数轴移动', '负数比大小：负号后面的数越大，这个负数反而越小', (ctx) => {
      const x = ctx.ri(-6, 4)
      const r = ctx.ri(2, 8)
      const l = ctx.ri(2, 8)
      const ans = x + r - l
      return buildQ(ctx, {
        title: `数轴上的点从 ${x} 出发，先向右移动 ${r} 个单位，再向左移动 ${l} 个单位，终点表示的数是多少？`,
        key: `${x}:${r}:${l}`,
        visual: { component: 'NumberLineSVG', props: { mode: 'standard', min: Math.min(x, ans) - 3, max: Math.max(x, ans) + 3, step: 1, points: [{ value: x, label: `起点 ${x}` }, { value: ans, label: `终点 ${ans}`, color: '#dc2626' }], arrows: [{ from: x, to: x + r, label: `右移 ${r}` }, { from: x + r, to: ans, label: `左移 ${l}` }] } },
        ...numSlot(ans),
        explanation: `向右加、向左减：${x} + ${r} - ${l} = ${ans}。`,
        steps: [`向右移动 ${r}：${x} + ${r} = ${x + r}`, `再向左移动 ${l}：${x + r} - ${l} = ${ans}`],
      })
    }, ['negative', 'number_line']),

    // ---------------- U2 百分数（二） ----------------
    tpl(2, 'discount_cheng', 1, '折扣与成数应用', '几折就是百分之几十；省的钱 = 原价 × (1 - 折扣)', (ctx) => {
      const P = ctx.ri(1, 10) * 100
      const zhe = ctx.pick([7, 75, 8, 85, 9, 95])
      const rate = formatNum(decDiv(zhe, 100, 2))
      const savedRate = formatNum(decSub(1, rate, 2))
      const now = formatNum(decMul(P, rate, 2))
      const saved = formatNum(decMul(P, savedRate, 2))
      const ask = ctx.pick(['now', 'saved', 'orig'])
      if (ask === 'orig') {
        return buildQ(ctx, {
          title: `一件商品打${zhe}折后售价 ${now} 元，原价是多少元？`,
          key: `orig:${P}:${zhe}`,
          ...numSlot(P, { unitSuffix: '元' }),
          explanation: `原价 × ${rate} = ${now}，所以原价 = ${now} ÷ ${rate} = ${P} 元。`,
          steps: [`打${zhe}折即按原价的 ${zhe}% 出售`, `原价 = ${now} ÷ ${rate} = ${P}（元）`],
        })
      }
      return buildQ(ctx, {
        title: ask === 'now'
          ? `一件商品原价 ${P} 元，打${zhe}折后现价是多少元？`
          : `一件商品原价 ${P} 元，打${zhe}折能便宜多少元？`,
        key: `${ask}:${P}:${zhe}`,
        ...numSlot(ask === 'now' ? now : saved, { unitSuffix: '元' }),
        explanation: ask === 'now'
          ? `现价 = ${P} × ${rate} = ${now} 元。`
          : `省下的分率 = 1 - ${rate} = ${savedRate}，省了 ${P} × ${savedRate} = ${saved} 元。`,
        steps: [`${zhe}折 = ${rate} = ${zhe}%`, ask === 'now' ? `现价 = ${P} × ${rate} = ${now} 元` : `省钱 = ${P} × (1 - ${rate}) = ${saved} 元`],
      })
    }, ['percent', 'discount']),

    tpl(2, 'tax_interest', 2, '税率与银行利率（利息与本息和）', '利息 = 本金 × 利率 × 存期，看清问题问“利息”还是“本息一共”', (ctx) => {
      const options = [
        { P: 2000, r: '2.50', yearly: 50 },
        { P: 5000, r: '2.40', yearly: 120 },
        { P: 10000, r: '1.75', yearly: 175 },
        { P: 20000, r: '2.25', yearly: 450 },
      ]
      const { P, r, yearly } = ctx.pick(options)
      const t = ctx.ri(1, 3)
      const interest = yearly * t
      const askTotal = ctx.rng() < 0.5
      const ans = askTotal ? P + interest : interest
      return buildQ(ctx, {
        title: `把 ${P} 元存入银行，年利率是 ${r}%，存期 ${t} 年（不计利息税）。${askTotal ? '到期一共可取回多少元' : '到期可得利息多少元'}？`,
        key: `${P}:${r}:${t}:${askTotal ? 'sum' : 'int'}`,
        ...numSlot(ans, { unitSuffix: '元' }),
        explanation: `利息 = ${P} × ${r}% × ${t} = ${interest} 元；${askTotal ? `本息和 = ${P} + ${interest} = ${ans} 元` : `利息为 ${ans} 元`}。`,
        steps: [`一年利息 = ${P} × ${r}% = ${yearly} 元`, `${t} 年利息 = ${yearly} × ${t} = ${interest} 元`, askTotal ? `本息和 = ${P} + ${interest} = ${ans} 元` : '所得利息即答案'],
      })
    }, ['percent', 'interest']),

    tpl(2, 'promo_compare', 3, '满减 vs 打折最优购物决策', '“每满 100 减”先看包含几个整百；分别算出两店实付金额再比较', (ctx) => {
      let P, m, d, priceA, priceB
      let tries = 0
      do {
        P = ctx.ri(260, 680)
        m = ctx.pick([15, 20, 25])
        d = ctx.pick([8, 8.5, 9])
        priceA = P - Math.floor(P / 100) * m
        priceB = Number(decMul(P, formatNum(decDiv(d, 10, 2)), 2))
        tries++
      } while (Math.abs(priceA - priceB) < 5 && tries < 100)
      const correct = priceA < priceB ? 'A 店更省钱' : 'B 店更省钱'
      const ci = C(correct, ['A 店更省钱', 'B 店更省钱', '两店一样'].filter((x) => x !== correct), ctx.rng)
      return buildQ(ctx, {
        title: `一件商品标价 ${P} 元。A 店「每满 100 减 ${m} 元」，B 店「打 ${d} 折」，去哪家买更省钱？`,
        key: `${P}:${m}:${d}:${correct}`,
        ...ci,
        explanation: `A 店：${P} 里有 ${Math.floor(P / 100)} 个整百，实付 ${P} - ${Math.floor(P / 100)} × ${m} = ${priceA} 元；B 店：${P} × ${formatNum(decDiv(d, 10, 2))} = ${priceB} 元，相差 ${formatNum(Math.abs(decSub(priceA, priceB, 2)), 2)} 元，${correct}。`,
        steps: [`A 店满减：${Math.floor(P / 100)} × ${m} = ${Math.floor(P / 100) * m} 元，实付 ${priceA} 元`, `B 店打折：实付 ${priceB} 元`, `比较得 ${correct}`],
      })
    }, ['percent', 'optimization']),

    tpl(2, 'cheng_reverse', 2, '增长/减少几成反推去年产量', '找准单位“1”：单位“1”未知用除法，对应量 ÷ (1 ± 成数)', (ctx) => {
      const Q = ctx.ri(5, 45) * 20
      const c = ctx.ri(1, 5)
      const up = ctx.rng() < 0.5
      const factor = formatNum(up ? decAdd(1, decDiv(c, 10, 2), 2) : decSub(1, decDiv(c, 10, 2), 2))
      const now = formatNum(decMul(Q, factor, 2))
      return buildQ(ctx, {
        title: `今年产量比去年${up ? '增加' : '减少'}了 ${c} 成，今年产量是 ${now} 吨，去年产量是多少吨？`,
        key: `${Q}:${c}:${up ? 'up' : 'down'}`,
        ...numSlot(Q, { unitSuffix: '吨' }),
        explanation: `把去年看作单位“1”，今年是去年的 ${factor}，去年 = ${now} ÷ ${factor} = ${Q} 吨。`,
        steps: [`${c} 成 = ${decDiv(c, 10, 2)}，今年对应分率 ${factor}`, `单位“1”未知用除法：${now} ÷ ${factor} = ${Q}（吨）`],
      })
    }, ['percent', 'reverse_calc']),

    // ---------------- U3 圆柱与圆锥 ----------------
    tpl(3, 'cyl_surface', 2, '圆柱侧面积与无盖表面积（π 取 3.14）', '侧面积 = 底面周长 × 高 = 2πrh；压路机/烟囱只算侧面积，水桶加 1 个底面', (ctx) => {
      const r = ctx.ri(2, 6)
      const h = ctx.ri(4, 10)
      const lateral = formatNum(decMul(decMul(formatNum(decMul(2 * PI, r, 2)), h, 2), 1, 2))
      const base = formatNum(decMul(PI, r * r, 2))
      const askLateral = ctx.rng() < 0.5
      const ans = askLateral ? lateral : formatNum(decAdd(lateral, base, 2))
      return buildQ(ctx, {
        title: askLateral
          ? `一个圆柱形烟囱，底面半径 ${r} 分米、高 ${h} 分米，做这个烟囱需要多少平方分米铁皮？（π 取 3.14）`
          : `做一个无盖的圆柱形铁皮水桶，底面半径 ${r} 分米、高 ${h} 分米，至少需要多少平方分米铁皮？（π 取 3.14）`,
        key: `${askLateral ? 'side' : 'open'}:${r}:${h}`,
        visual: { component: 'Solid3DSVG', props: { mode: 'cylinder', dims: { r, h } } },
        ...numSlot(ans, { unitSuffix: '平方分米' }),
        explanation: `底面周长 = 2 × 3.14 × ${r} = ${formatNum(decMul(2 * PI, r, 2))} 分米，侧面积 = ${lateral} 平方分米${askLateral ? '' : `，加 1 个底面积 ${base}，共 ${ans} 平方分米`}。`,
        steps: [`底面周长 = 2 × 3.14 × ${r} = ${formatNum(decMul(2 * PI, r, 2))}`, `侧面积 = 周长 × 高 = ${lateral}`, askLateral ? '烟囱无底无盖，只算侧面积' : `无盖水桶 = 侧面积 + 1 个底面积 ${base} = ${ans}`],
      })
    }, ['cylinder', 'surface_area']),

    tpl(3, 'cyl_vol', 1, '圆柱体积计算（π 取 3.14）', '圆柱体积 = 底面积 × 高 = πr²h', (ctx) => {
      const r = ctx.ri(2, 5)
      const h = ctx.ri(4, 10)
      const base = formatNum(decMul(PI, r * r, 2))
      const ans = formatNum(decMul(base, h, 2))
      return buildQ(ctx, {
        title: `一个圆柱的底面半径是 ${r} 厘米，高是 ${h} 厘米，它的体积是多少立方厘米？（π 取 3.14）`,
        key: `${r}:${h}`,
        visual: { component: 'Solid3DSVG', props: { mode: 'cylinder', dims: { r, h } } },
        ...numSlot(ans, { unitSuffix: '立方厘米' }),
        explanation: `底面积 = 3.14 × ${r}² = ${base} 平方厘米，体积 = ${base} × ${h} = ${ans} 立方厘米。`,
        steps: [`底面积 = 3.14 × ${r} × ${r} = ${base}`, `体积 = 底面积 × 高 = ${base} × ${h} = ${ans}`],
      })
    }, ['cylinder', 'volume']),

    tpl(3, 'cone_vol', 2, '圆锥体积与等底等高转化（π 取 3.14）', '等底等高时：圆锥体积是圆柱的 1/3，削去部分是圆柱的 2/3', (ctx) => {
      const r = ctx.ri(2, 5)
      const h = ctx.pick([6, 9, 12])
      const cyl = formatNum(decMul(decMul(PI, r * r, 2), h, 2))
      const cone = formatNum(decDiv(cyl, 3, 2))
      const removed = formatNum(decSub(cyl, cone, 2))
      const askRemoved = ctx.rng() < 0.5
      const ans = askRemoved ? removed : cone
      return buildQ(ctx, {
        title: askRemoved
          ? `把一根底面半径 ${r} 厘米、高 ${h} 厘米的圆柱形木料削成一个最大的圆锥，削去部分的体积是多少立方厘米？（π 取 3.14）`
          : `一个圆锥的底面半径是 ${r} 厘米，高是 ${h} 厘米，它的体积是多少立方厘米？（π 取 3.14）`,
        key: `${askRemoved ? 'rem' : 'cone'}:${r}:${h}`,
        visual: { component: 'Solid3DSVG', props: { mode: 'cone', dims: { r, h } } },
        ...numSlot(ans, { unitSuffix: '立方厘米' }),
        explanation: `等底等高圆柱体积 = 3.14 × ${r}² × ${h} = ${cyl}，圆锥 = ${cyl} ÷ 3 = ${cone}，削去 = ${cyl} - ${cone} = ${removed} 立方厘米。`,
        steps: [`圆柱体积 = 3.14 × ${r}² × ${h} = ${cyl}`, `圆锥体积 = ${cyl} ÷ 3 = ${cone}`, askRemoved ? `削去部分 = ${cyl} - ${cone} = ${removed} 立方厘米` : '圆锥体积即答案'],
      })
    }, ['cone', 'volume']),

    tpl(3, 'bottle_invert', 3, '倒置瓶子求容积（π 取 3.14）', '水的体积和空气体积都不变，瓶子容积 = 底面积 × (正放水高 + 倒放空高)', (ctx) => {
      const r = ctx.ri(2, 5)
      const h1 = ctx.ri(5, 12)
      const h2 = ctx.ri(3, 10)
      const S = formatNum(decMul(PI, r * r, 2))
      const ans = formatNum(decMul(S, h1 + h2, 2))
      return buildQ(ctx, {
        title: `一个圆柱形饮料瓶（瓶颈部分忽略不计），内底面半径 ${r} 厘米。正放时水高 ${h1} 厘米，倒放时空余部分高 ${h2} 厘米，这个瓶子的容积是多少毫升？（π 取 3.14，1 立方厘米 = 1 毫升）`,
        key: `${r}:${h1}:${h2}`,
        visual: { component: 'Solid3DSVG', props: { mode: 'bottle_pair', dims: { h1, h2, r } } },
        ...numSlot(ans, { unitSuffix: '毫升' }),
        explanation: `底面积 = 3.14 × ${r}² = ${S} 平方厘米；容积 = ${S} × (${h1} + ${h2}) = ${ans} 立方厘米 = ${ans} 毫升。`,
        steps: ['水的体积与空气体积在倒置前后均不变', `底面积 = 3.14 × ${r}² = ${S}`, `容积 = ${S} × (${h1} + ${h2}) = ${ans} 毫升`],
      })
    }, ['cylinder', 'invariant']),

    tpl(3, 'cyl_cut_inc', 3, '圆柱横切/纵切增加的表面积（π 取 3.14）', '横切增加的是圆形底面，沿直径纵切增加的是 2 个以直径和高为边的长方形', (ctx) => {
      const r = ctx.ri(2, 6)
      const h = ctx.ri(5, 12)
      const across = ctx.rng() < 0.5
      const k = ctx.ri(2, 4)
      const base = formatNum(decMul(PI, r * r, 2))
      const ans = across ? formatNum(decMul(base, 2 * k, 2)) : 4 * r * h
      return buildQ(ctx, {
        title: across
          ? `把底面半径 ${r} 厘米的圆柱横切 ${k} 刀（截成 ${k + 1} 段），表面积一共增加多少平方厘米？（π 取 3.14）`
          : `把底面半径 ${r} 厘米、高 ${h} 厘米的圆柱沿底面直径纵切 1 刀，表面积增加多少平方厘米？`,
        key: `${across ? 'h' : 'v'}:${r}:${h}:${k}`,
        visual: { component: 'Solid3DSVG', props: { mode: across ? 'cuboid_cut' : 'cylinder', dims: { r, h }, cutCount: k } },
        ...numSlot(ans, { unitSuffix: '平方厘米' }),
        explanation: across
          ? `每刀增加 2 个底面（每个 ${base}），${k} 刀共增 ${2 * k} × ${base} = ${ans} 平方厘米。`
          : `新增 2 个长 ${2 * r} 宽 ${h} 的长方形：2 × ${2 * r} × ${h} = ${ans} 平方厘米。`,
        steps: across
          ? [`底面积 = 3.14 × ${r}² = ${base}`, `${k} 刀新增 ${2 * k} 个面：${2 * k} × ${base} = ${ans}`]
          : ['纵切面是以直径和高为边的长方形', `新增 2 个面：2 × (${2 * r} × ${h}) = ${ans}`],
      })
    }, ['cylinder', 'surface_area']),

    // ---------------- U4 比例 ----------------
    tpl(4, 'solve_prop', 1, '解比例（整数/小数/分数）', '比例基本性质：两个外项的积等于两个内项的积', (ctx) => {
      const a = ctx.ri(2, 9)
      const b = ctx.ri(2, 12)
      const k = ctx.ri(2, 9)
      const x = b * k
      const form = ctx.pick(['colon', 'frac'])
      return buildQ(ctx, {
        title: form === 'colon'
          ? `解比例：${a} : ${b} = ${a * k} : x，求 x。`
          : `解比例：${a}/${x} = ${b}/${b * k}，求 x。`,
        key: `${form}:${a}:${b}:${k}`,
        ...S([x]),
        explanation: `由比例基本性质：${a} × x = ${b} × ${a * k}，解得 x = ${x}。`,
        steps: ['外项积 = 内项积', `${a}x = ${b * a * k}`, `x = ${x}`],
      })
    }, ['proportion']),

    tpl(4, 'direct_inv', 1, '正比例与反比例关系判定', '商一定成正比例，积一定成反比例，和差一定不成比例', (ctx) => {
      const askDirect = ctx.rng() < 0.5
      const direct = [
        { text: '单价一定，总价与数量', kind: '正比例' },
        { text: '速度一定，路程与时间', kind: '正比例' },
        { text: '工作效率一定，工作总量与工作时间', kind: '正比例' },
      ]
      const inverse = [
        { text: '路程一定，速度与时间', kind: '反比例' },
        { text: '长方形面积一定，长与宽', kind: '反比例' },
        { text: '总字数一定，每分钟打字个数与所需时间', kind: '反比例' },
      ]
      const none = [
        { text: '小步的年龄与身高', kind: '不成比例' },
        { text: '长方形长一定，周长与宽', kind: '不成比例' },
      ]
      const want = askDirect ? '正比例' : '反比例'
      const correct = ctx.pick(askDirect ? direct : inverse)
      const decoys = ctx.shuffle([...direct, ...inverse, ...none].filter((x) => x.kind !== want)).slice(0, 3)
      const ci = C(correct.text, decoys.map((x) => x.text), ctx.rng)
      return buildQ(ctx, {
        title: `下面哪种数量关系成${want}？`,
        key: `${want}:${correct.text}`,
        ...ci,
        explanation: `${correct.text}中相应的${askDirect ? '比值（商）' : '乘积'}一定，所以成${want}。`,
        steps: [askDirect ? '正比例要求两个量的比值一定' : '反比例要求两个量的乘积一定', `逐项判断，只有「${correct.text}」符合`],
      })
    }, ['proportion', 'classification']),

    tpl(4, 'map_scale', 2, '比例尺（图上距离与实际距离互算）', '比例尺 = 图上距离 : 实际距离，厘米换千米去掉 5 个 0', (ctx) => {
      const N = ctx.pick([500000, 1000000, 2000000, 5000000])
      const d = ctx.ri(2, 12)
      const km = (d * N) / 100000
      const askReal = ctx.rng() < 0.7
      if (askReal) {
        return buildQ(ctx, {
          title: `在比例尺是 1 : ${N} 的地图上，量得两地相距 ${d} 厘米，两地实际距离是多少千米？`,
          key: `real:${N}:${d}`,
          visual: { component: 'NumberLineSVG', props: { mode: 'segment', segments: d, segmentLabels: Array(d).fill('1厘米'), totalLabel: `比例尺 1 : ${N}` } },
          ...numSlot(km, { unitSuffix: '千米' }),
          explanation: `实际距离 = ${d} × ${N} = ${d * N} 厘米 = ${km} 千米。`,
          steps: [`实际距离 = 图上距离 ÷ 比例尺 = ${d} × ${N} = ${d * N} 厘米`, `厘米换千米去掉 5 个 0：${km} 千米`],
        })
      }
      return buildQ(ctx, {
        title: `两地实际距离 ${km} 千米，在比例尺是 1 : ${N} 的地图上应画多少厘米？`,
        key: `map:${N}:${km}`,
        ...numSlot(d, { unitSuffix: '厘米' }),
        explanation: `${km} 千米 = ${km * 100000} 厘米，图上距离 = ${km * 100000} ÷ ${N} = ${d} 厘米。`,
        steps: [`实际距离换算成厘米：${km} × 100000 = ${km * 100000} 厘米`, `图上距离 = ${km * 100000} ÷ ${N} = ${d} 厘米`],
      })
    }, ['scale', 'unit_convert']),

    tpl(4, 'scale_area', 2, '图形按 k:1 放大后面积变化', '边长按 k:1 放大，周长扩大 k 倍，面积扩大 k² 倍', (ctx) => {
      const S = ctx.ri(6, 30)
      const k = ctx.ri(2, 4)
      const ans = k * k * S
      return buildQ(ctx, {
        title: `一个平面图形的面积是 ${S} 平方厘米，把它按 ${k} : 1 放大后，面积是多少平方厘米？`,
        key: `${S}:${k}`,
        visual: { component: 'Geometry2DSVG', props: { mode: 'rect_dim', params: { a: '?', b: '?', labelA: `按 ${k}:1 放大`, labelB: `原面积 ${S}` } } },
        ...numSlot(ans, { unitSuffix: '平方厘米' }),
        explanation: `面积扩大 k² = ${k}² = ${k * k} 倍：${S} × ${k * k} = ${ans} 平方厘米。`,
        steps: [`边长放大 ${k} 倍，面积放大 ${k} × ${k} = ${k * k} 倍`, `${S} × ${k * k} = ${ans}（平方厘米）`],
      })
    }, ['scale', 'area']),

    tpl(4, 'prop_word', 3, '用反比例解应用题（铺地砖）', '总面积一定，每块砖的面积（边长²）与块数成反比例，别忘了边长要平方！', (ctx) => {
      const a1 = ctx.pick([2, 3, 4, 6])
      const a2 = ctx.pick([2, 3, 4, 6].filter((x) => x !== a1))
      const m = ctx.ri(2, 8)
      const n1 = a2 * a2 * m
      const n2 = a1 * a1 * m
      return buildQ(ctx, {
        title: `给一间教室铺地砖，用边长 ${a1} 分米的地砖需要 ${n2} 块。如果改用边长 ${a2} 分米的地砖，需要多少块？`,
        key: `${a1}:${a2}:${m}`,
        ...numSlot(n1, { unitSuffix: '块' }),
        explanation: `总面积不变：${a1}² × ${n2} = ${a2}² × x，所以 x = ${a1 * a1} × ${n2} ÷ ${a2 * a2} = ${n1} 块。`,
        steps: [`每块砖面积 = 边长²，总面积一定成反比例`, `列式：${a1}² × ${n2} = ${a2}² × x`, `x = ${a1 * a1 * n2} ÷ ${a2 * a2} = ${n1}（块）`],
      })
    }, ['proportion', 'inverse']),

    // ---------------- U5 鸽巢问题 ----------------
    tpl(5, 'pigeon_fwd', 1, '鸽巢原理正推', '物体数 ÷ 抽屉数 = 商……余数，至少数 = 商 + 1（无余数就是商）', (ctx) => {
      const m = ctx.ri(3, 9)
      const k = ctx.ri(2, 6)
      const r = ctx.ri(1, m - 1)
      const N = k * m + r
      const ans = k + 1
      return buildQ(ctx, {
        title: `把 ${N} 个苹果放进 ${m} 个抽屉，总有一个抽屉里至少放进了几个苹果？`,
        key: `${N}:${m}`,
        ...numSlot(ans, { unitSuffix: '个' }),
        explanation: `${N} ÷ ${m} = ${k} …… ${r}，每个抽屉先放 ${k} 个还剩 ${r} 个，无论怎么放都有一个抽屉至少 ${k} + 1 = ${ans} 个。`,
        steps: [`平均分：${N} ÷ ${m} = ${k} …… ${r}`, `有余数时至少数 = 商 + 1 = ${k} + 1 = ${ans}`],
      })
    }, ['pigeonhole']),

    tpl(5, 'pigeon_rev', 3, '摸球问题反推最少摸几个（冲A）', '考虑最不利情况：每种颜色先摸 (k-1) 个，再加 1 个必凑齐', (ctx) => {
      const m = ctx.ri(3, 6)
      const k = ctx.ri(2, 4)
      const ans = m * (k - 1) + 1
      return buildQ(ctx, {
        title: `盒子里有 ${m} 种颜色的球各若干个。要保证至少摸出 ${k} 个同色的球，最少要摸出几个球？`,
        key: `${m}:${k}`,
        ...numSlot(ans, { unitSuffix: '个' }),
        explanation: `最不利情况：每种颜色各摸 ${k - 1} 个，共 ${m * (k - 1)} 个仍没有 ${k} 个同色；再摸 1 个必定凑成 ${k} 个同色，共 ${ans} 个。`,
        steps: [`最不利：${m} 种颜色各摸 ${k - 1} 个 = ${m * (k - 1)} 个`, `再加 1 个：${m * (k - 1)} + 1 = ${ans} 个`],
      })
    }, ['pigeonhole', 'worst_case']),

    // ---------------- U6 整理和复习 · 综合实践 ----------------
    tpl(6, 'num_review', 1, '总复习·大数改写', '改写看分级线，求近似数看下一位四舍五入', (ctx) => {
      const whole = ctx.ri(12, 980)
      const rest = ctx.ri(1000, 9999)
      const N = whole * 10000 + rest
      const ans = formatNum(decDiv(N, 10000, 1))
      return buildQ(ctx, {
        title: `把 ${N} 改写成用「万」作单位的数，并保留一位小数，约是多少万？`,
        key: `${N}`,
        ...numSlot(ans, { unitSuffix: '万' }),
        explanation: `${N} ÷ 10000 = ${formatNum(decDiv(N, 10000, 4))} 万，保留一位小数约为 ${ans} 万。`,
        steps: [`小数点向左移动 4 位：${formatNum(decDiv(N, 10000, 4))} 万`, '看百分位四舍五入', `约为 ${ans} 万`],
      })
    }, ['big_number', 'approx']),

    tpl(6, 'eq_review', 2, '总复习·列方程解相遇问题', '设 1 倍量为 x，找等量关系（总路程 = 速度和 × 相遇时间）列方程', (ctx) => {
      const v1 = ctx.ri(30, 80)
      const k = ctx.ri(1, 3)
      const t = ctx.ri(2, 5)
      const v2 = v1 * k
      const S = (v1 + v2) * t
      return buildQ(ctx, {
        title: `甲乙两地相距 ${S} 千米，两车同时相向而行，${t} 小时后相遇。乙车速度是甲车的 ${k} 倍，甲车每小时行多少千米？`,
        key: `${v1}:${k}:${t}`,
        visual: { component: 'NumberLineSVG', props: { mode: 'segment', segments: 2, segmentLabels: [`甲速 × ${t}`, `乙速 × ${t}`], totalLabel: `全程 ${S} 千米` } },
        ...numSlot(v1, { unitSuffix: '千米/时' }),
        explanation: `设甲车速度为 x，则乙车为 ${k}x：(${1 + k})x × ${t} = ${S}，x = ${S} ÷ (${(1 + k) * t}) = ${v1}。`,
        steps: [`设甲车速度为 x 千米/时，乙车为 ${k}x 千米/时`, `列方程：(x + ${k}x) × ${t} = ${S}`, `解得 x = ${v1}`],
      })
    }, ['equation', 'motion']),

    tpl(6, 'ratio_assign', 2, '总复习·按比分配（周长陷阱）', '长方形按比分配先用周长÷2 求长宽和，长方体先用棱长和÷4', (ctx) => {
      const p = ctx.ri(2, 5)
      const q = ctx.ri(2, 5)
      const u = ctx.ri(2, 8)
      const a = p * u
      const b = q * u
      const P = 2 * (a + b)
      const ans = a * b
      return buildQ(ctx, {
        title: `一个长方形的周长是 ${P} 厘米，长与宽的比是 ${p} : ${q}，这个长方形的面积是多少平方厘米？`,
        key: `${p}:${q}:${u}`,
        visual: { component: 'Geometry2DSVG', props: { mode: 'rect_dim', params: { a: '?', b: '?', labelA: `长 (${p}份)`, labelB: `宽 (${q}份)` } } },
        ...numSlot(ans, { unitSuffix: '平方厘米' }),
        explanation: `长 + 宽 = ${P} ÷ 2 = ${a + b} 厘米，按 ${p}:${q} 分配得长 ${a}、宽 ${b}，面积 = ${ans} 平方厘米。`,
        steps: [`长宽和 = 周长 ÷ 2 = ${P} ÷ 2 = ${a + b} 厘米`, `总份数 = ${p} + ${q} = ${p + q}，每份 ${u} 厘米`, `长 ${a} 厘米、宽 ${b} 厘米，面积 = ${ans} 平方厘米`],
      })
    }, ['ratio', 'perimeter', 'area']),

    tpl(6, 'shadow_area', 3, '总复习·组合图形阴影面积（π 取 3.14）', '阴影面积 = 整体面积 - 空白面积，善用半径 r 统一表示', (ctx) => {
      const r = ctx.ri(2, 8)
      const kind = ctx.pick(['square_in_circle', 'circle_in_square', 'semi_minus_tri'])
      let ans, explain, note
      if (kind === 'square_in_circle') {
        const circle = formatNum(decMul(PI, r * r, 2))
        const sq = 4 * r * r
        ans = formatNum(decSub(circle, sq, 2))
        explain = `圆面积 = 3.14 × ${r}² = ${circle}，内接正方形面积 = 2r² = ${sq}，阴影 = ${circle} - ${sq} = ${ans}。`
        note = '圆中方：圆减内接正方形'
      } else if (kind === 'circle_in_square') {
        const sq = 4 * r * r
        const circle = formatNum(decMul(PI, r * r, 2))
        ans = formatNum(decSub(sq, circle, 2))
        explain = `正方形面积 = (2r)² = ${sq}，内切圆面积 = 3.14 × ${r}² = ${circle}，阴影 = ${sq} - ${circle} = ${ans}。`
        note = '方中圆：正方形减内切圆'
      } else {
        const semi = formatNum(decDiv(decMul(PI, r * r, 2), 2, 2))
        const tri = r * r
        ans = formatNum(decSub(semi, tri, 2))
        explain = `半圆面积 = 3.14 × ${r}² ÷ 2 = ${semi}，最大三角形面积 = r² = ${tri}，阴影 = ${semi} - ${tri} = ${ans}。`
        note = '半圆减最大三角形'
      }
      return buildQ(ctx, {
        title: `如图（${note}），半径 r = ${r} 厘米，求阴影部分面积是多少平方厘米？（π 取 3.14）`,
        key: `${kind}:${r}`,
        visual: { component: 'Geometry2DSVG', props: { mode: 'combo_shadow', params: { kind, r, shaded: 'circle' } } },
        ...numSlot(ans, { unitSuffix: '平方厘米' }),
        explanation: `${explain}`,
        steps: ['阴影面积 = 整体面积 - 空白面积', `统一用半径 r = ${r} 表示`, explain],
      })
    }, ['area', 'shadow']),

    tpl(6, 'stat_prob', 2, '总复习·统计与可能性综合', '总数量 = 部分量 ÷ 对应百分比', (ctx) => {
      const percent = ctx.pick([10, 20, 25, 30, 40, 50, 60, 75, 80])
      const total = ctx.ri(4, 20) * 20
      const n = Number(decMul(total, formatNum(decDiv(percent, 100, 2)), 2))
      const other = total - n
      const askTotal = ctx.rng() < 0.5
      return buildQ(ctx, {
        title: askTotal
          ? `某校参加合唱团的人数占全校人数的 ${percent}%，已知合唱团有 ${n} 人，全校有多少人？`
          : `某校全校有 ${total} 人，参加合唱团的占 ${percent}%，没参加合唱团的有多少人？`,
        key: `${total}:${percent}:${askTotal ? 'tot' : 'rest'}`,
        visual: { component: 'DataChartSVG', props: { mode: 'double_bar', title: '人数占比', categories: ['合唱团', '其他'], series: [{ name: '人数', values: [n, other] }] } },
        ...numSlot(askTotal ? total : other, { unitSuffix: '人' }),
        explanation: askTotal
          ? `全校人数 = ${n} ÷ ${percent}% = ${total} 人。`
          : `合唱团 ${n} 人，没参加的 = ${total} - ${n} = ${other} 人。`,
        steps: askTotal
          ? [`部分量 ÷ 对应百分率 = 总量`, `${n} ÷ ${formatNum(decDiv(percent, 100, 2))} = ${total}（人）`]
          : [`合唱团人数 = ${total} × ${percent}% = ${n} 人`, `其余人数 = ${total} - ${n} = ${other} 人`],
      })
    }, ['percent', 'statistics']),

    tpl(6, 'math_pattern', 3, '总复习·数学思考（握手/连线段）', '从简单情形找递推规律：n 点连线总数 = 1+2+…+(n-1) = n(n-1)÷2', (ctx) => {
      const n = ctx.ri(6, 12)
      const ans = (n * (n - 1)) / 2
      return buildQ(ctx, {
        title: `${n} 名同学互相握手，每两人握一次，一共要握多少次手？`,
        key: `handshake:${n}`,
        visual: { component: 'Geometry2DSVG', props: { mode: 'polygon', params: { n } } },
        ...numSlot(ans, { unitSuffix: '次' }),
        explanation: `每人与其他 ${n - 1} 人握手，共 ${n} × ${n - 1} 次，每次被算了两遍：${n} × ${n - 1} ÷ 2 = ${ans} 次。`,
        steps: [`第 1 人与其余 ${n - 1} 人握手，第 2 人再握 ${n - 2} 次……`, `总次数 = 1 + 2 + … + ${n - 1} = ${n} × ${n - 1} ÷ 2 = ${ans}`],
      })
    }, ['pattern', 'combinatorics']),

    tpl(6, 'lever_balance', 2, '综合实践·有趣的平衡（杠杆反比例）', '杠杆平衡满足反比例：左边刻度 × 棋子数 = 右边刻度 × 棋子数', (ctx) => {
      const d1 = ctx.ri(2, 6)
      const d2 = ctx.ri(2, 6)
      const w1 = ctx.ri(2, 9)
      const prod = d1 * w1
      if (prod % d2 !== 0) {
        // 调整使整除
        const w2Cand = Math.ceil(prod / d2)
        return buildQ(ctx, {
          title: `杠杆左边刻度 ${d1} 处挂 ${w1} 个棋子，右边刻度 ${d2} 处最多能挂几个棋子才能保持平衡？（不足 1 个按去尾取整）`,
          key: `floor:${d1}:${w1}:${d2}`,
          visual: { component: 'NumberLineSVG', props: { mode: 'lever', leftScale: d1, leftCount: w1, rightScale: d2, rightCount: Math.floor(prod / d2) } },
          ...numSlot(Math.floor(prod / d2), { unitSuffix: '个' }),
          explanation: `平衡条件：${d1} × ${w1} = ${d2} × w₂，w₂ = ${prod} ÷ ${d2} ≈ ${formatNum(decDiv(prod, d2, 2))}，最多取 ${Math.floor(prod / d2)} 个。`,
          steps: [`左边力矩 = ${d1} × ${w1} = ${prod}`, `w₂ = ${prod} ÷ ${d2} = ${formatNum(decDiv(prod, d2, 2))}，去尾取 ${Math.floor(prod / d2)}`],
        })
      }
      const w2 = prod / d2
      return buildQ(ctx, {
        title: `杠杆左边刻度 ${d1} 处挂 ${w1} 个棋子，右边刻度 ${d2} 处应挂几个棋子才能保持平衡？`,
        key: `exact:${d1}:${w1}:${d2}`,
        visual: { component: 'NumberLineSVG', props: { mode: 'lever', leftScale: d1, leftCount: w1, rightScale: d2, rightCount: w2 } },
        ...numSlot(w2, { unitSuffix: '个' }),
        explanation: `平衡条件：${d1} × ${w1} = ${d2} × w₂，所以 w₂ = ${prod} ÷ ${d2} = ${w2} 个。`,
        steps: [`左边：刻度 × 棋子数 = ${d1} × ${w1} = ${prod}`, `右边：w₂ = ${prod} ÷ ${d2} = ${w2}（个）`],
      })
    }, ['lever', 'inverse_proportion']),

    tpl(6, 'green_travel', 2, '综合实践·绿色出行与减排计算', '看清“单程”还是“往返”，单位统一后再连乘', (ctx) => {
      const d = ctx.ri(3, 15)
      const w = ctx.ri(4, 22)
      const e = formatNum(decDiv(ctx.ri(5, 25), 100, 2))
      const ans = formatNum(decMul(decMul(2 * d, w, 2), e, 2))
      return buildQ(ctx, {
        title: `小步爸爸每天上下班单程 ${d} 千米，每周上班 ${w} 天，改乘公交后每千米平均减少碳排放 ${e} 千克。每周可减少碳排放多少千克？`,
        key: `${d}:${w}:${e}`,
        ...numSlot(ans, { unitSuffix: '千克' }),
        explanation: `每天往返 ${2 * d} 千米，每周 ${2 * d} × ${w} = ${2 * d * w} 千米，减排 ${2 * d * w} × ${e} = ${ans} 千克。`,
        steps: [`往返路程 = ${d} × 2 = ${2 * d} 千米/天`, `每周路程 = ${2 * d} × ${w} = ${2 * d * w} 千米`, `减排 = ${2 * d * w} × ${e} = ${ans} 千克`],
      })
    }, ['word_problem', 'decimal']),

    tpl(6, 'trip_budget', 3, '综合实践·分段计费预算', '分段计费切开算：先算起步段，再用超出部分乘超出单价，最后相加', (ctx) => {
      const P0 = ctx.ri(8, 16)
      const d0 = ctx.ri(2, 4)
      const p1 = ctx.ri(2, 5)
      const D = d0 + ctx.ri(3, 12)
      const extra = D - d0
      const fare = P0 + extra * p1
      const askFare = ctx.rng() < 0.65
      if (askFare) {
        return buildQ(ctx, {
          title: `出租车起步价 ${P0} 元（含 ${d0} 千米），超过 ${d0} 千米后每千米 ${p1} 元。行驶 ${D} 千米应付多少钱？`,
          key: `fare:${P0}:${d0}:${p1}:${D}`,
          ...numSlot(fare, { unitSuffix: '元' }),
          explanation: `起步段 ${P0} 元，超出 ${extra} 千米需 ${extra} × ${p1} = ${extra * p1} 元，共 ${fare} 元。`,
          steps: [`起步段：${d0} 千米内 ${P0} 元`, `超出部分：${D} - ${d0} = ${extra} 千米，费用 ${extra} × ${p1} = ${extra * p1} 元`, `合计 ${P0} + ${extra * p1} = ${fare} 元`],
        })
      }
      return buildQ(ctx, {
        title: `出租车起步价 ${P0} 元（含 ${d0} 千米），超过 ${d0} 千米后每千米 ${p1} 元。小明共付车费 ${fare} 元，他行驶了多少千米？`,
        key: `dist:${P0}:${d0}:${p1}:${D}`,
        ...numSlot(D, { unitSuffix: '千米' }),
        explanation: `超出部分费用 = ${fare} - ${P0} = ${extra * p1} 元，超出里程 = ${extra * p1} ÷ ${p1} = ${extra} 千米，总里程 = ${d0} + ${extra} = ${D} 千米。`,
        steps: [`扣除起步价：${fare} - ${P0} = ${extra * p1} 元`, `超出里程：${extra * p1} ÷ ${p1} = ${extra} 千米`, `总里程：${d0} + ${extra} = ${D} 千米`],
      })
    }, ['piecewise', 'word_problem']),
  ],
}
