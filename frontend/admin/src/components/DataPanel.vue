<template>
  <div class="space-y-5">
    <section>
      <div class="text-xs font-semibold text-stone-400 mb-1.5">数据安全</div>
      <h1 class="text-2xl font-extrabold tracking-tight text-stone-800 flex items-center gap-2">🗂️ 数据备份与日志</h1>
      <p class="mt-1.5 text-sm text-stone-500 leading-relaxed">
        导出完整题库 JSON 做备份或迁移；也可导入已有题库覆盖当前数据。所有保存、导入与恢复操作都会记录在审计日志中。
      </p>
      <p class="mt-1 text-xs text-stone-400">
        当前数据：<span class="font-mono bg-white border border-[#EDE3D3] rounded px-1.5 py-0.5">题库主数据（JSON）</span>
        <span class="mx-1">·</span>rev.{{ data.revision }} · 更新于 {{ fmtDateTime(data.updatedAt) }}
      </p>
    </section>

    <div class="grid gap-4 lg:grid-cols-2">
      <!-- 导出 -->
      <section class="card p-5 flex flex-col gap-3">
        <div class="flex items-start gap-3">
          <span class="w-11 h-11 rounded-2xl bg-sky-50 flex items-center justify-center text-2xl shrink-0">📦</span>
          <div>
            <h2 class="text-base font-extrabold text-stone-800">导出题库 JSON</h2>
            <p class="text-sm text-stone-500 leading-relaxed mt-0.5">包含全部 {{ data.order.length }} 个学段的语文单元、古诗、英语单元、自然拼读、拼音题与版本号。</p>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" class="btn-primary" :disabled="exporting" @click="doExport">
            <span v-if="exporting" class="inline-block w-3.5 h-3.5 rounded-full border-2 border-white/40 border-t-white animate-spin"></span>
            {{ exporting ? '正在导出...' : '⬇️ 下载题库备份 JSON' }}
          </button>
        </div>
        <div class="text-xs text-stone-400 leading-relaxed">
          可用于迁移部署环境、留档或手工编辑后再导入。导出文件格式为 <span class="font-mono">xiaobu-curriculum</span>。
        </div>
      </section>

      <!-- 导入 -->
      <section class="card p-5 flex flex-col gap-3">
        <div class="flex items-start gap-3">
          <span class="w-11 h-11 rounded-2xl bg-violet-50 flex items-center justify-center text-2xl shrink-0">📥</span>
          <div>
            <h2 class="text-base font-extrabold text-stone-800">导入题库 JSON</h2>
            <p class="text-sm text-stone-500 leading-relaxed mt-0.5">选择之前导出的备份文件，经服务端完整校验后覆盖当前全部学段。</p>
          </div>
        </div>

        <input ref="fileInput" type="file" accept=".json,application/json" class="hidden" @change="onFileChange" />
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" class="btn-ghost" :disabled="importBusy" @click="chooseFile">📄 选择 JSON 文件...</button>
          <span class="text-xs text-stone-400">与「导出」格式一致的文件可直接回导</span>
        </div>

        <div v-if="pendingImport" class="rounded-xl border border-violet-200 bg-violet-50/60 p-3 text-sm">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="font-bold text-stone-700 truncate min-w-0">📎 {{ pendingImport.fileName }}</div>
            <button type="button" class="text-xs font-bold text-stone-400 hover:text-rose-600" :disabled="importBusy" @click="pendingImport = null">移除</button>
          </div>
          <div class="mt-2 space-y-1">
            <div v-for="row in pendingImport.summary" :key="row.id" class="flex items-center justify-between gap-2 text-xs">
              <span class="font-semibold text-stone-600">{{ row.label }}</span>
              <span v-if="row.missing" class="text-rose-500 font-bold">缺少该学段</span>
              <span v-else class="text-stone-500">{{ row.chars }} 字 · {{ row.poems }} 诗 · {{ row.words }} 词 · {{ row.phonics }} 拼读</span>
            </div>
          </div>
          <div v-if="importErrors.length" class="mt-2.5 rounded-lg bg-rose-50 border border-rose-200 p-2.5">
            <div class="text-xs font-extrabold text-rose-700 mb-1">⚠️ 导入校验未通过（当前数据未改动）：</div>
            <ul class="text-[12px] text-rose-700 leading-relaxed space-y-0.5 max-h-32 overflow-y-auto thin-scroll">
              <li v-for="(msg, i) in importErrors" :key="i">• {{ msg }}</li>
            </ul>
          </div>
          <div class="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" class="btn-primary admin-touch-btn !py-2 !text-xs" :disabled="importBusy" @click="confirmImport">
              <span v-if="importBusy" class="inline-block w-3 h-3 rounded-full border-2 border-white/40 border-t-white animate-spin"></span>
              {{ importBusy ? '导入中...' : '确认导入并覆盖' }}
            </button>
            <button type="button" class="btn-ghost admin-touch-btn !py-2 !text-xs" :disabled="importBusy" @click="pendingImport = null">取消</button>
            <span class="text-[11px] text-stone-400">导入覆盖后立即发布，学生端刷新生效</span>
          </div>
        </div>
      </section>
    </div>

    <!-- 历史版本快照 -->
    <section class="card overflow-hidden">
      <div class="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-[#F0E7D8]">
        <div class="min-w-0">
          <h2 class="text-base font-extrabold text-stone-800 flex items-center gap-1.5">⏪ 历史版本快照</h2>
          <p class="text-xs text-stone-400 mt-0.5">每次保存/导入/回滚自动归档旧版，最多保留最近 10 个快照</p>
        </div>
        <button type="button" class="btn-ghost admin-touch-btn !py-2 !text-xs" :disabled="loadingSnapshots" @click="loadSnapshots()">
          <span v-if="loadingSnapshots" class="inline-block w-3 h-3 rounded-full border-2 border-stone-300 border-t-orange-500 animate-spin"></span>
          刷新
        </button>
      </div>
      <div v-if="snapshotsError" class="m-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-start justify-between gap-3">
        <span>⚠️ {{ snapshotsError }}</span>
        <button type="button" class="text-xs font-bold underline shrink-0" @click="loadSnapshots()">重试</button>
      </div>
      <div v-else-if="snapshots.length" class="max-h-72 overflow-y-auto thin-scroll divide-y divide-[#F4EDE0]">
        <div v-for="snap in snapshots" :key="snap.filename" class="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
          <div class="min-w-0">
            <div class="font-bold text-stone-700 font-mono text-xs truncate">rev.{{ snap.revision }} · {{ snap.filename }}</div>
            <div class="text-[11px] text-stone-400 mt-0.5">{{ fmtDateTime(snap.savedAt) }} · {{ (snap.sizeBytes / 1024).toFixed(1) }} KB</div>
          </div>
          <button
            type="button"
            class="btn-ghost !py-1 !px-2.5 !text-xs shrink-0 touch-hit-expand"
            :disabled="!!restoringSnap"
            @click="restoreSnapshot(snap)"
          >
            <span v-if="restoringSnap === snap.filename" class="inline-block w-3 h-3 rounded-full border-2 border-stone-300 border-t-orange-500 animate-spin"></span>
            {{ restoringSnap === snap.filename ? '回滚中...' : '回滚至此版本' }}
          </button>
        </div>
      </div>
      <div v-else class="px-5 py-8 text-center text-sm text-stone-400">{{ loadingSnapshots ? '加载中...' : '暂无历史快照（保存题库后自动生成）' }}</div>
    </section>

    <!-- 恢复初始版本 -->
    <section class="card p-5">
      <div class="flex items-start gap-3">
        <span class="w-11 h-11 rounded-2xl bg-amber-50 flex items-center justify-center text-2xl shrink-0">↩️</span>
        <div class="min-w-0 flex-1">
          <h2 class="text-base font-extrabold text-stone-800">恢复内置初始版本</h2>
          <p class="text-sm text-stone-500 leading-relaxed mt-0.5">
            从内置初始版本恢复数据（统编版语文写字表 + 人教新起点英语 + 古诗 + 拼读）。可用于误操作后回滚。
          </p>
          <div class="mt-3 flex flex-wrap items-center gap-2">
            <button
              v-for="id in data.order"
              :key="id"
              type="button"
              class="btn-ghost !py-1.5 !text-xs touch-hit-expand"
              :disabled="!!resetting"
              @click="resetTerm(id)"
            >
              <span v-if="resetting === id" class="inline-block w-3 h-3 rounded-full border-2 border-stone-300 border-t-orange-500 animate-spin"></span>
              恢复 {{ data.terms[id].label }}
            </button>
            <button type="button" class="btn-danger admin-touch-btn !py-2 !text-xs" :disabled="!!resetting" @click="resetTerm(null)">
              <span v-if="resetting === 'all'" class="inline-block w-3 h-3 rounded-full border-2 border-rose-300 border-t-rose-600 animate-spin"></span>
              ⚠️ 全部恢复初始版本
            </button>
          </div>
          <p class="mt-2 text-[11px] text-stone-400">恢复操作会覆盖当前对应学段的全部修改，且无法撤销，请谨慎操作（建议先导出备份）。</p>
        </div>
      </div>
    </section>

    <!-- 审计日志 -->
    <section class="card overflow-hidden">
      <div class="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-[#F0E7D8]">
        <div class="min-w-0">
          <h2 class="text-base font-extrabold text-stone-800 flex items-center gap-1.5">🕒 操作日志</h2>
          <p class="text-xs text-stone-400 mt-0.5">最近 {{ audit.length }} 条记录 · 自动归档</p>
        </div>
        <button type="button" class="btn-ghost admin-touch-btn !py-2 !text-xs" :disabled="loadingAudit" @click="loadAudit()">
          <span v-if="loadingAudit" class="inline-block w-3 h-3 rounded-full border-2 border-stone-300 border-t-orange-500 animate-spin"></span>
          刷新
        </button>
      </div>
      <div v-if="auditError" class="m-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-start justify-between gap-3">
        <span>⚠️ {{ auditError }}</span>
        <button type="button" class="text-xs font-bold underline shrink-0" @click="loadAudit()">重试</button>
      </div>
      <div v-else-if="audit.length" class="max-h-[26rem] overflow-y-auto thin-scroll divide-y divide-[#F4EDE0]">
        <div v-for="(item, i) in audit" :key="i" class="flex flex-wrap sm:flex-nowrap items-start gap-2.5 px-5 py-3 text-sm">
          <span class="w-28 shrink-0 text-[11px] font-mono text-stone-400 pt-0.5">{{ fmtDateTime(item.time) }}</span>
          <span
            class="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold inline-flex items-center gap-1"
            :class="AUDIT_ACTION[item.action]?.cls || 'bg-stone-100 text-stone-600'"
          >
            {{ AUDIT_ACTION[item.action]?.emoji || '•' }} {{ AUDIT_ACTION[item.action]?.label || item.action }}
          </span>
          <span class="text-stone-600 leading-relaxed break-words min-w-0">{{ item.summary || '—' }}</span>
        </div>
      </div>
      <div v-else class="px-5 py-10 text-center text-sm text-stone-400">{{ loadingAudit ? '加载中...' : '暂无操作记录' }}</div>
    </section>

    <ConfirmDialog
      :open="confirmState.open"
      :title="confirmState.title"
      :message="confirmState.message"
      :confirm-text="confirmState.confirmText"
      :danger="confirmState.danger"
      @confirm="runConfirmAction"
      @cancel="confirmState.open = false"
    />
  </div>
</template>

<script setup>
import { inject, onMounted, reactive, ref } from 'vue'
import { api, downloadExport } from '../api.js'
import { AUDIT_ACTION, fmtDateTime } from '../utils.js'
import ConfirmDialog from './ConfirmDialog.vue'

const props = defineProps({
  data: { type: Object, required: true },
})
const emit = defineEmits(['changed'])
const notify = inject('notify', () => {})

const audit = ref([])
const auditError = ref('')
const loadingAudit = ref(false)
const exporting = ref(false)
const fileInput = ref(null)
const pendingImport = ref(null)
const importBusy = ref(false)
const importErrors = ref([])
const resetting = ref('')
const snapshots = ref([])
const snapshotsError = ref('')
const loadingSnapshots = ref(false)
const restoringSnap = ref('')
const confirmState = reactive({
  open: false,
  title: '',
  message: '',
  confirmText: '确认',
  danger: false,
  action: null,
})

function askConfirm({ title, message, confirmText = '确认', danger = false, action }) {
  confirmState.title = title
  confirmState.message = message
  confirmState.confirmText = confirmText
  confirmState.danger = danger
  confirmState.action = action
  confirmState.open = true
}

function runConfirmAction() {
  const fn = confirmState.action
  confirmState.open = false
  confirmState.action = null
  if (typeof fn === 'function') fn()
}

async function loadSnapshots() {
  loadingSnapshots.value = true
  snapshotsError.value = ''
  try {
    const res = await api('/admin/snapshots')
    snapshots.value = res?.items || []
  } catch (err) {
    snapshotsError.value = err.message || '加载快照列表失败'
    if (err.status !== 401) notify(snapshotsError.value, 'error')
  } finally {
    loadingSnapshots.value = false
  }
}

function restoreSnapshot(snap) {
  if (restoringSnap.value) return
  askConfirm({
    title: '确认回滚快照？',
    message: `确定回滚到快照 rev.${snap.revision}（${snap.filename}）吗？\n当前版本也会自动备份为新快照。`,
    confirmText: '确认回滚',
    danger: false,
    action: async () => {
      restoringSnap.value = snap.filename
      try {
        const res = await api('/admin/snapshots/restore', { method: 'POST', body: { filename: snap.filename } })
        notify(res.message || '已回滚至所选快照', 'success')
        emit('changed', { type: 'restore', filename: snap.filename })
        await Promise.all([loadAudit(), loadSnapshots()])
      } catch (err) {
        if (err.status !== 401) notify(err.message || '回滚失败', 'error')
      } finally {
        restoringSnap.value = ''
      }
    },
  })
}

async function loadAudit() {
  loadingAudit.value = true
  auditError.value = ''
  try {
    const res = await api('/admin/audit?limit=40')
    audit.value = res?.items || []
  } catch (err) {
    auditError.value = err.message || '加载操作日志失败'
    if (err.status !== 401) notify(auditError.value, 'error')
  } finally {
    loadingAudit.value = false
  }
}

async function doExport() {
  if (exporting.value) return
  exporting.value = true
  try {
    const { blob, filename } = await downloadExport()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
    notify(`已导出 ${filename}`, 'success')
  } catch (err) {
    notify(err.message || '导出失败', 'error')
  } finally {
    exporting.value = false
  }
}

function chooseFile() {
  fileInput.value?.click()
}

function summarize(data) {
  const ids = Object.keys(data.terms || {})
  return ids.map((id) => {
    const t = data.terms?.[id]
    if (!t || typeof t !== 'object') return { id, label: id, missing: true }
    const chars = (t.chineseUnits || []).reduce(
      (n, u) => n + (u.lessons || []).reduce((m, l) => m + (Array.isArray(l.chars) ? l.chars.length : 0), 0),
      0,
    )
    const words = (t.englishUnits || []).reduce((n, u) => n + (Array.isArray(u.words) ? u.words.length : 0), 0)
    return {
      id,
      label: t.label || props.data.terms[id]?.label || id,
      chars,
      words,
      poems: (t.poems || []).length,
      phonics: (t.phonics || []).length,
      missing: false,
    }
  })
}

function onFileChange(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  if (file.size > 3 * 1024 * 1024) {
    notify('文件过大（上限 3MB）', 'error')
    return
  }
  const reader = new FileReader()
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result || ''))
      if (!data || typeof data !== 'object' || !data.terms || typeof data.terms !== 'object') {
        throw new Error('缺少 terms 字段，不是本后台导出的题库文件')
      }
      pendingImport.value = { fileName: file.name, data, summary: summarize(data) }
      importErrors.value = []
    } catch (err) {
      notify(`无法解析 JSON 文件：${err.message}`, 'error')
    }
  }
  reader.onerror = () => notify('读取文件失败', 'error')
  reader.readAsText(file, 'utf-8')
}

async function confirmImport() {
  if (!pendingImport.value || importBusy.value) return
  importBusy.value = true
  importErrors.value = []
  try {
    const { data } = pendingImport.value
    const res = await api('/admin/import', {
      method: 'POST',
      body: { format: data.format, version: data.version, terms: data.terms },
    })
    pendingImport.value = null
    notify(res.message || '导入成功，全部学段已更新', 'success')
    emit('changed', { type: 'import' })
    await loadAudit()
    await loadSnapshots()
  } catch (err) {
    if (err.status === 422) {
      importErrors.value = err.data?.errors?.length ? err.data.errors : [err.message]
    } else if (err.status !== 401) {
      importErrors.value = [err.message || '导入失败']
      notify(err.message || '导入失败', 'error')
    }
  } finally {
    importBusy.value = false
  }
}

function resetTerm(termId) {
  if (resetting.value) return
  const label = termId ? props.data.terms[termId]?.label || termId : '全部学段'
  const message = termId
    ? `确定将「${label}」恢复为内置初始版本吗？\n当前该学段的修改会被覆盖且无法撤销。`
    : '确定将全部学段恢复为内置初始版本吗？\n当前所有修改都会被覆盖且无法撤销。'
  askConfirm({
    title: '恢复初始版本',
    message,
    confirmText: '确认恢复初始版本',
    danger: true,
    action: async () => {
      resetting.value = termId || 'all'
      try {
        const res = await api('/admin/reset', { method: 'POST', body: termId ? { termId } : {} })
        notify(res.message || '已恢复初始版本', 'success')
        emit('changed', { type: 'reset', termId })
        await Promise.all([loadAudit(), loadSnapshots()])
      } catch (err) {
        if (err.status !== 401) notify(err.message || '恢复失败', 'error')
      } finally {
        resetting.value = ''
      }
    },
  })
}

onMounted(() => {
  loadAudit()
  loadSnapshots()
})
</script>
