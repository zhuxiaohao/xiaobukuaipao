// =========================================================================
// 内容流水线：自动生成「每日一练」「每周专题」草稿 → 管理后台审核发布
// - 数据源：内置题库 + 本地节气/节日/主题词包（合法开放内容）+ 可选的远程内容 feed
// - 生成结果写入 backend/data/packs.json（原子写入），状态：draft / published / rejected
// - 同一日期/学段的包 ID 固定，重复运行不会产生重复草稿
// - 定时器由 server/index.mjs 调用 ensureDailyDrafts()，每天自动补齐当天草稿
// =========================================================================
import { assertSafeFeedUrl, validateFeedUrlSyntax } from './ssrf.mjs'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { pinyin } from 'pinyin-pro'
import { TERM_LABELS, flattenTerm, sortTermIds, termMeta } from './term-format.mjs'
import { localDateStr, hashSeed, mulberry32, shuffle } from '../../../shared/date-rng.mjs'

export { localDateStr }

// -------------------------------------------------------------------------
// 日期与随机数工具（已收口至 shared/date-rng.mjs）
// -------------------------------------------------------------------------
/** 返回所在周的周一日期（YYYY-MM-DD），作为「周」的键 */
export function weekStartStr(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`)
  const offset = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - offset)
  return localDateStr(d)
}

function addDays(dateStr, n) {
  const d = new Date(`${dateStr}T00:00:00`)
  d.setDate(d.getDate() + n)
  return localDateStr(d)
}

function pickN(arr, rnd, n) {
  return shuffle(arr, rnd).slice(0, n)
}

function randInt(rnd, min, max) {
  return Math.floor(rnd() * (max - min + 1)) + min
}

// -------------------------------------------------------------------------
// 节气 / 节日 / 每周主题词包（内置开放内容，无需联网）
// -------------------------------------------------------------------------
const SOLAR_TERM_NAMES = [
  '小寒', '大寒', '立春', '雨水', '惊蛰', '春分', '清明', '谷雨',
  '立夏', '小满', '芒种', '夏至', '小暑', '大暑', '立秋', '处暑',
  '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至',
]
// 21 世纪节气近似日期常数（误差 ±1 天，用于选题足够）
const SOLAR_TERM_C = [
  6.11, 20.84, 4.6295, 19.4599, 6.3826, 21.4155, 5.59, 20.888,
  6.318, 21.86, 6.5, 22.2, 7.928, 23.65, 8.35, 23.95,
  8.44, 23.822, 9.098, 24.218, 8.218, 23.08, 7.9, 22.6,
]

export function solarTermsOfYear(year) {
  const y = year % 100
  const out = []
  for (let i = 0; i < 24; i++) {
    const month = Math.floor(i / 2) + 1
    const day = Math.floor(y * 0.2422 + SOLAR_TERM_C[i]) - Math.floor((y - 1) / 4)
    out.push({ name: SOLAR_TERM_NAMES[i], date: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}` })
  }
  return out
}

const FESTIVALS = [
  { name: '元旦', month: 1, day: 1 },
  { name: '劳动节', month: 5, day: 1 },
  { name: '儿童节', month: 6, day: 1 },
  { name: '教师节', month: 9, day: 10 },
  { name: '国庆节', month: 10, day: 1 },
]

const SPECIAL_THEMES = {
  冬至: {
    emoji: '🥟',
    intro: '冬至是二十四节气之一，这一天白天最短、夜晚最长。北方有吃饺子的习俗，南方爱吃汤圆。',
    words: [
      { text: '冬至', pinyin: 'dōng zhì', en: 'winter solstice' },
      { text: '饺子', pinyin: 'jiǎo zi', en: 'dumpling' },
      { text: '汤圆', pinyin: 'tāng yuán', en: 'rice ball' },
      { text: '寒冷', pinyin: 'hán lěng', en: 'cold' },
      { text: '白天', pinyin: 'bái tiān', en: 'daytime' },
    ],
  },
  立春: {
    emoji: '🌱',
    intro: '立春是春天的开始，天气慢慢变暖，小草发芽，万物生长。',
    words: [
      { text: '立春', pinyin: 'lì chūn', en: 'start of spring' },
      { text: '春天', pinyin: 'chūn tiān', en: 'spring' },
      { text: '发芽', pinyin: 'fā yá', en: 'sprout' },
      { text: '暖和', pinyin: 'nuǎn huo', en: 'warm' },
      { text: '花朵', pinyin: 'huā duǒ', en: 'flower' },
    ],
  },
  清明: {
    emoji: '🌧️',
    intro: '清明时节雨纷纷，春光明媚，人们会踏青、放风筝，也会怀念逝去的亲人。',
    words: [
      { text: '清明', pinyin: 'qīng míng', en: 'Qingming Festival' },
      { text: '踏青', pinyin: 'tà qīng', en: 'spring outing' },
      { text: '风筝', pinyin: 'fēng zheng', en: 'kite' },
      { text: '春雨', pinyin: 'chūn yǔ', en: 'spring rain' },
      { text: '柳树', pinyin: 'liǔ shù', en: 'willow' },
    ],
  },
  夏至: {
    emoji: '☀️',
    intro: '夏至这一天白天最长、夜晚最短，天气渐渐炎热，要注意多喝水哦。',
    words: [
      { text: '夏至', pinyin: 'xià zhì', en: 'summer solstice' },
      { text: '夏天', pinyin: 'xià tiān', en: 'summer' },
      { text: '炎热', pinyin: 'yán rè', en: 'hot' },
      { text: '西瓜', pinyin: 'xī guā', en: 'watermelon' },
      { text: '知了', pinyin: 'zhī liǎo', en: 'cicada' },
    ],
  },
  秋分: {
    emoji: '🍂',
    intro: '秋分时昼夜一样长，天气凉爽，树叶变黄，是收获的季节。',
    words: [
      { text: '秋分', pinyin: 'qiū fēn', en: 'autumn equinox' },
      { text: '秋天', pinyin: 'qiū tiān', en: 'autumn' },
      { text: '落叶', pinyin: 'luò yè', en: 'fallen leaves' },
      { text: '丰收', pinyin: 'fēng shōu', en: 'harvest' },
      { text: '凉爽', pinyin: 'liáng shuǎng', en: 'cool' },
    ],
  },
  大雪: {
    emoji: '❄️',
    intro: '大雪节气到了，天气更冷了，北方常常下起鹅毛大雪，可以堆雪人啦。',
    words: [
      { text: '大雪', pinyin: 'dà xuě', en: 'heavy snow' },
      { text: '雪花', pinyin: 'xuě huā', en: 'snowflake' },
      { text: '雪人', pinyin: 'xuě rén', en: 'snowman' },
      { text: '冬天', pinyin: 'dōng tiān', en: 'winter' },
      { text: '手套', pinyin: 'shǒu tào', en: 'gloves' },
    ],
  },
  小寒: {
    emoji: '🧣',
    intro: '小寒是一年中最冷的时候之一，记得戴好围巾和手套，注意保暖。',
    words: [
      { text: '小寒', pinyin: 'xiǎo hán', en: 'minor cold' },
      { text: '围巾', pinyin: 'wéi jīn', en: 'scarf' },
      { text: '手套', pinyin: 'shǒu tào', en: 'gloves' },
      { text: '温暖', pinyin: 'wēn nuǎn', en: 'warm' },
      { text: '北风', pinyin: 'běi fēng', en: 'north wind' },
    ],
  },
  大寒: {
    emoji: '⛄',
    intro: '大寒是二十四节气的最后一个节气，过了大寒，春天就快来了。',
    words: [
      { text: '大寒', pinyin: 'dà hán', en: 'major cold' },
      { text: '冰花', pinyin: 'bīng huā', en: 'frost flower' },
      { text: '寒冷', pinyin: 'hán lěng', en: 'cold' },
      { text: '新年', pinyin: 'xīn nián', en: 'new year' },
      { text: '团圆', pinyin: 'tuán yuán', en: 'reunion' },
    ],
  },
  元旦: {
    emoji: '🎆',
    intro: '一月一日是元旦，是新一年的第一天，人们会用各种方式迎接新年。',
    words: [
      { text: '元旦', pinyin: 'yuán dàn', en: "New Year's Day" },
      { text: '新年', pinyin: 'xīn nián', en: 'new year' },
      { text: '快乐', pinyin: 'kuài lè', en: 'happy' },
      { text: '礼物', pinyin: 'lǐ wù', en: 'gift' },
      { text: '祝福', pinyin: 'zhù fú', en: 'blessing' },
    ],
  },
  儿童节: {
    emoji: '🎈',
    intro: '六月一日是国际儿童节，是小朋友自己的节日，祝大家节日快乐！',
    words: [
      { text: '儿童节', pinyin: 'ér tóng jié', en: "Children's Day" },
      { text: '气球', pinyin: 'qì qiú', en: 'balloon' },
      { text: '礼物', pinyin: 'lǐ wù', en: 'gift' },
      { text: '快乐', pinyin: 'kuài lè', en: 'happy' },
      { text: '朋友', pinyin: 'péng you', en: 'friend' },
    ],
  },
  国庆节: {
    emoji: '🇨🇳',
    intro: '十月一日是国庆节，举国欢庆，人们会挂起红旗、外出游玩。',
    words: [
      { text: '国庆节', pinyin: 'guó qìng jié', en: 'National Day' },
      { text: '红旗', pinyin: 'hóng qí', en: 'red flag' },
      { text: '祖国', pinyin: 'zǔ guó', en: 'motherland' },
      { text: '欢庆', pinyin: 'huān qìng', en: 'celebrate' },
      { text: '烟花', pinyin: 'yān huā', en: 'fireworks' },
    ],
  },
}

const ROTATING_TOPICS = [
  {
    id: 'animals',
    title: '动物朋友',
    emoji: '🐾',
    intro: '大自然里住着许多可爱的动物朋友，一起来认识它们的名字吧！',
    words: [
      { text: '小鸟', pinyin: 'xiǎo niǎo', en: 'bird' },
      { text: '小猫', pinyin: 'xiǎo māo', en: 'cat' },
      { text: '小狗', pinyin: 'xiǎo gǒu', en: 'dog' },
      { text: '小鱼', pinyin: 'xiǎo yú', en: 'fish' },
      { text: '大象', pinyin: 'dà xiàng', en: 'elephant' },
    ],
  },
  {
    id: 'family',
    title: '我的家人',
    emoji: '👨‍👩‍👧',
    intro: '家是最温暖的地方，一起来看看家里都有谁吧。',
    words: [
      { text: '爸爸', pinyin: 'bà ba', en: 'father' },
      { text: '妈妈', pinyin: 'mā ma', en: 'mother' },
      { text: '爷爷', pinyin: 'yé ye', en: 'grandpa' },
      { text: '奶奶', pinyin: 'nǎi nai', en: 'grandma' },
      { text: '家人', pinyin: 'jiā rén', en: 'family' },
    ],
  },
  {
    id: 'school',
    title: '快乐校园',
    emoji: '🎒',
    intro: '学校里有许多有趣的事，认识这些校园里的词语吧。',
    words: [
      { text: '学校', pinyin: 'xué xiào', en: 'school' },
      { text: '老师', pinyin: 'lǎo shī', en: 'teacher' },
      { text: '同学', pinyin: 'tóng xué', en: 'classmate' },
      { text: '书包', pinyin: 'shū bāo', en: 'schoolbag' },
      { text: '铅笔', pinyin: 'qiān bǐ', en: 'pencil' },
    ],
  },
  {
    id: 'food',
    title: '美味食物',
    emoji: '🍎',
    intro: '好吃的食物真不少，不挑食才能长得棒棒的。',
    words: [
      { text: '苹果', pinyin: 'píng guǒ', en: 'apple' },
      { text: '香蕉', pinyin: 'xiāng jiāo', en: 'banana' },
      { text: '牛奶', pinyin: 'niú nǎi', en: 'milk' },
      { text: '面包', pinyin: 'miàn bāo', en: 'bread' },
      { text: '米饭', pinyin: 'mǐ fàn', en: 'rice' },
    ],
  },
  {
    id: 'transport',
    title: '交通工具',
    emoji: '🚄',
    intro: '出门旅行离不开交通工具，你坐过哪一种呢？',
    words: [
      { text: '火车', pinyin: 'huǒ chē', en: 'train' },
      { text: '汽车', pinyin: 'qì chē', en: 'car' },
      { text: '飞机', pinyin: 'fēi jī', en: 'plane' },
      { text: '轮船', pinyin: 'lún chuán', en: 'ship' },
      { text: '自行车', pinyin: 'zì xíng chē', en: 'bike' },
    ],
  },
  {
    id: 'weather',
    title: '天气变化',
    emoji: '🌈',
    intro: '晴天、雨天、下雪天……天气每天都在变化，一起认识它们吧。',
    words: [
      { text: '晴天', pinyin: 'qíng tiān', en: 'sunny day' },
      { text: '雨天', pinyin: 'yǔ tiān', en: 'rainy day' },
      { text: '下雪', pinyin: 'xià xuě', en: 'snow' },
      { text: '刮风', pinyin: 'guā fēng', en: 'windy' },
      { text: '彩虹', pinyin: 'cǎi hóng', en: 'rainbow' },
    ],
  },
  {
    id: 'seasons',
    title: '四季变化',
    emoji: '🍃',
    intro: '一年有春夏秋冬四个季节，每个季节都有不一样的美。',
    words: [
      { text: '春天', pinyin: 'chūn tiān', en: 'spring' },
      { text: '夏天', pinyin: 'xià tiān', en: 'summer' },
      { text: '秋天', pinyin: 'qiū tiān', en: 'autumn' },
      { text: '冬天', pinyin: 'dōng tiān', en: 'winter' },
      { text: '太阳', pinyin: 'tài yáng', en: 'sun' },
    ],
  },
  {
    id: 'time',
    title: '时间小主人',
    emoji: '⏰',
    intro: '早睡早起、按时学习，做一个会管理时间的小主人。',
    words: [
      { text: '早上', pinyin: 'zǎo shang', en: 'morning' },
      { text: '中午', pinyin: 'zhōng wǔ', en: 'noon' },
      { text: '晚上', pinyin: 'wǎn shang', en: 'evening' },
      { text: '今天', pinyin: 'jīn tiān', en: 'today' },
      { text: '明天', pinyin: 'míng tiān', en: 'tomorrow' },
    ],
  },
]

/** 选出本周主题：优先命中最近 7 天内的节气/节日，否则按周轮换内置主题 */
function pickLocalWeeklyTheme(dateStr) {
  const weekStart = weekStartStr(dateStr)
  const weekEnd = addDays(weekStart, 6)
  const year = new Date(`${dateStr}T00:00:00`).getFullYear()
  const candidates = [
    ...solarTermsOfYear(year).map((x) => ({ name: x.name, date: x.date })),
    ...FESTIVALS.map((f) => ({ name: f.name, date: `${year}-${String(f.month).padStart(2, '0')}-${String(f.day).padStart(2, '0')}` })),
  ]
  let nearest = null
  for (const c of candidates) {
    if (c.date >= weekStart && c.date <= addDays(weekEnd, 3)) {
      if (!nearest || c.date < nearest.date) nearest = c
    }
  }
  if (nearest && SPECIAL_THEMES[nearest.name]) {
    const t = SPECIAL_THEMES[nearest.name]
    return { id: `event-${nearest.name}`, title: nearest.name, emoji: t.emoji, intro: t.intro, words: t.words, source: 'builtin' }
  }
  const monday = new Date(`${weekStart}T00:00:00`)
  const weekIndex = Math.floor(monday.getTime() / (7 * 24 * 3600 * 1000))
  const topic = ROTATING_TOPICS[((weekIndex % ROTATING_TOPICS.length) + ROTATING_TOPICS.length) % ROTATING_TOPICS.length]
  return { id: topic.id, title: topic.title, emoji: topic.emoji, intro: topic.intro, words: topic.words, source: 'builtin' }
}

function sanitizeFeedTheme(theme) {
  if (!theme || typeof theme !== 'object') return null
  const words = Array.isArray(theme.words)
    ? theme.words
        .filter((w) => w && typeof w.text === 'string')
        .slice(0, 12)
        .map((w) => ({
          text: String(w.text).slice(0, 12),
          pinyin: String(w.pinyin || '').slice(0, 40),
          en: String(w.en || '').slice(0, 40),
        }))
    : []
  return {
    id: String(theme.id || 'feed').slice(0, 40),
    title: String(theme.title || '本周专题').slice(0, 30),
    emoji: String(theme.emoji || '🌟').slice(0, 8),
    intro: String(theme.intro || '').slice(0, 300),
    words,
    source: 'feed',
  }
}

const MAX_FEED_BYTES = 1024 * 1024

async function fetchFeedTheme(feedUrl, dateStr) {
  if (!feedUrl) return null
  let timer = null
  try {
    const safeUrl = await assertSafeFeedUrl(feedUrl)
    if (!safeUrl) return null
    const ctrl = new AbortController()
    timer = setTimeout(() => ctrl.abort(), 4000)
    const res = await fetch(safeUrl, { signal: ctrl.signal, redirect: 'error', headers: { Accept: 'application/json' } })
    if (!res.ok) return null
    const contentLen = Number(res.headers.get('content-length') || 0)
    if (contentLen > MAX_FEED_BYTES) return null
    const rawText = await res.text()
    if (Buffer.byteLength(rawText, 'utf8') > MAX_FEED_BYTES) return null
    const data = JSON.parse(rawText)
    const themes = Array.isArray(data?.themes) ? data.themes : Array.isArray(data) ? data : []
    const hit = themes.find((t) => {
      if (!t || typeof t !== 'object') return false
      if (t.startDate && t.endDate) return dateStr >= t.startDate && dateStr <= t.endDate
      return false
    })
    return hit ? sanitizeFeedTheme(hit) : null
  } catch {
    return null
  } finally {
    if (timer) clearTimeout(timer)
  }
}

// -------------------------------------------------------------------------
// 题目生成
// -------------------------------------------------------------------------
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

export function genDailyQuestions(term, dateStr) {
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
        options: shuffle([w1.en, ...words.slice(1, 4).map((w) => w.en).filter(Boolean)], rnd),
      })
    }
    const w2 = words[1] || words[0]
    if (w2.en) {
      quiz.push({
        prompt: `“${w2.en}” 的中文意思是？`,
        answer: w2.text,
        options: shuffle([w2.text, ...words.filter((w) => w.text !== w2.text).slice(0, 3).map((w) => w.text)], rnd),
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
const DEFAULT_SETTINGS = { rolloutPercent: 100, feedUrl: '', autoPublish: true, autoRunHour: 2 }

const EMPTY_STATE = () => ({
  format: 'xiaobu-packs',
  revision: 1,
  updatedAt: new Date().toISOString(),
  settings: { ...DEFAULT_SETTINGS },
  lastRun: null,
  packs: [],
})

/** 校验内容包是否满足自动发布质量门禁 */
export function validatePack(pack) {
  const errors = []
  if (!pack || typeof pack !== 'object') return { ok: false, errors: ['内容包为空'] }
  if (!pack.id || !pack.termId || !['daily', 'weekly'].includes(pack.kind)) {
    errors.push('基础标识字段不完整')
  }
  const serialized = JSON.stringify(pack.content || {})
  if (/<\s*script|javascript:|onerror\s*=/i.test(serialized)) {
    errors.push('内容包含不安全脚本片段')
  }
  if (pack.kind === 'daily') {
    const questions = pack.content?.questions
    if (!Array.isArray(questions) || questions.length === 0) {
      errors.push('每日一练题目为空')
    } else {
      questions.forEach((q, idx) => {
        const prompt = String(q?.prompt || '').trim()
        if (!prompt) errors.push(`第 ${idx + 1} 题题干为空`)
        if (prompt.includes('的正确写法是')) errors.push(`第 ${idx + 1} 题疑似泄题`)
        const opts = Array.isArray(q?.options) ? q.options.map((o) => String(o)) : []
        if (opts.length < 2) errors.push(`第 ${idx + 1} 题选项不足`)
        if (new Set(opts).size !== opts.length) errors.push(`第 ${idx + 1} 题存在重复选项`)
        if (opts.some((o) => o.includes('·'))) errors.push(`第 ${idx + 1} 题存在异常占位选项`)
        if (!opts.includes(String(q?.answer))) errors.push(`第 ${idx + 1} 题答案不在选项内`)
      })
    }
  } else if (pack.kind === 'weekly') {
    const theme = pack.content?.theme
    if (!String(theme?.title || '').trim() || !String(theme?.intro || '').trim()) {
      errors.push('每周专题标题或简介为空')
    }
    if (!Array.isArray(theme?.words) || theme.words.length === 0) {
      errors.push('每周专题词表为空')
    }
    for (const [idx, q] of (Array.isArray(pack.content?.quiz) ? pack.content.quiz : []).entries()) {
      const opts = Array.isArray(q?.options) ? q.options.map((o) => String(o)) : []
      if (!String(q?.prompt || '').trim()) errors.push(`随堂小测 ${idx + 1} 题干为空`)
      if (opts.length < 2 || new Set(opts).size !== opts.length) errors.push(`随堂小测 ${idx + 1} 选项不合法`)
      if (!opts.includes(String(q?.answer))) errors.push(`随堂小测 ${idx + 1} 答案不在选项内`)
    }
  }
  return { ok: errors.length === 0, errors }
}

function normalizeSettings(raw = {}) {
  const rollout = Number(raw.rolloutPercent)
  const hour = Number(raw.autoRunHour)
  return {
    rolloutPercent: Number.isFinite(rollout) ? Math.max(0, Math.min(100, Math.round(rollout))) : 100,
    feedUrl: typeof raw.feedUrl === 'string' ? raw.feedUrl : '',
    autoPublish: raw.autoPublish === undefined ? true : Boolean(raw.autoPublish),
    autoRunHour: Number.isFinite(hour) ? Math.max(0, Math.min(23, Math.floor(hour))) : 2,
  }
}

export function createContentPipeline({ dataFile, getTerms, onAudit = () => {} }) {
  let state = load()
  let generating = false
  let cachedPublishedHash = null

  function invalidateHash() {
    cachedPublishedHash = null
  }

  function pruneOldPacks(retentionDays = 60, today = localDateStr()) {
    const cutoff = addDays(today, -retentionDays)
    const currentWeek = weekStartStr(today)
    const published = []
    const kept = []
    for (const p of state.packs) {
      if (p.status === 'published') {
        published.push(p)
      } else {
        const isCurrent = p.kind === 'daily' ? p.date >= today : p.week >= currentWeek
        if (isCurrent || (p.date && p.date >= cutoff)) kept.push(p)
      }
    }
    published.sort((a, b) => String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')))
    state.packs = [...published.slice(0, 90), ...kept]
  }

  function load() {
    try {
      if (!existsSync(dataFile)) return EMPTY_STATE()
      const raw = JSON.parse(readFileSync(dataFile, 'utf8'))
      if (!raw || typeof raw !== 'object' || !Array.isArray(raw.packs)) return EMPTY_STATE()
      return {
        ...EMPTY_STATE(),
        ...raw,
        settings: normalizeSettings(raw.settings),
        packs: raw.packs,
      }
    } catch {
      return EMPTY_STATE()
    }
  }

  function persist() {
    try {
      mkdirSync(path.dirname(dataFile), { recursive: true })
      const tmp = `${dataFile}.tmp`
      writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8')
      renameSync(tmp, dataFile)
    } catch (err) {
      console.error('[warn] 写入 packs.json 失败：', err.message)
    }
  }

  function termIds() {
    return sortTermIds(getTerms() || {})
  }

  function buildDailyPack(termId, dateStr) {
    const term = getTerms()[termId]
    const meta = termMeta(termId, term)
    const questions = genDailyQuestions(term, dateStr)
    const [y, m, d] = dateStr.split('-').map(Number)
    return {
      id: `daily-${dateStr}-${termId}`,
      kind: 'daily',
      termId,
      date: dateStr,
      title: `每日一练 · ${m}月${d}日`,
      subtitle: `${meta.label || TERM_LABELS[termId] || termId} · 语文数学英语混合小挑战`,
      status: 'draft',
      source: 'auto',
      createdAt: new Date().toISOString(),
      publishedAt: null,
      reviewedAt: null,
      content: { questions },
    }
  }

  async function buildWeeklyPack(termId, dateStr, feedUrl) {
    const week = weekStartStr(dateStr)
    const term = getTerms()[termId]
    const meta = termMeta(termId, term)
    let theme = await fetchFeedTheme(feedUrl, dateStr)
    if (!theme) theme = pickLocalWeeklyTheme(dateStr)
    const rnd = mulberry32(hashSeed(`weekly:${week}:${termId}`))
    return {
      id: `weekly-${week}-${termId}`,
      kind: 'weekly',
      termId,
      date: dateStr,
      week,
      title: `本周专题 · ${theme.title}`,
      subtitle: `${meta.label || TERM_LABELS[termId] || termId} · 每周一个主题词包`,
      status: 'draft',
      source: theme.source,
      createdAt: new Date().toISOString(),
      publishedAt: null,
      reviewedAt: null,
      content: buildWeeklyContent(theme, rnd),
    }
  }

  /** 将指定内容包标为已发布并替换同日/同周旧包（不自动持久化） */
  function publishPackInPlace(pack, nowIso = new Date().toISOString()) {
    for (const other of state.packs) {
      if (other.id !== pack.id && other.status === 'published' && other.kind === pack.kind && other.termId === pack.termId) {
        if (pack.kind === 'daily' && other.date === pack.date) other.status = 'rejected'
        if (pack.kind === 'weekly' && other.week === pack.week) other.status = 'rejected'
      }
    }
    pack.status = 'published'
    pack.publishedAt = nowIso
    pack.reviewedAt = nowIso
    invalidateHash()
  }

  /** 生成某天的每日一练 + 本周专题草稿；若开启 autoPublish 则校验通过后自动发布 */
  async function run({ date = localDateStr(), force = false, autoPublish } = {}) {
    if (generating) return { busy: true, created: 0, published: 0, failedValidation: 0 }
    generating = true
    const created = []
    const shouldAutoPublish = typeof autoPublish === 'boolean' ? autoPublish : !!state.settings.autoPublish
    let published = 0
    const failedValidation = []
    try {
      const feedUrl = state.settings.feedUrl || ''
      for (const termId of termIds()) {
        const dailyId = `daily-${date}-${termId}`
        const existingDaily = state.packs.find((p) => p.id === dailyId)
        if (!existingDaily || (force && existingDaily.status !== 'published')) {
          const pack = buildDailyPack(termId, date)
          if (existingDaily) {
            existingDaily.content = pack.content
            existingDaily.title = pack.title
            existingDaily.status = 'draft'
            existingDaily.createdAt = pack.createdAt
            existingDaily.reviewedAt = null
            existingDaily.source = 'auto'
            created.push(existingDaily)
          } else {
            state.packs.push(pack)
            created.push(pack)
          }
        }
        const week = weekStartStr(date)
        const weeklyId = `weekly-${week}-${termId}`
        const existingWeekly = state.packs.find((p) => p.id === weeklyId)
        if (!existingWeekly || (force && existingWeekly.status !== 'published')) {
          const pack = await buildWeeklyPack(termId, date, feedUrl)
          if (existingWeekly) {
            Object.assign(existingWeekly, {
              content: pack.content,
              title: pack.title,
              subtitle: pack.subtitle,
              source: pack.source,
              status: 'draft',
              createdAt: pack.createdAt,
              reviewedAt: null,
            })
            created.push(existingWeekly)
          } else {
            state.packs.push(pack)
            created.push(pack)
          }
        }
      }
      if (shouldAutoPublish && created.length > 0) {
        const nowIso = new Date().toISOString()
        for (const pack of created) {
          const check = validatePack(pack)
          if (check.ok) {
            publishPackInPlace(pack, nowIso)
            published++
          } else {
            failedValidation.push({ id: pack.id, errors: check.errors })
          }
        }
        if (published > 0) {
          onAudit({
            action: 'pipeline-auto-publish',
            summary: `自动校验并发布内容包 ${published} 个（${date}${failedValidation.length ? `，${failedValidation.length} 个待人工复核` : ''}）`,
          })
        }
      }
      pruneOldPacks(60, date)
      state.lastRun = { at: new Date().toISOString(), date, created: created.length, published, total: state.packs.length }
      state.revision++
      state.updatedAt = new Date().toISOString()
      persist()
      return { created: created.length, published, failedValidation, packs: created, lastRun: state.lastRun }
    } finally {
      generating = false
    }
  }

  /** 定时任务入口：到达设定整点后自动补齐当天内容，开启 autoPublish 时校验通过即自动发布 */
  async function ensureDailyDrafts(now = new Date(), { respectSchedule = false, runIfEmpty = false } = {}) {
    const date = localDateStr(now)
    const week = weekStartStr(date)
    const isEmpty = state.packs.length === 0
    if (respectSchedule && !(runIfEmpty && isEmpty) && now.getHours() < state.settings.autoRunHour) {
      return { created: 0, published: 0, deferred: true }
    }
    const missing = termIds().some(
      (termId) => !state.packs.some((p) => p.id === `daily-${date}-${termId}`) || !state.packs.some((p) => p.id === `weekly-${week}-${termId}`),
    )
    let result = { created: 0, published: 0, failedValidation: [] }
    if (missing) {
      result = await run({ date, force: false })
    }
    if (state.settings.autoPublish) {
      const pendingToday = state.packs.filter(
        (p) => p.status === 'draft' && ((p.kind === 'daily' && p.date === date) || (p.kind === 'weekly' && p.week === week)),
      )
      let extraPublished = 0
      const nowIso = new Date().toISOString()
      for (const p of pendingToday) {
        if (validatePack(p).ok) {
          publishPackInPlace(p, nowIso)
          extraPublished++
        }
      }
      if (extraPublished > 0) {
        state.revision++
        state.updatedAt = nowIso
        persist()
        onAudit({ action: 'pipeline-auto-publish', summary: `补发今日待审核内容包 ${extraPublished} 个（${date}）` })
        result = { ...result, published: (result.published || 0) + extraPublished }
      }
    }
    return result
  }

  /** 一键校验并发布当前全部待审核草稿 */
  function approveAll() {
    const drafts = state.packs.filter((p) => p.status === 'draft')
    const nowIso = new Date().toISOString()
    let published = 0
    const skipped = []
    for (const pack of drafts) {
      const check = validatePack(pack)
      if (check.ok) {
        publishPackInPlace(pack, nowIso)
        published++
      } else {
        skipped.push({ id: pack.id, title: pack.title, errors: check.errors })
      }
    }
    if (published > 0) {
      state.revision++
      state.updatedAt = nowIso
      persist()
      onAudit({ action: 'pipeline-publish', summary: `一键批量发布内容包 ${published} 个${skipped.length ? `（${skipped.length} 个校验未过）` : ''}` })
    }
    return { published, skipped }
  }

  function approve(id) {
    const pack = state.packs.find((p) => p.id === id)
    if (!pack) return null
    publishPackInPlace(pack)
    state.revision++
    state.updatedAt = new Date().toISOString()
    persist()
    onAudit({ action: 'pipeline-publish', summary: `发布内容包：${pack.title}（${termMeta(pack.termId, getTerms()[pack.termId]).label || pack.termId}）` })
    return pack
  }

  function reject(id) {
    const pack = state.packs.find((p) => p.id === id)
    if (!pack) return null
    pack.status = 'rejected'
    pack.reviewedAt = new Date().toISOString()
    state.revision++
    state.updatedAt = new Date().toISOString()
    invalidateHash()
    persist()
    onAudit({ action: 'pipeline-reject', summary: `驳回内容包：${pack.title}` })
    return pack
  }

  function setSettings(patch = {}) {
    if (patch.rolloutPercent !== undefined) {
      const n = Number(patch.rolloutPercent)
      if (Number.isFinite(n)) state.settings.rolloutPercent = Math.max(0, Math.min(100, Math.round(n)))
    }
    if (patch.feedUrl !== undefined) {
      state.settings.feedUrl = validateFeedUrlSyntax(patch.feedUrl)
    }
    if (patch.autoPublish !== undefined) {
      state.settings.autoPublish = Boolean(patch.autoPublish)
    }
    if (patch.autoRunHour !== undefined) {
      const h = Number(patch.autoRunHour)
      if (Number.isFinite(h)) state.settings.autoRunHour = Math.max(0, Math.min(23, Math.floor(h)))
    }
    state.updatedAt = new Date().toISOString()
    persist()
    return state.settings
  }

  function getPublishedHash() {
    if (cachedPublishedHash) return cachedPublishedHash
    const published = state.packs
      .filter((p) => p.status === 'published')
      .map((p) => ({ id: p.id, publishedAt: p.publishedAt, content: p.content }))
      .sort((a, b) => a.id.localeCompare(b.id))
    cachedPublishedHash = crypto.createHash('sha256').update(JSON.stringify(published), 'utf8').digest('hex').slice(0, 16)
    return cachedPublishedHash
  }

  function getPublished({ termId = '', date = localDateStr() } = {}) {
    const week = weekStartStr(date)
    const pick = (kind) => {
      const list = state.packs
        .filter((p) => p.status === 'published' && p.kind === kind && (!termId || p.termId === termId))
        .sort((a, b) => String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')))
      if (kind === 'daily') return list.find((p) => p.date === date) || null
      return list.find((p) => p.week === week) || list.find((p) => p.date >= addDays(date, -14)) || null
    }
    return {
      revision: state.revision,
      termId,
      date,
      daily: pick('daily'),
      weekly: pick('weekly'),
    }
  }

  function getManifestInfo() {
    return {
      revision: state.revision,
      updatedAt: state.updatedAt,
      hash: getPublishedHash(),
      rolloutPercent: state.settings.rolloutPercent,
      lastRun: state.lastRun,
    }
  }

  function getAdminState() {
    const packs = [...state.packs].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    return {
      today: localDateStr(),
      revision: state.revision,
      updatedAt: state.updatedAt,
      settings: { ...state.settings },
      lastRun: state.lastRun,
      counts: {
        draft: packs.filter((p) => p.status === 'draft').length,
        published: packs.filter((p) => p.status === 'published').length,
        rejected: packs.filter((p) => p.status === 'rejected').length,
      },
      packs,
    }
  }

  return {
    run,
    ensureDailyDrafts,
    approve,
    approveAll,
    reject,
    setSettings,
    getPublished,
    getManifestInfo,
    getAdminState,
  }
}
