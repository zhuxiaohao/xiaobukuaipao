// 三～四年级学期题库配置
export const MID_GRADE_CONFIGS = {
  g3_s1: {
    label: '三年级上',
    units: [
      { id: 'g3_s1_u1', unit: 1, icon: '⏱️', title: '时、分、秒', desc: '单位换算与经过时间' },
      { id: 'g3_s1_u2', unit: 2, icon: '📏', title: '测量与吨', desc: '毫米、分米、千米、吨' },
      { id: 'g3_s1_u3', unit: 3, icon: '✖️', title: '多位数乘一位数', desc: '笔算乘法与生活应用' },
      { id: 'g3_s1_u4', unit: 4, icon: '▢', title: '长方形和正方形周长', desc: '周长公式与逆向求边' },
      { id: 'g3_s1_u5', unit: 5, icon: '🍰', title: '分数的初步认识', desc: '同分母分数加减法' },
    ],
    gens: {
      1: [
        (rng) => {
          const m = ri(2, 5, rng)
          return makeSlotQ({ termId: 'g3_s1', unit: 1, type: 'sec', title: `${m} 分 = （  ）秒`, ans: m * 60, unitSuffix: '秒', explanation: `1 分 = 60 秒，${m} × 60 = ${m * 60} 秒。` })
        },
        (rng) => {
          const start = ri(10, 35, rng)
          const dur = ri(15, 25, rng)
          return makeSlotQ({ termId: 'g3_s1', unit: 1, type: 'elapsed', title: `小明 8:${start} 开始写作业，8:${start + dur} 写完，一共用了几分钟？`, ans: dur, unitSuffix: '分钟', explanation: `${start + dur} − ${start} = ${dur}（分钟）。` })
        },
      ],
      2: [
        (rng) => {
          const t = ri(2, 7, rng)
          return makeSlotQ({ termId: 'g3_s1', unit: 2, type: 'ton', title: `${t} 吨 = （  ）千克`, ans: t * 1000, unitSuffix: '千克', explanation: `1 吨 = 1000 千克，${t} 吨 = ${t * 1000} 千克。` })
        },
        (rng) => {
          const km = ri(2, 8, rng)
          return makeSlotQ({ termId: 'g3_s1', unit: 2, type: 'km', title: `${km} 千米 = （  ）米`, ans: km * 1000, unitSuffix: '米', explanation: `1 千米 = 1000 米，${km} 千米 = ${km * 1000} 米。` })
        },
      ],
      3: [
        (rng) => {
          const a = ri(12, 48, rng)
          const b = ri(3, 9, rng)
          return makeSlotQ({ termId: 'g3_s1', unit: 3, type: 'mul_1', title: `算一算：${a} × ${b} = ?`, ans: a * b, explanation: `${a} × ${b} = ${a * b}。` })
        },
        (rng) => {
          const a = ri(102, 198, rng)
          const b = ri(2, 5, rng)
          return makeSlotQ({ termId: 'g3_s1', unit: 3, type: 'mul_3x1', title: `算一算：${a} × ${b} = ?`, ans: a * b, explanation: `从个位乘起注意进位：${a} × ${b} = ${a * b}。` })
        },
      ],
      4: [
        (rng) => {
          const l = ri(5, 14, rng)
          const w = ri(3, l - 1, rng)
          return makeSlotQ({ termId: 'g3_s1', unit: 4, type: 'peri', title: `一个长方形长 ${l} 厘米、宽 ${w} 厘米，它的周长是多少厘米？`, ans: 2 * (l + w), unitSuffix: '厘米', explanation: `长方形周长 = (${l} + ${w}) × 2 = ${2 * (l + w)}（厘米）。` })
        },
        (rng) => {
          const s = ri(4, 15, rng)
          return makeSlotQ({ termId: 'g3_s1', unit: 4, type: 'peri_sq', title: `一个正方形周长是 ${s * 4} 厘米，它的边长是多少厘米？`, ans: s, unitSuffix: '厘米', explanation: `正方形边长 = 周长 ÷ 4 = ${s * 4} ÷ 4 = ${s}（厘米）。` })
        },
      ],
      5: [
        (rng) => {
          const d = pk([5, 6, 7, 8, 9], rng)
          const a = ri(1, d - 2, rng)
          const b = ri(1, d - a - 1, rng)
          return makeChoiceQ({
            termId: 'g3_s1', unit: 5, type: 'frac_add',
            title: `同分母分数相加：${a}/${d} + ${b}/${d} = ?`,
            options: [`${a + b}/${d}`, `${a + b}/${d * 2}`, `${a}/${d}`, `${Math.max(1, a + b - 1)}/${d}`],
            correct: `${a + b}/${d}`,
            explanation: `同分母分数相加，分母不变，分子相加：${a + b}/${d}。`,
          })
        },
        (rng) => {
          const d = pk([5, 6, 7, 8], rng)
          const a = ri(2, d - 1, rng)
          const b = ri(1, a - 1, rng)
          return makeChoiceQ({
            termId: 'g3_s1', unit: 5, type: 'frac_sub',
            title: `同分母分数相减：${a}/${d} − ${b}/${d} = ?`,
            options: [`${a - b}/${d}`, `${a - b}/${d * 2}`, `${a + b}/${d}`, `${a}/${d}`],
            correct: `${a - b}/${d}`,
            explanation: `同分母分数相减，分母不变，分子相减：${a - b}/${d}。`,
          })
        },
      ],
    },
  },

  // ---------------- 三年级下册 ----------------
  g3_s2: {
    label: '三年级下',
    units: [
      { id: 'g3_s2_u1', unit: 1, icon: '🧭', title: '位置与方向', desc: '八个方向与相对方位' },
      { id: 'g3_s2_u2', unit: 2, icon: '➗', title: '除数是一位数的除法', desc: '口算笔算与商的位数' },
      { id: 'g3_s2_u3', unit: 3, icon: '✖️', title: '两位数乘两位数', desc: '竖式计算与连乘应用' },
      { id: 'g3_s2_u4', unit: 4, icon: '🟩', title: '面积', desc: '面积公式与单位换算' },
      { id: 'g3_s2_u5', unit: 5, icon: '📅', title: '年、月、日', desc: '大小月、平闰年与24时计时' },
    ],
    gens: {
      1: [
        (rng) => {
          const q = pk([
            { t: '面向太阳升起的东方时，你的右边是什么方向？', o: ['南', '北', '西', '东'], a: '南', e: '口诀：面东背西，左北右南。' },
            { t: '面向北方站立时，你的后面是什么方向？', o: ['南', '西', '东', '西北'], a: '南', e: '北和南相对，东和西相对。' },
            { t: '指南针的指针一端指北，另一端指向？', o: ['南', '东', '西', '东北'], a: '南', e: '南北相对。' },
          ], rng)
          return makeChoiceQ({ termId: 'g3_s2', unit: 1, type: 'dir', title: q.t, options: q.o, correct: q.a, explanation: q.e })
        },
      ],
      2: [
        (rng) => {
          const d = ri(3, 9, rng)
          const q = ri(12, 35, rng)
          return makeSlotQ({ termId: 'g3_s2', unit: 2, type: 'div_1', title: `算一算：${d * q} ÷ ${d} = ?`, ans: q, explanation: `从最高位除起，${d * q} ÷ ${d} = ${q}。` })
        },
        (rng) => {
          const d = ri(4, 8, rng)
          const q = ri(15, 25, rng)
          return makeSlotQ({ termId: 'g3_s2', unit: 2, type: 'div_1_wp', title: `有 ${d * q} 本书平均放在 ${d} 个书架上，每个书架放多少本？`, ans: q, unitSuffix: '本', explanation: `${d * q} ÷ ${d} = ${q}（本）。` })
        },
      ],
      3: [
        (rng) => {
          const a = ri(11, 29, rng)
          const b = ri(11, 24, rng)
          return makeSlotQ({ termId: 'g3_s2', unit: 3, type: 'mul_2x2', title: `算一算：${a} × ${b} = ?`, ans: a * b, explanation: `${a} × ${b} = ${a * b}。` })
        },
      ],
      4: [
        (rng) => {
          const s = ri(4, 15, rng)
          return makeSlotQ({ termId: 'g3_s2', unit: 4, type: 'area_sq', title: `一个正方形边长是 ${s} 米，面积是多少平方米？`, ans: s * s, unitSuffix: '㎡', explanation: `正方形面积 = 边长 × 边长 = ${s * s}（㎡）。` })
        },
        (rng) => {
          const l = ri(6, 15, rng)
          const w = ri(3, 9, rng)
          return makeSlotQ({ termId: 'g3_s2', unit: 4, type: 'area_rect', title: `长方形长 ${l} 厘米、宽 ${w} 厘米，面积是多少平方厘米？`, ans: l * w, unitSuffix: 'c㎡', explanation: `长方形面积 = 长 × 宽 = ${l} × ${w} = ${l * w}（c㎡）。` })
        },
      ],
      5: [
        (rng) => {
          const q = pk([
            { t: '2024 年是闰年还是平年？', o: ['闰年', '平年'], a: '闰年', e: '2024 能被 4 整除，是闰年，2 月有 29 天。' },
            { t: '一年中 7 月有多少天？', o: ['31 天', '30 天', '28 天', '29 天'], a: '31 天', e: '7 月是大月，有 31 天。' },
            { t: '下午 3 时用 24 时计时法怎么表示？', o: ['15 时', '13 时', '14 时', '16 时'], a: '15 时', e: '3 + 12 = 15 时。' },
          ], rng)
          return makeChoiceQ({ termId: 'g3_s2', unit: 5, type: 'cal', title: q.t, options: q.o, correct: q.a, explanation: q.e })
        },
      ],
    },
  },

  // ---------------- 四年级上册 ----------------
  g4_s1: {
    label: '四年级上',
    units: [
      { id: 'g4_s1_u1', unit: 1, icon: '🌌', title: '大数的认识', desc: '计数单位与四舍五入' },
      { id: 'g4_s1_u2', unit: 2, icon: '🏞️', title: '公顷和平方千米', desc: '土地面积单位换算' },
      { id: 'g4_s1_u3', unit: 3, icon: '📐', title: '角的度量', desc: '平角、周角与角度计算' },
      { id: 'g4_s1_u4', unit: 4, icon: '✖️', title: '三位数乘两位数', desc: '总价与行程问题' },
      { id: 'g4_s1_u5', unit: 5, icon: '➗', title: '除数是两位数的除法', desc: '整除计算与商的变化' },
    ],
    gens: {
      1: [
        (rng) => {
          const k = ri(12, 95, rng)
          return makeSlotQ({ termId: 'g4_s1', unit: 1, type: 'big_num', title: `${k} 万 = （  ）千`, ans: k * 10, unitSuffix: '千', explanation: `1 万 = 10 千，${k} 万 = ${k * 10} 千。` })
        },
        (rng) => {
          const n = ri(1234, 9876, rng)
          const rounded = Math.round(n / 1000) * 1000
          return makeSlotQ({ termId: 'g4_s1', unit: 1, type: 'round_k', title: `用“四舍五入”法把 ${n} 省略千位后面的尾数是（  ）`, ans: rounded, explanation: `看百位数字四舍五入到千位，结果是 ${rounded}。` })
        },
      ],
      2: [
        (rng) => {
          const ha = ri(2, 12, rng)
          return makeSlotQ({ termId: 'g4_s1', unit: 2, type: 'hectare', title: `${ha} 公顷 = （  ）平方米`, ans: ha * 10000, unitSuffix: '㎡', explanation: `1 公顷 = 10000 平方米。` })
        },
        (rng) => {
          const km2 = ri(2, 9, rng)
          return makeSlotQ({ termId: 'g4_s1', unit: 2, type: 'km2_ha', title: `${km2} 平方千米 = （  ）公顷`, ans: km2 * 100, unitSuffix: '公顷', explanation: `1 平方千米 = 100 公顷。` })
        },
      ],
      3: [
        (rng) => {
          const a = ri(25, 140, rng)
          return makeSlotQ({ termId: 'g4_s1', unit: 3, type: 'supp_ang', title: `已知 ∠1 和 ∠2 组成一个平角（180°），若 ∠1 = ${a}°，∠2 = （  ）°`, ans: 180 - a, unitSuffix: '°', explanation: `∠2 = 180° − ${a}° = ${180 - a}°。` })
        },
      ],
      4: [
        (rng) => {
          const price = ri(120, 240, rng)
          const qty = ri(11, 15, rng)
          return makeSlotQ({ termId: 'g4_s1', unit: 4, type: 'price', title: `每套书 ${price} 元，买 ${qty} 套一共需要多少元？`, ans: price * qty, unitSuffix: '元', explanation: `总价 = 单价 × 数量 = ${price * qty}（元）。` })
        },
        (rng) => {
          const speed = pk([60, 70, 80, 90, 120], rng)
          const hours = ri(3, 8, rng)
          return makeSlotQ({ termId: 'g4_s1', unit: 4, type: 'dist', title: `汽车每小时行 ${speed} 千米，行驶 ${hours} 小时一共行了多少千米？`, ans: speed * hours, unitSuffix: '千米', explanation: `路程 = 速度 × 时间 = ${speed} × ${hours} = ${speed * hours}（千米）。` })
        },
      ],
      5: [
        (rng) => {
          const d = pk([12, 15, 20, 25, 30], rng)
          const q = ri(4, 18, rng)
          return makeSlotQ({ termId: 'g4_s1', unit: 5, type: 'div_2', title: `算一算：${d * q} ÷ ${d} = ?`, ans: q, explanation: `因为 ${d} × ${q} = ${d * q}，所以商是 ${q}。` })
        },
      ],
    },
  },

  // ---------------- 四年级下册 ----------------
  g4_s2: {
    label: '四年级下',
    units: [
      { id: 'g4_s2_u1', unit: 1, icon: '🧮', title: '运算定律', desc: '乘法结合律、分配律简算' },
      { id: 'g4_s2_u2', unit: 2, icon: '🔺', title: '三角形', desc: '内角和 180° 与三边关系' },
      { id: 'g4_s2_u3', unit: 3, icon: '🔹', title: '小数加减法', desc: '小数点对齐精确计算' },
      { id: 'g4_s2_u4', unit: 4, icon: '📊', title: '平均数', desc: '求平均数与总数量' },
      { id: 'g4_s2_u5', unit: 5, icon: '🐔', title: '鸡兔同笼', desc: '假设法求鸡或求兔' },
    ],
    gens: {
      1: [
        (rng) => {
          const c = pk([25, 125], rng)
          const a = ri(2, 6, rng)
          const b = c === 25 ? 4 * a : 8 * a
          return makeSlotQ({ termId: 'g4_s2', unit: 1, type: 'law', title: `简算：${c} × ${b} = ?`, ans: c * b, explanation: `拆数简算：${c} × ${b} = ${c * b}。` })
        },
        (rng) => {
          const a = ri(15, 35, rng)
          const b = ri(15, 35, rng)
          const c = 100 - b
          return makeSlotQ({ termId: 'g4_s2', unit: 1, type: 'law_add', title: `简算：${a} + ${b} + ${c} = ?`, ans: a + 100, explanation: `加法结合律：${b} + ${c} = 100，再加 ${a} 得 ${a + 100}。` })
        },
      ],
      2: [
        (rng) => {
          const a = ri(35, 80, rng)
          const b = ri(35, 145 - a, rng)
          return makeSlotQ({ termId: 'g4_s2', unit: 2, type: 'tri_ang', title: `一个三角形的两个角是 ${a}° 和 ${b}°，第三个角是多少度？`, ans: 180 - a - b, unitSuffix: '°', explanation: `180° − ${a}° − ${b}° = ${180 - a - b}°。` })
        },
        (rng) => {
          const q = pk([
            { t: '下面哪组长度的小棒能围成一个三角形？', o: ['3cm、4cm、5cm', '1cm、2cm、3cm', '2cm、2cm、5cm', '1cm、3cm、6cm'], a: '3cm、4cm、5cm', e: '三角形任意两边之和大于第三边：3 + 4 > 5。' },
          ], rng)
          return makeChoiceQ({ termId: 'g4_s2', unit: 2, type: 'tri_side', title: q.t, options: q.o, correct: q.a, explanation: q.e })
        },
      ],
      3: [
        (rng) => {
          const a = ri(11, 59, rng)
          const b = ri(11, 39, rng)
          const ans = Number(((a + b) / 10).toFixed(1))
          return makeSlotQ({ termId: 'g4_s2', unit: 3, type: 'dec_add', title: `算一算：${(a / 10).toFixed(1)} + ${(b / 10).toFixed(1)} = ?`, ans, keyboardType: 'decimal', explanation: `小数点对齐相加：${ans}。` })
        },
        (rng) => {
          const a = ri(45, 95, rng)
          const b = ri(11, a - 10, rng)
          const ans = Number(((a - b) / 10).toFixed(1))
          return makeSlotQ({ termId: 'g4_s2', unit: 3, type: 'dec_sub', title: `算一算：${(a / 10).toFixed(1)} − ${(b / 10).toFixed(1)} = ?`, ans, keyboardType: 'decimal', explanation: `小数点对齐相减：${ans}。` })
        },
      ],
      4: [
        (rng) => {
          const avg = ri(10, 25, rng)
          const d = ri(1, 4, rng)
          const nums = [avg - d, avg, avg + d]
          return makeSlotQ({ termId: 'g4_s2', unit: 4, type: 'avg', title: `求 ${nums.join('、')} 这三个数的平均数`, ans: avg, explanation: `(${nums.join('+')}) ÷ 3 = ${avg}。` })
        },
      ],
      5: [
        (rng) => {
          const ch = ri(2, 6, rng)
          const rb = ri(2, 6, rng)
          const heads = ch + rb
          const legs = ch * 2 + rb * 4
          return makeSlotQ({ termId: 'g4_s2', unit: 5, type: 'chicken_rabbit', title: `笼子里有鸡和兔共 ${heads} 个头、${legs} 条腿，请问兔有几只？`, ans: rb, unitSuffix: '只', explanation: `假设全是鸡：兔 = (${legs} − ${heads * 2}) ÷ 2 = ${rb}（只）。` })
        },
      ],
    },
  },

  // ---------------- 五年级上册 ----------------
}
