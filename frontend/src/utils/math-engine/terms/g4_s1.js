// =========================================================================
// 四年级上册（g4_s1）参数化 Templates：人教版 2024 审定 · 7 单元共 28 个
// 蓝图来源：人教版 2024 秋版四年级上册数学目录（万以上数的认识 / 角的度量 /
//           多位数乘两位数 / 加法模型和乘法模型 / 平行四边形和梯形 /
//           条形统计图 / 复习与关联）
// =========================================================================
import { defineTemplate, buildQ, slotInterAndAnswer as S, choiceInterAndAnswer as C } from '../templateFactory.js'

const TERM = 'g4_s1'
const tpl = (unit, suffix, difficulty, section, methodTip, build, tags = []) =>
  defineTemplate({ id: `${TERM}_u${unit}_${suffix}`, termId: TERM, unit, difficulty, section, methodTip, tags, build })

const numSlot = (ans, extra = {}) => S([ans], { keyboardType: 'digits', matchMode: 'exact', ...extra })

export const termConfig = {
  termId: TERM,
  label: '四年级上',
  presets: { quick: 6, standard: 10, challenge: 15 },
  midtermCount: 16,
  finalCount: 24,
  units: [
    { unit: 1, icon: '🌌', title: '万以上数的认识', desc: '亿以内读数写数、大小比较、改写与近似数', color: 'rose' },
    { unit: 2, icon: '📐', title: '角的度量', desc: '线段直线射线、量角、角的分类与计算', color: 'amber' },
    { unit: 3, icon: '✖️', title: '多位数乘两位数', desc: '口算笔算、积的变化规律与行程问题', color: 'emerald' },
    { unit: 4, icon: '⚖️', title: '加法模型和乘法模型', desc: '总量与分量、单价数量总价、速度时间路程', color: 'sky' },
    { unit: 5, icon: '▱', title: '平行四边形和梯形', desc: '平行与垂直、四边形分类与高', color: 'indigo' },
    { unit: 6, icon: '📊', title: '条形统计图', desc: '单式与复式条形统计图的读图与分析', color: 'violet' },
    { unit: 7, icon: '🔗', title: '复习与关联', desc: '大数、运算、图形与统计综合', color: 'slate' },
  ],
  templates: [
    // ---------------- U1 万以上数的认识 ----------------
    tpl(1, 'big_place', 1, '万以上数的数位与计数单位', '从右往左每四位一级：个级、万级、亿级', (ctx) => {
      const unit = ctx.pick([
        { val: 10000, name: '万', prev: '千' },
        { val: 100000, name: '十万', prev: '万' },
        { val: 1000000, name: '百万', prev: '十万' },
        { val: 10000000, name: '千万', prev: '百万' },
        { val: 100000000, name: '亿', prev: '千万' },
      ])
      const k = ctx.ri(2, 9)
      return buildQ(ctx, {
        title: `${k} 个${unit.name}是多少？用「${unit.prev}」作单位表示是多少？`,
        key: `conv:${unit.name}:${k}`,
        ...numSlot(k * 10, { unitSuffix: unit.prev }),
        explanation: `相邻计数单位进率是 10，${k} 个${unit.name} = ${k * 10} 个${unit.prev}。`,
        steps: [`1 ${unit.name} = 10 ${unit.prev}`, `${k} × 10 = ${k * 10}`],
      })
    }, ['number']),

    tpl(1, 'big_compare', 1, '亿以内数的大小比较', '先看位数，位数多的大；位数相同从最高位比起', (ctx) => {
      const a = ctx.ri(10000, 99999999)
      let b = ctx.ri(10000, 99999999)
      if (a === b) b = a + 1
      const correct = a > b ? '>' : '<'
      return buildQ(ctx, {
        title: `${a} ○ ${b}，○ 里填「>」还是「<」？`,
        key: `${a}:${b}`,
        ...C(correct, ['>', '<', '='], ctx.rng),
        explanation: `${a} ${correct} ${b}。${String(a).length !== String(b).length ? `位数多的数大（${String(a).length} 位 vs ${String(b).length} 位）` : '从最高位开始逐位比较'}。`,
        steps: ['先比较位数', '位数相同从最高位比起', `填「${correct}」`],
      })
    }, ['number', 'compare']),

    tpl(1, 'big_round', 2, '四舍五入求近似数', '看要省略尾数的最高位：满 5 进 1，不满 5 舍去', (ctx) => {
      const n = ctx.ri(10000, 999999)
      const unitName = ctx.pick(['万', '千'])
      const div = unitName === '万' ? 10000 : 1000
      const ans = Math.round(n / div) * div
      return buildQ(ctx, {
        title: `用「四舍五入」法把 ${n} 省略${unitName}位后面的尾数，约是多少？`,
        key: `${n}:${unitName}`,
        ...numSlot(ans),
        explanation: `看${unitName === '万' ? '千' : '百'}位上的数字四舍五入，${n} ≈ ${ans}。`,
        steps: [`找到${unitName}位后第一位数字`, `按四舍五入得到 ${ans}`],
      })
    }, ['number', 'round']),

    tpl(1, 'big_rewrite', 2, '整万整亿数的改写', '改写成用「万」或「亿」作单位，去掉末尾 4 个或 8 个 0', (ctx) => {
      const k = ctx.ri(12, 980)
      const n = k * 10000
      return buildQ(ctx, {
        title: `${n} = （  ）万`,
        key: `${n}:${k}`,
        ...numSlot(k, { unitSuffix: '万' }),
        explanation: `去掉末尾 4 个 0：${n} = ${k} 万。`,
        steps: ['1 万 = 10000', `去掉 4 个 0 得 ${k} 万`],
      })
    }, ['number']),

    // ---------------- U2 角的度量 ----------------
    tpl(2, 'angle_measure', 1, '用量角器量角与角的分类', '锐角小于 90°，直角等于 90°，钝角大于 90° 小于 180°', (ctx) => {
      const deg = ctx.pick([ctx.ri(15, 85), 90, ctx.ri(95, 175)])
      const name = deg === 90 ? '直角' : deg < 90 ? '锐角' : '钝角'
      return buildQ(ctx, {
        title: `量得一个角是 ${deg}°，这个角是什么角？`,
        key: `${deg}:${name}`,
        ...C(name, ['锐角', '直角', '钝角', '平角'].filter((x) => x !== name), ctx.rng),
        explanation: `${deg}° ${deg < 90 ? '< 90°' : deg === 90 ? '= 90°' : '> 90° 且 < 180°'}，是${name}。`,
        steps: ['与 90°、180° 比较', `判定为${name}`],
      })
    }, ['geometry']),

    tpl(2, 'angle_relation', 2, '平角、周角与角的关系', '1 平角 = 2 直角 = 180°，1 周角 = 2 平角 = 4 直角 = 360°', (ctx) => {
      const base = ctx.pick([90, 180, 360])
      const times = base === 90 ? ctx.ri(2, 4) : ctx.ri(2, 3)
      const ans = base * times
      const names = { 90: '直角', 180: '平角', 360: '周角' }
      return buildQ(ctx, {
        title: `${times} 个${names[base]}（${base}°）一共是多少度？`,
        key: `${base}:${times}`,
        ...numSlot(ans, { unitSuffix: '°' }),
        explanation: `${times} × ${base}° = ${ans}°。`,
        steps: [`1 ${names[base]} = ${base}°`, `${times} × ${base} = ${ans}°`],
      })
    }, ['geometry']),

    tpl(2, 'angle_unknown', 2, '已知两角和与其中一个角求另一个角', '两个角合起来是多少度，减去已知角就是未知角', (ctx) => {
      const total = ctx.pick([90, 180])
      const a = ctx.ri(15, total - 20)
      const b = total - a
      return buildQ(ctx, {
        title: `两个角合起来是一个${total === 90 ? '直' : '平'}角（${total}°），其中一个角是 ${a}°，另一个角是多少度？`,
        key: `${total}:${a}`,
        ...numSlot(b, { unitSuffix: '°' }),
        explanation: `${total} - ${a} = ${b}°。`,
        steps: [`总和 ${total}°`, `减去 ${a}° 得 ${b}°`],
      })
    }, ['geometry']),

    tpl(2, 'line_position', 1, '平行与垂直概念辨析', '同一平面内不相交的两条直线互相平行；相交成直角就是互相垂直', (ctx) => {
      const items = [
        { name: '互相平行', descs: ['在同一平面内永不相交的两条直线', '两条直线方向相同、始终不相交', '延长后也不会相交的两条直线'] },
        { name: '互相垂直', descs: ['相交成 90° 角的两条直线', '两条直线相交且夹角是直角', '相交后形成四个直角的两条直线'] },
        { name: '相交但不垂直', descs: ['相交形成的角不是直角', '两条直线相交且夹角不是 90°', '相交后既不是平行也不是垂直'] },
      ]
      const item = ctx.pick(items)
      const desc = ctx.pick(item.descs)
      const scene = ctx.pick(['同一平面内', '一张纸面上', '黑板上', '操场上'])
      const askByDesc = ctx.rng() < 0.6
      if (askByDesc) {
        return buildQ(ctx, {
          title: `${scene}有两条直线，「${desc}」描述的是它们的什么位置关系？`,
          key: `d:${item.name}:${desc}:${scene}`,
          ...C(item.name, items.filter((x) => x.name !== item.name).map((x) => x.name), ctx.rng),
          explanation: `${item.name}：${desc}。`,
          steps: ['抓住「是否相交」「交角是否 90°」', `选出 ${item.name}`],
        })
      }
      const others = items.filter((x) => x.name !== item.name).map((x) => ctx.pick(x.descs))
      return buildQ(ctx, {
        title: `${scene}两条直线${item.name}，下面哪种描述正确？`,
        key: `n:${item.name}:${desc}:${scene}`,
        ...C(desc, others, ctx.rng),
        explanation: `${item.name}：${desc}。`,
        steps: ['先看位置关系名称', `对应描述为「${desc}」`],
      })
    }, ['geometry']),

    // ---------------- U3 多位数乘两位数 ----------------
    tpl(3, 'mul_2x2', 2, '两位数乘两位数笔算', '先用个位乘，再用十位乘（末位对齐十位），最后相加', (ctx) => {
      const a = ctx.ri(12, 89)
      const b = ctx.ri(11, 49)
      const ans = a * b
      return buildQ(ctx, {
        title: `列竖式计算：${a} × ${b} = ?`,
        key: `${a}:${b}`,
        visual: { component: 'VerticalAlgoSVG', props: { op: '×', top: String(a), bottom: String(b), result: String(ans) } },
        ...numSlot(ans),
        explanation: `${a} × ${b} = ${ans}。可拆成 ${a} × ${b % 10} = ${a * (b % 10)} 与 ${a} × ${Math.floor(b / 10) * 10} = ${a * Math.floor(b / 10) * 10}，相加得 ${ans}。`,
        steps: [`先用个位 ${b % 10} 乘：${a * (b % 10)}`, `再用十位 ${Math.floor(b / 10)} 乘：${a * Math.floor(b / 10) * 10}`, `两部分相加得 ${ans}`],
      })
    }, ['multiplication']),

    tpl(3, 'mul_3x2', 3, '三位数乘两位数', '按两位数乘法的竖式分步相乘再相加', (ctx) => {
      const a = ctx.ri(105, 680)
      const b = ctx.ri(12, 48)
      const ans = a * b
      return buildQ(ctx, {
        title: `计算：${a} × ${b} = ?`,
        key: `${a}:${b}`,
        ...numSlot(ans),
        explanation: `${a} × ${b} = ${ans}。`,
        steps: [`${a} × ${b % 10} = ${a * (b % 10)}`, `${a} × ${Math.floor(b / 10) * 10} = ${a * Math.floor(b / 10) * 10}`, `合计 ${ans}`],
      })
    }, ['multiplication']),

    tpl(3, 'mul_zero_end', 2, '因数末尾有 0 的乘法', '先算 0 前面的数相乘，再在积末尾补上两个因数末尾 0 的总个数', (ctx) => {
      const a = ctx.ri(12, 89) * 10
      const b = ctx.ri(12, 69) * 10
      const ans = a * b
      const zeros = (String(a).match(/0+$/) || [''])[0].length + (String(b).match(/0+$/) || [''])[0].length
      return buildQ(ctx, {
        title: `${a} × ${b} = ?`,
        key: `${a}:${b}`,
        ...numSlot(ans),
        explanation: `先算 ${a / 10} × ${b / 10} = ${(a / 10) * (b / 10)}，末尾补 ${zeros} 个 0 得 ${ans}。`,
        steps: ['先算 0 前面的数', `末尾补 ${zeros} 个 0`],
      })
    }, ['multiplication']),

    tpl(3, 'mul_change', 3, '积的变化规律', '一个因数不变，另一个因数乘几，积也乘几', (ctx) => {
      const a = ctx.ri(3, 25)
      const b = ctx.ri(3, 25)
      const k = ctx.ri(2, 9)
      const prod = a * b
      const ans = a * b * k
      return buildQ(ctx, {
        title: `已知 ${a} × ${b} = ${prod}，那么 ${a} × ${b * k} = ?`,
        key: `${a}:${b}:${k}`,
        ...numSlot(ans),
        explanation: `第二个因数扩大到原来的 ${k} 倍，积也扩大 ${k} 倍：${prod} × ${k} = ${ans}。`,
        steps: ['观察哪个因数发生了变化', `积也乘 ${k}：${prod} × ${k} = ${ans}`],
      })
    }, ['multiplication']),

    // ---------------- U4 加法模型和乘法模型 ----------------
    tpl(4, 'model_sum_diff', 1, '加法模型：总量 = 分量 + 分量', '求总量用加法；已知总量和一个分量，求另一个分量用减法', (ctx) => {
      const a = ctx.ri(120, 980)
      const b = ctx.ri(120, 980)
      const total = a + b
      const askTotal = ctx.rng() < 0.5
      return buildQ(ctx, {
        title: askTotal
          ? `学校图书室有故事书 ${a} 本、科技书 ${b} 本，一共有多少本？`
          : `学校图书室共有图书 ${total} 本，其中故事书 ${a} 本，其余是科技书，科技书有多少本？`,
        key: `${a}:${b}:${askTotal ? 't' : 'p'}`,
        ...numSlot(askTotal ? total : b, { unitSuffix: '本' }),
        explanation: askTotal ? `${a} + ${b} = ${total} 本` : `${total} - ${a} = ${b} 本`,
        steps: [askTotal ? '把两个分量合起来' : '总量减去已知分量', askTotal ? `${a} + ${b} = ${total}` : `${total} - ${a} = ${b}`],
      })
    }, ['model']),

    tpl(4, 'model_price', 2, '乘法模型：总价 = 单价 × 数量', '已知单价和数量求总价用乘法；已知总价和单价求数量用除法', (ctx) => {
      const price = ctx.ri(12, 98)
      const qty = ctx.ri(3, 25)
      const total = price * qty
      const askTotal = ctx.rng() < 0.5
      const item = ctx.pick(['文具盒', '书包', '笔记本', '篮球', '水彩笔'])
      return buildQ(ctx, {
        title: askTotal
          ? `每个${item} ${price} 元，买 ${qty} 个一共要多少元？`
          : `买 ${qty} 个${item}一共花了 ${total} 元，每个${item}多少元？`,
        key: `${price}:${qty}:${askTotal ? 't' : 'p'}:${item}`,
        ...numSlot(askTotal ? total : price, { unitSuffix: '元' }),
        explanation: askTotal ? `${price} × ${qty} = ${total} 元` : `${total} ÷ ${qty} = ${price} 元`,
        steps: ['总价 = 单价 × 数量', askTotal ? `${price} × ${qty} = ${total}` : `${total} ÷ ${qty} = ${price}`],
      })
    }, ['model']),

    tpl(4, 'model_speed', 2, '乘法模型：路程 = 速度 × 时间', '速度 × 时间 = 路程；路程 ÷ 时间 = 速度', (ctx) => {
      const speed = ctx.ri(40, 120)
      const hours = ctx.ri(2, 9)
      const dist = speed * hours
      const askDist = ctx.rng() < 0.5
      return buildQ(ctx, {
        title: askDist
          ? `一辆汽车每小时行 ${speed} 千米，行驶 ${hours} 小时，一共行了多少千米？`
          : `一辆汽车 ${hours} 小时行了 ${dist} 千米，平均每小时行多少千米？`,
        key: `${speed}:${hours}:${askDist ? 'd' : 's'}`,
        ...numSlot(askDist ? dist : speed, { unitSuffix: askDist ? '千米' : '千米/时' }),
        explanation: askDist ? `${speed} × ${hours} = ${dist} 千米` : `${dist} ÷ ${hours} = ${speed} 千米/时`,
        steps: ['路程 = 速度 × 时间', askDist ? `${speed} × ${hours} = ${dist}` : `${dist} ÷ ${hours} = ${speed}`],
      })
    }, ['model']),

    tpl(4, 'model_buy_change', 3, '购物找零与模型综合', '先算总价，再用付出的钱减去总价得找回的钱', (ctx) => {
      const price = ctx.ri(15, 85)
      const qty = ctx.ri(2, 5)
      const total = price * qty
      const pay = Math.ceil(total / 100) * 100 + 100
      const ans = pay - total
      return buildQ(ctx, {
        title: `买 ${qty} 个每个 ${price} 元的文具，付了 ${pay} 元，应找回多少元？`,
        key: `${price}:${qty}:${pay}`,
        ...numSlot(ans, { unitSuffix: '元' }),
        explanation: `总价 ${price} × ${qty} = ${total} 元，找回 ${pay} - ${total} = ${ans} 元。`,
        steps: [`先算总价：${price} × ${qty} = ${total}`, `再算找零：${pay} - ${total} = ${ans}`],
      })
    }, ['model', 'word']),

    // ---------------- U5 平行四边形和梯形 ----------------
    tpl(5, 'quad_feature', 1, '平行四边形与梯形的特征', '平行四边形两组对边分别平行；梯形只有一组对边平行', (ctx) => {
      const items = [
        { name: '平行四边形', desc: '两组对边分别平行且相等' },
        { name: '梯形', desc: '只有一组对边平行' },
        { name: '长方形', desc: '四个角都是直角，两组对边分别平行' },
        { name: '正方形', desc: '四条边相等，四个角都是直角' },
      ]
      const item = ctx.pick(items)
      return buildQ(ctx, {
        title: `「${item.desc}」描述的是哪种四边形？`,
        key: `${item.name}:${item.desc}`,
        ...C(item.name, items.filter((x) => x.name !== item.name).map((x) => x.name), ctx.rng),
        explanation: `${item.name}：${item.desc}。`,
        steps: ['数一数有几组平行对边，看角是否直角', `选出 ${item.name}`],
      })
    }, ['geometry']),

    tpl(5, 'quad_perim', 2, '平行四边形与梯形周长', '周长 = 四条边长度之和；平行四边形对边相等', (ctx) => {
      const a = ctx.ri(6, 28)
      const b = ctx.ri(4, 20)
      const isPara = ctx.rng() < 0.5
      const c = isPara ? a : ctx.ri(5, 25)
      const d = isPara ? b : ctx.ri(4, 22)
      const ans = a + b + c + d
      return buildQ(ctx, {
        title: isPara
          ? `一个平行四边形相邻两边分别长 ${a} 厘米和 ${b} 厘米，它的周长是多少厘米？`
          : `一个梯形的四条边分别长 ${a}、${b}、${c}、${d} 厘米，它的周长是多少厘米？`,
        key: `${a}:${b}:${c}:${d}:${isPara ? 'p' : 't'}`,
        ...numSlot(ans, { unitSuffix: '厘米' }),
        explanation: isPara
          ? `对边相等，周长 = (${a} + ${b}) × 2 = ${ans} 厘米`
          : `四边相加：${a} + ${b} + ${c} + ${d} = ${ans} 厘米`,
        steps: [isPara ? '平行四边形对边相等' : '梯形周长 = 四边之和', `结果是 ${ans} 厘米`],
      })
    }, ['geometry']),

    tpl(5, 'quad_height', 2, '平行四边形与梯形的高', '从一条边上的一点向对边作垂线，这线段就是高，垂足处成直角', (ctx) => {
      const base = ctx.ri(6, 24)
      const height = ctx.ri(3, 15)
      const shape = ctx.pick(['平行四边形', '梯形'])
      const ans = ctx.rng() < 0.5 ? base : height
      const askBase = ans === base
      return buildQ(ctx, {
        title: `一个${shape}的底是 ${base} 厘米，高是 ${height} 厘米。${askBase ? '底' : '高'}是多少厘米？`,
        key: `${shape}:${base}:${height}:${askBase ? 'b' : 'h'}`,
        ...numSlot(ans, { unitSuffix: '厘米' }),
        explanation: `从题干直接读出${askBase ? '底' : '高'}为 ${ans} 厘米；高与底互相垂直。`,
        steps: ['高是底边到对边的垂直线段', `题中${askBase ? '底' : '高'}为 ${ans} 厘米`],
      })
    }, ['geometry']),

    tpl(5, 'quad_count', 3, '数图形中的平行四边形/梯形个数', '先数单个的，再数两个拼成的，按大小分类不重不漏', (ctx) => {
      const singles = ctx.ri(3, 6)
      const pairs = ctx.ri(1, 3)
      const ans = singles + pairs
      return buildQ(ctx, {
        title: `一张由 ${singles} 个基本小梯形拼成的图形中，单个小梯形有 ${singles} 个，另外还能拼出 ${pairs} 个大梯形。图中一共有几个梯形？`,
        key: `${singles}:${pairs}`,
        ...numSlot(ans, { unitSuffix: '个' }),
        explanation: `单个的 ${singles} 个 + 拼成的大梯形 ${pairs} 个 = ${ans} 个。`,
        steps: ['按从大到小（或从小到大）分类数', `${singles} + ${pairs} = ${ans}`],
      })
    }, ['geometry', 'count']),

    // ---------------- U6 条形统计图 ----------------
    tpl(6, 'bar_read', 1, '单式条形统计图读数', '看清横轴类别和纵轴每格代表的单位，对准柱顶读数', (ctx) => {
      const cats = ['阅读', '运动', '画画', '音乐']
      const vals = cats.map(() => ctx.ri(4, 36))
      const idx = ctx.ri(0, cats.length - 1)
      return buildQ(ctx, {
        title: `条形统计图显示「${cats[idx]}」一项是多少？`,
        key: `${vals.join(',')}:${idx}`,
        visual: { component: 'DataChartSVG', props: { mode: 'double_bar', title: '最喜欢的活动', categories: cats, series: [{ name: '人数', values: vals }], unit: '人' } },
        ...numSlot(vals[idx], { unitSuffix: '人' }),
        explanation: `找到「${cats[idx]}」对应的直条，读数是 ${vals[idx]} 人。`,
        steps: ['在横轴找到对应类别', '看柱顶对应的纵轴刻度', `读数为 ${vals[idx]} 人`],
      })
    }, ['statistics']),

    tpl(6, 'bar_diff', 2, '条形统计图求两项差值', '分别读出两项数据，再用大数减小数', (ctx) => {
      const cats = ['一月', '二月', '三月', '四月']
      const vals = cats.map(() => ctx.ri(8, 60))
      const [i, j] = ctx.pickUnique([0, 1, 2, 3], 2)
      const ans = Math.abs(vals[i] - vals[j])
      return buildQ(ctx, {
        title: `根据条形统计图，「${cats[i]}」和「${cats[j]}」相差多少？`,
        key: `${vals.join(',')}:${i}:${j}`,
        visual: { component: 'DataChartSVG', props: { mode: 'double_bar', title: '各月读书本数', categories: cats, series: [{ name: '本数', values: vals }], unit: '本' } },
        ...numSlot(ans, { unitSuffix: '本' }),
        explanation: `${cats[i]} ${vals[i]} 本，${cats[j]} ${vals[j]} 本，相差 ${Math.max(vals[i], vals[j])} - ${Math.min(vals[i], vals[j])} = ${ans} 本。`,
        steps: [`读出两项：${vals[i]} 与 ${vals[j]}`, `大数减小数得 ${ans}`],
      })
    }, ['statistics']),

    tpl(6, 'bar_total', 2, '条形统计图求合计与平均', '把各项数据相加得总数；总数 ÷ 项数 = 平均数（整除时）', (ctx) => {
      const cats = ['甲组', '乙组', '丙组', '丁组']
      const avg = ctx.ri(10, 30)
      const offsets = [0, 0, 0, 0]
      for (let i = 0; i < 3; i++) offsets[i] = ctx.ri(-5, 5)
      offsets[3] = -(offsets[0] + offsets[1] + offsets[2])
      const vals = offsets.map((o) => avg + o)
      const ans = vals.reduce((a, b) => a + b, 0)
      return buildQ(ctx, {
        title: `根据条形统计图，四个小组一共有多少人？`,
        key: `total:${vals.join(',')}`,
        visual: { component: 'DataChartSVG', props: { mode: 'double_bar', title: '各组人数', categories: cats, series: [{ name: '人数', values: vals }], unit: '人' } },
        ...numSlot(ans, { unitSuffix: '人' }),
        explanation: `${vals.join(' + ')} = ${ans} 人。`,
        steps: ['逐项读出四个数据', `相加得 ${ans}`],
      })
    }, ['statistics']),

    tpl(6, 'bar_double', 3, '复式条形统计图比较', '先看图例分清两组颜色，再找对应类别作比较', (ctx) => {
      const cats = ['阅读', '运动', '画画', '音乐']
      const boys = cats.map(() => ctx.ri(5, 30))
      const girls = cats.map(() => ctx.ri(5, 30))
      const idx = ctx.ri(0, cats.length - 1)
      const diff = Math.abs(boys[idx] - girls[idx])
      return buildQ(ctx, {
        title: `复式条形统计图中，「${cats[idx]}」项目男生与女生人数相差多少？`,
        key: `${boys.join(',')}:${girls.join(',')}:${idx}`,
        visual: { component: 'DataChartSVG', props: { mode: 'double_bar', title: '男女生最喜欢的活动', categories: cats, series: [{ name: '男生', values: boys }, { name: '女生', values: girls }], unit: '人' } },
        ...numSlot(diff, { unitSuffix: '人' }),
        explanation: `${cats[idx]}：男生 ${boys[idx]} 人、女生 ${girls[idx]} 人，相差 ${diff} 人。`,
        steps: ['按图例找到男生、女生两根柱', `读作 ${boys[idx]} 与 ${girls[idx]}`, `相差 ${diff}`],
      })
    }, ['statistics']),

    // ---------------- U7 复习与关联 ----------------
    tpl(7, 'review_big_round', 2, '大数近似与改写综合', '先分级，再看要省略尾数的最高位四舍五入', (ctx) => {
      const n = ctx.ri(100000, 9999999)
      const rounded = Math.round(n / 10000) * 10000
      return buildQ(ctx, {
        title: `把 ${n} 省略万位后面的尾数，约是多少万？`,
        key: `${n}`,
        ...numSlot(rounded / 10000, { unitSuffix: '万' }),
        explanation: `${n} ≈ ${rounded} = ${rounded / 10000} 万。`,
        steps: ['看千位数字四舍五入到万位', `得 ${rounded / 10000} 万`],
      })
    }, ['review']),

    tpl(7, 'review_mul_div', 2, '乘法与除法互逆综合', '积 ÷ 一个因数 = 另一个因数，用来验算乘法', (ctx) => {
      const a = ctx.ri(12, 65)
      const b = ctx.ri(11, 39)
      const prod = a * b
      return buildQ(ctx, {
        title: `已知 ${a} × ${b} = ${prod}，那么 ${prod} ÷ ${a} = ?`,
        key: `${a}:${b}`,
        ...numSlot(b),
        explanation: `积除以一个因数等于另一个因数，结果是 ${b}。`,
        steps: ['乘除法互为逆运算', `${prod} ÷ ${a} = ${b}`],
      })
    }, ['review']),

    tpl(7, 'review_angle', 2, '角的度数与平角关系综合', '平角 180°，周角 360°；用减法求剩余角', (ctx) => {
      const a = ctx.ri(20, 160)
      const b = 180 - a
      return buildQ(ctx, {
        title: `把一个平角分成两个角，一个是 ${a}°，另一个是多少度？`,
        key: `${a}`,
        ...numSlot(b, { unitSuffix: '°' }),
        explanation: `180 - ${a} = ${b}°。`,
        steps: ['平角 = 180°', `180 - ${a} = ${b}°`],
      })
    }, ['review']),

    tpl(7, 'review_trip', 3, '行程与费用两步综合应用', '先求路程或总价，再按题意做第二步计算', (ctx) => {
      const speed = ctx.ri(50, 110)
      const hours = ctx.ri(2, 6)
      const extra = ctx.ri(10, 80)
      const dist = speed * hours
      const ans = dist + extra
      return buildQ(ctx, {
        title: `汽车以每小时 ${speed} 千米的速度行驶 ${hours} 小时，之后又行驶了 ${extra} 千米，一共行驶多少千米？`,
        key: `${speed}:${hours}:${extra}`,
        ...numSlot(ans, { unitSuffix: '千米' }),
        explanation: `前段路程 ${speed} × ${hours} = ${dist} 千米，加上 ${extra} 千米得 ${ans} 千米。`,
        steps: [`先算前段：${speed} × ${hours} = ${dist}`, `再加 ${extra} 得 ${ans}`],
      })
    }, ['review', 'word']),
  ],
}
