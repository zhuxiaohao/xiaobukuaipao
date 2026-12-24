#!/usr/bin/env node
// 从参数化引擎模板清单生成 shared/engineChallengeToc.js，保证关卡目录与引擎单元/知识点同步
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const engine = await import(pathToFileURL(path.join(root, 'frontend/src/utils/math-engine/index.js')).href)
const CN = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十']
const TERMS = ['g2_s2', 'g3_s1', 'g3_s2', 'g4_s1', 'g4_s2', 'g5_s1', 'g5_s2', 'g6_s1', 'g6_s2']
const clean = (s) => String(s || '').split(/[（(]/)[0].replace(/\s+/g, '').trim()

const lines = []
for (const tid of TERMS) {
  const units = engine.getEngineUnits(tid)
  const tpls = engine.getTermTemplates(tid)
  const grade = CN[Number(tid[1])]
  const sem = tid[4] === '1' ? '上册' : '下册'
  lines.push(`  ${tid}: {`)
  lines.push('    math: {')
  lines.push(`      title: ${JSON.stringify(`人教版 · ${grade}年级${sem}（2024/2025 审定）`)},`)
  lines.push('      chapters: [')
  for (const u of units) {
    const ut = tpls.filter((t) => t.unit === u.unit)
    const groups = ut.length <= 2 ? [ut]
      : ut.length <= 4 ? [ut.slice(0, 2), ut.slice(2)]
        : ut.length <= 6 ? [ut.slice(0, 2), ut.slice(2, 4), ut.slice(4)]
          : [ut.slice(0, 3), ut.slice(3, 5), ut.slice(5, 7), ut.slice(7)]
    const gname = `第${CN[u.unit]}单元 ${u.title}`
    groups.forEach((g, gi) => {
      const secs = [...new Set(g.map((t) => clean(t.section)).filter(Boolean))]
      const title = secs[0] || `${u.title}练习`
      const subtitle = secs.slice(1).join(' · ')
      const id = `m${u.unit}${groups.length > 1 ? '_' + String.fromCharCode(97 + gi) : ''}`
      lines.push(`        { id: ${JSON.stringify(id)}, group: ${JSON.stringify(gname)}, title: ${JSON.stringify(title)}` +
        `${subtitle ? `, subtitle: ${JSON.stringify(subtitle)}` : ''}, kind: 'engine', templateIds: [${g.map((t) => JSON.stringify(t.id)).join(', ')}] },`)
    })
  }
  lines.push('      ],')
  lines.push('    },')
  lines.push('  },')
}

const header = `// =========================================================================
// 闯关乐园 · 参数化引擎关卡目录（g2_s2 ~ g6_s2）
// - 单元结构对照人教版 2024/2025 审定六三制电子课本，与 math-engine 单元完全一致
// - 每个 chapter 绑定参数化引擎的 templateIds，由 challenge.js 委托引擎出题
// - 由 scripts/gen_engine_toc.mjs 从引擎模板清单生成，保持目录与模板同步
// =========================================================================

export const ENGINE_CHALLENGE_TOC = {
`
const footer = `}

export function getEngineChallengeToc(termId) {
  return ENGINE_CHALLENGE_TOC[termId] || null
}
`
const out = path.join(root, 'shared/engineChallengeToc.js')
fs.writeFileSync(out, header + lines.join('\n') + '\n' + footer, 'utf8')
console.log(`[gen_engine_toc] 写入 ${out}，${TERMS.length} 学期 / ${lines.filter((l) => l.includes('templateIds')).length} 关`)
