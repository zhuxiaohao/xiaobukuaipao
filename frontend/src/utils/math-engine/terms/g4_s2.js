// =========================================================================
// 四年级下册（g4_s2）参数化 Templates：9 单元共 28 个
// 蓝图来源：doc/xiaobukuaipao_parametric_math_engine_agent_spec.md §3.4
// =========================================================================
import { defineTemplate, buildQ, slotInterAndAnswer as S, choiceInterAndAnswer as C } from '../templateFactory.js'
import { decAdd, decSub, decMul, decDiv, formatNum } from '../mathHelpers.js'

const TERM = 'g4_s2'
const tpl = (unit, suffix, difficulty, section, methodTip, build, tags = []) =>
  defineTemplate({ id: `${TERM}_u${unit}_${suffix}`, termId: TERM, unit, difficulty, section, methodTip, tags, build })

function heightToGrid(h) {
  const maxH = Math.max(...h.flat())
  const grid = []
  for (let z = 0; z < maxH; z++) {
    const layer = []
    for (let y = 0; y < h[0].length; y++) {
      const row = []
      for (let x = 0; x < h.length; x++) row.push(h[x][y] > z ? 1 : 0)
      layer.push(row)
    }
    grid.push(layer)
  }
  return grid
}
function frontView(h) { return h.map((col) => Math.max(...col)) }
function leftView(h) { return h[0].map((_, y) => Math.max(...h.map((col) => col[y]))) }
function viewLabel(arr) { return `各列高 ${arr.join('、')}` }

export const termConfig = {
  termId: TERM,
  label: '四年级下',
  presets: { quick: 6, standard: 10, challenge: 15 },
  midtermCount: 16,
  finalCount: 24,
  units: [
    { unit: 1, icon: '🧮', title: '四则运算', desc: '括号运算顺序、租船最省钱与合并综合算式', color: 'rose' },
    { unit: 2, icon: '🧊', title: '观察物体（二）', desc: '三视图投影与保持视图不变的摆法', color: 'amber' },
    { unit: 3, icon: '⚡', title: '运算定律', desc: '加减凑整、乘法分配律、连除与漏乘差值', color: 'emerald' },
    { unit: 4, icon: '🔢', title: '小数的意义和性质', desc: '小数点移位、复名数换算与近似数反推', color: 'sky' },
    { unit: 5, icon: '📐', title: '三角形', desc: '三边关系、内角和、类型判定与多边形', color: 'indigo' },
    { unit: 6, icon: '➕', title: '小数的加法和减法', desc: '两位小数竖式、凑整简算与小数竖式谜', color: 'violet' },
    { unit: 7, icon: '🦋', title: '图形的运动（二）', desc: '格点平移、割补求阴影与对称轴条数', color: 'orange' },
    { unit: 8, icon: '📊', title: '平均数与条形统计图', desc: '移多补少、反求成绩与复式条形图', color: 'cyan' },
    { unit: 9, icon: '🐔', title: '数学广角——鸡兔同笼', desc: '假设法标准型与答对得分变式', color: 'lime' },
  ],
  templates: [
    // ---------------- U1 四则运算 ----------------
    tpl(1, 'brackets_order', 1, '含小括号与中括号的四则混合运算', '先算小括号，再算中括号，同级从左到右，先乘除后加减', (ctx) => {
      const a = ctx.ri(2, 9)
      const c = ctx.ri(2, 8)
      const d = ctx.ri(2, 8)
      const b = c + d + ctx.ri(2, 9)
      const ans = a * (b - (c + d))
      return buildQ(ctx, {
        title: `计算：${a} × [${b} - (${c} + ${d})] = ?`,
        key: `${a}:${b}:${c}:${d}`,
        ...S([ans]),
        explanation: `先算小括号 ${c} + ${d} = ${c + d}，再算中括号 ${b} - ${c + d} = ${b - c - d}，最后 ${a} × ${b - c - d} = ${ans}。`,
        steps: [`小括号：${c} + ${d} = ${c + d}`, `中括号：${b} - ${c + d} = ${b - c - d}`, `乘法：${a} × ${b - c - d} = ${ans}`],
      })
    }, ['mixed_ops']),

    tpl(1, 'rent_boat', 3, '租船/租车最省钱方案', '先比人均租金多租便宜的，再尽量坐满不留空位，微调方案比总价', (ctx) => {
      const c1 = 6, p1 = 30, c2 = 4, p2 = 24
      for (let tries = 0; tries < 60; tries++) {
        const N = ctx.ri(19, 46)
        const options = []
        for (let x = 0; x <= Math.ceil(N / c1) + 1; x++) {
          for (let y = 0; y <= Math.ceil(N / c2) + 1; y++) {
            if (c1 * x + c2 * y >= N) options.push({ x, y, cost: p1 * x + p2 * y })
          }
        }
        const min = Math.min(...options.map((o) => o.cost))
        const best = options.filter((o) => o.cost === min)
        if (best.length !== 1) continue
        const { x, y } = best[0]
        return buildQ(ctx, {
          title: `有 ${N} 名同学去春游。大船限乘 ${c1} 人、租金 ${p1} 元；小船限乘 ${c2} 人、租金 ${p2} 元。怎样租船最省钱？最少要花多少元？`,
          key: `${c1}:${p1}:${c2}:${p2}:${N}`,
          ...S([min], { unitSuffix: '元' }),
          explanation: `穷举所有坐得下的方案：大船 ${x} 条 + 小船 ${y} 条可坐 ${c1 * x + c2 * y} 人，租金 ${p1 * x + p2 * y} = ${min} 元，为全局最低且唯一。`,
          steps: [`比较人均：大船 ${formatNum(decDiv(p1, c1, 2))} 元/人，小船 ${formatNum(decDiv(p2, c2, 2))} 元/人，优先大船`, `列举大船 ${x} 条、小船 ${y} 条，座位 ${c1 * x + c2 * y} ≥ ${N}`, `计算总价 ${p1 * x} + ${p2 * y} = ${min} 元，微调比较后最低`],
        })
      }
      return buildQ(ctx, {
        title: '有 24 名同学去春游。大船限乘 6 人、租金 30 元；小船限乘 4 人、租金 24 元。最少要花多少元？',
        key: 'fallback:24',
        ...S([120], { unitSuffix: '元' }),
        explanation: '租 4 条大船坐 24 人，租金 4 × 30 = 120 元最省。',
        steps: ['大船人均 5 元更便宜', '4 条大船正好坐满 24 人', '总价 4 × 30 = 120 元'],
      })
    }, ['optimization', 'enumeration']),

    tpl(1, 'merge_expr', 2, '分步算式合并为综合算式', '按运算顺序决定要不要加括号，先算加减后算乘除必须添括号', (ctx) => {
      const a = ctx.ri(3, 9)
      const c = ctx.ri(2, 8)
      const d = ctx.ri(2, 8)
      const b = c + d + ctx.ri(2, 7)
      const f = b - (c + d)
      const g = a * f
      const correct = `${a} × [${b} - (${c} + ${d})]`
      const decoys = [
        `${a} × ${b} - (${c} + ${d})`,
        `${a} × (${b} - ${c}) + ${d}`,
        `${a} × ${b} - ${c} + ${d}`,
      ]
      const ci = C(correct, decoys, ctx.rng)
      return buildQ(ctx, {
        title: `把分步算式「${c} + ${d} = ${c + d}；${b} - ${c + d} = ${f}；${a} × ${f} = ${g}」合并成综合算式，正确的是哪一个？`,
        key: `${a}:${b}:${c}:${d}`,
        ...ci,
        explanation: `要先算 ${c}+${d}，再算 ${b} 减这个和，最后乘 ${a}，必须同时用小括号和中括号：${correct}。`,
        steps: ['第一步是加法，需加小括号', '第二步用减法，需加中括号保证在乘法前算', `综合算式为 ${correct}`],
      })
    }, ['expression', 'brackets']),

    // ---------------- U2 观察物体（二） ----------------
    tpl(2, 'obs_views', 2, '观察物体（三视图匹配）', '固定观察方向，把每一列最高看到的层数投影到平面上', (ctx) => {
      const askFront = ctx.rng() < 0.5
      let h, target, total, tries = 0
      do {
        h = [[0, 0], [0, 0], [0, 0]]
        for (let x = 0; x < 3; x++) for (let y = 0; y < 2; y++) h[x][y] = ctx.ri(0, 2)
        total = h.flat().reduce((a, b) => a + b, 0)
        target = askFront ? frontView(h) : leftView(h)
        tries++
      } while ((total < 4 || total > 6 || target.some((v) => v === 0)) && tries < 120)
      const correct = viewLabel(target)
      const decoysSet = new Set()
      let guard = 0
      while (decoysSet.size < 3 && guard < 80) {
        guard++
        const cand = target.map((v) => Math.max(1, Math.min(4, v + ctx.pick([-1, 1, 2]))))
        if (cand.join(',') !== target.join(',')) decoysSet.add(viewLabel(cand))
      }
      const ci = C(correct, [...decoysSet], ctx.rng)
      return buildQ(ctx, {
        title: `下面是用 ${total} 个小正方体搭成的几何体，从${askFront ? '前面' : '左面'}看到的图形是哪一种？`,
        key: `${h.map((c) => c.join('')).join('')}:${askFront ? 'F' : 'L'}:${correct}`,
        visual: { component: 'IsometricCubesSVG', props: { grid: heightToGrid(h) } },
        ...ci,
        explanation: `从${askFront ? '前面' : '左面'}看，${askFront ? '按左右三列' : '按前后两列'}取每列最高层数，得到「${correct}」。`,
        steps: [`确定观察方向：${askFront ? '前面' : '左面'}`, `每列只看到最高的一层，投影为 ${target.join('、')}`, `对应「${correct}」`],
      })
    }, ['projection', 'spatial']),

    tpl(2, 'obs_same_view', 3, '不同摆法同视图判断', '只要不改变该方向投影的最高层数，图形就保持不变', (ctx) => {
      let h, hiddenX, guard = 0
      do {
        guard++
        h = [[0, 0], [0, 0], [0, 0]]
        for (let x = 0; x < 3; x++) for (let y = 0; y < 2; y++) h[x][y] = ctx.ri(0, 2)
        const hidden = [0, 1, 2].filter((x) => h[x][0] > h[x][1] && h[x][1] >= 1)
        hiddenX = hidden.length ? ctx.pick(hidden) : -1
      } while (hiddenX < 0 && guard < 120)
      if (hiddenX < 0) {
        h = [[2, 1], [1, 0], [2, 1]]
        hiddenX = 0
      }
      const before = frontView(h)
      const correct = `拿走后排第 ${hiddenX + 1} 列最上面的 1 块`
      const decoys = []
      for (let x = 0; x < 3; x++) {
        const nh = h.map((c) => [...c])
        nh[x][0] = Math.max(0, nh[x][0] - 1)
        if (frontView(nh).join(',') !== before.join(',')) decoys.push(`拿走前排第 ${x + 1} 列最上面的 1 块`)
        const ah = h.map((c) => [...c])
        ah[x][0] += 1
        if (frontView(ah).join(',') !== before.join(',')) decoys.push(`在前排第 ${x + 1} 列上面添 1 块`)
      }
      const ci = C(correct, ctx.shuffle(decoys).slice(0, 3), ctx.rng)
      return buildQ(ctx, {
        title: '要使从前面看到的图形不变，下面哪种操作可行？',
        key: `${h.map((c) => c.join('')).join('')}:${hiddenX}`,
        visual: { component: 'IsometricCubesSVG', props: { grid: heightToGrid(h) } },
        ...ci,
        explanation: `从前面看每列取最高层数（${before.join('、')}）。后排第 ${hiddenX + 1} 列比前排矮，拿走它最上面一块不会改变前排最高层。`,
        steps: [`当前前面投影各列高 ${before.join('、')}`, '被前排挡住的后排方块拿走不影响投影', `因此「${correct}」可行`],
      })
    }, ['projection', 'spatial']),

    // ---------------- U3 运算定律 ----------------
    tpl(3, 'add_sub_law', 1, '加减法运算律简算（凑整与连减）', '加法找好朋友凑整百；连减等于减去后两个数的和', (ctx) => {
      const isAdd = ctx.rng() < 0.5
      if (isAdd) {
        const base = ctx.pick([100, 200, 500, 1000])
        const a = ctx.ri(120, base - 20)
        const c = base - a
        const b = ctx.ri(30, 180)
        const ans = a + b + c
        return buildQ(ctx, {
          title: `简便计算：${a} + ${b} + ${c} = ?`,
          key: `add:${a}:${b}:${c}`,
          ...S([ans]),
          explanation: `先把 ${a} 和 ${c} 凑成 ${base}：${a} + ${c} = ${base}，再加 ${b} 得 ${ans}。`,
          steps: [`观察 ${a} + ${c} = ${base}（凑整）`, `${base} + ${b} = ${ans}`],
        })
      }
      const b = ctx.ri(18, 85)
      const c = 100 - b
      const a = ctx.ri(300, 900)
      const ans = a - b - c
      return buildQ(ctx, {
        title: `简便计算：${a} - ${b} - ${c} = ?`,
        key: `sub:${a}:${b}:${c}`,
        ...S([ans]),
        explanation: `连减等于减去两数之和：${b} + ${c} = 100，${a} - 100 = ${ans}。`,
        steps: [`后两数之和：${b} + ${c} = 100`, `${a} - 100 = ${ans}`],
      })
    }, ['simplify', 'add_sub_law']),

    tpl(3, 'mul_dist', 2, '乘法分配律（拆数/提公因数）', '看到 25 找 4，看到 125 找 8；有相同因数就提取公因数', (ctx) => {
      const kind = ctx.ri(0, 4)
      let expr, ans, note
      if (kind === 0) {
        const a = ctx.ri(12, 48), b = ctx.ri(2, 9), c = 10 - b
        expr = `${a} × ${b} + ${a} × ${c}`; ans = a * 10; note = `提取公因数 ${a}：${a} × (${b} + ${c}) = ${a} × 10`
      } else if (kind === 1) {
        const a = ctx.ri(15, 95)
        expr = `99 × ${a} + ${a}`; ans = 100 * a; note = `99 × ${a} + 1 × ${a} = (99 + 1) × ${a} = 100 × ${a}`
      } else if (kind === 2) {
        const a = ctx.ri(15, 95)
        expr = `101 × ${a}`; ans = 101 * a; note = `(100 + 1) × ${a} = 100 × ${a} + ${a}`
      } else if (kind === 3) {
        const a = ctx.ri(11, 39)
        expr = `25 × ${4 * a}`; ans = 100 * a; note = `25 × 4 × ${a} = 100 × ${a}`
      } else {
        const a = ctx.ri(11, 24)
        expr = `125 × ${8 * a}`; ans = 1000 * a; note = `125 × 8 × ${a} = 1000 × ${a}`
      }
      return buildQ(ctx, {
        title: `简便计算：${expr} = ?`,
        key: `${kind}:${expr}`,
        ...S([ans]),
        explanation: `${note} = ${ans}。`,
        steps: ['观察算式结构，寻找 25×4、125×8 或相同因数', note, `得 ${ans}`],
      })
    }, ['simplify', 'mul_dist']),

    tpl(3, 'div_law', 2, '连除性质简算', '一个数连续除以两个数，等于除以这两个数的积', (ctx) => {
      const pairs = [[2, 5], [4, 5], [8, 5], [4, 25], [8, 25], [8, 125]]
      const [a, b] = ctx.pick(pairs)
      const k = ctx.ri(2, 25)
      const N = k * a * b
      return buildQ(ctx, {
        title: `简便计算：${N} ÷ ${a} ÷ ${b} = ?`,
        key: `${a}:${b}:${k}`,
        ...S([k]),
        explanation: `连续除以 ${a} 和 ${b} 等于除以 ${a} × ${b} = ${a * b}：${N} ÷ ${a * b} = ${k}。`,
        steps: [`${a} × ${b} = ${a * b}`, `${N} ÷ ${a * b} = ${k}`],
      })
    }, ['simplify', 'div_law']),

    tpl(3, 'wrong_dist', 3, '漏乘括号内项的差值问题', '用乘法分配律展开正确算式，对比错误算式直接相减消去未知数', (ctx) => {
      const a = ctx.ri(3, 12)
      const b = ctx.ri(2, 9)
      const x = ctx.ri(5, 40)
      const correct = a * (x + b)
      const wrong = a * x + b
      const diff = correct - wrong
      return buildQ(ctx, {
        title: `计算 ${a} × (□ + ${b}) 时，小步错算成了 ${a} × □ + ${b}，错误结果比正确结果少多少？`,
        key: `${a}:${b}`,
        ...S([diff]),
        explanation: `正确算式展开为 ${a} × □ + ${a * b}，错误算式是 ${a} × □ + ${b}，相差 ${a * b} - ${b} = (${a} - 1) × ${b} = ${diff}，与 □ 的值无关。`,
        steps: [`正确：${a} × □ + ${a} × ${b} = ${a} × □ + ${a * b}`, `错误：${a} × □ + ${b}`, `差值 = ${a * b} - ${b} = ${diff}`],
      })
    }, ['distributive', 'error_analysis']),

    // ---------------- U4 小数的意义和性质 ----------------
    tpl(4, 'dec_shift', 1, '小数点移动规律', '右移扩大（乘 10/100/1000），左移缩小（除以 10/100/1000），位数不够补 0', (ctx) => {
      const intPart = ctx.ri(1, 9)
      const frac = ctx.ri(1, 99)
      const x = formatNum(decAdd(intPart, decDiv(frac, 100, 2), 2))
      const places = ctx.ri(1, 3)
      const right = ctx.rng() < 0.5
      const factor = 10 ** places
      const ans = formatNum(right ? decMul(x, factor, 2) : decDiv(x, factor, 2))
      return buildQ(ctx, {
        title: `把小数 ${x} 的小数点向${right ? '右' : '左'}移动 ${places} 位，得到的数是多少？`,
        key: `${x}:${right ? 'r' : 'l'}:${places}`,
        ...S([ans], { keyboardType: 'decimal', matchMode: 'numeric', tolerance: 0.0001 }),
        explanation: `小数点向${right ? '右' : '左'}移动 ${places} 位相当于${right ? '乘' : '除以'} ${factor}，结果是 ${ans}。`,
        steps: [`向${right ? '右' : '左'}移动 ${places} 位 = ${right ? '×' : '÷'} ${factor}`, `${x} ${right ? '×' : '÷'} ${factor} = ${ans}`],
      })
    }, ['decimal', 'shift']),

    tpl(4, 'dec_unit', 2, '小数与复名数单位换算', '高级化低级乘进率，低级化高级除以进率，注意小数点左移补 0', (ctx) => {
      const cases = [
        { big: '千克', small: '克', rate: 1000, n: 2 },
        { big: '米', small: '厘米', rate: 100, n: 2 },
        { big: '元', small: '分', rate: 100, n: 2 },
        { big: '千米', small: '米', rate: 1000, n: 3 },
      ]
      const c = ctx.pick(cases)
      const whole = ctx.ri(2, 9)
      const part = ctx.ri(1, c.rate / 10 - 1)
      const partStr = String(part).padStart(c.n, '0')
      const ans = formatNum(decAdd(whole, decDiv(part, c.rate, c.n), c.n))
      return buildQ(ctx, {
        title: `${whole} ${c.big} ${part} ${c.small} = ( ? ) ${c.big}`,
        key: `${c.big}:${whole}:${part}`,
        ...S([ans], { keyboardType: 'decimal', matchMode: 'numeric', tolerance: 0.0001 }),
        explanation: `1 ${c.big} = ${c.rate} ${c.small}，${part} ${c.small} = ${part} ÷ ${c.rate} = 0.${partStr} ${c.big}，合起来是 ${ans} ${c.big}。`,
        steps: [`进率是 ${c.rate}`, `${part} ÷ ${c.rate} = 0.${partStr}`, `${whole} + 0.${partStr} = ${ans}（${c.big}）`],
      })
    }, ['unit_convert', 'decimal']),

    tpl(4, 'approx_range', 3, '近似数反推原两位小数最大/最小值', '“四舍”得最大，末尾补 4；“五入”得最小，前一位减 1 末尾补 5', (ctx) => {
      const x = ctx.ri(1, 20)
      const y = ctx.ri(0, 9)
      const tenths = x * 10 + y
      const askMax = ctx.rng() < 0.5
      const ans = askMax
        ? formatNum(decAdd(decDiv(tenths, 10, 1), 0.04, 2))
        : formatNum(decAdd(decDiv(tenths - 1, 10, 1), 0.05, 2))
      return buildQ(ctx, {
        title: `一个两位小数四舍五入保留一位小数后是 ${formatNum(decDiv(tenths, 10, 1))}，这个两位小数${askMax ? '最大' : '最小'}是多少？`,
        key: `${tenths}:${askMax ? 'max' : 'min'}`,
        visual: { component: 'NumberLineSVG', props: { mode: 'standard', min: Math.max(0, x - 1), max: x + 2, step: 0.2, points: [{ value: Number(ans), label: ans }] } },
        ...S([ans], { keyboardType: 'decimal', matchMode: 'numeric', tolerance: 0.0001 }),
        explanation: askMax
          ? `“四舍”得最大：${formatNum(decDiv(tenths, 10, 1))} 后面补 4，即 ${ans}。`
          : `“五入”得最小：前一位减 1 再补 5，即 ${ans}。`,
        steps: [askMax ? '四舍时百分位最大为 4' : '五入时百分位最小为 5，且十分位减 1', `得到 ${ans}`],
      })
    }, ['approx', 'decimal', 'reverse_calc']),

    tpl(4, 'dec_count_unit', 1, '小数计数单位与性质辨析', '小数末尾添 0 或去 0 大小不变，但计数单位会改变', (ctx) => {
      const a = ctx.ri(1, 9)
      const b = ctx.ri(1, 9)
      const c = ctx.ri(1, 9)
      const x = `${a}.${b}${c}`
      const ans = a * 1000 + b * 100 + c * 10
      return buildQ(ctx, {
        title: `${x} 里面一共有多少个 0.01？`,
        key: `${x}`,
        ...S([ans], { unitSuffix: '个' }),
        explanation: `${x} = ${ans} 个 0.01（把 ${x} 改写成两位小数即以 0.01 为单位）。`,
        steps: [`${x} 的计数单位是 0.01`, `去掉小数点看作整数：${ans} 个 0.01`],
      })
    }, ['decimal', 'place_value']),

    // ---------------- U5 三角形 ----------------
    tpl(5, 'tri_sides', 2, '三角形三边关系（第三边范围）', '三角形任意两边之和大于第三边，任意两边之差小于第三边', (ctx) => {
      const a = ctx.ri(8, 20)
      const b = ctx.ri(4, a - 1)
      const askMax = ctx.rng() < 0.5
      const ans = askMax ? a + b - 1 : a - b + 1
      return buildQ(ctx, {
        title: `一个三角形两条边分别长 ${a} 厘米和 ${b} 厘米，第三条边（取整厘米数）${askMax ? '最长' : '最短'}是多少厘米？`,
        key: `${a}:${b}:${askMax ? 'max' : 'min'}`,
        visual: { component: 'Geometry2DSVG', props: { mode: 'triangle', params: { a: `${a}cm`, b: `${b}cm`, c: '?' } } },
        ...S([ans], { unitSuffix: '厘米' }),
        explanation: `第三边 x 满足 ${a - b} < x < ${a + b}，整厘米数${askMax ? '最大' : '最小'}为 ${ans} 厘米。`,
        steps: [`两边之差：${a} - ${b} = ${a - b}，两边之和：${a} + ${b} = ${a + b}`, `第三边范围：${a - b} < x < ${a + b}`, `取整${askMax ? '最大' : '最小'}为 ${ans} 厘米`],
      })
    }, ['triangle', 'inequality']),

    tpl(5, 'tri_angle', 2, '三角形内角和与等腰三角形求角', '三角形内角和 180°，直角三角形两锐角之和 90°，等腰三角形两底角相等', (ctx) => {
      const kind = ctx.ri(0, 2)
      if (kind === 0) {
        const apex = ctx.ri(2, 44) * 2
        const base = (180 - apex) / 2
        return buildQ(ctx, {
          title: `一个等腰三角形的顶角是 ${apex}°，它的一个底角是多少度？`,
          key: `iso_base:${apex}`,
          visual: { component: 'Geometry2DSVG', props: { mode: 'triangle', params: { angles: ['?', null, apex] } } },
          ...S([base], { unitSuffix: '°' }),
          explanation: `两底角相等：(180° - ${apex}°) ÷ 2 = ${base}°。`,
          steps: [`内角和 180°，减去顶角：180 - ${apex} = ${180 - apex}°`, `两底角平分：${180 - apex} ÷ 2 = ${base}°`],
        })
      }
      if (kind === 1) {
        const base = ctx.ri(30, 80)
        const apex = 180 - 2 * base
        return buildQ(ctx, {
          title: `一个等腰三角形的一个底角是 ${base}°，它的顶角是多少度？`,
          key: `iso_apex:${base}`,
          visual: { component: 'Geometry2DSVG', props: { mode: 'triangle', params: { angles: [base, null, '?'] } } },
          ...S([apex], { unitSuffix: '°' }),
          explanation: `两底角都是 ${base}°，顶角 = 180° - ${base}° × 2 = ${apex}°。`,
          steps: [`两底角之和：${base} × 2 = ${2 * base}°`, `顶角：180 - ${2 * base} = ${apex}°`],
        })
      }
      const acute = ctx.ri(15, 75)
      const other = 90 - acute
      return buildQ(ctx, {
        title: `一个直角三角形的一个锐角是 ${acute}°，另一个锐角是多少度？`,
        key: `right:${acute}`,
        visual: { component: 'Geometry2DSVG', props: { mode: 'triangle', params: { angles: [90, acute, '?'] } } },
        ...S([other], { unitSuffix: '°' }),
        explanation: `直角三角形两锐角互余：90° - ${acute}° = ${other}°。`,
        steps: ['三角形内角和 180°，直角占 90°', `两锐角和为 90°，另一个锐角 = 90 - ${acute} = ${other}°`],
      })
    }, ['triangle', 'angles']),

    tpl(5, 'tri_classify', 2, '遮挡三角形露一角判类型', '看到钝角或直角可直接定型；只看到一个锐角无法确定类型', (ctx) => {
      const kind = ctx.pick(['obtuse', 'right', 'acute'])
      const map = {
        obtuse: { angle: ctx.ri(95, 165), correct: '一定是钝角三角形', tip: '钝角 > 90°，有钝角的三角形必为钝角三角形' },
        right: { angle: 90, correct: '一定是直角三角形', tip: '有直角的三角形必为直角三角形' },
        acute: { angle: ctx.ri(30, 80), correct: '三种都有可能', tip: '只露出一个锐角时，另两个角未知，三种三角形都可能' },
      }
      const item = map[kind]
      const ci = C(item.correct, ['一定是锐角三角形', '一定是直角三角形', '一定是钝角三角形', '三种都有可能'].filter((x) => x !== item.correct), ctx.rng)
      return buildQ(ctx, {
        title: `一个三角形被纸片遮住了一部分，只露出一个 ${item.angle}° 的角，这个三角形是什么类型？`,
        key: `${kind}:${item.angle}`,
        visual: { component: 'Geometry2DSVG', props: { mode: 'triangle', params: { angles: [item.angle, null, null] } } },
        ...ci,
        explanation: `${item.tip}，所以选「${item.correct}」。`,
        steps: [`露出的角是 ${item.angle}°`, item.tip, `结论：${item.correct}`],
      })
    }, ['triangle', 'classification']),

    tpl(5, 'poly_angles', 3, '多边形内角和（三角形分割法）', '从一个顶点连对角线，n 边形可分成 (n-2) 个三角形，内角和 = (n-2)×180°', (ctx) => {
      const n = ctx.ri(4, 8)
      const sum = (n - 2) * 180
      const reverse = ctx.rng() < 0.4
      if (reverse) {
        return buildQ(ctx, {
          title: `一个多边形的内角和是 ${sum}°，它是几边形？`,
          key: `rev:${n}`,
          visual: { component: 'Geometry2DSVG', props: { mode: 'polygon', params: { n } } },
          ...S([n], { unitSuffix: '边形' }),
          explanation: `(n - 2) × 180° = ${sum}°，所以 n - 2 = ${sum / 180}，n = ${n}。`,
          steps: [`三角形个数 = ${sum} ÷ 180 = ${n - 2}`, `边数 = ${n - 2} + 2 = ${n}`],
        })
      }
      return buildQ(ctx, {
        title: `一个 ${n} 边形的内角和是多少度？`,
        key: `fwd:${n}`,
        visual: { component: 'Geometry2DSVG', props: { mode: 'polygon', params: { n } } },
        ...S([sum], { unitSuffix: '°' }),
        explanation: `可分成 ${n - 2} 个三角形，内角和 = (${n} - 2) × 180° = ${sum}°。`,
        steps: [`从一个顶点引对角线，分成 ${n - 2} 个三角形`, `内角和 = ${n - 2} × 180 = ${sum}°`],
      })
    }, ['polygon', 'angles']),

    // ---------------- U6 小数的加法和减法 ----------------
    tpl(6, 'dec2_calc', 1, '两位小数加减法（含数位不同）', '小数点对齐，小数部分位数不同时在末尾补 0 再算', (ctx) => {
      const isAdd = ctx.rng() < 0.5
      const aInt = ctx.ri(5, 30)
      const bInt = ctx.ri(2, 15)
      const aH = ctx.ri(1, 9), aT = ctx.ri(1, 9)
      const bH = ctx.ri(1, 9), bT = ctx.rng() < 0.4 ? 0 : ctx.ri(1, 9)
      const a = formatNum(decAdd(aInt, decAdd(decDiv(aH, 10, 1), decDiv(aT, 100, 2), 2), 2))
      const b = formatNum(decAdd(bInt, decAdd(decDiv(bH, 10, 1), decDiv(bT, 100, 2), 2), 2))
      const op = isAdd ? '+' : '-'
      const [top, bottom] = isAdd ? [a, b] : (Number(decSub(a, b, 2)) >= 0 ? [a, b] : [b, a])
      const ans = isAdd ? decAdd(top, bottom, 2) : decSub(top, bottom, 2)
      return buildQ(ctx, {
        title: `列竖式计算：${top} ${op} ${bottom} = ?`,
        key: `${op}:${top}:${bottom}`,
        visual: { component: 'VerticalAlgoSVG', props: { op, top, bottom, result: '', isDecimal: true } },
        ...S([ans], { keyboardType: 'decimal', matchMode: 'numeric', tolerance: 0.0001 }),
        explanation: `小数点对齐（位数不足补 0）：${top} ${op} ${bottom} = ${ans}。`,
        steps: ['小数点对齐，末尾补 0', `按整数加减逐位计算`, `点上小数点得 ${ans}`],
      })
    }, ['decimal', 'vertical_calc']),

    tpl(6, 'dec_shortcut', 2, '小数加减混合简算', '整数的加法交换律、结合律和连减性质对小数同样适用', (ctx) => {
      const isAdd = ctx.rng() < 0.5
      const m = ctx.ri(10, 30)
      const aH = ctx.ri(1, 9), aT = ctx.ri(1, 9)
      const a = formatNum(decAdd(decDiv(aH, 10, 1), decDiv(aT, 100, 2), 2))
      const b = formatNum(decSub(m, a, 2))
      if (isAdd) {
        const c = formatNum(decAdd(ctx.ri(2, 20), decDiv(ctx.ri(1, 99), 100, 2), 2))
        const ans = decAdd(decAdd(a, b, 2), c, 2)
        return buildQ(ctx, {
          title: `简便计算：${a} + ${c} + ${b} = ?`,
          key: `add:${a}:${b}:${c}`,
          ...S([ans], { keyboardType: 'decimal', matchMode: 'numeric', tolerance: 0.0001 }),
          explanation: `先凑整：${a} + ${b} = ${m}，再加 ${c} 得 ${ans}。`,
          steps: [`观察 ${a} + ${b} = ${m}（凑整）`, `${m} + ${c} = ${ans}`],
        })
      }
      const start = formatNum(decAdd(m, ctx.ri(5, 20), 2))
      const ans = decSub(decSub(start, a, 2), b, 2)
      return buildQ(ctx, {
        title: `简便计算：${start} - ${a} - ${b} = ?`,
        key: `sub:${start}:${a}:${b}`,
        ...S([ans], { keyboardType: 'decimal', matchMode: 'numeric', tolerance: 0.0001 }),
        explanation: `连减等于减去两数之和：${a} + ${b} = ${m}，${start} - ${m} = ${ans}。`,
        steps: [`${a} + ${b} = ${m}`, `${start} - ${m} = ${ans}`],
      })
    }, ['decimal', 'simplify']),

    tpl(6, 'dec_puzzle', 3, '小数加减竖式谜', '小数点先对齐，从最右边百分位起结合进退位倒推', (ctx) => {
      const aInt = ctx.ri(3, 12)
      const aH = ctx.ri(1, 8), aT = ctx.ri(1, 8)
      const bInt = ctx.ri(2, 9)
      const bH = ctx.ri(1, 8), bT = ctx.ri(1, 8)
      const a = formatNum(decAdd(aInt, decAdd(decDiv(aH, 10, 1), decDiv(aT, 100, 2), 2), 2))
      const b = formatNum(decAdd(bInt, decAdd(decDiv(bH, 10, 1), decDiv(bT, 100, 2), 2), 2))
      const result = decAdd(a, b, 2)
      const hidden = String(aT)
      const shownA = `${aInt}.${aH}□`
      const symbol = ctx.pick(['★', '▲', '●'])
      return buildQ(ctx, {
        title: `小数加法竖式中的 ${symbol} 是哪个数字？`,
        key: `${a}:${b}:${symbol}`,
        visual: { component: 'VerticalAlgoSVG', props: { op: '+', top: shownA, bottom: b, result, isDecimal: true, unknowns: [{ row: 'top', col: 0, symbol }] } },
        ...S([Number(hidden)]),
        explanation: `百分位：${aT} + ${bT} = ${aT + bT}${aT + bT >= 10 ? '（向十分位进 1）' : ''}，结合十分位与和 ${result} 唯一确定 ${symbol} = ${hidden}。`,
        steps: [`完整加法为 ${a} + ${b} = ${result}`, '从百分位结合进位逐位核对', `因此 ${symbol} = ${hidden}`],
      })
    }, ['decimal', 'vertical_puzzle']),

    // ---------------- U7 图形的运动（二） ----------------
    tpl(7, 'grid_move', 1, '格点平移格数读取', '数平移格数要紧盯同一个顶点，不能数两个图形中间的空隙', (ctx) => {
      const dx = ctx.ri(2, 5)
      const dy = ctx.ri(1, 4)
      const askX = ctx.rng() < 0.5
      const base = [[1, 1], [3, 1], [3, 3], [1, 3]]
      const moved = base.map(([x, y]) => [x + dx, y + dy])
      const ans = askX ? dx : dy
      return buildQ(ctx, {
        title: `图中虚线图形是实线图形平移后的位置，它向${askX ? '右' : '下'}平移了几格？`,
        key: `${dx}:${dy}:${askX ? 'x' : 'y'}`,
        visual: { component: 'HundredGridSVG', props: { mode: 'grid_move', rows: 8, cols: 9, shapes: [{ points: base, dashed: false }, { points: moved, dashed: true }] } },
        ...S([ans], { unitSuffix: '格' }),
        explanation: `盯住同一个顶点：横坐标增加 ${dx} 格、纵坐标增加 ${dy} 格，向${askX ? '右' : '下'}平移了 ${ans} 格。`,
        steps: ['选取实线图形的一个顶点作为参照点', `找到虚线图形中对应的顶点`, `向${askX ? '右' : '下'}数出 ${ans} 格`],
      })
    }, ['translation', 'grid']),

    tpl(7, 'irregular_area', 3, '利用平移转化求不规则阴影面积', '用割补平移法把不规则图形拼成规则长方形再算面积', (ctx) => {
      const a = ctx.ri(6, 12)
      const b = ctx.ri(4, 9)
      const ans = a * b
      return buildQ(ctx, {
        title: `如图，把左侧凸出的一块平移到右侧凹进去的位置，恰好拼成一个长 ${a} 厘米、宽 ${b} 厘米的长方形。原阴影图形的面积是多少平方厘米？`,
        key: `${a}:${b}`,
        visual: { component: 'HundredGridSVG', props: { mode: 'grid_move', rows: 8, cols: 10, shapes: [{ points: [[1, 2], [5, 2], [5, 6], [1, 6]], dashed: false }, { points: [[5, 2], [7, 2], [7, 4], [5, 4]], dashed: true }] } },
        ...S([ans], { unitSuffix: '平方厘米' }),
        explanation: `割补平移后面积不变，等于 ${a} × ${b} = ${ans} 平方厘米。`,
        steps: ['凸出部分平移到凹处，面积不变', `转化成 ${a} × ${b} 的长方形`, `面积 = ${a} × ${b} = ${ans} 平方厘米`],
      })
    }, ['area', 'transformation']),

    tpl(7, 'axis_count', 2, '复杂组合图形对称轴条数', '逐个方向尝试对折，看折痕两侧是否完全重合', (ctx) => {
      const item = ctx.pick([
        { name: '「日」字形', count: 2, axis: 'vertical' },
        { name: '「田」字形', count: 4, axis: 'vertical' },
        { name: '等腰三角形', count: 1, axis: 'vertical' },
        { name: '正方形', count: 4, axis: 'horizontal' },
      ])
      const decoys = ctx.shuffle([0, 1, 2, 3, 4, 无数标签()].filter((x) => x !== item.count)).slice(0, 3)
      const ci = C(item.count, decoys, ctx.rng)
      return buildQ(ctx, {
        title: `${item.name}一共有几条对称轴？`,
        key: `${item.name}:${item.count}:${decoys.join(',')}`,
        visual: { component: 'HundredGridSVG', props: { mode: 'grid_rotate', rows: 5, cols: 5, axis: item.axis, shapes: [{ points: [[1, 1], [3, 1], [3, 3], [1, 3]], dashed: true }] } },
        ...ci,
        explanation: `沿水平、竖直、对角线方向逐一检验对折重合情况，${item.name}有 ${item.count} 条对称轴。`,
        steps: ['沿竖直方向对折检验', '沿水平方向及对角线方向继续检验', `合计 ${item.count} 条对称轴`],
      })
    }, ['symmetry']),

    // ---------------- U8 平均数与条形统计图 ----------------
    tpl(8, 'avg_basic', 1, '平均数计算（移多补少）', '平均数 = 总数量 ÷ 总份数，介于最大数和最小数之间', (ctx) => {
      const n = ctx.pick([4, 5])
      const avg = ctx.ri(12, 35)
      const offsets = []
      let sumOff = 0
      for (let i = 0; i < n - 1; i++) {
        const o = ctx.ri(-6, 6)
        offsets.push(o)
        sumOff += o
      }
      offsets.push(-sumOff)
      const vals = offsets.map((o) => avg + o)
      return buildQ(ctx, {
        title: `一组数据：${vals.join('、')}，它们的平均数是多少？`,
        key: `${vals.join(',')}`,
        visual: { component: 'DataChartSVG', props: { mode: 'double_bar', title: '各次成绩', categories: vals.map((_, i) => `第${i + 1}次`), series: [{ name: '成绩', values: vals }] } },
        ...S([avg], { unitSuffix: '分' }),
        explanation: `总和 = ${vals.reduce((a, b) => a + b, 0)}，平均数 = ${vals.reduce((a, b) => a + b, 0)} ÷ ${n} = ${avg}。`,
        steps: [`求总和：${vals.join(' + ')} = ${avg * n}`, `求平均数：${avg * n} ÷ ${n} = ${avg}`],
      })
    }, ['average', 'statistics']),

    tpl(8, 'avg_reverse', 2, '已知平均数反求漏掉的成绩', '先用平均数×科数算出总分，再减去已知各科分数', (ctx) => {
      const M = ctx.ri(72, 92)
      let s1, s2, s3, s4
      let tries = 0
      do {
        s1 = ctx.ri(60, 100); s2 = ctx.ri(60, 100); s3 = ctx.ri(60, 100)
        s4 = 4 * M - (s1 + s2 + s3)
        tries++
      } while ((s4 < 60 || s4 > 100) && tries < 100)
      if (s4 < 60 || s4 > 100) {
        s1 = s2 = s3 = M - 2
        s4 = M + 6
      }
      return buildQ(ctx, {
        title: `小步 4 科平均成绩是 ${M} 分，已知语文 ${s1} 分、数学 ${s2} 分、英语 ${s3} 分，科学考了多少分？`,
        key: `${M}:${s1}:${s2}:${s3}`,
        ...S([s4], { unitSuffix: '分' }),
        explanation: `四科总分 = ${M} × 4 = ${4 * M} 分，科学 = ${4 * M} - (${s1} + ${s2} + ${s3}) = ${s4} 分。`,
        steps: [`总分 = 平均分 × 科数 = ${M} × 4 = ${4 * M}（分）`, `已知三科和 = ${s1 + s2 + s3}（分）`, `第四科 = ${4 * M} - ${s1 + s2 + s3} = ${s4}（分）`],
      })
    }, ['average', 'reverse_calc']),

    tpl(8, 'bar_chart', 2, '复式条形统计图读数与分析', '先看图例分清两组颜色，再读纵轴刻度做对比', (ctx) => {
      const categories = ['阅读', '跳绳', '画画', '唱歌']
      const a = categories.map(() => ctx.ri(8, 32))
      const b = categories.map(() => ctx.ri(8, 32))
      const diffs = categories.map((_, i) => Math.abs(a[i] - b[i]))
      const maxDiff = Math.max(...diffs)
      if (new Set(diffs).size < 2) diffs[0] = maxDiff + 3
      const idx = diffs.indexOf(Math.max(...diffs))
      const correct = categories[idx]
      const ci = C(correct, categories.filter((c) => c !== correct), ctx.rng)
      return buildQ(ctx, {
        title: '观察复式条形统计图，男生与女生人数相差最大的项目是哪一个？',
        key: `${a.join(',')}:${b.join(',')}:${correct}`,
        visual: { component: 'DataChartSVG', props: { mode: 'double_bar', title: '兴趣小组人数', categories, series: [{ name: '男生', values: a }, { name: '女生', values: b }], unit: '人' } },
        ...ci,
        explanation: `逐项比差：${categories.map((c, i) => `${c} ${Math.abs(a[i] - b[i])} 人`).join('、')}，最大的是「${correct}」（相差 ${Math.max(...diffs)} 人）。`,
        steps: ['先看图例区分男生与女生条形', `逐项计算差值：${categories.map((c, i) => `${c} ${Math.abs(a[i] - b[i])}`).join('，')}`, `相差最大的是「${correct}」`],
      })
    }, ['statistics', 'bar_chart']),

    // ---------------- U9 鸡兔同笼 ----------------
    tpl(9, 'chicken_rabbit', 2, '鸡兔同笼（标准假设法）', '假设全是鸡，多出来的脚 ÷ (4-2) = 兔的只数', (ctx) => {
      const c = ctx.ri(4, 18)
      const r = ctx.ri(4, 18)
      const H = c + r
      const F = 2 * c + 4 * r
      const askRabbit = ctx.rng() < 0.5
      const ans = askRabbit ? r : c
      return buildQ(ctx, {
        title: `笼子里有鸡和兔共 ${H} 只，一共有 ${F} 只脚。鸡和兔各有几只？请填写${askRabbit ? '兔' : '鸡'}的只数。`,
        key: `${c}:${r}:${askRabbit ? 'r' : 'c'}`,
        ...S([ans], { unitSuffix: '只' }),
        explanation: `假设全是鸡：应有 ${H} × 2 = ${2 * H} 只脚，实际多 ${F - 2 * H} 只，每只兔多 2 只脚，所以兔有 ${F - 2 * H} ÷ 2 = ${r} 只，鸡有 ${H} - ${r} = ${c} 只。`,
        steps: [`假设全是鸡：${H} × 2 = ${2 * H} 只脚`, `比实际少：${F} - ${2 * H} = ${F - 2 * H} 只脚`, `兔 = ${F - 2 * H} ÷ (4 - 2) = ${r} 只，鸡 = ${c} 只，所求为 ${ans} 只`],
      })
    }, ['assumption', 'chicken_rabbit']),

    tpl(9, 'score_deduct', 3, '鸡兔同笼变式（答对加分、答错倒扣分）', '假设全对，总分差 ÷ (对加分 + 错扣分) = 答错题数，注意分母是相加！', (ctx) => {
      const N = ctx.ri(10, 20)
      const a = ctx.ri(5, 10)
      const b = ctx.ri(2, 5)
      const w = ctx.ri(1, 6)
      const score = (N - w) * a - w * b
      return buildQ(ctx, {
        title: `一次竞赛共 ${N} 道题，答对一题得 ${a} 分，答错一题倒扣 ${b} 分。小步全部作答，共得 ${score} 分，他答错了几道题？`,
        key: `${N}:${a}:${b}:${w}`,
        ...S([w], { unitSuffix: '道' }),
        explanation: `假设全对应得 ${N} × ${a} = ${N * a} 分，实际少 ${N * a - score} 分；每答错一题少 ${a} + ${b} = ${a + b} 分，所以答错 ${N * a - score} ÷ ${a + b} = ${w} 道。`,
        steps: [`假设全对：${N} × ${a} = ${N * a}（分）`, `与实际相差：${N * a} - ${score} = ${N * a - score}（分）`, `错题数 = ${N * a - score} ÷ (${a} + ${b}) = ${w}（道）`],
      })
    }, ['assumption', 'chicken_rabbit', 'reverse_calc']),
  ],
}

function 无数标签() { return '无数条' }
