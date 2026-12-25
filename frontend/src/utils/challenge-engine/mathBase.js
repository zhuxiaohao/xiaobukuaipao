// 数学题生成基础工具与常量
import { randInt, pick, shuffle, makeOptions, numOptions } from './helpers.js'

function mathQuestion(prompt, answer, options) {
  const ans = String(answer)
  return {
    subject: 'math',
    type: '数学口算',
    prompt,
    answer: ans,
    options: options.map(String),
    wrongPrompt: prompt,
  }
}

function arithmeticQuestion(expr, answer, opts = {}) {
  const ans = Number(answer)
  return mathQuestion(
    `${expr} = ?`,
    ans,
    numOptions(ans, {
      min: opts.min ?? 0,
      max: opts.max ?? Math.max(ans + 10, 20),
      spread: opts.spread ?? 4,
    }),
  )
}

const CN_DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九']

function toCnNumber(n) {
  if (n < 10) return CN_DIGITS[n]
  if (n === 10) return '十'
  if (n < 20) return '十' + CN_DIGITS[n - 10]
  const tens = Math.floor(n / 10)
  const ones = n % 10
  return (tens > 1 ? CN_DIGITS[tens] : '') + '十' + (ones ? CN_DIGITS[ones] : '')
}

const SHAPES_3D = [
  { name: '长方体', emoji: '🧱' },
  { name: '正方体', emoji: '🎲' },
  { name: '圆柱', emoji: '🥫' },
  { name: '球', emoji: '⚽' },
]

const SHAPES_2D = [
  { name: '长方形', sym: '▭' },
  { name: '正方形', sym: '◼' },
  { name: '三角形', sym: '△' },
  { name: '圆', sym: '◯' },
  { name: '平行四边形', sym: '▱' },
]


export { mathQuestion, arithmeticQuestion, CN_DIGITS, toCnNumber, SHAPES_3D, SHAPES_2D }
