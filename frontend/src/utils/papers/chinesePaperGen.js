// =========================================================================
// 语文 100 分标准互动试卷引擎（复用地基：terms / poems / chineseFunBank / pinyinCatalog / chinese-reading）
// 四维结构：拼音与字词辨析(20) + 趣味语文与成语(25) + 古诗默写与赏析(25) + 短文阅读理解(30) = 100 分
// =========================================================================
import { hashSeed, mulberry32, shuffle } from '../../../../shared/date-rng.mjs'
import { CHINESE_FUN_BANK } from '../../data/chineseFunBank.js'
import { CONFUSE_DRILLS } from '../../data/pinyinCatalog.js'
import { bandByGradeTerm, loadReadingBand } from '../../data/chinese-reading/index.js'
import { loadTermPoems } from '../../data/poems/builtin.js'
import { loadBuiltinTerm } from '../../data/curriculum.js'
import { distributeScores, getTermGradeNum } from './mathPaperCatalog.js'

const DEFAULT_TERMS = [
  { id: 'g1_s1', label: '一年级上' }, { id: 'g1_s2', label: '一年级下' },
  { id: 'g2_s1', label: '二年级上' }, { id: 'g2_s2', label: '二年级下' },
  { id: 'g3_s1', label: '三年级上' }, { id: 'g3_s2', label: '三年级下' },
  { id: 'g4_s1', label: '四年级上' }, { id: 'g4_s2', label: '四年级下' },
  { id: 'g5_s1', label: '五年级上' }, { id: 'g5_s2', label: '五年级下' },
  { id: 'g6_s1', label: '六年级上' }, { id: 'g6_s2', label: '六年级下' },
]

function pickUniqueOptions(answer, pool, rnd, count = 4) {
  const ans = String(answer)
  const set = [ans]
  for (const cand of shuffle(pool, rnd)) {
    if (set.length >= count) break
    const s = String(cand || '').trim()
    if (!s || s === ans || set.includes(s)) continue
    set.push(s)
  }
  const fallback = ['天', '地', '人', '日', '月', '水', '火', '山']
  for (const f of fallback) {
    if (set.length >= count) break
    if (!set.includes(f)) set.push(f)
  }
  return shuffle(set, rnd)
}

function poemLineText(line) {
  if (!Array.isArray(line)) return String(line || '')
  return line.map((p) => (Array.isArray(p) ? p[0] : p)).join('')
}

function poemLineChars(line) {
  if (!Array.isArray(line)) return []
  return line.map((p) => (Array.isArray(p) ? p[0] : p)).filter((c) => /[\u4e00-\u9fa5]/.test(c))
}

/** 构建当前学期的语文套卷清单（10 套：单元 4 + 期中 2 + 期末 3 + 错题重考 1） */
export function buildChinesePaperCatalog(termId) {
  const label = DEFAULT_TERMS.find((t) => t.id === termId)?.label || '一年级上'
  return [
    { id: `cn_${termId}_u1`, subject: 'chinese', termId, category: 'unit', tier: 'A', icon: '🌱', title: '第一阶段 · 字词拼音过关卷', subtitle: `${label}前半册基础字词与拼音 · 12 题 / 100 分`, sectionFilter: ['pinyin', 'fun', 'poem'] },
    { id: `cn_${termId}_u2`, subject: 'chinese', termId, category: 'unit', tier: 'A', icon: '🌿', title: '第二阶段 · 趣味成语积累卷', subtitle: `${label}反义/近义/量词/成语 · 12 题 / 100 分`, sectionFilter: ['pinyin', 'fun', 'poem'] },
    { id: `cn_${termId}_u3`, subject: 'chinese', termId, category: 'unit', tier: 'B', icon: '🏮', title: '第三阶段 · 古诗名句过关卷', subtitle: `${label}古诗接句/补字/作者 · 12 题 / 100 分`, sectionFilter: ['pinyin', 'poem', 'reading'] },
    { id: `cn_${termId}_u4`, subject: 'chinese', termId, category: 'unit', tier: 'B', icon: '📖', title: '第四阶段 · 短文阅读专项卷', subtitle: `${label}字词 + 分级阅读精练 · 12 题 / 100 分`, sectionFilter: ['pinyin', 'fun', 'reading'] },
    { id: `cn_${termId}_mid_a`, subject: 'chinese', termId, category: 'midterm', tier: 'A', icon: '📘', title: '语文期中模拟卷 A（基础达标）', subtitle: '拼音 20 + 积累 25 + 古诗 25 + 阅读 30 · 100 分', sectionFilter: ['pinyin', 'fun', 'poem', 'reading'] },
    { id: `cn_${termId}_mid_b`, subject: 'chinese', termId, category: 'midterm', tier: 'B', icon: '📙', title: '语文期中模拟卷 B（综合培优）', subtitle: '拼音 20 + 积累 25 + 古诗 25 + 阅读 30 · 100 分', sectionFilter: ['pinyin', 'fun', 'poem', 'reading'] },
    { id: `cn_${termId}_final_a`, subject: 'chinese', termId, category: 'final', tier: 'A', icon: '📗', title: '语文期末模拟卷 A（基础达标）', subtitle: '四维全册模拟 · 100 分', sectionFilter: ['pinyin', 'fun', 'poem', 'reading'] },
    { id: `cn_${termId}_final_b`, subject: 'chinese', termId, category: 'final', tier: 'B', icon: '📕', title: '语文期末模拟卷 B（综合提优）', subtitle: '四维全册提优 · 100 分', sectionFilter: ['pinyin', 'fun', 'poem', 'reading'] },
    { id: `cn_${termId}_final_c`, subject: 'chinese', termId, category: 'final', tier: 'C', icon: '🏆', title: '语文期末模拟卷 C（冲刺满贯）', subtitle: '四维全册冲刺 · 易错强化 · 100 分', sectionFilter: ['pinyin', 'fun', 'poem', 'reading'] },
    { id: `cn_${termId}_wrong`, subject: 'chinese', termId, category: 'wrong', tier: 'B', icon: '⚡', title: '语文专属错题重考卷', subtitle: '聚合听写/拼音/趣味语文错题 · 10 题 / 100 分', sectionFilter: ['pinyin', 'fun', 'poem', 'reading'] },
  ]
}

function buildPinyinCharSection(termData, grade, rnd, count, seedKey) {
  const out = []
  const unitLessons = (termData?.chineseUnits || []).flatMap((u) => u.lessons || [])
  const allChars = [...new Set(unitLessons.flatMap((l) => l.chars || []).filter(Boolean))]
  const allWords = [...new Set(unitLessons.flatMap((l) => l.words || []).filter(Boolean))]

  // 低年级偏向平翘舌/前后鼻音易混辨析 + 生字听音；中高年级偏向易错字音、形近字与词义
  const confusePacks = Object.values(CONFUSE_DRILLS || {}).filter((p) => Array.isArray(p?.items) && p.items.length)
  const funCharPool = CHINESE_FUN_BANK.filter((q) => (grade <= 2 ? q.cat === 'polyphone' || q.cat === 'similar_char' || q.cat === 'measure' : q.cat === 'polyphone' || q.cat === 'similar_char'))

  if (grade <= 2 && confusePacks.length) {
    const allItems = confusePacks.flatMap((p) => p.items.map((it) => ({ ...it, tip: p.tip, packTitle: p.title })))
    const pickedItems = shuffle(allItems, rnd).slice(0, Math.min(2, count))
    for (const ex of pickedItems) {
      const opts = pickUniqueOptions(ex.answer, [...(ex.options || []), ...allItems.map((x) => x.answer)], rnd, 4)
      out.push({
        id: `${seedKey}_py_${out.length + 1}`,
        section: '一、拼音与字词辨析',
        type: 'choice',
        prompt: `【${ex.packTitle}】“${ex.word}”中“${ex.char}”的正确读音是？`,
        audioText: ex.promptAudio || ex.word,
        audioLang: 'zh-CN',
        options: opts,
        answer: opts.indexOf(ex.answer),
        explain: ex.tip || `“${ex.word}”的正确读音是 ${ex.answer}。`,
      })
    }
  }

  for (const item of shuffle(funCharPool, rnd)) {
    if (out.length >= count) break
    const ans = item.answer
    const opts = item.options?.includes(ans) ? item.options.slice(0, 4) : pickUniqueOptions(ans, item.options || [], rnd, 4)
    out.push({
      id: `${seedKey}_py_${out.length + 1}`,
      section: '一、拼音与字词辨析',
      type: 'choice',
      prompt: item.prompt,
      options: opts,
      answer: opts.indexOf(ans),
      explain: item.explain || `正确答案是「${ans}」。`,
    })
  }

  for (const ch of shuffle(allChars, rnd)) {
    if (out.length >= count) break
    const opts = pickUniqueOptions(ch, allChars, rnd, 4)
    out.push({
      id: `${seedKey}_py_${out.length + 1}`,
      section: '一、拼音与字词辨析',
      type: 'choice',
      prompt: `点击听音，选出听到的本册生字：`,
      audioText: ch,
      audioLang: 'zh-CN',
      options: opts,
      answer: opts.indexOf(ch),
      explain: `该生字是「${ch}」${allWords.find((w) => w.includes(ch)) ? `（组词：${allWords.find((w) => w.includes(ch))}）` : ''}。`,
    })
  }

  return out.slice(0, count)
}

function buildFunSection(grade, rnd, count, seedKey, termData = null) {
  const band = grade <= 2 ? '1-2' : '3-6'
  const preferred = CHINESE_FUN_BANK.filter((q) => ['antonym', 'synonym', 'idiom', 'riddle', 'measure'].includes(q.cat) && (q.grade === band || !q.grade))
  const pool = preferred.length >= count ? preferred : CHINESE_FUN_BANK
  const out = []
  const gardenQuotes = (termData?.chineseUnits || [])
    .flatMap((u) => (u.garden || []).filter((g) => g?.text && g?.note && (g.type === 'quote' || g.type === 'idiom')))
  if (gardenQuotes.length >= 2 && count >= 4) {
    const picked = shuffle(gardenQuotes, rnd)[0]
    const ans = picked.text.slice(0, 60)
    const opts = pickUniqueOptions(ans, gardenQuotes.map((g) => g.text.slice(0, 60)), rnd, Math.min(4, gardenQuotes.length))
    if (opts.length >= 2) {
      out.push({
        id: `${seedKey}_gd_1`,
        section: '二、趣味语文与成语积累',
        type: 'choice',
        prompt: `【日积月累】与“${picked.note}”意思最匹配的是？`,
        options: opts,
        answer: opts.indexOf(ans),
        explain: `${picked.text} —— ${picked.note}`,
      })
    }
  }
  const rest = shuffle(pool, rnd).slice(0, Math.max(0, count - out.length)).map((q, idx) => {
    const opts = Array.isArray(q.options) && q.options.includes(q.answer) ? shuffle(q.options.slice(0, 4), rnd) : pickUniqueOptions(q.answer, q.options || [], rnd, 4)
    return {
      id: `${seedKey}_fun_${idx + 1}`,
      section: '二、趣味语文与成语积累',
      type: 'choice',
      prompt: `${q.tag ? `${q.tag}：` : ''}${q.prompt}`,
      options: opts,
      answer: opts.indexOf(q.answer),
      explain: q.explain || `正确答案是「${q.answer}」。`,
    }
  })
  return [...out, ...rest]
}

function buildPoemSection(poems, rnd, count, seedKey) {
  const valid = (poems || []).filter((p) => p && Array.isArray(p.lines) && p.lines.length >= 2)
  const out = []
  if (!valid.length) return out

  const allAuthors = [...new Set(valid.map((p) => String(p.author || '').trim()).filter(Boolean))]
  const allLines = valid.flatMap((p) => p.lines.map(poemLineText).filter(Boolean))
  const allChars = [...new Set(valid.flatMap((p) => p.lines.flatMap(poemLineChars)))]
  const chosenPoems = shuffle(valid, rnd)

  for (let i = 0; i < count; i++) {
    const poem = chosenPoems[i % chosenPoems.length]
    const lines = poem.lines.map(poemLineText).filter(Boolean)
    const mode = i % 3
    if (mode === 0 && lines.length >= 2) {
      const idx = Math.floor(rnd() * (lines.length - 1))
      const ans = lines[idx + 1]
      const opts = pickUniqueOptions(ans, [...lines.filter((l) => l !== ans), ...allLines], rnd, 4)
      out.push({
        id: `${seedKey}_pm_${i + 1}`,
        section: '三、古诗默写与赏析',
        type: 'choice',
        prompt: `《${poem.title}》中，“${lines[idx]}”的下一句是？`,
        options: opts,
        answer: opts.indexOf(ans),
        explain: `出自《${poem.title}》（${poem.author || '古诗'}）：${lines[idx]}${ans}`,
      })
    } else if (mode === 1 && poem.author && allAuthors.length >= 2) {
      const opts = pickUniqueOptions(poem.author, [...allAuthors, '李白', '杜甫', '白居易', '王维', '苏轼'], rnd, 4)
      out.push({
        id: `${seedKey}_pm_${i + 1}`,
        section: '三、古诗默写与赏析',
        type: 'choice',
        prompt: `古诗《${poem.title}》的作者/出处是？`,
        options: opts,
        answer: opts.indexOf(poem.author),
        explain: `《${poem.title}》的作者/出处为：${poem.author}。`,
      })
    } else {
      const chars = [...new Set(poem.lines.flatMap(poemLineChars))]
      const ch = chars[Math.floor(rnd() * Math.max(1, chars.length))] || '山'
      const line = lines.find((l) => l.includes(ch)) || lines[0]
      const blanked = line.replace(ch, '（ ）')
      const opts = pickUniqueOptions(ch, [...chars.filter((c) => c !== ch), ...allChars], rnd, 4)
      out.push({
        id: `${seedKey}_pm_${i + 1}`,
        section: '三、古诗默写与赏析',
        type: 'choice',
        prompt: `补全《${poem.title}》诗句：${blanked}`,
        options: opts,
        answer: opts.indexOf(ch),
        explain: `原句为：“${line}”，填入「${ch}」。`,
      })
    }
  }
  return out
}

function buildReadingSection(readings, rnd, seedKey) {
  if (!Array.isArray(readings) || !readings.length) return []
  const article = readings[Math.floor(rnd() * readings.length)]
  const passage = Array.isArray(article.paragraphs) ? article.paragraphs.join('\n') : String(article.passage || '')
  return (article.questions || []).slice(0, 3).map((q, idx) => {
    const rawOpts = Array.isArray(q.options) ? q.options.map(String) : []
    const ansIdx = typeof q.answer === 'number' ? q.answer : rawOpts.indexOf(String(q.answer))
    return {
      id: `${seedKey}_rd_${idx + 1}`,
      section: `四、短文阅读理解 · 《${article.title}》`,
      type: 'reading',
      passage,
      passageTitle: article.title,
      prompt: q.prompt,
      options: rawOpts,
      answer: ansIdx >= 0 ? ansIdx : 0,
      explain: q.explain || '回到原文仔细定位关键词句即可找到答案。',
    }
  })
}

async function resolveChineseSources(termId, provided = {}) {
  const termData = provided.termData || await loadBuiltinTerm(termId).catch(() => ({}))
  const poems = provided.poems || termData?.poems || await loadTermPoems(termId).catch(() => [])
  const band = bandByGradeTerm(termId)
  const readings = provided.readings || await loadReadingBand(band).catch(() => [])
  return { termData, poems, readings }
}

/**
 * 确定性生成一套语文 100 分标准互动试卷
 * @param {Object} paper 套卷清单项
 * @param {string} attemptSeed 默认 'std'
 * @param {Object} deps 可选注入数据源（用于 Node 压测或已加载数据）
 */
export async function generateChinesePaper(paper, attemptSeed = 'std', deps = {}) {
  const termId = paper?.termId || 'g1_s1'
  const seedKey = `${paper?.id || `cn_${termId}_std`}_${attemptSeed}`
  const rnd = mulberry32(hashSeed(seedKey))
  const grade = getTermGradeNum(termId)
  const { termData, poems, readings } = await resolveChineseSources(termId, deps)

  if (paper?.category === 'wrong') {
    const profile = deps.profile || null
    const wrongItems = (profile?.wrongQuestions || []).filter(
      (q) => q && q.subject === 'chinese' && !q.review?.mastered && q.prompt && q.answer !== undefined,
    )
    const questions = wrongItems.slice(0, 10).map((w, idx) => {
      const ans = String(w.answer)
      const opts = Array.isArray(w.options) && w.options.length >= 2 && w.options.includes(ans)
        ? shuffle(w.options.slice(0, 4), rnd)
        : pickUniqueOptions(ans, CHINESE_FUN_BANK.map((x) => x.answer), rnd, 4)
      return {
        id: `${seedKey}_cw_${idx + 1}`,
        section: '语文错题复盘',
        type: 'choice',
        prompt: `【错题】${w.prompt}`,
        options: opts,
        answer: opts.indexOf(ans),
        explain: w.explanation || `正确答案是「${ans}」。`,
      }
    })
    if (questions.length < 10) {
      questions.push(...buildFunSection(grade, rnd, 10 - questions.length, `${seedKey}_fill`))
    }
    const scores = distributeScores(questions.length, 100)
    return {
      id: paper.id,
      subject: 'chinese',
      termId,
      title: paper.title,
      subtitle: `含 ${Math.min(10, wrongItems.length)} 道待消灭语文错题 · 100 分`,
      category: 'wrong',
      tier: 'B',
      attemptSeed: String(attemptSeed),
      totalScore: 100,
      questions: questions.map((q, i) => ({ ...q, score: scores[i] })),
    }
  }

  const filter = Array.isArray(paper?.sectionFilter) && paper.sectionFilter.length
    ? paper.sectionFilter
    : ['pinyin', 'fun', 'poem', 'reading']
  const isFull4 = filter.length === 4

  const sections = []
  if (filter.includes('pinyin')) {
    const qs = buildPinyinCharSection(termData, grade, rnd, 4, seedKey)
    const pts = isFull4 ? [5, 5, 5, 5] : []
    sections.push({ key: 'pinyin', title: '一、拼音与字词辨析', targetTotal: 20, qs, pts })
  }
  if (filter.includes('fun')) {
    const qs = buildFunSection(grade, rnd, isFull4 ? 5 : 4, seedKey, termData)
    const pts = isFull4 ? [5, 5, 5, 5, 5] : []
    sections.push({ key: 'fun', title: '二、趣味语文与成语积累', targetTotal: 25, qs, pts })
  }
  if (filter.includes('poem')) {
    const qs = buildPoemSection(poems, rnd, isFull4 ? 5 : 4, seedKey)
    const pts = isFull4 ? [5, 5, 5, 5, 5] : []
    sections.push({ key: 'poem', title: '三、古诗默写与赏析', targetTotal: 25, qs, pts })
  }
  if (filter.includes('reading')) {
    const qs = buildReadingSection(readings, rnd, seedKey)
    const pts = isFull4 ? [10, 10, 10] : []
    sections.push({ key: 'reading', title: '四、短文阅读理解', targetTotal: 30, qs, pts })
  }

  const allQs = []
  for (const s of sections) {
    s.qs.forEach((q, idx) => {
      allQs.push({ ...q, score: s.pts[idx] || 0 })
    })
  }
  const exact100 = allQs.reduce((a, b) => a + b.score, 0) === 100 && allQs.every((q) => q.score > 0)
  const finalScores = exact100 ? allQs.map((q) => q.score) : distributeScores(allQs.length, 100)

  return {
    id: paper?.id || `cn_${termId}_std`,
    subject: 'chinese',
    termId,
    title: paper?.title || '语文综合模拟卷',
    subtitle: paper?.subtitle || '100 分标准互动卷',
    category: paper?.category || 'midterm',
    tier: paper?.tier || 'A',
    attemptSeed: String(attemptSeed),
    totalScore: 100,
    questions: allQs.map((q, i) => ({ ...q, score: finalScores[i] })),
  }
}

/** 自定义语文组卷 */
export async function buildCustomChinesePaper({
  termId = 'g1_s1',
  sections = ['pinyin', 'fun', 'poem', 'reading'],
  difficulty = '标准均衡',
  count = 15,
  includeWrong = true,
  profile = null,
  attemptSeed = String(Date.now()),
} = {}) {
  const rnd = mulberry32(hashSeed(`custom_cn_${termId}_${sections.join('-')}_${count}_${attemptSeed}`))
  const grade = getTermGradeNum(termId)
  const { termData, poems, readings } = await resolveChineseSources(termId)
  const qs = []
  const cleanCount = Math.max(5, Math.min(25, Number(count) || 15))
  const chosen = sections.length ? sections : ['pinyin', 'fun', 'poem', 'reading']

  if (includeWrong) {
    const maxW = Math.floor(cleanCount * 0.4)
    const wrongs = (profile?.wrongQuestions || []).filter((q) => q && q.subject === 'chinese' && !q.review?.mastered && q.prompt && q.answer !== undefined)
    for (const w of wrongs.slice(0, maxW)) {
      const ans = String(w.answer)
      const opts = Array.isArray(w.options) && w.options.length >= 2 && w.options.includes(ans)
        ? shuffle(w.options.slice(0, 4), rnd)
        : pickUniqueOptions(ans, CHINESE_FUN_BANK.map((x) => x.answer), rnd, 4)
      qs.push({ id: `ccn_w_${qs.length + 1}`, section: '历史错题复盘', type: 'choice', prompt: `【错题】${w.prompt}`, options: opts, answer: opts.indexOf(ans), explain: w.explanation || '' })
    }
  }

  if (chosen.includes('reading') && qs.length + 3 <= cleanCount) {
    qs.push(...buildReadingSection(readings, rnd, `ccn_${attemptSeed}`))
  }
  const others = chosen.filter((c) => c !== 'reading')
  let round = 0
  while (qs.length < cleanCount && round++ < 20) {
    const slot = others[(round - 1) % Math.max(1, others.length)] || 'fun'
    const batch = slot === 'pinyin'
      ? buildPinyinCharSection(termData, grade, rnd, 1, `ccn_${attemptSeed}_${round}`)
      : slot === 'poem'
        ? buildPoemSection(poems, rnd, 1, `ccn_${attemptSeed}_${round}`)
        : buildFunSection(grade, rnd, 1, `ccn_${attemptSeed}_${round}`)
    if (batch[0]) qs.push(batch[0])
  }

  const finalQs = qs.slice(0, cleanCount)
  const scores = distributeScores(finalQs.length, 100)
  return {
    id: `custom_cn_${termId}_${Date.now()}`,
    subject: 'chinese',
    termId,
    title: `自定义语文练习卷（${difficulty}）`,
    subtitle: `共 ${finalQs.length} 题 · 100 分`,
    category: 'custom',
    tier: difficulty === '培优冲刺' ? 'C' : difficulty === '基础巩固' ? 'A' : 'B',
    isCustom: true,
    totalScore: 100,
    questions: finalQs.map((q, i) => ({ ...q, score: scores[i] })),
  }
}

/** 转换后端 papers.json 为通用 Runner 试卷格式 */
export function adaptRemoteSubjectPaper(remote) {
  if (!remote || !Array.isArray(remote.sections)) return null
  const questions = []
  let idx = 0
  for (const sec of remote.sections) {
    const pts = Number(sec.pointsEach) || 0
    for (const q of sec.questions || []) {
      idx++
      const opts = q.type === 'judge'
        ? ['对', '错']
        : Array.isArray(q.options) && q.options.length
          ? q.options.map(String)
          : []
      const ansIdx = q.type === 'judge'
        ? (q.answer === true || q.answer === 'true' || q.answer === '对' ? 0 : 1)
        : typeof q.answer === 'number'
          ? q.answer
          : opts.indexOf(String(q.answer))
      questions.push({
        id: `${remote.id}_q${idx}`,
        section: sec.title || '真题精选',
        type: q.type || 'choice',
        passage: q.passage || '',
        audioText: q.audioText || '',
        audioLang: remote.subject === 'english' ? 'en-US' : 'zh-CN',
        prompt: q.prompt || '',
        options: opts,
        answer: ansIdx >= 0 ? ansIdx : 0,
        fillAnswers: q.type === 'fill' ? (Array.isArray(q.answer) ? q.answer.map(String) : [String(q.answer ?? '')]) : undefined,
        explain: q.explain || '',
        score: pts,
      })
    }
  }
  const hasPts = questions.length > 0 && questions.every((q) => q.score > 0)
  const scores = hasPts ? questions.map((q) => q.score) : distributeScores(questions.length, 100)
  const totalScore = scores.reduce((a, b) => a + b, 0)
  return {
    id: remote.id,
    subject: remote.subject,
    termId: remote.termId,
    title: remote.title,
    subtitle: `${remote.source || '真题精选'} · ${questions.length} 题 / ${totalScore} 分`,
    category: remote.paperType || 'final',
    tier: remote.difficulty === '培优' ? 'C' : remote.difficulty === '基础' ? 'A' : 'B',
    isRemote: true,
    totalScore,
    questions: questions.map((q, i) => ({ ...q, score: scores[i] })),
  }
}
