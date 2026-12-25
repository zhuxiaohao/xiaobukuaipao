// =========================================================================
// src/api/pb.js —— PocketBase SDK 封装
// 职责：服务器配置、登录/注册、Token 持久化、孩子档案云端读写、
//       离线同步队列（防竞态丢失更新 + 消除 N+1 批量增量同步）
// =========================================================================
import PocketBase from 'pocketbase'

import { derivePetFromTotalExp, normalizePetState } from '../utils/petEngine.js'

const PB_URL_KEY = 'xiaobu_v2_pb_url'
const QUEUE_KEY = 'xiaobu_v2_sync_queue'
const CHILD_KEY_PREFIX = 'xiaobu_v2_pb_child_'

let pb = null
let flushing = false
// 记录已推送的奖励签名，避免每次答题重复同步商城配置
const lastRewardsHashByUser = new Map()
// 记录每个孩子档案上次成功与云端对齐的版本号（用于检测同版本号并发修改）
const lastSyncedVersionByChild = new Map()

export function setLastSyncedVersion(childId, version) {
  if (!childId) return
  lastSyncedVersionByChild.set(String(childId), Math.max(0, Number(version) || 0))
}

export function getLastSyncedVersion(childId) {
  if (!childId) return null
  return lastSyncedVersionByChild.has(String(childId)) ? lastSyncedVersionByChild.get(String(childId)) : null
}

// -------------------------------------------------------------------------
// 服务器配置
// -------------------------------------------------------------------------
export function getServerUrl() {
  try {
    return (localStorage.getItem(PB_URL_KEY) || '').trim().replace(/\/+$/, '')
  } catch {
    return ''
  }
}

export function setServerUrl(url) {
  const clean = (url || '').trim().replace(/\/+$/, '')
  try {
    localStorage.setItem(PB_URL_KEY, clean)
  } catch {}
  if (pb) pb.baseURL = clean || undefined
  return clean
}

function getPb() {
  if (!pb) {
    const url = getServerUrl()
    pb = new PocketBase(url || undefined)
    pb.autoCancellation(false)
  }
  if (pb.baseURL !== (getServerUrl() || undefined)) {
    pb.baseURL = getServerUrl() || undefined
  }
  return pb
}

// -------------------------------------------------------------------------
// 认证（Token 由 SDK 的 authStore 自动持久化到 localStorage）
// -------------------------------------------------------------------------
export function getAuthRecord() {
  if (!pb) return null
  return pb.authStore.record || pb.authStore.model || null
}

export function getUserId() {
  const rec = getAuthRecord()
  return rec ? rec.id : ''
}

export function isCloudAuthed() {
  if (!getServerUrl()) return false
  const client = getPb()
  return client.authStore.isValid && !!getUserId()
}

export function logoutCloud() {
  lastRewardsHashByUser.clear()
  lastSyncedVersionByChild.clear()
  if (pb) pb.authStore.clear()
}

/** 注册家长账号（users 集合，邮箱 + 密码） */
export async function registerAccount(email, password) {
  const client = getPb()
  return client.collection('users').create({
    email,
    password,
    passwordConfirm: password,
  })
}

/** 登录并持久化 Token，返回用户 id */
export async function loginAccount(identity, password) {
  const client = getPb()
  const res = await client.collection('users').authWithPassword(identity, password)
  return (res.record || res.model || {}).id || ''
}

/** 将云端错误翻译为简洁中文提示 */
export function describePbError(err) {
  if (!err) return '未知错误'
  if (err.status === 0) return '无法连接服务器（请检查网络或地址）'
  if (err.status === 400) {
    const data = err?.response?.data || {}
    if (data.email?.code === 'validation_not_unique') return '该邮箱已注册，请直接登录'
    if (data.password?.code === 'validation_length_out_of_range') return '密码长度不符合要求（至少 8 位）'
    if (data.email?.code === 'validation_is_email') return '请输入正确的邮箱格式'
    if (data.identity) return '账号或密码错误'
    return '填写信息有误，请检查后重试'
  }
  if (err.status === 401 || err.status === 403) return '账号或密码错误'
  return err?.response?.message || err?.message || '请求失败'
}

// -------------------------------------------------------------------------
// 孩子档案（children 集合）云端读写
// -------------------------------------------------------------------------
function childCacheKey(userId) {
  return CHILD_KEY_PREFIX + userId
}

function buildChildPayload(profile) {
  return {
    parent_id: getUserId(),
    name: profile.nickname || '乐乐',
    grade_term: profile.gradeTerm || 'g1_s1',
    stars: profile.stars || 0,
    daily_limit_min: profile.eyeLimitMin || 15,
    state: JSON.parse(JSON.stringify(profile)),
  }
}

export function setActiveChildId(childId) {
  const userId = getUserId()
  if (!userId || !childId) return
  try {
    localStorage.setItem(childCacheKey(userId), childId)
  } catch {}
}

export function getActiveChildId() {
  const userId = getUserId()
  if (!userId) return ''
  try {
    return localStorage.getItem(childCacheKey(userId)) || ''
  } catch {
    return ''
  }
}

/** 列出当前登录家长账号下的所有孩子档案 */
export async function listChildren() {
  const client = getPb()
  const userId = getUserId()
  if (!userId) return []
  const list = await client.collection('children').getFullList({
    filter: client.filter('parent_id = {:uid}', { uid: userId }),
    sort: 'created',
  })
  return list.map((rec) => ({
    id: rec.id,
    nickname: rec.state?.nickname || rec.name || '小朋友',
    avatar: rec.state?.avatar || '🦁',
    gradeTerm: rec.state?.gradeTerm || rec.grade_term || 'g1_s1',
    stars: rec.state?.stars ?? rec.stars ?? 0,
    state: rec.state || null,
  }))
}

/** 拉取当前登录家长的指定（或当前缓存/第一个）孩子档案 */
export async function loadChildState(preferredChildId = '') {
  const userId = getUserId()
  if (!userId) return { childId: null, state: null, children: [] }
  const children = await listChildren()
  if (!children.length) return { childId: null, state: null, children: [] }
  const targetId = preferredChildId || getActiveChildId()
  const rec = (targetId && children.find((c) => c.id === targetId)) || children[0]
  setActiveChildId(rec.id)
  if (rec.state?.stateVersion != null) {
    setLastSyncedVersion(rec.id, rec.state.stateVersion)
  }
  return { childId: rec.id, state: rec.state || null, children }
}

/** 新建孩子档案并设为当前激活 */
export async function createChild(profile) {
  const client = getPb()
  const userId = getUserId()
  if (!userId) throw new Error('未登录云端账号')
  const payload = buildChildPayload(profile)
  const created = await client.collection('children').create(payload)
  setActiveChildId(created.id)
  return { id: created.id, state: created.state || payload.state }
}

// -------------------------------------------------------------------------
// 全字段无损合并工具（CRDT 式：集合取并、计数取大、标量取较新端）
// -------------------------------------------------------------------------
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
    inventory: newerPet.inventory ? { ...newerPet.inventory } : undefined,
  })
}

/**
 * 多端安全合并纯函数：防止双设备并发写入覆盖彼此进度，全字段 CRDT 式无损合并，
 * 且绝不通过 Math.max(stars) 复活已消费星星
 */
export function mergeChildState(local, remote) {
  if (!remote || typeof remote !== 'object') return local
  if (!local || typeof local !== 'object') return remote

  const localTs = Date.parse(local.updatedAt || 0) || 0
  const remoteTs = Date.parse(remote.updatedAt || 0) || 0
  const base = localTs >= remoteTs ? local : remote
  const other = localTs >= remoteTs ? remote : local
  // 较新端为基础、较旧端补漏：标量（昵称/头像/学段/时长等）永远由较新端生效
  const merged = { ...other, ...base }
  // 自定义题库按学期键合并，保留两端各自新增的学期，同键以较新端为准
  merged.customCurriculum = {
    ...(other.customCurriculum && typeof other.customCurriculum === 'object' ? other.customCurriculum : {}),
    ...(base.customCurriculum && typeof base.customCurriculum === 'object' ? base.customCurriculum : {}),
  }

  // 1. 星星账本去重 + 差额叠加计算余额（防止兑换扣星后被旧快照复活）
  const baseLedger = Array.isArray(base.starLedger) ? base.starLedger : []
  const otherLedger = Array.isArray(other.starLedger) ? other.starLedger : []
  const baseLedgerIds = new Set(baseLedger.map((x) => x?.id).filter(Boolean))
  let otherExtraDelta = 0
  for (const entry of otherLedger) {
    if (!entry || !entry.id) continue
    if (!baseLedgerIds.has(entry.id)) {
      otherExtraDelta += Number(entry.delta) || 0
    }
  }
  const ledgerMap = new Map()
  for (const entry of [...otherLedger, ...baseLedger]) {
    if (!entry?.id) continue
    if (!ledgerMap.has(entry.id)) ledgerMap.set(entry.id, entry)
  }
  merged.starLedger = [...ledgerMap.values()]
    .sort((a, b) => String(b.time || '').localeCompare(String(a.time || '')))
    .slice(0, 300)
  const baseStars = Math.max(0, Number(base.stars) || 0)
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
  merged.redeemHistory = [...redeemMap.values()].slice(0, 100)

  // 3. 闯关进度按每关取最高星级与最好成绩
  const cp = { ...(remote.challengeProgress || {}) }
  for (const [k, v] of Object.entries(local.challengeProgress || {})) {
    const r = cp[k]
    if (!r || (Number(v?.stars) || 0) > (Number(r?.stars) || 0) || ((Number(v?.stars) || 0) === (Number(r?.stars) || 0) && (Number(v?.best) || 0) >= (Number(r?.best) || 0))) {
      cp[k] = v
    }
  }
  merged.challengeProgress = cp

  // 4. 数学互动卷掌握度取最高 bestPct
  const mp = { ...(remote.mathPaperMastery || {}) }
  for (const [k, v] of Object.entries(local.mathPaperMastery || {})) {
    const r = mp[k]
    if (!r || (Number(v?.bestPct) || 0) >= (Number(r?.bestPct) || 0)) mp[k] = v
  }
  merged.mathPaperMastery = mp

  // 5. dailyRecords 按 date+subject 取较大 correct_count / wrong_count
  const dr = {}
  const allDates = new Set([...Object.keys(remote.dailyRecords || {}), ...Object.keys(local.dailyRecords || {})])
  for (const d of allDates) {
    const rDay = remote.dailyRecords?.[d] || {}
    const lDay = local.dailyRecords?.[d] || {}
    dr[d] = {}
    for (const s of new Set([...Object.keys(rDay), ...Object.keys(lDay)])) {
      const rv = rDay[s] || {}
      const lv = lDay[s] || {}
      dr[d][s] = {
        correct_count: Math.max(Number(rv.correct_count) || 0, Number(lv.correct_count) || 0),
        wrong_count: Math.max(Number(rv.wrong_count) || 0, Number(lv.wrong_count) || 0),
      }
    }
  }
  merged.dailyRecords = dr

  // 6. dailyPractice 按日期合并
  const dp = { ...(remote.dailyPractice || {}) }
  for (const [d, v] of Object.entries(local.dailyPractice || {})) {
    const r = dp[d]
    if (!r || (v?.completed && !r?.completed) || (Number(v?.correct) || 0) >= (Number(r?.correct) || 0)) {
      dp[d] = v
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
  merged.rewardEventKeys = unionArrays(remote.rewardEventKeys, local.rewardEventKeys).slice(-500)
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

  // 13. 英语 SRS 词汇掌握度：词键并集，已学词取较新复习记录并保留较大计数
  merged.vocabMastery = mergeVocabMastery(remote.vocabMastery, local.vocabMastery)

  // 14. 全局能力统计 counters / stats 与专注会话 focusSessions
  const mergedCounters = { ...(remote.counters || {}) }
  for (const k of new Set([...Object.keys(remote.counters || {}), ...Object.keys(local.counters || {})])) {
    mergedCounters[k] = Math.max(Number(remote.counters?.[k]) || 0, Number(local.counters?.[k]) || 0)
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
    mergedStats[subject] = { ...(remote.stats?.[subject] || {}), ...(local.stats?.[subject] || {}), right, total }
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
export async function saveChildState(profile, explicitChildId = '') {
  const client = getPb()
  const userId = getUserId()
  if (!userId) throw new Error('未登录云端账号')
  let mergedState = null
  let nextProfile = profile
  let payload = buildChildPayload(nextProfile)
  let childId = explicitChildId || profile?.childId || getActiveChildId()

  if (childId) {
    try {
      const currentRemote = await client.collection('children').getOne(childId)
      const remoteVer = Number(currentRemote?.state?.stateVersion || 0)
      const lastSynced = getLastSyncedVersion(childId)
      const localVer = Number(profile?.stateVersion || 0)
      const hasConflict = lastSynced !== null ? remoteVer !== lastSynced : remoteVer > localVer
      if (hasConflict && currentRemote?.state) {
        mergedState = mergeChildState(profile, currentRemote.state)
        nextProfile = mergedState
        payload = buildChildPayload(nextProfile)
      }
      await client.collection('children').update(childId, payload)
      const syncedVersion = Number(nextProfile?.stateVersion || 1)
      setActiveChildId(childId)
      setLastSyncedVersion(childId, syncedVersion)
      return { childId, mergedState, syncedVersion }
    } catch (e) {
      if (e?.status !== 404) throw e
      childId = ''
    }
  }
  try {
    const { childId: existing, state: existingState } = await loadChildState()
    if (existing) {
      if (existingState) {
        mergedState = mergeChildState(profile, existingState)
        nextProfile = mergedState
        payload = buildChildPayload(nextProfile)
      }
      await client.collection('children').update(existing, payload)
      const syncedVersion = Number(nextProfile?.stateVersion || 1)
      setLastSyncedVersion(existing, syncedVersion)
      return { childId: existing, mergedState, syncedVersion }
    }
  } catch (e) {
    if (e?.status !== 404) throw e
  }
  const created = await client.collection('children').create(payload)
  const syncedVersion = Number(nextProfile?.stateVersion || 1)
  setActiveChildId(created.id)
  setLastSyncedVersion(created.id, syncedVersion)
  return { childId: created.id, mergedState: null, syncedVersion }
}

const SUBJECT_LABEL = { math: '数学', chinese: '语文', english: '英语' }

/** 限制最大并发数执行异步任务 */
async function runWithConcurrency(tasks, limit = 4) {
  const results = []
  let idx = 0
  async function worker() {
    while (idx < tasks.length) {
      const current = idx++
      try {
        results[current] = await tasks[current]()
      } catch {
        results[current] = null
      }
    }
  }
  const workers = Array.from({ length: Math.min(limit, tasks.length) }, () => worker())
  await Promise.all(workers)
  return results
}

/**
 * 将本地按天累计的做题记录同步到 records 集合：
 * - 先 1 次 getFullList 拉取近 14 天已有记录，消除 N+1 查询风暴
 * - 比对内容后仅对新增或变更的条目并发 upsert（并发上限 4）
 */
export async function pushDailyRecords(profile, childId) {
  if (!childId) return
  const client = getPb()
  const daily = profile.dailyRecords || {}
  const dates = Object.keys(daily).sort().slice(-14)
  if (!dates.length) return

  const minDate = dates[0]
  let existingMap = new Map()
  try {
    const existingList = await client.collection('records').getFullList({
      filter: client.filter('child_id = {:cid} && date >= {:minDate}', { cid: childId, minDate }),
    })
    for (const rec of existingList) {
      existingMap.set(`${rec.date}::${rec.subject}`, rec)
    }
  } catch {
    existingMap = new Map()
  }

  const nowD = new Date()
  const today = `${nowD.getFullYear()}-${String(nowD.getMonth() + 1).padStart(2, '0')}-${String(nowD.getDate()).padStart(2, '0')}`
  const mistakesBySubject = {}
  for (const subject of ['math', 'chinese', 'english']) {
    mistakesBySubject[subject] = (profile.wrongQuestions || [])
      .filter((q) => {
        const matchSubj = q.subject === subject || String(q.type || '').startsWith(SUBJECT_LABEL[subject])
        const isToday = q.createdAt === today || q.lastWrongAt === today
        return matchSubj && isToday
      })
      .slice(0, 10)
      .map((q) => ({ type: q.type, prompt: q.prompt, answer: q.answer }))
  }

  const tasks = []
  for (const date of dates) {
    const day = daily[date] || {}
    for (const subject of ['math', 'chinese', 'english']) {
      const stat = day[subject]
      if (!stat || (!stat.correct_count && !stat.wrong_count)) continue
      const correctCount = stat.correct_count || 0
      const wrongCount = stat.wrong_count || 0
      const existing = existingMap.get(`${date}::${subject}`)
      // 仅对当日记录写入当日活跃错题；历史日期保留原有 mistakes，避免污染过去 14 天
      const mistakes = date === today ? mistakesBySubject[subject] : existing?.mistakes || []

      // 未发生变化则跳过，大幅减少无效写请求
      if (
        existing &&
        Number(existing.correct_count || 0) === correctCount &&
        Number(existing.wrong_count || 0) === wrongCount &&
        JSON.stringify(existing.mistakes || []) === JSON.stringify(mistakes)
      ) {
        continue
      }

      const payload = {
        child_id: childId,
        date,
        subject,
        correct_count: correctCount,
        wrong_count: wrongCount,
        mistakes,
      }
      tasks.push(() =>
        existing
          ? client.collection('records').update(existing.id, payload)
          : client.collection('records').create(payload),
      )
    }
  }

  if (tasks.length) {
    await runWithConcurrency(tasks, 4)
  }
}

/**
 * 同步积分商城配置到 rewards 集合：
 * - 对比上次推送签名，未变化则跳过
 * - 1 次 getFullList 拉取已有条目，仅 upsert 变更项
 */
export async function pushRewards(profile) {
  const client = getPb()
  const userId = getUserId()
  if (!userId) return
  const shopItems = profile.shopItems || []
  const history = (profile.redeemHistory || []).slice(0, 50)
  const signature = JSON.stringify({ shopItems, history })
  if (lastRewardsHashByUser.get(userId) === signature) return

  let existingMap = new Map()
  try {
    const existingList = await client.collection('rewards').getFullList({
      filter: client.filter('parent_id = {:uid}', { uid: userId }),
    })
    for (const rec of existingList) existingMap.set(rec.title, rec)
  } catch {}

  const tasks = []
  for (let i = 0; i < shopItems.length; i++) {
    const item = shopItems[i]
    const existing = existingMap.get(item.name)
    // 将兑换历史按奖励名称拆分挂载到各自条目，不再全部单点堆在 shopItems[0]
    const itemHistory = history.filter((h) => h && h.name === item.name)
    const payload = {
      parent_id: userId,
      title: item.name,
      cost: item.cost,
      redeemed_history: itemHistory.length ? itemHistory : existing?.redeemed_history || [],
    }
    if (
      existing &&
      Number(existing.cost) === Number(payload.cost) &&
      JSON.stringify(existing.redeemed_history || []) === JSON.stringify(payload.redeemed_history)
    ) {
      continue
    }
    tasks.push(() =>
      existing
        ? client.collection('rewards').update(existing.id, payload)
        : client.collection('rewards').create(payload),
    )
  }

  if (tasks.length) {
    await runWithConcurrency(tasks, 4)
  }
  lastRewardsHashByUser.set(userId, signature)
}

// -------------------------------------------------------------------------
// 离线同步队列（防竞态丢失更新）
// 队列元素：{ type: 'save_state', childId, profile, ts }
// -------------------------------------------------------------------------
export function readQueue() {
  try {
    const q = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]')
    return Array.isArray(q) ? q : []
  } catch {
    return []
  }
}

function writeQueue(queue) {
  try {
    if (!queue.length) localStorage.removeItem(QUEUE_KEY)
    else localStorage.setItem(QUEUE_KEY, JSON.stringify(queue))
  } catch {}
}

export function enqueueSnapshot(profile) {
  const cid = profile?.childId || getActiveChildId() || 'default'
  const queue = readQueue().filter((op) => !(op.type === 'save_state' && (op.childId || 'default') === cid))
  queue.push({
    type: 'save_state',
    childId: cid,
    profile: JSON.parse(JSON.stringify(profile)),
    ts: Date.now(),
  })
  writeQueue(queue)
  return queue.length
}

/** 清空队列（退出登录 / 切换账号时调用） */
export function clearQueue() {
  writeQueue([])
}

/**
 * 消费指定已处理的快照：重新读取最新队列，仅移除 ts <= processedOp.ts 的同 childId 条目，
 * 避免在异步上传期间新入队的快照被旧数组覆盖丢失。
 */
export function ackQueueOp(processedOp) {
  const latest = readQueue()
  const next = latest.filter((op) => {
    if (op.type !== processedOp.type) return true
    if ((op.childId || 'default') !== (processedOp.childId || 'default')) return true
    return Number(op.ts || 0) > Number(processedOp.ts || 0)
  })
  writeQueue(next)
  return next
}

async function processOp(op, onMerged = null) {
  if (op.type === 'save_state') {
    const res = await saveChildState(op.profile, op.childId || '')
    const childId = typeof res === 'string' ? res : res.childId
    const effectiveProfile = (typeof res === 'object' && res?.mergedState) ? res.mergedState : op.profile
    if (typeof res === 'object' && res?.mergedState && typeof onMerged === 'function') {
      onMerged({ childId, mergedState: res.mergedState, syncedVersion: res.syncedVersion })
    }
    await pushDailyRecords(effectiveProfile, childId)
    await pushRewards(effectiveProfile)
  }
}

/**
 * 回放离线队列。成功返回 { ok: true, remaining: 0 }；
 * 失败时保留未处理的操作返回 { ok: false, remaining, error }
 */
export async function flushQueue(customProcessor = null, onMerged = null) {
  if (flushing) return { ok: false, remaining: readQueue().length, error: '正在同步中' }
  if (!customProcessor) {
    if (!getServerUrl()) return { ok: false, remaining: readQueue().length, error: '未配置服务器' }
    if (!isCloudAuthed()) return { ok: false, remaining: readQueue().length, error: '云端登录已过期' }
  }
  flushing = true
  const runner = customProcessor || ((op) => processOp(op, onMerged))
  try {
    let guard = 0
    while (guard < 50) {
      guard++
      const queue = readQueue()
      if (!queue.length) break
      const current = queue[0]
      await runner(current)
      ackQueueOp(current)
    }
    return { ok: true, remaining: readQueue().length }
  } catch (err) {
    return { ok: false, remaining: readQueue().length, error: describePbError(err) }
  } finally {
    flushing = false
  }
}
