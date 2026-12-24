// =========================================================================
// 五年级下册（g5_s2）参数化 Templates：8 单元共 26 个
// 蓝图来源：doc/xiaobukuaipao_parametric_math_engine_agent_spec.md §3.5
// =========================================================================
import { defineTemplate, buildQ, slotInterAndAnswer as S, choiceInterAndAnswer as C } from '../templateFactory.js'
import { gcd, lcm, simplifyFrac, decAdd, decSub, decMul, decDiv, formatNum } from '../mathHelpers.js'

const TERM = 'g5_s2'
const tpl = (unit, suffix, difficulty, section, methodTip, build, tags = []) =>
  defineTemplate({ id: `${TERM}_u${unit}_${suffix}`, termId: TERM, unit, difficulty, section, methodTip, tags, build })

function isPrime(n) {
  if (n < 2) return false
  for (let i = 2; i * i <= n; i++) if (n % i === 0) return false
  return true
}
function fracSlots(n, d, extra = {}) {
  const f = simplifyFrac(n, d)
  return S([f.n, f.d], {
    slotLayout: 'fraction',
    labels: ['分子', '分母'],
    keyboardType: 'digits',
    matchMode: 'fraction_equiv',
    requireReduced: true,
    ...extra,
  })
}

export const termConfig = {
  termId: TERM,
  label: '五年级下',
  presets: { quick: 6, standard: 10, challenge: 15 },
  midtermCount: 16,
  finalCount: 24,
  units: [
    { unit: 1, icon: '🧊', title: '观察物体（三）', desc: '三视图反推最少最多与添块摆法', color: 'rose' },
    { unit: 2, icon: '🔢', title: '因数与倍数', desc: '2/3/5 倍数特征、质数合数与奇偶性', color: 'amber' },
    { unit: 3, icon: '📦', title: '长方体和正方体', desc: '棱长和、表面积、体积、排水法与涂色', color: 'emerald' },
    { unit: 4, icon: '🍰', title: '分数的意义和性质', desc: '分率与具体量、公因数公倍数、约分互化', color: 'sky' },
    { unit: 5, icon: '🔄', title: '图形的运动（三）', desc: '旋转三要素与格点旋转 90°', color: 'indigo' },
    { unit: 6, icon: '➕', title: '分数的加法和减法', desc: '异分母加减、凑整简算与喝果汁问题', color: 'violet' },
    { unit: 7, icon: '📈', title: '折线统计图', desc: '单式增幅判断与复式双曲线对比', color: 'orange' },
    { unit: 8, icon: '⚖️', title: '数学广角——找次品', desc: '天平称量最少次数与最优分堆', color: 'cyan' },
  ],
  templates: [
    // ---------------- U1 观察物体（三） ----------------
    tpl(1, 'cubes_min_max', 3, '由三视图反推最少/最多正方体个数', '以俯视图为底座，每个位置先放 1 块，再对照主/左视图确定层高', (ctx) => {
      const k = ctx.shuffle([1, 2, 3])
      const maxTotal = k.reduce((s, a, i) => s + k.reduce((s2, b) => s2 + Math.min(a, b), 0), 0)
      const minTotal = 9 + k.reduce((s, a) => s + (a - 1), 0)
      const askMin = ctx.rng() < 0.5
      const ans = askMin ? minTotal : maxTotal
      // 展示满足视图的一个具体 3×3 高度矩阵（对角线取 k_i，其余为 1）
      const H = k.map((ki, r) => k.map((_, c) => (r === c ? ki : 1)))
      const grid = []
      for (let z = 0; z < Math.max(...k); z++) {
        grid.push(H.map((row) => row.map((v) => (v > z ? 1 : 0))))
      }
      return buildQ(ctx, {
        title: `一个几何体的俯视图是 3×3 全满的方格，从正面和左面看到的各列最高层数都是 ${k.join('、')}。搭成这个几何体${askMin ? '最少' : '最多'}需要多少个小正方体？`,
        key: `${k.join('')}:${askMin ? 'min' : 'max'}`,
        visual: { component: 'IsometricCubesSVG', props: { grid } },
        ...S([ans], { unitSuffix: '个' }),
        explanation: askMin
          ? `底层 9 个必有，每列/行要达到 ${k.join('、')} 层，对角线放置即可，最少 = 9 + (${k.map((v) => v - 1).join(' + ')}) = ${ans} 个。`
          : `每个位置最多可堆 min(主视列高, 左视行高) 层，求和得 ${maxTotal} 个。`,
        steps: [
          `俯视图 3×3 全满，底层先有 9 块`,
          askMin ? `对角线分别堆到 ${k.join('、')} 层，额外需要 ${k.map((v) => v - 1).join(' + ')} = ${minTotal - 9} 块` : `每个位置最多堆 min(列高, 行高) 层，共 ${maxTotal} 块`,
          `${askMin ? '最少' : '最多'}需要 ${ans} 块`,
        ],
      })
    }, ['projection', 'spatial']),

    tpl(1, 'cubes_add_ways', 2, '保持视图不变的添块位置数', '在已有正方体的正后方或正前方添块，不会改变前面视图', (ctx) => {
      let h, F, ways, tries = 0
      do {
        h = [[0, 0], [0, 0], [0, 0]]
        for (let x = 0; x < 3; x++) {
          h[x][0] = ctx.ri(1, 3)
          h[x][1] = ctx.ri(0, h[x][0])
        }
        F = frontView(h)
        ways = 0
        for (let x = 0; x < 3; x++) for (let y = 0; y < 2; y++) if (h[x][y] + 1 <= F[x]) ways++
        tries++
      } while ((ways < 1 || ways > 4) && tries < 100)
      const grid = []
      for (let z = 0; z < Math.max(...h.flat()); z++) {
        grid.push([0, 1].map((y) => [0, 1, 2].map((x) => (h[x][y] > z ? 1 : 0))))
      }
      return buildQ(ctx, {
        title: `如图是用小正方体搭成的几何体，再添 1 个小正方体（放在已有方块上或空位地面上），要求从前面看到的图形不变，一共有几种不同摆法？`,
        key: `${h.map((c) => c.join('')).join('')}:${ways}`,
        visual: { component: 'IsometricCubesSVG', props: { grid } },
        ...S([ways], { unitSuffix: '种' }),
        explanation: `从前面看各列最高为 ${F.join('、')} 层。只要新方块所在位置高度 +1 不超过该列前面最高层，就不改变前视图，共 ${ways} 个可选位置。`,
        steps: [`前面投影各列高 ${F.join('、')}`, '逐个检验可添位置：新高度不超过该列最高层', `共有 ${ways} 种摆法`],
      })
    }, ['projection', 'counting']),

    // ---------------- U2 因数与倍数 ----------------
    tpl(2, 'mult_235', 2, '2、3、5 倍数特征（填框组数）', '同时是 2 和 5 的倍数个位必为 0；是 3 的倍数各位数字之和能被 3 整除', (ctx) => {
      const a = ctx.ri(1, 9)
      const b = ctx.ri(1, 9)
      const knownSum = a + b
      const valid = []
      for (let d = 0; d <= 9; d++) if ((knownSum + d) % 3 === 0) valid.push(d)
      const askMax = ctx.rng() < 0.5
      const ans = askMax ? Math.max(...valid) : Math.min(...valid)
      return buildQ(ctx, {
        title: `四位数 ${a}${b}□0 同时是 2、3、5 的倍数，□ 里${askMax ? '最大' : '最小'}能填几？`,
        key: `${a}:${b}:${askMax ? 'max' : 'min'}`,
        ...S([ans]),
        explanation: `个位是 0 已满足 2 和 5 的倍数；各位数字和 ${a} + ${b} + □ = ${knownSum} + □ 要被 3 整除，□ 可为 ${valid.join('、')}，${askMax ? '最大' : '最小'}为 ${ans}。`,
        steps: ['个位是 0，自动满足 2 和 5 的倍数', `3 的倍数要求各位数字和被 3 整除：${knownSum} + □ ≡ 0 (mod 3)`, `□ 可填 ${valid.join('、')}，取${askMax ? '最大' : '最小'} ${ans}`],
      })
    }, ['divisibility']),

    tpl(2, 'prime_comp', 2, '质数、合数与哥德巴赫拆分', '1 既不是质数也不是合数；2 是唯一的偶质数', (ctx) => {
      const evens = []
      for (let N = 14; N <= 40; N += 2) {
        let best = null
        for (let p = 2; p <= N / 2; p++) {
          const q = N - p
          if (isPrime(p) && isPrime(q)) {
            if (!best || q - p < best[1] - best[0]) best = [p, q]
          }
        }
        if (best) evens.push({ N, best })
      }
      const item = ctx.pick(evens)
      const [p, q] = item.best
      const ci = C(`${p} + ${q}`, [`${p - 1} + ${q + 1}`, `${p} + ${q + 2}`, `2 + ${item.N - 2}`, `${Math.max(1, p - 2)} + ${q + 2}`].filter((x) => x !== `${p} + ${q}`), ctx.rng)
      return buildQ(ctx, {
        title: `把 ${item.N} 拆成两个最接近的质数之和，应该是哪一组？`,
        key: `${item.N}:${p}:${q}`,
        ...ci,
        explanation: `${p} 和 ${q} 都是质数，${p} + ${q} = ${item.N}，且两数差最小；其余选项中至少有一个不是质数。`,
        steps: [`列出和为 ${item.N} 的质数对`, '选择两数最接近的一组', `得到 ${p} + ${q} = ${item.N}`],
      })
    }, ['prime', 'goldbach']),

    tpl(2, 'parity_rule', 3, '奇偶性运算推理', '奇数±奇数=偶数，奇数±偶数=奇数，偶数×任何整数=偶数', (ctx) => {
      const form = ctx.pick(['odd_sum', 'split'])
      if (form === 'odd_sum') {
        const k = ctx.ri(3, 9) * 2 - 1
        const nums = Array.from({ length: k }, () => ctx.ri(1, 9) * 2 - 1)
        const sum = nums.reduce((a, b) => a + b, 0)
        const correct = '奇数'
        const ci = C(correct, ['偶数', '无法确定'], ctx.rng)
        return buildQ(ctx, {
          title: `${k} 个奇数相加：${nums.join(' + ')}，和是奇数还是偶数？`,
          key: `odd_sum:${k}:${nums.join(',')}`,
          ...ci,
          explanation: `奇数个奇数相加，和仍为奇数（实际和 ${sum} 是奇数）。`,
          steps: ['每两个奇数相加得偶数', `${k} 是奇数，两两配对后还多出 1 个奇数`, '偶数 + 奇数 = 奇数'],
        })
      }
      const teams = ctx.ri(2, 8) * 2
      const per = ctx.ri(3, 9) * 2 - 1
      const total = teams * per
      const ci = C('能正好分完', ['不能正好分完', '无法判断'], ctx.rng)
      return buildQ(ctx, {
        title: `把 ${total} 名同学平均分成 ${teams} 个小组（组数为偶数），每组 ${per} 人，能正好分完吗？`,
        key: `split:${teams}:${per}`,
        ...ci,
        explanation: `偶数 × 奇数 = 偶数，${teams} × ${per} = ${total}，恰好等于总人数，能正好分完。`,
        steps: [`计算总数：${teams} × ${per} = ${total}`, `${total} 与总人数相等，无剩余`, '能正好分完'],
      })
    }, ['parity', 'reasoning']),

    // ---------------- U3 长方体和正方体 ----------------
    tpl(3, 'edge_sum', 1, '长方体/正方体棱长总和（铁丝改折）', '长方体棱长和 = (长+宽+高)×4，改折成正方体后棱长和不变', (ctx) => {
      const s = ctx.ri(5, 12)
      const c = ctx.ri(2, s - 2)
      const b = ctx.ri(2, s - c - 1)
      const a = 3 * s - b - c
      const total = 4 * (a + b + c)
      return buildQ(ctx, {
        title: `用一根铁丝围成一个长 ${a} 厘米、宽 ${b} 厘米、高 ${c} 厘米的长方体框架。把这根铁丝改折成一个正方体框架，正方体的棱长是多少厘米？`,
        key: `${a}:${b}:${c}:${s}`,
        visual: { component: 'Solid3DSVG', props: { mode: 'cuboid', dims: { a, b, h: c } } },
        ...S([s], { unitSuffix: '厘米' }),
        explanation: `铁丝总长 = (${a} + ${b} + ${c}) × 4 = ${total} 厘米；正方体 12 条棱相等，棱长 = ${total} ÷ 12 = ${s} 厘米。`,
        steps: [`长方体棱长和 = (${a} + ${b} + ${c}) × 4 = ${total} 厘米`, `正方体棱长 = ${total} ÷ 12 = ${s} 厘米`],
      })
    }, ['solid', 'edge_sum']),

    tpl(3, 'surface_open', 2, '缺面长方体表面积（鱼缸/粉刷教室）', '先看清少了哪几个面：无盖减 1 个上面，通风管减 2 个底面', (ctx) => {
      const a = ctx.ri(6, 16)
      const b = ctx.ri(4, 12)
      const h = ctx.ri(4, 12)
      const isTank = ctx.rng() < 0.5
      const ans = isTank ? a * b + 2 * (a * h + b * h) : 2 * (a * h + b * h)
      return buildQ(ctx, {
        title: isTank
          ? `做一个无盖的长方体玻璃鱼缸，长 ${a} 分米、宽 ${b} 分米、高 ${h} 分米，至少需要多少平方分米玻璃？`
          : `做一节长方体通风管，横截面长 ${a} 分米、宽 ${b} 分米、长 ${h} 分米（两端开口），至少需要多少平方分米铁皮？`,
        key: `${isTank ? 'tank' : 'pipe'}:${a}:${b}:${h}`,
        visual: { component: 'Solid3DSVG', props: { mode: 'cuboid', dims: { a, b, h } } },
        ...S([ans], { unitSuffix: '平方分米' }),
        explanation: isTank
          ? `无盖鱼缸有 1 个底面 + 4 个侧面：${a}×${b} + 2×(${a}+${b})×${h} = ${ans} 平方分米。`
          : `通风管只有 4 个侧面：2×(${a}+${b})×${h} = ${ans} 平方分米。`,
        steps: isTank
          ? [`底面：${a} × ${b} = ${a * b}`, `四个侧面：2 × (${a} + ${b}) × ${h} = ${2 * (a + b) * h}`, `合计 ${ans} 平方分米`]
          : ['两端开口，只算四个侧面', `2 × (${a} + ${b}) × ${h} = ${ans} 平方分米`],
      })
    }, ['solid', 'surface_area']),

    tpl(3, 'volume_cap', 1, '体积、容积与单位进率', '体积相邻进率是 1000，1 升等于 1 立方分米，1 毫升等于 1 立方厘米', (ctx) => {
      const cases = [
        ['升', '毫升', 1000], ['立方分米', '立方厘米', 1000], ['立方米', '立方分米', 1000],
      ]
      const [big, small, rate] = ctx.pick(cases)
      const k = ctx.ri(2, 9)
      const toSmall = ctx.rng() < 0.5
      const ans = toSmall ? k * rate : k
      return buildQ(ctx, {
        title: toSmall ? `${k} ${big} = ( ? ) ${small}` : `${k * rate} ${small} = ( ? ) ${big}`,
        key: `${big}:${k}:${toSmall ? 's' : 'b'}`,
        ...S([ans], { unitSuffix: big }),
        explanation: `1 ${big} = ${rate} ${small}，所以答案是 ${ans} ${toSmall ? small : big}。`,
        steps: [`相邻体积（容积）单位进率为 ${rate}`, `${toSmall ? `${k} × ${rate}` : `${k * rate} ÷ ${rate}`} = ${ans}`],
      })
    }, ['unit_convert', 'volume']),

    tpl(3, 'cut_surface', 3, '切割/拼接长方体表面积变化', '切一刀多出 2 个截面，截成 n 段要切 (n-1) 刀，共增 2(n-1) 个面', (ctx) => {
      const a = ctx.ri(5, 14)
      const b = ctx.ri(4, 10)
      const h = ctx.ri(6, 18)
      const k = ctx.ri(2, 4)
      const cutArea = a * b
      const ans = 2 * (k - 1) * cutArea
      return buildQ(ctx, {
        title: `把一根长 ${h} 厘米、底面长 ${a} 厘米宽 ${b} 厘米的长方体木料，沿横截面截成 ${k} 段，表面积一共增加多少平方厘米？`,
        key: `${a}:${b}:${h}:${k}`,
        visual: { component: 'Solid3DSVG', props: { mode: 'cuboid_cut', dims: { a, b, h }, cutCount: k - 1 } },
        ...S([ans], { unitSuffix: '平方厘米' }),
        explanation: `截成 ${k} 段需切 ${k - 1} 刀，每刀多出 2 个 ${a}×${b} 的截面，增加 ${2 * (k - 1)} × ${cutArea} = ${ans} 平方厘米。`,
        steps: [`截面面积 = ${a} × ${b} = ${cutArea} 平方厘米`, `切刀数 = ${k} - 1 = ${k - 1} 刀`, `增加面积 = 2 × ${k - 1} × ${cutArea} = ${ans} 平方厘米`],
      })
    }, ['solid', 'surface_area']),

    tpl(3, 'water_displace', 3, '排水法求不规则物体体积', '浸没物体的体积 = 容器底面积 × 水面上升的高度', (ctx) => {
      const a = ctx.ri(10, 25)
      const b = ctx.ri(8, 20)
      const dh = ctx.rng() < 0.5 ? ctx.ri(2, 8) : formatNum(decDiv(ctx.ri(15, 85), 10, 1))
      const ans = formatNum(decMul(a * b, dh, 1))
      return buildQ(ctx, {
        title: `一个长方体水槽底面长 ${a} 厘米、宽 ${b} 厘米。把一块石头完全浸没在水中，水面上升了 ${dh} 厘米，这块石头的体积是多少立方厘米？`,
        key: `${a}:${b}:${dh}`,
        visual: { component: 'Solid3DSVG', props: { mode: 'cuboid', dims: { a, b, h: dh } } },
        ...S([ans], { keyboardType: 'decimal', matchMode: 'numeric', tolerance: 0.001, unitSuffix: '立方厘米' }),
        explanation: `底面积 = ${a} × ${b} = ${a * b} 平方厘米；石头体积 = ${a * b} × ${dh} = ${ans} 立方厘米。`,
        steps: [`水槽底面积 = ${a} × ${b} = ${a * b} 平方厘米`, `排水体积 = 底面积 × 上升高度 = ${a * b} × ${dh} = ${ans} 立方厘米`],
      })
    }, ['volume', 'displacement']),

    tpl(3, 'paint_cube', 3, '大正方体涂色切割（3/2/1/0 面涂色）', '3 面在顶点固定 8 块，2 面在棱上 12(n-2)，1 面在面上 6(n-2)²，0 面在内部 (n-2)³', (ctx) => {
      const n = ctx.ri(3, 6)
      const t = ctx.ri(0, 3)
      const ans = [8, 12 * (n - 2), 6 * (n - 2) ** 2, (n - 2) ** 3][t]
      const desc = ['三面涂色', '两面涂色', '一面涂色', '没有涂色'][t]
      const formula = ['8（顶点）', `12 × (${n} - 2)`, `6 × (${n} - 2)²`, `(${n} - 2)³`][t]
      return buildQ(ctx, {
        title: `把棱长 ${n} 厘米的大正方体表面涂满红色，再切成棱长 1 厘米的小正方体，${desc}的小正方体有多少块？`,
        key: `${n}:${t}`,
        visual: { component: 'Solid3DSVG', props: { mode: 'cuboid', dims: { a: n, b: n, h: n } } },
        ...S([ans], { unitSuffix: '块' }),
        explanation: `${desc}的小正方体位于${['8 个顶点', '12 条棱（去两端）', '6 个面（去边缘）', '内部'][t]}，数量 = ${formula} = ${ans} 块。`,
        steps: [`大正方体共切成 ${n}³ = ${n ** 3} 块`, `${desc}对应公式 ${formula}`, `计算得 ${ans} 块`],
      })
    }, ['solid', 'painted_cube']),

    // ---------------- U4 分数的意义和性质 ----------------
    tpl(4, 'frac_meaning', 2, '分数意义（具体量 vs 分率）', '问“占几分之几”用 1÷段数；问“每段长几米”用总长÷段数', (ctx) => {
      const n = ctx.ri(3, 9)
      const L = ctx.ri(2, 12) * n
      const askRatio = ctx.rng() < 0.5
      if (askRatio) {
        return buildQ(ctx, {
          title: `把一根长 ${L} 米的绳子平均分成 ${n} 段，每段占全长的几分之几？`,
          key: `ratio:${L}:${n}`,
          visual: { component: 'FractionVisualSVG', props: { mode: 'bar', num: 1, den: n, label: '每段' } },
          ...fracSlots(1, n),
          explanation: `求分率不带单位：1 ÷ ${n} = 1/${n}，与绳子总长 ${L} 米无关。`,
          steps: ['“占全长的几分之几”表示分率，不带单位', `1 ÷ ${n} = 1/${n}`],
        })
      }
      return buildQ(ctx, {
        title: `把一根长 ${L} 米的绳子平均分成 ${n} 段，每段长多少米？`,
        key: `len:${L}:${n}`,
        visual: { component: 'FractionVisualSVG', props: { mode: 'bar', num: 1, den: n, label: '每段' } },
        ...fracSlots(L, n, { unitSuffix: '米' }),
        explanation: `求具体长度带单位：${L} ÷ ${n} = ${L / n} 米（化为最简分数）。`,
        steps: [`总长 ÷ 段数：${L} ÷ ${n}`, `约分得 ${formatNum(L / n)} 米`],
      })
    }, ['fraction', 'ratio_vs_quantity']),

    tpl(4, 'proper_improper', 1, '真分数、假分数与带分数互化', '假分数化带分数：分子除以分母，商是整数，余数是新分子', (ctx) => {
      const q = ctx.ri(1, 5)
      const d = ctx.ri(3, 9)
      const r = ctx.ri(1, d - 1)
      const num = q * d + r
      const toImproper = ctx.rng() < 0.5
      if (toImproper) {
        return buildQ(ctx, {
          title: `把带分数 ${q} 又 ${r}/${d} 化成假分数，分子是多少？`,
          key: `imp:${q}:${r}:${d}`,
          visual: { component: 'FractionVisualSVG', props: { mode: 'pie', num, den: d } },
          ...S([num]),
          explanation: `分子 = 整数部分 × 分母 + 分子 = ${q} × ${d} + ${r} = ${num}。`,
          steps: [`${q} × ${d} = ${q * d}`, `${q * d} + ${r} = ${num}`],
        })
      }
      return buildQ(ctx, {
        title: `把假分数 ${num}/${d} 化成带分数，整数部分是多少？`,
        key: `mix:${q}:${r}:${d}`,
        visual: { component: 'FractionVisualSVG', props: { mode: 'pie', num, den: d } },
        ...S([q]),
        explanation: `${num} ÷ ${d} = ${q} …… ${r}，所以 ${num}/${d} = ${q} 又 ${r}/${d}，整数部分是 ${q}。`,
        steps: [`${num} ÷ ${d} = ${q} 余 ${r}`, `整数部分为 ${q}，新分子为 ${r}，分母仍是 ${d}`],
      })
    }, ['fraction', 'conversion']),

    tpl(4, 'gcd_tile', 2, '最大公因数应用（裁最大正方形/分礼包）', '裁最大正方形无剩余，边长就是长和宽的最大公因数', (ctx) => {
      const g = ctx.ri(4, 12)
      const ps = ctx.shuffle([2, 3, 4, 5, 7]).slice(0, 2)
      const [p, q] = ps
      const A = g * p, B = g * q
      const askSide = ctx.rng() < 0.5
      const ans = askSide ? g : p * q
      return buildQ(ctx, {
        title: `把一张长 ${A} 厘米、宽 ${B} 厘米的长方形纸裁成同样大的正方形且没有剩余，${askSide ? '正方形的边长最大是多少厘米' : '最少能裁成多少块正方形'}？`,
        key: `${g}:${p}:${q}:${askSide ? 'g' : 'cnt'}`,
        visual: { component: 'Geometry2DSVG', props: { mode: 'rect_dim', params: { a: A, b: B, labelA: `${A}厘米`, labelB: `${B}厘米` } } },
        ...S([ans], { unitSuffix: askSide ? '厘米' : '块' }),
        explanation: `gcd(${A}, ${B}) = ${g}，所以最大正方形边长 ${g} 厘米，可裁 ${p} × ${q} = ${p * q} 块。`,
        steps: [`求最大公因数：gcd(${A}, ${B}) = ${g}`, `最大边长 ${g} 厘米；长边可裁 ${A} ÷ ${g} = ${p} 块，宽边可裁 ${B} ÷ ${g} = ${q} 块`, `${askSide ? `边长为 ${g} 厘米` : `共 ${p} × ${q} = ${p * q} 块`}`],
      })
    }, ['gcd', 'word_problem']),

    tpl(4, 'lcm_meet', 2, '最小公倍数应用（同时发车）', '求“下一次同时发生”，求最小公倍数', (ctx) => {
      let a, b, L
      let tries = 0
      do {
        a = ctx.ri(4, 15); b = ctx.ri(4, 15)
        L = lcm(a, b)
        tries++
      } while ((L > 90 || a === b) && tries < 80)
      if (L > 90) { a = 4; b = 6; L = 12 }
      return buildQ(ctx, {
        title: `1 路公交每 ${a} 分钟发一班，2 路公交每 ${b} 分钟发一班。两路车同时发车后，至少再过多少分钟又同时发车？`,
        key: `${a}:${b}:${L}`,
        ...S([L], { unitSuffix: '分钟' }),
        explanation: `求 ${a} 和 ${b} 的最小公倍数：lcm(${a}, ${b}) = ${L}，所以至少再过 ${L} 分钟。`,
        steps: [`分解质因数或用短除法求 ${a}、${b} 的最小公倍数`, `lcm(${a}, ${b}) = ${L}（分钟）`],
      })
    }, ['lcm', 'word_problem']),

    tpl(4, 'reduce_frac', 2, '约分与分数基本性质填空', '分子分母同时乘或除以相同的非零数，分数大小不变', (ctx) => {
      let p, q, k
      do {
        p = ctx.ri(1, 9); q = ctx.ri(p + 1, 12); k = ctx.ri(2, 6)
      } while (gcd(p, q) !== 1)
      const form = ctx.rng() < 0.5
      if (form === 'reduce') {
        return buildQ(ctx, {
          title: `把分数 ${p * k}/${q * k} 约成最简分数，分子是多少？`,
          key: `red:${p}:${q}:${k}`,
          visual: { component: 'FractionVisualSVG', props: { mode: 'pie', num: p * k, den: q * k } },
          ...S([p]),
          explanation: `分子分母的最大公因数是 ${k}，同时除以 ${k} 得 ${p}/${q}，分子是 ${p}。`,
          steps: [`gcd(${p * k}, ${q * k}) = ${k}`, `约分：${p * k} ÷ ${k} = ${p}，${q * k} ÷ ${k} = ${q}`],
        })
      }
      const add = q * (k - 1)
      return buildQ(ctx, {
        title: `把分数 ${p}/${q} 的分子乘 ${k}，要使分数大小不变，分母应加上多少？`,
        key: `prop:${p}:${q}:${k}`,
        visual: { component: 'FractionVisualSVG', props: { mode: 'pie', num: p, den: q } },
        ...S([add]),
        explanation: `分子乘 ${k}，分母也应乘 ${k} 变成 ${q * k}，相当于加上 ${q * k} - ${q} = ${add}。`,
        steps: [`分母应变为 ${q} × ${k} = ${q * k}`, `增加量为 ${q * k} - ${q} = ${add}`],
      })
    }, ['fraction', 'simplify']),

    tpl(4, 'frac_dec', 2, '分数与小数互化（能化有限小数判定）', '最简分数的分母只含质因数 2 和 5，就能化成有限小数', (ctx) => {
      const finitePool = [
        { n: 1, d: 4 }, { n: 3, d: 5 }, { n: 5, d: 8 }, { n: 7, d: 20 }, { n: 9, d: 25 }, { n: 3, d: 2 },
      ]
      const infPool = [
        { n: 1, d: 3 }, { n: 2, d: 7 }, { n: 5, d: 6 }, { n: 4, d: 9 }, { n: 3, d: 11 }, { n: 5, d: 12 },
      ]
      const askFinite = ctx.rng() < 0.5
      const target = ctx.pick(askFinite ? finitePool : infPool)
      const other = ctx.shuffle((askFinite ? infPool : finitePool)).slice(0, 3)
      const label = (f) => `${f.n}/${f.d}`
      const ci = C(label(target), other.map(label), ctx.rng)
      return buildQ(ctx, {
        title: askFinite ? '下面哪个最简分数能化成有限小数？' : '下面哪个最简分数不能化成有限小数？',
        key: `${askFinite ? 'fin' : 'inf'}:${label(target)}:${other.map(label).join(',')}`,
        ...ci,
        explanation: `${label(target)} 的分母 ${target.d} ${askFinite ? '只含质因数 2 和 5，能化成有限小数' : '含有 2、5 以外的质因数，不能化成有限小数'}。`,
        steps: ['先把分数化为最简分数', '检查分母的质因数是否只含 2 和 5', `结论：${label(target)}`],
      })
    }, ['fraction', 'decimal']),

    // ---------------- U5 图形的运动（三） ----------------
    tpl(5, 'rotate_angle', 1, '图形旋转三要素与钟面指针旋转', '钟面一大格是 30°，描述旋转要说清“中心点、方向、角度”', (ctx) => {
      const a = ctx.ri(1, 12)
      let b = ctx.ri(1, 12)
      while (b === a) b = ctx.ri(1, 12)
      const angle = ((b - a + 12) % 12) * 30
      return buildQ(ctx, {
        title: `钟面上分针从数字 ${a} 顺时针旋转到数字 ${b}，旋转了多少度？`,
        key: `${a}:${b}`,
        visual: { component: 'ClockSVG', props: { hour: a, minute: 0 } },
        ...S([angle], { unitSuffix: '°' }),
        explanation: `从 ${a} 顺时针到 ${b} 走了 ${angle / 30} 大格，每大格 30°，共 ${angle / 30} × 30° = ${angle}°。`,
        steps: [`钟面 12 大格共 360°，每大格 30°`, `顺时针走了 ${angle / 30} 大格`, `旋转角 = ${angle / 30} × 30° = ${angle}°`],
      })
    }, ['rotation', 'clock']),

    tpl(5, 'grid_rotate', 2, '格点图形绕顶点旋转 90° 后位置', '固定旋转中心，先把两条直角边各转 90°，再连第三边', (ctx) => {
      const cw = ctx.rng() < 0.5
      const cx = ctx.ri(4, 5)
      const cy = ctx.ri(4, 5)
      const l1 = ctx.ri(2, 3)
      const l2 = ctx.ri(2, 3)
      const correct = cw ? '左下方' : '右上方'
      const ci = C(correct, ['左下方', '右上方', '右下方', '左上方'].filter((x) => x !== correct), ctx.rng)
      const original = [[cx, cy], [cx + l1, cy], [cx, cy + l2]]
      const target = cw
        ? [[cx, cy], [cx, cy + l1], [cx - l2, cy]]
        : [[cx, cy], [cx, cy - l1], [cx + l2, cy]]
      return buildQ(ctx, {
        title: `格点直角三角形（两条直角边分别长 ${l1} 格、${l2} 格）绕点 O ${cw ? '顺' : '逆'}时针旋转 90° 后，落在点 O 的哪个方向区域？`,
        key: `${cw ? 'cw' : 'ccw'}:${cx}:${cy}:${l1}:${l2}:${correct}`,
        visual: { component: 'HundredGridSVG', props: { mode: 'grid_rotate', rows: 9, cols: 10, center: [cx, cy], shapes: [{ points: original, dashed: false }, { points: target, dashed: true }] } },
        ...ci,
        explanation: `原图两条直角边分别向右 ${l1} 格、向下 ${l2} 格；${cw ? '顺时针' : '逆时针'}旋转 90° 后落在「${correct}」。`,
        steps: [`以 O 为旋转中心，两条直角边各旋转 90°`, `连接新端点得到旋转后的三角形`, `它位于 O 的「${correct}」`],
      })
    }, ['rotation', 'grid']),

    // ---------------- U6 分数的加法和减法 ----------------
    tpl(6, 'frac_add_sub', 1, '异分母分数加减（结果化最简分数）', '先通分化成同分母分数，再把分子相加减，结果约成最简分数', (ctx) => {
      const pairs = [[2, 3], [2, 4], [3, 4], [3, 6], [4, 6], [4, 8], [5, 10], [6, 9], [4, 12], [6, 8]]
      const [d1, d2] = ctx.pick(pairs)
      const L = lcm(d1, d2)
      const a1 = ctx.ri(1, d1 - 1)
      const a2 = ctx.ri(1, d2 - 1)
      const isAdd = ctx.rng() < 0.7
      const n = isAdd ? a1 * (L / d1) + a2 * (L / d2) : Math.abs(a1 * (L / d1) - a2 * (L / d2))
      const op = isAdd ? '+' : '-'
      if (n === 0) {
        return buildQ(ctx, {
          title: `计算：${a2}/${d2} + ${a1}/${d1} = ?（结果写成最简分数，分子与分母分别填写）`,
          key: `zero:${d1}:${d2}:${a1}:${a2}`,
          visual: { component: 'FractionVisualSVG', props: { mode: 'bar', parts: [{ num: a1, den: d1, label: '第一项' }, { num: a2, den: d2, label: '第二项' }] } },
          ...fracSlots(0, 1),
          explanation: '两个分数相等，差为 0，写成 0/1。',
          steps: ['通分后分子相同，相减为 0', '结果记作 0/1'],
        })
      }
      return buildQ(ctx, {
        title: `计算：${a1}/${d1} ${op} ${a2}/${d2} = ?（结果化为最简分数，分子与分母分别填写）`,
        key: `${op}:${d1}:${d2}:${a1}:${a2}`,
        visual: { component: 'FractionVisualSVG', props: { mode: 'bar', parts: [{ num: a1, den: d1, label: '第一项' }, { num: a2, den: d2, label: '第二项' }] } },
        ...fracSlots(n, L),
        explanation: `通分到公分母 ${L}：${a1 * (L / d1)}/${L} ${op} ${a2 * (L / d2)}/${L} = ${n}/${L}，约分后得 ${simplifyFrac(n, L).n}/${simplifyFrac(n, L).d}。`,
        steps: [`公分母为 lcm(${d1}, ${d2}) = ${L}`, `通分：${a1 * (L / d1)}/${L} ${op} ${a2 * (L / d2)}/${L} = ${n}/${L}`, `约成最简分数 ${simplifyFrac(n, L).n}/${simplifyFrac(n, L).d}`],
      })
    }, ['fraction', 'add_sub']),

    tpl(6, 'frac_shortcut', 2, '分数加减混合简算（同分母凑整）', '先把同分母的分数凑在一起相加减，化繁为简', (ctx) => {
      const m = ctx.ri(5, 12)
      const a = ctx.ri(1, m - 2)
      const b = ctx.ri(1, m - 1)
      const n = m + b
      const f = simplifyFrac(n, m)
      return buildQ(ctx, {
        title: `简便计算：${a}/${m} + ${b}/${m} + ${m - a}/${m} = ?（结果写成最简分数）`,
        key: `${m}:${a}:${b}`,
        ...fracSlots(n, m),
        explanation: `先把同分母的 ${a}/${m} 与 ${m - a}/${m} 相加得 ${m}/${m} = 1，再加 ${b}/${m}，得 ${f.n}/${f.d}。`,
        steps: [`${a}/${m} + ${m - a}/${m} = ${m}/${m} = 1`, `1 + ${b}/${m} = ${n}/${m}`, `约分为 ${f.n}/${f.d}`],
      })
    }, ['fraction', 'simplify']),

    tpl(6, 'drink_milk', 3, '喝果汁/喝牛奶加水问题（经典冲A）', '抓不变量：中途没加果汁，最后喝完纯果汁就是 1 杯；喝的水等于每次加进去的水之和', (ctx) => {
      const a = ctx.ri(2, 5)
      let b = ctx.ri(2, 5)
      while (b === a) b = ctx.ri(2, 5)
      const waterN = a + b
      const waterD = a * b
      const f = simplifyFrac(waterN, waterD)
      return buildQ(ctx, {
        title: `一杯纯果汁，先喝 1/${a} 杯后加满水，再喝 1/${b} 杯后又加满水，最后把整杯全喝完。一共喝了多少杯水？（写成最简分数）`,
        key: `${a}:${b}`,
        visual: { component: 'FractionVisualSVG', props: { mode: 'cup_steps', totalCups: 3, filledRatio: [1, decDiv(1, a, 4), decDiv(1, b, 4)], cupLabels: ['纯果汁', `加 1/${a} 杯水`, `加 1/${b} 杯水`] } },
        ...fracSlots(waterN, waterD, { unitSuffix: '杯' }),
        explanation: `中途只加水不加果汁，所以喝的水等于加进去的水：1/${a} + 1/${b} = ${waterN}/${waterD} = ${f.n}/${f.d} 杯（纯果汁共喝 1 杯）。`,
        steps: [`第一次加水 1/${a} 杯，第二次加水 1/${b} 杯`, `加水量之和 = 1/${a} + 1/${b} = ${waterN}/${waterD} = ${f.n}/${f.d} 杯`, '最后全部喝完，喝的水就是加进去的水'],
      })
    }, ['fraction', 'invariant']),

    // ---------------- U7 折线统计图 ----------------
    tpl(7, 'line_single', 1, '单式折线统计图读数与增幅最大判断', '折线越陡峭变化越快，越平缓变化越慢', (ctx) => {
      let vals, diffs, maxDiff
      let tries = 0
      do {
        vals = [ctx.ri(10, 30)]
        for (let i = 0; i < 5; i++) vals.push(Math.max(5, Math.min(60, vals[i] + ctx.pick([-12, -8, -4, 3, 6, 10, 14]))))
        diffs = vals.slice(1).map((v, i) => Math.abs(v - vals[i]))
        maxDiff = Math.max(...diffs)
        tries++
      } while (diffs.filter((d) => d === maxDiff).length !== 1 && tries < 100)
      const categories = ['1时', '2时', '3时', '4时', '5时', '6时']
      const idx = diffs.indexOf(maxDiff)
      const correct = `${categories[idx]}~${categories[idx + 1]}`
      const decoys = categories.slice(0, 5).map((_, i) => `${categories[i]}~${categories[i + 1]}`).filter((x) => x !== correct)
      const ci = C(correct, decoys, ctx.rng)
      return buildQ(ctx, {
        title: '观察折线统计图，哪一段时间变化最快（升幅或降幅最大）？',
        key: `${vals.join(',')}:${correct}`,
        visual: { component: 'DataChartSVG', props: { mode: 'line_chart', title: '气温变化', categories, series: [{ name: '气温', values: vals }], unit: '℃' } },
        ...ci,
        explanation: `各段变化量为 ${diffs.join('、')}，最大是 ${maxDiff}，对应「${correct}」，折线最陡。`,
        steps: ['逐段读出相邻两个时间点的差值', `最大差值为 ${maxDiff}`, `对应「${correct}」`],
      })
    }, ['statistics', 'line_chart']),

    tpl(7, 'line_double', 2, '复式折线统计图双曲线对比', '先看图例区分实虚线/颜色，再比同一横坐标上两点的竖直距离', (ctx) => {
      const categories = ['第1周', '第2周', '第3周', '第4周', '第5周', '第6周']
      const a = categories.map(() => ctx.ri(10, 40))
      const b = categories.map(() => ctx.ri(10, 40))
      const idx = ctx.ri(0, 5)
      const ans = Math.abs(a[idx] - b[idx])
      return buildQ(ctx, {
        title: `复式折线统计图中，${categories[idx]} 两组数据相差多少？`,
        key: `${a.join(',')}|${b.join(',')}:${idx}`,
        visual: { component: 'DataChartSVG', props: { mode: 'line_chart', title: '两组跳绳成绩', categories, series: [{ name: '甲组', values: a }, { name: '乙组', values: b }] } },
        ...S([ans]),
        explanation: `${categories[idx]} 甲组 ${a[idx]}、乙组 ${b[idx]}，相差 ${ans}。`,
        steps: [`找到横坐标「${categories[idx]}」`, `读数：${a[idx]} 与 ${b[idx]}`, `差值 = ${ans}`],
      })
    }, ['statistics', 'line_chart']),

    // ---------------- U8 找次品 ----------------
    tpl(8, 'defective_min', 2, '找次品（天平至少称几次保证找出）', '尽量平均分成 3 份：2~3 个称 1 次，4~9 个称 2 次，10~27 个称 3 次，28~81 个称 4 次', (ctx) => {
      const N = ctx.ri(4, 81)
      let k = 0
      while (3 ** k < N) k++
      return buildQ(ctx, {
        title: `有 ${N} 个外观完全相同的零件，其中 1 个是次品（已知偏轻）。用天平至少称几次，就能保证找出这个次品？`,
        key: `${N}:${k}`,
        ...S([k], { unitSuffix: '次' }),
        explanation: `每次尽量平均分成 3 份，${3 ** (k - 1)} < ${N} ≤ ${3 ** k}，所以至少称 ${k} 次能保证找出次品。`,
        steps: ['天平称量每次可把范围缩小到约 1/3', `3 的幂：3^${k - 1} = ${3 ** (k - 1)} < ${N} ≤ ${3 ** k} = 3^${k}`, `至少需要 ${k} 次`],
      })
    }, ['balance', 'logic']),

    tpl(8, 'defective_split', 3, '找次品最优第一次分法', '分成 3 份，不能均分时使多的一份与少的一份只相差 1', (ctx) => {
      const N = ctx.pick([7, 8, 10, 11, 13, 14, 17, 20])
      const q = Math.floor(N / 3)
      const r = N % 3
      const triple = r === 0 ? [q, q, q] : r === 1 ? [q, q, q + 1] : [q, q + 1, q + 1]
      const best = triple.slice().sort((a, b) => a - b).join('、')
      const all = []
      for (let a = 1; a < N - 2; a++) {
        for (let b = a; b < N - a; b++) {
          const c = N - a - b
          if (c >= b) all.push([a, b, c].join('、'))
        }
      }
      const decoyPool = ctx.shuffle(all.filter((s) => {
        const p = s.split('、').map(Number)
        return p[2] - p[0] > 1
      })).slice(0, 3)
      const ci = C(best, decoyPool, ctx.rng)
      return buildQ(ctx, {
        title: `要从 ${N} 个零件中用天平找出 1 个偏轻的次品，第一次分成 3 堆，最优的分法是哪一种？`,
        key: `${N}:${best}`,
        ...ci,
        explanation: `应尽量平均分成 3 份，${best} 的最大与最小堆只相差 ${triple[triple.length - 1] - triple[0]}，保证最坏情形下称量次数最少。`,
        steps: [`${N} ÷ 3 = ${q} …… ${r}`, `尽量均分，得到 ${best}`, '三堆数量差不超过 1，最优'],
      })
    }, ['balance', 'optimization']),
  ],
}

function frontView(h) { return h.map((col) => Math.max(...col)) }
