// =========================================================================
// 三年级上册（g3_s1）参数化 Templates：人教版 2024 审定 · 9 单元共 27 个
// 蓝图来源：人教版 2024 秋版三年级上册数学目录（观察物体 / 混合运算 /
//           毫米分米和千米 / 多位数乘一位数 / 线和角 / 分数的初步认识 /
//           数字编码 / 曹冲称象的故事 / 复习与关联）
// =========================================================================
import { defineTemplate, buildQ, slotInterAndAnswer as S, choiceInterAndAnswer as C } from '../templateFactory.js'
import { simplifyFrac } from '../mathHelpers.js'

const TERM = 'g3_s1'
const tpl = (unit, suffix, difficulty, section, methodTip, build, tags = []) =>
  defineTemplate({ id: `${TERM}_u${unit}_${suffix}`, termId: TERM, unit, difficulty, section, methodTip, tags, build })

const numSlot = (ans, extra = {}) => S([ans], { keyboardType: 'digits', matchMode: 'exact', ...extra })
const fracSlot = (n, d, extra = {}) => S([n, d], {
  slotLayout: 'fraction',
  labels: ['分子', '分母'],
  keyboardType: 'digits',
  matchMode: 'fraction_equiv',
  ...extra,
})

export const termConfig = {
  termId: TERM,
  label: '三年级上',
  presets: { quick: 6, standard: 10, challenge: 15 },
  midtermCount: 16,
  finalCount: 24,
  units: [
    { unit: 1, icon: '🧊', title: '观察物体', desc: '从不同方向观察立体图形与视图匹配', color: 'rose' },
    { unit: 2, icon: '🧮', title: '混合运算', desc: '乘除加减混合、小括号与两步应用', color: 'amber' },
    { unit: 3, icon: '📏', title: '毫米、分米和千米', desc: '长度单位换算、估测与行程', color: 'emerald' },
    { unit: 4, icon: '✖️', title: '多位数乘一位数', desc: '口算笔算、估算与归总问题', color: 'sky' },
    { unit: 5, icon: '📐', title: '线和角', desc: '线段射线直线、角的分类与度量', color: 'indigo' },
    { unit: 6, icon: '🍰', title: '分数的初步认识', desc: '几分之一、几分之几与同分母简单计算', color: 'violet' },
    { unit: 7, icon: '🔖', title: '数字编码', desc: '邮政编码、学号与身份证编码规律', color: 'cyan' },
    { unit: 8, icon: '🐘', title: '曹冲称象的故事', desc: '质量单位克千克吨与等量代换', color: 'orange' },
    { unit: 9, icon: '🔗', title: '复习与关联', desc: '数与运算、图形、常见的量综合', color: 'slate' },
  ],
  templates: [
    // ---------------- U1 观察物体 ----------------
    tpl(1, 'obs_cubes', 2, '数立体图形中的小正方体', '分层数，上层正方体下方一定有支撑', (ctx) => {
      const l1 = ctx.ri(3, 6)
      const l2 = ctx.ri(1, Math.min(3, l1 - 1))
      const grid = [[[0, 0], [0, 0]], [[0, 0], [0, 0]]]
      let cur = null
      for (let attempt = 0; attempt < 40; attempt++) {
        const g = [[[0, 0], [0, 0]], [[0, 0], [0, 0]]]
        const base = [[0, 0], [0, 1], [1, 0], [1, 1]]
        const chosen = ctx.shuffle(base).slice(0, l1)
        chosen.forEach(([y, x]) => { g[0][y][x] = 1 })
        ctx.shuffle(chosen).slice(0, l2).forEach(([y, x]) => { g[1][y][x] = 1 })
        const c1 = g[0].flat().reduce((a, b) => a + b, 0)
        const c2 = g[1].flat().reduce((a, b) => a + b, 0)
        if (c1 === l1 && c2 === l2) { cur = { g, sig: JSON.stringify(g) }; break }
      }
      if (!cur) cur = { g: grid, sig: JSON.stringify(grid) }
      const ans = l1 + l2
      return buildQ(ctx, {
        title: '观察下面的立体图形，一共有几个小正方体？',
        key: `${cur.sig}`,
        visual: { component: 'IsometricCubesSVG', props: { grid: cur.g } },
        ...numSlot(ans, { unitSuffix: '个' }),
        explanation: `底层 ${l1} 个，上层 ${l2} 个，共 ${l1} + ${l2} = ${ans} 个。`,
        steps: ['分层数最不容易遗漏', `底层 ${l1} 个、上层 ${l2} 个，合计 ${ans} 个`],
      })
    }, ['geometry']),

    tpl(1, 'obs_view', 2, '从不同方向观察物体', '从前面看按列取最高层数，从上面看数占位格子', (ctx) => {
      const h1 = ctx.ri(1, 3)
      const h2 = ctx.ri(1, 3)
      const h3 = ctx.ri(1, 3)
      const dir = ctx.pick(['前面', '左面', '上面'])
      const ans = dir === '前面' ? [h1, h2, h3].join(',') : dir === '左面' ? String(Math.max(h1, h2, h3)) : '3'
      const views = [
        { name: '前面', desc: `三列高度依次为 ${h1}、${h2}、${h3} 层` },
        { name: '左面', desc: `看到的最高一层是 ${Math.max(h1, h2, h3)} 层` },
        { name: '上面', desc: '看到 3 个横排的格子' },
      ]
      const target = views.find((v) => v.name === dir)
      return buildQ(ctx, {
        title: `用 3 列小正方体搭图形，三列高度分别是 ${h1}、${h2}、${h3} 层。从「${dir}」看到的形状描述正确的是哪一个？`,
        key: `${h1}:${h2}:${h3}:${dir}`,
        ...C(target.desc, views.filter((v) => v.name !== dir).map((v) => v.desc), ctx.rng),
        explanation: `从${dir}观察：${target.desc}。`,
        steps: ['固定观察方向', '把每一列投影成看到的平面', `选「${target.desc}」`],
      })
    }, ['geometry']),

    tpl(1, 'obs_add_cube', 3, '添一个小正方体不改变视图', '只要不改变该方向投影的最高层数，看到的形状就不变', (ctx) => {
      const cols = ctx.ri(2, 4)
      const heights = Array.from({ length: cols }, () => ctx.ri(1, 3))
      const maxH = Math.max(...heights)
      const candidates = heights.map((h, i) => ({ i, h })).filter((x) => x.h < maxH)
      if (!candidates.length) heights[0] = 0
      const pickIdx = ctx.ri(0, cols - 1)
      const ans = pickIdx + 1
      return buildQ(ctx, {
        title: `一排有 ${cols} 列小正方体，从左到右的高度分别是 ${heights.join('、')} 层。给第几列添 1 个小正方体后，从前面看到的形状不变？`,
        key: `${heights.join(',')}:${ans}`,
        ...numSlot(ans, { unitSuffix: '列' }),
        explanation: `只要该列添高后不超过当前最高 ${maxH} 层，从前面看到的形状就不变，例如第 ${ans} 列。`,
        steps: [`先找最高层 ${maxH}`, '选一个高度小于最高层的列添 1 块', `第 ${ans} 列符合条件`],
      })
    }, ['geometry']),

    // ---------------- U2 混合运算 ----------------
    tpl(2, 'mix_no_bracket', 1, '乘除与加减混合（无括号）', '先算乘除，后算加减；同级运算从左到右', (ctx) => {
      const a = ctx.ri(2, 9)
      const b = ctx.ri(2, 9)
      const c = ctx.ri(2, 20)
      const isMul = ctx.rng() < 0.5
      const prod = a * b
      const ans = isMul ? prod + c : prod - c
      if (ans < 0) {
        return buildQ(ctx, {
          title: `${a} × ${b} + ${c} = ?`,
          key: `m:${a}:${b}:${c}`,
          ...numSlot(prod + c),
          explanation: `先算乘法 ${a} × ${b} = ${prod}，再加 ${c} 得 ${prod + c}。`,
          steps: ['先乘后加', `${a} × ${b} = ${prod}`, `${prod} + ${c} = ${prod + c}`],
        })
      }
      const expr = isMul ? `${a} × ${b} + ${c}` : `${a} × ${b} - ${c}`
      return buildQ(ctx, {
        title: `${expr} = ?`,
        key: `${expr}:${ans}`,
        ...numSlot(ans),
        explanation: `先算乘法 ${a} × ${b} = ${prod}，再${isMul ? '加' : '减'} ${c} 得 ${ans}。`,
        steps: ['无括号时先算乘除', `${a} × ${b} = ${prod}`, `最后得 ${ans}`],
      })
    }, ['arithmetic']),

    tpl(2, 'mix_bracket', 2, '含小括号的混合运算', '先算小括号里面的，再算括号外面的', (ctx) => {
      const a = ctx.ri(2, 9)
      const b = ctx.ri(2, 9)
      const c = ctx.ri(2, 9)
      const inner = a + b
      const ans = inner * c
      return buildQ(ctx, {
        title: `(${a} + ${b}) × ${c} = ?`,
        key: `${a}:${b}:${c}`,
        ...numSlot(ans),
        explanation: `先算括号内 ${a} + ${b} = ${inner}，再算 ${inner} × ${c} = ${ans}。`,
        steps: ['小括号最先算', `${a} + ${b} = ${inner}`, `${inner} × ${c} = ${ans}`],
      })
    }, ['arithmetic']),

    tpl(2, 'mix_word', 3, '两步混合运算解决实际问题', '先算每份或几份的中间量，再算最后的问题', (ctx) => {
      const a = ctx.ri(3, 9)
      const b = ctx.ri(2, 8)
      const c = ctx.ri(2, 15)
      const base = a * b
      const ans = base + c
      const e = ctx.pick(['🍎', '📚', '🎈', '🧁'])
      return buildQ(ctx, {
        title: `有 ${a} 盒 ${e}，每盒 ${b} 个，另外还散放着 ${c} 个，一共有多少个？`,
        key: `${a}:${b}:${c}:${e}`,
        ...numSlot(ans, { unitSuffix: '个' }),
        explanation: `盒装共 ${a} × ${b} = ${base} 个，加上散放的 ${c} 个，共 ${ans} 个。`,
        steps: [`先算盒装：${a} × ${b} = ${base}`, `再加上 ${c}：${ans}`],
      })
    }, ['word']),

    // ---------------- U3 毫米、分米和千米 ----------------
    tpl(3, 'len_unit_mm_dm', 1, '毫米、分米、厘米单位换算', '1 厘米 = 10 毫米，1 分米 = 10 厘米 = 100 毫米', (ctx) => {
      const m = ctx.ri(2, 9)
      const pair = ctx.pick([
        { from: '厘米', to: '毫米', rate: 10 },
        { from: '分米', to: '厘米', rate: 10 },
        { from: '分米', to: '毫米', rate: 100 },
      ])
      return buildQ(ctx, {
        title: `${m} ${pair.from} = （  ）${pair.to}`,
        key: `${m}:${pair.from}:${pair.to}`,
        ...numSlot(m * pair.rate, { unitSuffix: pair.to }),
        explanation: `1 ${pair.from} = ${pair.rate} ${pair.to}，所以 ${m} × ${pair.rate} = ${m * pair.rate} ${pair.to}。`,
        steps: [`记住进率：1 ${pair.from} = ${pair.rate} ${pair.to}`, `${m} × ${pair.rate} = ${m * pair.rate}`],
      })
    }, ['measurement']),

    tpl(3, 'len_km', 1, '千米与米的换算', '1 千米 = 1000 米', (ctx) => {
      const k = ctx.ri(2, 9)
      const toM = ctx.rng() < 0.5
      return buildQ(ctx, {
        title: toM ? `${k} 千米 = （  ）米` : `${k * 1000} 米 = （  ）千米`,
        key: `${k}:${toM ? 'km2m' : 'm2km'}`,
        ...numSlot(toM ? k * 1000 : k, { unitSuffix: toM ? '米' : '千米' }),
        explanation: `1 千米 = 1000 米，${toM ? `${k} 千米 = ${k * 1000} 米` : `${k * 1000} 米 = ${k} 千米`}。`,
        steps: ['记住进率：1 千米 = 1000 米', toM ? `${k} × 1000 = ${k * 1000}` : `${k * 1000} ÷ 1000 = ${k}`],
      })
    }, ['measurement']),

    tpl(3, 'len_compare_mixed', 2, '不同长度单位比较大小', '先统一成同一单位，再比较数值', (ctx) => {
      const a = ctx.ri(2, 8)
      const b = ctx.ri(15, 95)
      const leftMm = a * 100
      const correct = leftMm > b ? '>' : leftMm < b ? '<' : '='
      return buildQ(ctx, {
        title: `${a} 分米 ○ ${b} 厘米，○ 里填什么？`,
        key: `${a}:${b}`,
        ...C(correct, ['>', '<', '='].filter((x) => x !== correct), ctx.rng),
        explanation: `${a} 分米 = ${leftMm} 厘米，${leftMm} ${correct} ${b}。`,
        steps: ['统一成厘米：' + leftMm, `比较 ${leftMm} 和 ${b}`],
      })
    }, ['measurement', 'compare']),

    // ---------------- U4 多位数乘一位数 ----------------
    tpl(4, 'mul_oral', 1, '整十整百数乘一位数口算', '先算 0 前面的数相乘，再在积末尾添上相应个数的 0', (ctx) => {
      const a = ctx.ri(2, 9)
      const b = ctx.ri(2, 9)
      const zeros = ctx.pick([1, 2])
      const base = a * Math.pow(10, zeros)
      const ans = base * b
      return buildQ(ctx, {
        title: `${base} × ${b} = ?`,
        key: `${base}:${b}`,
        ...numSlot(ans),
        explanation: `先算 ${a} × ${b} = ${a * b}，再添 ${zeros} 个 0，得 ${ans}。`,
        steps: [`${a} × ${b} = ${a * b}`, `末尾添 ${zeros} 个 0 得 ${ans}`],
      })
    }, ['multiplication']),

    tpl(4, 'mul_2digit', 2, '两位数乘一位数笔算（含进位）', '从个位乘起，满几十向前一位进几', (ctx) => {
      const a = ctx.ri(12, 89)
      const b = ctx.ri(2, 9)
      const ans = a * b
      return buildQ(ctx, {
        title: `列竖式计算：${a} × ${b} = ?`,
        key: `${a}:${b}`,
        visual: { component: 'VerticalAlgoSVG', props: { op: '×', top: String(a), bottom: String(b), result: String(ans) } },
        ...numSlot(ans),
        explanation: `${a} × ${b} = ${ans}。个位 ${a % 10} × ${b} = ${(a % 10) * b}，十位 ${Math.floor(a / 10)} × ${b} = ${Math.floor(a / 10) * b}，合起来 ${ans}。`,
        steps: ['从个位乘起，注意进位', `验算：${ans} ÷ ${b} = ${a}`],
      })
    }, ['multiplication']),

    tpl(4, 'mul_estimate', 3, '多位数乘一位数估算', '把多位数看成接近的整百或整十数，再乘一位数', (ctx) => {
      const hundreds = ctx.ri(2, 8)
      const tens = ctx.ri(1, 9)
      const ones = ctx.ri(1, 9)
      const n = hundreds * 100 + tens * 10 + ones
      const b = ctx.ri(2, 9)
      const roundTo = tens >= 5 ? (hundreds + 1) * 100 : hundreds * 100
      const ans = roundTo * b
      return buildQ(ctx, {
        title: `估算：${n} × ${b} 约等于多少？先把 ${n} 看成最接近的整百数再算。`,
        key: `${n}:${b}`,
        ...numSlot(ans),
        explanation: `${n} 约等于 ${roundTo}，${roundTo} × ${b} = ${ans}。`,
        steps: [`把 ${n} 看成整百数 ${roundTo}`, `${roundTo} × ${b} = ${ans}`],
      })
    }, ['multiplication', 'estimate']),

    // ---------------- U5 线和角 ----------------
    tpl(5, 'line_feature', 1, '线段、射线、直线的特征辨析', '线段有两个端点可量长度；射线一个端点；直线没有端点', (ctx) => {
      const items = [
        { name: '线段', descs: ['有 2 个端点，可以量出长度', '两端都有端点，长度有限', '直直的、可以量出长短'] },
        { name: '射线', descs: ['只有 1 个端点，向一方无限延伸', '从一点出发向一方无限延伸', '一端有端点，另一端无限延伸'] },
        { name: '直线', descs: ['没有端点，向两方无限延伸', '两端都无限延伸，没有端点', '没有端点，不能量出长度'] },
      ]
      const item = ctx.pick(items)
      const desc = ctx.pick(item.descs)
      const scene = ctx.pick(['黑板上', '纸面上', '操场上', '作业本上'])
      const askByDesc = ctx.rng() < 0.65
      if (askByDesc) {
        return buildQ(ctx, {
          title: `在${scene}画的一条线「${desc}」，它是哪一种线？`,
          key: `d:${item.name}:${desc}:${scene}`,
          ...C(item.name, items.filter((x) => x.name !== item.name).map((x) => x.name), ctx.rng),
          explanation: `${item.name}：${desc}。`,
          steps: ['数端点个数', '判断是否能量出长度', `选出 ${item.name}`],
        })
      }
      const others = items.filter((x) => x.name !== item.name).map((x) => ctx.pick(x.descs))
      return buildQ(ctx, {
        title: `在${scene}画一条「${item.name}」，下面哪种描述正确？`,
        key: `n:${item.name}:${desc}:${scene}`,
        ...C(desc, others, ctx.rng),
        explanation: `${item.name}：${desc}。`,
        steps: ['数端点个数', '判断是否能量出长度', `选出「${desc}」`],
      })
    }, ['geometry']),

    tpl(5, 'angle_classify', 1, '角的分类与大小比较', '锐角 < 90°，直角 = 90°，钝角 > 90° 且 < 180°，平角 = 180°', (ctx) => {
      const angle = ctx.pick([
        { deg: ctx.ri(10, 85), name: '锐角' },
        { deg: 90, name: '直角' },
        { deg: ctx.ri(95, 175), name: '钝角' },
        { deg: 180, name: '平角' },
        { deg: 360, name: '周角' },
      ])
      return buildQ(ctx, {
        title: `一个角是 ${angle.deg}°，它是什么角？`,
        key: `${angle.deg}:${angle.name}`,
        ...C(angle.name, ['锐角', '直角', '钝角', '平角', '周角'].filter((x) => x !== angle.name), ctx.rng),
        explanation: `${angle.deg}° 的角是${angle.name}。`,
        steps: ['与 90°、180°、360° 比较', `判定为${angle.name}`],
      })
    }, ['geometry']),

    tpl(5, 'angle_calc', 2, '角的度数加减计算', '直角 90°、平角 180°、周角 360°；按加减关系求未知角', (ctx) => {
      const base = ctx.pick([90, 180, 360])
      const a = ctx.ri(15, base - 30)
      const b = base - a
      const askSecond = ctx.rng() < 0.5
      return buildQ(ctx, {
        title: askSecond
          ? `一个${base === 90 ? '直' : base === 180 ? '平' : '周'}角分成两个角，其中一个角是 ${a}°，另一个角是多少度？`
          : `${a}° + ? = ${base}°，? 是多少度？`,
        key: `${base}:${a}:${askSecond ? 'b' : 'q'}`,
        ...numSlot(b, { unitSuffix: '°' }),
        explanation: `${base} - ${a} = ${b}°。`,
        steps: [`${base === 90 ? '直角' : base === 180 ? '平角' : '周角'}是 ${base}°`, `${base} - ${a} = ${b}°`],
      })
    }, ['geometry']),

    // ---------------- U6 分数的初步认识 ----------------
    tpl(6, 'frac_read', 1, '几分之一与几分之几的含义', '分母表示平均分的份数，分子表示取了几份', (ctx) => {
      const d = ctx.ri(2, 10)
      const n = ctx.ri(1, d - 1)
      const askDen = ctx.rng() < 0.5
      const e = ctx.pick(['🍰', '🍕', '🎂', '🍫'])
      return buildQ(ctx, {
        title: `把一个 ${e} 平均分成 ${d} 份，取其中的 ${n} 份。${askDen ? '分母' : '分子'}是几？`,
        key: `${d}:${n}:${askDen ? 'd' : 'n'}:${e}`,
        ...numSlot(askDen ? d : n),
        explanation: `这个分数是 ${n}/${d}，${askDen ? '分母' : '分子'}是 ${askDen ? d : n}。`,
        steps: ['平均分的份数作分母：' + d, '取的份数作分子：' + n],
      })
    }, ['fraction']),

    tpl(6, 'frac_slot', 1, '看图写分数（分子分母双槽）', '分母写在分数线下面，分子写在分数线上面', (ctx) => {
      const d = ctx.ri(3, 10)
      const n = ctx.ri(1, d - 1)
      const e = ctx.pick(['🍰', '🍕', '🍫'])
      return buildQ(ctx, {
        title: `把一个 ${e} 平均分成 ${d} 份，涂色部分占 ${n} 份，用分数表示是多少？`,
        key: `${d}:${n}:${e}`,
        visual: { component: 'FractionVisualSVG', props: { mode: 'bar', den: d, filledRatio: n / d } },
        ...fracSlot(n, d),
        explanation: `平均分成 ${d} 份取 ${n} 份，写作 ${n}/${d}。`,
        steps: ['分母 = 平均分的份数 = ' + d, '分子 = 取的份数 = ' + n],
      })
    }, ['fraction']),

    tpl(6, 'frac_add_sub', 2, '同分母分数简单加减法', '分母不变，分子相加减；结果能约成整数就写整数', (ctx) => {
      const d = ctx.ri(3, 9)
      const a = ctx.ri(1, d - 2)
      const b = ctx.ri(1, d - a)
      const isAdd = ctx.rng() < 0.6
      if (!isAdd) {
        const big = Math.max(a, b)
        const small = Math.min(a, b)
        const dif = big - small
        const sf = simplifyFrac(dif, d)
        return buildQ(ctx, {
          title: `${big}/${d} - ${small}/${d} = ?`,
          key: `sub:${d}:${big}:${small}`,
          ...fracSlot(sf.n, sf.d),
          explanation: dif === 0
            ? `分子相同，相减得 0。`
            : `分母不变，分子相减：(${big} - ${small})/${d} = ${dif}/${d}${sf.d === 1 ? ` = ${sf.n}` : ''}。`,
          steps: ['同分母相减，分母不变', `分子 ${big} - ${small} = ${dif}`],
        })
      }
      const f = simplifyFrac(a + b, d)
      return buildQ(ctx, {
        title: `${a}/${d} + ${b}/${d} = ?`,
        key: `add:${d}:${a}:${b}`,
        ...fracSlot(f.n, f.d),
        explanation: `分母不变，分子相加，得 ${f.n}/${f.d}${f.d === 1 ? ` = ${f.n}` : ''}。`,
        steps: ['同分母分数相加，分母不变', `只把分子相加：${a} + ${b} = ${a + b}`],
      })
    }, ['fraction']),

    // ---------------- U7 数字编码 ----------------
    tpl(7, 'code_zip', 1, '邮政编码编码规则', '六位邮政编码前两位省区、第三位邮区、第四位县市、末两位投递局', (ctx) => {
      const p1 = ctx.ri(10, 65)
      const p2 = ctx.ri(10, 99)
      const p3 = ctx.ri(10, 99)
      const code = `${p1}${p2}${p3}`
      const askPos = ctx.pick([1, 2, 3, 4, 5, 6])
      const ans = Number(code[askPos - 1])
      const names = ['第一位', '第二位', '第三位', '第四位', '第五位', '第六位']
      return buildQ(ctx, {
        title: `某地的邮政编码是 ${code}，它的${names[askPos - 1]}数字是几？`,
        key: `${code}:${askPos}`,
        ...numSlot(ans),
        explanation: `从左往右数，${code} 的${names[askPos - 1]}是 ${ans}。`,
        steps: ['从左到右依次标出每一位数字', `第 ${askPos} 位是 ${ans}`],
      })
    }, ['code']),

    tpl(7, 'code_student', 2, '学号编码与信息提取', '按「入学年份 + 班级 + 序号」的约定分段读数', (ctx) => {
      const year = ctx.ri(2021, 2026)
      const cls = ctx.ri(1, 9)
      const no = ctx.ri(10, 45)
      const code = `${year}${String(cls).padStart(2, '0')}${no}`
      const ask = ctx.pick(['year', 'class', 'no'])
      const ans = ask === 'year' ? year : ask === 'class' ? cls : no
      const label = ask === 'year' ? '入学年份' : ask === 'class' ? '班级' : '班内序号'
      return buildQ(ctx, {
        title: `学号编码规则：前 4 位表示入学年份，接着 2 位表示班级，最后 2 位表示班内序号。学号 ${code} 的${label}是多少？`,
        key: `${code}:${ask}`,
        ...numSlot(ans),
        explanation: `按规则分段：${year}（年份）、${String(cls).padStart(2, '0')}（班级）、${no}（序号），${label}是 ${ans}。`,
        steps: ['按编码规则把学号分成三段', `取出${label}：${ans}`],
      })
    }, ['code']),

    tpl(7, 'code_design', 2, '按要求设计编码并求位数', '把各部分位数相加得总位数，或按约定拼接', (ctx) => {
      const grade = ctx.ri(1, 6)
      const cls = ctx.ri(1, 12)
      const no = ctx.ri(1, 40)
      const parts = [String(grade), String(cls).padStart(2, '0'), String(no).padStart(2, '0')]
      const code = parts.join('')
      const ans = Number(parts[2])
      return buildQ(ctx, {
        title: `用「年级(1位)+班级(2位)+序号(2位)」给 ${grade} 年级 ${cls} 班第 ${no} 号同学编学号，拼成的学号末尾两位是多少？`,
        key: `${grade}:${cls}:${no}`,
        ...numSlot(ans),
        explanation: `班级写成 ${parts[1]}，序号写成 ${parts[2]}，拼成 ${code}，末尾两位是 ${parts[2]}（即 ${ans}）。`,
        steps: ['不足两位前面补 0', `拼成 ${code}`, `末尾两位是 ${ans}`],
      })
    }, ['code']),

    // ---------------- U8 曹冲称象的故事 ----------------
    tpl(8, 'mass_unit', 1, '克、千克、吨的认识', '轻小物品用克，人或大米用千克，汽车货物用吨', (ctx) => {
      const items = [
        { name: '一枚硬币', unit: '克' },
        { name: '一个苹果', unit: '克' },
        { name: '一袋大米（5 公斤）', unit: '千克' },
        { name: '一头大象', unit: '吨' },
        { name: '一辆卡车的载质量', unit: '吨' },
        { name: '小学生的体重', unit: '千克' },
      ]
      const item = ctx.pick(items)
      return buildQ(ctx, {
        title: `计量「${item.name}」的质量，用哪个单位比较合适？`,
        key: `${item.name}:${item.unit}`,
        ...C(item.unit, ['克', '千克', '吨'].filter((x) => x !== item.unit), ctx.rng),
        explanation: `${item.name}适合用「${item.unit}」作单位。`,
        steps: ['估计物体的轻重', '克 < 千克 < 吨', `选「${item.unit}」`],
      })
    }, ['measurement']),

    tpl(8, 'mass_convert', 1, '吨与千克、千克与克换算', '1 吨 = 1000 千克，1 千克 = 1000 克', (ctx) => {
      const m = ctx.ri(2, 9)
      const pair = ctx.pick([
        { big: '吨', small: '千克' },
        { big: '千克', small: '克' },
      ])
      const toSmall = ctx.rng() < 0.5
      return buildQ(ctx, {
        title: toSmall ? `${m} ${pair.big} = （  ）${pair.small}` : `${m * 1000} ${pair.small} = （  ）${pair.big}`,
        key: `${m}:${pair.big}:${toSmall}`,
        ...numSlot(toSmall ? m * 1000 : m, { unitSuffix: toSmall ? pair.small : pair.big }),
        explanation: `1 ${pair.big} = 1000 ${pair.small}，所以 ${toSmall ? `${m} × 1000 = ${m * 1000}` : `${m * 1000} ÷ 1000 = ${m}`}。`,
        steps: ['记住进率 1000', toSmall ? `乘 1000 得 ${m * 1000}` : `除以 1000 得 ${m}`],
      })
    }, ['measurement']),

    tpl(8, 'mass_caochong', 3, '曹冲称象：等量代换求总质量', '石头总质量 = 大象质量；用每筐质量 × 筐数求总质量', (ctx) => {
      const per = ctx.ri(100, 400)
      const boxes = ctx.ri(3, 8)
      const total = per * boxes
      return buildQ(ctx, {
        title: `曹冲把大象换成一船石头：每筐石头重 ${per} 千克，一共装了 ${boxes} 筐。这头大象约重多少千克？`,
        key: `${per}:${boxes}`,
        ...numSlot(total, { unitSuffix: '千克' }),
        explanation: `石头总质量 = ${per} × ${boxes} = ${total} 千克，等于大象的质量。`,
        steps: ['等量代换：大象质量 = 石头总质量', `${per} × ${boxes} = ${total} 千克`],
      })
    }, ['measurement', 'word']),

    // ---------------- U9 复习与关联 ----------------
    tpl(9, 'review_ops', 2, '混合运算复习（含小括号）', '有括号先算括号，无括号先乘除后加减', (ctx) => {
      const a = ctx.ri(2, 9)
      const b = ctx.ri(2, 9)
      const c = ctx.ri(2, 9)
      const ans = (a + b) * c
      return buildQ(ctx, {
        title: `计算：(${a} + ${b}) × ${c} = ?`,
        key: `${a}:${b}:${c}`,
        ...numSlot(ans),
        explanation: `先算括号 ${a} + ${b} = ${a + b}，再乘 ${c} 得 ${ans}。`,
        steps: ['括号优先', `${a + b} × ${c} = ${ans}`],
      })
    }, ['review']),

    tpl(9, 'review_len', 2, '长度单位换算综合', '相邻长度单位毫米、厘米、分米、米之间进率都是 10，米到千米进率 1000', (ctx) => {
      const m = ctx.ri(2, 8)
      const dm = ctx.ri(1, 9)
      const ans = m * 10 + dm
      return buildQ(ctx, {
        title: `${m} 米 ${dm} 分米 = （  ）分米`,
        key: `${m}:${dm}`,
        ...numSlot(ans, { unitSuffix: '分米' }),
        explanation: `${m} 米 = ${m * 10} 分米，加上 ${dm} 分米共 ${ans} 分米。`,
        steps: [`${m} × 10 = ${m * 10} 分米`, `${m * 10} + ${dm} = ${ans} 分米`],
      })
    }, ['review', 'measurement']),

    tpl(9, 'review_frac_compare', 3, '同分子或同分母分数大小比较', '同分母看分子，分子大就大；同分子看分母，分母小反而大', (ctx) => {
      const d1 = ctx.ri(3, 9)
      const d2 = ctx.ri(3, 9)
      const sameDen = ctx.rng() < 0.5
      let a, b, n1, n2
      if (sameDen) {
        const d = d1
        n1 = ctx.ri(1, d - 1)
        n2 = ctx.ri(1, d - 1)
        while (n1 === n2) n2 = ctx.ri(1, d - 1)
        a = `${n1}/${d}`; b = `${n2}/${d}`
      } else {
        const n = ctx.ri(1, 3)
        const dSmall = Math.min(d1, d2)
        const dBig = Math.max(d1, d2) + 1
        n1 = n; n2 = n; a = `${n}/${dSmall}`; b = `${n}/${dBig}`
      }
      const va = Number(a.split('/')[0]) / Number(a.split('/')[1])
      const vb = Number(b.split('/')[0]) / Number(b.split('/')[1])
      const correct = va > vb ? '>' : '<'
      return buildQ(ctx, {
        title: `${a} ○ ${b}，○ 里填什么？`,
        key: `${a}:${b}`,
        ...C(correct, ['>', '<', '='].filter((x) => x !== correct), ctx.rng),
        explanation: `${a} ${correct} ${b}，所以填「${correct}」。`,
        steps: [sameDen ? '分母相同，分子大的分数大' : '分子相同，分母小的分数大', `比较得「${correct}」`],
      })
    }, ['review', 'fraction']),
  ],
}
