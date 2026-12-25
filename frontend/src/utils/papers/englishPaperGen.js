// =========================================================================
// 英语 100 分标准互动试卷引擎（复用 englishBank / phonicsBank / englishDialogBank / english-readers / vocabSrs）
// 四维结构：Part 1 Listening(25) + Part 2 Phonics(25) + Part 3 Dialog(20) + Part 4 Reading(30) = 100 分
// =========================================================================
import { hashSeed, mulberry32, shuffle } from '../../../../shared/date-rng.mjs'
import { PHONICS_BANK } from '../../data/phonicsBank.js'
import { DIALOG_PAIRS } from '../../data/englishDialogBank.js'
import { loadReaderLevel } from '../../data/english-readers/index.js'
import { ENGLISH_VOCAB_BANK } from '../../data/englishBank/index.js'
import { loadBuiltinTerm } from '../../data/curriculum.js'
import { isVocabDue, normalizeVocabKey } from '../vocabSrs.js'
import { distributeScores, getTermGradeNum } from './mathPaperCatalog.js'

const TERM_LABELS_SIMPLE = {
  g1_s1: '一年级上', g1_s2: '一年级下', g2_s1: '二年级上', g2_s2: '二年级下',
  g3_s1: '三年级上', g3_s2: '三年级下', g4_s1: '四年级上', g4_s2: '四年级下',
  g5_s1: '五年级上', g5_s2: '五年级下', g6_s1: '六年级上', g6_s2: '六年级下',
}

function readerLevelForGrade(grade) {
  if (grade <= 2) return 'L1'
  if (grade <= 4) return 'L2'
  return 'L3'
}

function pickOpts(answer, pool, rnd, count = 4) {
  const ans = String(answer)
  const out = [ans]
  for (const cand of shuffle(pool, rnd)) {
    if (out.length >= count) break
    const s = String(cand || '').trim()
    if (!s || s === ans || out.includes(s)) continue
    out.push(s)
  }
  const fallback = ['apple', 'book', 'cat', 'dog', 'pen', 'sun']
  for (const f of fallback) {
    if (out.length >= count) break
    if (!out.includes(f)) out.push(f)
  }
  return shuffle(out, rnd)
}

/** 构建当前学期英语套卷清单（10 套：单元 4 + 期中 2 + 期末 3 + 错题生词 1） */
export function buildEnglishPaperCatalog(termId) {
  const label = TERM_LABELS_SIMPLE[termId] || '一年级上'
  return [
    { id: `en_${termId}_u1`, subject: 'english', termId, category: 'unit', tier: 'A', icon: '🎧', title: 'Unit 1–2 · 听力词汇过关卷', subtitle: `${label} · 听音选词 + 自然拼读 · 100 分`, sectionFilter: ['listening', 'phonics', 'dialog'] },
    { id: `en_${termId}_u2`, subject: 'english', termId, category: 'unit', tier: 'A', icon: '🔤', title: 'Unit 3–4 · 自然拼读专项卷', subtitle: `${label} · 音素辨析 + 词义匹配 · 100 分`, sectionFilter: ['listening', 'phonics', 'dialog'] },
    { id: `en_${termId}_u3`, subject: 'english', termId, category: 'unit', tier: 'B', icon: '💬', title: 'Unit 5–6 · 情景交际过关卷', subtitle: `${label} · 日常对话 + 听力 · 100 分`, sectionFilter: ['listening', 'dialog', 'reading'] },
    { id: `en_${termId}_u4`, subject: 'english', termId, category: 'unit', tier: 'B', icon: '📖', title: '分级阅读专项突破卷', subtitle: `${label} · 绘本/短文阅读理解 · 100 分`, sectionFilter: ['listening', 'phonics', 'reading'] },
    { id: `en_${termId}_mid_a`, subject: 'english', termId, category: 'midterm', tier: 'A', icon: '📘', title: '英语期中模拟卷 A（基础达标）', subtitle: '听力 25 + 拼读 25 + 情景 20 + 阅读 30 · 100 分', sectionFilter: ['listening', 'phonics', 'dialog', 'reading'] },
    { id: `en_${termId}_mid_b`, subject: 'english', termId, category: 'midterm', tier: 'B', icon: '📙', title: '英语期中模拟卷 B（综合培优）', subtitle: '听力 25 + 拼读 25 + 情景 20 + 阅读 30 · 100 分', sectionFilter: ['listening', 'phonics', 'dialog', 'reading'] },
    { id: `en_${termId}_final_a`, subject: 'english', termId, category: 'final', tier: 'A', icon: '📗', title: '英语期末模拟卷 A（基础达标）', subtitle: '四维全册模拟 · 100 分', sectionFilter: ['listening', 'phonics', 'dialog', 'reading'] },
    { id: `en_${termId}_final_b`, subject: 'english', termId, category: 'final', tier: 'B', icon: '📕', title: '英语期末模拟卷 B（综合提优）', subtitle: '四维全册提优 · 100 分', sectionFilter: ['listening', 'phonics', 'dialog', 'reading'] },
    { id: `en_${termId}_final_c`, subject: 'english', termId, category: 'final', tier: 'C', icon: '🏆', title: '英语期末模拟卷 C（冲刺满贯）', subtitle: '四维全册冲刺 · 综合验收 · 100 分', sectionFilter: ['listening', 'phonics', 'dialog', 'reading'] },
    { id: `en_${termId}_wrong`, subject: 'english', termId, category: 'wrong', tier: 'B', icon: '⚡', title: '专属错题与生词重考卷', subtitle: '联动生词本/今日到期词 + 英语错题 · 10 题 / 100 分', sectionFilter: ['listening', 'phonics', 'dialog', 'reading'] },
  ]
}

function collectTermWords(termData) {
  const seen = new Set()
  const out = []
  for (const u of termData?.englishUnits || []) {
    for (const w of u.words || []) {
      const k = normalizeVocabKey(w?.word)
      if (!k || seen.has(k)) continue
      seen.add(k)
      out.push(w)
    }
  }
  return out.length >= 6 ? out : ENGLISH_VOCAB_BANK.slice(0, 60)
}

function collectAllDialogPairs() {
  return Object.values(DIALOG_PAIRS || {}).flat().filter((p) => p?.a?.en && p?.b?.en)
}

function buildListeningSection(wordPool, rnd, count, seedKey) {
  const words = shuffle(wordPool, rnd)
  const labelPool = wordPool.map((w) => `${w.emoji || ''} ${w.cn || w.word}`.trim())
  return words.slice(0, count).map((w, idx) => {
    const ans = `${w.emoji || ''} ${w.cn || w.word}`.trim()
    const opts = pickOpts(ans, labelPool, rnd, 4)
    return {
      id: `${seedKey}_lis_${idx + 1}`,
      section: 'Part 1 · Listening 听音选词',
      type: 'choice',
      prompt: `点击播放单词音频，选出对应的中文意思：`,
      audioText: String(w.word),
      audioLang: 'en-US',
      options: opts,
      answer: opts.indexOf(ans),
      explain: `${w.word}${w.ipa ? ` ${w.ipa}` : ''} 的意思是「${w.cn || ''}」。`,
    }
  })
}

function buildPhonicsSection(wordPool, rnd, count, seedKey) {
  const pool = shuffle(PHONICS_BANK || [], rnd)
  const allCn = [...pool.map((p) => `${p.emoji || ''} ${p.cn}`.trim()), ...wordPool.map((w) => `${w.emoji || ''} ${w.cn || ''}`.trim())]
  const out = []
  for (let i = 0; i < count; i++) {
    const item = pool[i % Math.max(1, pool.length)]
    if (!item) break
    if (i % 2 === 0) {
      const target = `${item.emoji || ''} ${item.cn}`.trim()
      const opts = pickOpts(target, allCn, rnd, 4)
      out.push({
        id: `${seedKey}_ph_${i + 1}`,
        section: 'Part 2 · Phonics & Spelling 自然拼读',
        type: 'choice',
        prompt: `按拼读规则【${item.pattern}】，单词 “${item.word}” 的意思是？`,
        audioText: item.word,
        audioLang: 'en-US',
        options: opts,
        answer: opts.indexOf(target),
        explain: `“${item.word}”${item.ipa ? ` ${item.ipa}` : ''} 符合 ${item.pattern} 拼读规律，意思是「${item.cn}」。`,
      })
    } else {
      const opts = pickOpts(item.pattern, (PHONICS_BANK || []).map((p) => p.pattern), rnd, 4)
      out.push({
        id: `${seedKey}_ph_${i + 1}`,
        section: 'Part 2 · Phonics & Spelling 自然拼读',
        type: 'choice',
        prompt: `单词 “${item.word}”（${item.cn}）属于哪一组自然拼读规则？`,
        audioText: item.word,
        audioLang: 'en-US',
        options: opts,
        answer: opts.indexOf(item.pattern),
        explain: `“${item.word}” 包含字母组合/规则 ${item.pattern}。`,
      })
    }
  }
  return out
}

function buildDialogSection(rnd, count, seedKey) {
  const all = collectAllDialogPairs()
  const answersPool = all.map((p) => p.b.en)
  return shuffle(all, rnd).slice(0, count).map((pair, idx) => {
    const ans = pair.b.en
    const opts = pickOpts(ans, answersPool, rnd, 4)
    return {
      id: `${seedKey}_dg_${idx + 1}`,
      section: 'Part 3 · Everyday Dialog 日常情景问答',
      type: 'choice',
      prompt: `A: "${pair.a.en}"\n请选出 B 最合适的回答：`,
      audioText: pair.a.en,
      audioLang: 'en-US',
      options: opts,
      answer: opts.indexOf(ans),
      explain: `${pair.a.en}（${pair.a.cn}） → ${pair.b.en}（${pair.b.cn}）。`,
    }
  })
}

function buildEnglishReadingSection(readers, rnd, seedKey) {
  if (!Array.isArray(readers) || !readers.length) return []
  const article = readers[Math.floor(rnd() * readers.length)]
  const passage = Array.isArray(article.sentences)
    ? article.sentences.map((s) => s.en).join(' ')
    : String(article.passage || '')
  return (article.questions || []).slice(0, 3).map((q, idx) => {
    const rawOpts = Array.isArray(q.options) ? q.options.map(String) : []
    const ansIdx = typeof q.answer === 'number' ? q.answer : rawOpts.indexOf(String(q.answer))
    return {
      id: `${seedKey}_erd_${idx + 1}`,
      section: `Part 4 · Reading · ${article.title}`,
      type: 'reading',
      passage,
      passageTitle: `${article.title}${article.titleCn ? `（${article.titleCn}）` : ''}`,
      prompt: q.promptCn ? `${q.prompt}\n（${q.promptCn}）` : q.prompt,
      options: rawOpts,
      answer: ansIdx >= 0 ? ansIdx : 0,
      explain: q.explain || '结合短文关键词句选择正确选项。',
    }
  })
}

async function resolveEnglishSources(termId, provided = {}) {
  const termData = provided.termData || await loadBuiltinTerm(termId).catch(() => ({}))
  const grade = getTermGradeNum(termId)
  const level = readerLevelForGrade(grade)
  const readers = provided.readers || await loadReaderLevel(level).catch(() => [])
  return { termData, readers, wordPool: collectTermWords(termData) }
}

/** 确定性生成一套英语 100 分标准互动试卷 */
export async function generateEnglishPaper(paper, attemptSeed = 'std', deps = {}) {
  const termId = paper?.termId || 'g1_s1'
  const seedKey = `${paper?.id || `en_${termId}_std`}_${attemptSeed}`
  const rnd = mulberry32(hashSeed(seedKey))
  const { wordPool, readers } = await resolveEnglishSources(termId, deps)

  if (paper?.category === 'wrong') {
    const profile = deps.profile || null
    const qs = []
    const mastery = profile?.vocabMastery || {}
    const dueWords = []
    for (const [k, rec] of Object.entries(mastery)) {
      if (isVocabDue(rec) || rec?.bookmarked) {
        const hit = wordPool.find((w) => normalizeVocabKey(w.word) === k) || ENGLISH_VOCAB_BANK.find((w) => normalizeVocabKey(w.word) === k)
        if (hit) dueWords.push(hit)
      }
    }
    const wrongItems = (profile?.wrongQuestions || []).filter(
      (q) => q && q.subject === 'english' && !q.review?.mastered && q.prompt && q.answer !== undefined,
    )
    for (const w of wrongItems.slice(0, 5)) {
      const ans = String(w.answer)
      const opts = Array.isArray(w.options) && w.options.length >= 2 && w.options.includes(ans)
        ? shuffle(w.options.slice(0, 4), rnd)
        : pickOpts(ans, wordPool.map((x) => x.word), rnd, 4)
      qs.push({ id: `${seedKey}_ew_${qs.length + 1}`, section: '英语错题复盘', type: 'choice', prompt: `【错题】${w.prompt}`, options: opts, answer: opts.indexOf(ans), explain: w.explanation || '' })
    }
    if (dueWords.length) {
      qs.push(...buildListeningSection(dueWords, rnd, Math.min(5, 10 - qs.length), `${seedKey}_srs`))
    }
    if (qs.length < 10) {
      qs.push(...buildListeningSection(wordPool, rnd, 10 - qs.length, `${seedKey}_fill`))
    }
    const finalQs = qs.slice(0, 10)
    const scores = distributeScores(finalQs.length, 100)
    return {
      id: paper.id,
      subject: 'english',
      termId,
      title: paper.title,
      subtitle: `聚合 ${Math.min(5, wrongItems.length)} 道错题 + ${dueWords.length} 个到期/生词 · 100 分`,
      category: 'wrong',
      tier: 'B',
      attemptSeed: String(attemptSeed),
      totalScore: 100,
      questions: finalQs.map((q, i) => ({ ...q, score: scores[i] })),
    }
  }

  const filter = Array.isArray(paper?.sectionFilter) && paper.sectionFilter.length
    ? paper.sectionFilter
    : ['listening', 'phonics', 'dialog', 'reading']
  const isFull4 = filter.length === 4

  const sections = []
  if (filter.includes('listening')) {
    sections.push({ qs: buildListeningSection(wordPool, rnd, 5, seedKey), pts: isFull4 ? [5, 5, 5, 5, 5] : [] })
  }
  if (filter.includes('phonics')) {
    sections.push({ qs: buildPhonicsSection(wordPool, rnd, isFull4 ? 5 : 4, seedKey), pts: isFull4 ? [5, 5, 5, 5, 5] : [] })
  }
  if (filter.includes('dialog')) {
    sections.push({ qs: buildDialogSection(rnd, 4, seedKey), pts: isFull4 ? [5, 5, 5, 5] : [] })
  }
  if (filter.includes('reading')) {
    sections.push({ qs: buildEnglishReadingSection(readers, rnd, seedKey), pts: isFull4 ? [10, 10, 10] : [] })
  }

  const allQs = []
  for (const s of sections) {
    s.qs.forEach((q, idx) => allQs.push({ ...q, score: s.pts[idx] || 0 }))
  }
  const exact100 = allQs.reduce((a, b) => a + b.score, 0) === 100 && allQs.every((q) => q.score > 0)
  const finalScores = exact100 ? allQs.map((q) => q.score) : distributeScores(allQs.length, 100)

  return {
    id: paper?.id || `en_${termId}_std`,
    subject: 'english',
    termId,
    title: paper?.title || '英语综合模拟卷',
    subtitle: paper?.subtitle || '100 分标准互动卷',
    category: paper?.category || 'midterm',
    tier: paper?.tier || 'A',
    attemptSeed: String(attemptSeed),
    totalScore: 100,
    questions: allQs.map((q, i) => ({ ...q, score: finalScores[i] })),
  }
}

/** 自定义英语组卷 */
export async function buildCustomEnglishPaper({
  termId = 'g1_s1',
  sections = ['listening', 'phonics', 'dialog', 'reading'],
  difficulty = '标准均衡',
  count = 15,
  includeWrong = true,
  profile = null,
  attemptSeed = String(Date.now()),
} = {}) {
  const rnd = mulberry32(hashSeed(`custom_en_${termId}_${sections.join('-')}_${count}_${attemptSeed}`))
  const { wordPool, readers } = await resolveEnglishSources(termId)
  const qs = []
  const cleanCount = Math.max(5, Math.min(25, Number(count) || 15))
  const chosen = sections.length ? sections : ['listening', 'phonics', 'dialog', 'reading']

  if (includeWrong) {
    const maxW = Math.floor(cleanCount * 0.4)
    const wrongs = (profile?.wrongQuestions || []).filter((q) => q && q.subject === 'english' && !q.review?.mastered && q.prompt && q.answer !== undefined)
    for (const w of wrongs.slice(0, maxW)) {
      const ans = String(w.answer)
      const opts = Array.isArray(w.options) && w.options.length >= 2 && w.options.includes(ans)
        ? shuffle(w.options.slice(0, 4), rnd)
        : pickOpts(ans, wordPool.map((x) => x.word), rnd, 4)
      qs.push({ id: `cen_w_${qs.length + 1}`, section: '历史错题复盘', type: 'choice', prompt: `【错题】${w.prompt}`, options: opts, answer: opts.indexOf(ans), explain: w.explanation || '' })
    }
  }

  if (chosen.includes('reading') && qs.length + 3 <= cleanCount) {
    qs.push(...buildEnglishReadingSection(readers, rnd, `cen_${attemptSeed}`))
  }
  const others = chosen.filter((c) => c !== 'reading')
  let round = 0
  while (qs.length < cleanCount && round++ < 20) {
    const slot = others[(round - 1) % Math.max(1, others.length)] || 'listening'
    const batch = slot === 'phonics'
      ? buildPhonicsSection(wordPool, rnd, 1, `cen_${attemptSeed}_${round}`)
      : slot === 'dialog'
        ? buildDialogSection(rnd, 1, `cen_${attemptSeed}_${round}`)
        : buildListeningSection(wordPool, rnd, 1, `cen_${attemptSeed}_${round}`)
    if (batch[0]) qs.push(batch[0])
  }

  const finalQs = qs.slice(0, cleanCount)
  const scores = distributeScores(finalQs.length, 100)
  return {
    id: `custom_en_${termId}_${Date.now()}`,
    subject: 'english',
    termId,
    title: `自定义英语练习卷（${difficulty}）`,
    subtitle: `共 ${finalQs.length} 题 · 100 分`,
    category: 'custom',
    tier: difficulty === '培优冲刺' ? 'C' : difficulty === '基础巩固' ? 'A' : 'B',
    isCustom: true,
    totalScore: 100,
    questions: finalQs.map((q, i) => ({ ...q, score: scores[i] })),
  }
}
