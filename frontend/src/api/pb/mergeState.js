// =========================================================================
// pb/mergeState.js —— 多端全字段无损冲突合并纯函数
// =========================================================================
import { derivePetFromTotalExp, normalizePetState } from '../../utils/petEngine.js'

const UNSAFE_OBJ_KEYS = new Set(['__proto__', 'constructor', 'prototype'])
const isPlainObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v)
const isSafeKey = (k) => typeof k === 'string' && k.length > 0 && !UNSAFE_OBJ_KEYS.has(k)

function tsOf(v) {
  const t = Date.parse(v || 0)
  return Number.isFinite(t) ? t : 0
}

function unionArrays(...lists) {
  const out = []
  const seen = new Set()
  for (const list of lists) {
    if (!Array.isArray(list)) continue
    for (const v of list) {
      if (v === undefined || v === null || v === '') continue
      const key = typeof v === 'object' ? JSON.stringify(v) : String(v)
      if (!seen.has(key)) {
        seen.add(key)
        out.push(v)
      }
    }
  }
  return out
}

function itemTime(item) {
  return Math.max(tsOf(item?.updatedAt), tsOf(item?.createdAt), tsOf(item?.lastAt), tsOf(item?.date))
}

function mergeDedupItems(lists, keyOf, limit = 100) {
  const map = new Map()
  for (const list of lists) {
    if (!Array.isArray(list)) continue
    for (const item of list) {
      if (!item || typeof item !== 'object') continue
      const key = keyOf(item)
      if (!key) continue
      const prev = map.get(key)
      if (!prev || itemTime(item) >= itemTime(prev)) map.set(key, item)
    }
  }
  return [...map.values()]
    .sort((a, b) => itemTime(b) - itemTime(a))
    .slice(0, limit)
}

function mergePaperHistory(rRaw, lRaw) {
  const asArray = Array.isArray(rRaw) || Array.isArray(lRaw)
  const toEntries = (raw) => {
    if (Array.isArray(raw)) {
      return raw
        .filter((x) => x && typeof x === 'object')
        .map((x) => [String(x.id || x.paperId || `${x.termId || ''}:${x.subject || ''}:${x.title || ''}`), x])
    }
    return raw && typeof raw === 'object' ? Object.entries(raw) : []
  }
  const map = new Map()
  for (const [key, rec] of [...toEntries(rRaw), ...toEntries(lRaw)]) {
    if (!rec || typeof rec !== 'object') continue
    const prev = map.get(key)
    if (!prev) {
      map.set(key, { ...rec })
      continue
    }
    const newer = tsOf(rec.lastAt) >= tsOf(prev.lastAt) ? rec : prev
    map.set(key, {
      ...newer,
      bestScore: Math.max(Number(prev.bestScore) || 0, Number(rec.bestScore) || 0),
      bestPct: Math.max(Number(prev.bestPct) || 0, Number(rec.bestPct) || 0),
      bestStars: Math.max(Number(prev.bestStars) || 0, Number(rec.bestStars) || 0),
      attempts: Math.max(Number(prev.attempts) || 0, Number(rec.attempts) || 0),
      perfect: Boolean(prev.perfect || rec.perfect),
      lastAt: tsOf(rec.lastAt) >= tsOf(prev.lastAt) ? String(rec.lastAt || '') : String(prev.lastAt || ''),
    })
  }
  if (asArray) {
    return [...map.entries()]
      .map(([key, rec]) => ({ id: key, ...rec }))
      .sort((a, b) => tsOf(b.lastAt) - tsOf(a.lastAt))
      .slice(0, 200)
  }
  const out = {}
  for (const [key, rec] of map) out[key] = rec
  return out
}

function mergeVocabMastery(rRaw, lRaw) {
  const r = rRaw && typeof rRaw === 'object' && !Array.isArray(rRaw) ? rRaw : {}
  const l = lRaw && typeof lRaw === 'object' && !Array.isArray(lRaw) ? lRaw : {}
  const recTs = (v) => Math.max(tsOf(v?.lastReviewAt), tsOf(v?.updatedAt), tsOf(v?.lastReview))
  const out = {}
  for (const key of new Set([...Object.keys(r), ...Object.keys(l)])) {
    const rv = r[key]
    const lv = l[key]
    if (!lv) { out[key] = rv; continue }
    if (!rv) { out[key] = lv; continue }
    const newer = recTs(lv) >= recTs(rv) ? lv : rv
    out[key] = {
      ...newer,
      correctCount: Math.max(Number(rv.correctCount) || 0, Number(lv.correctCount) || 0),
      wrongCount: Math.max(Number(rv.wrongCount) || 0, Number(lv.wrongCount) || 0),
      reps: Math.max(Number(rv.reps) || 0, Number(lv.reps) || 0),
      right: Math.max(Number(rv.right) || 0, Number(lv.right) || 0),
      wrong: Math.max(Number(rv.wrong) || 0, Number(lv.wrong) || 0),
      bookmarked: Boolean(rv.bookmarked || lv.bookmarked),
    }
  }
  return out
}

function mergeFocusSessions(rRaw, lRaw) {
  if (Array.isArray(rRaw) || Array.isArray(lRaw)) {
    return mergeDedupItems([rRaw, lRaw], (x) => x.id || `${x.date || ''}:${x.startAt || ''}`, 200)
  }
  const r = rRaw && typeof rRaw === 'object' ? rRaw : {}
  const l = lRaw && typeof lRaw === 'object' ? lRaw : {}
  const out = { ...r }
  for (const key of new Set([...Object.keys(r), ...Object.keys(l)])) {
    const rv = r[key]
    const lv = l[key]
    if (rv && typeof rv === 'object' && lv && typeof lv === 'object') {
      const entry = { ...rv }
      for (const f of new Set([...Object.keys(rv), ...Object.keys(lv)])) {
        if (typeof rv[f] === 'number' || typeof lv[f] === 'number') {
          entry[f] = Math.max(Number(rv[f]) || 0, Number(lv[f]) || 0)
        } else if (typeof rv[f] === 'boolean' || typeof lv[f] === 'boolean') {
          entry[f] = Boolean(rv[f] || lv[f])
        } else {
          entry[f] = lv[f] ?? rv[f]
        }
      }
      out[key] = entry
    } else if (typeof rv === 'number' || typeof lv === 'number') {
      out[key] = Math.max(Number(rv) || 0, Number(lv) || 0)
    } else {
      out[key] = lv ?? rv
    }
  }
  return out
}

function mergeDailyExtras(rRaw, lRaw) {
  const r = rRaw && typeof rRaw === 'object' ? rRaw : null
  const l = lRaw && typeof lRaw === 'object' ? lRaw : null
  const targetDate = [l?.date, r?.date].filter(Boolean).sort().pop() || ''
  if (!targetDate) return l || r || {}
  const rHit = r && r.date === targetDate ? r : null
  const lHit = l && l.date === targetDate ? l : null
  if (!rHit && !lHit) return String(r?.date || '') >= String(l?.date || '') ? r : l
  if (!rHit) return { ...lHit }
  if (!lHit) return { ...rHit }
  const out = { ...rHit, date: targetDate }
  for (const key of new Set([...Object.keys(rHit), ...Object.keys(lHit)])) {
    if (key === 'date') continue
    const rv = rHit[key]
    const lv = lHit[key]
    if (key === 'engVocabCounts') {
      const rc = rv && typeof rv === 'object' ? rv : {}
      const lc = lv && typeof lv === 'object' ? lv : {}
      const counts = {}
      for (const wk of new Set([...Object.keys(rc), ...Object.keys(lc)])) {
        counts[wk] = Math.max(Number(rc[wk]) || 0, Number(lc[wk]) || 0)
      }
      out[key] = counts
    } else if (typeof rv === 'boolean' || typeof lv === 'boolean') {
      out[key] = Boolean(rv || lv)
    } else if (typeof rv === 'number' || typeof lv === 'number') {
      out[key] = Math.max(Number(rv) || 0, Number(lv) || 0)
    } else {
      out[key] = lv !== undefined ? lv : rv
    }
  }
  return out
}

function mergeClaimedQuests(rQ, lQ, targetDate) {
  const r = rQ && typeof rQ === 'object' ? rQ : null
  const l = lQ && typeof lQ === 'object' ? lQ : null
  if (!r && !l) return { date: targetDate, ids: [], bonusClaimed: false }
  if (r?.date === l?.date && r.date === targetDate) {
    return {
      date: targetDate,
      ids: unionArrays(r.ids, l.ids),
      bonusClaimed: Boolean(r.bonusClaimed || l.bonusClaimed),
    }
  }
  return String(l?.date || '') >= String(r?.date || '') ? l : r
}

function mergePetAssets(rpRaw, lpRaw) {
  const rp = rpRaw && typeof rpRaw === 'object' ? rpRaw : {}
  const lp = lpRaw && typeof lpRaw === 'object' ? lpRaw : {}
  const lPetTs = Math.max(tsOf(lp.lastInteractAt), tsOf(lp.lastFedDate), tsOf(lp.lastPettedDate))
  const rPetTs = Math.max(tsOf(rp.lastInteractAt), tsOf(rp.lastFedDate), tsOf(rp.lastPettedDate))
  const newerPet = lPetTs >= rPetTs ? lp : rp
  const olderPet = newerPet === lp ? rp : lp
  const totalExp = Math.max(Number(lp.totalExp ?? lp.exp ?? 0), Number(rp.totalExp ?? rp.exp ?? 0))
  const speciesExp = {}
  for (const s of ['dino', 'lion', 'owl', 'unicorn']) {
    speciesExp[s] = Math.max(Number(lp.speciesExp?.[s]) || 0, Number(rp.speciesExp?.[s]) || 0)
  }
  const activeSpecies = newerPet.activeSpecies || olderPet.activeSpecies || 'dino'
  if (speciesExp[activeSpecies] < totalExp) speciesExp[activeSpecies] = totalExp
  const derived = derivePetFromTotalExp(totalExp)
  return normalizePetState({
    ...olderPet,
    ...newerPet,
    activeSpecies,
    speciesExp,
    totalExp,
    exp: totalExp,
    unlockedSpecies: unionArrays(['dino'], rp.unlockedSpecies, lp.unlockedSpecies),
    unlockedDecor: unionArrays(['meadow'], rp.unlockedDecor, lp.unlockedDecor),
    unlockedAccessories: unionArrays(rp.unlockedAccessories, lp.unlockedAccessories),
    accessories: { ...(olderPet.accessories || {}), ...(newerPet.accessories || {}) },
    unlockedStages: unionArrays(
      Array.from({ length: derived.stage }, (_, i) => i + 1),
      rp.unlockedStages,
      lp.unlockedStages,
    ).sort((a, b) => Number(a) - Number(b)),
    roomTheme: newerPet.roomTheme || olderPet.roomTheme || 'meadow',
    inventory: (() => {
      const rInv = isPlainObject(rp.inventory) ? rp.inventory : null
      const lInv = isPlainObject(lp.inventory) ? lp.inventory : null
      if (!rInv && !lInv) return undefined
      const mergedInv = {}
      for (const k of new Set([...Object.keys(rInv || {}), ...Object.keys(lInv || {})])) {
        if (!isSafeKey(k)) continue
        mergedInv[k] = Math.max(Number(rInv?.[k]) || 0, Number(lInv?.[k]) || 0)
      }
      return mergedInv
    })(),
  })
}

/**
 * 多端安全合并纯函数：防止双设备并发写入覆盖彼此进度，全字段 CRDT 式无损合并，
 * 且绝不通过 Math.max(stars) 复活已消费星星
 */
export function mergeChildState(local, remote) {
  if (!isPlainObject(remote)) return isPlainObject(local) ? local : {}
  if (!isPlainObject(local)) return remote

  const localTs = Date.parse(local.updatedAt || 0) || 0
  const remoteTs = Date.parse(remote.updatedAt || 0) || 0
  const base = localTs >= remoteTs ? local : remote
  const other = localTs >= remoteTs ? remote : local
  // 较新端为基础、较旧端补漏：标量（昵称/头像/学段/时长等）永远由较新端生效
  const merged = { ...other, ...base }
  // 自定义题库按学期键合并，保留两端各自新增的学期，同键以较新端为准
  const customCur = {}
  for (const src of [other.customCurriculum, base.customCurriculum]) {
    if (!isPlainObject(src)) continue
    for (const [k, v] of Object.entries(src)) {
      if (isSafeKey(k)) customCur[k] = v
    }
  }
  merged.customCurriculum = customCur

  // 1. 星星账本去重 + 差额叠加计算余额（防止兑换扣星后被旧快照复活，同时防 300 条窗口截断双倍叠加与初始奖励重复）
  const baseLedger = Array.isArray(base.starLedger) ? base.starLedger : []
  const otherLedger = Array.isArray(other.starLedger) ? other.starLedger : []
  const baseLedgerIds = new Set(baseLedger.map((x) => x?.id).filter(Boolean))
  const hasBaseInitMigration = baseLedger.some((x) => x?.refKey === 'migration:initial')
  let baseOldestTime = ''
  if (baseLedger.length >= 300) {
    for (const x of baseLedger) {
      const t = String(x?.time || '')
      if (t && (!baseOldestTime || t < baseOldestTime)) baseOldestTime = t
    }
  }
  let otherExtraDelta = 0
  for (const entry of otherLedger) {
    if (!entry || !entry.id) continue
    if (baseLedgerIds.has(entry.id)) continue
    if (entry.refKey === 'migration:initial' && hasBaseInitMigration) continue
    if (baseOldestTime && entry.time && String(entry.time) < baseOldestTime) continue
    otherExtraDelta += Number.isFinite(Number(entry.delta)) ? Number(entry.delta) : 0
  }
  const ledgerMap = new Map()
  for (const entry of [...otherLedger, ...baseLedger]) {
    if (!entry?.id) continue
    if (!ledgerMap.has(entry.id)) ledgerMap.set(entry.id, entry)
  }
  merged.starLedger = [...ledgerMap.values()]
    .sort((a, b) => String(b.time || '').localeCompare(String(a.time || '')))
    .slice(0, 300)
  const baseStars = Number.isFinite(Number(base.stars)) ? Math.max(0, Number(base.stars)) : 0
  merged.stars = Math.max(0, baseStars + otherExtraDelta)

  // 2. 兑换历史按 id 去重，终态（approved/rejected）优先于 pending
  const redeemMap = new Map()
  for (const item of [...(remote.redeemHistory || []), ...(local.redeemHistory || [])]) {
    if (!item?.id) continue
    const prev = redeemMap.get(item.id)
    if (!prev) {
      redeemMap.set(item.id, item)
    } else if (prev.status === 'pending' && item.status && item.status !== 'pending') {
      redeemMap.set(item.id, item)
    }
  }
  merged.redeemHistory = [...redeemMap.values()]
    .sort((a, b) => String(b.time || '').localeCompare(String(a.time || '')))
    .slice(0, 100)

  // 3. 闯关进度按每关取最高星级与最好成绩
  const cp = {}
  if (isPlainObject(remote.challengeProgress)) {
    for (const [k, v] of Object.entries(remote.challengeProgress)) {
      if (isSafeKey(k)) cp[k] = v
    }
  }
  if (isPlainObject(local.challengeProgress)) {
    for (const [k, v] of Object.entries(local.challengeProgress)) {
      if (!isSafeKey(k)) continue
      const r = cp[k]
      if (!r || (Number(v?.stars) || 0) > (Number(r?.stars) || 0) || ((Number(v?.stars) || 0) === (Number(r?.stars) || 0) && (Number(v?.best) || 0) >= (Number(r?.best) || 0))) {
        cp[k] = v
      }
    }
  }
  merged.challengeProgress = cp

  // 4. 数学互动卷掌握度取最高 bestPct
  const mp = {}
  if (isPlainObject(remote.mathPaperMastery)) {
    for (const [k, v] of Object.entries(remote.mathPaperMastery)) {
      if (isSafeKey(k)) mp[k] = v
    }
  }
  if (isPlainObject(local.mathPaperMastery)) {
    for (const [k, v] of Object.entries(local.mathPaperMastery)) {
      if (!isSafeKey(k)) continue
      const r = mp[k]
      if (!r || (Number(v?.bestPct) || 0) >= (Number(r?.bestPct) || 0)) mp[k] = v
    }
  }
  merged.mathPaperMastery = mp

  // 5. dailyRecords 按 date+subject 取较大 correct_count / wrong_count
  const dr = {}
  const rDr = isPlainObject(remote.dailyRecords) ? remote.dailyRecords : {}
  const lDr = isPlainObject(local.dailyRecords) ? local.dailyRecords : {}
  const allDates = new Set([...Object.keys(rDr), ...Object.keys(lDr)])
  for (const d of allDates) {
    if (!isSafeKey(d)) continue
    const rDay = isPlainObject(rDr[d]) ? rDr[d] : {}
    const lDay = isPlainObject(lDr[d]) ? lDr[d] : {}
    dr[d] = {}
    for (const s of new Set([...Object.keys(rDay), ...Object.keys(lDay)])) {
      if (!isSafeKey(s)) continue
      const rv = isPlainObject(rDay[s]) ? rDay[s] : {}
      const lv = isPlainObject(lDay[s]) ? lDay[s] : {}
      dr[d][s] = {
        correct_count: Math.max(Number(rv.correct_count) || 0, Number(lv.correct_count) || 0),
        wrong_count: Math.max(Number(rv.wrong_count) || 0, Number(lv.wrong_count) || 0),
      }
    }
  }
  merged.dailyRecords = dr

  // 6. dailyPractice 按日期合并
  const dp = {}
  if (isPlainObject(remote.dailyPractice)) {
    for (const [d, v] of Object.entries(remote.dailyPractice)) {
      if (isSafeKey(d)) dp[d] = v
    }
  }
  if (isPlainObject(local.dailyPractice)) {
    for (const [d, v] of Object.entries(local.dailyPractice)) {
      if (!isSafeKey(d)) continue
      const r = dp[d]
      if (!r || (v?.completed && !r?.completed) || (Number(v?.correct) || 0) >= (Number(r?.correct) || 0)) {
        dp[d] = v
      }
    }
  }
  merged.dailyPractice = dp

  // 7. 成长路线 skillPoints 逐项取较大值
  const sp = {}
  for (const k of ['math', 'language', 'english', 'science', 'creative']) {
    sp[k] = Math.max(Number(remote.skillPoints?.[k]) || 0, Number(local.skillPoints?.[k]) || 0)
  }
  merged.skillPoints = sp

  // 8. 小步龙小店进度合并
  const rShop = remote.shopProgress || {}
  const lShop = local.shopProgress || {}
  merged.shopProgress = {
    gold: Math.max(Number(rShop.gold) || 0, Number(lShop.gold) || 0),
    customers: Math.max(Number(rShop.customers) || 0, Number(lShop.customers) || 0),
    unlocked: [...new Set([...(rShop.unlocked || []), ...(lShop.unlocked || [])])],
  }

  // 9. 错题本按 prompt+answer 合并
  const wqMap = new Map()
  for (const q of [...(remote.wrongQuestions || []), ...(local.wrongQuestions || [])]) {
    if (!q) continue
    const key = `${String(q.prompt || '')}::${String(q.answer || '')}`
    const prev = wqMap.get(key)
    if (!prev) {
      wqMap.set(key, q)
    } else {
      const mastered = Boolean(prev.review?.mastered || q.review?.mastered)
      const prevTs = String(prev.lastWrongAt || prev.createdAt || '')
      const curTs = String(q.lastWrongAt || q.createdAt || '')
      const newer = curTs >= prevTs ? q : prev
      wqMap.set(key, {
        ...newer,
        ...(!newer.visual && (prev.visual || q.visual) ? { visual: prev.visual || q.visual, visualSource: prev.visualSource || q.visualSource } : {}),
        ...(!newer.audioKey && (prev.audioKey || q.audioKey) ? { audioKey: prev.audioKey || q.audioKey } : {}),
        ...(!newer.audioText && (prev.audioText || q.audioText) ? { audioText: prev.audioText || q.audioText } : {}),
        ...(!newer.audioLang && (prev.audioLang || q.audioLang) ? { audioLang: prev.audioLang || q.audioLang } : {}),
        wrongCount: Math.max(Number(prev.wrongCount) || 1, Number(q.wrongCount) || 1),
        review: mastered ? { ...(newer.review || {}), mastered: true } : newer.review,
      })
    }
  }
  merged.wrongQuestions = [...wqMap.values()]

  // 10. 集合与打卡类进度并集
  merged.exploreDone = unionArrays(remote.exploreDone, local.exploreDone)
  merged.exploreFavorites = unionArrays(remote.exploreFavorites, local.exploreFavorites)
  merged.exploreCatsDone = unionArrays(remote.exploreCatsDone, local.exploreCatsDone)
  merged.chineseReadingDone = unionArrays(remote.chineseReadingDone, local.chineseReadingDone)
  merged.englishReadingDone = unionArrays(remote.englishReadingDone, local.englishReadingDone)
  merged.wrongDictationWords = unionArrays(remote.wrongDictationWords, local.wrongDictationWords)
  merged.rewardEventKeys = unionArrays(other.rewardEventKeys, base.rewardEventKeys).slice(-500)
  merged.historyDates = unionArrays(remote.historyDates, local.historyDates)
  const badgeMap = new Map()
  for (const b of [...(remote.badges || []), ...(local.badges || [])]) {
    const id = typeof b === 'string' ? b : b?.id
    if (id && !badgeMap.has(id)) badgeMap.set(id, b)
  }
  merged.badges = [...badgeMap.values()]

  // 11. 三科套卷历史：按 paperId 合并最高分/掌握度、较大尝试次数与较新交卷时间（兼容数组结构）
  merged.paperHistory = mergePaperHistory(remote.paperHistory, local.paperHistory)

  // 12. 写作作品与复述记录：按 id / 复合键去重，保留较新版本
  merged.writingWorks = mergeDedupItems(
    [remote.writingWorks, local.writingWorks],
    (item) => item.id || `${item.createdAt || ''}:${item.title || ''}`,
    100,
  )
  merged.retellRecords = mergeDedupItems(
    [remote.retellRecords, local.retellRecords],
    (item) => item.id || `${item.date || ''}:${item.title || ''}`,
    100,
  )

  // 13. 英语 SRS 词汇掌握度 + 语文听写 SRS：词键并集，已学词取较新复习记录
  merged.vocabMastery = mergeVocabMastery(remote.vocabMastery, local.vocabMastery)
  const dictationSrs = {}
  if (isPlainObject(remote.dictationSrs)) {
    for (const [k, v] of Object.entries(remote.dictationSrs)) {
      if (isSafeKey(k)) dictationSrs[k] = v
    }
  }
  if (isPlainObject(local.dictationSrs)) {
    for (const [k, v] of Object.entries(local.dictationSrs)) {
      if (!isSafeKey(k)) continue
      const prev = dictationSrs[k]
      if (!prev || String(v?.lastReviewDate || '') >= String(prev?.lastReviewDate || '')) dictationSrs[k] = v
    }
  }
  merged.dictationSrs = dictationSrs

  // 14. 全局能力统计 counters / stats 与专注会话 focusSessions
  const rCnt = isPlainObject(remote.counters) ? remote.counters : {}
  const lCnt = isPlainObject(local.counters) ? local.counters : {}
  const mergedCounters = {}
  for (const k of new Set([...Object.keys(rCnt), ...Object.keys(lCnt)])) {
    if (!isSafeKey(k)) continue
    mergedCounters[k] = Math.max(Number(rCnt[k]) || 0, Number(lCnt[k]) || 0)
  }
  merged.counters = mergedCounters

  const mergedStats = { ...(base.stats || {}) }
  for (const subject of ['math', 'chinese', 'english']) {
    const right = Math.max(Number(remote.stats?.[subject]?.right) || 0, Number(local.stats?.[subject]?.right) || 0)
    const total = Math.max(
      right,
      Number(remote.stats?.[subject]?.total) || 0,
      Number(local.stats?.[subject]?.total) || 0,
    )
    mergedStats[subject] = { ...(other.stats?.[subject] || {}), ...(base.stats?.[subject] || {}), right, total }
  }
  merged.stats = mergedStats
  merged.focusSessions = mergeFocusSessions(remote.focusSessions, local.focusSessions)

  // 15. 当日任务与分项进度：同日无损合并，跨日取较新一天
  const targetDate = [
    local.dailyExtra?.date,
    remote.dailyExtra?.date,
    local.claimedQuests?.date,
    remote.claimedQuests?.date,
  ].filter(Boolean).sort().pop() || ''
  merged.claimedQuests = mergeClaimedQuests(remote.claimedQuests, local.claimedQuests, targetDate)
  merged.dailyExtra = mergeDailyExtras(remote.dailyExtra, local.dailyExtra)

  // 16. 宠物全资产：物种经验/解锁图鉴/装扮取并集，交互态取较新端，派生值统一重算
  if (local.pet || remote.pet) {
    merged.pet = mergePetAssets(remote.pet, local.pet)
  }

  merged.stateVersion = Math.max(Number(local.stateVersion) || 0, Number(remote.stateVersion) || 0) + 1
  merged.updatedAt = new Date().toISOString()
  return merged
}

/** 保存孩子档案：检测 lastSyncedVersion 并发冲突，合并后返回 { childId, mergedState, syncedVersion } */
