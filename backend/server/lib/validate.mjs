// =========================================================================
// 后台题库校验与规范化
// - 保存/导入前统一校验并返回中文错误列表（errors 为空表示通过）
// - 古诗只接受「每行一句」的文本，服务端用 pinyin-pro 重新生成逐字拼音与全文
// =========================================================================
import { pinyin } from 'pinyin-pro'
import { clone } from './term-format.mjs'

const CJK_RE = /^[\u4e00-\u9fa5]$/
const UNIT_ID_RE = /^[a-zA-Z0-9_-]{1,24}$/
const WORD_RE = /^[A-Za-z][A-Za-z' .-]*$/

/** 多音字按诗句覆盖（与 scripts/build_term_data.mjs 保持一致） */
const POEM_PINYIN_OVERRIDES = {
  曲项向天歌: { 曲: 'qū' },
}

/** 把后台提交的诗句（字符串数组 / 每行一句的整段文字 / 已解析的 [字, 拼音] 数组）统一成纯文本行 */
function toPoemLineTexts(input) {
  let arr = input
  if (typeof arr === 'string') arr = arr.split(/\r?\n/)
  if (!Array.isArray(arr)) return []
  return arr.map((line) => {
    if (typeof line === 'string') return line.trim()
    if (Array.isArray(line)) {
      return line
        .map((pair) => (Array.isArray(pair) ? String(pair[0] ?? '') : String(pair ?? '')))
        .join('')
        .trim()
    }
    return ''
  })
}

function buildPoem({ title, author, lineTexts }) {
  const cleanAuthor = String(author || '')
    .replace(/[【】]/g, '，')
    .replace(/^，+|，+$/g, '')
    .replace(/，+/g, '，')
  const authorPart = cleanAuthor ? `，${cleanAuthor}` : ''
  const fullText = `《${title}》${authorPart}。${lineTexts.join('')}`
  const lines = lineTexts.map((lineText) => {
    const chars = Array.from(lineText)
    const pys = pinyin(lineText, { toneType: 'symbol', type: 'array' })
    const override = POEM_PINYIN_OVERRIDES[lineText.replace(/[，。！？；、]/g, '')] || {}
    return chars.map((ch, i) => {
      if (!CJK_RE.test(ch)) return [ch, '']
      return [ch, override[ch] || pys[i] || '']
    })
  })
  return { title, author: String(author || '').trim(), fullText, lines }
}

function sanitizePinyin(raw) {
  if (!Array.isArray(raw)) return []
  const out = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const answer = String(item.answer ?? '').trim()
    if (!answer) continue
    const options = Array.isArray(item.options)
      ? item.options.map((o) => String(o ?? '').trim()).filter(Boolean).slice(0, 8)
      : []
    out.push({
      audio: String(item.audio ?? answer).trim() || answer,
      answer,
      options: options.length ? options : [answer],
    })
  }
  return out
}

function checkMaxLen(arr, max, label, errors) {
  if (Array.isArray(arr) && arr.length > max) {
    errors.push(`${label}数量超过上限（最多 ${max} 项，当前 ${arr.length} 项）`)
  }
  return Array.isArray(arr) ? arr.slice(0, max) : []
}

function findMatchingUnit(units, uid, title) {
  if (!Array.isArray(units)) return null
  return units.find((u) => u && u.id === uid)
    || (title ? units.find((u) => u && u.title === title) : null)
    || null
}

function findMatchingLesson(lessons, lid, ltitle) {
  if (!Array.isArray(lessons)) return null
  return (lid ? lessons.find((l) => l && l.id === lid) : null)
    || (ltitle ? lessons.find((l) => l && l.title === ltitle) : null)
    || null
}

function finish(errors, term) {
  const uniq = [...new Set(errors)]
  return {
    ok: uniq.length === 0,
    errors: uniq.slice(0, 40),
    term: term || null,
  }
}

/**
 * 校验并规范化一个学段
 * @param {object} raw 后台提交的学段数据
 * @param {{ existing?: object }} options existing 用于保留未在表单中编辑的字段（如拼音题）
 */
export function validateTerm(raw, { existing } = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return finish(['学段数据必须是一个 JSON 对象'], null)
  }
  const errors = []
  const out = {}

  // ---------------------------------------------------------------------
  // 语文：单元 → 课 → 生字（新建学段允许暂为空数组，非空时严格校验）
  // ---------------------------------------------------------------------
  const rawChinese = raw.chineseUnits
  if (rawChinese !== undefined && !Array.isArray(rawChinese)) {
    errors.push('语文单元数据必须是数组')
  }
  const chineseUnits = []
  const chineseIds = new Map()
  const charLoc = new Map()

  checkMaxLen(rawChinese, 60, '语文单元', errors).forEach((u, ui) => {
    const unitTag = `语文第 ${ui + 1} 单元`
    if (!u || typeof u !== 'object' || Array.isArray(u)) {
      errors.push(`${unitTag}格式不正确`)
      return
    }
    let title = String(u.title ?? '').trim()
    if (!title) errors.push(`${unitTag}缺少单元标题`)
    if (title.length > 40) {
      errors.push(`${unitTag}标题不能超过 40 个字符`)
      title = title.slice(0, 40)
    }
    let uid = String(u.id ?? '').trim() || `u${ui + 1}`
    if (!UNIT_ID_RE.test(uid)) {
      errors.push(`${unitTag}的单元 ID「${uid}」只能包含字母、数字、下划线和连字符`)
      uid = `u${ui + 1}`
    }
    if (chineseIds.has(uid)) {
      errors.push(`${unitTag}的单元 ID「${uid}」与第 ${chineseIds.get(uid) + 1} 单元重复`)
      uid = `${uid}_${ui + 1}`
    }
    chineseIds.set(uid, ui)

    const existingUnit = findMatchingUnit(existing?.chineseUnits, uid, title)

    const rawLessons = u.lessons
    if (!Array.isArray(rawLessons) || rawLessons.length === 0) {
      errors.push(`${unitTag}「${title || '未命名'}」至少需要 1 课`)
    }
    const lessons = []
    checkMaxLen(rawLessons, 80, `${unitTag}课文`, errors).forEach((l, li) => {
      const lessonTag = `${unitTag}第 ${li + 1} 课`
      if (!l || typeof l !== 'object' || Array.isArray(l)) {
        errors.push(`${lessonTag}格式不正确`)
        return
      }
      let ltitle = String(l.title ?? '').trim()
      if (!ltitle) errors.push(`${lessonTag}缺少课文标题`)
      if (ltitle.length > 40) {
        errors.push(`${lessonTag}标题不能超过 40 个字符`)
        ltitle = ltitle.slice(0, 40)
      }
      const rawChars = Array.isArray(l.chars) ? l.chars : []
      if (!rawChars.length) errors.push(`${lessonTag}「${ltitle || '未命名'}」至少要有 1 个生字`)
      const chars = []
      checkMaxLen(rawChars, 300, `${lessonTag}生字`, errors).forEach((c, ci) => {
        const ch = String(c ?? '').trim()
        if (!CJK_RE.test(ch)) {
          errors.push(`${lessonTag}「${ltitle || '未命名'}」第 ${ci + 1} 个生字「${ch || '空'}」不是单个汉字`)
          return
        }
        if (charLoc.has(ch)) {
          errors.push(`生字「${ch}」重复：${charLoc.get(ch)} 与 ${lessonTag}「${ltitle || '未命名'}」`)
        } else {
          charLoc.set(ch, `${unitTag}「${ltitle || '未命名'}」`)
        }
        chars.push(ch)
      })
      const existingLesson = findMatchingLesson(existingUnit?.lessons, l.id, ltitle)
      const rawRecognizeChars = l.recognizeChars !== undefined ? l.recognizeChars : existingLesson?.recognizeChars
      const rawLessonWords = l.words !== undefined ? l.words : existingLesson?.words
      const writeSet = new Set(chars)
      const recognizeChars = Array.isArray(rawRecognizeChars)
        ? [...new Set(rawRecognizeChars.map((c) => String(c ?? '').trim()).filter((c) => CJK_RE.test(c) && !writeSet.has(c)))]
        : undefined
      const words = Array.isArray(rawLessonWords)
        ? rawLessonWords.map((w) => String(w ?? '').trim()).filter(Boolean)
        : undefined
      if (chars.length) {
        const lessonObj = { title: ltitle, chars }
        if (recognizeChars?.length) lessonObj.recognizeChars = recognizeChars
        if (words?.length) lessonObj.words = words
        lessons.push(lessonObj)
      }
    })
    const rawGarden = u.garden !== undefined ? u.garden : existingUnit?.garden
    const garden = Array.isArray(rawGarden)
      ? checkMaxLen(
          rawGarden.filter((g) => g && typeof g === 'object' && String(g.text ?? '').trim()),
          20,
          `${unitTag}语文园地`,
          errors,
        ).map((g) => ({
            type: ['quote', 'poem', 'idiom'].includes(g.type) ? g.type : 'quote',
            text: String(g.text).trim().slice(0, 240),
            note: String(g.note ?? '').trim().slice(0, 240),
          }))
      : undefined
    const unitObj = { id: uid, title, lessons }
    if (garden?.length) unitObj.garden = garden
    chineseUnits.push(unitObj)
  })
  if (charLoc.size > 1000) errors.push('单学期语文生字不能超过 1000 个')

  // ---------------------------------------------------------------------
  // 古诗
  // ---------------------------------------------------------------------
  if (raw.poems !== undefined && !Array.isArray(raw.poems)) errors.push('古诗数据必须是数组')
  const poems = []
  const poemTitles = new Map()
  checkMaxLen(raw.poems, 50, '古诗', errors).forEach((p, pi) => {
    const tag = `第 ${pi + 1} 首古诗`
    if (!p || typeof p !== 'object' || Array.isArray(p)) {
      errors.push(`${tag}格式不正确`)
      return
    }
    let title = String(p.title ?? '').trim()
    if (!title) errors.push(`${tag}缺少标题`)
    if (title.length > 30) {
      errors.push(`${tag}标题不能超过 30 个字符`)
      title = title.slice(0, 30)
    }
    if (title) {
      if (poemTitles.has(title)) errors.push(`古诗《${title}》重复出现`)
      else poemTitles.set(title, pi)
    }
    let author = String(p.author ?? '').trim()
    if (author.length > 40) {
      errors.push(`古诗《${title || tag}》的作者不能超过 40 个字符`)
      author = author.slice(0, 40)
    }
    const allLines = toPoemLineTexts(p.lines !== undefined ? p.lines : p.fullText)
    const lineTexts = []
    allLines.forEach((line, li) => {
      if (!line) return
      if (line.length > 40) errors.push(`古诗《${title || tag}》第 ${li + 1} 行不能超过 40 个字符`)
      lineTexts.push(line)
    })
    if (!lineTexts.length) errors.push(`古诗《${title || tag}》至少需要 1 行诗句`)
    if (lineTexts.join('').length > 600) errors.push(`古诗《${title || tag}》正文过长（最多 600 字）`)
    if (title && lineTexts.length) poems.push(buildPoem({ title, author, lineTexts }))
  })

  // ---------------------------------------------------------------------
  // 英语：单元 → 单词（单单元内去重，允许跨单元复现一词多义；允许暂为空）
  // ---------------------------------------------------------------------
  const rawEnglish = raw.englishUnits
  if (rawEnglish !== undefined && !Array.isArray(rawEnglish)) {
    errors.push('英语单元数据必须是数组')
  }
  const englishUnits = []
  const englishIds = new Map()
  let totalEnglishWords = 0

  checkMaxLen(rawEnglish, 60, '英语单元', errors).forEach((u, ui) => {
    const unitTag = `英语第 ${ui + 1} 单元`
    if (!u || typeof u !== 'object' || Array.isArray(u)) {
      errors.push(`${unitTag}格式不正确`)
      return
    }
    let title = String(u.title ?? '').trim()
    if (!title) errors.push(`${unitTag}缺少单元标题`)
    if (title.length > 40) {
      errors.push(`${unitTag}标题不能超过 40 个字符`)
      title = title.slice(0, 40)
    }
    let uid = String(u.id ?? '').trim() || `u${ui + 1}`
    if (!UNIT_ID_RE.test(uid)) {
      errors.push(`${unitTag}的单元 ID「${uid}」只能包含字母、数字、下划线和连字符`)
      uid = `u${ui + 1}`
    }
    if (englishIds.has(uid)) {
      errors.push(`${unitTag}的单元 ID「${uid}」与第 ${englishIds.get(uid) + 1} 单元重复`)
      uid = `${uid}_${ui + 1}`
    }
    englishIds.set(uid, ui)

    const existingEnUnit = findMatchingUnit(existing?.englishUnits, uid, title)

    const rawWords = u.words
    if (!Array.isArray(rawWords) || rawWords.length === 0) {
      errors.push(`${unitTag}「${title || '未命名'}」至少需要 1 个单词`)
    }
    const unitWords = new Set()
    const words = []
    checkMaxLen(rawWords, 200, `${unitTag}单词`, errors).forEach((w, wi) => {
      const wordTag = `${unitTag}「${title || '未命名'}」第 ${wi + 1} 个单词`
      if (!w || typeof w !== 'object' || Array.isArray(w)) {
        errors.push(`${wordTag}格式不正确`)
        return
      }
      const word = String(w.word ?? '').trim()
      const cn = String(w.cn ?? '').trim()
      if (!word) errors.push(`${wordTag}缺少英文拼写`)
      else if (!WORD_RE.test(word)) errors.push(`${wordTag}「${word}」只能包含英文字母、空格、撇号、连字符和点`)
      else if (word.length > 40) errors.push(`${wordTag}「${word.slice(0, 20)}…」不能超过 40 个字符`)
      if (!cn) errors.push(`${wordTag}${word ? `「${word}」` : ''}缺少中文释义`)
      else if (cn.length > 40) errors.push(`${wordTag}「${word}」的中文释义不能超过 40 个字符`)

      const emoji = Array.from(String(w.emoji ?? '').trim()).slice(0, 8).join('') || '🌟'

      if (word && WORD_RE.test(word)) {
        const key = word.toLowerCase()
        if (unitWords.has(key)) {
          errors.push(`英语单词「${word}」在${unitTag}「${title || '未命名'}」内重复`)
        } else {
          unitWords.add(key)
        }
        if (cn) {
          words.push({ word, cn, emoji })
          totalEnglishWords++
        }
      }
    })
    const rawKeySentences = u.keySentences !== undefined ? u.keySentences : existingEnUnit?.keySentences
    const keySentences = Array.isArray(rawKeySentences)
      ? checkMaxLen(
          rawKeySentences.filter((s) => s && typeof s === 'object' && String(s.en ?? '').trim()),
          20,
          `${unitTag}核心句型`,
          errors,
        ).map((s) => ({
            en: String(s.en).trim().slice(0, 200),
            cn: String(s.cn ?? '').trim().slice(0, 160),
            pattern: String(s.pattern ?? '').trim().slice(0, 120),
            ...(s.role ? { role: String(s.role).trim().slice(0, 24) } : {}),
          }))
      : undefined
    const enUnitObj = { id: uid, title, words }
    if (keySentences?.length) enUnitObj.keySentences = keySentences
    englishUnits.push(enUnitObj)
  })
  if (totalEnglishWords > 1000) errors.push('单学期英语单词不能超过 1000 个')

  // ---------------------------------------------------------------------
  // 自然拼读卡
  // ---------------------------------------------------------------------
  if (raw.phonics !== undefined && !Array.isArray(raw.phonics)) errors.push('自然拼读数据必须是数组')
  const phonics = []
  const phonicsWords = new Map()
  checkMaxLen(raw.phonics, 80, '自然拼读卡', errors).forEach((p, pi) => {
    const tag = `自然拼读第 ${pi + 1} 张卡`
    if (!p || typeof p !== 'object' || Array.isArray(p)) {
      errors.push(`${tag}格式不正确`)
      return
    }
    const word = String(p.word ?? '').trim().toLowerCase()
    if (!/^[a-z]{2,15}$/.test(word)) {
      errors.push(`${tag}的单词「${word || '空'}」必须是 2–15 个小写英文字母`)
      return
    }
    if (phonicsWords.has(word)) {
      errors.push(`自然拼读单词「${word}」重复出现`)
      return
    }
    phonicsWords.set(word, pi)
    const cn = String(p.cn ?? '').trim().slice(0, 40)
    const emoji = Array.from(String(p.emoji ?? '').trim()).slice(0, 8).join('') || '🌟'
    phonics.push({ word, letters: word.split(''), emoji, cn })
  })

  out.chineseUnits = chineseUnits
  out.poems = poems
  out.englishUnits = englishUnits
  out.phonics = phonics
  out.pinyin = raw.pinyin !== undefined ? sanitizePinyin(raw.pinyin) : sanitizePinyin(existing?.pinyin)

  if (
    chineseUnits.length === 0 &&
    englishUnits.length === 0 &&
    poems.length === 0 &&
    phonics.length === 0
  ) {
    errors.push('学段不能全部为空，请至少保留 1 个语文单元、英语单元、古诗或拼读卡')
  }

  return finish(errors, out)
}
