#!/usr/bin/env node
/**
 * 知识探索馆静态数据与内容安全巡检门禁（npm run check:explore）
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { EXPLORE_CATEGORY_IDS } from '../frontend/src/data/explore/categories.js'
import { SEASONAL_EXPLORE_ITEMS } from '../backend/server/lib/seasonal-explore.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const LEGACY_IDS = [
  ['science_plant_growth', 'science'],
  ['science_water_cycle', 'science'],
  ['science_magnet', 'science'],
  ['space_solar_system', 'space'],
  ['space_moon_phases', 'space'],
  ['space_day_night', 'space'],
  ['history_four_inventions', 'history'],
  ['history_oracle_bone', 'history'],
  ['history_24_solar_terms', 'history'],
  ['geo_seven_continents', 'geo'],
  ['geo_four_oceans', 'geo'],
  ['geo_compass_directions', 'geo'],
  ['coding_algorithm_steps', 'coding'],
  ['coding_loop_magic', 'coding'],
  ['coding_if_else', 'coding'],
  ['reading_fable_tortoise', 'reading'],
  ['reading_crow_water', 'reading'],
  ['reading_idiom_frog', 'reading'],
  ['art_primary_colors', 'art'],
  ['art_warm_cool_colors', 'art'],
  ['art_music_rhythm', 'art'],
  ['life_safety_fire', 'life'],
  ['life_trash_sorting', 'life'],
  ['life_healthy_eyes', 'life'],
]

const REQUIRED_SOLAR_TERMS = [
  '小寒', '大寒', '立春', '雨水', '惊蛰', '春分', '清明', '谷雨',
  '立夏', '小满', '芒种', '夏至', '小暑', '大暑', '立秋', '处暑',
  '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至',
  '春节', '元宵', '端午', '中秋', '重阳', '世界地球日',
]

const DANGER_RE = /(打火机|明火|硫酸|强酸|强碱|美工刀|刀片|火柴|酒精灯)/
const XSS_RE = /<\s*script|onerror\s*=|javascript:/i
const UNSAFE_EMOJI_RE = /[\u{1FA70}-\u{1FAFF}\u{1F9B0}-\u{1F9FF}]/u

const errors = []
const allItems = []
const idToCat = new Map()

function validateItem(item, label) {
  if (!item?.id || !/^[a-z0-9_-]{3,64}$/.test(item.id)) {
    errors.push(`${label}: 非法 id "${item?.id}"`)
  }
  if (idToCat.has(item.id)) {
    errors.push(`${label}: 重复 id "${item.id}"`)
  }
  idToCat.set(item.id, item.category)
  if (!item.title || item.title.length < 4 || item.title.length > 24) {
    errors.push(`${label} (${item.id}): title 长度越界 "${item.title}" (${item.title?.length || 0})`)
  }
  if (!item.icon || UNSAFE_EMOJI_RE.test(item.icon)) {
    errors.push(`${label} (${item.id}): icon 缺失或含高版本易碎 Emoji "${item.icon}"`)
  }
  if (!Array.isArray(item.points) || item.points.length < 3 || item.points.length > 5 || item.points.some((p) => !String(p || '').trim())) {
    errors.push(`${label} (${item.id}): points 需为 3-5 条非空字符串`)
  }
  if (!item.offlineTask || DANGER_RE.test(item.offlineTask)) {
    errors.push(`${label} (${item.id}): offlineTask 缺失或含危险词 "${item.offlineTask}"`)
  }
  const serialized = JSON.stringify(item)
  if (XSS_RE.test(serialized)) {
    errors.push(`${label} (${item.id}): 包含不安全 XSS 片段`)
  }
  const c = item.challenge
  if (!c || !['quiz', 'order', 'judge', 'match'].includes(c.type)) {
    errors.push(`${label} (${item.id}): 非法 challenge.type "${c?.type}"`)
    return
  }
  if (c.type === 'quiz') {
    if (!Array.isArray(c.options) || c.options.length < 3 || c.options.length > 4) {
      errors.push(`${label} (${item.id}): quiz.options 需为 3-4 项`)
    } else if (new Set(c.options).size !== c.options.length) {
      errors.push(`${label} (${item.id}): quiz.options 含重复项`)
    } else {
      const ok = typeof c.answer === 'number'
        ? Number.isInteger(c.answer) && c.answer >= 0 && c.answer < c.options.length
        : c.options.includes(c.answer)
      if (!ok) errors.push(`${label} (${item.id}): quiz.answer 无效 "${c.answer}"`)
    }
  } else if (c.type === 'order') {
    if (!Array.isArray(c.items) || c.items.length < 3 || c.items.length > 5) {
      errors.push(`${label} (${item.id}): order.items 需为 3-5 项`)
    }
  } else if (c.type === 'judge') {
    if (!Array.isArray(c.statements) || c.statements.length < 2 || c.statements.length > 4 || c.statements.some((s) => !s?.text || typeof s.isTrue !== 'boolean')) {
      errors.push(`${label} (${item.id}): judge.statements 结构不合法`)
    }
  } else if (c.type === 'match') {
    if (!Array.isArray(c.pairs) || c.pairs.length < 2 || c.pairs.length > 5 || c.pairs.some((p) => !p?.left || !p?.right)) {
      errors.push(`${label} (${item.id}): match.pairs 结构不合法`)
    }
  }
}

for (const cat of EXPLORE_CATEGORY_IDS) {
  const mod = await import(`../frontend/src/data/explore/${cat}.js`)
  const list = Array.isArray(mod.default) ? mod.default : Object.values(mod).find(Array.isArray) || []
  if (list.length < 20) errors.push(`分类 ${cat}: 篇数不足 20（当前 ${list.length}）`)

  const typeCount = { quiz: 0, order: 0, judge: 0, match: 0 }
  let gLow = 0, gMid = 0, gHigh = 0
  for (const it of list) {
    if (it.category !== cat) errors.push(`分类 ${cat}: 条目 ${it.id} category=${it.category} 不匹配`)
    validateItem(it, cat)
    if (it.challenge?.type in typeCount) typeCount[it.challenge.type]++
    const nums = String(it.grades || '').match(/\d+/g)?.map(Number) || []
    if (nums.length >= 2) {
      if (nums[0] <= 2) gLow++
      if (nums[0] <= 4 && nums[1] >= 3) gMid++
      if (nums[1] >= 5) gHigh++
    }
    allItems.push(it)
  }
  for (const [t, min] of [['quiz', 8], ['order', 4], ['judge', 4], ['match', 4]]) {
    if (typeCount[t] < min) errors.push(`分类 ${cat}: 题型 ${t} 仅 ${typeCount[t]} 篇（要求 >= ${min}）`)
  }
  if (gLow < 5 || gMid < 5 || gHigh < 5) {
    errors.push(`分类 ${cat}: 学段覆盖不均衡 low=${gLow} mid=${gMid} high=${gHigh}（各需 >= 5）`)
  }
  console.log(`  - ${cat.padEnd(8)} ${list.length} 篇 | 学段 ${gLow}/${gMid}/${gHigh} | 题型 q=${typeCount.quiz} o=${typeCount.order} j=${typeCount.judge} m=${typeCount.match}`)
}

if (allItems.length < 160) errors.push(`内置科普总数 ${allItems.length} < 160`)
for (const [legacyId, cat] of LEGACY_IDS) {
  if (!idToCat.has(legacyId)) errors.push(`缺失历史老 ID: ${legacyId}`)
  else if (idToCat.get(legacyId) !== cat) errors.push(`历史老 ID ${legacyId} 分类被篡改: ${idToCat.get(legacyId)} != ${cat}`)
}

// 校验 30 篇节气/节日卡
if (!Array.isArray(SEASONAL_EXPLORE_ITEMS) || SEASONAL_EXPLORE_ITEMS.length < 30) {
  errors.push(`时令卡总数不足 30（当前 ${SEASONAL_EXPLORE_ITEMS?.length || 0}）`)
} else {
  const tags = new Set()
  for (const it of SEASONAL_EXPLORE_ITEMS) {
    validateItem(it, 'seasonal')
    if (it.seasonalTag) tags.add(it.seasonalTag)
  }
  for (const reqTag of REQUIRED_SOLAR_TERMS) {
    if (!tags.has(reqTag)) errors.push(`时令卡缺失节点: ${reqTag}`)
  }
  console.log(`  - seasonal ${SEASONAL_EXPLORE_ITEMS.length} 篇 | 覆盖节气/节日标签 ${tags.size} 个`)
}

if (errors.length) {
  console.error('\n❌ [check:explore] 校验失败：\n- ' + errors.join('\n- '))
  process.exit(1)
}
console.log(`\n✅ [check:explore] 全部通过：内置 ${allItems.length} 篇（24 老 ID 零破坏）+ 时令卡 ${SEASONAL_EXPLORE_ITEMS.length} 篇`)
