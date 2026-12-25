// =========================================================================
// 闯关小游戏：纯函数（教材目录 → 关卡，关卡 → 题目）
// - 不依赖 Vue / store，可直接用 node 做数据校验
// - 关卡结构完全由 textbookToc 决定；curriculum 只提供出题素材
// - 数学关卡优先由参数化引擎出题（engineChallengeAdapter），未映射时回退 MATH_GENS
// =========================================================================
import { buildEngineChallengeQuestions } from './engineChallengeAdapter.js'

// -------------------------------------------------------------------------
// 基础工具
// -------------------------------------------------------------------------
function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)]
}

function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** 去重、含答案、最多 count 个选项（按 pools 优先级补齐） */
function makeOptions(answer, pools, count = 4) {
  const ans = String(answer)
  const out = [ans]
  outer: for (const pool of pools || []) {
    for (const c of pool || []) {
      if (out.length >= count) break outer
      const s = String(c)
      if (!s || s === ans || out.includes(s)) continue
      out.push(s)
    }
  }
  return shuffle(out)
}

function nearbyNumbers(ans, { min = 0, max = 100, spread = 5, count = 10 } = {}) {
  const out = []
  for (let d = 1; out.length < count && d <= spread + 6; d++) {
    const up = ans + d
    const down = ans - d
    if (up <= max) out.push(up)
    if (down >= min) out.push(down)
  }
  return shuffle(out)
}

function numOptions(answer, opts = {}) {
  const ans = Number(answer)
  return makeOptions(ans, [nearbyNumbers(ans, opts)], 4)
}

// -------------------------------------------------------------------------
// 星级与奖励（按错题数，适配 2~7 题不同题数）
// -------------------------------------------------------------------------
export function rateLevel(correct, total) {
  if (!total || correct <= 0) return 0
  const wrong = total - correct
  if (wrong === 0) return 3
  if (wrong === 1) return 2
  if (wrong === 2) return 1
  return 0
}

export function levelReward(stars) {
  if (stars >= 3) return 6
  if (stars === 2) return 4
  if (stars === 1) return 2
  return 0
}

/** 闯关科目 → 学习统计/错题本使用的学科字段（古诗归语文） */
export function statSubject(subject) {
  if (subject === 'math') return 'math'
  if (subject === 'english') return 'english'
  return 'chinese'
}

export function levelKey(termId, subject, itemId) {
  return `${termId}::${subject}::${itemId}`
}

/**
 * 关卡 → 玩法模板（只决定渲染皮肤与交互，不改变题目内容）
 * - math_bridge：数学过河搭桥
 * - chinese_orchard：语文课文/园地听音摘字
 * - poem_scroll：古诗补卷
 * - quiz：拼音课 / 英语等标准答题
 */
export function resolveLevelMode(level) {
  if (!level) return 'quiz'
  if (level.subject === 'math') return 'math_bridge'
  if (
    level.subject === 'chinese' &&
    (level.kind === 'lesson' || level.kind === 'garden' || level.kind === 'prose' || level.kind === 'reading')
  ) {
    return 'chinese_orchard'
  }
  if (level.subject === 'poem') return 'poem_scroll'
  return 'quiz'
}

// -------------------------------------------------------------------------
// 目录 → 关卡
// -------------------------------------------------------------------------
function stripNumber(title) {
  return String(title || '').replace(/^\s*\d+\s*[.、]?\s*/, '').trim()
}

function titleKey(title) {
  return stripNumber(title)
    .replace(/[（(].*?[)）]/g, '')
    .replace(/\s+/g, '')
}

function findLesson(lessonMap, rawTitle) {
  const raw = String(rawTitle || '').trim()
  if (!raw) return null
  return lessonMap.get(raw) || lessonMap.get('#' + titleKey(raw)) || null
}

/**
 * 依据教材目录生成当前学期的闯关科目/分组/关卡
 * @returns {{ termId: string, subjects: Array }}
 */
export function buildChallengeSubjects(cur, toc, termId) {
  if (!cur || !toc) return { termId, subjects: [] }
  const subjects = []

  // ---------------- 语文 ----------------
  const lessonMap = new Map()
  for (const u of cur.chineseUnits || []) {
    for (const l of u.lessons || []) {
      const entry = {
        title: l.title,
        chars: Array.isArray(l.chars) ? l.chars.filter(Boolean) : [],
        unitId: u.id,
        unitTitle: u.title,
      }
      lessonMap.set(String(l.title || '').trim(), entry)
      const tk = titleKey(l.title)
      if (tk && !lessonMap.has('#' + tk)) lessonMap.set('#' + tk, entry)
    }
  }
  const termHanzi = Array.isArray(cur.hanzi) ? cur.hanzi : cur.dictation || []

  const pinyinPool = []
  for (const g of toc.chinese?.groups || []) {
    for (const it of g.items || []) {
      if (it.kind === 'pinyin') {
        pinyinPool.push({
          id: it.id,
          letters: Array.isArray(it.letters) ? [...it.letters] : [],
          category: it.category || '韵母',
        })
      }
    }
  }

  // 目录条目自带 chars 的（我上学了 / 快乐读书吧 / 天地人）优先用 TOC 认读字，
  // 其余课文/园地仍从写字表素材取字；取不到字的条目直接不生成关卡（不进地图）
  const tocCnGroups = toc.chinese?.groups || []
  const cnGroups = tocCnGroups.length
    ? tocCnGroups
        .map((g) => {
          const unitChars = (cur.chineseUnits || [])
            .find((u) => u.id === g.id)
            ?.lessons?.flatMap((l) => l.chars || []) || []
          const items = (g.items || [])
            .map((it) => {
              const base = {
                key: levelKey(termId, 'chinese', it.id),
                itemId: it.id,
                subject: 'chinese',
                title: it.title,
                kind: it.kind,
                groupId: g.id,
                groupTitle: g.title,
              }
              if (it.kind === 'pinyin') {
                const letters = Array.isArray(it.letters) ? [...it.letters] : []
                return {
                  ...base,
                  playable: letters.length > 0,
                  placeholder: letters.length === 0,
                  letters,
                  category: it.category || '韵母',
                  allPinyin: pinyinPool,
                }
              }
              if (it.kind === 'lesson' || it.kind === 'garden' || it.kind === 'prose' || it.kind === 'reading') {
                const tocChars = Array.isArray(it.chars) ? it.chars.filter(Boolean) : []
                const found = tocChars.length ? null : findLesson(lessonMap, it.matchTitle || it.title)
                const chars = tocChars.length ? [...tocChars] : found ? [...found.chars] : []
                const playable = chars.length > 0
                return {
                  ...base,
                  playable,
                  placeholder: !playable,
                  chars,
                  unitChars: playable ? unitChars : [],
                  termChars: termHanzi,
                }
              }
              return { ...base, playable: false, placeholder: true }
            })
            .filter((lv) => lv.playable)
          return { id: g.id, title: g.title, items }
        })
        .filter((g) => g.items.length)
    : (cur.chineseUnits || [])
        .map((u) => {
          const unitChars = (u.lessons || []).flatMap((l) => (Array.isArray(l.chars) ? l.chars.filter(Boolean) : []))
          const items = (u.lessons || [])
            .map((l, idx) => {
              const chars = Array.isArray(l.chars) ? l.chars.filter(Boolean) : []
              if (!chars.length) return null
              const itemId = `${u.id}_l${idx + 1}`
              return {
                key: levelKey(termId, 'chinese', itemId),
                itemId,
                subject: 'chinese',
                title: l.title,
                kind: 'lesson',
                groupId: u.id,
                groupTitle: u.title,
                playable: true,
                placeholder: false,
                chars,
                unitChars,
                termChars: termHanzi,
              }
            })
            .filter(Boolean)
          return { id: u.id, title: u.title, items }
        })
        .filter((g) => g.items.length)
  subjects.push({ id: 'chinese', label: '语文', icon: '📖', groups: cnGroups })

  // ---------------- 数学 ----------------
  const mathItems = (toc.math?.chapters || []).map((ch) => ({
    key: levelKey(termId, 'math', ch.id),
    itemId: ch.id,
    subject: 'math',
    title: ch.title,
    subtitle: ch.subtitle || '',
    kind: ch.kind || 'math_game',
    groupTitle: ch.group || '',
    templateIds: Array.isArray(ch.templateIds) ? ch.templateIds : undefined,
    termId,
    playable: true,
    placeholder: false,
  }))
  // 若目录带 group 字段，按单元自动分组展示；否则保持单组兼容
  const hasMathGroups = mathItems.some((it) => it.groupTitle)
  let mathGroups
  if (hasMathGroups) {
    const map = new Map()
    for (const it of mathItems) {
      const gName = it.groupTitle || toc.math?.title || '数学章节'
      if (!map.has(gName)) map.set(gName, { id: `mg_${map.size}`, title: gName, items: [] })
      map.get(gName).items.push(it)
    }
    mathGroups = Array.from(map.values())
  } else {
    mathGroups = [{ id: 'math', title: toc.math?.title || '数学章节', items: mathItems }]
  }
  subjects.push({
    id: 'math',
    label: '数学',
    icon: '🧮',
    groups: mathGroups,
  })

  // ---------------- 英语 ----------------
  const enUnitMap = new Map((cur.englishUnits || []).map((u) => [u.id, u]))
  const enItems = []
  const tocEnUnits = toc.english?.units || []
  if (tocEnUnits.length) {
    for (const un of tocEnUnits) {
      const ids = un.kind === 'revision' ? un.from || [] : [un.id]
      const seen = new Set()
      const words = []
      for (const uid of ids) {
        for (const w of enUnitMap.get(uid)?.words || []) {
          const k = String(w.word || '').toLowerCase()
          if (!k || seen.has(k)) continue
          seen.add(k)
          words.push({ ...w })
        }
      }
      // 单元词数为 0 的条目不生成关卡（文档 4.3）
      if (!words.length) continue
      enItems.push({
        key: levelKey(termId, 'english', un.id),
        itemId: un.id,
        subject: 'english',
        title: un.title,
        kind: un.kind || 'unit',
        unitIds: ids,
        words,
        playable: true,
        placeholder: false,
      })
    }
  } else {
    for (const u of cur.englishUnits || []) {
      const seen = new Set()
      const words = []
      for (const w of u.words || []) {
        const k = String(w.word || '').toLowerCase()
        if (!k || seen.has(k)) continue
        seen.add(k)
        words.push({ ...w })
      }
      if (!words.length) continue
      enItems.push({
        key: levelKey(termId, 'english', u.id),
        itemId: u.id,
        subject: 'english',
        title: u.title,
        kind: 'unit',
        unitIds: [u.id],
        words,
        playable: true,
        placeholder: false,
      })
    }
  }
  subjects.push({
    id: 'english',
    label: '英语',
    icon: '🔤',
    groups: [{ id: 'english', title: toc.english?.title || '英语单元', items: enItems }],
  })

  // ---------------- 古诗 ----------------
  const poemItems = (cur.poems || [])
    .filter((p) => p && Array.isArray(p.lines) && p.lines.length)
    .map((p) => ({
      key: levelKey(termId, 'poem', p.title),
      itemId: p.title,
      subject: 'poem',
      title: p.title,
      poemTitle: p.title,
      subtitle: toc.poemRefs?.[p.title] || '',
      kind: 'poem',
      playable: true,
      placeholder: false,
    }))
  subjects.push({
    id: 'poem',
    label: '古诗',
    icon: '🏮',
    groups: [{ id: 'poem', title: '本学期古诗（按册内顺序）', items: poemItems }],
  })

  return { termId, subjects }
}

// -------------------------------------------------------------------------
// 关卡 → 题目
// -------------------------------------------------------------------------
export function buildLevelQuestions(level, cur) {
  if (!level || !level.playable || !cur) return []
  switch (level.subject) {
    case 'chinese':
      return level.kind === 'pinyin' ? buildPinyinQuestions(level) : buildChineseQuestions(level)
    case 'math':
      return buildEngineChallengeQuestions(level, level.termId) || buildMathQuestions(level)
    case 'english':
      return buildEnglishQuestions(level, cur)
    case 'poem':
      return buildPoemQuestions(level, cur)
    default:
      return []
  }
}

// ---------------- 语文：听音选字 ----------------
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

const MATH_GENS = {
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
      const mix = shuffle([...a.items.slice(0, 2), ...b.items.slice(0, 2)])
      const target = Math.random() < 0.5 ? a : b
      const answer = target.items.length
      return mathQuestion(`${mix.join(' ')} 中，属于「${target.name}」的有几个？`, answer, numOptions(answer, { min: 0, max: 6, spread: 2 }))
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
    const ans = pick([a, b])
    return mathQuestion(`${a} × ${b} 表示 ${b} 个 ${a} 相加，其中一个因数是几？（选一个答案）`, ans, makeOptions(ans, [nearbyNumbers(ans, { min: 1, max: 9, spread: 2 })], 4))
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

function buildMathQuestions(level) {
  const kind = level.kind
  let genIds
  if (kind === 'math_review1') genIds = ['math_game', 'add5', 'add10', 'shape3d', 'count20', 'carry20']
  else if (kind === 'math_review2') genIds = ['shape2d', 'borrow20', 'count100', 'oral100', 'written100', 'relation', 'rmb']
  else if (kind === 'math_review3') genIds = ['classify', 'mul16', 'div16', 'length', 'muldiv79']
  else genIds = [kind]

  const qs = []
  if (genIds.length === 1) {
    const gen = MATH_GENS[genIds[0]]
    if (!gen) return []
    for (let i = 0; i < 5; i++) qs.push(gen(i))
  } else {
    const order = shuffle(genIds)
    for (let i = 0; i < 5; i++) {
      const gen = MATH_GENS[order[i % order.length]]
      if (gen) qs.push(gen(i))
    }
  }
  return qs.map((q) => ({ ...q, subject: 'math', type: q.type || '数学口算' }))
}

// ---------------- 英语：单元 / Revision ----------------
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
