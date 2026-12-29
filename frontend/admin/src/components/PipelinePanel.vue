<template>
  <div class="space-y-5">
    <section>
      <div class="text-xs font-semibold text-stone-400 mb-1.5">内容运营</div>
      <h1 class="text-2xl font-extrabold tracking-tight text-stone-800 flex items-center gap-2">🛠️ 内容流水线</h1>
      <p class="mt-1.5 text-sm text-stone-500 leading-relaxed">
        每天按设定时间自动生成「每日一练」与「每周专题」；开启自动审核发布后，通过质量校验的内容包会自动上线，学生端联网自动增量同步，也可随时切回人工审核。
      </p>
      <p class="mt-1 text-xs text-stone-400">
        内容包 rev.{{ data?.revision ?? '-' }}
        <span class="mx-1">·</span>上次生成 {{ fmtDateTime(data?.lastRun?.at) }}
      </p>
    </section>

    <div v-if="loading" class="card p-8 text-center text-sm text-stone-400">加载中...</div>
    <div v-else-if="loadError" class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-start justify-between gap-3">
      <span>⚠️ {{ loadError }}</span>
      <button type="button" class="text-xs font-bold underline shrink-0" @click="load">重试</button>
    </div>

    <template v-else-if="data">
      <!-- 概览 -->
      <div class="grid gap-4 grid-cols-1 sm:grid-cols-3">
        <section class="card p-4 flex items-center gap-3">
          <span class="w-10 h-10 rounded-2xl bg-amber-50 flex items-center justify-center text-xl">📝</span>
          <div>
            <div class="text-xs font-bold text-stone-400">待审核草稿</div>
            <div class="text-2xl font-extrabold text-amber-600">{{ data.counts.draft }}</div>
          </div>
        </section>
        <section class="card p-4 flex items-center gap-3">
          <span class="w-10 h-10 rounded-2xl bg-emerald-50 flex items-center justify-center text-xl">✅</span>
          <div>
            <div class="text-xs font-bold text-stone-400">已发布</div>
            <div class="text-2xl font-extrabold text-emerald-600">{{ data.counts.published }}</div>
          </div>
        </section>
        <section class="card p-4 flex items-center gap-3">
          <span class="w-10 h-10 rounded-2xl bg-rose-50 flex items-center justify-center text-xl">🗑️</span>
          <div>
            <div class="text-xs font-bold text-stone-400">已驳回</div>
            <div class="text-2xl font-extrabold text-rose-500">{{ data.counts.rejected }}</div>
          </div>
        </section>
      </div>

      <!-- 生成与设置 -->
      <section class="card p-5 space-y-4">
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" class="btn-primary admin-touch-btn" :disabled="running" @click="run(false)">
            {{ running ? '生成中...' : `⚡ 立即生成今日内容（${data.today}）` }}
          </button>
          <button type="button" class="btn-ghost admin-touch-btn" :disabled="running" @click="run(true)">♻️ 强制重新生成（不覆盖已发布）</button>
          <button
            v-if="data.counts.draft > 0"
            type="button"
            class="btn-primary admin-touch-btn bg-emerald-600 hover:bg-emerald-700 border-emerald-600"
            :disabled="approvingAll"
            @click="approveAll"
          >
            {{ approvingAll ? '发布中...' : `✅ 一键发布全部草稿（${data.counts.draft}）` }}
          </button>
          <button type="button" class="btn-ghost admin-touch-btn" :disabled="loading" @click="load">🔄 刷新</button>
        </div>
        <div class="rounded-2xl bg-amber-50/70 border border-amber-200 px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label class="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              v-model="settings.autoPublish"
              type="checkbox"
              class="mt-0.5 w-4 h-4 accent-emerald-600 rounded"
            />
            <span class="text-xs leading-relaxed">
              <strong class="text-stone-800 block">每天定时自动生成并自动审核发布（推荐）</strong>
              <span class="text-stone-500">
                {{ settings.autoPublish ? `当前策略：每天东八区 ${formatHour(settings.autoRunHour)} 后自动更新，校验通过直接发布，无需手动点击；异常包仍保留为草稿。` : '当前策略：仅生成草稿，等待人工审核发布。' }}
              </span>
            </span>
          </label>
          <label class="flex items-center gap-2 shrink-0 text-xs font-bold text-stone-600">
            <span>执行时间</span>
            <select
              v-model.number="settings.autoRunHour"
              class="rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-xs font-bold text-stone-800 outline-none focus:border-amber-400"
            >
              <option v-for="h in 24" :key="h - 1" :value="h - 1">{{ formatHour(h - 1) }}</option>
            </select>
          </label>
        </div>
        <div class="grid gap-3 lg:grid-cols-2">
          <label class="block">
            <span class="text-xs font-bold text-stone-500">灰度发布比例（0-100%，100 表示全量）</span>
            <input
              v-model.number="settings.rolloutPercent"
              type="number"
              min="0"
              max="100"
              class="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm font-bold outline-none focus:border-amber-400"
            />
          </label>
          <label class="block">
            <span class="text-xs font-bold text-stone-500">远程内容源地址（可选，返回 { themes: [...] } JSON）</span>
            <input
              v-model.trim="settings.feedUrl"
              type="text"
              placeholder="https://example.com/themes.json"
              class="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-amber-400"
            />
          </label>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" class="btn-ghost" :disabled="savingSettings" @click="saveSettings">
            {{ savingSettings ? '保存中...' : '💾 保存设置' }}
          </button>
          <span class="text-xs text-stone-400">远程内容源为可选增强：生成草稿时优先匹配当日主题，失败自动回退内置节气 / 节日 / 主题词包。</span>
        </div>
      </section>

      <!-- 状态筛选 -->
      <div class="flex flex-wrap items-center gap-1.5">
        <button
          v-for="t in statusTabs"
          :key="t.id"
          type="button"
          class="px-3 py-1.5 rounded-full text-xs font-bold border transition touch-hit-expand"
          :class="filter === t.id ? 'bg-stone-800 text-white border-stone-800' : 'bg-white text-stone-500 border-stone-200 hover:border-stone-300'"
          @click="filter = t.id"
        >
          {{ t.label }} ({{ t.count }})
        </button>
      </div>

      <!-- 内容包列表 -->
      <div v-if="filteredPacks.length" class="space-y-3">
        <section v-for="p in filteredPacks" :key="p.id" class="card p-4 space-y-3">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full" :class="p.kind === 'daily' ? 'bg-sky-100 text-sky-700' : 'bg-violet-100 text-violet-700'">
                  {{ p.kind === 'daily' ? '每日一练' : '每周专题' }}
                </span>
                <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">{{ termLabel(p.termId) }}</span>
                <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full" :class="statusCls(p.status)">{{ statusLabel(p.status) }}</span>
                <span v-if="p.source === 'feed'" class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">远程内容源</span>
              </div>
              <h3 class="mt-1.5 font-extrabold text-stone-800 text-sm">{{ p.title }}</h3>
              <div class="text-[11px] text-stone-400 mt-0.5">
                {{ p.date }} · {{ summary(p) }} · 生成于 {{ fmtDateTime(p.createdAt) }}<template v-if="p.publishedAt"> · 发布于 {{ fmtDateTime(p.publishedAt) }}</template>
              </div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button type="button" class="btn-ghost text-xs" @click="previewId = previewId === p.id ? '' : p.id">
                {{ previewId === p.id ? '收起预览' : '预览' }}
              </button>
              <button
                v-if="p.status !== 'published'"
                type="button"
                class="btn-primary text-xs"
                :disabled="Boolean(busyId)"
                @click="approve(p.id)"
              >
                通过并发布
              </button>
              <button
                v-if="p.status === 'draft'"
                type="button"
                class="btn-ghost text-xs text-rose-600"
                :disabled="Boolean(busyId)"
                @click="reject(p.id)"
              >
                驳回
              </button>
            </div>
          </div>

          <!-- 内容预览 -->
          <div v-if="previewId === p.id" class="rounded-2xl bg-stone-50 border border-stone-200 p-3.5 space-y-2">
            <template v-if="p.kind === 'daily'">
              <div v-for="(q, i) in p.content?.questions || []" :key="q.id || i" class="bg-white rounded-xl border border-stone-200 px-3 py-2">
                <div class="flex items-start justify-between gap-2">
                  <div class="font-bold text-stone-700 text-xs">{{ i + 1 }}. {{ q.prompt }}</div>
                  <span class="text-[10px] font-bold text-stone-400 shrink-0">{{ subjectLabel(q.subject) }} · {{ q.type }}</span>
                </div>
                <div class="mt-1 flex flex-wrap gap-1.5">
                  <span
                    v-for="o in q.options"
                    :key="o"
                    class="text-[11px] px-2 py-0.5 rounded-full border"
                    :class="String(o) === String(q.answer) ? 'bg-emerald-50 border-emerald-300 text-emerald-700 font-extrabold' : 'bg-white border-stone-200 text-stone-500'"
                  >
                    {{ o }}
                  </span>
                </div>
              </div>
            </template>
            <template v-else>
              <div class="flex items-center gap-2">
                <span class="text-2xl">{{ p.content?.theme?.emoji }}</span>
                <span class="font-extrabold text-stone-800">{{ p.content?.theme?.title }}</span>
              </div>
              <p class="text-xs text-stone-600 leading-relaxed">{{ p.content?.theme?.intro }}</p>
              <div class="flex flex-wrap gap-1.5">
                <span
                  v-for="w in p.content?.theme?.words || []"
                  :key="w.text"
                  class="text-[11px] bg-violet-50 border border-violet-200 text-violet-700 rounded-full px-2 py-0.5"
                >
                  {{ w.text }} {{ w.pinyin }}<template v-if="w.en"> · {{ w.en }}</template>
                </span>
              </div>
              <div v-for="(q, i) in p.content?.quiz || []" :key="i" class="text-xs text-stone-600">
                随堂小测 {{ i + 1 }}：{{ q.prompt }} <span class="font-extrabold text-emerald-600">答案：{{ q.answer }}</span>
              </div>
            </template>
          </div>
        </section>
      </div>
      <div v-else class="card p-8 text-center text-sm text-stone-400">
        当前筛选条件下没有内容包，点击「立即生成今日内容」试试。
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, inject, onMounted, reactive, ref } from 'vue'
import { api } from '../api.js'
import { fmtDateTime } from '../utils.js'

const notify = inject('notify', () => {})

const data = ref(null)
const loading = ref(true)
const loadError = ref('')
const running = ref(false)
const approvingAll = ref(false)
const savingSettings = ref(false)
const busyId = ref('')
const previewId = ref('')
const filter = ref('draft')
const settings = reactive({ rolloutPercent: 100, feedUrl: '', autoPublish: true, autoRunHour: 2 })

function formatHour(h) {
  return `${String(Number(h) || 0).padStart(2, '0')}:00`
}

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    const d = await api('/admin/pipeline')
    data.value = d
    settings.rolloutPercent = d.settings?.rolloutPercent ?? 100
    settings.feedUrl = d.settings?.feedUrl || ''
    settings.autoPublish = d.settings?.autoPublish ?? true
    settings.autoRunHour = d.settings?.autoRunHour ?? 2
  } catch (err) {
    loadError.value = err.message || '加载内容流水线失败'
    notify(loadError.value, 'error')
  } finally {
    loading.value = false
  }
}

async function run(force) {
  if (running.value) return
  running.value = true
  try {
    const res = await api('/admin/pipeline/run', { method: 'POST', body: { force } })
    data.value = res.state
    if (res.created > 0) {
      if (res.published > 0) notify(`已生成 ${res.created} 个内容包，并自动校验发布 ${res.published} 个`, 'success')
      else notify(`已生成 ${res.created} 个内容草稿，请审核发布`, 'success')
    } else {
      notify('今日内容已存在，无需重复生成', 'info')
    }
  } catch (err) {
    notify(err.message || '生成内容包失败', 'error')
  } finally {
    running.value = false
  }
}

async function approveAll() {
  if (approvingAll.value) return
  approvingAll.value = true
  try {
    const res = await api('/admin/pipeline/approve-all', { method: 'POST' })
    data.value = res.state
    notify(res.message || '已完成批量发布', res.published > 0 ? 'success' : 'info')
  } catch (err) {
    notify(err.message || '批量发布失败', 'error')
  } finally {
    approvingAll.value = false
  }
}

async function approve(id) {
  if (busyId.value) return
  busyId.value = id
  try {
    const res = await api(`/admin/pipeline/packs/${id}/approve`, { method: 'POST' })
    data.value = res.state
    notify(res.message || '已通过并发布', 'success')
  } catch (err) {
    notify(err.message || '发布失败', 'error')
  } finally {
    busyId.value = ''
  }
}

async function reject(id) {
  if (busyId.value) return
  busyId.value = id
  try {
    const res = await api(`/admin/pipeline/packs/${id}/reject`, { method: 'POST' })
    data.value = res.state
    notify(res.message || '已驳回', 'info')
  } catch (err) {
    notify(err.message || '驳回失败', 'error')
  } finally {
    busyId.value = ''
  }
}

async function saveSettings() {
  savingSettings.value = true
  try {
    const res = await api('/admin/pipeline/settings', {
      method: 'POST',
      body: {
        rolloutPercent: settings.rolloutPercent,
        feedUrl: settings.feedUrl,
        autoPublish: settings.autoPublish,
        autoRunHour: settings.autoRunHour,
      },
    })
    data.value = res.state
    notify('流水线设置已保存', 'success')
  } catch (err) {
    notify(err.message || '保存设置失败', 'error')
  } finally {
    savingSettings.value = false
  }
}

const statusTabs = computed(() => {
  const packs = data.value?.packs || []
  return [
    { id: 'draft', label: '待审核', count: packs.filter((p) => p.status === 'draft').length },
    { id: 'published', label: '已发布', count: packs.filter((p) => p.status === 'published').length },
    { id: 'rejected', label: '已驳回', count: packs.filter((p) => p.status === 'rejected').length },
    { id: 'all', label: '全部', count: packs.length },
  ]
})

const filteredPacks = computed(() => {
  const packs = data.value?.packs || []
  return filter.value === 'all' ? packs : packs.filter((p) => p.status === filter.value)
})

function termLabel(id) {
  return data.value?.terms?.find((t) => t.id === id)?.label || id
}

function statusLabel(s) {
  return { draft: '待审核', published: '已发布', rejected: '已驳回' }[s] || s
}

function statusCls(s) {
  return {
    draft: 'bg-amber-100 text-amber-700',
    published: 'bg-emerald-100 text-emerald-700',
    rejected: 'bg-rose-100 text-rose-600',
  }[s] || 'bg-stone-100 text-stone-600'
}

function subjectLabel(s) {
  return { math: '数学', chinese: '语文', english: '英语' }[s] || '综合'
}

function summary(p) {
  if (p.kind === 'daily') return `${p.content?.questions?.length || 0} 道题`
  const words = p.content?.theme?.words?.length || 0
  return `主题「${p.content?.theme?.title || ''}」· ${words} 个词`
}

onMounted(load)
</script>
