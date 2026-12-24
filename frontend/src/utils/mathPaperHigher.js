// =========================================================================
// 小学 1~6 年级（人教版一下 ~ 六下）数学原创题库与参数化出题引擎
// - 100% 原创自制题库 + 参数化随机出题（零版权风险、零外链依赖）
// - 每个单元内置 2~3 种不同题型变体（计算、概念辨析、逆向填空、生活应用题）
// - 生成一套试卷时优先覆盖不同变体，保证每次练习丰富不单调
// - 下册已注册学期自动路由至参数化引擎；设 USE_PARAMETRIC_ENGINE = false 可一键回滚
// =========================================================================
import {
  hasTermEngine,
  getEngineUnits,
  getEngineModes,
  generateEnginePaper,
} from './math-engine/index.js'

/** 一键回滚开关：false 时回退旧版题库，不影响掌握度与错题本 */
export const USE_PARAMETRIC_ENGINE = true
export { hasTermEngine }

function useEngine(termId) {
  return USE_PARAMETRIC_ENGINE && hasTermEngine(termId)
}

export const ALL_PAPER_TERMS = [
  { id: 'g1_s1', label: '一年级上', grade: 1, sem: 1 },
  { id: 'g1_s2', label: '一年级下', grade: 1, sem: 2 },
  { id: 'g2_s1', label: '二年级上', grade: 2, sem: 1 },
  { id: 'g2_s2', label: '二年级下', grade: 2, sem: 2 },
  { id: 'g3_s1', label: '三年级上', grade: 3, sem: 1 },
  { id: 'g3_s2', label: '三年级下', grade: 3, sem: 2 },
  { id: 'g4_s1', label: '四年级上', grade: 4, sem: 1 },
  { id: 'g4_s2', label: '四年级下', grade: 4, sem: 2 },
  { id: 'g5_s1', label: '五年级上', grade: 5, sem: 1 },
  { id: 'g5_s2', label: '五年级下', grade: 5, sem: 2 },
  { id: 'g6_s1', label: '六年级上', grade: 6, sem: 1 },
  { id: 'g6_s2', label: '六年级下', grade: 6, sem: 2 },
]

function ri(min, max, rng = Math.random) {
  return min + Math.floor(rng() * (max - min + 1))
}
function pk(arr, rng = Math.random) {
  return arr[ri(0, arr.length - 1, rng)]
}
function uid(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
}

function makeSlotQ({ termId, unit, type, title, ttsText, ans, unitSuffix = '', explanation, keyboardType = 'digits' }) {
  return {
    id: uid(`${termId}_u${unit}_${type}`),
    termId,
    unit,
    type,
    score: 10,
    title,
    ttsText: ttsText || title,
    visual: null,
    interaction: {
      kind: 'slots',
      keyboardType,
      slots: [{ id: 's1', slotType: 'number' }],
      unitSuffix,
    },
    answer: {
      validSets: [[String(ans)]],
    },
    explanation,
  }
}

function makeChoiceQ({ termId, unit, type, title, ttsText, options, correct, explanation }) {
  return {
    id: uid(`${termId}_u${unit}_${type}`),
    termId,
    unit,
    type,
    score: 10,
    title,
    ttsText: ttsText || title,
    visual: null,
    interaction: {
      kind: 'choice',
      options: options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o)),
    },
    answer: {
      validSets: [[String(correct)]],
    },
    explanation,
  }
}

function gcd(a, b) {
  let x = Math.abs(a)
  let y = Math.abs(b)
  while (y) {
    const t = x % y
    x = y
    y = t
  }
  return x || 1
}

function lcm(a, b) {
  return Math.abs(a * b) / gcd(a, b)
}

function runVariant(entry, rng) {
  return Array.isArray(entry) ? pk(entry, rng)(rng) : entry(rng)
}

// =========================================================================
// 各学期单元定义与多变体原创题库（g1_s2 ~ g6_s2）
// =========================================================================
export const HIGHER_TERM_CONFIGS = {
  // ---------------- 一年级下册 ----------------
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

export function getHigherTermUnits(termId) {
  if (useEngine(termId)) return getEngineUnits(termId)
  return HIGHER_TERM_CONFIGS[termId]?.units || []
}

export function getHigherTermModes(termId) {
  if (useEngine(termId)) return getEngineModes(termId)
  const cfg = HIGHER_TERM_CONFIGS[termId]
  if (!cfg) return []
  const midUnits = cfg.units.slice(0, Math.ceil(cfg.units.length / 2)).map((u) => u.unit)
  const allUnits = cfg.units.map((u) => u.unit)
  return [
    { id: `${termId}_midterm`, icon: '📘', title: '期中模拟卷', desc: `${cfg.label}前半学期综合（8 题）`, units: midUnits, count: 8 },
    { id: `${termId}_final`, icon: '🏆', title: '期末模拟卷', desc: `${cfg.label}全学期综合（10 题）`, units: allUnits, count: 10 },
  ]
}

export function generateHigherPaper(termId, modeId, options = Math.random) {
  if (useEngine(termId)) {
    return generateEnginePaper(termId, modeId, options)
  }
  const rng = typeof options === 'function' ? options : Math.random
  const cfg = HIGHER_TERM_CONFIGS[termId]
  if (!cfg) return { modeId, title: '数学练习', questions: [] }

  const modes = getHigherTermModes(termId)
  const foundMode = modes.find((m) => m.id === modeId)
  if (foundMode) {
    const questions = []
    for (const u of foundMode.units) {
      questions.push(runVariant(cfg.gens[u], rng))
    }
    while (questions.length < foundMode.count) {
      const u = pk(foundMode.units, rng)
      questions.push(runVariant(cfg.gens[u], rng))
    }
    return {
      modeId,
      title: `${cfg.label} · ${foundMode.title}`,
      questions: questions.slice(0, foundMode.count),
    }
  }

  const unitDef = cfg.units.find((u) => u.id === modeId) || cfg.units[0]
  const entry = cfg.gens[unitDef.unit]
  const questions = []
  // 优先轮询不同变体保证一套 6 题丰富不单调
  if (Array.isArray(entry)) {
    for (let i = 0; i < 6; i++) {
      questions.push(entry[i % entry.length](rng))
    }
  } else {
    for (let i = 0; i < 6; i++) questions.push(entry(rng))
  }
  return {
    modeId: unitDef.id,
    title: `${cfg.label} · ${unitDef.title}`,
    questions,
  }
}
