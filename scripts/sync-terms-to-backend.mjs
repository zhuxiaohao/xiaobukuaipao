#!/usr/bin/env node
/**
 * 统一同步脚本：
 * 1. 将 scripts/data/enrich_*.mjs 的 recognizeChars / garden / keySentences 写入 frontend/src/data/terms/g2_s2.js ~ g6_s2.js
 * 2. 读取全部 12 学期 terms/*.js 与 poems/*.js，重新生成 backend/data/seed.json（修复 g2_s2~g6_s2 poems 为 0）
 * 3. 无损同步更新仓库内 backend/data/curriculum.json 基线（保留已有 revision 并 +1）
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { ENRICH_G2S2_G3 } from './data/enrich_g2s2_g3.mjs'
import { ENRICH_G4 } from './data/enrich_g4.mjs'
import { ENRICH_G5_G6 } from './data/enrich_g5_g6.mjs'
import { TERM_LABELS, termMeta } from '../backend/server/lib/term-format.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const TERMS_DIR = path.join(ROOT, 'frontend', 'src', 'data', 'terms')
const POEMS_DIR = path.join(ROOT, 'frontend', 'src', 'data', 'poems')
const SEED_FILE = path.join(ROOT, 'backend', 'data', 'seed.json')
const CUR_FILE = path.join(ROOT, 'backend', 'data', 'curriculum.json')

const ALL_12_TERMS = [
  'g1_s1', 'g1_s2', 'g2_s1', 'g2_s2', 'g3_s1', 'g3_s2',
  'g4_s1', 'g4_s2', 'g5_s1', 'g5_s2', 'g6_s1', 'g6_s2',
]
const UPPER_9_TERMS = ALL_12_TERMS.slice(3)
const CJK_RE = /^[\u4e00-\u9fa5]$/

const EXPORT_NAMES = {
  g1_s1: 'G1_S1_DATA', g1_s2: 'G1_S2_DATA', g2_s1: 'G2_S1_DATA', g2_s2: 'G2_S2_DATA',
  g3_s1: 'G3_S1_DATA', g3_s2: 'G3_S2_DATA', g4_s1: 'G4_S1_DATA', g4_s2: 'G4_S2_DATA',
  g5_s1: 'G5_S1_DATA', g5_s2: 'G5_S2_DATA', g6_s1: 'G6_S1_DATA', g6_s2: 'G6_S2_DATA',
}

const TARGETS = {
  g2_s2: { rec: 220, garden: 18, sentences: 24 },
  g3_s1: { rec: 200, garden: 18, sentences: 26 },
  g3_s2: { rec: 200, garden: 18, sentences: 26 },
  g4_s1: { rec: 200, garden: 18, sentences: 26 },
  g4_s2: { rec: 200, garden: 18, sentences: 26 },
  g5_s1: { rec: 180, garden: 18, sentences: 30 },
  g5_s2: { rec: 180, garden: 18, sentences: 30 },
  g6_s1: { rec: 150, garden: 18, sentences: 30 },
  g6_s2: { rec: 110, garden: 14, sentences: 22 },
}

const ENRICH_MAP = { ...ENRICH_G2S2_G3, ...ENRICH_G4, ...ENRICH_G5_G6 }

function stripNumPrefix(t) {
  return String(t || '').replace(/^\d+\s+/, '').trim()
}

function findEnrichRec(recMap, lessonTitle) {
  if (recMap[lessonTitle]) return recMap[lessonTitle]
  const stripped = stripNumPrefix(lessonTitle)
  for (const [k, v] of Object.entries(recMap)) {
    if (stripNumPrefix(k) === stripped) return v
  }
  return ''
}

function cleanRecognizeChars(rawStr, writeChars = [], lessonWords = [], minPerLesson = 10, maxPerLesson = 12) {
  const writeSet = new Set(writeChars)
  const seen = new Set()
  const out = []
  for (const ch of Array.from(String(rawStr || ''))) {
    if (!CJK_RE.test(ch) || writeSet.has(ch) || seen.has(ch)) continue
    seen.add(ch)
    out.push(ch)
  }
  if (out.length < minPerLesson && Array.isArray(lessonWords) && lessonWords.length) {
    for (const ch of Array.from(lessonWords.join(''))) {
      if (out.length >= maxPerLesson) break
      if (!CJK_RE.test(ch) || writeSet.has(ch) || seen.has(ch)) continue
      seen.add(ch)
      out.push(ch)
    }
  }
  return out.slice(0, maxPerLesson)
}

async function loadJsModule(filePath) {
  return import(`${pathToFileURL(filePath).href}?t=${Date.now()}`)
}

function preserveHeaderComment(filePath) {
  const raw = readFileSync(filePath, 'utf8')
  const lines = raw.split(/\r?\n/)
  const comments = []
  for (const line of lines) {
    if (line.trim().startsWith('//')) comments.push(line)
    else break
  }
  return comments.length ? comments.join('\n') + '\n\n' : '// 自动生成数据文件\n\n'
}

function mergeTermForBackend(termId, data, poems, existingTerm = null) {
  const meta = termMeta(termId, existingTerm || { label: TERM_LABELS[termId] })
  const mergedPoems = Array.isArray(poems) && poems.length ? poems : (Array.isArray(data.poems) ? data.poems : [])
  return {
    id: termId,
    grade: meta.grade,
    semester: meta.semester,
    label: meta.label,
    shortLabel: meta.shortLabel,
    capabilities: meta.capabilities,
    chineseUnits: data.chineseUnits || [],
    poems: mergedPoems,
    englishUnits: data.englishUnits || [],
    phonics: existingTerm?.phonics?.length ? existingTerm.phonics : (data.phonics || []),
    pinyin: existingTerm?.pinyin?.length ? existingTerm.pinyin : (data.pinyin || []),
  }
}

async function main() {
  const loadedTerms = {}
  const loadedPoems = {}
  let grandRec = 0
  let grandGarden = 0
  let grandSentences = 0

  for (const termId of ALL_12_TERMS) {
    const termPath = path.join(TERMS_DIR, `${termId}.js`)
    const mod = await loadJsModule(termPath)
    const expName = EXPORT_NAMES[termId]
    const rawTerm = structuredClone(mod[expName])
    if (!rawTerm) throw new Error(`未找到导出 ${expName}: ${termPath}`)

    if (UPPER_9_TERMS.includes(termId)) {
      const enr = ENRICH_MAP[termId]
      if (!enr) throw new Error(`缺少增量数据: ${termId}`)
      let termRec = 0
      let termGarden = 0
      let termSent = 0

      for (const u of rawTerm.chineseUnits || []) {
        for (const l of u.lessons || []) {
          const rawRec = findEnrichRec(enr.recognizeChars || {}, l.title)
          if (!rawRec) {
            throw new Error(`[${termId}] 课文「${l.title}」未匹配到 recognizeChars`)
          }
          const minPer = termId === 'g2_s2' ? 8 : termId.startsWith('g5_') ? 11 : 10
          const cleaned = cleanRecognizeChars(rawRec, l.chars || [], l.words || [], minPer, 12)
          l.recognizeChars = cleaned
          termRec += cleaned.length
        }
        const gList = enr.garden?.[u.id]
        if (!Array.isArray(gList) || !gList.length) {
          throw new Error(`[${termId}] 语文单元 ${u.id} 缺少 garden`)
        }
        u.garden = gList.map((g) => ({
          type: g.type || 'quote',
          text: String(g.text || '').trim(),
          note: String(g.note || '').trim(),
        }))
        termGarden += u.garden.length
      }

      for (const eu of rawTerm.englishUnits || []) {
        const ks = enr.keySentences?.[eu.id]
        if (!Array.isArray(ks) || !ks.length) {
          throw new Error(`[${termId}] 英语单元 ${eu.id} 缺少 keySentences`)
        }
        eu.keySentences = ks.map((s) => ({
          en: String(s.en || '').trim(),
          cn: String(s.cn || '').trim(),
          pattern: String(s.pattern || '').trim(),
          ...(s.role ? { role: s.role } : {}),
        }))
        termSent += eu.keySentences.length
      }

      const target = TARGETS[termId]
      if (termRec < target.rec || termGarden < target.garden || termSent < target.sentences) {
        throw new Error(`[${termId}] 未达标：rec=${termRec}(>=${target.rec}) garden=${termGarden}(>=${target.garden}) sent=${termSent}(>=${target.sentences})`)
      }
      grandRec += termRec
      grandGarden += termGarden
      grandSentences += termSent
      console.log(`✅ [${termId}] rec=${termRec} garden=${termGarden} keySentences=${termSent}`)

      // 写回 frontend/src/data/terms/<termId>.js
      const header = preserveHeaderComment(termPath)
      writeFileSync(termPath, `${header}export const ${expName} = ${JSON.stringify(rawTerm, null, 2)}\n`, 'utf8')
    }

    // 加载对应古诗分包（g1_s1 ~ g6_s2 全 12 册）
    const poemPath = path.join(POEMS_DIR, `${termId}.js`)
    let poems = Array.isArray(rawTerm.poems) ? [...rawTerm.poems] : []
    if (existsSync(poemPath)) {
      const pMod = await loadJsModule(poemPath)
      const pArr = Object.values(pMod).find((v) => Array.isArray(v)) || []
      if (pArr.length) {
        const known = new Set(poems.map((p) => String(p.title || '').replace(/[《》（）()]/g, '').trim()))
        for (const p of pArr) {
          const key = String(p.title || '').replace(/[《》（）()]/g, '').trim()
          if (known.has(key)) continue
          poems.push(p)
          known.add(key)
        }
      }
    }
    loadedTerms[termId] = rawTerm
    loadedPoems[termId] = poems
  }

  // 生成 backend/data/seed.json
  const seedTerms = {}
  for (const termId of ALL_12_TERMS) {
    seedTerms[termId] = mergeTermForBackend(termId, loadedTerms[termId], loadedPoems[termId])
  }
  const seedPayload = {
    format: 'xiaobu-curriculum',
    version: 1,
    createdAt: new Date().toISOString(),
    terms: seedTerms,
  }
  writeFileSync(SEED_FILE, JSON.stringify(seedPayload, null, 2) + '\n', 'utf8')

  // 更新仓库内 backend/data/curriculum.json（无损合并已有自定义内容）
  let existingCur = { format: 'xiaobu-curriculum', version: 1, revision: 0, updatedAt: '', terms: {} }
  if (existsSync(CUR_FILE)) {
    existingCur = JSON.parse(readFileSync(CUR_FILE, 'utf8'))
  }
  const nextTerms = { ...(existingCur.terms || {}) }
  for (const termId of ALL_12_TERMS) {
    nextTerms[termId] = mergeTermForBackend(termId, loadedTerms[termId], loadedPoems[termId], existingCur.terms?.[termId])
  }
  const nextCur = {
    format: 'xiaobu-curriculum',
    version: 1,
    revision: (Number(existingCur.revision) || 0) + 1,
    updatedAt: new Date().toISOString(),
    terms: nextTerms,
  }
  writeFileSync(CUR_FILE, JSON.stringify(nextCur, null, 2) + '\n', 'utf8')

  console.log(`\n🎉 [sync-terms-to-backend] 完成！9 学期合计：recognizeChars=${grandRec}（>=1640），garden=${grandGarden}（>=158），keySentences=${grandSentences}（>=240）`)
  console.log(`   已更新 seed.json 与 curriculum.json（revision=${nextCur.revision}）`)
}

main().catch((err) => {
  console.error('❌ [sync-terms-to-backend] 失败：', err.message || err)
  process.exit(1)
})
