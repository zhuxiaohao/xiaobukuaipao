<template>
  <section class="space-y-5">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <div class="text-xs font-extrabold tracking-widest text-amber-700/70">资源与数据</div>
        <h2 class="text-xl sm:text-2xl font-extrabold text-stone-800 mt-0.5">📝 试卷管理（模拟卷）</h2>
        <p class="text-xs text-stone-500 mt-1">管理学生端展示的学科模拟卷，支持按学科/学期筛选、置顶发布与 JSON 批量导入</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          class="admin-touch-btn min-h-[44px] px-4 py-2 rounded-xl bg-white border border-stone-300 text-stone-700 text-xs font-extrabold"
          @click="loadPapers"
        >
          🔄 刷新
        </button>
        <button
          type="button"
          class="admin-touch-btn min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 text-white text-xs font-extrabold shadow-xs"
          @click="importOpen = true"
        >
          📥 JSON 批量导入
        </button>
      </div>
    </div>

    <!-- 统计卡片 -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <div class="bg-white border border-stone-200 rounded-2xl p-4">
        <div class="text-xs font-bold text-stone-400">总试卷数</div>
        <div class="text-2xl font-extrabold text-stone-800 mt-1">{{ stats.total }}</div>
      </div>
      <div class="bg-white border border-emerald-200 rounded-2xl p-4">
        <div class="text-xs font-bold text-emerald-600">已发布</div>
        <div class="text-2xl font-extrabold text-emerald-700 mt-1">{{ stats.published }}</div>
      </div>
      <div class="bg-white border border-amber-200 rounded-2xl p-4">
        <div class="text-xs font-bold text-amber-600">数学 / 语文</div>
        <div class="text-2xl font-extrabold text-amber-700 mt-1">{{ stats.bySubject.math }} / {{ stats.bySubject.chinese }}</div>
      </div>
      <div class="bg-white border border-violet-200 rounded-2xl p-4">
        <div class="text-xs font-bold text-violet-600">英语模拟卷</div>
        <div class="text-2xl font-extrabold text-violet-700 mt-1">{{ stats.bySubject.english }}</div>
      </div>
    </div>

    <!-- 筛选条 -->
    <div class="bg-white border border-stone-200 rounded-2xl p-3 flex flex-wrap items-center gap-2.5">
      <select v-model="filterSubject" class="min-h-[44px] border border-stone-200 rounded-xl px-3 text-xs font-bold bg-stone-50" @change="loadPapers">
        <option value="">全部学科</option>
        <option value="math">🧮 数学</option>
        <option value="chinese">📖 语文</option>
        <option value="english">🔤 英语</option>
      </select>
      <select v-model="filterTerm" class="min-h-[44px] border border-stone-200 rounded-xl px-3 text-xs font-bold bg-stone-50" @change="loadPapers">
        <option value="">全部学段</option>
        <option v-for="t in TERMS" :key="t.id" :value="t.id">{{ t.label }}</option>
      </select>
      <select v-model="filterStatus" class="min-h-[44px] border border-stone-200 rounded-xl px-3 text-xs font-bold bg-stone-50" @change="loadPapers">
        <option value="">全部状态</option>
        <option value="published">已发布</option>
        <option value="draft">草稿</option>
      </select>
      <span class="text-xs text-stone-400 font-bold ml-auto">数据版本 rev.{{ revision }}</span>
    </div>

    <!-- 试卷列表 -->
    <div v-if="loading" class="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-stone-400 font-bold">
      加载中...
    </div>
    <div v-else-if="loadError" class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-start justify-between gap-3">
      <span>⚠️ {{ loadError }}</span>
      <button type="button" class="text-xs font-bold underline shrink-0" @click="loadPapers">重试</button>
    </div>
    <div v-else-if="!papers.length" class="bg-white border-2 border-dashed border-stone-200 rounded-2xl p-10 text-center space-y-2">
      <div class="text-3xl">📭</div>
      <div class="text-sm font-bold text-stone-500">当前筛选条件下暂无模拟卷</div>
      <div class="text-xs text-stone-400">可点击右上角「JSON 批量导入」添加模拟卷</div>
    </div>
    <div v-else class="space-y-2.5">
      <div
        v-for="p in papers"
        :key="p.id"
        class="bg-white border rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
        :class="p.pinned ? 'border-amber-400 bg-amber-50/20' : 'border-stone-200'"
      >
        <div class="min-w-0 flex-1 space-y-1">
          <div class="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold">
            <span v-if="p.pinned" class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">📌 置顶</span>
            <span class="px-2 py-0.5 rounded-full bg-stone-100 text-stone-700">{{ subjectLabel(p.subject) }}</span>
            <span class="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700">{{ termLabel(p.termId) }}</span>
            <span class="px-2 py-0.5 rounded-full" :class="p.status === 'published' ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-stone-500'">
              {{ p.status === 'published' ? '已发布' : '草稿' }}
            </span>
            <span class="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700">{{ p.difficulty }}</span>
          </div>
          <div class="font-extrabold text-stone-800 text-sm sm:text-base break-words">{{ p.title }}</div>
          <div class="text-xs text-stone-500 font-medium">
            ID: <span class="font-mono">{{ p.id }}</span> · {{ p.questionCount }} 题 / {{ p.totalScore }} 分 · {{ p.source }}
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            class="admin-touch-btn min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-stone-700 text-xs font-extrabold disabled:opacity-50 disabled:cursor-not-allowed"
            :disabled="busyId === p.id"
            @click="toggleField(p, 'pinned')"
          >
            {{ p.pinned ? '取消置顶' : '📌 置顶' }}
          </button>
          <button
            type="button"
            class="admin-touch-btn min-h-[44px] px-3 py-2 rounded-xl border text-xs font-extrabold disabled:opacity-50 disabled:cursor-not-allowed"
            :class="p.status === 'published' ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-emerald-200 bg-emerald-50 text-emerald-700'"
            :disabled="busyId === p.id"
            @click="toggleStatus(p)"
          >
            {{ p.status === 'published' ? '设为草稿' : '发布' }}
          </button>
          <button
            type="button"
            class="admin-touch-btn min-h-[44px] px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-extrabold disabled:opacity-50 disabled:cursor-not-allowed"
            :disabled="busyId === p.id"
            @click="askDelete(p)"
          >
            删除
          </button>
        </div>
      </div>
    </div>

    <PaperImportModal :open="importOpen" @close="importOpen = false" @imported="onImported" />
    <ConfirmDialog
      :open="!!pendingDelete"
      title="确认删除模拟卷"
      :message="pendingDelete ? `确定删除「${pendingDelete.title}」吗？删除后不可恢复。` : ''"
      confirm-text="确认删除"
      :danger="true"
      @confirm="confirmDelete"
      @cancel="pendingDelete = null"
    />
  </section>
</template>

<script setup>
import { inject, onMounted, reactive, ref } from 'vue'
import { api } from '../api.js'
import { termShortLabel } from '../utils.js'
import ConfirmDialog from './ConfirmDialog.vue'
import PaperImportModal from './PaperImportModal.vue'

const TERMS = [
  'g1_s1', 'g1_s2', 'g2_s1', 'g2_s2', 'g3_s1', 'g3_s2',
  'g4_s1', 'g4_s2', 'g5_s1', 'g5_s2', 'g6_s1', 'g6_s2',
].map((id) => ({ id, label: termShortLabel(id) }))

const notify = inject('notify', () => {})
const loading = ref(false)
const loadError = ref('')
const importOpen = ref(false)
const busyId = ref('')
const pendingDelete = ref(null)
const filterSubject = ref('')
const filterTerm = ref('')
const filterStatus = ref('')
const revision = ref(0)
const papers = ref([])
const stats = reactive({ total: 0, published: 0, draft: 0, bySubject: { math: 0, chinese: 0, english: 0 } })

function subjectLabel(s) {
  return s === 'math' ? '🧮 数学' : s === 'english' ? '🔤 英语' : '📖 语文'
}
function termLabel(t) {
  return TERMS.find((x) => x.id === t)?.label || t
}

async function loadPapers() {
  loading.value = true
  loadError.value = ''
  try {
    const qs = new URLSearchParams()
    if (filterSubject.value) qs.set('subject', filterSubject.value)
    if (filterTerm.value) qs.set('termId', filterTerm.value)
    if (filterStatus.value) qs.set('status', filterStatus.value)
    const res = await api(`/admin/papers?${qs.toString()}`)
    revision.value = Number(res.revision) || 0
    papers.value = Array.isArray(res.papers) ? res.papers : []
    if (res.stats) {
      stats.total = res.stats.total || 0
      stats.published = res.stats.published || 0
      stats.draft = res.stats.draft || 0
      stats.bySubject = { math: 0, chinese: 0, english: 0, ...(res.stats.bySubject || {}) }
    }
  } catch (err) {
    loadError.value = err?.message || '加载试卷失败'
    notify(loadError.value, 'error')
  } finally {
    loading.value = false
  }
}

async function toggleField(p, key) {
  if (busyId.value === p.id) return
  busyId.value = p.id
  try {
    await api(`/admin/papers/${encodeURIComponent(p.id)}`, {
      method: 'PUT',
      body: { ...p, [key]: !p[key] },
    })
    notify(!p[key] ? '已置顶推荐' : '已取消置顶')
    await loadPapers()
  } catch (err) {
    notify(err?.message || '更新失败', 'error')
  } finally {
    busyId.value = ''
  }
}

async function toggleStatus(p) {
  if (busyId.value === p.id) return
  const next = p.status === 'published' ? 'draft' : 'published'
  busyId.value = p.id
  try {
    await api(`/admin/papers/${encodeURIComponent(p.id)}`, {
      method: 'PUT',
      body: { ...p, status: next },
    })
    notify(next === 'published' ? '已保存并发布，学生端刷新后生效' : '已转为草稿')
    await loadPapers()
  } catch (err) {
    notify(err?.message || '更新失败', 'error')
  } finally {
    busyId.value = ''
  }
}

function askDelete(p) {
  pendingDelete.value = p
}

async function confirmDelete() {
  const p = pendingDelete.value
  if (!p || busyId.value === p.id) return
  pendingDelete.value = null
  busyId.value = p.id
  try {
    await api(`/admin/papers/${encodeURIComponent(p.id)}`, { method: 'DELETE' })
    notify(`已删除「${p.title}」`)
    await loadPapers()
  } catch (err) {
    notify(err?.message || '删除失败', 'error')
  } finally {
    busyId.value = ''
  }
}

function onImported() {
  importOpen.value = false
  loadPapers()
}

onMounted(() => loadPapers())
</script>
