// 数学生成器（一上～一下前半）
import { randInt, pick, shuffle, makeOptions, numOptions } from './helpers.js'
import { mathQuestion, arithmeticQuestion, CN_DIGITS, toCnNumber, SHAPES_3D, SHAPES_2D } from './mathBase.js'

export const MATH_GENS_PART1 = {
  // 一年级上册 · 数学游戏（数一数 / 比多少）
  math_game() {
    if (Math.random() < 0.5) {
      const emoji = pick(['🍎', '🍌', '🐟', '⭐', '🌸', '🚗', '🍓', '🐤', '🎈'])
      const n = randInt(2, 6)
      return mathQuestion(`${emoji.repeat(n)} 一共有几个？`, n, numOptions(n, { min: 0, max: 12, spread: 2 }))
    }
    const [ea, eb] = pick([
      ['🍎', '🍌'],
      ['🐰', '🥕'],
      ['🐟', '🦆'],
      ['🌸', '🐝'],
      ['🚗', '🚲'],
    ])
    const a = randInt(3, 6)
    const b = randInt(1, a - 1)
    const ans = a - b
    return mathQuestion(
      `${ea.repeat(a)} 和 ${eb.repeat(b)}，${ea} 比 ${eb} 多几个？`,
      ans,
      numOptions(ans, { min: 0, max: 8, spread: 2 }),
    )
  },

  // 一上 · 第一单元：5 以内数的认识和加、减法
  add5(i) {
    const roll = Math.random()
    if (roll < 0.45) {
      const a = randInt(0, 5)
      const b = randInt(0, 5 - a)
      return arithmeticQuestion(`${a} + ${b}`, a + b, { min: 0, max: 10, spread: 3 })
    }
    if (roll < 0.75) {
      const a = randInt(1, 5)
      const b = randInt(0, a)
      return arithmeticQuestion(`${a} - ${b}`, a - b, { min: 0, max: 8, spread: 3 })
    }
    if (roll < 0.9) {
      const a = randInt(2, 5)
      const ans = randInt(a + 1, Math.min(9, a + 3))
      const below = shuffle(Array.from({ length: a + 1 }, (_, k) => k))
      return mathQuestion(`哪个数比 ${a} 大？`, ans, makeOptions(ans, [below], 4))
    }
    const animals = ['🐭', '🐰', '🐻', '🐼']
    const k = (Number(i) % 4) + 1
    return mathQuestion(`排队：${animals.join('')}，从前面数第 ${k} 个是谁？`, animals[k - 1], shuffle([...animals]))
  },

  // 一上 · 第二单元：6~10 的认识和加、减法（纯算式，便于自动化验证）
  add10() {
    const roll = Math.random()
    if (roll < 0.4) {
      const a = randInt(1, 9)
      const b = randInt(1, 10 - a)
      return arithmeticQuestion(`${a} + ${b}`, a + b, { min: 0, max: 16, spread: 3 })
    }
    if (roll < 0.7) {
      const a = randInt(2, 10)
      const b = randInt(1, a)
      return arithmeticQuestion(`${a} - ${b}`, a - b, { min: 0, max: 12, spread: 3 })
    }
    if (roll < 0.85) {
      const a = randInt(1, 4)
      const b = randInt(1, 3)
      const c = randInt(1, 10 - a - b)
      return arithmeticQuestion(`${a} + ${b} + ${c}`, a + b + c, { min: 0, max: 15, spread: 3 })
    }
    const a = randInt(1, 5)
    const b = randInt(1, 4)
    const c = randInt(1, a + b)
    return arithmeticQuestion(`${a} + ${b} - ${c}`, a + b - c, { min: 0, max: 12, spread: 3 })
  },

  // 一上 · 第三单元：认识立体图形
  shape3d(i) {
    const shape = SHAPES_3D[Number(i) % SHAPES_3D.length]
    return mathQuestion(
      `${shape.emoji} 是哪种立体图形？`,
      shape.name,
      shuffle(SHAPES_3D.map((s) => s.name)),
    )
  },

  // 一上 · 第四单元：11~20 的认识
  count20() {
    const roll = Math.random()
    if (roll < 0.4) {
      const ones = randInt(1, 9)
      const ans = 10 + ones
      return mathQuestion(`1 个十和 ${ones} 个一合起来是多少？`, ans, numOptions(ans, { min: 0, max: 30, spread: 3 }))
    }
    if (roll < 0.75) {
      const n = randInt(10, 19)
      const ans = n + 1
      return mathQuestion(`比 ${n} 大 1 的数是几？`, ans, numOptions(ans, { min: 0, max: 25, spread: 3 }))
    }
    const a = randInt(11, 15)
    const ans = randInt(a + 1, a + 3)
    const below = shuffle(Array.from({ length: a + 1 }, (_, k) => k))
    return mathQuestion(`哪个数比 ${a} 大？`, ans, makeOptions(ans, [below], 4))
  },

  // 一上 · 第五单元：20 以内的进位加法
  carry20() {
    let a
    let b
    do {
      a = randInt(5, 9)
      b = randInt(2, 9)
    } while (a + b <= 10 || a + b > 20)
    return arithmeticQuestion(`${a} + ${b}`, a + b, { min: 0, max: 24, spread: 4 })
  },

  // ---- 一上细化小节出题器 ----
  add5_compare() {
    const a = randInt(1, 5)
    let b = randInt(1, 5)
    if (Math.random() < 0.25) b = a
    const ans = a > b ? '>' : a < b ? '<' : '='
    return mathQuestion(`${a} ○ ${b}，圆圈里填什么？`, ans, shuffle(['>', '<', '=', '+']))
  },
  add5_split() {
    const whole = randInt(2, 5)
    const part = randInt(1, whole - 1)
    return mathQuestion(`${whole} 可以分成 ${part} 和几？`, whole - part, numOptions(whole - part, { min: 0, max: 6, spread: 3 }))
  },
  add5_plus() {
    const a = randInt(0, 5)
    const b = randInt(0, 5 - a)
    return arithmeticQuestion(`${a} + ${b}`, a + b, { min: 0, max: 8, spread: 3 })
  },
  add5_minus() {
    const a = randInt(1, 5)
    const b = randInt(0, a)
    return arithmeticQuestion(`${a} - ${b}`, a - b, { min: 0, max: 6, spread: 3 })
  },
  add10_compare() {
    const a = randInt(6, 10)
    const b = randInt(3, 10)
    const ans = a > b ? '>' : a < b ? '<' : '='
    return mathQuestion(`${a} ○ ${b}，填哪个符号？`, ans, shuffle(['>', '<', '=', '×']))
  },
  add10_split() {
    const whole = randInt(6, 10)
    const part = randInt(1, whole - 1)
    return mathQuestion(`${whole} 可以分成 ${part} 和几？`, whole - part, numOptions(whole - part, { min: 0, max: 10, spread: 3 }))
  },
  add10_chain() {
    const a = randInt(2, 6)
    const b = randInt(1, 4)
    const c = randInt(1, 3)
    if (Math.random() < 0.5 && a + b + c <= 10) {
      return arithmeticQuestion(`${a} + ${b} + ${c}`, a + b + c, { min: 0, max: 12, spread: 3 })
    }
    const start = randInt(6, 10)
    const d1 = randInt(1, 3)
    const d2 = randInt(1, start - d1)
    return arithmeticQuestion(`${start} - ${d1} - ${d2}`, start - d1 - d2, { min: 0, max: 10, spread: 3 })
  },
  shape3d_roll(i) {
    const bank = [
      { p: '哪种图形放在斜坡上滚得最快？', a: '球', o: ['球', '长方体', '正方体', '三棱柱'] },
      { p: '哪种图形的 6 个面都是完全一样的正方形？', a: '正方体', o: ['正方体', '长方体', '圆柱', '球'] },
      { p: '哪种图形像易拉罐一样，立着能叠高、躺着能滚动？', a: '圆柱', o: ['圆柱', '球', '正方体', '长方体'] },
      { p: '哪种图形像鞋盒一样，稳稳当当不容易滚？', a: '长方体', o: ['长方体', '球', '圆柱', '圆锥'] },
      { p: '搭高楼时，放在最底下的积木最好选什么？', a: '长方体', o: ['长方体', '球', '圆球', '滚珠'] },
    ]
    const it = bank[Number(i) % bank.length]
    return mathQuestion(it.p, it.a, shuffle(it.o))
  },
  count20_order() {
    const n = randInt(11, 19)
    if (Math.random() < 0.5) {
      return mathQuestion(`${n} 前面的一个数是几？`, n - 1, numOptions(n - 1, { min: 9, max: 21, spread: 3 }))
    }
    return mathQuestion(`${n} 后面的一个数是几？`, n + 1, numOptions(n + 1, { min: 10, max: 22, spread: 3 }))
  },
  count20_add() {
    const ones = randInt(1, 9)
    if (Math.random() < 0.5) {
      return arithmeticQuestion(`10 + ${ones}`, 10 + ones, { min: 10, max: 20, spread: 4 })
    }
    const a = randInt(11, 16)
    const b = randInt(1, 19 - a)
    return arithmeticQuestion(`${a} + ${b}`, a + b, { min: 10, max: 22, spread: 4 })
  },
  carry9() {
    const b = randInt(2, 9)
    return arithmeticQuestion(`9 + ${b}`, 9 + b, { min: 10, max: 20, spread: 4 })
  },
  carry876() {
    const a = pick([8, 7, 6])
    const b = randInt(Math.max(2, 11 - a), 9)
    return arithmeticQuestion(`${a} + ${b}`, a + b, { min: 10, max: 20, spread: 4 })
  },
  carry5432() {
    const a = pick([5, 4, 3, 2])
    const b = randInt(Math.max(6, 11 - a), 9)
    return arithmeticQuestion(`${a} + ${b}`, a + b, { min: 10, max: 20, spread: 4 })
  },

  // 一下 · 第一单元：认识平面图形
  shape2d(i) {
    const shape = SHAPES_2D[Number(i) % SHAPES_2D.length]
    const others = shuffle(SHAPES_2D.filter((s) => s.name !== shape.name).map((s) => s.name))
    return mathQuestion(`${shape.sym} 是什么图形？`, shape.name, shuffle([shape.name, ...others.slice(0, 3)]))
  },

  // 一下 · 第二单元：20 以内的退位减法
  borrow20() {
    const a = randInt(11, 18)
    const ones = a % 10
    const b = randInt(ones + 1, 9)
    return arithmeticQuestion(`${a} - ${b}`, a - b, { min: 0, max: 20, spread: 3 })
  },

  // 一下 · 第三单元：100 以内数的认识
  count100() {
    const roll = Math.random()
    if (roll < 0.35) {
      const tens = randInt(2, 9)
      const ones = randInt(0, 9)
      const ans = tens * 10 + ones
      const prompt = ones === 0 ? `${tens} 个十是多少？` : `${tens} 个十和 ${ones} 个一合起来是多少？`
      return mathQuestion(prompt, ans, numOptions(ans, { min: 0, max: 100, spread: 6 }))
    }
    if (roll < 0.6) {
      const n = randInt(11, 96)
      const ans = n + 3
      return mathQuestion(`从 ${n} 往后数 3 个数是多少？`, ans, numOptions(ans, { min: 0, max: 100, spread: 5 }))
    }
    if (roll < 0.8) {
      const n = randInt(15, 85)
      const ans = randInt(n + 1, Math.min(99, n + 9))
      const below = shuffle(Array.from({ length: n }, (_, k) => k))
      return mathQuestion(`哪个数比 ${n} 大？`, ans, makeOptions(ans, [below], 4))
    }
    const n = randInt(11, 99)
    return mathQuestion(`“${toCnNumber(n)}” 写作哪个数？`, n, numOptions(n, { min: 0, max: 105, spread: 8 }))
  },
}
