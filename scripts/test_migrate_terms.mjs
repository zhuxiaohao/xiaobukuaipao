#!/usr/bin/env node
// 无损迁移脚本单测：构造旧 3 学期（含 g1_s1 手工修改词）的 curriculum.json，验证无损补齐 12 学期与古诗/增量字段
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { migrateCurriculumFile } from '../backend/server/migrate-terms.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const SEED_FILE = path.join(ROOT, 'backend', 'data', 'seed.json')

test('migrate-terms：旧 3 学期无损补齐至 12 学期，保留手工词并生成快照，二次执行幂等', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'xiaobu-mig-'))
  try {
    const seed = JSON.parse(readFileSync(SEED_FILE, 'utf8'))
    const legacy = {
      format: 'xiaobu-curriculum',
      version: 1,
      revision: 3,
      updatedAt: '2026-12-20T00:00:00.000Z',
      terms: {
        g1_s1: structuredClone(seed.terms.g1_s1),
        g1_s2: structuredClone(seed.terms.g1_s2),
        g2_s1: structuredClone(seed.terms.g2_s1),
      },
    }
    // 模拟管理员在 g1_s1 手工加了一个自定义汉字与英文词
    legacy.terms.g1_s1.chineseUnits[0].lessons[0].chars.push('鑫')
    legacy.terms.g1_s1.englishUnits[0].words.push({ word: 'customword', cn: '自定义词', emoji: '🧪' })
    // 模拟 g1_s2 早期古诗缺失
    legacy.terms.g1_s2.poems = []

    const dataFile = path.join(dir, 'curriculum.json')
    writeFileSync(dataFile, JSON.stringify(legacy, null, 2), 'utf8')

    // 1. dryRun 不修改磁盘
    const dryRes = migrateCurriculumFile({ dataDir: dir, seedFile: SEED_FILE, dryRun: true })
    assert.equal(dryRes.mutated, true)
    assert.equal(dryRes.totalTermsAfter, 12)
    assert.equal(Object.keys(JSON.parse(readFileSync(dataFile, 'utf8')).terms).length, 3)

    // 2. 正式迁移
    const realRes = migrateCurriculumFile({ dataDir: dir, seedFile: SEED_FILE, dryRun: false })
    assert.equal(realRes.mutated, true)
    assert.equal(realRes.totalTermsAfter, 12)
    assert.equal(realRes.revision, 4)
    assert.ok(realRes.backupFile && existsSync(realRes.backupFile))
    assert.ok(readdirSync(path.join(dir, 'snapshots')).length >= 1)

    const after = JSON.parse(readFileSync(dataFile, 'utf8'))
    assert.equal(Object.keys(after.terms).length, 12)
    // 手工修改词零丢失
    assert.ok(after.terms.g1_s1.chineseUnits[0].lessons[0].chars.includes('鑫'))
    assert.ok(after.terms.g1_s1.englishUnits[0].words.some((w) => w.word === 'customword'))
    // 全部 12 学期古诗齐全 >= 6
    for (const [id, t] of Object.entries(after.terms)) {
      assert.ok((t.poems || []).length >= 6, `${id} 古诗不足 6 首`)
    }
    // g2_s2 ~ g6_s2 增量字段齐全
    assert.ok(after.terms.g2_s2.chineseUnits[0].lessons[0].recognizeChars.length > 0)
    assert.ok(after.terms.g6_s2.chineseUnits[0].garden.length > 0)
    assert.ok(after.terms.g6_s2.englishUnits[0].keySentences.length > 0)

    // 3. 审计日志写入
    const auditText = readFileSync(path.join(dir, 'audit.jsonl'), 'utf8')
    assert.ok(auditText.includes('terms.migrate'))

    // 4. 二次运行幂等
    const second = migrateCurriculumFile({ dataDir: dir, seedFile: SEED_FILE, dryRun: false })
    assert.equal(second.mutated, false)
    assert.equal(second.changes.length, 0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
