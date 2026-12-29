// =========================================================================
// 每周专题：节气/节日/主题词包、本地与远程 feed 选题
// =========================================================================
import { assertSafeFeedUrl, validateFeedUrlSyntax } from '../ssrf.mjs'
import { TERM_LABELS, flattenTerm, sortTermIds, termMeta } from '../term-format.mjs'
import { localDateStr, hashSeed, mulberry32, pickN, randInt, shuffle } from '../../../../shared/date-rng.mjs'
import { pinyin } from 'pinyin-pro'

// -------------------------------------------------------------------------
// 日期与随机数工具（已收口至 shared/date-rng.mjs）
// -------------------------------------------------------------------------
/** 返回所在周的周一日期（YYYY-MM-DD），作为「周」的键 */
function weekStartStr(dateStr) {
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

function solarTermsOfYear(year) {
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
  const candidates = [year - 1, year, year + 1].flatMap((y) => [
    ...solarTermsOfYear(y).map((x) => ({ name: x.name, date: x.date })),
    ...FESTIVALS.map((f) => ({ name: f.name, date: `${y}-${String(f.month).padStart(2, '0')}-${String(f.day).padStart(2, '0')}` })),
  ])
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

async function readTextWithLimit(res, maxBytes, ctrl) {
  if (!res.body || typeof res.body.getReader !== 'function') {
    const text = await res.text()
    return Buffer.byteLength(text, 'utf8') > maxBytes ? null : text
  }
  const reader = res.body.getReader()
  const decoder = new TextDecoder('utf-8')
  const chunks = []
  let total = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > maxBytes) {
        ctrl?.abort()
        try { await reader.cancel() } catch {}
        return null
      }
      chunks.push(decoder.decode(value, { stream: true }))
    }
    chunks.push(decoder.decode())
    return chunks.join('')
  } finally {
    try { reader.releaseLock() } catch {}
  }
}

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
    const rawText = await readTextWithLimit(res, MAX_FEED_BYTES, ctrl)
    if (rawText === null) return null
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

export { localDateStr, weekStartStr, addDays, pickN, randInt, solarTermsOfYear, pickLocalWeeklyTheme, sanitizeFeedTheme, fetchFeedTheme }
