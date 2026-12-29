// =========================================================================
// store/auth.js —— 登录、注册、游客体验、多孩切换、引导与启动初始化
// DAG 层级：依赖 store/state.js、store/sync.js
// =========================================================================
import * as pb from '../api/pb.js'
import { hashLocalPassword, verifyLocalPassword } from './profileUtils.js'
import { ui, showToast } from './ui.js'
import { stopSpeaking } from '../utils/audio.js'
import { store, isCloudMode, todayStr, createEmptyProfile, normalizeProfile } from './state.js'
import {
  SESSION_KEY,
  getLocalAccounts,
  saveLocalAccounts,
  ensureAccountChildren,
  syncChildrenListFromLocal,
  scheduleAutoFlush,
  clearAutoFlushTimer,
  saveProfile,
  syncNow,
  loadRemoteCurriculum,
  checkContentSync,
} from './sync.js'

let authEpoch = 0

function completeLogin(username, mode, token, cloudState = null, cloudChildId = null, cloudChildren = [], { cloudLoadFailed = false } = {}) {
  const accounts = getLocalAccounts()
  if (!accounts[username]) {
    accounts[username] = { password: '', profile: createEmptyProfile(username) }
  }
  const acc = ensureAccountChildren(accounts[username], username)
  saveLocalAccounts(accounts)

  store.session = { username, mode, token }
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(store.session))
  } catch {}

  const activeLocal = acc.children[acc.activeChildId] || acc.profile
  const base = createEmptyProfile(username)
  const source = mode === 'pocketbase' && cloudState ? { ...cloudState, childId: cloudChildId || cloudState.childId } : activeLocal
  store.profile = normalizeProfile(base, source)
  if (mode === 'pocketbase' && cloudChildId) store.profile.childId = cloudChildId

  const cid = store.profile.childId || acc.activeChildId || 'default'
  acc.activeChildId = cid
  acc.children[cid] = JSON.parse(JSON.stringify(store.profile))
  delete acc.profile
  saveLocalAccounts(accounts)

  if (mode === 'pocketbase' && cloudChildren.length) {
    store.childrenList = cloudChildren.map((c) => ({
      id: c.id,
      nickname: c.nickname,
      avatar: c.avatar || '🦁',
      gradeTerm: c.gradeTerm || 'g1_s1',
      stars: c.stars ?? 0,
    }))
  } else {
    syncChildrenListFromLocal(acc)
  }

  if (store.profile.lastDate !== todayStr()) {
    store.profile.lastDate = todayStr()
    store.profile.dailyTasks = { math: 0, chinese: 0, english: 0 }
    saveProfile(false)
  }

  if (mode === 'pocketbase' && !cloudState && !cloudLoadFailed) {
    store.pendingSync = pb.enqueueSnapshot(store.profile)
    scheduleAutoFlush()
  } else {
    store.pendingSync = mode === 'pocketbase' ? pb.readQueue().length : 0
    if (store.pendingSync > 0) scheduleAutoFlush()
  }
}

export async function submitAuth(mode, usernameRaw, passwordRaw, pbUrlRaw) {
  const username = (usernameRaw || '').trim()
  const password = (passwordRaw || '').trim()
  if (!username || password.length < 4) return { ok: false, error: '请输入账号，且密码不少于 4 位' }

  const url = pb.setServerUrl(pbUrlRaw)
  store.pbUrl = url

  if (url) {
    const epoch = ++authEpoch
    try {
      if (mode === 'register') await pb.registerAccount(username, password)
      await pb.loginAccount(username, password)
    } catch (e) {
      if (epoch !== authEpoch) return { ok: false, error: '登录已取消' }
      pb.logoutCloud()
      return { ok: false, error: `云端连接失败(${pb.describePbError(e, { isAuthAction: true })})，可清空服务器地址用本地模式` }
    }
    if (epoch !== authEpoch) return { ok: false, error: '登录已取消' }
    let cloudState = null
    let cloudChildId = null
    let cloudChildren = []
    let cloudLoadFailed = false
    try {
      const res = await pb.loadChildState()
      if (epoch !== authEpoch) return { ok: false, error: '登录已取消' }
      cloudState = res.state
      cloudChildId = res.childId
      cloudChildren = res.children || []
    } catch {
      if (epoch !== authEpoch) return { ok: false, error: '登录已取消' }
      cloudLoadFailed = true
    }
    completeLogin(username, 'pocketbase', pb.getPb().authStore.token || '', cloudState, cloudChildId, cloudChildren, { cloudLoadFailed })
    return { ok: true }
  }

  const accounts = getLocalAccounts()
  if (mode === 'register') {
    if (accounts[username]) return { ok: false, error: '该账号已存在，请直接登录' }
    const hashed = await hashLocalPassword(password)
    accounts[username] = { password: hashed, profile: createEmptyProfile(username) }
    saveLocalAccounts(accounts)
    completeLogin(username, 'local', null)
    return { ok: true }
  }
  if (!accounts[username]) {
    return { ok: false, error: '账号或密码错误（可点新用户注册或一键游客体验）' }
  }
  const pwdCheck = await verifyLocalPassword(accounts[username].password, password)
  if (!pwdCheck.ok) {
    return { ok: false, error: '账号或密码错误（可点新用户注册或一键游客体验）' }
  }
  if (pwdCheck.needsUpgrade) {
    accounts[username].password = await hashLocalPassword(password)
    saveLocalAccounts(accounts)
  }
  completeLogin(username, 'local', null)
  return { ok: true }
}

export function guestLogin() {
  const accounts = getLocalAccounts()
  if (!accounts.guest_demo) {
    accounts.guest_demo = { password: '', profile: createEmptyProfile('guest_demo') }
    saveLocalAccounts(accounts)
  }
  completeLogin('guest_demo', 'local', null)
}

export async function switchChildProfile(childId) {
  if (!store.session || !childId || store.profile?.childId === childId) return true
  const epoch = ++authEpoch
  stopSpeaking()
  saveProfile(isCloudMode.value)
  if (isCloudMode.value) {
    await syncNow(true)
    if (epoch !== authEpoch) return false
    try {
      const res = await pb.loadChildState(childId)
      if (epoch !== authEpoch) return false
      if (!res.state) return false
      const base = createEmptyProfile(store.session.username)
      store.profile = normalizeProfile(base, { ...res.state, childId: res.childId })
      store.childrenList = (res.children || []).map((c) => ({
        id: c.id,
        nickname: c.nickname,
        avatar: c.avatar || '🦁',
        gradeTerm: c.gradeTerm || 'g1_s1',
        stars: c.stars ?? 0,
      }))
      saveProfile(false, { bumpVersion: false })
      showToast(`👋 已切换到「${store.profile.nickname}」`)
      return true
    } catch (e) {
      if (epoch !== authEpoch) return false
      showToast(`切换失败：${pb.describePbError(e)}`)
      return false
    }
  }
  const accounts = getLocalAccounts()
  const acc = accounts[store.session.username]
  if (!acc) return false
  ensureAccountChildren(acc, store.session.username)
  const target = acc.children[childId]
  if (!target) return false
  acc.activeChildId = childId
  delete acc.profile
  saveLocalAccounts(accounts)
  store.profile = normalizeProfile(createEmptyProfile(store.session.username), target)
  syncChildrenListFromLocal(acc)
  showToast(`👋 已切换到「${store.profile.nickname}」`)
  return true
}

export async function addChildProfile({ nickname, avatar = '🐰', gradeTerm = 'g1_s1' }) {
  if (!store.session) return false
  const cleanName = (nickname || '').trim() || `小朋友${store.childrenList.length + 1}`
  saveProfile(isCloudMode.value)
  const localId = `child_${Date.now().toString(36)}`
  const newProf = createEmptyProfile(store.session.username, {
    childId: localId,
    nickname: cleanName,
    avatar,
    gradeTerm,
  })
  newProf.onboarded = true
  if (store.profile?.shopItems) newProf.shopItems = JSON.parse(JSON.stringify(store.profile.shopItems))
  if (store.profile?.customCurriculum) newProf.customCurriculum = JSON.parse(JSON.stringify(store.profile.customCurriculum))

  if (isCloudMode.value) {
    const epoch = ++authEpoch
    try {
      const created = await pb.createChild(newProf)
      if (epoch !== authEpoch) return false
      newProf.childId = created.id
      store.profile = normalizeProfile(createEmptyProfile(store.session.username), newProf)
      const list = await pb.listChildren()
      if (epoch !== authEpoch) return false
      store.childrenList = list.map((c) => ({
        id: c.id,
        nickname: c.nickname,
        avatar: c.avatar || '🦁',
        gradeTerm: c.gradeTerm || 'g1_s1',
        stars: c.stars ?? 0,
      }))
      saveProfile(false, { bumpVersion: false })
      showToast(`🎉 已添加并切换到「${cleanName}」`)
      return true
    } catch (e) {
      if (epoch !== authEpoch) return false
      showToast(`添加孩子失败：${pb.describePbError(e)}`)
      return false
    }
  }

  const accounts = getLocalAccounts()
  const acc = ensureAccountChildren(accounts[store.session.username], store.session.username)
  acc.children[localId] = JSON.parse(JSON.stringify(newProf))
  acc.activeChildId = localId
  delete acc.profile
  saveLocalAccounts(accounts)
  store.profile = normalizeProfile(createEmptyProfile(store.session.username), newProf)
  syncChildrenListFromLocal(acc)
  showToast(`🎉 已添加并切换到「${cleanName}」`)
  return true
}

export function completeOnboarding(nickname, term) {
  if (!store.profile) return
  store.profile.nickname = (nickname || '').trim() || '乐乐'
  store.profile.gradeTerm = term || 'g1_s1'
  store.profile.onboarded = true
  saveProfile()
}

export function handleLogout() {
  authEpoch++
  stopSpeaking()
  clearAutoFlushTimer()
  if (store.session?.mode === 'pocketbase') {
    pb.logoutCloud()
    pb.clearQueue()
  }
  try {
    localStorage.removeItem(SESSION_KEY)
  } catch {}
  store.session = null
  store.profile = null
  store.childrenList = []
  store.pendingSync = 0
  ui.busyQuiz = false
}

export async function initStore() {
  if (store.booted) return
  loadRemoteCurriculum().catch(() => {})
  const autoSync = () => {
    if (store.online && store.session) checkContentSync({ silent: true })
  }
  window.addEventListener('online', () => {
    store.online = true
    if (store.pendingSync > 0) syncNow(true)
    autoSync()
  })
  window.addEventListener('offline', () => {
    store.online = false
  })
  setInterval(autoSync, 5 * 60 * 1000)
  window.addEventListener('focus', autoSync)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') autoSync()
  })
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null')
    if (s && s.username) {
      if (s.mode === 'pocketbase') {
        pb.setServerUrl(store.pbUrl)
        if (pb.isCloudAuthed()) {
          const epoch = authEpoch
          let cloudState = null
          let cloudChildId = null
          let cloudChildren = []
          let cloudLoadFailed = false
          try {
            const res = await pb.loadChildState()
            if (epoch !== authEpoch) { store.booted = true; return }
            cloudState = res.state
            cloudChildId = res.childId
            cloudChildren = res.children || []
          } catch {
            if (epoch !== authEpoch) { store.booted = true; return }
            cloudLoadFailed = true
          }
          completeLogin(s.username, 'pocketbase', '', cloudState, cloudChildId, cloudChildren, { cloudLoadFailed })
        } else {
          localStorage.removeItem(SESSION_KEY)
        }
      } else {
        completeLogin(s.username, 'local', null)
      }
    }
  } catch {}
  store.pendingSync = isCloudMode.value ? pb.readQueue().length : 0
  store.booted = true
}
