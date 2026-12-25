// 一下～二下学期题库配置
export const TERM_CONFIGS_LOW = {
  g1_s2: {
    label: '一年级下',
    units: [
      { id: 'g1_s2_u1', unit: 1, icon: '🔷', title: '认识平面图形', desc: '图形辨认、拼组与七巧板' },
      { id: 'g1_s2_u2', unit: 2, icon: '➖', title: '20以内退位减', desc: '破十法、填未知数、应用题' },
      { id: 'g1_s2_u3', unit: 3, icon: '💯', title: '100以内数的认识', desc: '数的组成、相邻数、比大小' },
      { id: 'g1_s2_u4', unit: 4, icon: '➕', title: '100以内加减法', desc: '口算、笔算与生活应用题' },
      { id: 'g1_s2_u5', unit: 5, icon: '💰', title: '人民币与购物', desc: '元角分换算、总价与找零' },
    ],
    gens: {
      1: [
        (rng) => {
          const q = pk([
            { t: '手帕的形状通常是哪种平面图形？', o: ['正方形', '圆', '三角形', '平行四边形'], a: '正方形', e: '手帕四条边一样长，四个角都是直角，是正方形。' },
            { t: '红领巾的形状是哪种平面图形？', o: ['三角形', '长方形', '正方形', '圆'], a: '三角形', e: '红领巾有三条边、三个角，是三角形。' },
            { t: '硬币的正面是什么形状？', o: ['圆', '正方形', '长方形', '三角形'], a: '圆', e: '硬币正面没有棱角，是圆形。' },
            { t: '书本封面的形状通常是？', o: ['长方形', '三角形', '圆', '平行四边形'], a: '长方形', e: '书本封面对边相等、四个直角，是长方形。' },
            { t: '一副七巧板里一共有多少块图形？', o: ['7 块', '5 块', '6 块', '8 块'], a: '7 块', e: '七巧板由 5 个三角形、1 个正方形和 1 个平行四边形共 7 块组成。' },
          ], rng)
          return makeChoiceQ({ termId: 'g1_s2', unit: 1, type: 'plane_shape', title: q.t, options: q.o, correct: q.a, explanation: q.e })
        },
        (rng) => {
          const q = pk([
            { t: '最少用几个相同的正方形可以拼成一个大正方形？', o: ['4 个', '2 个', '3 个', '5 个'], a: '4 个', e: '2×2 排列，最少 4 个小正方形可以拼成一个大正方形。' },
            { t: '用两个完全一样的三角形一定可以拼成？', o: ['平行四边形', '圆', '正方体', '圆柱'], a: '平行四边形', e: '两个完全一样的三角形拼在一起可以拼成平行四边形（特殊时也能拼成长方形或正方形）。' },
          ], rng)
          return makeChoiceQ({ termId: 'g1_s2', unit: 1, type: 'shape_join', title: q.t, options: q.o, correct: q.a, explanation: q.e })
        },
      ],
      2: [
        (rng) => {
          const sub = ri(2, 9, rng)
          const ans = ri(11 - sub, 9, rng)
          const total = ans + sub
          return makeSlotQ({
            termId: 'g1_s2', unit: 2, type: 'sub20',
            title: `算一算：${total} − ${sub} = ?`,
            ans,
            explanation: `破十法：把 ${total} 分成 10 和 ${total - 10}，10 − ${sub} = ${10 - sub}，${10 - sub} + ${total - 10} = ${ans}。`,
          })
        },
        (rng) => {
          const sub = ri(3, 9, rng)
          const ans = ri(11 - sub, 9, rng)
          const total = ans + sub
          return makeSlotQ({
            termId: 'g1_s2', unit: 2, type: 'sub20_wp',
            title: `树上有 ${total} 只小鸟，飞走了 ${sub} 只，还剩几只？`,
            ans,
            unitSuffix: '只',
            explanation: `求还剩多少用减法：${total} − ${sub} = ${ans}（只）。`,
          })
        },
        (rng) => {
          const a = ri(6, 9, rng)
          const b = ri(11 - a, 9, rng)
          return makeSlotQ({
            termId: 'g1_s2', unit: 2, type: 'sub20_blank',
            title: `想加算减：${a} + （  ） = ${a + b}`,
            ans: b,
            explanation: `因为 ${a + b} − ${a} = ${b}，所以括号里填 ${b}。`,
          })
        },
      ],
      3: [
        (rng) => {
          const tens = ri(2, 9, rng)
          const ones = ri(0, 9, rng)
          const n = tens * 10 + ones
          return makeSlotQ({
            termId: 'g1_s2', unit: 3, type: 'num100',
            title: `${tens} 个十和 ${ones} 个一合起来是（  ）`,
            ans: n,
            explanation: `${tens} 个十是 ${tens * 10}，再加上 ${ones} 个一是 ${n}。`,
          })
        },
        (rng) => {
          const n = ri(21, 98, rng)
          const askNext = rng() > 0.5
          return makeSlotQ({
            termId: 'g1_s2', unit: 3, type: 'neighbor',
            title: `与 ${n} 相邻的${askNext ? '后面' : '前面'}一个数是（  ）`,
            ans: askNext ? n + 1 : n - 1,
            explanation: `相邻的两个数相差 1，所以 ${n} 的${askNext ? '后面' : '前面'}是 ${askNext ? n + 1 : n - 1}。`,
          })
        },
      ],
      4: [
        (rng) => {
          const isAdd = rng() > 0.45
          if (isAdd) {
            const a = ri(15, 65, rng)
            const b = ri(12, 98 - a, rng)
            return makeSlotQ({ termId: 'g1_s2', unit: 4, type: 'add100', title: `算一算：${a} + ${b} = ?`, ans: a + b, explanation: `个位相加、十位相加，${a} + ${b} = ${a + b}。` })
          }
          const a = ri(40, 96, rng)
          const b = ri(12, a - 10, rng)
          return makeSlotQ({ termId: 'g1_s2', unit: 4, type: 'sub100', title: `算一算：${a} − ${b} = ?`, ans: a - b, explanation: `相同数位对齐从个位减起，${a} − ${b} = ${a - b}。` })
        },
        (rng) => {
          const a = ri(20, 45, rng)
          const b = ri(10, 30, rng)
          return makeSlotQ({
            termId: 'g1_s2', unit: 4, type: 'wp100',
            title: `小美折了 ${a} 只纸鹤，小明比她多折 ${b} 只，小明折了几只？`,
            ans: a + b,
            unitSuffix: '只',
            explanation: `比 ${a} 多 ${b} 用加法：${a} + ${b} = ${a + b}（只）。`,
          })
        },
      ],
      5: [
        (rng) => {
          const yuan = ri(1, 9, rng)
          return makeSlotQ({ termId: 'g1_s2', unit: 5, type: 'rmb', title: `${yuan} 元 = （  ）角`, ans: yuan * 10, unitSuffix: '角', explanation: `1 元 = 10 角，所以 ${yuan} 元 = ${yuan * 10} 角。` })
        },
        (rng) => {
          const price = ri(2, 8, rng)
          return makeSlotQ({ termId: 'g1_s2', unit: 5, type: 'rmb_change', title: `买一本 ${price} 元的本子，付了 10 元，应找回（  ）元`, ans: 10 - price, unitSuffix: '元', explanation: `找回的钱 = 10 − ${price} = ${10 - price}（元）。` })
        },
        (rng) => {
          const a = ri(2, 12, rng)
          const b = ri(3, 15, rng)
          return makeSlotQ({ termId: 'g1_s2', unit: 5, type: 'rmb_sum', title: `铅笔 ${a} 元，橡皮 ${b} 元，一共需要多少钱？`, ans: a + b, unitSuffix: '元', explanation: `${a} + ${b} = ${a + b}（元）。` })
        },
      ],
    },
  },

  // ---------------- 二年级上册 ----------------
  g2_s1: {
    label: '二年级上',
    units: [
      { id: 'g2_s1_u1', unit: 1, icon: '📏', title: '长度单位', desc: '厘米和米换算、单位选择' },
      { id: 'g2_s1_u2', unit: 2, icon: '🔢', title: '100以内笔算', desc: '进位加法、退位减法、应用题' },
      { id: 'g2_s1_u3', unit: 3, icon: '📐', title: '角的初步认识', desc: '锐角、直角、钝角辨认' },
      { id: 'g2_s1_u4', unit: 4, icon: '✖️', title: '表内乘法', desc: '乘法口诀、乘加乘减、应用题' },
      { id: 'g2_s1_u5', unit: 5, icon: '🧩', title: '数学广角·搭配', desc: '穿衣搭配、握手问题' },
    ],
    gens: {
      1: [
        (rng) => {
          const m = ri(1, 9, rng)
          return makeSlotQ({ termId: 'g2_s1', unit: 1, type: 'len_conv', title: `${m} 米 = （  ）厘米`, ans: m * 100, unitSuffix: '厘米', explanation: `1 米 = 100 厘米，所以 ${m} 米 = ${m * 100} 厘米。` })
        },
        (rng) => {
          const q = pk([
            { t: '教室的门大约高 2（  ）？', o: ['米', '厘米'], a: '米', e: '教室门很高，用“米”作单位合适。' },
            { t: '一支新铅笔大约长 18（  ）？', o: ['厘米', '米'], a: '厘米', e: '铅笔比较短，用“厘米”作单位合适。' },
            { t: '小朋友的大拇指宽大约 1（  ）？', o: ['厘米', '米'], a: '厘米', e: '1 厘米大约是一个指甲盖的宽度。' },
          ], rng)
          return makeChoiceQ({ termId: 'g2_s1', unit: 1, type: 'len_unit', title: q.t, options: q.o, correct: q.a, explanation: q.e })
        },
      ],
      2: [
        (rng) => {
          const a = ri(28, 69, rng)
          const b = ri(19, 99 - a, rng)
          return makeSlotQ({ termId: 'g2_s1', unit: 2, type: 'pen_add', title: `算一算：${a} + ${b} = ?`, ans: a + b, explanation: `笔算个位满十向十位进 1：${a} + ${b} = ${a + b}。` })
        },
        (rng) => {
          const a = ri(52, 95, rng)
          const b = ri(17, a - 12, rng)
          return makeSlotQ({ termId: 'g2_s1', unit: 2, type: 'pen_sub', title: `算一算：${a} − ${b} = ?`, ans: a - b, explanation: `个位不够减从十位退 1 当 10：${a} − ${b} = ${a - b}。` })
        },
      ],
      3: [
        (rng) => {
          const q = pk([
            { t: '三角尺上最大的那个角是什么角？', o: ['直角', '锐角', '钝角', '平角'], a: '直角', e: '三角尺上有一个标准直角，另外两个是锐角。' },
            { t: '比直角小的角叫什么角？', o: ['锐角', '钝角', '直角', '周角'], a: '锐角', e: '锐角比直角小，钝角比直角大。' },
            { t: '比直角大的角叫什么角？', o: ['钝角', '锐角', '直角', '直线'], a: '钝角', e: '开口比直角大、比平角小的角是钝角。' },
            { t: '3 时整，钟面上的时针和分针形成什么角？', o: ['直角', '锐角', '钝角', '平角'], a: '直角', e: '3 时整时针指 3、分针指 12，夹角是 90° 直角。' },
          ], rng)
          return makeChoiceQ({ termId: 'g2_s1', unit: 3, type: 'angle', title: q.t, options: q.o, correct: q.a, explanation: q.e })
        },
      ],
      4: [
        (rng) => {
          const a = ri(2, 9, rng)
          const b = ri(2, 9, rng)
          return makeSlotQ({ termId: 'g2_s1', unit: 4, type: 'mul', title: `乘法口诀：${a} × ${b} = ?`, ans: a * b, explanation: `想口诀，${a} 个 ${b} 相加等于 ${a * b}。` })
        },
        (rng) => {
          const a = ri(2, 6, rng)
          const b = ri(3, 8, rng)
          const c = ri(1, 9, rng)
          return makeSlotQ({ termId: 'g2_s1', unit: 4, type: 'mul_add', title: `乘加算一算：${a} × ${b} + ${c} = ?`, ans: a * b + c, explanation: `先算乘法 ${a} × ${b} = ${a * b}，再加 ${c} 得 ${a * b + c}。` })
        },
        (rng) => {
          const packs = ri(3, 8, rng)
          const each = ri(4, 9, rng)
          return makeSlotQ({ termId: 'g2_s1', unit: 4, type: 'mul_wp', title: `每盒有 ${each} 支彩笔，买 ${packs} 盒一共有多少支？`, ans: packs * each, unitSuffix: '支', explanation: `求 ${packs} 个 ${each} 是多少：${packs} × ${each} = ${packs * each}（支）。` })
        },
      ],
      5: [
        (rng) => {
          const shirts = ri(2, 4, rng)
          const pants = ri(2, 3, rng)
          return makeSlotQ({ termId: 'g2_s1', unit: 5, type: 'combo', title: `有 ${shirts} 件上衣和 ${pants} 条裤子，一共有多少种穿法？`, ans: shirts * pants, unitSuffix: '种', explanation: `每件上衣都可以搭配 ${pants} 条裤子，共 ${shirts} × ${pants} = ${shirts * pants}（种）。` })
        },
        (rng) => {
          const n = pk([3, 4, 5], rng)
          const ans = (n * (n - 1)) / 2
          return makeSlotQ({ termId: 'g2_s1', unit: 5, type: 'handshake', title: `${n} 个小朋友，每两个人握一次手，一共要握几次手？`, ans, unitSuffix: '次', explanation: `有序握手：(${n} − 1) + ... + 1 = ${ans}（次）。` })
        },
      ],
    },
  },

  // ---------------- 二年级下册 ----------------
  g2_s2: {
    label: '二年级下',
    units: [
      { id: 'g2_s2_u1', unit: 1, icon: '➗', title: '表内除法', desc: '平均分、用口诀求商与生活应用' },
      { id: 'g2_s2_u2', unit: 2, icon: '🔁', title: '图形的运动', desc: '轴对称、平移、旋转' },
      { id: 'g2_s2_u3', unit: 3, icon: '⚖️', title: '克和千克', desc: '质量单位换算与估重' },
      { id: 'g2_s2_u4', unit: 4, icon: '🧮', title: '混合运算', desc: '先乘除后加减、带小括号' },
      { id: 'g2_s2_u5', unit: 5, icon: '📦', title: '有余数的除法', desc: '求余数与“余数最大是几”' },
    ],
    gens: {
      1: [
        (rng) => {
          const b = ri(2, 9, rng)
          const q = ri(2, 9, rng)
          return makeSlotQ({ termId: 'g2_s2', unit: 1, type: 'div', title: `算一算：${b * q} ÷ ${b} = ?`, ans: q, explanation: `想乘法口诀 ${b} × ${q} = ${b * q}，所以商是 ${q}。` })
        },
        (rng) => {
          const kids = ri(3, 8, rng)
          const each = ri(2, 7, rng)
          return makeSlotQ({ termId: 'g2_s2', unit: 1, type: 'div_wp', title: `把 ${kids * each} 颗糖平均分给 ${kids} 个小朋友，每人分到几颗？`, ans: each, unitSuffix: '颗', explanation: `平均分用除法：${kids * each} ÷ ${kids} = ${each}（颗）。` })
        },
      ],
      2: [
        (rng) => {
          const q = pk([
            { t: '电风扇扇叶的转动属于哪种现象？', o: ['旋转', '平移', '轴对称', '翻转'], a: '旋转', e: '绕着中心点转动是旋转现象。' },
            { t: '电梯上下移动属于哪种现象？', o: ['平移', '旋转', '缩放', '弯曲'], a: '平移', e: '沿直线移动且方向不变是平移现象。' },
            { t: '下列图形中哪个不是轴对称图形？', o: ['平行四边形', '正方形', '长方形', '圆'], a: '平行四边形', e: '一般的平行四边形对折后不能完全重合。' },
          ], rng)
          return makeChoiceQ({ termId: 'g2_s2', unit: 2, type: 'motion', title: q.t, options: q.o, correct: q.a, explanation: q.e })
        },
      ],
      3: [
        (rng) => {
          const kg = ri(1, 8, rng)
          return makeSlotQ({ termId: 'g2_s2', unit: 3, type: 'mass', title: `${kg} 千克 = （  ）克`, ans: kg * 1000, unitSuffix: '克', explanation: `1 千克 = 1000 克，所以 ${kg} 千克 = ${kg * 1000} 克。` })
        },
        (rng) => {
          const q = pk([
            { t: '一个鸡蛋大约重 50（  ）？', o: ['克', '千克'], a: '克', e: '较轻的物品通常用“克”作单位。' },
            { t: '一个大西瓜大约重 4（  ）？', o: ['千克', '克'], a: '千克', e: '较重的物品通常用“千克”作单位。' },
          ], rng)
          return makeChoiceQ({ termId: 'g2_s2', unit: 3, type: 'mass_unit', title: q.t, options: q.o, correct: q.a, explanation: q.e })
        },
      ],
      4: [
        (rng) => {
          const a = ri(2, 6, rng)
          const b = ri(2, 6, rng)
          const c = ri(5, 20, rng)
          return makeSlotQ({ termId: 'g2_s2', unit: 4, type: 'mixed', title: `算一算：${c} + ${a} × ${b} = ?`, ans: c + a * b, explanation: `两级运算先算乘除：${a} × ${b} = ${a * b}，再加 ${c} 得 ${c + a * b}。` })
        },
        (rng) => {
          const a = ri(3, 8, rng)
          const b = ri(2, 6, rng)
          const c = ri(2, 5, rng)
          return makeSlotQ({ termId: 'g2_s2', unit: 4, type: 'paren', title: `算一算：(${a} + ${b}) × ${c} = ?`, ans: (a + b) * c, explanation: `有小括号先算括号里：${a} + ${b} = ${a + b}，再乘 ${c} 得 ${(a + b) * c}。` })
        },
      ],
      5: [
        (rng) => {
          const div = ri(3, 8, rng)
          const quo = ri(2, 6, rng)
          const rem = ri(1, div - 1, rng)
          const total = div * quo + rem
          return makeSlotQ({ termId: 'g2_s2', unit: 5, type: 'rem_div', title: `${total} ÷ ${div} = ${quo} …… （  ）`, ans: rem, explanation: `${div} × ${quo} = ${div * quo}，${total} − ${div * quo} = ${rem}，余数 ${rem} < 除数 ${div}。` })
        },
        (rng) => {
          const div = ri(4, 9, rng)
          return makeSlotQ({ termId: 'g2_s2', unit: 5, type: 'rem_max', title: `在 □ ÷ ${div} = 5 …… △ 中，余数 △ 最大是几？`, ans: div - 1, explanation: `余数必须小于除数，所以余数最大是 ${div} − 1 = ${div - 1}。` })
        },
      ],
    },
  },

  // ---------------- 三年级上册 ----------------
}
