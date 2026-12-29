// 数学生成器（一下后半～二上）
import { randInt, pick, shuffle, makeOptions, numOptions } from './helpers.js'
import { mathQuestion, arithmeticQuestion, toCnNumber } from './mathBase.js'

export const MATH_GENS_PART2 = {

  // 一下 · 第四单元：100 以内的口算加、减法
  oral100() {
    const roll = randInt(0, 4)
    if (roll === 0) {
      const a = randInt(1, 5) * 10
      const b = randInt(1, 4) * 10
      return arithmeticQuestion(`${a} + ${b}`, a + b, { min: 0, max: 120, spread: 10 })
    }
    if (roll === 1) {
      const a = randInt(4, 10) * 10
      const b = randInt(1, a / 10 - 1) * 10
      return arithmeticQuestion(`${a} - ${b}`, a - b, { min: 0, max: 100, spread: 10 })
    }
    if (roll === 2) {
      let a
      do {
        a = randInt(11, 88)
      } while (a % 10 === 9)
      const b = randInt(1, 9 - (a % 10))
      return arithmeticQuestion(`${a} + ${b}`, a + b, { min: 0, max: 110, spread: 4 })
    }
    if (roll === 3) {
      let a
      do {
        a = randInt(12, 99)
      } while (a % 10 === 0)
      const b = randInt(1, a % 10)
      return arithmeticQuestion(`${a} - ${b}`, a - b, { min: 0, max: 100, spread: 4 })
    }
    if (Math.random() < 0.5) {
      const a = randInt(11, 59)
      const b = randInt(1, 4) * 10
      return arithmeticQuestion(`${a} + ${b}`, a + b, { min: 0, max: 100, spread: 5 })
    }
    const a = randInt(31, 99)
    const b = randInt(1, 3) * 10
    return arithmeticQuestion(`${a} - ${b}`, a - b, { min: 0, max: 100, spread: 5 })
  },

  // 一下 · 第五单元：100 以内的笔算加、减法
  written100() {
    if (Math.random() < 0.5) {
      const a = randInt(11, 88)
      const b = randInt(11, 99 - a)
      return arithmeticQuestion(`${a} + ${b}`, a + b, { min: 0, max: 110, spread: 5 })
    }
    const a = randInt(31, 99)
    const b = randInt(11, a)
    return arithmeticQuestion(`${a} - ${b}`, a - b, { min: 0, max: 100, spread: 5 })
  },

  // 一下 · 第六单元：数量间的加减关系（文字题）
  relation() {
    const t = randInt(0, 3)
    if (t === 0) {
      const a = randInt(11, 40)
      const b = randInt(2, a - 1)
      return mathQuestion(
        `小明有 ${a} 本书，小红有 ${b} 本书，小明比小红多几本？`,
        a - b,
        numOptions(a - b, { min: 0, max: 40, spread: 4 }),
      )
    }
    if (t === 1) {
      const a = randInt(11, 30)
      const b = randInt(2, a - 1)
      return mathQuestion(
        `树上有 ${a} 只小鸟，飞走了 ${b} 只，还剩几只？`,
        a - b,
        numOptions(a - b, { min: 0, max: 30, spread: 4 }),
      )
    }
    if (t === 2) {
      const a = randInt(10, 50)
      const b = randInt(5, 99 - a)
      return mathQuestion(
        `停车场有 ${a} 辆车，又开来 ${b} 辆，现在一共有几辆？`,
        a + b,
        numOptions(a + b, { min: 0, max: 105, spread: 5 }),
      )
    }
    const a = randInt(10, 40)
    const b = randInt(10, 99 - a)
    return mathQuestion(
      `小红做了 ${a} 朵花，小明做了 ${b} 朵，两人一共做了几朵？`,
      a + b,
      numOptions(a + b, { min: 0, max: 105, spread: 5 }),
    )
  },

  // 一下 · 欢乐购物街（认识人民币）
  rmb() {
    const t = randInt(0, 3)
    if (t === 0) {
      if (Math.random() < 0.5) {
        const y = randInt(1, 9)
        return mathQuestion(`${y} 元 = 几角？`, y * 10, numOptions(y * 10, { min: 0, max: 100, spread: 8 }))
      }
      const j = randInt(2, 9) * 10
      return mathQuestion(`${j} 角 = 几元？`, j / 10, numOptions(j / 10, { min: 0, max: 12, spread: 3 }))
    }
    if (t === 1) {
      const a = randInt(1, 5)
      const b = randInt(1, 8)
      const ans = `${a}元${b}角`
      const cands = [
        `${a}元${b + 1}角`,
        `${a + 1}元${b}角`,
        `${a}元${Math.max(1, b - 1)}角`,
        `${Math.max(1, a - 1)}元${b}角`,
        `${a}元${10 - b}角`,
      ]
      return mathQuestion(`${a} 元和 ${b} 角合起来是几元几角？`, ans, makeOptions(ans, [shuffle(cands)], 4))
    }
    if (t === 2) {
      const price = randInt(1, 4)
      const pay = randInt(5, 10)
      return mathQuestion(
        `买一支铅笔要 ${price} 元，付了 ${pay} 元，应找回几元？`,
        pay - price,
        numOptions(pay - price, { min: 0, max: 12, spread: 3 }),
      )
    }
    const p = pick([2, 5, 10])
    return mathQuestion(`1 张 ${p} 元可以换几张 1 元？`, p, numOptions(p, { min: 0, max: 15, spread: 3 }))
  },

  // ---- 二上 · 人教版 2025 秋新版 ----
  // 第一单元 分类与整理：按给定标准分类 / 自选标准分类 / 逐层分类
  classify() {
    const groups = [
      { items: ['🍎', '🍌', '🍇'], name: '水果' },
      { items: ['🐶', '🐱', '🐰'], name: '动物' },
      { items: ['🚗', '🚲', '🚌'], name: '交通工具' },
      { items: ['⚽', '🏀', '🏓'], name: '球类' },
      { items: ['🌸', '🌻', '🌷'], name: '花' },
    ]
    const roll = Math.random()
    if (roll < 0.5) {
      const a = pick(groups)
      const b = pick(groups.filter((g) => g !== a))
      const takeA = randInt(1, Math.min(3, a.items.length))
      const takeB = randInt(1, Math.min(3, b.items.length))
      const mix = shuffle([...a.items.slice(0, takeA), ...b.items.slice(0, takeB)])
      const target = Math.random() < 0.5 ? a : b
      const answer = target === a ? takeA : takeB
      return mathQuestion(
        `${mix.join(' ')} 中，属于「${target.name}」的有几个？`,
        answer,
        numOptions(answer, { min: 0, max: 6, spread: 2 }),
      )
    }
    const g = pick(groups)
    const other = pick(groups.filter((x) => x !== g))
    const answer = pick(g.items)
    const pool = shuffle([...g.items, other.items[0], '🎈', '⭐'])
    return mathQuestion(`下面哪个属于「${g.name}」？`, answer, makeOptions(answer, [pool], 4))
  },

  // 第二单元 1~6 的表内乘法
  mul16() {
    const a = randInt(2, 6)
    const b = randInt(2, 6)
    const roll = Math.random()
    if (roll < 0.5) return arithmeticQuestion(`${a} × ${b}`, a * b, { min: 0, max: 40, spread: 6 })
    if (roll < 0.8) {
      const ans = a * b
      return mathQuestion(`口诀「${toCnNumber(a)}${toCnNumber(b)}」得几？`, ans, numOptions(ans, { min: 0, max: 40, spread: 6 }))
    }
    const ans = a * b
    return mathQuestion(
      `${b} 个 ${a} 相加，写成乘法算式的结果是几？`,
      ans,
      numOptions(ans, { min: 0, max: 40, spread: 6 }),
    )
  },

  // 第三单元 1~6 的表内除法（平均分 / 用乘法口诀求商）
  div16() {
    const b = randInt(2, 6)
    const q = randInt(2, 6)
    const a = b * q
    const roll = Math.random()
    if (roll < 0.45) return arithmeticQuestion(`${a} ÷ ${b}`, q, { min: 1, max: 9, spread: 3 })
    if (roll < 0.75) {
      const emoji = pick(['🍎', '🐤', '⭐', '🍓'])
      return mathQuestion(`${emoji.repeat(a)} 平均分成 ${b} 份，每份几个？`, q, numOptions(q, { min: 1, max: 9, spread: 3 }))
    }
    const groups = randInt(2, 6)
    const each = randInt(2, 6)
    return mathQuestion(`把 ${groups * each} 个苹果，每 ${each} 个分一组，可以分几组？`, groups, numOptions(groups, { min: 1, max: 9, spread: 3 }))
  },

  // 第四单元 厘米和米
  length() {
    const roll = Math.random()
    if (roll < 0.4) {
      const m = randInt(1, 9)
      return mathQuestion(`${m} 米 = 几厘米？`, m * 100, numOptions(m * 100, { min: 0, max: 1000, spread: 100 }))
    }
    if (roll < 0.7) {
      const cm = randInt(2, 9) * 10
      return mathQuestion(`${cm} 厘米 = 几分米？`, cm / 10, numOptions(cm / 10, { min: 1, max: 10, spread: 3 }))
    }
    const ans = pick(['厘米', '米'])
    const obj = ans === '厘米' ? pick(['铅笔', '橡皮', '数学书', '手指宽']) : pick(['教室长', '旗杆高', '操场长', '门高'])
    return mathQuestion(`量「${obj}」的长度，用哪个单位更合适？`, ans, makeOptions(ans, [['厘米', '米', '分米', '千米']], 4))
  },

  // 综合与实践 · 校园小导游（认识东南西北）
  direction() {
    const dirs = ['东', '南', '西', '北']
    const roll = Math.random()
    if (roll < 0.5) {
      const a = pick(dirs)
      const idx = dirs.indexOf(a)
      const ans = dirs[(idx + 2) % 4]
      return mathQuestion(`面向${a}，你的背后是哪个方向？`, ans, makeOptions(ans, [dirs], 4))
    }
    const a = pick(dirs)
    const idx = dirs.indexOf(a)
    const ans = dirs[(idx + 1) % 4]
    return mathQuestion(`面向${a}，你的右手边是哪个方向？`, ans, makeOptions(ans, [dirs], 4))
  },

  // 综合与实践 · 身体上的尺子（估测与测量）
  bodyruler() {
    const roll = Math.random()
    if (roll < 0.5) {
      const ans = pick(['拃', '步', '庹'])
      const what = ans === '拃' ? '课本宽' : ans === '步' ? '教室长' : '黑板长'
      return mathQuestion(`量「${what}」，用身体上的哪把「尺子」更合适？`, ans, makeOptions(ans, [['拃', '步', '庹', '米']], 4))
    }
    const a = randInt(2, 6)
    const each = randInt(10, 15)
    const ans = a * each
    return mathQuestion(`一步约 ${each} 厘米，走 ${a} 步约多少厘米？`, ans, numOptions(ans, { min: 0, max: 100, spread: 15 }))
  },

  // 第五单元 7~9 的表内乘、除法
  muldiv79() {
    const a = randInt(7, 9)
    const b = randInt(2, 9)
    const roll = Math.random()
    if (roll < 0.4) return arithmeticQuestion(`${a} × ${b}`, a * b, { min: 0, max: 90, spread: 9 })
    if (roll < 0.7) return arithmeticQuestion(`${a * b} ÷ ${a}`, b, { min: 1, max: 10, spread: 3 })
    const ans = a * b
    return mathQuestion(`${toCnNumber(a)}${toCnNumber(b)}得几？`, ans, numOptions(ans, { min: 0, max: 90, spread: 9 }))
  },
}
