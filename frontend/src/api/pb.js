// =========================================================================
// src/api/pb.js —— PocketBase SDK 封装
// 职责：服务器配置、登录/注册、Token 持久化、孩子档案云端读写、
//       离线同步队列（防竞态丢失更新 + 消除 N+1 批量增量同步）
// =========================================================================
import PocketBase from 'pocketbase'

const PB_URL_KEY = 'xiaobu_v2_pb_url'
const QUEUE_KEY = 'xiaobu_v2_sync_queue'
const CHILD_KEY_PREFIX = 'xiaobu_v2_pb_child_'

let pb = null
let flushing = false
// 记录已推送的奖励签名，避免每次答题重复同步商城配置
const lastRewardsHashByUser = new Map()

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

/** 轻量级多端安全合并：防止双设备同时登录时后写入快照覆盖先写入的星级、经验与勋章 */
function mergeChildState(local, remote) {
  if (!remote || typeof remote !== 'object') return local
  const merged = { ...remote, ...local }
  merged.stars = Math.max(Number(local.stars) || 0, Number(remote.stars) || 0)
  // 闯关进度按每关取最高星级与最好成绩
  const cp = { ...(remote.challengeProgress || {}) }
  for (const [k, v] of Object.entries(local.challengeProgress || {})) {
    const r = cp[k]
    if (!r || (Number(v?.stars) || 0) >= (Number(r?.stars) || 0)) cp[k] = v
  }
  merged.challengeProgress = cp
  // 数学互动卷掌握度取最高 bestPct
  const mp = { ...(remote.mathPaperMastery || {}) }
  for (const [k, v] of Object.entries(local.mathPaperMastery || {})) {
    const r = mp[k]
    if (!r || (Number(v?.bestPct) || 0) >= (Number(r?.bestPct) || 0)) mp[k] = v
  }
  merged.mathPaperMastery = mp
  // 集合并集
  merged.exploreDone = [...new Set([...(remote.exploreDone || []), ...(local.exploreDone || [])])]
  merged.rewardEventKeys = [...new Set([...(remote.rewardEventKeys || []), ...(local.rewardEventKeys || [])])].slice(-500)
  merged.historyDates = [...new Set([...(remote.historyDates || []), ...(local.historyDates || [])])]
  const badgeMap = new Map()
  for (const b of [...(remote.badges || []), ...(local.badges || [])]) {
    const id = typeof b === 'string' ? b : b?.id
    if (id && !badgeMap.has(id)) badgeMap.set(id, b)
  }
  merged.badges = [...badgeMap.values()]
  // 宠物总经验取较大值
  if (local.pet || remote.pet) {
    const lt = Number(local.pet?.totalExp ?? local.pet?.exp ?? 0)
    const rt = Number(remote.pet?.totalExp ?? remote.pet?.exp ?? 0)
    merged.pet = lt >= rt ? local.pet : remote.pet
  }
  merged.stateVersion = Math.max(Number(local.stateVersion) || 0, Number(remote.stateVersion) || 0) + 1
  merged.updatedAt = new Date().toISOString()
  return merged
}

/** 保存孩子档案：优先使用显式 childId，其次缓存 childId，否则查找 / 新建 */
export async function saveChildState(profile, explicitChildId = '') {
  const client = getPb()
  const userId = getUserId()
  if (!userId) throw new Error('未登录云端账号')
  let payload = buildChildPayload(profile)
  let childId = explicitChildId || profile?.childId || getActiveChildId()

  if (childId) {
    try {
      // 拉取当前云端 stateVersion，若云端更新则先做安全并集合并
      const currentRemote = await client.collection('children').getOne(childId)
      const remoteVer = Number(currentRemote?.state?.stateVersion || 0)
      const localVer = Number(profile?.stateVersion || 0)
      if (remoteVer > localVer) {
        const mergedState = mergeChildState(profile, currentRemote.state)
        payload = buildChildPayload(mergedState)
      }
      await client.collection('children').update(childId, payload)
      setActiveChildId(childId)
      return childId
    } catch (e) {
      if (e?.status !== 404) throw e
      childId = ''
    }
  }
  try {
    const { childId: existing } = await loadChildState()
    if (existing) {
      await client.collection('children').update(existing, payload)
      return existing
    }
  } catch {}
  const created = await client.collection('children').create(payload)
  setActiveChildId(created.id)
  return created.id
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

async function processOp(op) {
  if (op.type === 'save_state') {
    const childId = await saveChildState(op.profile, op.childId || '')
    await pushDailyRecords(op.profile, childId)
    await pushRewards(op.profile)
  }
}

/**
 * 回放离线队列。成功返回 { ok: true, remaining: 0 }；
 * 失败时保留未处理的操作返回 { ok: false, remaining, error }
 */
export async function flushQueue(customProcessor = null) {
  if (flushing) return { ok: false, remaining: readQueue().length, error: '正在同步中' }
  if (!customProcessor) {
    if (!getServerUrl()) return { ok: false, remaining: readQueue().length, error: '未配置服务器' }
    if (!isCloudAuthed()) return { ok: false, remaining: readQueue().length, error: '云端登录已过期' }
  }
  flushing = true
  const runner = customProcessor || processOp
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
