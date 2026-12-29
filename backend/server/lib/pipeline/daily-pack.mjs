// =========================================================================
// 每日一练与每周专题内容生成（数学/语文/英语题生成与选项构造）
// =========================================================================
import { pinyin } from 'pinyin-pro'
import { flattenTerm, termMeta } from '../term-format.mjs'
import { localDateStr, hashSeed, mulberry32, shuffle } from '../../../../shared/date-rng.mjs'
import { addDays, pickN, randInt } from './weekly-topic.mjs'

function makeOptions(answer, rnd, distractorPool = []) {
  const opts = new Set([String(answer)])
  const pool = shuffle(distractorPool.map(String).filter((x) => x !== String(answer)), rnd)
  for (const p of pool) {
    if (opts.size >= 4) break
    opts.add(p)
  }
  let guard = 0
  const n = Number(answer)
  const isNum = String(answer).trim() !== '' && Number.isFinite(n)
  while (isNum && opts.size < 4 && guard++ < 60) {
    const delta = randInt(rnd, 1, Math.max(3, Math.ceil(Math.abs(n) * 0.3) + 2)) * (rnd() < 0.5 ? -1 : 1)
    const cand = n + delta
    if (cand >= 0 && cand !== n) opts.add(String(cand))
    else opts.add(String(n + opts.size + 1))
  }
  // 非数字题严禁拼接 "·" 造假选项，直接返回去重后的真实选项
  return shuffle([...opts], rnd)
}

function genMathQuestion(termId, rnd, capabilities = []) {
  const caps = Array.isArray(capabilities) && capabilities.length ? capabilities : termMeta(termId).capabilities.math
  let a, b, ans, op
  if (caps.includes('div_table') && rnd() < 0.45) {
    b = randInt(rnd, 2, 9)
    ans = randInt(rnd, 2, 9)
    a = b * ans
    op = '÷'
  } else if (caps.includes('mul_table') && (termId === 'g2_s1' || rnd() < 0.55)) {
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
  const prompt = `${a} ${op} ${b} = ?`
  const pool = []
  for (let d = -6; d <= 6; d++) {
    if (d !== 0 && ans + d >= 0) pool.push(ans + d)
  }
  return {
    subject: 'math',
    type: '每日口算',
    prompt,
    answer: String(ans),
    options: makeOptions(String(ans), rnd, pool),
  }
}

function genChineseQuestions(flat, rnd, count = 3) {
  const pairs = []
  const seen = new Set()
  for (const poem of flat.poems || []) {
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
  const pool = [...new Set([...(flat.hanzi || []), ...pairs.map((p) => p.ch)])].filter((c) => /[\u4e00-\u9fa5]/.test(c))
  const out = []
  if (pairs.length >= 4) {
    const chosen = pickN(pairs, rnd, Math.min(count, pairs.length))
    for (const item of chosen) {
      const distractors = pickN(pool.filter((c) => c !== item.ch), rnd, 6)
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
    const words = [...new Set(flat.dictation || [])].filter((w) => typeof w === 'string' && w.length >= 1)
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

function genEnglishQuestions(flat, rnd, count = 3) {
  const words = (flat.english || []).filter((w) => w && w.word && w.cn)
  if (words.length < 2) return []
  const chosen = pickN(words, rnd, Math.min(count, words.length))
  return chosen.map((w) => {
    const label = (x) => `${x.emoji || '🌟'} ${x.cn}`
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

function genDailyQuestions(term, dateStr) {
  const flat = flattenTerm(term)
  const termId = term.id || 'g1_s1'
  const rnd = mulberry32(hashSeed(`daily:${dateStr}:${termId}`))
  const questions = [
    ...Array.from({ length: 4 }, () => genMathQuestion(termId, rnd, term?.capabilities?.math)),
    ...genChineseQuestions(flat, rnd, 3),
    ...genEnglishQuestions(flat, rnd, 3),
  ]
  return questions.map((q, i) => ({ id: `q${i + 1}`, ...q }))
}

function buildWeeklyContent(theme, rnd) {
  const words = theme.words || []
  const quiz = []
  if (words.length >= 4) {
    const w1 = words[0]
    if (w1.en) {
      quiz.push({
        prompt: `“${w1.text}” 的英文是？`,
        answer: w1.en,
        options: shuffle([...new Set([w1.en, ...words.slice(1, 4).map((w) => w.en).filter(Boolean)])], rnd),
      })
    }
    const w2 = words[1] || words[0]
    if (w2.en) {
      quiz.push({
        prompt: `“${w2.en}” 的中文意思是？`,
        answer: w2.text,
        options: shuffle([...new Set([w2.text, ...words.filter((w) => w.text !== w2.text).slice(0, 3).map((w) => w.text)])], rnd),
      })
    }
  }
  return {
    theme: {
      id: theme.id,
      title: theme.title,
      emoji: theme.emoji,
      intro: theme.intro,
      words,
      source: theme.source,
    },
    quiz,
  }
}

// -------------------------------------------------------------------------
// 持久化存储与对外 API
// -------------------------------------------------------------------------

export { genDailyQuestions, buildWeeklyContent }
