<template>
  <div class="space-y-5">
    <!-- 标题 -->
    <section class="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
      <div>
        <div class="text-xs font-semibold text-stone-400 mb-1.5">资源管理</div>
        <h1 class="text-2xl font-extrabold tracking-tight text-stone-800 flex items-center gap-2">🔊 音频中心</h1>
        <p class="mt-1.5 text-sm text-stone-500 leading-relaxed">
          整学期朗读 MP3 由 edge-tts 生成到 <span class="font-mono text-xs bg-white border border-[#EDE3D3] rounded px-1.5 py-0.5">backend/audio/</span>，学生端同源优先播放。
        </p>
      </div>
      <button type="button" class="btn-ghost shrink-0" :disabled="loading" @click="loadStatus()">
        <span v-if="loading" class="inline-block w-3.5 h-3.5 rounded-full border-2 border-stone-300 border-t-orange-500 animate-spin"></span>
        {{ loading ? '刷新中...' : '刷新状态' }}
      </button>
    </section>

    <div v-if="error" class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-start justify-between gap-3">
      <span>⚠️ {{ error }}</span>
      <button type="button" class="text-xs font-bold underline shrink-0" @click="loadStatus()">重试</button>
    </div>

    <!-- 加载中 -->
    <div v-if="!status && loading" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <div v-for="i in 3" :key="i" class="card h-28 animate-pulse bg-white/70"></div>
    </div>

    <template v-if="status">
      <!-- 就绪度 -->
      <section class="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <div class="card p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div class="flex flex-wrap items-start justify-between gap-2 sm:gap-3">
            <div>
              <div class="text-xs font-bold text-stone-400">音频就绪度</div>
              <div class="mt-1 flex items-end gap-2">
                <span class="text-4xl font-extrabold tracking-tight text-stone-800 leading-none">{{ percent }}%</span>
                <span class="text-sm font-semibold text-stone-500 pb-0.5">{{ status.ready }} / {{ status.total }} 条</span>
              </div>
            </div>
            <span
              class="text-xs font-extrabold rounded-full px-3 py-1 border whitespace-nowrap"
              :class="
                status.missingCount === 0 && status.staleCount === 0
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              "
            >
              {{ status.missingCount === 0 && status.staleCount === 0 ? '✓ 全部就绪' : status.missingCount ? `缺 ${status.missingCount} 条` : `待更新 ${status.staleCount} 条` }}
            </span>
          </div>

          <div>
            <div class="h-3 w-full rounded-full bg-[#F2EADD] overflow-hidden">
              <div
                class="h-full rounded-full bg-linear-to-r from-amber-400 to-orange-500 transition-all duration-500"
                :style="{ width: percent + '%' }"
              ></div>
            </div>
            <div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-stone-400">
              <span>清单：{{ status.manifestPresent ? 'manifest.json 已生成' : '尚未生成 manifest.json' }}</span>
              <span v-if="status.manifestGeneratedAt">生成时间：{{ status.manifestGeneratedAt }}</span>
              <span>目录：{{ status.audioDirExists ? 'backend/audio 可访问' : '音频目录不存在' }}</span>
            </div>
          </div>
        </div>

        <div class="grid grid-cols-1 xs:grid-cols-2 gap-2.5 sm:gap-3">
          <div class="card p-4">
            <div class="text-[11px] font-bold text-stone-400">应备音频</div>
            <div class="text-2xl font-extrabold text-stone-800 mt-0.5">{{ status.total }}</div>
            <div class="text-[11px] text-stone-400 mt-0.5">按当前题库推导</div>
          </div>
          <div class="card p-4">
            <div class="text-[11px] font-bold text-stone-400">已就绪 MP3</div>
            <div class="text-2xl font-extrabold text-emerald-600 mt-0.5">{{ status.ready }}</div>
            <div class="text-[11px] text-stone-400 mt-0.5">文件存在且非空</div>
          </div>
          <div class="card p-4">
            <div class="text-[11px] font-bold text-stone-400">缺失</div>
            <div class="text-2xl font-extrabold mt-0.5" :class="status.missingCount ? 'text-rose-500' : 'text-stone-300'">{{ status.missingCount }}</div>
            <div class="text-[11px] text-stone-400 mt-0.5">{{ status.missingCount ? '可一键补齐' : '没有缺失' }}</div>
          </div>
          <div class="card p-4">
            <div class="text-[11px] font-bold text-stone-400">文案待更新</div>
            <div class="text-2xl font-extrabold mt-0.5" :class="status.staleCount ? 'text-amber-500' : 'text-stone-300'">{{ status.staleCount }}</div>
            <div class="text-[11px] text-stone-400 mt-0.5">文本与清单不一致</div>
          </div>
        </div>
      </section>

      <!-- 分类覆盖 -->
      <section class="card p-5">
        <h2 class="text-base font-extrabold text-stone-800 mb-3">📊 分类覆盖</h2>
        <div class="grid gap-x-8 gap-y-3 sm:grid-cols-2">
          <div v-for="k in status.byKind" :key="k.kind" class="flex items-center gap-3">
            <span class="w-16 shrink-0 text-xs font-bold text-stone-600">{{ k.label }}</span>
            <div class="flex-1 h-2 rounded-full bg-[#F2EADD] overflow-hidden">
              <div
                class="h-full rounded-full transition-all duration-500"
                :class="k.ready === k.total ? 'bg-emerald-400' : k.ready === 0 ? 'bg-rose-300' : 'bg-amber-400'"
                :style="{ width: (k.total ? Math.round((k.ready / k.total) * 100) : 0) + '%' }"
              ></div>
            </div>
            <span class="w-16 shrink-0 text-right text-xs font-mono text-stone-500">{{ k.ready }}/{{ k.total }}</span>
          </div>
        </div>
      </section>

      <!-- 生成任务 -->
      <section class="card p-5">
        <div class="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div class="min-w-0">
            <h2 class="text-base font-extrabold text-stone-800 flex items-center gap-1.5">⚡ 生成 / 补齐音频</h2>
            <p class="mt-1.5 text-sm text-stone-500 leading-relaxed max-w-2xl">
              自动按当前后台题库刷新词库（<span class="font-mono text-xs">scripts/wordbank.json</span>）后调用
              <span class="font-mono text-xs bg-[#FBF7EF] border border-[#EDE3D3] rounded px-1 py-0.5">python scripts/gen_audio.py --refresh</span>。
              已存在的音频默认跳过；需要本机已安装 Python 与 <span class="font-mono text-xs">edge-tts</span>。
            </p>
            <p v-if="status.autoFill" class="mt-2 text-xs text-stone-500">
              后台自动补齐：
              <span class="font-bold" :class="status.autoFill.enabled ? 'text-emerald-700' : 'text-stone-400'">
                {{ status.autoFill.enabled ? '已开启' : '未开启' }}
              </span>
              （并发 {{ status.autoFill.concurrency }} · 间隔 {{ status.autoFill.delay }}s · 每批 {{ status.autoFill.batchSize }} 条，全部就绪后自动休眠）
              <span v-if="status.autoFill.lastSummary" class="text-stone-400"> · {{ status.autoFill.lastSummary }}</span>
              <span v-if="status.autoFill.nextRunAt && !running" class="text-stone-400"> · 下次巡检 {{ fmtClock(status.autoFill.nextRunAt) }}</span>
            </p>
            <div class="mt-3 space-y-2">
              <div class="flex flex-wrap items-center gap-2 text-xs font-bold text-stone-600">
                <span>按分类筛选生成（不选则处理全部）：</span>
                <button
                  type="button"
                  class="text-[11px] font-bold text-orange-600 hover:underline"
                  :disabled="running"
                  @click="selectNewKinds"
                >
                  只勾语文园地/核心句型
                </button>
                <button
                  v-if="selectedKinds.length"
                  type="button"
                  class="text-[11px] font-bold text-stone-400 hover:text-stone-600"
                  :disabled="running"
                  @click="selectedKinds = []"
                >
                  清空（全分类）
                </button>
              </div>
              <div class="flex flex-wrap gap-2">
                <label
                  v-for="[kind, label] in kindOptions"
                  :key="kind"
                  class="inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold cursor-pointer select-none transition"
                  :class="selectedKinds.includes(kind) ? 'bg-orange-50 border-orange-300 text-orange-800' : 'bg-white border-[#EADFCB] text-stone-600 hover:border-orange-200'"
                >
                  <input
                    v-model="selectedKinds"
                    type="checkbox"
                    :value="kind"
                    class="w-3.5 h-3.5 accent-orange-500"
                    :disabled="running"
                  />
                  <span>{{ label }}</span>
                </label>
              </div>
            </div>
            <label class="mt-3 inline-flex items-start gap-2 text-sm text-stone-600 cursor-pointer select-none">
              <input v-model="force" type="checkbox" class="mt-0.5 w-4 h-4 accent-orange-500" :disabled="running" />
              <span>
                强制重新生成全部音频（<span class="font-mono text-xs">--force</span>）
                <span class="block text-xs text-stone-400">修改了已有词条文案 / 古诗正文后，增量生成会跳过旧文件，需要此选项重建；耗时较长</span>
              </span>
            </label>
          </div>
          <div class="shrink-0 flex flex-col items-stretch gap-2 lg:w-56">
            <button type="button" class="btn-primary !py-2.5" :disabled="running || generating" @click="generate">
              <span v-if="running || generating" class="inline-block w-3.5 h-3.5 rounded-full border-2 border-white/40 border-t-white animate-spin"></span>
              {{ running ? '正在生成音频...' : generating ? '提交任务...' : displayMissingCount ? `补齐 ${displayMissingCount} 条缺失` : '生成 / 校验音频' }}
            </button>
            <button v-if="running" type="button" class="btn-danger admin-touch-btn !py-2 !text-xs" @click="cancelRunningJob">
              ⏹️ 停止当前任务
            </button>
            <span v-if="running" class="text-[11px] text-center text-stone-400">正在调用 edge-tts，请保持页面打开或稍后回来查看</span>
          </div>
        </div>

        <!-- 任务日志 -->
        <div v-if="job" class="mt-4 rounded-2xl border overflow-hidden" :class="jobBoxClass">
          <div class="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-black/5">
            <div class="flex items-center gap-2 text-sm font-bold">
              <span v-if="job.status === 'running'" class="inline-block w-3.5 h-3.5 rounded-full border-2 border-current/30 border-t-current animate-spin"></span>
              <span v-else>{{ job.status === 'done' ? '✅' : '❌' }}</span>
              <span>{{ jobStatusLabel }}</span>
              <span v-if="job.id" class="text-[11px] font-mono opacity-50">#{{ job.id }}</span>
            </div>
            <div class="text-[11px] opacity-60 flex flex-wrap gap-x-3">
              <span v-if="job.startedAt">开始 {{ fmtClock(job.startedAt) }}</span>
              <span v-if="job.finishedAt">结束 {{ fmtClock(job.finishedAt) }}</span>
              <span v-if="job.exitCode !== null && job.exitCode !== undefined">退出码 {{ job.exitCode }}</span>
              <span v-if="job.force">--force</span>
            </div>
          </div>
          <pre class="px-4 py-3 text-[11px] leading-relaxed font-mono whitespace-pre-wrap break-all max-h-64 overflow-y-auto thin-scroll">{{ jobLogText }}</pre>
        </div>
      </section>

      <!-- 待更新提示 -->
      <section v-if="status.staleCount" class="rounded-2xl border border-amber-200 bg-amber-50/80 p-4">
        <h2 class="text-sm font-extrabold text-amber-800">📝 有 {{ status.staleCount }} 条音频文案已变化</h2>
        <p class="mt-1 text-xs text-amber-700/80 leading-relaxed">
          这些词条在题库中的文本与已生成音频不一致；后台自动补齐与增量补齐会自动单条重生成并覆盖旧 MP3（无需全量 --force）。
        </p>
        <div class="mt-2 flex flex-wrap gap-1.5">
          <span v-for="s in status.stale.slice(0, 12)" :key="s.key" class="text-[11px] rounded-md bg-white/80 border border-amber-200 px-2 py-0.5 text-amber-800">
            {{ s.text }} <span class="opacity-50 font-mono">{{ s.key }}</span>
          </span>
          <span v-if="status.stale.length > 12" class="text-[11px] text-amber-700/70">… 等 {{ status.staleCount }} 条</span>
        </div>
      </section>

      <!-- 试听抽查 -->
      <section v-if="status.samples?.length" class="card p-5">
        <h2 class="text-base font-extrabold text-stone-800 mb-1">🎧 试听抽查</h2>
        <p class="text-xs text-stone-400 mb-3">点击即从学生端同源地址 <span class="font-mono">/audio/*.mp3</span> 播放，用于快速确认音频可用</p>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="s in status.samples"
            :key="s.key"
            type="button"
            class="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition"
            :class="playingKey === s.key ? 'border-orange-300 bg-orange-50 text-orange-700' : 'border-[#EADFCB] bg-[#FCFAF6] text-stone-700 hover:border-orange-300 hover:text-orange-700'"
            @click="playSample(s)"
          >
            <span>{{ playingKey === s.key ? '⏹' : '▶' }}</span>
            <span class="flex-1 min-w-0 truncate max-w-[9rem]">{{ s.text }}</span>
            <span class="text-[10px] text-stone-400 font-normal">{{ status.kindLabels?.[s.kind] || s.kind }}</span>
          </button>
        </div>
      </section>

      <!-- 缺失清单 -->
      <section v-if="status.missingCount" class="card overflow-hidden">
        <div class="px-5 py-4 border-b border-[#F0E7D8] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-base font-extrabold text-stone-800">🧩 缺失音频清单（{{ status.missingCount }}）</h2>
            <p class="text-xs text-stone-400 mt-0.5">点击上方「补齐」即可全部生成；以下按题库顺序展示{{ status.missingCount > 120 ? '前 120 条' : '' }}</p>
          </div>
          <span class="text-[11px] font-mono text-stone-400">命名规则：&lt;key&gt;.mp3</span>
        </div>
        <div class="max-h-80 overflow-y-auto thin-scroll divide-y divide-[#F4EDE0]">
          <div v-for="m in filteredMissing.slice(0, 120)" :key="m.key" class="grid grid-cols-[1fr_auto] sm:grid-cols-[8rem_auto_1fr_auto] gap-x-3 gap-y-0.5 items-center px-5 py-2 text-sm">
            <span class="text-xs font-bold text-stone-500">{{ status.kindLabels?.[m.kind] || m.kind }}</span>
            <span class="font-semibold text-stone-800 truncate">{{ m.text }}</span>
            <span class="hidden sm:inline text-[11px] font-mono text-stone-400 truncate">{{ m.key }}</span>
            <span class="hidden sm:inline text-[11px] text-stone-400">{{ termShort(m.term) }}</span>
          </div>
        </div>
        <div v-if="filteredMissing.length > 120" class="px-5 py-2.5 text-xs text-stone-400 border-t border-[#F4EDE0] bg-[#FCFAF6]">
          仅展示前 120 条，当前筛选共 {{ filteredMissing.length }} 条（总缺失 {{ status.missingCount }} 条）
        </div>
      </section>

      <section v-else-if="!status.staleCount" class="rounded-2xl border border-emerald-200 bg-emerald-50/80 px-5 py-4 flex items-center gap-3 text-emerald-800">
        <span class="text-2xl">🎉</span>
        <div>
          <div class="text-sm font-extrabold">全部 {{ status.total }} 条音频均已就绪</div>
          <div class="text-xs text-emerald-700/80 mt-0.5">学生端听写、描红、古诗跟读与英语模块均可直接播放同源 MP3。</div>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup>
import { computed, inject, onBeforeUnmount, onMounted, ref } from 'vue'
import { api } from '../api.js'
import { fmtClock, termShortLabel } from '../utils.js'

const notify = inject('notify', () => {})
const TERM_SHORT = new Proxy(
  { g1_s1: '一上', g1_s2: '一下', g2_s1: '二上' },
  { get: (t, k) => t[k] || termShortLabel(String(k)) },
)

const status = ref(null)
const loading = ref(false)
const error = ref('')
const generating = ref(false)
const force = ref(false)
const selectedKinds = ref([])
const job = ref(null)
const playingKey = ref('')
let pollTimer = null
let pollInFlight = false
let pollSeq = 0
let player = null
let lastJobStatus = ''

const kindOptions = computed(() => Object.entries(status.value?.kindLabels || {}))
const filteredMissing = computed(() => {
  const list = status.value?.missing || []
  if (!selectedKinds.value.length) return list
  const set = new Set(selectedKinds.value)
  return list.filter((m) => set.has(m.kind))
})
const displayMissingCount = computed(() =>
  selectedKinds.value.length ? filteredMissing.value.length : (status.value?.missingCount || 0),
)
function selectNewKinds() {
  const available = Object.keys(status.value?.kindLabels || {})
  selectedKinds.value = ['garden', 'sentence'].filter((k) => available.includes(k))
}

const running = computed(() => job.value?.status === 'running')
const percent = computed(() => {
  if (!status.value?.total) return 0
  return Math.round((status.value.ready / status.value.total) * 100)
})

const jobStatusLabel = computed(() => {
  if (!job.value) return ''
  if (job.value.status === 'running') return job.value.source === 'auto' ? '正在自动补齐音频' : '正在生成音频'
  if (job.value.status === 'done') return job.value.source === 'auto' ? '本批自动补齐完成' : '音频生成完成'
  return job.value.source === 'auto' ? '本批自动补齐失败' : '音频生成失败'
})
const jobBoxClass = computed(() => {
  if (job.value?.status === 'running') return 'border-violet-200 bg-violet-50/70 text-violet-900'
  if (job.value?.status === 'done') return 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
  return 'border-rose-200 bg-rose-50/70 text-rose-900'
})
const jobLogText = computed(() => {
  const j = job.value
  if (!j) return ''
  const lines = j.lines?.length ? j.lines : j.tail || []
  return lines.length ? lines.join('\n') : '任务已提交，等待日志输出...'
})

const GRADE_CN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九']
function termShort(term) {
  if (TERM_SHORT[term]) return TERM_SHORT[term]
  const m = /^g(\d+)_s(\d+)$/i.exec(String(term || ''))
  if (m && GRADE_CN[Number(m[1])]) return `${GRADE_CN[Number(m[1])]}${m[2] === '1' ? '上' : '下'}`
  return term || ''
}

function stopPolling() {
  pollSeq++
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

function startPolling() {
  stopPolling()
  lastJobStatus = job.value?.status || ''
  pollTimer = setInterval(pollJob, 1200)
}

async function pollJob() {
  if (pollInFlight) return
  pollInFlight = true
  const mySeq = pollSeq
  try {
    const res = await api('/admin/audio/job')
    if (mySeq !== pollSeq) return
    const next = res?.job
    if (!next) return
    const prevStatus = job.value?.status
    job.value = next
    if (next.status !== 'running') {
      stopPolling()
      if (prevStatus === 'running' && lastJobStatus !== next.status) {
        lastJobStatus = next.status
        if (next.status === 'done') notify('音频生成完成，已刷新就绪状态', 'success')
        else notify('音频生成失败，请查看任务日志', 'error')
        await loadStatus({ keepJob: true })
      }
    }
  } catch {
    // 轮询失败时保持任务状态，下一轮重试
  } finally {
    pollInFlight = false
  }
}

async function loadStatus({ keepJob = false } = {}) {
  loading.value = true
  error.value = ''
  try {
    const res = await api('/admin/audio/status')
    status.value = res
    if (res.job && res.job.status === 'running') {
      if (!keepJob || !job.value) job.value = res.job
      await pollJob()
      if (!pollTimer && job.value?.status === 'running') startPolling()
    } else if (res.job && !job.value) {
      job.value = res.job
    }
  } catch (err) {
    error.value = err.message || '加载音频状态失败'
  } finally {
    loading.value = false
  }
}

async function generate() {
  if (running.value || generating.value) return
  generating.value = true
  error.value = ''
  try {
    const payload = {
      force: force.value,
      ...(selectedKinds.value.length ? { kinds: selectedKinds.value } : {}),
    }
    const res = await api('/admin/audio/generate', { method: 'POST', body: payload })
    job.value = res.job
    lastJobStatus = res.job?.status === 'running' ? '' : res.job?.status || ''
    startPolling()
    notify(
      selectedKinds.value.length
        ? `已提交指定分类（${selectedKinds.value.map((k) => status.value?.kindLabels?.[k] || k).join('、')}）音频生成任务`
        : force.value
          ? '已提交全量重新生成任务'
          : '已提交音频生成任务',
      'info',
    )
  } catch (err) {
    if (err.status === 409 && err.data?.job) {
      job.value = err.data.job
      startPolling()
      notify('已有音频生成任务正在进行中', 'warning')
    } else {
      error.value = err.message || '启动音频生成失败'
      notify(error.value, 'error')
    }
  } finally {
    generating.value = false
  }
}

async function cancelRunningJob() {
  if (!running.value) return
  try {
    const res = await api('/admin/audio/cancel', { method: 'POST' })
    job.value = res.job
    stopPolling()
    notify('已停止当前音频生成任务', 'info')
  } catch (err) {
    notify(err.message || '停止任务失败', 'error')
  }
}

function playSample(sample) {
  try {
    if (player) {
      player.pause()
      player = null
    }
    if (playingKey.value === sample.key) {
      playingKey.value = ''
      return
    }
    const audio = new Audio(`/audio/${encodeURIComponent(sample.key)}.mp3`)
    player = audio
    playingKey.value = sample.key
    audio.onended = () => {
      if (playingKey.value === sample.key) playingKey.value = ''
    }
    audio.onerror = () => {
      playingKey.value = ''
      notify('播放失败：音频文件可能缺失或浏览器不支持该格式', 'error')
    }
    audio.play().catch(() => {
      playingKey.value = ''
      notify('浏览器阻止了播放，请再点一次试听', 'warning')
    })
  } catch {
    playingKey.value = ''
  }
}

onMounted(() => {
  loadStatus()
})

onBeforeUnmount(() => {
  stopPolling()
  if (player) {
    player.pause()
    player = null
  }
})
</script>
