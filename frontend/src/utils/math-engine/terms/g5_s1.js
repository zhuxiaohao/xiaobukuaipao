// =========================================================================
// 五年级上册（g5_s1）参数化 Templates：人教版 2024 审定 · 8 单元共 28 个
// 蓝图来源：人教版 2024 秋版五年级上册数学目录（观察简单组合体 / 小数乘除法 /
//           图形的运动 / 用字母表示数和数量关系 / 多边形的面积 / 可能性 /
//           复习与关联含植树问题·有趣的密铺）
// 所有小数运算均经 mathHelpers 定点处理
// =========================================================================
import { defineTemplate, buildQ, slotInterAndAnswer as S, choiceInterAndAnswer as C } from '../templateFactory.js'
import { decAdd, decSub, decMul, decDiv, formatNum } from '../mathHelpers.js'

const TERM = 'g5_s1'
const tpl = (unit, suffix, difficulty, section, methodTip, build, tags = []) =>
  defineTemplate({ id: `${TERM}_u${unit}_${suffix}`, termId: TERM, unit, difficulty, section, methodTip, tags, build })

const intSlot = (ans, extra = {}) => S([ans], { keyboardType: 'digits', matchMode: 'exact', ...extra })
const decSlot = (ans, extra = {}) => S([ans], { keyboardType: 'decimal', matchMode: 'numeric', tolerance: 0.001, ...extra })

export const termConfig = {
  termId: TERM,
  label: '五年级上',
  presets: { quick: 6, standard: 10, challenge: 15 },
  midtermCount: 16,
  finalCount: 24,
  units: [
    { unit: 1, icon: '🧊', title: '观察简单组合体', desc: '从不同方向看立体图形与最少/最多块数', color: 'rose' },
    { unit: 2, icon: '✖️', title: '小数乘法', desc: '小数乘整数、小数乘小数与运算律推广', color: 'amber' },
    { unit: 3, icon: '➗', title: '小数除法', desc: '除数是整数、一个数除以小数与商的近似数', color: 'emerald' },
    { unit: 4, icon: '🦋', title: '图形的运动', desc: '轴对称、平移、旋转与设计图案', color: 'sky' },
    { unit: 5, icon: '🔤', title: '用字母表示数和数量关系', desc: '代数式求值、等量关系与百数表探秘', color: 'indigo' },
    { unit: 6, icon: '⏢', title: '多边形的面积', desc: '平行四边形、三角形、梯形与组合图形面积', color: 'violet' },
    { unit: 7, icon: '🎲', title: '可能性', desc: '事件确定性与可能性大小、掷一掷', color: 'cyan' },
    { unit: 8, icon: '🔗', title: '复习与关联', desc: '小数运算、植树问题与有趣的密铺', color: 'orange' },
  ],
  templates: [
    // ---------------- U1 观察简单组合体 ----------------
    tpl(1, 'cube_min', 2, '根据视图摆组合体（最少块数）', '每个看到的位置至少放 1 块，重叠处可共用', (ctx) => {
      const cols = ctx.ri(3, 5)
      const heights = Array.from({ length: cols }, () => ctx.ri(1, 3))
      const ans = heights.reduce((a, b) => a + b, 0)
      return buildQ(ctx, {
        title: `从前面看一排小正方体，${cols} 列的高度分别是 ${heights.join('、')} 层。搭成这个视图最少需要几个小正方体？`,
        key: `${heights.join(',')}`,
        ...intSlot(ans, { unitSuffix: '个' }),
        explanation: `每列至少有对应层数的小正方体，最少 ${heights.join(' + ')} = ${ans} 个。`,
        steps: ['每列放满对应高度即可最少', `相加得 ${ans} 个`],
      })
    }, ['geometry']),

    tpl(1, 'cube_max', 3, '给定前后排数求最多块数', '最高层数为 h 时，每个位置最多可叠 h 块，最多 = 格数 × 最高层', (ctx) => {
      const rows = ctx.ri(2, 3)
      const cols = ctx.ri(2, 3)
      const maxH = ctx.ri(2, 3)
      const ans = rows * cols * maxH
      return buildQ(ctx, {
        title: `用相同的小正方体搭一个 ${rows} 行 ${cols} 列的长方体，最高叠 ${maxH} 层。最多可以放几个小正方体？`,
        key: `${rows}:${cols}:${maxH}`,
        ...intSlot(ans, { unitSuffix: '个' }),
        explanation: `每层 ${rows} × ${cols} = ${rows * cols} 个，共 ${maxH} 层，最多 ${ans} 个。`,
        steps: [`每层 ${rows * cols} 个`, `${rows * cols} × ${maxH} = ${ans}`],
      })
    }, ['geometry']),

    tpl(1, 'cube_from_top', 2, '从上面看的形状与占地格数', '俯视图中每个方格对应至少 1 个小正方体', (ctx) => {
      const rows = ctx.ri(2, 4)
      const cols = ctx.ri(2, 4)
      const cells = ctx.ri(rows * 2, rows * cols)
      const ans = cells
      return buildQ(ctx, {
        title: `从上面看一个由小正方体摆成的组合体，看到 ${cells} 个方格。这个组合体至少用了几个小正方体？`,
        key: `${rows}:${cols}:${cells}`,
        ...intSlot(ans, { unitSuffix: '个' }),
        explanation: `俯视图每个方格下至少有 1 块，所以最少 ${ans} 个。`,
        steps: ['俯视图每个方格对应一摞正方体', '每摞至少 1 块，共 ' + ans + ' 块'],
      })
    }, ['geometry']),

    // ---------------- U2 小数乘法 ----------------
    tpl(2, 'dec_mul_int', 1, '小数乘整数', '先按整数乘法算，再看因数里有几位小数，积里就点几位', (ctx) => {
      const aInt = ctx.ri(11, 98)
      const dec = ctx.ri(1, 9)
      const a = formatNum(decDiv(aInt, 10, 2))
      const b = ctx.ri(2, 9)
      const ans = formatNum(decMul(a, b, 2))
      return buildQ(ctx, {
        title: `${a} × ${b} = ?`,
        key: `${a}:${b}`,
        ...decSlot(ans),
        explanation: `先算 ${aInt} × ${b} = ${aInt * b}，因数有 1 位小数，积是 ${ans}。`,
        steps: [`${aInt} × ${b} = ${aInt * b}`, '积里从右往左数 1 位点小数点', `得 ${ans}`],
      })
    }, ['decimal', 'multiplication']),

    tpl(2, 'dec_mul_dec', 2, '小数乘小数', '两个因数共有几位小数，积就从右往左数几位点小数点', (ctx) => {
      const a = formatNum(decDiv(ctx.ri(11, 89), 10, 2))
      const b = formatNum(decDiv(ctx.ri(11, 89), 10, 2))
      const ans = formatNum(decMul(a, b, 2))
      return buildQ(ctx, {
        title: `计算：${a} × ${b} = ?`,
        key: `${a}:${b}`,
        ...decSlot(ans),
        explanation: `先按整数算，再数小数位数：${a} × ${b} = ${ans}。`,
        steps: ['先按整数乘法算出积', '两个因数共 2 位小数，积点 2 位', `得 ${ans}`],
      })
    }, ['decimal', 'multiplication']),

    tpl(2, 'dec_mul_law', 2, '整数乘法运算律推广到小数', '凑整配对：看到 25 找 4、看到 125 找 8，或用分配律', (ctx) => {
      const a = formatNum(decDiv(ctx.ri(11, 89), 10, 2))
      const b = ctx.pick([4, 8, 25, 125])
      const c = b === 4 || b === 25 ? 25 : 8
      if (b === 4) {
        const ans = formatNum(decMul(decMul(a, b, 2), c, 2))
        return buildQ(ctx, {
          title: `简算：${a} × 4 × 25 = ?`,
          key: `chain:${a}:${b}:${c}`,
          ...decSlot(ans),
          explanation: `4 × 25 = 100，所以 ${a} × 100 = ${ans}。`,
          steps: ['先算 4 × 25 = 100', `${a} × 100 = ${ans}`],
        })
      }
      const k = ctx.pick([0.8, 1.2, 2.5, 0.4])
      const ka = formatNum(decMul(a, k, 2))
      const kb = formatNum(decMul(b, k, 2))
      const ans = formatNum(decAdd(ka, kb, 2))
      return buildQ(ctx, {
        title: `简算：${a} × ${k} + ${b} × ${k} = ?`,
        key: `dist:${a}:${b}:${k}`,
        ...decSlot(ans),
        explanation: `提取公因数 ${k}：(${a} + ${b}) × ${k} = ${formatNum(decAdd(a, b, 2))} × ${k} = ${ans}。`,
        steps: ['逆向用乘法分配律', `(${a} + ${b}) × ${k} = ${ans}`],
      })
    }, ['decimal', 'shortcut']),

    tpl(2, 'dec_mul_word', 3, '小数乘法解决购物问题', '单价 × 数量 = 总价，结果按「元」保留两位小数', (ctx) => {
      const price = formatNum(decDiv(ctx.ri(15, 125), 10, 2))
      const qty = ctx.ri(2, 8)
      const ans = formatNum(decMul(price, qty, 2))
      const item = ctx.pick(['笔记本', '面包', '钢笔', '胶带', '铅笔'])
      return buildQ(ctx, {
        title: `一本${item} ${price} 元，买 ${qty} 本一共需要多少元？`,
        key: `${price}:${qty}:${item}`,
        ...decSlot(ans, { unitSuffix: '元' }),
        explanation: `${price} × ${qty} = ${ans} 元。`,
        steps: ['总价 = 单价 × 数量', `${price} × ${qty} = ${ans} 元`],
      })
    }, ['decimal', 'word']),

    // ---------------- U3 小数除法 ----------------
    tpl(3, 'dec_div_int', 1, '除数是整数的小数除法', '按整数除法算，商的小数点与被除数对齐', (ctx) => {
      const qInt = ctx.ri(12, 95)
      const d = ctx.ri(2, 9)
      const dividend = formatNum(decDiv(qInt, 10, 2))
      const ans = formatNum(decDiv(dividend, d, 2))
      return buildQ(ctx, {
        title: `${dividend} ÷ ${d} = ?`,
        key: `${dividend}:${d}`,
        ...decSlot(ans),
        explanation: `商的小数点与被除数对齐：${dividend} ÷ ${d} = ${ans}。`,
        steps: ['按整数除法方法计算', `商的小数点对齐被除数，得 ${ans}`],
      })
    }, ['decimal', 'division']),

    tpl(3, 'dec_div_dec', 2, '一个数除以小数', '先把除数变成整数：除数和被除数同时扩大相同倍数', (ctx) => {
      const q = formatNum(decDiv(ctx.ri(12, 96), 10, 2))
      const d = formatNum(decDiv(ctx.ri(2, 9), 10, 2))
      const dividend = formatNum(decMul(q, d, 2))
      return buildQ(ctx, {
        title: `${dividend} ÷ ${d} = ?`,
        key: `${dividend}:${d}`,
        ...decSlot(q),
        explanation: `除数和被除数同时乘 10，变成 ${formatNum(decMul(dividend, 10, 2))} ÷ ${formatNum(decMul(d, 10, 2))} = ${q}。`,
        steps: ['把除数化成整数', '被除数同时扩大相同倍数', `商是 ${q}`],
      })
    }, ['decimal', 'division']),

    tpl(3, 'dec_div_round', 3, '商的近似数（四舍五入）', '除到比需要保留的小数位数多一位，再四舍五入', (ctx) => {
      const a = formatNum(decDiv(ctx.ri(25, 189), 10, 2))
      const b = ctx.ri(3, 9)
      const exact = decDiv(a, b, 3)
      const ans = Number(exact).toFixed(1)
      return buildQ(ctx, {
        title: `${a} ÷ ${b} 的商保留一位小数约是多少？`,
        key: `${a}:${b}`,
        ...decSlot(ans),
        explanation: `${a} ÷ ${b} ≈ ${exact}，保留一位小数约是 ${ans}。`,
        steps: ['多除一位得到 ' + exact, '按四舍五入保留一位小数', `约 ${ans}`],
      })
    }, ['decimal', 'division', 'round']),

    tpl(3, 'dec_div_word', 2, '小数除法解决平均分问题', '总量 ÷ 份数 = 每份量', (ctx) => {
      const each = formatNum(decDiv(ctx.ri(12, 68), 10, 2))
      const n = ctx.ri(2, 8)
      const total = formatNum(decMul(each, n, 2))
      const item = ctx.pick(['彩带', '铁丝', '绳子', '面包'])
      return buildQ(ctx, {
        title: `把 ${total} 米${item}平均分成 ${n} 段，每段长多少米？`,
        key: `${total}:${n}:${item}`,
        ...decSlot(each, { unitSuffix: '米' }),
        explanation: `${total} ÷ ${n} = ${each} 米。`,
        steps: ['平均分用除法', `${total} ÷ ${n} = ${each}`],
      })
    }, ['decimal', 'word']),

    // ---------------- U4 图形的运动 ----------------
    tpl(4, 'motion_type', 1, '轴对称、平移与旋转辨析', '平移方向不变、位置变；旋转绕定点转；对折重合是轴对称', (ctx) => {
      const items = [
        { name: '平移', cases: ['电梯上下升降', '推拉窗左右滑动', '抽屉推拉', '传送带运送箱子', '滑雪运动员沿直线滑行'] },
        { name: '旋转', cases: ['风扇叶片转动', '钟表指针走动', '旋转门转动', '摩天轮转动', '风车迎风转动'] },
        { name: '轴对称', cases: ['沿一条直线对折后两边完全重合', '蝴蝶左右翅膀关于中线对称', '剪纸对折展开后左右镜像'] },
      ]
      const item = ctx.pick(items)
      const desc = ctx.pick(item.cases)
      const askByDesc = ctx.rng() < 0.6
      if (askByDesc) {
        return buildQ(ctx, {
          title: `「${desc}」对应的是哪种图形运动或对称现象？`,
          key: `d:${item.name}:${desc}`,
          ...C(item.name, items.filter((x) => x.name !== item.name).map((x) => x.name), ctx.rng),
          explanation: `${desc}属于${item.name}。`,
          steps: ['判断是沿直线移动、绕点转动还是对折重合', `选出 ${item.name}`],
        })
      }
      const others = items.filter((x) => x.name !== item.name).map((x) => ctx.pick(x.cases))
      return buildQ(ctx, {
        title: `下面哪一种现象属于「${item.name}」？`,
        key: `n:${item.name}:${desc}:${others.join(',')}`,
        ...C(desc, others, ctx.rng),
        explanation: `${desc}属于${item.name}。`,
        steps: [`理解${item.name}的特征`, `选出「${desc}」`],
      })
    }, ['geometry']),

    tpl(4, 'symmetry_count', 1, '常见图形对称轴条数', '轴对称图形沿对称轴对折两边完全重合', (ctx) => {
      const items = [
        { name: '长方形', n: 2 },
        { name: '正方形', n: 4 },
        { name: '等边三角形', n: 3 },
        { name: '圆', n: '无数' },
        { name: '等腰三角形', n: 1 },
      ]
      const item = ctx.pick(items)
      const key = String(item.n)
      const decoys = ctx.shuffle(['1条', '2条', '3条', '4条', '无数条'].filter((x) => x !== `${key}条`)).slice(0, 3)
      const askByCount = ctx.rng() < 0.35
      if (askByCount) {
        const correct = items.find((x) => String(x.n) === key).name
        return buildQ(ctx, {
          title: `下面哪种图形有 ${key} 条对称轴？`,
          key: `byCount:${key}:${decoys.join(',')}`,
          ...C(correct, items.filter((x) => x.name !== correct).map((x) => x.name).slice(0, 3), ctx.rng),
          explanation: `${correct}有 ${key} 条对称轴。`,
          steps: ['逐个检验各图形的对称轴条数', `选出 ${correct}`],
        })
      }
      return buildQ(ctx, {
        title: `${item.name}有几条对称轴？`,
        key: `${item.name}:${key}:${decoys.join(',')}`,
        visual: { component: 'Geometry2DSVG', props: { mode: 'symmetry', params: { shape: item.name === '等腰三角形' ? 'triangle' : item.name === '圆' ? 'circle' : item.name === '正方形' ? 'square' : 'rect' } } },
        ...C(`${key}条`, decoys, ctx.rng),
        explanation: `${item.name}有 ${item.n} 条对称轴。`,
        steps: ['找出所有能使图形对折重合的直线', `共 ${item.n} 条`],
      })
    }, ['geometry']),

    tpl(4, 'rotate_angle', 2, '旋转角度与方向', '钟面一圈 360°，每大格 30°；顺/逆时针决定转向', (ctx) => {
      const step = ctx.pick([1, 2, 3, 4, 6])
      const deg = step * 30
      const cw = ctx.rng() < 0.5
      return buildQ(ctx, {
        title: `钟面上的分针从 12 出发，${cw ? '顺时针' : '逆时针'}旋转了 ${step} 大格，旋转了多少度？`,
        key: `${step}:${deg}:${cw ? 'cw' : 'ccw'}`,
        ...intSlot(deg, { unitSuffix: '°' }),
        explanation: `每大格 30°，${step} × 30° = ${deg}°。`,
        steps: ['钟面 12 大格共 360°，每格 30°', `${step} × 30 = ${deg}°`],
      })
    }, ['geometry']),

    // ---------------- U5 用字母表示数和数量关系 ----------------
    tpl(5, 'algebra_eval', 1, '用字母表示数并代入求值', '把字母的值代入式子，按运算顺序计算', (ctx) => {
      const a = ctx.ri(2, 15)
      const b = ctx.ri(1, 9)
      const x = ctx.ri(2, 12)
      const ans = a * x + b
      return buildQ(ctx, {
        title: `当 x = ${x} 时，求式子 ${a}x + ${b} 的值。`,
        key: `${a}:${b}:${x}`,
        ...intSlot(ans),
        explanation: `${a} × ${x} + ${b} = ${a * x} + ${b} = ${ans}。`,
        steps: [`代入 x = ${x}`, `先乘后加：${a * x} + ${b} = ${ans}`],
      })
    }, ['algebra']),

    tpl(5, 'algebra_price', 2, '用字母表示总价与找零', '总价 = 单价 × 数量；找零 = 付出钱数 - 总价', (ctx) => {
      const price = ctx.ri(3, 18)
      const pay = ctx.ri(50, 200)
      const maxN = Math.floor((pay - 5) / price)
      const n = ctx.ri(2, Math.max(2, maxN))
      const ans = pay - price * n
      return buildQ(ctx, {
        title: `每支笔 ${price} 元，买 n 支，付了 ${pay} 元。当 n = ${n} 时，应找回多少元？`,
        key: `${price}:${pay}:${n}`,
        ...intSlot(ans, { unitSuffix: '元' }),
        explanation: `找零 = ${pay} - ${price} × ${n} = ${pay} - ${price * n} = ${ans} 元。`,
        steps: [`总价 = ${price} × ${n} = ${price * n}`, `找零 = ${pay} - ${price * n} = ${ans}`],
      })
    }, ['algebra', 'word']),

    tpl(5, 'algebra_hundred', 2, '探秘百数表：用字母表示相邻格', '百数表中向右 +1、向下 +10', (ctx) => {
      const n = ctx.ri(11, 88)
      const dir = ctx.pick([
        { name: '右边', delta: 1 },
        { name: '左边', delta: -1 },
        { name: '下面', delta: 10 },
        { name: '上面', delta: -10 },
      ])
      const ans = n + dir.delta
      return buildQ(ctx, {
        title: `百数表中数 n = ${n}，它${dir.name}一格的数是多少？`,
        key: `${n}:${dir.name}`,
        ...intSlot(ans),
        explanation: `向${dir.name}一格${dir.delta > 0 ? '加' : '减'} ${Math.abs(dir.delta)}：${n} ${dir.delta > 0 ? '+' : '-'} ${Math.abs(dir.delta)} = ${ans}。`,
        steps: ['百数表向右 +1、向下 +10', `向${dir.name}移动得 ${ans}`],
      })
    }, ['algebra', 'pattern']),

    tpl(5, 'algebra_equation', 3, '用等式表示数量关系并求解', '根据「总量 = 分量之和」列等式，再求未知数', (ctx) => {
      const a = ctx.ri(3, 15)
      const x = ctx.ri(2, 20)
      const total = a + x
      return buildQ(ctx, {
        title: `小明有 ${a} 张卡片，比小红少 ${x} 张，小红有多少张？`,
        key: `${a}:${x}`,
        ...intSlot(a + x, { unitSuffix: '张' }),
        explanation: `小红 = 小明 + ${x} = ${a} + ${x} = ${a + x} 张。`,
        steps: ['「小明比小红少」说明小红更多', `${a} + ${x} = ${a + x}`],
      })
    }, ['algebra', 'word']),

    // ---------------- U6 多边形的面积 ----------------
    tpl(6, 'area_para', 1, '平行四边形的面积', '面积 = 底 × 高（高是垂直于底的线段）', (ctx) => {
      const a = ctx.ri(5, 24)
      const h = ctx.ri(3, 18)
      const ans = a * h
      return buildQ(ctx, {
        title: `一个平行四边形的底是 ${a} 厘米，高是 ${h} 厘米，面积是多少平方厘米？`,
        key: `${a}:${h}`,
        ...intSlot(ans, { unitSuffix: '平方厘米' }),
        explanation: `S = 底 × 高 = ${a} × ${h} = ${ans} 平方厘米。`,
        steps: ['平行四边形面积 = 底 × 高', `${a} × ${h} = ${ans}`],
      })
    }, ['geometry', 'area']),

    tpl(6, 'area_tri', 2, '三角形的面积', '面积 = 底 × 高 ÷ 2；两个完全一样的三角形可拼成平行四边形', (ctx) => {
      const a = ctx.ri(4, 26) * 2
      const h = ctx.ri(3, 18)
      const ans = (a * h) / 2
      return buildQ(ctx, {
        title: `一个三角形的底是 ${a} 厘米，高是 ${h} 厘米，面积是多少平方厘米？`,
        key: `${a}:${h}`,
        ...intSlot(ans, { unitSuffix: '平方厘米' }),
        explanation: `S = 底 × 高 ÷ 2 = ${a} × ${h} ÷ 2 = ${ans} 平方厘米。`,
        steps: ['三角形面积 = 底 × 高 ÷ 2', `${a} × ${h} ÷ 2 = ${ans}`],
      })
    }, ['geometry', 'area']),

    tpl(6, 'area_trap', 2, '梯形的面积', '面积 = (上底 + 下底) × 高 ÷ 2', (ctx) => {
      const a = ctx.ri(3, 15)
      const b = ctx.ri(a + 2, a + 18)
      const h = ctx.ri(3, 16)
      const ans = formatNum(((a + b) * h) / 2)
      return buildQ(ctx, {
        title: `一个梯形的上底是 ${a} 厘米，下底是 ${b} 厘米，高是 ${h} 厘米，面积是多少平方厘米？`,
        key: `${a}:${b}:${h}`,
        ...decSlot(ans, { unitSuffix: '平方厘米' }),
        explanation: `S = (${a} + ${b}) × ${h} ÷ 2 = ${ans} 平方厘米。`,
        steps: ['梯形面积 = (上底 + 下底) × 高 ÷ 2', `(${a} + ${b}) × ${h} ÷ 2 = ${ans}`],
      })
    }, ['geometry', 'area']),

    tpl(6, 'area_combo', 3, '组合图形面积（割补法）', '把组合图形分割成几个基本图形，分别求面积再相加', (ctx) => {
      const a = ctx.ri(6, 20)
      const b = ctx.ri(4, 14)
      const h = ctx.ri(4, 12)
      const ans = formatNum(a * b + (a * h) / 2)
      return buildQ(ctx, {
        title: `一个组合图形由一个长 ${a} 厘米、宽 ${b} 厘米的长方形和一个底 ${a} 厘米、高 ${h} 厘米的三角形拼成。总面积是多少平方厘米？`,
        key: `${a}:${b}:${h}`,
        ...decSlot(ans, { unitSuffix: '平方厘米' }),
        explanation: `长方形 ${a} × ${b} = ${a * b}，三角形 ${a} × ${h} ÷ 2 = ${(a * h) / 2}，合计 ${ans} 平方厘米。`,
        steps: [`长方形面积 ${a * b}`, `三角形面积 ${(a * h) / 2}`, `相加得 ${ans}`],
      })
    }, ['geometry', 'area']),

    // ---------------- U7 可能性 ----------------
    tpl(7, 'prob_certain', 1, '事件确定性与可能性描述', '一定发生 / 可能发生 / 不可能发生，看条件是否必然', (ctx) => {
      const cases = [
        { text: '袋子里全是红球，摸出一个红球', ans: '一定' },
        { text: '袋子里全是红球，摸出一个白球', ans: '不可能' },
        { text: '袋子里有红球和黄球，摸出一个红球', ans: '可能' },
        { text: '太阳从东方升起', ans: '一定' },
        { text: '掷一枚骰子得到 7 点', ans: '不可能' },
      ]
      const item = ctx.pick(cases)
      return buildQ(ctx, {
        title: `「${item.text}」用「一定 / 可能 / 不可能」描述，应选哪个？`,
        key: `${item.text}:${item.ans}`,
        ...C(item.ans, ['一定', '可能', '不可能'].filter((x) => x !== item.ans), ctx.rng),
        explanation: `${item.text} 是「${item.ans}」事件。`,
        steps: ['分析袋中或实验的所有可能结果', `判断为「${item.ans}」`],
      })
    }, ['probability']),

    tpl(7, 'prob_size', 2, '可能性大小比较', '数量多的被摸到的可能性大，数量相同则一样大', (ctx) => {
      const r = ctx.ri(1, 9)
      const b = ctx.ri(1, 9)
      const correct = r > b ? '摸到红球可能性大' : r < b ? '摸到蓝球可能性大' : '两种可能性一样大'
      return buildQ(ctx, {
        title: `袋子里有 ${r} 个红球和 ${b} 个蓝球（除颜色外完全相同），任意摸一个，哪种说法正确？`,
        key: `${r}:${b}`,
        ...C(correct, ['摸到红球可能性大', '摸到蓝球可能性大', '两种可能性一样大'].filter((x) => x !== correct), ctx.rng),
        explanation: `${r} ${r > b ? '>' : r < b ? '<' : '='} ${b}，所以${correct}。`,
        steps: ['比较两种颜色球的数量', '数量越多，被摸到的可能性越大'],
      })
    }, ['probability']),

    tpl(7, 'prob_dice', 3, '掷一掷：两枚骰子点数和', '两枚骰子点数和最小 2、最大 12，7 出现的方法最多', (ctx) => {
      const a = ctx.ri(1, 6)
      const b = ctx.ri(1, 6)
      const sum = a + b
      const askMinMax = ctx.rng() < 0.4
      if (askMinMax) {
        const ans = ctx.pick([2, 12])
        return buildQ(ctx, {
          title: `同时掷两枚骰子，点数和${ans === 2 ? '最小' : '最大'}是多少？`,
          key: `mm:${ans}`,
          ...intSlot(ans),
          explanation: `最小 1 + 1 = 2，最大 6 + 6 = 12，所以是 ${ans}。`,
          steps: ['每枚骰子 1~6 点', `最小 2，最大 12，取 ${ans}`],
        })
      }
      return buildQ(ctx, {
        title: `小明掷出 ${a} 点，小红掷出 ${b} 点，两枚骰子的点数和是多少？`,
        key: `sum:${a}:${b}`,
        ...intSlot(sum),
        explanation: `${a} + ${b} = ${sum}。`,
        steps: ['把两枚骰子的点数相加', `${a} + ${b} = ${sum}`],
      })
    }, ['probability']),

    // ---------------- U8 复习与关联 ----------------
    tpl(8, 'plant_both', 2, '植树问题：两端都栽', '两端都栽：棵数 = 间隔数 + 1 = 总长 ÷ 间距 + 1', (ctx) => {
      const interval = ctx.ri(2, 8)
      const gaps = ctx.ri(4, 20)
      const len = interval * gaps
      const ans = gaps + 1
      return buildQ(ctx, {
        title: `一条 ${len} 米长的小路，每隔 ${interval} 米栽一棵树，两端都栽，一共栽多少棵？`,
        key: `${len}:${interval}:${ans}`,
        ...intSlot(ans, { unitSuffix: '棵' }),
        explanation: `间隔数 = ${len} ÷ ${interval} = ${gaps}，两端都栽：${gaps} + 1 = ${ans} 棵。`,
        steps: [`先求间隔数：${len} ÷ ${interval} = ${gaps}`, '两端都栽要加 1', `共 ${ans} 棵`],
      })
    }, ['review', 'pattern']),

    tpl(8, 'plant_one', 3, '植树问题：只栽一端或两端不栽', '只栽一端：棵数 = 间隔数；两端不栽：棵数 = 间隔数 - 1', (ctx) => {
      const interval = ctx.ri(2, 8)
      const gaps = ctx.ri(5, 20)
      const len = interval * gaps
      const bothEnds = ctx.rng() < 0.5
      const ans = bothEnds ? gaps : gaps - 1
      return buildQ(ctx, {
        title: `一条 ${len} 米长的走廊，每隔 ${interval} 米放一盆花，${bothEnds ? '只放一端' : '两端都不放'}，一共放多少盆？`,
        key: `${len}:${interval}:${bothEnds ? 'one' : 'none'}`,
        ...intSlot(ans, { unitSuffix: '盆' }),
        explanation: `间隔数 = ${len} ÷ ${interval} = ${gaps}，${bothEnds ? '只放一端等于间隔数' : '两端不放要减 1'}，共 ${ans} 盆。`,
        steps: [`间隔数 ${gaps}`, bothEnds ? '只放一端：棵数 = 间隔数' : '两端不放：棵数 = 间隔数 - 1', `得 ${ans}`],
      })
    }, ['review', 'pattern']),

    tpl(8, 'tessellation', 2, '有趣的密铺：能单独密铺的图形', '三角形、四边形、正六边形能单独密铺；正五边形、圆不能', (ctx) => {
      const items = [
        { name: '任意三角形', yes: true },
        { name: '任意四边形', yes: true },
        { name: '正六边形', yes: true },
        { name: '长方形', yes: true },
        { name: '正方形', yes: true },
        { name: '正五边形', yes: false },
        { name: '圆', yes: false },
        { name: '正八边形', yes: false },
      ]
      const askYes = ctx.rng() < 0.5
      const correct = ctx.pick(items.filter((x) => x.yes === askYes))
      const decoys = ctx.shuffle(items.filter((x) => x.yes !== askYes)).slice(0, 3)
      return buildQ(ctx, {
        title: `下面图形中，${askYes ? '能' : '不能'}单独密铺平面的是哪一个？`,
        key: `${askYes ? 'yes' : 'no'}:${correct.name}:${decoys.map((x) => x.name).join(',')}`,
        ...C(correct.name, decoys.map((x) => x.name), ctx.rng),
        explanation: `${correct.name}${askYes ? '能' : '不能'}单独密铺（拼接处内角和需恰好为 360°）。`,
        steps: ['看拼在同一顶点处的角能否凑成 360°', `选出 ${correct.name}`],
      })
    }, ['review', 'geometry']),
  ],
}
