// 五～六年级学期题库配置
export const HIGH_GRADE_CONFIGS = {
  g5_s1: {
    label: '五年级上',
    units: [
      { id: 'g5_s1_u1', unit: 1, icon: '🔸', title: '小数乘除法', desc: '小数点定位与精确计算' },
      { id: 'g5_s1_u2', unit: 2, icon: '📍', title: '位置与数对', desc: '（列，行）表示位置' },
      { id: 'g5_s1_u3', unit: 3, icon: '✖️', title: '简易方程', desc: '解一元一次方程' },
      { id: 'g5_s1_u4', unit: 4, icon: '⏢', title: '多边形的面积', desc: '三角形、平行四边形、梯形' },
      { id: 'g5_s1_u5', unit: 5, icon: '🌳', title: '植树问题', desc: '两端都栽 / 锯木头' },
    ],
    gens: {
      1: [
        (rng) => {
          const a = ri(2, 9, rng)
          const b = ri(2, 8, rng)
          const ans = Number(((a * b) / 10).toFixed(1))
          return makeSlotQ({ termId: 'g5_s1', unit: 1, type: 'dec_mul', title: `算一算：${(a / 10).toFixed(1)} × ${b} = ?`, ans, keyboardType: 'decimal', explanation: `先按整数算 ${a} × ${b} = ${a * b}，因数有 1 位小数，得 ${ans}。` })
        },
      ],
      2: [
        (rng) => {
          const col = ri(1, 6, rng)
          const row = ri(1, 6, rng)
          return makeChoiceQ({
            termId: 'g5_s1', unit: 2, type: 'pair_pos',
            title: `小明坐在第 ${col} 列第 ${row} 行，用数对怎么表示？`,
            options: [`(${col}, ${row})`, `(${row}, ${col})`, `(${col + 1}, ${row})`, `(${col}, ${row + 1})`],
            correct: `(${col}, ${row})`,
            explanation: `数对规定“先列后行”，写作 (${col}, ${row})。`,
          })
        },
      ],
      3: [
        (rng) => {
          const k = ri(2, 6, rng)
          const x = ri(3, 12, rng)
          const b = ri(2, 15, rng)
          return makeSlotQ({ termId: 'g5_s1', unit: 3, type: 'eq', title: `解方程：${k}x + ${b} = ${k * x + b}，x = ?`, ans: x, explanation: `${k}x = ${k * x}，所以 x = ${x}。` })
        },
        (rng) => {
          const k = ri(2, 5, rng)
          const x = ri(4, 14, rng)
          const b = ri(2, 10, rng)
          return makeSlotQ({ termId: 'g5_s1', unit: 3, type: 'eq_sub', title: `解方程：${k}x − ${b} = ${k * x - b}，x = ?`, ans: x, explanation: `${k}x = ${k * x}，所以 x = ${x}。` })
        },
      ],
      4: [
        (rng) => {
          const base = ri(4, 14, rng) * 2
          const h = ri(3, 10, rng)
          return makeSlotQ({ termId: 'g5_s1', unit: 4, type: 'tri_area', title: `一个三角形底是 ${base} 厘米、高是 ${h} 厘米，面积是多少平方厘米？`, ans: (base * h) / 2, unitSuffix: 'c㎡', explanation: `三角形面积 = 底 × 高 ÷ 2 = ${(base * h) / 2}。` })
        },
        (rng) => {
          const top = ri(3, 8, rng)
          const bot = top + ri(2, 6, rng)
          const h = ri(2, 5, rng) * 2
          return makeSlotQ({ termId: 'g5_s1', unit: 4, type: 'trap_area', title: `一个梯形上底 ${top}cm、下底 ${bot}cm、高 ${h}cm，面积是多少 cm²？`, ans: ((top + bot) * h) / 2, unitSuffix: 'c㎡', explanation: `梯形面积 = (上底 + 下底) × 高 ÷ 2 = (${top}+${bot})×${h}÷2 = ${((top + bot) * h) / 2}。` })
        },
      ],
      5: [
        (rng) => {
          const gap = pk([5, 10, 20], rng)
          const segs = ri(4, 10, rng)
          return makeSlotQ({ termId: 'g5_s1', unit: 5, type: 'tree', title: `在长 ${gap * segs} 米的路一侧每隔 ${gap} 米栽 1 棵树（两端都栽），共栽多少棵？`, ans: segs + 1, unitSuffix: '棵', explanation: `间隔数 = ${segs}，两端都栽：棵数 = ${segs} + 1 = ${segs + 1}。` })
        },
        (rng) => {
          const segs = ri(3, 7, rng)
          return makeSlotQ({ termId: 'g5_s1', unit: 5, type: 'saw', title: `把一根木头锯成 ${segs} 段，一共需要锯几次？`, ans: segs - 1, unitSuffix: '次', explanation: `锯木头次数 = 段数 − 1 = ${segs - 1}（次）。` })
        },
      ],
    },
  },

  // ---------------- 五年级下册 ----------------
  g5_s2: {
    label: '五年级下',
    units: [
      { id: 'g5_s2_u1', unit: 1, icon: '🔢', title: '因数与倍数', desc: '最大公因数与最小公倍数' },
      { id: 'g5_s2_u2', unit: 2, icon: '🧊', title: '长方体和正方体', desc: '体积与表面积计算' },
      { id: 'g5_s2_u3', unit: 3, icon: '🍰', title: '分数的意义与性质', desc: '约分与分数小数互化' },
      { id: 'g5_s2_u4', unit: 4, icon: '⚖️', title: '找次品', desc: '天平称量最优策略' },
    ],
    gens: {
      1: [
        (rng) => {
          const pair = pk([[6, 9], [8, 12], [12, 18], [4, 6], [10, 15]], rng)
          return makeSlotQ({ termId: 'g5_s2', unit: 1, type: 'gcd', title: `${pair[0]} 和 ${pair[1]} 的最大公因数是（  ）`, ans: gcd(pair[0], pair[1]), explanation: `最大公因数是 ${gcd(pair[0], pair[1])}。` })
        },
        (rng) => {
          const pair = pk([[4, 6], [6, 8], [6, 9], [3, 5], [8, 12]], rng)
          return makeSlotQ({ termId: 'g5_s2', unit: 1, type: 'lcm', title: `${pair[0]} 和 ${pair[1]} 的最小公倍数是（  ）`, ans: lcm(pair[0], pair[1]), explanation: `最小公倍数是 ${lcm(pair[0], pair[1])}。` })
        },
      ],
      2: [
        (rng) => {
          const a = ri(2, 6, rng)
          return makeSlotQ({ termId: 'g5_s2', unit: 2, type: 'cube_vol', title: `正方体棱长是 ${a} 厘米，体积是多少立方厘米？`, ans: a * a * a, unitSuffix: 'cm³', explanation: `体积 = ${a} × ${a} × ${a} = ${a * a * a}。` })
        },
        (rng) => {
          const a = ri(2, 5, rng)
          return makeSlotQ({ termId: 'g5_s2', unit: 2, type: 'cube_sa', title: `正方体棱长是 ${a} 厘米，表面积是多少平方厘米？`, ans: 6 * a * a, unitSuffix: 'cm²', explanation: `表面积 = 6 × 棱长² = 6 × ${a * a} = ${6 * a * a}。` })
        },
      ],
      3: [
        (rng) => {
          const q = pk([
            { t: '把分数 6/8 约成最简分数是？', o: ['3/4', '2/3', '6/4', '1/2'], a: '3/4', e: '分子分母同时除以 2，得 3/4。' },
            { t: '分数 1/4 化成小数是多少？', o: ['0.25', '0.4', '0.5', '0.2'], a: '0.25', e: '1 ÷ 4 = 0.25。' },
            { t: '分数 3/5 化成小数是多少？', o: ['0.6', '0.5', '0.3', '0.75'], a: '0.6', e: '3 ÷ 5 = 0.6。' },
          ], rng)
          return makeChoiceQ({ termId: 'g5_s2', unit: 3, type: 'frac_simp', title: q.t, options: q.o, correct: q.a, explanation: q.e })
        },
      ],
      4: [
        (rng) => {
          const q = pk([
            { t: '有 3 袋饼干（1 袋偏轻），天平至少称几次保证找出？', o: ['1 次', '2 次', '3 次', '4 次'], a: '1 次', e: '两端各放 1 袋即可确定。' },
            { t: '有 9 个零件（1 个较重），天平至少称几次保证找出？', o: ['2 次', '3 次', '4 次', '1 次'], a: '2 次', e: '分成 (3, 3, 3) 三组，最多 2 次保证找出。' },
            { t: '有 27 个小球（1 个较轻），天平至少称几次保证找出？', o: ['3 次', '4 次', '5 次', '2 次'], a: '3 次', e: '3³ = 27，每次三等分，至少 3 次。' },
          ], rng)
          return makeChoiceQ({ termId: 'g5_s2', unit: 4, type: 'defective', title: q.t, options: q.o, correct: q.a, explanation: q.e })
        },
      ],
    },
  },

  // ---------------- 六年级上册 ----------------
  g6_s1: {
    label: '六年级上',
    units: [
      { id: 'g6_s1_u1', unit: 1, icon: '✖️', title: '分数乘除法', desc: '求一个数的几分之几与倒数' },
      { id: 'g6_s1_u2', unit: 2, icon: '⭕', title: '圆的周长与面积', desc: 'C = 2πr，S = πr²' },
      { id: 'g6_s1_u3', unit: 3, icon: '💯', title: '百分数（一）', desc: '百分率与实际应用' },
      { id: 'g6_s1_u4', unit: 4, icon: '🔷', title: '数与形', desc: '连续奇数和与平方数' },
    ],
    gens: {
      1: [
        (rng) => {
          const d = pk([2, 3, 4, 5], rng)
          const n = ri(1, d - 1, rng)
          const base = d * ri(3, 12, rng)
          return makeSlotQ({ termId: 'g6_s1', unit: 1, type: 'frac_of', title: `${base} 的 ${n}/${d} 是多少？`, ans: (base / d) * n, explanation: `${base} ÷ ${d} × ${n} = ${(base / d) * n}。` })
        },
        (rng) => {
          const a = pk([2, 3, 4, 5, 7], rng)
          return makeChoiceQ({ termId: 'g6_s1', unit: 1, type: 'recip', title: `分数 ${a}/3 的倒数是？`, options: [`3/${a}`, `${a}/3`, `1/${a}`, '1'], correct: `3/${a}`, explanation: `乘积为 1 的两个数互为倒数。` })
        },
      ],
      2: [
        (rng) => {
          const r = ri(1, 5, rng)
          const c = Number((2 * 3.14 * r).toFixed(2))
          return makeSlotQ({ termId: 'g6_s1', unit: 2, type: 'circle_c', title: `圆的半径是 ${r} 厘米（π取3.14），周长是多少厘米？`, ans: c, keyboardType: 'decimal', unitSuffix: '厘米', explanation: `C = 2πr = 2 × 3.14 × ${r} = ${c}。` })
        },
        (rng) => {
          const r = ri(1, 5, rng)
          const s = Number((3.14 * r * r).toFixed(2))
          return makeSlotQ({ termId: 'g6_s1', unit: 2, type: 'circle_s', title: `圆的半径是 ${r} 厘米（π取3.14），面积是多少平方厘米？`, ans: s, keyboardType: 'decimal', unitSuffix: 'c㎡', explanation: `S = πr² = 3.14 × ${r * r} = ${s}。` })
        },
      ],
      3: [
        (rng) => {
          const pct = pk([20, 25, 40, 50, 75, 80], rng)
          const base = pk([40, 60, 80, 100, 200], rng)
          return makeSlotQ({ termId: 'g6_s1', unit: 3, type: 'pct', title: `${base} 的 ${pct}% 是多少？`, ans: (base * pct) / 100, explanation: `${base} × ${pct / 100} = ${(base * pct) / 100}。` })
        },
      ],
      4: [
        (rng) => {
          const k = ri(3, 9, rng)
          const seq = Array.from({ length: k }, (_, i) => 2 * i + 1).join(' + ')
          return makeSlotQ({ termId: 'g6_s1', unit: 4, type: 'odd_sum', title: `数与形规律：${seq} = ?`, ans: k * k, explanation: `从 1 开始连续 ${k} 个奇数的和等于 ${k}² = ${k * k}。` })
        },
      ],
    },
  },

  // ---------------- 六年级下册 ----------------
  g6_s2: {
    label: '六年级下',
    units: [
      { id: 'g6_s2_u1', unit: 1, icon: '🌡️', title: '负数', desc: '正负数温度与相反意义的量' },
      { id: 'g6_s2_u2', unit: 2, icon: '🏷️', title: '百分数（二）', desc: '折扣与成数实际应用' },
      { id: 'g6_s2_u3', unit: 3, icon: '🥫', title: '圆柱与圆锥', desc: '圆柱与圆锥体积公式' },
      { id: 'g6_s2_u4', unit: 4, icon: '⚖️', title: '比例', desc: '解比例与比例基本性质' },
      { id: 'g6_s2_u5', unit: 5, icon: '🕊️', title: '鸽巢问题', desc: '抽屉原理推理' },
    ],
    gens: {
      1: [
        (rng) => {
          const drop = ri(3, 9, rng)
          return makeSlotQ({ termId: 'g6_s2', unit: 1, type: 'neg', title: `气温原来是 2℃，下降了 ${drop}℃ 后是多少℃？`, ans: 2 - drop, keyboardType: 'decimal', unitSuffix: '℃', explanation: `2 − ${drop} = ${2 - drop}℃。` })
        },
      ],
      2: [
        (rng) => {
          const price = pk([100, 200, 300, 400, 500], rng)
          const disc = pk([7, 8, 9], rng)
          return makeSlotQ({ termId: 'g6_s2', unit: 2, type: 'discount', title: `原价 ${price} 元，打 ${disc} 折出售，现价是多少元？`, ans: (price * disc) / 10, unitSuffix: '元', explanation: `${price} × ${disc * 10}% = ${(price * disc) / 10}（元）。` })
        },
      ],
      3: [
        (rng) => {
          const s = ri(6, 15, rng)
          const h = ri(2, 5, rng) * 3
          return makeSlotQ({ termId: 'g6_s2', unit: 3, type: 'cone_vol', title: `圆锥底面积 ${s} c㎡、高 ${h} cm，体积是多少 cm³？`, ans: (s * h) / 3, unitSuffix: 'cm³', explanation: `V = 1/3 × S × h = ${(s * h) / 3}。` })
        },
        (rng) => {
          const s = ri(8, 20, rng)
          const h = ri(3, 10, rng)
          return makeSlotQ({ termId: 'g6_s2', unit: 3, type: 'cyl_vol', title: `圆柱底面积 ${s} c㎡、高 ${h} cm，体积是多少 cm³？`, ans: s * h, unitSuffix: 'cm³', explanation: `V = S × h = ${s} × ${h} = ${s * h}。` })
        },
      ],
      4: [
        (rng) => {
          const a = ri(2, 5, rng)
          const k = ri(2, 6, rng)
          const b = ri(3, 7, rng)
          return makeSlotQ({ termId: 'g6_s2', unit: 4, type: 'ratio', title: `解比例：${a} : ${b} = ${a * k} : x，x = ?`, ans: b * k, explanation: `${a}x = ${b} × ${a * k}，解得 x = ${b * k}。` })
        },
      ],
      5: [
        (rng) => {
          const holes = ri(2, 4, rng)
          return makeSlotQ({ termId: 'g6_s2', unit: 5, type: 'pigeon', title: `把 ${holes + 1} 只鸽子飞进 ${holes} 个鸽笼，总有一个鸽笼至少飞进了几只？`, ans: 2, unitSuffix: '只', explanation: `鸽巢原理：每笼先放 1 只，多出 1 只必放入其中一笼，至少 2 只。` })
        },
      ],
    },
  },
}
