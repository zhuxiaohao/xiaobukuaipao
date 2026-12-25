// 语文听音选字、拼音、英语与古诗出题
import { randInt, pick, shuffle, makeOptions } from './helpers.js'

function buildChineseQuestions(level) {
  const chars = (level.chars || []).filter(Boolean)
  if (!chars.length) return []
  const sameLesson = chars
  const unitChars = level.unitChars || []
  const termChars = level.termChars || []
  return chars.map((ch) => {
    const others = sameLesson.filter((c) => c !== ch)
    const options = makeOptions(
      ch,
      [shuffle(others), shuffle(unitChars), shuffle(termChars), '一二三四五六七八九十'.split('')],
      4,
    )
    return {
      subject: 'chinese',
      type: '语文识字',
      prompt: '🔊 点喇叭听一听，选出你听到的字',
      audioText: ch,
      audioKey: `hz_${ch}`,
      lang: 'zh-CN',
      rate: 0.8,
      answer: ch,
      options,
      wrongPrompt: `听音选字：${level.title}`,
    }
  })
}

// ---------------- 语文：汉语拼音课 ----------------
function buildPinyinQuestions(level) {
  const letters = (level.letters || []).slice()
  if (!letters.length) return []
  const category = level.category || '韵母'
  const allPinyin = level.allPinyin || []
  const sameCatOther = allPinyin
    .filter((p) => p.id !== level.itemId && p.category === category)
    .flatMap((p) => p.letters || [])
  const otherCatAll = allPinyin
    .filter((p) => p.category !== category)
    .flatMap((p) => p.letters || [])
  const allOther = allPinyin.filter((p) => p.id !== level.itemId).flatMap((p) => p.letters || [])

  const consonants = [...new Set(allPinyin.filter((p) => p.category === '声母').flatMap((p) => p.letters || []))]
  const vowels = [...new Set(allPinyin.filter((p) => p.category === '韵母').flatMap((p) => p.letters || []))]

  const qs = []

  // 题型①：听音找出本课新学的字母（最多 3 题）
  const heard = shuffle(letters).slice(0, 3)
  for (const letter of heard) {
    const options = makeOptions(letter, [shuffle(sameCatOther), shuffle(allOther), shuffle(otherCatAll)], 4)
    qs.push({
      subject: 'chinese',
      type: '语文拼音',
      prompt: '🔊 听一听，找出本课新学的字母',
      audioText: letter,
      audioKey: null,
      lang: 'zh-CN',
      rate: 0.75,
      answer: letter,
      options,
      wrongPrompt: `拼音课「${level.title}」：找出听到的字母`,
    })
  }

  // 题型②：声母 / 韵母归类（补足每关 5 题；声母、韵母交替，答案不重复）
  const needClassify = Math.max(0, 5 - qs.length)
  if (needClassify && consonants.length >= 3 && vowels.length >= 3) {
    const used = new Set(qs.map((q) => q.answer))
    const cnQueue = shuffle(consonants.filter((c) => !used.has(c)))
    const vQueue = shuffle(vowels.filter((v) => !used.has(v)))
    for (let i = 0; i < needClassify; i++) {
      const isConsonant = i % 2 === 0
      const queue = isConsonant ? cnQueue : vQueue
      const opposite = isConsonant ? vowels : consonants
      const answer = queue.shift() || pick(isConsonant ? consonants : vowels)
      used.add(answer)
      const label = isConsonant ? '声母' : '韵母'
      const prompt = `哪一个字母是${label}？`
      qs.push({
        subject: 'chinese',
        type: '语文拼音',
        prompt,
        answer,
        options: makeOptions(answer, [shuffle(opposite)], 4),
        wrongPrompt: `拼音课「${level.title}」：${prompt}`,
      })
    }
  }

  return shuffle(qs)
}

// ---------------- 数学：章节出题器 ----------------

function buildEnglishQuestions(level, cur) {
  const words = level.words || []
  if (!words.length) return []

  const allWords = []
  const seen = new Set()
  for (const u of cur.englishUnits || []) {
    for (const w of u.words || []) {
      const k = String(w.word || '').toLowerCase()
      if (!k || seen.has(k)) continue
      seen.add(k)
      allWords.push(w)
    }
  }

  const shuffled = shuffle(words)
  const picks = []
  for (let i = 0; i < 5; i++) picks.push(shuffled[i % shuffled.length])

  return picks.map((w, idx) => {
    const kind = idx % 2 === 0 ? 'cn2en' : 'en2cn'
    if (kind === 'cn2en') {
      const answer = String(w.word || '')
      const pool = shuffle([...words.map((x) => x.word), ...allWords.map((x) => x.word)])
      const prompt = `${w.emoji || '🔤'} ${w.cn || ''}`.trim()
      return {
        subject: 'english',
        type: '英语单词',
        prompt,
        answer,
        options: makeOptions(answer, [pool], 4),
        wrongPrompt: `看中文选英文：${prompt}`,
      }
    }
    const answer = `${w.emoji || ''} ${w.cn || ''}`.trim()
    const pool = shuffle([...words, ...allWords]).map((x) => `${x.emoji || ''} ${x.cn || ''}`.trim())
    return {
      subject: 'english',
      type: '英语单词',
      prompt: String(w.word || ''),
      audioText: String(w.word || ''),
      audioKey: `en_${String(w.word || '').toLowerCase()}`,
      lang: 'en-US',
      rate: 0.85,
      answer,
      options: makeOptions(answer, [pool], 4),
      wrongPrompt: `“${w.word}” 的意思是？`,
    }
  })
}

// ---------------- 古诗：接句 + 补字 ----------------
function lineText(line) {
  if (!Array.isArray(line)) return ''
  return line.map((pair) => (Array.isArray(pair) ? pair[0] : pair)).join('')
}

function lineChars(line) {
  if (!Array.isArray(line)) return []
  return line
    .map((pair) => (Array.isArray(pair) ? pair[0] : pair))
    .filter((ch) => /[\u4e00-\u9fa5]/.test(ch))
}

function buildPoemQuestions(level, cur) {
  const poems = cur.poems || []
  const poem = poems.find((p) => p.title === (level.poemTitle || level.title))
  if (!poem || !Array.isArray(poem.lines)) return []

  const lines = poem.lines.map(lineText).filter((s) => s.trim())
  const allChars = [...new Set(poem.lines.flatMap(lineChars))]
  const otherPoemLines = []
  const otherPoemChars = []
  for (const p of poems) {
    if (p === poem || p.title === poem.title) continue
    for (const line of p.lines || []) {
      const t = lineText(line)
      if (t) otherPoemLines.push(t)
      otherPoemChars.push(...lineChars(line))
    }
  }
  const termChars = cur.hanzi || cur.dictation || []
  const qs = []

  // 题型 A · 接句（短诗 ≤2 句不出接句，全部出补字）
  if (lines.length > 2) {
    const pairs = []
    for (let i = 0; i < lines.length - 1; i++) pairs.push(i)
    for (const i of shuffle(pairs).slice(0, 2)) {
      const answer = lines[i + 1]
      const samePoemOthers = lines.filter((t, idx) => idx !== i && idx !== i + 1 && t !== answer)
      qs.push({
        subject: 'poem',
        type: '古诗接句',
        variant: 'join',
        prompt: `“${lines[i]}” 的下一句是？`,
        answer,
        options: makeOptions(answer, [shuffle(samePoemOthers), shuffle(otherPoemLines)], 4),
        wrongPrompt: `古诗接句《${poem.title}》：${lines[i]}`,
      })
    }
  }

  // 题型 B · 补字（常规 3 题，短诗按可用字补足）
  const blankCount = lines.length > 2 ? 3 : 5
  for (const ch of shuffle(allChars).slice(0, Math.min(blankCount, allChars.length))) {
    const line = lines.find((t) => t.includes(ch)) || ''
    const blanked = line.replace(ch, '__')
    const options = makeOptions(
      ch,
      [shuffle(allChars.filter((c) => c !== ch)), shuffle(otherPoemChars), shuffle(termChars), '一二三四五六七八九十'.split('')],
      4,
    )
    qs.push({
      subject: 'poem',
      type: '古诗接句',
      variant: 'fill',
      prompt: `补全诗句：${blanked}`,
      answer: ch,
      options,
      wrongPrompt: `古诗填字《${poem.title}》：${blanked}`,
    })
  }

  return shuffle(qs)
}

export { buildChineseQuestions, buildPinyinQuestions, buildEnglishQuestions, buildPoemQuestions }
