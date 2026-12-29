// =========================================================================
// pb/client.js —— PocketBase 连接、鉴权与孩子档案读写
// =========================================================================
import PocketBase from 'pocketbase'
import { mergeChildState } from './mergeState.js'

export const PB_URL_KEY = 'xiaobu_v2_pb_url'
export const QUEUE_KEY = 'xiaobu_v2_sync_queue'
export const CHILD_KEY_PREFIX = 'xiaobu_v2_pb_child_'

let pb = null
// 记录已推送的奖励签名，避免每次答题重复同步商城配置
const lastRewardsHashByUser = new Map()
// 记录每个孩子档案上次成功与云端对齐的版本号（用于检测同版本号并发修改）
const lastSyncedVersionByChild = new Map()

function setLastSyncedVersion(childId, version) {
  if (!childId) return
  lastSyncedVersionByChild.set(String(childId), Math.max(0, Number(version) || 0))
}

function getLastSyncedVersion(childId) {
  if (!childId) return null
  return lastSyncedVersionByChild.has(String(childId)) ? lastSyncedVersionByChild.get(String(childId)) : null
}

// -------------------------------------------------------------------------
// 服务器配置
// -------------------------------------------------------------------------
function getServerUrl() {
  try {
    return (localStorage.getItem(PB_URL_KEY) || '').trim().replace(/\/+$/, '')
  } catch {
    return ''
  }
}

function setServerUrl(url) {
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
function getAuthRecord() {
  if (!pb) return null
  return pb.authStore.record || pb.authStore.model || null
}

function getUserId() {
  const rec = getAuthRecord()
  return rec ? rec.id : ''
}

function isCloudAuthed() {
  if (!getServerUrl()) return false
  const client = getPb()
  return client.authStore.isValid && !!getUserId()
}

function logoutCloud() {
  lastRewardsHashByUser.clear()
  lastSyncedVersionByChild.clear()
  if (pb) pb.authStore.clear()
}

/** 注册家长账号（users 集合，邮箱 + 密码） */
async function registerAccount(email, password) {
  const client = getPb()
  return client.collection('users').create({
    email,
    password,
    passwordConfirm: password,
  })
}

/** 登录并持久化 Token，返回用户 id */
async function loginAccount(identity, password) {
  const client = getPb()
  const res = await client.collection('users').authWithPassword(identity, password)
  return (res.record || res.model || {}).id || ''
}

/** 将云端错误翻译为简洁中文提示 */
function describePbError(err, { isAuthAction = false } = {}) {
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
  if (err.status === 401) return isAuthAction ? '账号或密码错误' : '云端登录已过期，请重新登录'
  if (err.status === 403) return isAuthAction ? '账号或密码错误' : '没有权限执行该操作'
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

function setActiveChildId(childId) {
  const userId = getUserId()
  if (!userId || !childId) return
  try {
    localStorage.setItem(childCacheKey(userId), childId)
  } catch {}
}

function getActiveChildId() {
  const userId = getUserId()
  if (!userId) return ''
  try {
    return localStorage.getItem(childCacheKey(userId)) || ''
  } catch {
    return ''
  }
}

/** 列出当前登录家长账号下的所有孩子档案 */
async function listChildren() {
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
async function loadChildState(preferredChildId = '') {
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
async function createChild(profile) {
  const client = getPb()
  const userId = getUserId()
  if (!userId) throw new Error('未登录云端账号')
  const payload = buildChildPayload(profile)
  const created = await client.collection('children').create(payload)
  setActiveChildId(created.id)
  setLastSyncedVersion(created.id, Number(payload.state?.stateVersion || 1))
  return { id: created.id, state: created.state || payload.state }
}

// -------------------------------------------------------------------------
// 全字段无损合并工具（CRDT 式：集合取并、计数取大、标量取较新端）

async function saveChildState(profile, explicitChildId = '') {
  const client = getPb()
  const userId = getUserId()
  if (!userId) throw new Error('未登录云端账号')
  let mergedState = null
  let nextProfile = profile
  let payload = buildChildPayload(nextProfile)
  let childId = explicitChildId || (profile?.childId && profile.childId !== 'default' ? profile.childId : '') || getActiveChildId()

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

export {
  getPb, lastRewardsHashByUser,
  setLastSyncedVersion, getLastSyncedVersion, getServerUrl, setServerUrl,
  getAuthRecord, getUserId, isCloudAuthed, logoutCloud, registerAccount, loginAccount,
  describePbError, setActiveChildId, getActiveChildId, listChildren, loadChildState,
  createChild, saveChildState,
}
