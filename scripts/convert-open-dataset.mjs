#!/usr/bin/env node
/**
 * 开源/公开小学题库合规离线清洗转换脚本
 * 支持：
 *   --source ape210k        (JSONL: original_text, equation, ans)
 *   --source gsm8k_zh       (JSONL/JSON: question_zh, answer_zh)
 *   --source chinese_poetry (JSON: title, author, paragraphs — 仅保留小学必背白名单交集)
 * 输出严格符合 backend/server/lib/papers-store.mjs validatePaper() 的导入 JSON 包。
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { validatePaper } from '../backend/server/lib/papers-store.mjs'

const PRIMARY_POEM_WHITELIST = new Set([
  '静夜思', '春晓', '咏鹅', '悯农', '登鹳雀楼', '望庐山瀑布', '江雪', '绝句',
  '早发白帝城', '赠汪伦', '黄鹤楼送孟浩然之广陵', '望天门山', '饮湖上初晴后雨', '题西林壁',
  '咏柳', '村居', '小池', '池上', '所见', '山行', '清明', '元日', '九月九日忆山东兄弟',
  '鹿柴', '竹里馆', '寻隐者不遇', '枫桥夜泊', '渔歌子', '忆江南', '江南', '敕勒歌',
  '游子吟', '出塞', '凉州词', '芙蓉楼送辛渐', '送元二使安西', '泊船瓜洲', '晓出净慈寺送林子方',
  '春日', '惠崇春江晚景', '三衢道中', '四时田园杂兴', '示儿', '秋夜将晓出篱门迎凉有感', '己亥杂诗',
  '题临安邸', '梅花', '小儿垂钓', '夜宿山寺', '赋得古原草送别', '回乡偶书', '宿新市徐公店',
  '乡村四月', '蜂', '墨梅', '竹石', '石灰吟', '寒食', '迢迢牵牛星', '十五夜望月', '长歌行',
])

const IMPERIAL_RE = /英尺|英寸|英里|加仑|磅|盎司|美元|美分|华氏|feet|inch|dollar|gallon/i
const BAD_TEXT_RE = /\uFFFD|<\s*script|javascript:/i

function parseArgs(argv) {
  const args = {}
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith('--')) {
      const k = a.slice(2)
      const next = argv[i + 1]
      if (next && !next.startsWith('--')) {
        args[k] = next
        i++
      } else {
        args[k] = true
      }
    }
  }
  return args
}

function readRecords(filePath) {
  const raw = readFileSync(filePath, 'utf8').trim()
  if (!raw) return []
  if (raw.startsWith('[')) return JSON.parse(raw)
  return raw.split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line))
}

function parseNumericAnswer(ansRaw) {
  const s = String(ansRaw ?? '').replace(/,/g, '').trim()
  const m = /-?\d+(?:\.\d+)?/.exec(s)
  if (!m) return null
  const n = Number(m[0])
  return Number.isFinite(n) ? n : null
}

function makeNumericOptions(ans) {
  const opts = new Set([String(ans)])
  const step = Number.isInteger(ans) ? Math.max(1, Math.round(Math.abs(ans) * 0.1) || 1) : 0.5
  const deltas = [step, -step, step * 2, -step * 2, 1, -1, 2, -2, 5, 10]
  for (const d of deltas) {
    if (opts.size >= 4) break
    const cand = Number.isInteger(ans) ? Math.round(ans + d) : Number((ans + d).toFixed(2))
    if (cand >= 0 && String(cand) !== String(ans)) opts.add(String(cand))
  }
  let extra = 1
  while (opts.size < 4) {
    const v = String(Math.max(0, Math.round(Math.abs(ans) + extra++)))
    opts.add(v)
  }
  return [...opts].sort(() => Math.random() - 0.5)
}

function inferGradeFromApe(rec) {
  const eq = String(rec.equation || '')
  const text = String(rec.original_text || '')
  if (/[%％]|分数|\/\d/.test(text + eq)) return 5
  if (/\d+\.\d+/.test(text + eq)) return 4
  if (/[*×/÷]/.test(eq)) return 3
  return 2
}

function convertApe210k(records, { gradeFilter, limit, perPaper }) {
  const cleaned = []
  for (const rec of records) {
    if (cleaned.length >= limit) break
    const text = String(rec?.original_text || '').trim()
    const eq = String(rec?.equation || '').trim()
    const ansRaw = String(rec?.ans ?? '').trim()
    if (!text || text.length < 6 || text.length > 180 || BAD_TEXT_RE.test(text)) continue
    if (/[\^√∑]|x.*y/i.test(eq)) continue
    if (/[a-zA-Z]/.test(ansRaw) || !ansRaw) continue
    const num = parseNumericAnswer(ansRaw)
    if (num === null || num < 0) continue
    const g = inferGradeFromApe(rec)
    if (gradeFilter && g !== gradeFilter && Math.abs(g - gradeFilter) > 1) continue
    const opts = makeNumericOptions(num)
    cleaned.push({
      type: 'choice',
      prompt: text,
      passage: '',
      audioText: '',
      options: opts,
      answer: opts.indexOf(String(num)),
      explain: eq ? `参考算式：${eq}，答案：${num}` : `正确答案：${num}`,
    })
  }
  return chunkToPapers(cleaned, {
    subject: 'math',
    termId: `g${gradeFilter || 3}_s1`,
    idPrefix: `ext_ape210k_g${gradeFilter || 3}`,
    titlePrefix: `${gradeFilter || 3}年级数学应用题精选卷`,
    source: 'Ape210K（离线清洗精选）',
    difficulty: (gradeFilter || 3) >= 5 ? '培优' : '标准',
    perPaper,
    secTitle: '一、经典应用题（单选）',
  })
}

function convertGsm8kZh(records, { gradeFilter, limit, perPaper }) {
  const cleaned = []
  for (const rec of records) {
    if (cleaned.length >= limit) break
    const q = String(rec?.question_zh || rec?.question || '').trim()
    const a = String(rec?.answer_zh || rec?.answer || '').trim()
    if (!q || q.length > 160 || BAD_TEXT_RE.test(q) || IMPERIAL_RE.test(q)) continue
    const m = /####\s*(-?\d+(?:\.\d+)?)/.exec(a)
    if (!m) continue
    const num = Number(m[1])
    if (!Number.isFinite(num) || num < 0) continue
    const explain = a.replace(/####.*$/, '').trim().slice(0, 300)
    const opts = makeNumericOptions(num)
    cleaned.push({
      type: 'choice',
      prompt: q,
      passage: '',
      audioText: '',
      options: opts,
      answer: opts.indexOf(String(num)),
      explain: explain || `答案：${num}`,
    })
  }
  return chunkToPapers(cleaned, {
    subject: 'math',
    termId: `g${gradeFilter || 5}_s1`,
    idPrefix: `ext_gsm8k_g${gradeFilter || 5}`,
    titlePrefix: `${gradeFilter || 5}年级数学思维冲刺卷`,
    source: 'GSM8K_zh（离线清洗精选）',
    difficulty: '培优',
    perPaper,
    secTitle: '一、多步思维应用题',
  })
}

function convertChinesePoetry(records, { gradeFilter, limit, perPaper }) {
  const pool = records.filter((p) => {
    const t = String(p?.title || '').trim()
    return t && PRIMARY_POEM_WHITELIST.has(t) && Array.isArray(p?.paragraphs) && p.paragraphs.length >= 2 && !BAD_TEXT_RE.test(t)
  })
  const allAuthors = [...new Set(pool.map((p) => String(p.author || '').trim()).filter(Boolean))]
  const cleaned = []
  for (const p of pool) {
    if (cleaned.length >= limit) break
    const lines = p.paragraphs.flatMap((l) => String(l).split(/[，。？！；]/).map((s) => s.trim()).filter((s) => s.length >= 4))
    if (lines.length < 2) continue
    const ans = lines[1]
    const distractors = pool
      .filter((x) => x.title !== p.title)
      .flatMap((x) => x.paragraphs.flatMap((l) => String(l).split(/[，。？！；]/).map((s) => s.trim()).filter((s) => s.length >= 4)))
      .filter((s) => s !== ans)
    const opts = [ans]
    for (const d of distractors) {
      if (opts.length >= 4) break
      if (!opts.includes(d)) opts.push(d)
    }
    while (opts.length < 4) opts.push(`春眠不觉晓${opts.length}`)
    cleaned.push({
      type: 'choice',
      prompt: `《${p.title}》中，“${lines[0]}”的下一句是？`,
      passage: '',
      audioText: '',
      options: opts,
      answer: 0,
      explain: `出自《${p.title}》（${p.author || '佚名'}）：${lines[0]}，${ans}。`,
    })
    if (cleaned.length < limit && p.author && allAuthors.length >= 2) {
      const aOpts = [p.author]
      for (const a of [...allAuthors, '李白', '杜甫', '王维', '苏轼']) {
        if (aOpts.length >= 4) break
        if (!aOpts.includes(a)) aOpts.push(a)
      }
      cleaned.push({
        type: 'choice',
        prompt: `古诗《${p.title}》的作者是？`,
        passage: '',
        audioText: '',
        options: aOpts,
        answer: 0,
        explain: `《${p.title}》的作者是 ${p.author}。`,
      })
    }
  }
  return chunkToPapers(cleaned, {
    subject: 'chinese',
    termId: `g${gradeFilter || 3}_s1`,
    idPrefix: `ext_poetry_g${gradeFilter || 3}`,
    titlePrefix: `${gradeFilter || 3}年级古诗必背拓展卷`,
    source: 'chinese-poetry（小学必背白名单精选）',
    difficulty: '标准',
    perPaper,
    secTitle: '一、必背古诗积累与默写',
  })
}

function chunkToPapers(questions, meta) {
  const per = Math.max(1, Math.min(50, meta.perPaper || 10))
  const papers = []
  for (let i = 0; i < questions.length; i += per) {
    const slice = questions.slice(i, i + per)
    if (!slice.length) break
    const idx = papers.length + 1
    const basePts = Math.floor(100 / slice.length)
    const candidate = {
      id: `${meta.idPrefix}_${String(idx).padStart(2, '0')}`,
      subject: meta.subject,
      termId: meta.termId,
      paperType: 'special',
      title: `${meta.titlePrefix}（${idx}）`,
      source: meta.source,
      difficulty: meta.difficulty,
      durationMin: Math.max(15, slice.length * 2),
      status: 'draft',
      pinned: false,
      sections: [
        {
          title: meta.secTitle,
          pointsEach: Math.max(1, basePts),
          questions: slice,
        },
      ],
    }
    const v = validatePaper(candidate)
    if (v.ok) papers.push(v.normalized)
    else throw new Error(`生成试卷校验失败 (${candidate.id}): ${v.errors.join('；')}`)
  }
  return papers
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const args = parseArgs(process.argv.slice(2))
  const source = String(args.source || '').toLowerCase()
  const input = args.input ? path.resolve(String(args.input)) : ''
  const out = args.out ? path.resolve(String(args.out)) : ''
  const gradeFilter = args.grade ? Number(args.grade) : 0
  const limit = args.limit ? Number(args.limit) : 150
  const perPaper = args['per-paper'] ? Number(args['per-paper']) : 15

  if (!source || !input || !out) {
    console.error('用法：node scripts/convert-open-dataset.mjs --source ape210k|gsm8k_zh|chinese_poetry --input <文件> --out <输出JSON> [--grade 3] [--limit 150] [--per-paper 15]')
    process.exit(1)
  }

  const records = readRecords(input)
  let papers = []
  if (source === 'ape210k') papers = convertApe210k(records, { gradeFilter, limit, perPaper })
  else if (source === 'gsm8k_zh') papers = convertGsm8kZh(records, { gradeFilter, limit, perPaper })
  else if (source === 'chinese_poetry' || source === 'chinese-poetry') papers = convertChinesePoetry(records, { gradeFilter, limit, perPaper })
  else {
    console.error(`不支持的 --source: ${source}`)
    process.exit(1)
  }

  mkdirSync(path.dirname(out), { recursive: true })
  writeFileSync(out, JSON.stringify({ papers }, null, 2), 'utf8')
  console.log(`[convert-open-dataset] source=${source} 输入 ${records.length} 条 -> 导出 ${papers.length} 套校验通过试卷 -> ${out}`)
}

export { convertApe210k, convertGsm8kZh, convertChinesePoetry }
