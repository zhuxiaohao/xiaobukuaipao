// =========================================================================
// 固定真题试卷库后端存储与强校验层（原子写入 backend/data/papers.json，零外部依赖）
// =========================================================================
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'

export const PAPER_SUBJECTS = ['math', 'chinese', 'english']
export const PAPER_TERMS = [
  'g1_s1', 'g1_s2', 'g2_s1', 'g2_s2', 'g3_s1', 'g3_s2',
  'g4_s1', 'g4_s2', 'g5_s1', 'g5_s2', 'g6_s1', 'g6_s2',
]
export const PAPER_TYPES = ['unit', 'monthly', 'midterm', 'final', 'special']
export const PAPER_DIFFICULTIES = ['基础', '标准', '培优']
export const QUESTION_TYPES = ['choice', 'judge', 'fill', 'reading']

const ID_RE = /^[a-z0-9_-]{3,64}$/
const XSS_RE = /<\s*script|javascript:|onerror\s*=|onload\s*=/i

function cleanStr(val) {
  return typeof val === 'string' ? val.trim() : ''
}

function checkNoXssDeep(value, errors, fieldPath) {
  if (typeof value === 'string') {
    if (XSS_RE.test(value)) errors.push(`${fieldPath} 包含不安全脚本片段`)
    return
  }
  if (Array.isArray(value)) {
    value.forEach((v, i) => checkNoXssDeep(v, errors, `${fieldPath}[${i}]`))
    return
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      checkNoXssDeep(v, errors, `${fieldPath}.${k}`)
    }
  }
}

/** 校验并归一化单套真题试卷 JSON；自动计算 totalScore 与 questionCount */
export function validatePaper(raw) {
  const errors = []
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, errors: ['试卷必须是 JSON 对象'], normalized: null }
  }
  checkNoXssDeep(raw, errors, 'paper')

  const id = cleanStr(raw.id)
  if (!ID_RE.test(id)) errors.push('id 仅允许 3-64 位小写字母、数字、下划线或短横线')

  const subject = cleanStr(raw.subject)
  if (!PAPER_SUBJECTS.includes(subject)) errors.push(`subject 必须是 ${PAPER_SUBJECTS.join(' / ')} 之一`)

  const termId = cleanStr(raw.termId)
  if (!PAPER_TERMS.includes(termId)) errors.push(`termId 必须是 12 学期枚举之一（收到: ${termId || '空'}）`)

  const paperType = PAPER_TYPES.includes(cleanStr(raw.paperType)) ? cleanStr(raw.paperType) : 'final'
  const title = cleanStr(raw.title)
  if (title.length < 2 || title.length > 80) errors.push('title 长度需为 2-80 字')

  const source = cleanStr(raw.source) || '公开教研精选 / 家长录入'
  const difficulty = PAPER_DIFFICULTIES.includes(cleanStr(raw.difficulty)) ? cleanStr(raw.difficulty) : '标准'
  const durationMin = Math.max(5, Math.min(120, Number(raw.durationMin) || 40))
  const status = raw.status === 'draft' ? 'draft' : 'published'
  const pinned = Boolean(raw.pinned)

  const rawSections = Array.isArray(raw.sections) ? raw.sections : []
  if (!rawSections.length) errors.push('sections 至少包含 1 个大题板块')

  let questionCount = 0
  let totalScore = 0
  const sections = []

  rawSections.forEach((sec, sIdx) => {
    if (!sec || typeof sec !== 'object') {
      errors.push(`sections[${sIdx}] 必须是对象`)
      return
    }
    const secTitle = cleanStr(sec.title) || `第 ${sIdx + 1} 大题`
    const pointsEach = Math.max(1, Math.min(50, Number(sec.pointsEach) || 5))
    const rawQs = Array.isArray(sec.questions) ? sec.questions : []
    if (!rawQs.length) {
      errors.push(`sections[${sIdx}].questions 不能为空`)
      return
    }
    const questions = []
    rawQs.forEach((q, qIdx) => {
      const pfx = `sections[${sIdx}].questions[${qIdx}]`
      if (!q || typeof q !== 'object') {
        errors.push(`${pfx} 必须是对象`)
        return
      }
      const qType = cleanStr(q.type)
      if (!QUESTION_TYPES.includes(qType)) {
        errors.push(`${pfx}.type 非法（${qType || '空'}），仅支持 ${QUESTION_TYPES.join('/')}`)
        return
      }
      const prompt = cleanStr(q.prompt)
      if (!prompt) errors.push(`${pfx}.prompt 不能为空`)
      const passage = cleanStr(q.passage)
      const audioText = cleanStr(q.audioText)
      const explain = cleanStr(q.explain)

      if (qType === 'choice' || qType === 'reading') {
        const options = Array.isArray(q.options) ? q.options.map((v) => String(v ?? '').trim()).filter(Boolean) : []
        if (options.length < 2 || options.length > 4) {
          errors.push(`${pfx}.options 需为 2-4 个非空选项`)
        } else if (new Set(options).size !== options.length) {
          errors.push(`${pfx}.options 存在重复选项`)
        }
        let ansIdx = -1
        if (typeof q.answer === 'number' && Number.isInteger(q.answer)) {
          ansIdx = q.answer
        } else if (typeof q.answer === 'string' && q.answer.trim()) {
          ansIdx = options.indexOf(q.answer.trim())
        }
        if (ansIdx < 0 || ansIdx >= options.length) {
          errors.push(`${pfx}.answer 越界或不在 options 中`)
        }
        questions.push({ type: qType, prompt, passage, audioText, options, answer: ansIdx, explain })
      } else if (qType === 'judge') {
        let boolAns = null
        if (typeof q.answer === 'boolean') boolAns = q.answer
        else if (q.answer === 'true' || q.answer === '对' || q.answer === '✓') boolAns = true
        else if (q.answer === 'false' || q.answer === '错' || q.answer === '✗') boolAns = false
        if (boolAns === null) errors.push(`${pfx}.answer 判断题需为 true/false 或 对/错`)
        questions.push({ type: 'judge', prompt, passage, audioText, options: ['对', '错'], answer: boolAns ?? true, explain })
      } else {
        const ansList = Array.isArray(q.answer)
          ? q.answer.map((v) => String(v ?? '').trim()).filter(Boolean)
          : String(q.answer ?? '').trim()
            ? [String(q.answer).trim()]
            : []
        if (!ansList.length) errors.push(`${pfx}.answer 填空题不能为空`)
        questions.push({ type: 'fill', prompt, passage, audioText, options: [], answer: ansList.length === 1 ? ansList[0] : ansList, explain })
      }

      questionCount++
      totalScore += pointsEach
    })
    sections.push({ title: secTitle, pointsEach, questions })
  })

  if (questionCount < 1 || questionCount > 50) {
    errors.push(`总题数需在 1~50 之间（当前 ${questionCount} 题）`)
  }

  if (errors.length) return { ok: false, errors, normalized: null }
  return {
    ok: true,
    errors: [],
    normalized: {
      id,
      subject,
      termId,
      paperType,
      title,
      source,
      difficulty,
      durationMin,
      status,
      pinned,
      questionCount,
      totalScore,
      sections,
      updatedAt: new Date().toISOString(),
    },
  }
}

export function createPapersStore(dataFile) {
  function readStore() {
    if (!existsSync(dataFile)) {
      return { format: 'xiaobu-papers', version: 1, revision: 0, updatedAt: '', papers: [] }
    }
    try {
      const raw = JSON.parse(readFileSync(dataFile, 'utf8'))
      return {
        format: 'xiaobu-papers',
        version: 1,
        revision: Number(raw?.revision) || 0,
        updatedAt: String(raw?.updatedAt || ''),
        papers: Array.isArray(raw?.papers) ? raw.papers : [],
      }
    } catch {
      return { format: 'xiaobu-papers', version: 1, revision: 0, updatedAt: '', papers: [] }
    }
  }

  let state = readStore()

  function persist() {
    mkdirSync(path.dirname(dataFile), { recursive: true })
    state.revision++
    state.updatedAt = new Date().toISOString()
    const tmp = `${dataFile}.${process.pid}.${Date.now()}.tmp`
    writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8')
    renameSync(tmp, dataFile)
  }

  function getPublicPapers({ subject = '', termId = '', sinceRevision = null } = {}) {
    if (sinceRevision !== null && sinceRevision === state.revision) {
      return { revision: state.revision, unchanged: true, papers: [] }
    }
    const papers = state.papers
      .filter((p) => p.status === 'published')
      .filter((p) => !subject || p.subject === subject)
      .filter((p) => !termId || p.termId === termId)
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
    return { revision: state.revision, updatedAt: state.updatedAt, papers }
  }

  function listAdminPapers({ subject = '', termId = '', status = '' } = {}) {
    const filtered = state.papers
      .filter((p) => !subject || p.subject === subject)
      .filter((p) => !termId || p.termId === termId)
      .filter((p) => !status || p.status === status)
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
    const stats = {
      total: state.papers.length,
      published: state.papers.filter((p) => p.status === 'published').length,
      draft: state.papers.filter((p) => p.status === 'draft').length,
      bySubject: {
        math: state.papers.filter((p) => p.subject === 'math').length,
        chinese: state.papers.filter((p) => p.subject === 'chinese').length,
        english: state.papers.filter((p) => p.subject === 'english').length,
      },
    }
    return { revision: state.revision, updatedAt: state.updatedAt, stats, papers: filtered }
  }

  function upsertPaper(raw, { expectedId = '' } = {}) {
    const candidate = expectedId ? { ...raw, id: expectedId } : raw
    const v = validatePaper(candidate)
    if (!v.ok) return { ok: false, errors: v.errors }
    const idx = state.papers.findIndex((p) => p.id === v.normalized.id)
    const created = idx < 0
    if (created) state.papers.push(v.normalized)
    else state.papers[idx] = v.normalized
    persist()
    return { ok: true, created, paper: v.normalized, revision: state.revision }
  }

  function deletePaper(id) {
    const idx = state.papers.findIndex((p) => p.id === id)
    if (idx < 0) return { ok: false }
    state.papers.splice(idx, 1)
    persist()
    return { ok: true, revision: state.revision }
  }

  function batchImportPapers(items, { mode = 'merge', dryRun = false } = {}) {
    const summary = { total: items.length, inserted: 0, updated: 0, skipped: 0, invalid: 0 }
    const results = []
    const working = dryRun ? [...state.papers] : state.papers

    items.forEach((raw, idx) => {
      const v = validatePaper(raw)
      if (!v.ok) {
        summary.invalid++
        results.push({ index: idx, id: raw?.id || '', ok: false, action: 'invalid', errors: v.errors })
        return
      }
      const existIdx = working.findIndex((p) => p.id === v.normalized.id)
      if (existIdx >= 0) {
        if (mode === 'skip') {
          summary.skipped++
          results.push({ index: idx, id: v.normalized.id, ok: true, action: 'skipped', title: v.normalized.title, questionCount: v.normalized.questionCount })
          return
        }
        summary.updated++
        if (!dryRun) working[existIdx] = v.normalized
        results.push({ index: idx, id: v.normalized.id, ok: true, action: 'updated', title: v.normalized.title, questionCount: v.normalized.questionCount })
      } else {
        summary.inserted++
        if (!dryRun) working.push(v.normalized)
        results.push({ index: idx, id: v.normalized.id, ok: true, action: 'inserted', title: v.normalized.title, questionCount: v.normalized.questionCount })
      }
    })

    if (!dryRun && (summary.inserted > 0 || summary.updated > 0)) {
      persist()
    }
    return { ok: true, dryRun, revision: state.revision, summary, results }
  }

  return { getPublicPapers, listAdminPapers, upsertPaper, deletePaper, batchImportPapers }
}
