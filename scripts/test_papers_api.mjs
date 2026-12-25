#!/usr/bin/env node
// 后端真题卷库 API + 开源数据集离线清洗脚本回归测试
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { createAppServer } from '../backend/server/index.mjs'
import { validatePaper } from '../backend/server/lib/papers-store.mjs'
import { convertApe210k, convertGsm8kZh, convertChinesePoetry } from './convert-open-dataset.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

function makeSamplePaper(overrides = {}) {
  return {
    id: 'ext_math_g1_s1_sample_01',
    subject: 'math',
    termId: 'g1_s1',
    paperType: 'final',
    title: '一年级上册数学期末真题精选卷（一）',
    source: '单测样例',
    difficulty: '标准',
    durationMin: 40,
    status: 'published',
    pinned: false,
    sections: [
      {
        title: '一、仔细选一选',
        pointsEach: 50,
        questions: [
          { type: 'choice', prompt: '比 9 大 5 的数是？', options: ['12', '13', '14', '15'], answer: 2, explain: '9+5=14' },
          { type: 'judge', prompt: '10 比 8 大。', answer: true, explain: '10>8' },
        ],
      },
    ],
    ...overrides,
  }
}

async function startTempServer() {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'xiaobu-papers-'))
  const app = createAppServer({
    dataDir: dir,
    adminPassword: 'test-password-123',
    nodeEnv: 'test',
  })
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve))
  const port = app.server.address().port
  const base = `http://127.0.0.1:${port}`
  const loginRes = await fetch(`${base}/manage-api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: 'test-password-123' }),
  })
  const { token } = await loginRes.json()
  return {
    dir,
    base,
    token,
    close: async () => {
      app.audioJobs.shutdown()
      await new Promise((resolve) => app.server.close(resolve))
      rmSync(dir, { recursive: true, force: true })
    },
  }
}

test('真题卷库 API：未鉴权 401、dryRun 不落盘、导入发布可见、非法/越界/XSS 拦截', async () => {
  const srv = await startTempServer()
  try {
    const unauth = await fetch(`${srv.base}/manage-api/admin/papers`)
    assert.equal(unauth.status, 401)

    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${srv.token}` }

    // dryRun 不应写入 papers.json
    const dryRes = await fetch(`${srv.base}/manage-api/admin/papers/import`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ papers: [makeSamplePaper()], dryRun: true }),
    })
    assert.equal(dryRes.status, 200)
    const dryData = await dryRes.json()
    assert.equal(dryData.summary.inserted, 1)
    assert.equal(existsSync(path.join(srv.dir, 'papers.json')), false)

    // 正式导入
    const impRes = await fetch(`${srv.base}/manage-api/admin/papers/import`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ papers: [makeSamplePaper()], dryRun: false }),
    })
    assert.equal(impRes.status, 200)
    assert.equal((await impRes.json()).summary.inserted, 1)

    // 公开接口可见
    const pubRes = await fetch(`${srv.base}/manage-api/papers?subject=math&termId=g1_s1`)
    assert.equal(pubRes.status, 200)
    const pubData = await pubRes.json()
    assert.equal(pubData.papers.length, 1)
    assert.equal(pubData.papers[0].totalScore, 100)
    assert.equal(pubData.papers[0].questionCount, 2)

    // sinceRevision 未变化返回 unchanged
    const unchangedRes = await fetch(`${srv.base}/manage-api/papers?subject=math&termId=g1_s1&sinceRevision=${pubData.revision}`)
    assert.equal((await unchangedRes.json()).unchanged, true)

    // 非法题型 / 越界答案 / XSS 被拦截 400
    const badType = await fetch(`${srv.base}/manage-api/admin/papers`, {
      method: 'POST',
      headers,
      body: JSON.stringify(makeSamplePaper({
        id: 'bad_type_01',
        sections: [{ title: 't', pointsEach: 10, questions: [{ type: 'essay', prompt: 'x' }] }],
      })),
    })
    assert.equal(badType.status, 400)

    const badIdx = await fetch(`${srv.base}/manage-api/admin/papers`, {
      method: 'POST',
      headers,
      body: JSON.stringify(makeSamplePaper({
        id: 'bad_idx_01',
        sections: [{ title: 't', pointsEach: 10, questions: [{ type: 'choice', prompt: 'x', options: ['a', 'b'], answer: 5 }] }],
      })),
    })
    assert.equal(badIdx.status, 400)

    const badXss = await fetch(`${srv.base}/manage-api/admin/papers`, {
      method: 'POST',
      headers,
      body: JSON.stringify(makeSamplePaper({ id: 'bad_xss_01', title: '<script>alert(1)</script>' })),
    })
    assert.equal(badXss.status, 400)
  } finally {
    await srv.close()
  }
})

test('开源数据集转换脚本：20 条 Ape210K / GSM8K_zh / chinese-poetry 样例输出 100% 通过 validatePaper', () => {
  const apeSamples = Array.from({ length: 20 }, (_, i) => ({
    original_text: `学校买了 ${i + 2} 盒铅笔，每盒 6 支，一共有多少支铅笔？`,
    equation: `x=${i + 2}*6`,
    ans: String((i + 2) * 6),
  }))
  const apePapers = convertApe210k(apeSamples, { gradeFilter: 3, limit: 20, perPaper: 10 })
  assert.equal(apePapers.length, 2)
  for (const p of apePapers) assert.equal(validatePaper(p).ok, true)

  const gsmSamples = Array.from({ length: 20 }, (_, i) => ({
    question_zh: `小明有 ${20 + i} 元人民币，买了 3 本单价 4 元的笔记本，还剩多少元？`,
    answer_zh: `先算笔记本总价：3×4=12元，再算剩余：${20 + i}-12=${8 + i}元。\n#### ${8 + i}`,
  }))
  const gsmPapers = convertGsm8kZh(gsmSamples, { gradeFilter: 5, limit: 20, perPaper: 10 })
  assert.equal(gsmPapers.length, 2)
  for (const p of gsmPapers) assert.equal(validatePaper(p).ok, true)

  const poemSamples = [
    { title: '静夜思', author: '李白', paragraphs: ['床前明月光，疑是地上霜。', '举头望明月，低头思故乡。'] },
    { title: '春晓', author: '孟浩然', paragraphs: ['春眠不觉晓，处处闻啼鸟。', '夜来风雨声，花落知多少。'] },
    { title: '冷僻无关古诗', author: '佚名', paragraphs: ['寒山孤烟起，不知何处去。'] },
  ]
  const poemPapers = convertChinesePoetry(poemSamples, { gradeFilter: 2, limit: 10, perPaper: 10 })
  assert.equal(poemPapers.length, 1)
  assert.equal(validatePaper(poemPapers[0]).ok, true)
  assert.equal(poemPapers[0].sections[0].questions.some((q) => q.prompt.includes('冷僻')), false)

  // CLI 端到端测试
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'xiaobu-conv-'))
  try {
    const inFile = path.join(tmpDir, 'ape.jsonl')
    const outFile = path.join(tmpDir, 'out.json')
    writeFileSync(inFile, apeSamples.map((x) => JSON.stringify(x)).join('\n'), 'utf8')
    execFileSync(process.execPath, [
      path.join(ROOT, 'scripts/convert-open-dataset.mjs'),
      '--source', 'ape210k', '--input', inFile, '--grade', '3', '--limit', '20', '--per-paper', '10', '--out', outFile,
    ])
    const parsed = JSON.parse(readFileSync(outFile, 'utf8'))
    assert.equal(parsed.papers.length, 2)
    for (const p of parsed.papers) assert.equal(validatePaper(p).ok, true)
  } finally {
    rmSync(tmpDir, { recursive: true, force: true })
  }
})
