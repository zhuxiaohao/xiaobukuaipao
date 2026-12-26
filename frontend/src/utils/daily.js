// =========================================================================
// 每日一练 & 错题变式题生成（本地兜底：离线 / 后台未发布内容包时也能玩）
// - 每日一练：按日期 + 学段确定性生成（同一天同一学段同一套题）
// - 错题变式题：根据错题类型生成「换数字 / 换干扰项」的同类新题
// =========================================================================

import { pinyin } from 'pinyin-pro'
import { getTermMeta } from '../data/curriculum.js'
import { localDateStr, hashSeed, mulberry32, shuffle, pickN, randInt } from '../../../shared/date-rng.mjs'
import { parseGradeNum } from '../../../shared/grade-stage.mjs'

export { localDateStr }

function makeOptions(answer, rnd, distractorPool = []) {
  const ans = String(answer)
  const opts = new Set([ans])
  const pool = shuffle(distractorPool.map(String).filter((x) => x !== ans), rnd)
  for (const p of pool) {
    if (opts.size >= 4) break
    opts.add(p)
  }
  let guard = 0
  const n = Number(ans)
  const isNum = ans.trim() !== '' && Number.isFinite(n)
  while (isNum && opts.size < 4 && guard++ < 60) {
    const delta = randInt(rnd, 1, Math.max(3, Math.ceil(Math.abs(n) * 0.3) + 2)) * (rnd() < 0.5 ? -1 : 1)
    const cand = n + delta
    if (cand >= 0 && cand !== n) opts.add(String(cand))
    else opts.add(String(n + opts.size + 1))
  }
  // 非数字题不拼接 "·" 造假选项
  return shuffle([...opts], rnd)
}

function formatDec(n) {
  return String(Number(n.toFixed(2)))
}

function gcd(a, b) {
  let x = Math.abs(a); let y = Math.abs(b)
  while (y) { const t = x % y; x = y; y = t }
  return x || 1
}

function genMathGrade4(rnd) {
  const kind = randInt(rnd, 0, 2)
  if (kind === 0) {
    // 两位小数加减
    const aInt = randInt(rnd, 120, 899)
    const bInt = randInt(rnd, 105, Math.max(120, aInt - 10))
    const isAdd = rnd() < 0.55
    const a = formatDec(aInt / 100)
    const b = formatDec(bInt / 100)
    const ansVal = isAdd ? (aInt + bInt) / 100 : (aInt - bInt) / 100
    const ans = formatDec(ansVal)
    const pool = [-1.0, -0.1, 0.1, 0.2, 1.0, -0.01, 0.01]
      .map((d) => ansVal + d)
      .filter((v) => v >= 0)
      .map(formatDec)
    return {
      subject: 'math',
      type: '小数计算',
      prompt: `${a} ${isAdd ? '+' : '−'} ${b} = ?`,
      answer: ans,
      options: makeOptions(ans, rnd, pool),
    }
  }
  if (kind === 1) {
    // 乘法分配律/凑整巧算
    const pairs = [[25, 4], [25, 8], [25, 12], [25, 16], [125, 8], [125, 4], [15, 20], [50, 14]]
    const [a, b] = pairs[randInt(rnd, 0, pairs.length - 1)]
    const ans = a * b
    const pool = [ans + 25, ans - 25, ans + 50, ans - 50, ans + 100, ans + 10].filter((v) => v > 0)
    return {
      subject: 'math',
      type: '凑整巧算',
      prompt: `${a} × ${b} = ?`,
      answer: String(ans),
      options: makeOptions(String(ans), rnd, pool),
    }
  }
  // 含括号四则混合运算
  const d = randInt(rnd, 2, 9)
  const q = randInt(rnd, 4, 15)
  const total = d * q
  const a = randInt(rnd, 10, total - 8)
  const b = total - a
  const pool = [q + 1, q - 1, q + 2, q - 2, q + 4, a + b].filter((v) => v > 0)
  return {
    subject: 'math',
    type: '混合运算',
    prompt: `(${a} + ${b}) ÷ ${d} = ?`,
    answer: String(q),
    options: makeOptions(String(q), rnd, pool),
  }
}

function genMathGrade56(rnd) {
  const kind = randInt(rnd, 0, 3)
  if (kind === 0) {
    // 小数乘除
    if (rnd() < 0.5) {
      const pairs = [[2.5, 0.4], [1.2, 0.5], [0.8, 1.25], [1.5, 0.6], [0.4, 3.5], [2.4, 0.5]]
      const [a, b] = pairs[randInt(rnd, 0, pairs.length - 1)]
      const ansVal = Number((a * b).toFixed(2))
      const ans = formatDec(ansVal)
      const pool = [ansVal + 0.1, ansVal + 0.5, ansVal * 10, Math.max(0.1, ansVal - 0.2)].map(formatDec)
      return { subject: 'math', type: '小数乘除', prompt: `${a} × ${b} = ?`, answer: ans, options: makeOptions(ans, rnd, pool) }
    }
    const d = randInt(rnd, 2, 9) / 10
    const q = randInt(rnd, 2, 12)
    const a = formatDec(d * q)
    const pool = [q + 1, q - 1, q + 2, q * 10].filter((v) => v > 0)
    return { subject: 'math', type: '小数乘除', prompt: `${a} ÷ ${formatDec(d)} = ?`, answer: String(q), options: makeOptions(String(q), rnd, pool) }
  }
  if (kind === 1) {
    // 同分母/简单异分母分数加减
    const cases = [
      { prompt: '1/2 + 1/4 = ?', n: 3, d: 4 },
      { prompt: '3/4 − 1/2 = ?', n: 1, d: 4 },
      { prompt: '1/3 + 1/6 = ?', n: 1, d: 2 },
      { prompt: '5/6 − 1/3 = ?', n: 1, d: 2 },
      { prompt: '2/5 + 1/5 = ?', n: 3, d: 5 },
      { prompt: '7/8 − 3/8 = ?', n: 1, d: 2 },
      { prompt: '1/2 + 1/3 = ?', n: 5, d: 6 },
      { prompt: '3/4 + 1/8 = ?', n: 7, d: 8 },
    ]
    const c = cases[randInt(rnd, 0, cases.length - 1)]
    const g = gcd(c.n, c.d)
    const ans = `${c.n / g}/${c.d / g}`
    const pool = ['1/2', '1/3', '1/4', '2/3', '3/4', '3/5', '5/6', '7/8', '2/5']
    return { subject: 'math', type: '分数计算', prompt: c.prompt, answer: ans, options: makeOptions(ans, rnd, pool) }
  }
  if (kind === 2) {
    // 简易一元一次方程
    const a = randInt(rnd, 2, 6)
    const x = randInt(rnd, 2, 12)
    const b = randInt(rnd, 3, 18)
    const c = a * x + b
    const pool = [x + 1, x - 1, x + 2, x + 3].filter((v) => v > 0)
    return { subject: 'math', type: '简易方程', prompt: `${a}x + ${b} = ${c}，x = ?`, answer: String(x), options: makeOptions(String(x), rnd, pool) }
  }
  // 百分数与折扣
  const prices = [100, 120, 150, 200, 250, 300, 400, 500]
  const discounts = [[8, '八折'], [7, '七折'], [9, '九折'], [6, '六折'], [5, '五折']]
  const price = prices[randInt(rnd, 0, prices.length - 1)]
  const [rate, label] = discounts[randInt(rnd, 0, discounts.length - 1)]
  const ans = Math.round((price * rate) / 10)
  const pool = [ans + 10, ans - 10, ans + 20, Math.round(price * 0.5), price - ans].filter((v) => v > 0)
  return { subject: 'math', type: '百分数折扣', prompt: `原价 ${price} 元的商品打${label}是多少元？`, answer: String(ans), options: makeOptions(String(ans), rnd, pool) }
}

function genMathQuestion(termId, rnd, capabilities = null) {
  const grade = parseGradeNum(termId)
  if (grade >= 5 && rnd() < 0.75) return genMathGrade56(rnd)
  if (grade === 4 && rnd() < 0.65) return genMathGrade4(rnd)
  const caps = Array.isArray(capabilities) && capabilities.length ? capabilities : getTermMeta(termId).capabilities.math
  let a, b, ans, op
  if (caps.includes('div_table') && rnd() < 0.4) {
    b = randInt(rnd, 2, 9)
    ans = randInt(rnd, 2, 9)
    a = b * ans
    op = '÷'
  } else if (caps.includes('mul_table') && (termId === 'g2_s1' || rnd() < 0.5)) {
    a = randInt(rnd, 2, 9)
    b = randInt(rnd, 2, 9)
    ans = a * b
    op = '×'
  } else {
    const max = caps.includes('within_10000') ? 1000 : (caps.includes('add_sub_100') || caps.includes('fill_blank_100') || termId === 'g1_s2' ? 100 : 20)
    if (rnd() < 0.55) {
      a = randInt(rnd, 1, max - 1)
      b = randInt(rnd, 1, max - a)
      ans = a + b
      op = '+'
    } else {
      a = randInt(rnd, 2, max)
      b = randInt(rnd, 1, a)
      ans = a - b
      op = '-'
    }
  }
  const pool = []
  for (let d = -6; d <= 6; d++) {
    if (d !== 0 && ans + d >= 0) pool.push(ans + d)
  }
  return {
    subject: 'math',
    type: '每日口算',
    prompt: `${a} ${op} ${b} = ?`,
    answer: String(ans),
    options: makeOptions(String(ans), rnd, pool),
  }
}

function pickPoemNextLine(cur, rnd) {
  const candidates = []
  for (const poem of cur.poems || []) {
    const lines = String(poem.fullText || '')
      .replace(/^《[^》]+》[^。！？]*[。！？]/, '')
      .split(/[。！？]/)
      .map((s) => s.trim())
      .filter((s) => s.includes('，') && s.length >= 6)
    for (const seg of lines) {
      const parts = seg.split('，').map((x) => x.trim()).filter(Boolean)
      if (parts.length >= 2 && parts[0].length >= 4 && parts[1].length >= 4) {
        candidates.push({ first: parts[0], second: parts[1], title: poem.title })
      }
    }
  }
  if (!candidates.length) return null
  const picked = candidates[randInt(rnd, 0, candidates.length - 1)]
  const distractors = pickN(
    candidates.filter((c) => c.second !== picked.second).map((c) => c.second),
    rnd,
    6,
  )
  if (distractors.length < 3) return null
  return {
    subject: 'chinese',
    type: '古诗接龙',
    prompt: `“${picked.first}，” 的下一句是？`,
    answer: picked.second,
    options: makeOptions(picked.second, rnd, distractors),
  }
}

function pickGardenQuestion(cur, rnd) {
  const entries = (cur.chineseUnits || [])
    .flatMap((u) => (Array.isArray(u.garden) ? u.garden : []))
    .filter((g) => g && g.text && g.note && g.text.length >= 4)
  if (entries.length < 4) return null
  const picked = entries[randInt(rnd, 0, entries.length - 1)]
  const distractors = pickN(
    entries.filter((g) => g.text !== picked.text).map((g) => g.text),
    rnd,
    6,
  )
  return {
    subject: 'chinese',
    type: '语文园地',
    prompt: `哪句名言/积累的意思接近：“${String(picked.note).slice(0, 32)}”？`,
    answer: picked.text,
    options: makeOptions(picked.text, rnd, distractors),
  }
}

function genChineseQuestions(cur, rnd, count = 3, termId = 'g1_s1') {
  const grade = parseGradeNum(termId)
  const out = []
  if (grade >= 3) {
    const poemQ = pickPoemNextLine(cur, rnd)
    if (poemQ) out.push(poemQ)
    const gardenQ = pickGardenQuestion(cur, rnd)
    if (gardenQ && out.length < count) out.push(gardenQ)
  }
  const remain = count - out.length
  if (remain <= 0) return out
  const pairs = []
  const seen = new Set()
  for (const poem of cur.poems || []) {
    for (const line of poem.lines || []) {
      for (const pair of line || []) {
        const ch = pair?.[0]
        const py = pair?.[1]
        if (ch && py && /[\u4e00-\u9fa5]/.test(ch) && !seen.has(ch)) {
          seen.add(ch)
          pairs.push({ ch, py })
        }
      }
    }
  }
  const hanziPool = [...new Set([...(cur.hanzi || []), ...pairs.map((p) => p.ch)])].filter((c) => /[\u4e00-\u9fa5]/.test(c))
  if (grade <= 2 && pairs.length >= 4) {
    const chosen = pickN(pairs, rnd, Math.min(remain, pairs.length))
    for (const item of chosen) {
      const distractors = pickN(hanziPool.filter((c) => c !== item.ch), rnd, 6)
      out.push({
        subject: 'chinese',
        type: '看拼音选字',
        prompt: `“${item.py}” 是哪个字的读音？`,
        answer: item.ch,
        options: makeOptions(item.ch, rnd, distractors),
      })
    }
  }
  if (out.length < count) {
    const words = [...new Set(cur.dictation || [])].filter((w) => typeof w === 'string' && w.length >= 1)
    const chosen = pickN(words, rnd, count - out.length)
    for (const word of chosen) {
      const distractors = pickN(words.filter((w) => w !== word), rnd, 6)
      const py = pinyin(word, { toneType: 'symbol' })
      out.push({
        subject: 'chinese',
        type: '看拼音选字',
        prompt: `看拼音“${py}”，选出正确的字词`,
        audioText: word,
        audioKey: `dict_${word}`,
        answer: word,
        options: makeOptions(word, rnd, distractors),
      })
    }
  }
  return out
}

function genEnglishQuestions(cur, rnd, count = 3) {
  const words = (cur.english || []).filter((w) => w && w.word && w.cn)
  if (words.length < 2) return []
  const chosen = pickN(words, rnd, Math.min(count, words.length))
  const label = (x) => `${x.emoji || '🌟'} ${x.cn}`
  return chosen.map((w) => {
    const answer = label(w)
    const distractors = words.filter((x) => x.word !== w.word).map(label)
    return {
      subject: 'english',
      type: '英语单词',
      prompt: `“${w.word}” 的中文意思是？`,
      answer,
      options: makeOptions(answer, rnd, distractors),
    }
  })
}

/** 本地生成每日一练（与后端 content-pipeline 的规则保持一致，但各自独立可用） */
export function buildDailyQuestionsLocal(cur, dateStr, termId = 'g1_s1') {
  const rnd = mulberry32(hashSeed(`daily:${dateStr}:${termId}`))
  const questions = [
    ...Array.from({ length: 4 }, () => genMathQuestion(termId, rnd, cur?.capabilities?.math)),
    ...genChineseQuestions(cur || {}, rnd, 3, termId),
    ...genEnglishQuestions(cur || {}, rnd, 3),
  ]
  return questions.map((q, i) => ({ id: `q${i + 1}`, ...q }))
}

// -------------------------------------------------------------------------
// 错题变式题
// -------------------------------------------------------------------------
function isChinese(ch) {
  return /[\u4e00-\u9fa5]/.test(ch || '')
}

function variantMath(item, rnd) {
  const prompt = String(item.prompt || '')
  // 1) 填括号题：a + ( ) = sum
  const blankMatch = /(\d+)\s*\+\s*\(\s*\)\s*=\s*(\d+)/.exec(prompt)
  if (blankMatch) {
    const origSum = Number(blankMatch[2])
    const max = origSum > 20 ? 100 : 20
    const sum = randInt(rnd, 6, max)
    const a = randInt(rnd, 1, sum - 1)
    const ans = sum - a
    const pool = []
    for (let d = -5; d <= 5; d++) if (d !== 0 && ans + d >= 0) pool.push(ans + d)
    return {
      subject: 'math',
      type: '填括号变式',
      prompt: `${a} + ( ) = ${sum}`,
      answer: String(ans),
      options: makeOptions(String(ans), rnd, pool),
    }
  }
  // 2) 三项混合运算：a × b ± c
  const mixedMatch = /(\d+)\s*[×x*]\s*(\d+)\s*([+\-])\s*(\d+)/.exec(prompt)
  if (mixedMatch) {
    const op = mixedMatch[3]
    const a = randInt(rnd, 2, 9)
    const b = randInt(rnd, 2, 9)
    const prod = a * b
    const c = op === '+' ? randInt(rnd, 1, 15) : randInt(rnd, 1, Math.max(1, prod - 1))
    const ans = op === '+' ? prod + c : prod - c
    const pool = []
    for (let d = -6; d <= 6; d++) if (d !== 0 && ans + d >= 0) pool.push(ans + d)
    return {
      subject: 'math',
      type: '混合运算变式',
      prompt: `${a} × ${b} ${op} ${c} = ?`,
      answer: String(ans),
      options: makeOptions(String(ans), rnd, pool),
    }
  }
  // 3) 若含 3 个及以上运算数，避免错误截断，直接回退原题打乱选项
  if ((prompt.match(/[+\-×x*÷/]/g) || []).length >= 2) return null

  const m = /(\d+)\s*([+\-×x*÷/])\s*(\d+)/.exec(prompt)
  if (!m) return null
  let op = m[2] === 'x' || m[2] === '*' ? '×' : m[2] === '/' ? '÷' : m[2]
  const origA = Number(m[1])
  const origB = Number(m[3])
  let a, b
  let guard = 0
  do {
    if (op === '×') {
      a = randInt(rnd, 2, 9)
      b = randInt(rnd, 2, 9)
    } else if (op === '÷') {
      b = randInt(rnd, 2, 9)
      const q = randInt(rnd, 2, 9)
      a = b * q
    } else {
      const max = Math.max(20, origA, origB) >= 50 ? 100 : 20
      if (op === '+') {
        a = randInt(rnd, 1, max - 1)
        b = randInt(rnd, 1, max - a)
      } else {
        a = randInt(rnd, 2, max)
        b = randInt(rnd, 1, a)
      }
    }
    guard++
  } while (guard < 20 && a === origA && b === origB)
  const ans = op === '×' ? a * b : op === '÷' ? Math.round(a / b) : op === '+' ? a + b : a - b
  const pool = []
  for (let d = -6; d <= 6; d++) {
    if (d !== 0 && ans + d >= 0) pool.push(ans + d)
  }
  return {
    subject: 'math',
    type: '数学变式题',
    prompt: `${a} ${op} ${b} = ?`,
    answer: String(ans),
    options: makeOptions(String(ans), rnd, pool),
  }
}

function variantEnglish(item, cur, rnd) {
  const m = /["“]([^"”]+)["”]/.exec(item.prompt || '')
  const word = m?.[1]?.trim().toLowerCase()
  const words = (cur.english || []).filter((w) => w && w.word && w.cn)
  const target = word ? words.find((w) => String(w.word).toLowerCase() === word) : null
  if (!target || words.length < 2) return null
  const label = (x) => `${x.emoji || '🌟'} ${x.cn}`
  const answer = label(target)
  const distractors = words.filter((x) => x.word !== target.word).map(label)
  return {
    subject: 'english',
    type: '英语变式题',
    prompt: `“${target.word}” 的中文意思是？`,
    answer,
    options: makeOptions(answer, rnd, distractors),
  }
}

function variantChinese(item, cur, rnd) {
  if (item.type === '语文听写') {
    const m = /“([^”]+)”/.exec(item.prompt || '')
    const word = item.answer || m?.[1] || ''
    const words = [...new Set([...(cur.dictation || []), word])].filter((w) => typeof w === 'string' && w && w !== word)
    if (word && words.length >= 1) {
      const py = pinyin(word, { toneType: 'symbol' })
      return {
        subject: 'chinese',
        type: '听写变式题',
        prompt: `看拼音“${py}”，选出正确的字词`,
        audioText: word,
        audioKey: `dict_${word}`,
        answer: word,
        options: makeOptions(word, rnd, words),
      }
    }
  }
  // 识字类：沿用原题但打乱选项，保证仍然可练
  if (Array.isArray(item.options) && item.options.length >= 2 && item.answer) {
    return {
      subject: 'chinese',
      type: `${item.type || '语文'} · 再练`,
      prompt: item.prompt,
      answer: item.answer,
      options: shuffle([...new Set([item.answer, ...item.options])], rnd).slice(0, 4),
    }
  }
  return null
}

/**
 * 根据错题列表生成变式题（最多 limit 题）
 * @param {Array} wrongQuestions store.profile.wrongQuestions
 * @param {Object} cur 当前学段题库（扁平结构）
 * @param {number} limit
 */
export function buildReviewQuestions(wrongQuestions = [], cur = {}, limit = 5, dateStr = '') {
  const today = dateStr || localDateStr()
  const rnd = mulberry32(hashSeed(`review:${today}:${wrongQuestions.length}`))
  const list = Array.isArray(wrongQuestions) ? wrongQuestions : []
  const due = list.filter((q) => {
    const rv = q.review || {}
    if (rv.mastered) return false
    return !rv.dueDate || rv.dueDate <= today
  })
  const source = due.length ? due : list.filter((q) => !q.review?.mastered)
  const chosen = pickN(source, rnd, Math.min(limit, source.length))
  const out = []
  for (const item of chosen) {
    let q = null
    const subject = item.subject || (String(item.type || '').includes('数学') ? 'math' : String(item.type || '').includes('英语') ? 'english' : 'chinese')
    if (subject === 'math') q = variantMath(item, rnd)
    else if (subject === 'english') q = variantEnglish(item, cur, rnd)
    else q = variantChinese(item, cur, rnd)
    if (!q && Array.isArray(item.options) && item.options.length >= 2) {
      q = {
        subject,
        type: `${item.type || '错题'} · 再练`,
        prompt: item.prompt,
        answer: item.answer,
        options: shuffle([...new Set([item.answer, ...item.options])], rnd).slice(0, 4),
      }
    }
    if (!q) continue
    out.push({ id: `rv-${item.id}`, wrongId: item.id, sourcePrompt: item.prompt, ...q })
  }
  return out
}

export function countDueWrong(wrongQuestions = [], dateStr = '') {
  const today = dateStr || localDateStr()
  return (wrongQuestions || []).filter((q) => {
    const rv = q.review || {}
    if (rv.mastered) return false
    return !rv.dueDate || rv.dueDate <= today
  }).length
}

export function addDaysStr(dateStr, n) {
  const d = new Date(`${dateStr}T00:00:00`)
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
