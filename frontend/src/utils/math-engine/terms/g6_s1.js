// =========================================================================
// 六年级上册（g6_s1）参数化 Templates：人教版 2024 审定 · 7 单元共 28 个
// 蓝图来源：人教版 2024 秋版六年级上册数学目录（确定位置 / 分数乘法 /
//           分数除法 / 圆 / 百分数 / 复习与关联含鸽巢问题 /
//           综合实践：生活中的负数·体育中的数学·水是生命之源）
// 含 π 的题目统一注明 π 取 3.14，全部小数经 mathHelpers 定点计算
// =========================================================================
import { defineTemplate, buildQ, slotInterAndAnswer as S, choiceInterAndAnswer as C } from '../templateFactory.js'
import { simplifyFrac, decAdd, decSub, decMul, decDiv, formatNum } from '../mathHelpers.js'

const TERM = 'g6_s1'
const tpl = (unit, suffix, difficulty, section, methodTip, build, tags = []) =>
  defineTemplate({ id: `${TERM}_u${unit}_${suffix}`, termId: TERM, unit, difficulty, section, methodTip, tags, build })

const intSlot = (ans, extra = {}) => S([ans], { keyboardType: 'digits', matchMode: 'exact', ...extra })
const decSlot = (ans, extra = {}) => S([ans], { keyboardType: 'decimal', matchMode: 'numeric', tolerance: 0.001, ...extra })
const fracSlot = (n, d, extra = {}) => S([n, d], {
  slotLayout: 'fraction',
  labels: ['分子', '分母'],
  keyboardType: 'digits',
  matchMode: 'fraction_equiv',
  requireReduced: true,
  ...extra,
})
const PI = 3.14

export const termConfig = {
  termId: TERM,
  label: '六年级上',
  presets: { quick: 6, standard: 10, challenge: 15 },
  midtermCount: 16,
  finalCount: 24,
  units: [
    { unit: 1, icon: '🧭', title: '确定位置', desc: '有序数对、方向与距离确定位置', color: 'rose' },
    { unit: 2, icon: '✖️', title: '分数乘法', desc: '分数乘整数、一个数乘分数与运算律', color: 'amber' },
    { unit: 3, icon: '➗', title: '分数除法', desc: '倒数认识、分数除法与解决问题', color: 'emerald' },
    { unit: 4, icon: '⭕', title: '圆', desc: '圆和扇形、圆的周长与面积', color: 'sky' },
    { unit: 5, icon: '💯', title: '百分数', desc: '百分数的意义、应用与扇形统计图', color: 'indigo' },
    { unit: 6, icon: '🔗', title: '复习与关联', desc: '数与运算、图形测量与鸽巢问题', color: 'violet' },
    { unit: 7, icon: '🌡️', title: '综合实践', desc: '生活中的负数、体育中的数学与节水', color: 'cyan' },
  ],
  templates: [
    // ---------------- U1 确定位置 ----------------
    tpl(1, 'ordered_pair', 1, '用有序数对确定位置', '数对先写列再写行：(列, 行)，顺序不能颠倒', (ctx) => {
      const col = ctx.ri(1, 8)
      const row = ctx.ri(1, 8)
      const name = ctx.pick(['小明', '小红', '乐乐', '天天', '朵朵'])
      return buildQ(ctx, {
        title: `在教室座位图中，${name}坐在第 ${col} 列、第 ${row} 行，用数对怎样表示？`,
        key: `${col}:${row}:${name}`,
        ...S([col, row], { keyboardType: 'digits', matchMode: 'exact', labels: ['列', '行'] }),
        explanation: `数对先列后行，记作 (${col}, ${row})。`,
        steps: ['先数列数 ' + col, '再数行数 ' + row, `写作 (${col}, ${row})`],
      })
    }, ['position']),

    tpl(1, 'pair_read', 1, '读懂数对表示的位置', '数对 (a, b) 中 a 是列、b 是行', (ctx) => {
      const col = ctx.ri(1, 8)
      const row = ctx.ri(1, 8)
      const askCol = ctx.rng() < 0.5
      return buildQ(ctx, {
        title: `数对 (${col}, ${row}) 表示第 ${askCol ? '几列' : '几行'}？`,
        key: `${col}:${row}:${askCol ? 'c' : 'r'}`,
        ...intSlot(askCol ? col : row),
        explanation: `数对先列后行：列是 ${col}，行是 ${row}。`,
        steps: ['数对第一个数表示列，第二个数表示行', `答案是 ${askCol ? col : row}`],
      })
    }, ['position']),

    tpl(1, 'dir_distance', 2, '用方向和距离确定位置', '先定观测点与方向，再按比例尺换算实际距离', (ctx) => {
      const dirs = ['东偏北', '东偏南', '西偏北', '西偏南']
      const dir = ctx.pick(dirs)
      const angle = ctx.ri(15, 70)
      const cm = ctx.ri(2, 8)
      const perCm = ctx.pick([100, 200, 500])
      const dist = cm * perCm
      return buildQ(ctx, {
        title: `图上 1 厘米表示实际 ${perCm} 米。学校在观测点${dir} ${angle}° 方向，图上距离 ${cm} 厘米，实际距离是多少米？`,
        key: `${dir}:${angle}:${cm}:${perCm}`,
        ...intSlot(dist, { unitSuffix: '米' }),
        explanation: `${cm} × ${perCm} = ${dist} 米，方向为${dir} ${angle}°。`,
        steps: ['先明确方向和角度', `实际距离 = ${cm} × ${perCm} = ${dist} 米`],
      })
    }, ['position']),

    tpl(1, 'dir_opposite', 2, '相对位置与方向相反', 'A 在 B 的某方向，则 B 在 A 的相反方向，角度不变距离不变', (ctx) => {
      const pairs = [
        ['东偏北', '西偏南'],
        ['东偏南', '西偏北'],
        ['西偏北', '东偏南'],
        ['西偏南', '东偏北'],
      ]
      const [d1, d2] = ctx.pick(pairs)
      const angle = ctx.ri(15, 65)
      const dist = ctx.ri(100, 900)
      return buildQ(ctx, {
        title: `A 地在 B 地${d1} ${angle}° 方向 ${dist} 米处，那么 B 地在 A 地的什么方向？`,
        key: `${d1}:${angle}:${dist}`,
        ...C(`${d2} ${angle}°`, [`${d1} ${angle}°`, `${d2} ${90 - angle}°`, `${d1} ${90 - angle}°`], ctx.rng),
        explanation: `方向完全相反、角度和距离不变：${d2} ${angle}°。`,
        steps: ['东与西相反、北与南相反', '角度保持 ' + angle + '°', `得 ${d2} ${angle}°`],
      })
    }, ['position']),

    // ---------------- U2 分数乘法 ----------------
    tpl(2, 'frac_mul_int', 1, '分数乘整数', '分子乘整数，分母不变，能约分先约分', (ctx) => {
      const d = ctx.ri(3, 9)
      const n = ctx.ri(1, d - 1)
      const k = ctx.ri(2, 8)
      const f = simplifyFrac(n * k, d)
      return buildQ(ctx, {
        title: `${n}/${d} × ${k} = ?`,
        key: `${n}:${d}:${k}`,
        visual: { component: 'FractionVisualSVG', props: { mode: 'bar', den: d, filledRatio: n / d } },
        ...fracSlot(f.n, f.d),
        explanation: `${n}/${d} × ${k} = ${n * k}/${d} = ${f.n}/${f.d}${f.d === 1 ? ` = ${f.n}` : ''}。`,
        steps: ['分子乘整数，分母不变', '结果约成最简分数：' + f.n + '/' + f.d],
      })
    }, ['fraction']),

    tpl(2, 'frac_mul_frac', 2, '分数乘分数', '分子乘分子、分母乘分母，先约分更简便', (ctx) => {
      const d1 = ctx.ri(2, 8)
      const n1 = ctx.ri(1, d1 - 1)
      const d2 = ctx.ri(2, 8)
      const n2 = ctx.ri(1, d2 - 1)
      const f = simplifyFrac(n1 * n2, d1 * d2)
      return buildQ(ctx, {
        title: `${n1}/${d1} × ${n2}/${d2} = ?`,
        key: `${n1}:${d1}:${n2}:${d2}`,
        ...fracSlot(f.n, f.d),
        explanation: `${n1}/${d1} × ${n2}/${d2} = ${n1 * n2}/${d1 * d2} = ${f.n}/${f.d}。`,
        steps: ['分子相乘作分子，分母相乘作分母', `约分得 ${f.n}/${f.d}`],
      })
    }, ['fraction']),

    tpl(2, 'frac_of_number', 1, '求一个数的几分之几是多少', '用乘法：这个数 × 几分之几', (ctx) => {
      const d = ctx.ri(2, 9)
      const n = ctx.ri(1, d - 1)
      const base = d * ctx.ri(2, 15)
      const ans = (base / d) * n
      return buildQ(ctx, {
        title: `${base} 的 ${n}/${d} 是多少？`,
        key: `${base}:${n}:${d}`,
        ...intSlot(ans),
        explanation: `${base} ÷ ${d} × ${n} = ${ans}。`,
        steps: [`先求 1 份：${base} ÷ ${d} = ${base / d}`, `再求 ${n} 份：${base / d} × ${n} = ${ans}`],
      })
    }, ['fraction', 'word']),

    tpl(2, 'frac_mul_law', 2, '分数乘法运算律简算', '乘法交换律、结合律、分配律对分数同样适用', (ctx) => {
      const d = ctx.ri(3, 9)
      const a = ctx.ri(1, d - 1)
      const b = ctx.ri(1, d - 1)
      const k = ctx.ri(2, 9)
      const f = simplifyFrac((a + b) * k, d)
      return buildQ(ctx, {
        title: `简算：${a}/${d} × ${k} + ${b}/${d} × ${k} = ?`,
        key: `${a}:${b}:${d}:${k}`,
        ...fracSlot(f.n, f.d),
        explanation: `提取公因数 ${k}：(${a}/${d} + ${b}/${d}) × ${k} = ${a + b}/${d} × ${k} = ${f.n}/${f.d}。`,
        steps: ['逆向用乘法分配律', `(${a} + ${b})/${d} × ${k} = ${f.n}/${f.d}`],
      })
    }, ['fraction', 'shortcut']),

    // ---------------- U3 分数除法 ----------------
    tpl(3, 'reciprocal', 1, '倒数的认识', '乘积为 1 的两个数互为倒数；求倒数交换分子分母', (ctx) => {
      const d = ctx.ri(2, 12)
      const n = ctx.ri(1, d - 1)
      const f = simplifyFrac(n, d)
      const correct = `${f.d}/${f.n}`
      return buildQ(ctx, {
        title: `${f.n}/${f.d} 的倒数是多少？`,
        key: `${f.n}:${f.d}`,
        ...C(correct, [`${f.n}/${f.d}`, `${f.d + 1}/${f.n}`, `${f.n}/${f.d + 1}`, '0'].filter((x) => x !== correct), ctx.rng),
        explanation: `交换分子分母得 ${correct}，因为 ${f.n}/${f.d} × ${correct} = 1。`,
        steps: ['倒数乘积为 1', '交换分子与分母'],
      })
    }, ['fraction']),

    tpl(3, 'frac_div_int', 2, '分数除以整数', '除以一个整数等于乘这个整数的倒数', (ctx) => {
      const k = ctx.ri(2, 8)
      const d = ctx.ri(2, 9)
      const n = ctx.ri(1, d - 1)
      const numerator = n * k
      const f = simplifyFrac(numerator, d * k)
      return buildQ(ctx, {
        title: `${n}/${d} ÷ ${k} = ?`,
        key: `${n}:${d}:${k}`,
        ...fracSlot(f.n, f.d),
        explanation: `${n}/${d} ÷ ${k} = ${n}/${d} × 1/${k} = ${f.n}/${f.d}。`,
        steps: ['除以整数等于乘它的倒数', `化简得 ${f.n}/${f.d}`],
      })
    }, ['fraction', 'division']),

    tpl(3, 'frac_div_frac', 2, '一个数除以分数', '除以一个分数等于乘这个分数的倒数', (ctx) => {
      const d1 = ctx.ri(2, 8)
      const n1 = ctx.ri(1, d1 - 1)
      const d2 = ctx.ri(2, 8)
      const n2 = ctx.ri(1, d2 - 1)
      const f = simplifyFrac(n1 * d2, d1 * n2)
      return buildQ(ctx, {
        title: `${n1}/${d1} ÷ ${n2}/${d2} = ?`,
        key: `${n1}:${d1}:${n2}:${d2}`,
        ...fracSlot(f.n, f.d),
        explanation: `${n1}/${d1} ÷ ${n2}/${d2} = ${n1}/${d1} × ${d2}/${n2} = ${f.n}/${f.d}。`,
        steps: ['乘除数的倒数', `约分得 ${f.n}/${f.d}`],
      })
    }, ['fraction', 'division']),

    tpl(3, 'frac_known_part', 3, '已知一个数的几分之几求这个数', '单位「1」未知用除法：对应量 ÷ 对应分率', (ctx) => {
      const d = ctx.ri(2, 9)
      const n = ctx.ri(1, d - 1)
      const unit = d * ctx.ri(3, 15)
      const part = (unit / d) * n
      return buildQ(ctx, {
        title: `一根绳子用去了 ${part} 米，正好是全长的 ${n}/${d}。这根绳子全长多少米？`,
        key: `${part}:${n}:${d}`,
        ...intSlot(unit, { unitSuffix: '米' }),
        explanation: `全长 = ${part} ÷ ${n}/${d} = ${part} × ${d}/${n} = ${unit} 米。`,
        steps: ['找准单位「1」是全长（未知）', `用除法：${part} ÷ ${n}/${d} = ${unit}`],
      })
    }, ['fraction', 'word']),

    // ---------------- U4 圆 ----------------
    tpl(4, 'circle_circ', 1, '圆的周长（π 取 3.14）', 'C = 2πr = πd，先明确给的是半径还是直径', (ctx) => {
      const r = ctx.ri(2, 20)
      const askByD = ctx.rng() < 0.4
      const d = r * 2
      const ans = formatNum(decMul(PI, askByD ? d : 2 * r, 2))
      return buildQ(ctx, {
        title: askByD
          ? `一个圆的直径是 ${d} 厘米，它的周长是多少厘米？（π 取 3.14）`
          : `一个圆的半径是 ${r} 厘米，它的周长是多少厘米？（π 取 3.14）`,
        key: `${askByD ? 'd' : 'r'}:${r}`,
        ...decSlot(ans, { unitSuffix: '厘米' }),
        explanation: askByD
          ? `C = πd = 3.14 × ${d} = ${ans} 厘米`
          : `C = 2πr = 2 × 3.14 × ${r} = ${ans} 厘米`,
        steps: [askByD ? `直径 d = ${d}` : `半径 r = ${r}`, `代入 C = πd（或 2πr）得 ${ans}`],
      })
    }, ['geometry', 'circle']),

    tpl(4, 'circle_area', 1, '圆的面积（π 取 3.14）', 'S = πr²，注意先算 r × r 再乘 3.14', (ctx) => {
      const r = ctx.ri(2, 16)
      const ans = formatNum(decMul(PI, r * r, 2))
      return buildQ(ctx, {
        title: `一个圆的半径是 ${r} 厘米，它的面积是多少平方厘米？（π 取 3.14）`,
        key: `r:${r}`,
        ...decSlot(ans, { unitSuffix: '平方厘米' }),
        explanation: `S = πr² = 3.14 × ${r} × ${r} = ${ans} 平方厘米。`,
        steps: [`r² = ${r * r}`, `3.14 × ${r * r} = ${ans}`],
      })
    }, ['geometry', 'circle']),

    tpl(4, 'circle_from_circ', 2, '已知周长反求半径或直径（π 取 3.14）', 'r = C ÷ π ÷ 2，d = C ÷ π', (ctx) => {
      const r = ctx.ri(2, 18)
      const circ = formatNum(decMul(2 * r, PI, 2))
      const askR = ctx.rng() < 0.5
      return buildQ(ctx, {
        title: `一个圆的周长是 ${circ} 厘米，它的${askR ? '半径' : '直径'}是多少厘米？（π 取 3.14）`,
        key: `${r}:${askR ? 'r' : 'd'}`,
        ...decSlot(askR ? r : 2 * r, { unitSuffix: '厘米' }),
        explanation: `直径 d = ${circ} ÷ 3.14 = ${2 * r} 厘米，${askR ? `半径 r = ${2 * r} ÷ 2 = ${r} 厘米` : '直径为 ' + 2 * r + ' 厘米'}。`,
        steps: ['由 C = πd 求直径', `d = ${circ} ÷ 3.14 = ${2 * r}`, askR ? `半径 = ${r}` : '直径即答案'],
      })
    }, ['geometry', 'circle']),

    tpl(4, 'ring_area', 3, '圆环面积（π 取 3.14）', '圆环面积 = 外圆面积 - 内圆面积 = π(R² - r²)', (ctx) => {
      const r = ctx.ri(2, 10)
      const diff = ctx.ri(2, 6)
      const R = r + diff
      const ans = formatNum(decMul(PI, R * R - r * r, 2))
      return buildQ(ctx, {
        title: `一个圆环的外圆半径是 ${R} 厘米，内圆半径是 ${r} 厘米，圆环面积是多少平方厘米？（π 取 3.14）`,
        key: `${R}:${r}`,
        ...decSlot(ans, { unitSuffix: '平方厘米' }),
        explanation: `S = 3.14 × (${R}² - ${r}²) = 3.14 × ${R * R - r * r} = ${ans} 平方厘米。`,
        steps: [`外圆面积 ${formatNum(decMul(PI, R * R, 2))}`, `内圆面积 ${formatNum(decMul(PI, r * r, 2))}`, `相减得 ${ans}`],
      })
    }, ['geometry', 'circle']),

    // ---------------- U5 百分数 ----------------
    tpl(5, 'pct_meaning', 1, '百分数的意义与互化', '百分数表示占整体的百分之几；小数化百分数乘 100 加 %', (ctx) => {
      const p = ctx.ri(5, 95)
      const dec = formatNum(decDiv(p, 100, 2))
      const askToDec = ctx.rng() < 0.5
      return buildQ(ctx, {
        title: askToDec ? `把 ${p}% 化成小数是多少？` : `把小数 ${dec} 化成百分数是多少？`,
        key: `${p}:${askToDec ? 'p2d' : 'd2p'}`,
        ...(askToDec
          ? S([dec], { keyboardType: 'decimal', matchMode: 'numeric', tolerance: 0.001 })
          : S([p], { keyboardType: 'digits', matchMode: 'exact', unitSuffix: '%' })),
        explanation: askToDec ? `${p}% = ${dec}` : `${dec} = ${p}%`,
        steps: ['百分数与小数的进率是 100', askToDec ? `${p} ÷ 100 = ${dec}` : `${dec} × 100 = ${p}%`],
      })
    }, ['percent']),

    tpl(5, 'pct_of', 1, '求一个数的百分之几是多少', '用乘法：总量 × 百分率', (ctx) => {
      const base = ctx.ri(2, 20) * 50
      const p = ctx.pick([10, 20, 25, 40, 50, 60, 75, 80])
      const ans = formatNum(decMul(base, formatNum(decDiv(p, 100, 2)), 2))
      return buildQ(ctx, {
        title: `${base} 的 ${p}% 是多少？`,
        key: `${base}:${p}`,
        ...decSlot(ans),
        explanation: `${base} × ${p}% = ${ans}。`,
        steps: [`${p}% = ${formatNum(decDiv(p, 100, 2))}`, `${base} × ${formatNum(decDiv(p, 100, 2))} = ${ans}`],
      })
    }, ['percent']),

    tpl(5, 'pct_rate', 2, '求百分率（合格率、出勤率等）', '百分率 = 部分量 ÷ 总量 × 100%', (ctx) => {
      const p = ctx.pick([60, 70, 75, 80, 90, 95, 96])
      const total = Math.round(10000 / p) * (p === 96 ? 25 : 100)
      const ok = formatNum(decMul(total, formatNum(decDiv(p, 100, 2)), 2))
      if (!Number.isInteger(Number(ok))) {
        return buildQ(ctx, {
          title: `一批产品共 ${total} 件，其中合格 ${Math.round(Number(ok))} 件，合格率是多少？（保留整数）`,
          key: `round:${total}:${p}`,
          ...intSlot(Math.round((Math.round(Number(ok)) / total) * 100), { unitSuffix: '%' }),
          explanation: `合格率 ≈ ${Math.round((Math.round(Number(ok)) / total) * 100)}%。`,
          steps: ['合格率 = 合格数 ÷ 总数 × 100%', '四舍五入到整数'],
        })
      }
      return buildQ(ctx, {
        title: `一批产品共 ${total} 件，其中合格 ${ok} 件，合格率是多少？`,
        key: `${total}:${ok}:${p}`,
        ...intSlot(p, { unitSuffix: '%' }),
        explanation: `${ok} ÷ ${total} × 100% = ${p}%。`,
        steps: ['百分率 = 部分 ÷ 总量 × 100%', `得 ${p}%`],
      })
    }, ['percent']),

    tpl(5, 'pct_pie', 2, '扇形统计图百分比与圆心角', '整个圆 360° 代表 100%，扇形圆心角 = 360° × 百分比', (ctx) => {
      const p = ctx.pick([10, 15, 20, 25, 30, 40, 45, 50, 60])
      const deg = Math.round((360 * p) / 100)
      const other = [10, 20, 25, 30, 40, 50].filter((x) => x !== p).slice(0, 2).map(String)
      return buildQ(ctx, {
        title: `在扇形统计图中，某部分占 ${p}%，它所对应的扇形圆心角是多少度？`,
        key: `${p}`,
        visual: { component: 'FractionVisualSVG', props: { mode: 'pie', parts: 100, filledRatio: p / 100 } },
        ...C(`${deg}°`, [`${360 - deg}°`, `${p * 2}°`, `${180 - deg}°`, ...other.map((x) => `${x}°`)].filter((x) => x !== `${deg}°`), ctx.rng),
        explanation: `360° × ${p}% = ${deg}°。`,
        steps: ['整个圆为 360°', `360 × ${p}% = ${deg}°`],
      })
    }, ['percent', 'statistics']),

    // ---------------- U6 复习与关联 ----------------
    tpl(6, 'pigeon_fwd', 2, '鸽巢问题：至少有一个抽屉里有几个', '把 n 个物体放进 m 个抽屉，至少有一个抽屉里不少于 ⌈n/m⌉ 个', (ctx) => {
      const m = ctx.ri(3, 7)
      const k = ctx.ri(2, 4)
      const n = m * (k - 1) + 1
      return buildQ(ctx, {
        title: `把 ${n} 个苹果放进 ${m} 个抽屉，不管怎么放，至少有一个抽屉里至少有几个苹果？`,
        key: `${n}:${m}`,
        ...intSlot(k, { unitSuffix: '个' }),
        explanation: `平均每个抽屉 ${m * (k - 1)} ÷ ${m} = ${k - 1} 个还余 1 个，所以至少有一个抽屉不少于 ${k} 个。`,
        steps: ['先尽量平均分配', `每个抽屉先放 ${k - 1} 个共用 ${m * (k - 1)} 个`, '余下 1 个放入任一抽屉，至少 ' + k + ' 个'],
      })
    }, ['review', 'pigeonhole']),

    tpl(6, 'pigeon_rev', 3, '鸽巢问题反求最少物体数', '要保证至少 k 个进同一抽屉，最少需要 (k-1)×m + 1 个', (ctx) => {
      const m = ctx.ri(3, 6)
      const k = ctx.ri(2, 4)
      const ans = (k - 1) * m + 1
      return buildQ(ctx, {
        title: `有 ${m} 个颜色不同的抽屉，要保证至少有一个抽屉里有 ${k} 个同样的物品，最少要放入多少个物品？`,
        key: `rev:${m}:${k}`,
        ...intSlot(ans, { unitSuffix: '个' }),
        explanation: `最不利情况每个抽屉各放 ${k - 1} 个，共 ${(k - 1) * m} 个，再放 1 个必然达标：${ans} 个。`,
        steps: ['考虑最不利情况：每抽屉 ' + (k - 1) + ' 个', `再加 1 个：${(k - 1) * m} + 1 = ${ans}`],
      })
    }, ['review', 'pigeonhole']),

    tpl(6, 'review_frac_mix', 2, '分数乘除法综合运算', '除以分数等于乘倒数，能约分先约分', (ctx) => {
      const d1 = ctx.ri(2, 8)
      const n1 = ctx.ri(1, d1 - 1)
      const d2 = ctx.ri(2, 8)
      const n2 = ctx.ri(1, d2 - 1)
      const f = simplifyFrac(n1 * d2, d1 * n2)
      return buildQ(ctx, {
        title: `计算：${n1}/${d1} ÷ ${n2}/${d2} = ?`,
        key: `mix:${n1}:${d1}:${n2}:${d2}`,
        ...fracSlot(f.n, f.d),
        explanation: `转化为 ${n1}/${d1} × ${d2}/${n2} = ${f.n}/${f.d}。`,
        steps: ['除以分数改乘倒数', `化简得 ${f.n}/${f.d}`],
      })
    }, ['review', 'fraction']),

    tpl(6, 'review_circle_cost', 3, '圆的周长与费用综合应用', '先求一圈长度，再乘圈数与每米费用', (ctx) => {
      const r = ctx.ri(2, 10)
      const laps = ctx.ri(2, 6)
      const perMeter = ctx.ri(2, 9)
      const perLap = formatNum(decMul(2 * r, PI, 2))
      const totalLen = formatNum(decMul(perLap, laps, 2))
      const ans = formatNum(decMul(totalLen, perMeter, 2))
      return buildQ(ctx, {
        title: `一个圆形花坛半径 ${r} 米，沿边缘走 ${laps} 圈，每米路程耗时按 ${perMeter} 秒计，一共约需多少秒？（π 取 3.14）`,
        key: `${r}:${laps}:${perMeter}`,
        ...decSlot(ans, { unitSuffix: '秒' }),
        explanation: `一圈 ${perLap} 米，${laps} 圈 ${totalLen} 米，共 ${totalLen} × ${perMeter} = ${ans} 秒。`,
        steps: [`一圈周长 ${perLap} 米`, `${laps} 圈共 ${totalLen} 米`, `乘每米 ${perMeter} 秒得 ${ans}`],
      })
    }, ['review', 'circle']),

    // ---------------- U7 综合实践 ----------------
    tpl(7, 'neg_temp', 1, '生活中的负数：温度与温差', '零上为正、零下为负；温差 = 两数绝对值之和', (ctx) => {
      const a = ctx.ri(2, 15)
      const b = ctx.ri(3, 20)
      return buildQ(ctx, {
        title: `某地最低气温是 -${a}℃，最高气温是 +${b}℃，温差是多少摄氏度？`,
        key: `${a}:${b}`,
        visual: { component: 'NumberLineSVG', props: { mode: 'standard', min: -a - 2, max: b + 2, step: 2, points: [{ value: -a, label: `-${a}℃`, color: '#2563eb' }, { value: b, label: `+${b}℃`, color: '#dc2626' }] } },
        ...intSlot(a + b, { unitSuffix: '℃' }),
        explanation: `温差 = ${a} + ${b} = ${a + b}℃。`,
        steps: ['零下 ' + a + '℃ 到 0℃ 相差 ' + a + '℃', '0℃ 到零上 ' + b + '℃ 相差 ' + b + '℃', `合计 ${a + b}℃`],
      })
    }, ['negative']),

    tpl(7, 'neg_altitude', 1, '海拔与正负数的意义', '以海平面为 0，高于为正、低于为负', (ctx) => {
      const a = ctx.ri(10, 120)
      const b = ctx.ri(5, 80)
      const askDiff = ctx.rng() < 0.5
      return buildQ(ctx, {
        title: askDiff
          ? `甲地海拔 +${a} 米，乙地海拔 -${b} 米，两地海拔相差多少米？`
          : `乙地海拔 -${b} 米，表示乙地比海平面低多少米？`,
        key: `${a}:${b}:${askDiff ? 'd' : 'l'}`,
        ...intSlot(askDiff ? a + b : b, { unitSuffix: '米' }),
        explanation: askDiff
          ? `相差 ${a} + ${b} = ${a + b} 米。`
          : `海拔 -${b} 米表示低于海平面 ${b} 米。`,
        steps: ['以海平面为基准 0 米', askDiff ? `一上一下相加：${a + b}` : `负号表示低于海平面 ${b} 米`],
      })
    }, ['negative']),

    tpl(7, 'sports_budget', 2, '体育中的数学：方阵与人数', '方阵总人数 = 每行人数 × 行数；增减一行先算变化量', (ctx) => {
      const perRow = ctx.ri(6, 15)
      const rows = ctx.ri(4, 12)
      const ans = perRow * rows
      return buildQ(ctx, {
        title: `运动会入场式排成 ${rows} 行，每行 ${perRow} 人，一共有多少人参加？`,
        key: `${rows}:${perRow}`,
        ...intSlot(ans, { unitSuffix: '人' }),
        explanation: `${perRow} × ${rows} = ${ans} 人。`,
        steps: ['每行人数 × 行数 = 总人数', `${perRow} × ${rows} = ${ans}`],
      })
    }, ['practice']),

    tpl(7, 'water_save', 3, '水是生命之源：节水百分比与水量', '先求每天节约量，再乘天数；百分率用除法', (ctx) => {
      const base = ctx.ri(20, 80)
      const p = ctx.pick([10, 20, 25, 50])
      const days = ctx.ri(3, 10)
      const perDay = formatNum(decMul(base, formatNum(decDiv(p, 100, 2)), 2))
      const ans = formatNum(decMul(perDay, days, 2))
      return buildQ(ctx, {
        title: `某水龙头原来每天用水 ${base} 升，换新龙头后每天节水 ${p}%，${days} 天一共节约多少升水？`,
        key: `${base}:${p}:${days}`,
        ...decSlot(ans, { unitSuffix: '升' }),
        explanation: `每天节水 ${base} × ${p}% = ${perDay} 升，${days} 天共 ${perDay} × ${days} = ${ans} 升。`,
        steps: [`每天节水 ${perDay} 升`, `${days} 天合计 ${ans} 升`],
      })
    }, ['practice', 'percent']),
  ],
}
