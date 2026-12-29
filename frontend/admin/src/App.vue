<template>
  <!-- 启动 / 加载 -->
  <div v-if="booting" class="min-h-dvh flex flex-col items-center justify-center gap-3 bg-[#F6F1E7] text-stone-500">
    <div class="text-5xl animate-bounce">🦁</div>
    <div class="text-sm font-semibold tracking-wide">正在加载数据后台...</div>
  </div>

  <!-- 登录 -->
  <LoginView v-else-if="!authed" :initial-error="bootError" @success="onLoginSuccess" />

  <!-- 主界面 -->
  <div v-else-if="adminData" class="h-dvh w-full overflow-hidden flex bg-[#F6F1E7] text-[#3F362E]">
    <!-- 抽屉遮罩（平板竖屏与手机） -->
    <div v-if="drawerOpen" aria-hidden="true" class="fixed inset-0 z-40 bg-black/45 lg:hidden" @click="drawerOpen = false"></div>
    <!-- 侧边栏（桌面常驻 / 平板竖屏与手机抽屉） -->
    <aside
      :role="drawerOpen ? 'dialog' : undefined"
      :aria-modal="drawerOpen ? 'true' : undefined"
      :aria-label="drawerOpen ? '导航菜单' : undefined"
      class="flex-col lg:w-60 xl:w-64 shrink-0 bg-[#2C241D] text-[#F5EFE3]"
      :class="drawerOpen ? 'fixed inset-y-0 left-0 z-50 w-64 flex shadow-2xl' : 'hidden lg:flex'"
    >
      <div class="px-5 pt-6 pb-5 border-b border-white/10">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="w-10 h-10 rounded-2xl bg-linear-to-br from-amber-400 to-orange-500 flex items-center justify-center text-2xl shadow-lg shadow-black/20 shrink-0">🦁</span>
            <div class="min-w-0">
              <div class="text-[15px] font-extrabold tracking-tight leading-tight">小步成长乐园</div>
              <div class="text-[11px] text-amber-100/75 font-semibold mt-0.5">题库数据管理控制台</div>
            </div>
          </div>
          <button
            type="button"
            aria-label="关闭导航菜单"
            class="lg:hidden admin-touch-btn inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white/10 text-amber-50 text-lg shrink-0"
            @click="drawerOpen = false"
          >
            ×
          </button>
        </div>
      </div>

      <nav class="flex-1 overflow-y-auto no-scrollbar px-3 py-4 space-y-5">
        <div>
          <div class="px-2 mb-1.5 text-[10px] font-extrabold tracking-[0.16em] text-amber-100/70">总览</div>
          <button type="button" class="side-item" :class="activeView === 'overview' ? 'side-item-active' : ''" @click="activeView = 'overview'; drawerOpen = false">
            <span class="text-base w-5 text-center">📊</span>
            <span class="font-bold">数据总览</span>
          </button>
        </div>

        <div>
          <div class="px-2 mb-1.5 text-[10px] font-extrabold tracking-[0.16em] text-amber-100/70">学段题库</div>
          <div class="space-y-1">
            <button
              v-for="t in navTerms"
              :key="t.id"
              type="button"
              class="side-item !items-start"
              :class="activeView === `term:${t.id}` ? 'side-item-active' : ''"
              @click="activeView = `term:${t.id}`; drawerOpen = false"
            >
              <span class="mt-0.5 w-8 h-8 shrink-0 rounded-xl bg-white/10 flex items-center justify-center text-base">{{ t.emoji }}</span>
              <span class="flex-1 min-w-0 text-left">
                <span class="flex items-center gap-1.5">
                  <span class="font-bold truncate">{{ t.label }}</span>
                  <span v-if="t.dirty" class="w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0" title="有未保存的修改"></span>
                </span>
                <span class="block text-[11px] font-medium text-amber-100/75 mt-0.5 truncate">{{ t.stats.chars }} 字 · {{ t.stats.poems }} 诗 · {{ t.stats.words }} 词</span>
              </span>
            </button>
          </div>
        </div>

        <div>
          <div class="px-2 mb-1.5 text-[10px] font-extrabold tracking-[0.16em] text-amber-100/70">资源与数据</div>
          <div class="space-y-1">
            <button type="button" class="side-item" :class="activeView === 'pipeline' ? 'side-item-active' : ''" @click="activeView = 'pipeline'; drawerOpen = false">
              <span class="text-base w-5 text-center">🛠️</span>
              <span class="font-bold">内容流水线</span>
            </button>
            <button type="button" class="side-item" :class="activeView === 'explore' ? 'side-item-active' : ''" @click="activeView = 'explore'; drawerOpen = false">
              <span class="text-base w-5 text-center">🧭</span>
              <span class="font-bold">探索馆内容</span>
            </button>
            <button type="button" class="side-item" :class="activeView === 'papers' ? 'side-item-active' : ''" @click="activeView = 'papers'; drawerOpen = false">
              <span class="text-base w-5 text-center">📝</span>
              <span class="font-bold">试卷管理</span>
            </button>
            <button type="button" class="side-item" :class="activeView === 'audio' ? 'side-item-active' : ''" @click="activeView = 'audio'; drawerOpen = false">
              <span class="text-base w-5 text-center">🔊</span>
              <span class="font-bold">音频中心</span>
            </button>
            <button type="button" class="side-item" :class="activeView === 'data' ? 'side-item-active' : ''" @click="activeView = 'data'; drawerOpen = false">
              <span class="text-base w-5 text-center">🗂️</span>
              <span class="font-bold">导入导出与日志</span>
            </button>
          </div>
        </div>
      </nav>

      <div class="px-4 py-4 border-t border-white/10 space-y-2.5">
        <div class="rounded-xl bg-white/5 px-3 py-2.5 text-[11px] leading-relaxed text-amber-100/60">
          <div class="flex items-center justify-between">
            <span>版本 rev.{{ adminData.revision }}</span>
            <span class="inline-flex items-center gap-1 text-emerald-300/80"><span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>已发布</span>
          </div>
          <div class="mt-0.5">更新于 {{ fmtDateTime(adminData.updatedAt) }}</div>
          <div v-if="passwordIsDefault" class="mt-1.5 text-amber-300/80">⚠️ 正在使用默认弱密码，请尽快修改</div>
        </div>
        <div class="flex items-center gap-1.5">
          <a
            href="/"
            target="_blank"
            rel="noopener"
            class="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-white/10 hover:bg-white/15 px-2.5 py-2 text-xs font-bold text-amber-50 transition"
          >
            ↗ 学生端
          </a>
          <button
            type="button"
            class="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-white/5 hover:bg-rose-500/20 hover:text-rose-200 px-2.5 py-2 text-xs font-bold text-amber-100/70 transition"
            @click="logout"
          >
            🚪 退出登录
          </button>
        </div>
      </div>
    </aside>

    <div class="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
      <!-- 移动端与平板竖屏顶栏 -->
      <header class="lg:hidden min-h-[52px] flex items-center gap-2.5 px-3 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-2 bg-[#2C241D] text-amber-50 shrink-0">
        <button
          type="button"
          aria-label="打开导航菜单"
          class="admin-touch-btn inline-flex items-center justify-center w-11 h-11 rounded-xl bg-white/10 hover:bg-white/15 text-lg font-bold text-amber-50 shrink-0"
          @click="drawerOpen = true"
        >
          ☰
        </button>
        <span class="w-8 h-8 rounded-xl bg-linear-to-br from-amber-400 to-orange-500 flex items-center justify-center text-lg shrink-0">🦁</span>
        <select
          :value="activeView"
          aria-label="切换页面"
          class="flex-1 min-w-0 min-h-[40px] rounded-lg bg-white/10 border border-white/15 px-2 py-1.5 text-sm font-bold text-amber-50 outline-none"
          @change="activeView = $event.target.value"
        >
          <option value="overview" class="text-stone-800">📊 数据总览</option>
          <option v-for="t in navTerms" :key="t.id" :value="`term:${t.id}`" class="text-stone-800">{{ t.emoji }} {{ t.label }}{{ t.dirty ? '（未保存）' : '' }}</option>
          <option value="pipeline" class="text-stone-800">🛠️ 内容流水线</option>
          <option value="explore" class="text-stone-800">🧭 探索馆内容</option>
          <option value="papers" class="text-stone-800">📝 试卷管理</option>
          <option value="audio" class="text-stone-800">🔊 音频中心</option>
          <option value="data" class="text-stone-800">🗂️ 导入导出与日志</option>
        </select>
        <a href="/" target="_blank" rel="noopener" class="compact-icon-btn admin-touch-btn min-w-[40px] min-h-[40px]" title="打开学生端" aria-label="打开学生端">↗</a>
        <button type="button" class="compact-icon-btn admin-touch-btn min-w-[40px] min-h-[40px]" title="退出登录" aria-label="退出登录" @click="logout">🚪</button>
      </header>

      <main class="@container flex-1 overflow-y-auto">
        <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 lg:py-8">
          <OverviewPanel v-if="activeView === 'overview'" :data="adminData" @navigate="activeView = $event" @created="onExternalChange({ type: 'create', termId: $event })" />

          <TermEditor
            v-else-if="activeTermId && adminData.terms[activeTermId] && drafts[activeTermId]"
            :key="activeTermId"
            :term="adminData.terms[activeTermId]"
            :draft="drafts[activeTermId]"
            :errors="issues[activeTermId] || []"
            :saving="savingId === activeTermId"
            :dirty="!!dirtyMap[activeTermId]"
            @save="saveTerm(activeTermId)"
            @discard="discardDraft(activeTermId)"
            @dismiss-errors="dismissErrors(activeTermId)"
          />

          <PipelinePanel v-else-if="activeView === 'pipeline'" />
          <ExplorePanel v-else-if="activeView === 'explore'" />
          <PapersPanel v-else-if="activeView === 'papers'" />
          <AudioPanel v-else-if="activeView === 'audio'" />
          <DataPanel v-else-if="activeView === 'data'" :data="adminData" @changed="onExternalChange" />
        </div>
      </main>
    </div>

    <!-- Toast -->
    <div class="fixed top-[calc(1rem+env(safe-area-inset-top))] left-3 right-3 sm:left-auto sm:right-4 z-[100] flex flex-col items-stretch sm:items-end gap-2 pointer-events-none">
      <div
        v-for="t in toasts"
        :key="t.id"
        class="toast-in pointer-events-auto rounded-xl text-white text-sm font-semibold px-4 py-2.5 shadow-xl shadow-black/15 flex items-start gap-2 sm:max-w-xs leading-relaxed"
        :class="toastStyle[t.type] || toastStyle.info"
      >
        <span class="shrink-0">{{ toastIcon[t.type] || 'ℹ️' }}</span>
        <span class="break-words">{{ t.message }}</span>
      </div>
    </div>
  </div>

  <!-- 兜底 -->
  <div v-else class="min-h-dvh flex flex-col items-center justify-center gap-3 bg-[#F6F1E7] text-stone-500 px-4 text-center">
    <div class="text-4xl">🦁</div>
    <div class="text-sm font-semibold">后台数据尚未加载，请重新登录</div>
    <button type="button" class="btn-primary" @click="logout">返回登录</button>
  </div>
</template>

<script setup>
import { useAdminDialog } from './composables/useAdminDialog.js'
import { computed, onBeforeUnmount, onMounted, provide, reactive, ref } from 'vue'
import { api, clearToken, getToken } from './api.js'
import { termEmoji, cloneJson, fmtDateTime, toEditorDraft } from './utils.js'
import LoginView from './components/LoginView.vue'
import OverviewPanel from './components/OverviewPanel.vue'
import TermEditor from './components/TermEditor.vue'
import PipelinePanel from './components/PipelinePanel.vue'
import ExplorePanel from './components/ExplorePanel.vue'
import PapersPanel from './components/PapersPanel.vue'
import AudioPanel from './components/AudioPanel.vue'
import DataPanel from './components/DataPanel.vue'

const booting = ref(true)
const authed = ref(false)
const bootError = ref('')
const adminData = ref(null)
const activeView = ref('overview')
const drawerOpen = ref(false)
useAdminDialog(drawerOpen, () => { drawerOpen.value = false })
const savingId = ref('')
const passwordIsDefault = ref(false)

const drafts = reactive({})
const baselines = reactive({})
const issues = reactive({})

// ---- Toast ----
const toasts = ref([])
let toastSeq = 0
const toastStyle = {
  success: 'bg-emerald-600',
  error: 'bg-rose-600',
  warning: 'bg-amber-500',
  info: 'bg-stone-800',
}
const toastIcon = { success: '✅', error: '⛔', warning: '⚠️', info: 'ℹ️' }

function notify(message, type = 'success') {
  const id = ++toastSeq
  toasts.value.push({ id, message, type })
  setTimeout(() => {
    toasts.value = toasts.value.filter((t) => t.id !== id)
  }, 3400)
}
provide('notify', notify)

// ---- 草稿管理 ----
function setDraft(id, term) {
  drafts[id] = toEditorDraft(term)
  baselines[id] = cloneJson(drafts[id])
  delete issues[id]
}

function clearAllDrafts() {
  for (const k of Object.keys(drafts)) delete drafts[k]
  for (const k of Object.keys(baselines)) delete baselines[k]
  for (const k of Object.keys(issues)) delete issues[k]
}

async function fetchCurriculum({ forceDrafts = false } = {}) {
  const data = await api('/admin/curriculum')
  adminData.value = data
  passwordIsDefault.value = !!data.passwordIsDefault
  for (const id of data.order) {
    if (forceDrafts || !drafts[id]) setDraft(id, data.terms[id])
  }
}

const navTerms = computed(() => {
  if (!adminData.value) return []
  return adminData.value.order.map((id) => {
    const t = adminData.value.terms[id]
    return {
      id,
      label: t.label,
      emoji: termEmoji(id),
      stats: t.stats,
      dirty: !!dirtyMap.value[id],
    }
  })
})

const dirtyMap = computed(() => {
  const map = {}
  if (!adminData.value) return map
  for (const id of adminData.value.order) {
    map[id] = JSON.stringify(drafts[id]) !== JSON.stringify(baselines[id])
  }
  return map
})

const activeTermId = computed(() => {
  if (!activeView.value.startsWith('term:')) return ''
  return activeView.value.slice(5)
})

// ---- 生命周期 ----
function resetAuthState(message = '') {
  clearToken()
  authed.value = false
  adminData.value = null
  bootError.value = message
  activeView.value = 'overview'
  passwordIsDefault.value = false
  clearAllDrafts()
}

function onUnauthorized() {
  resetAuthState('登录已过期，请重新登录')
}

const hasUnsavedChanges = computed(() => Object.values(dirtyMap.value).some(Boolean))

function onBeforeUnload(e) {
  if (!hasUnsavedChanges.value) return
  e.preventDefault()
  e.returnValue = ''
}

onMounted(async () => {
  window.addEventListener('xiaobu-admin-unauthorized', onUnauthorized)
  window.addEventListener('beforeunload', onBeforeUnload)
  if (getToken()) {
    try {
      await fetchCurriculum()
      authed.value = true
    } catch (err) {
      if (err.status === 401) {
        bootError.value = '登录已过期，请重新登录'
      } else {
        bootError.value = err.message || '加载后台数据失败'
      }
      authed.value = false
    }
  }
  booting.value = false
})

onBeforeUnmount(() => {
  window.removeEventListener('xiaobu-admin-unauthorized', onUnauthorized)
  window.removeEventListener('beforeunload', onBeforeUnload)
})

async function onLoginSuccess({ passwordIsDefault: isDefault } = {}) {
  booting.value = true
  bootError.value = ''
  try {
    await fetchCurriculum({ forceDrafts: true })
    passwordIsDefault.value = isDefault ?? passwordIsDefault.value
    authed.value = true
  } catch (err) {
    bootError.value = err.message || '登录成功，但加载题库失败，请重试'
    authed.value = false
  } finally {
    booting.value = false
  }
}

async function logout() {
  try {
    await api('/admin/logout', { method: 'POST' })
  } catch {}
  resetAuthState('')
}

// ---- 保存 / 放弃 ----
async function saveTerm(id) {
  if (!id || savingId.value) return
  savingId.value = id
  delete issues[id]
  try {
    const res = await api(`/admin/terms/${id}`, { method: 'PUT', body: { term: drafts[id] } })
    const term = res.term
    adminData.value = {
      ...adminData.value,
      revision: res.revision,
      updatedAt: res.updatedAt,
      terms: { ...adminData.value.terms, [id]: term },
    }
    setDraft(id, term)
    notify(res.message || '已保存并发布，学生端刷新后生效', 'success')
  } catch (err) {
    if (err.status === 422) {
      issues[id] = err.data?.errors?.length ? err.data.errors : [err.message]
      notify(err.message || '校验未通过，请修正后重试', 'error')
    } else if (err.status !== 401) {
      issues[id] = [err.message || '保存失败']
      notify(err.message || '保存失败', 'error')
    }
  } finally {
    savingId.value = ''
  }
}

function discardDraft(id) {
  const base = baselines[id]
  if (base) drafts[id] = cloneJson(base)
  delete issues[id]
  notify('已放弃未保存的修改', 'info')
}

function dismissErrors(id) {
  delete issues[id]
}

async function onExternalChange() {
  clearAllDrafts()
  try {
    await fetchCurriculum({ forceDrafts: true })
  } catch (err) {
    if (err.status !== 401) notify(err.message || '刷新题库数据失败', 'error')
  }
}
</script>

<style scoped>
.side-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  border-radius: 0.75rem;
  padding: 0.55rem 0.65rem;
  font-size: 0.875rem;
  color: rgba(245, 239, 227, 0.68);
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
  text-align: left;
}
.side-item:hover {
  background: rgba(255, 255, 255, 0.07);
  color: #fff7eb;
}
.side-item-active {
  background: linear-gradient(90deg, rgba(245, 158, 11, 0.28), rgba(234, 88, 12, 0.14));
  color: #fff7eb;
  box-shadow: inset 2px 0 0 #f59e0b;
}
.compact-icon-btn {
  min-width: 40px;
  min-height: 40px;
  width: 2.5rem;
  height: 2.5rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 0.5rem;
  background: rgba(255, 255, 255, 0.1);
  font-size: 0.9rem;
  flex-shrink: 0;
}
</style>
