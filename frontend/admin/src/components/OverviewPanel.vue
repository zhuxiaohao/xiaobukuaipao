<template>
  <div class="space-y-6">
    <!-- Hero -->
    <section class="relative overflow-hidden rounded-3xl bg-linear-to-br from-[#3A2C20] via-[#4A3524] to-[#7A4A22] text-amber-50 p-6 sm:p-8 shadow-[0_20px_50px_-24px_rgba(70,40,10,0.7)]">
      <div class="pointer-events-none absolute -right-10 -top-14 w-56 h-56 rounded-full bg-amber-400/20 blur-2xl"></div>
      <div class="pointer-events-none absolute right-8 bottom-3 text-7xl opacity-15 select-none rotate-6">🦁</div>
      <div class="relative flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
        <div class="min-w-0">
          <div class="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-[11px] font-bold tracking-wide text-amber-100/90 mb-3">
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>数据后台 · 已发布版本 rev.{{ data.revision }}
          </div>
          <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight">题库数据总览</h1>
          <p class="mt-2 text-sm text-amber-100/75 leading-relaxed max-w-xl">
            统编语文写字表 · 古诗 · 人教英语单元词汇 · 自然拼读，统一编辑与校验；已保存并发布，学生端刷新后生效。
          </p>
          <div class="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
            <span class="rounded-lg bg-white/10 px-2.5 py-1">最近更新：{{ fmtDateTime(data.updatedAt) }}</span>
            <span class="rounded-lg bg-white/10 px-2.5 py-1">在管学段：{{ data.order.length }} 个</span>
            <span class="rounded-lg bg-white/10 px-2.5 py-1">语文生字：{{ totals.chars }} 个</span>
            <span class="rounded-lg bg-white/10 px-2.5 py-1">英语单词：{{ totals.words }} 个</span>
            <span class="rounded-lg bg-white/10 px-2.5 py-1">古诗：{{ totals.poems }} 首</span>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-xl bg-white text-[#4A3524] hover:bg-amber-50 px-4 py-2.5 text-sm font-bold shadow-sm transition active:scale-[0.98]"
            @click="$emit('navigate', 'audio')"
          >
            🔊 音频中心
            <span v-if="audio" class="ml-0.5 rounded-md bg-emerald-50 text-emerald-700 px-1.5 py-0.5 text-[11px] font-extrabold">
              {{ audio.ready }}/{{ audio.total }}
            </span>
            <span v-else class="ml-0.5 rounded-md bg-amber-100 text-amber-700 px-1.5 py-0.5 text-[11px] font-extrabold">查看</span>
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/20 hover:bg-white/15 px-4 py-2.5 text-sm font-bold text-amber-50 transition"
            @click="loadSide()"
            :disabled="loadingSide"
          >
            <span v-if="loadingSide" class="inline-block w-3.5 h-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin"></span>
            {{ loadingSide ? '刷新中' : '刷新数据' }}
          </button>
        </div>
      </div>
    </section>

    <!-- 缺学段一键补全提示 -->
    <section
      v-if="data.order.length < 12"
      class="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3"
    >
      <div class="text-sm font-bold text-amber-900">
        ✨ 检测到当前仅 {{ data.order.length }} / 12 个标准学段，可一键无损补齐其余内置学段、古诗、识字表、日积月累与核心句型（保留已有修改）。
      </div>
      <button
        type="button"
        class="btn-primary admin-touch-btn min-h-[44px]"
        :disabled="syncingBuiltin"
        @click="syncBuiltinTerms"
      >
        {{ syncingBuiltin ? '补全中...' : '📥 一键补全内置 12 学期教材数据' }}
      </button>
    </section>

    <!-- 全局指标 -->
    <section class="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-3 gap-3">
      <div
        v-for="card in metricCards"
        :key="card.label"
        class="card p-4 flex items-center gap-3"
        :class="card.target ? 'cursor-pointer transition hover:border-orange-300 hover:shadow-sm' : ''"
        :role="card.target ? 'button' : undefined"
        :tabindex="card.target ? 0 : undefined"
        @click="card.target && $emit('navigate', card.target)"
        @keydown.enter="card.target && $emit('navigate', card.target)"
      >
        <div class="w-11 h-11 rounded-2xl flex items-center justify-center text-xl shrink-0" :class="card.bg">{{ card.emoji }}</div>
        <div class="min-w-0">
          <div class="text-[11px] font-bold text-stone-400">{{ card.label }}</div>
          <div class="text-xl font-extrabold text-stone-800 leading-tight">{{ card.value }}</div>
          <div class="text-[11px] text-stone-400 truncate">{{ card.sub }}</div>
        </div>
      </div>
    </section>

    <!-- 学段卡片 -->
    <section>
      <div class="flex items-end justify-between gap-3 mb-3 flex-wrap">
        <div>
          <h2 class="text-lg font-extrabold text-stone-800">学段题库</h2>
          <p class="text-xs text-stone-400 mt-0.5">点击学段卡片进入编辑器，支持随时新增后续年级学期（如 g2_s2、g3_s1）</p>
        </div>
        <button type="button" class="btn-ghost admin-touch-btn !py-2 !px-3 !text-xs" @click="showCreate = !showCreate">
          {{ showCreate ? '收起' : '+ 新增学段' }}
        </button>
      </div>
      <div v-if="showCreate" class="card p-4 mb-4 bg-[#FFFBF4] border-orange-200 flex flex-wrap items-end gap-3">
        <div>
          <label class="block text-[11px] font-bold text-stone-500 mb-1">学段 ID（如 g2_s2）</label>
          <input v-model.trim="newTerm.id" type="text" placeholder="g2_s2" class="input-box !py-1.5 !text-sm w-32 font-mono" />
        </div>
        <div>
          <label class="block text-[11px] font-bold text-stone-500 mb-1">学段名称（可选，自动生成）</label>
          <input v-model.trim="newTerm.label" type="text" placeholder="二年级·下册" class="input-box !py-1.5 !text-sm w-44" />
        </div>
        <button type="button" class="btn-primary admin-touch-btn !py-2 !px-4 !text-sm" :disabled="creating" @click="createTerm">
          {{ creating ? '创建中...' : '确认创建' }}
        </button>
      </div>
      <div class="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
        <div
          v-for="id in data.order"
          :key="id"
          class="card p-5 flex flex-col gap-4 cursor-pointer transition hover:-translate-y-0.5 hover:shadow-md hover:border-orange-200"
          role="button"
          tabindex="0"
          @click="$emit('navigate', 'term:' + id)"
          @keydown.enter="$emit('navigate', 'term:' + id)"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="w-10 h-10 rounded-2xl bg-[#FBF3E4] border border-[#F0E2CC] flex items-center justify-center text-2xl shrink-0">
                {{ termEmoji(id) }}
              </span>
              <div class="min-w-0">
                <div class="text-base font-extrabold text-stone-800 truncate">{{ data.terms[id].label }}</div>
                <div class="text-[11px] font-mono text-stone-400">{{ id }}</div>
              </div>
            </div>
            <span class="text-[11px] font-bold text-orange-600 bg-orange-50 border border-orange-100 rounded-full px-2 py-0.5 whitespace-nowrap">编辑 →</span>
          </div>

          <div class="grid grid-cols-3 gap-2 text-center">
            <div v-for="s in termStatCells(data.terms[id])" :key="s.label" class="rounded-xl bg-[#FBF8F2] border border-[#F1E8D9] py-2">
              <div class="text-lg font-extrabold text-stone-800 leading-tight">{{ s.value }}</div>
              <div class="text-[11px] text-stone-400 font-semibold">{{ s.label }}</div>
            </div>
          </div>

          <div class="flex items-center justify-between text-[11px] text-stone-400 border-t border-dashed border-[#EFE5D5] pt-2.5">
            <span>语文 {{ data.terms[id].stats.lessons }} 课 · 拼读 {{ data.terms[id].stats.phonics }} 卡</span>
            <span :class="data.terms[id].stats.pinyin ? 'text-violet-500 font-semibold' : ''">{{ data.terms[id].stats.pinyin ? `含 ${data.terms[id].stats.pinyin} 道拼音题` : '拼音题自动生成' }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 最近操作 -->
    <section class="card p-5">
      <div class="flex items-center justify-between gap-2 mb-3">
        <h2 class="text-base font-extrabold text-stone-800 flex items-center gap-1.5">🕒 最近操作</h2>
        <button type="button" class="text-xs font-bold text-stone-400 hover:text-orange-600" @click="$emit('navigate', 'data')">查看全部 →</button>
      </div>
      <div v-if="audit.length" class="space-y-2">
        <div v-for="(item, i) in audit" :key="i" class="flex items-start gap-2.5 text-sm">
          <span class="mt-1 w-1.5 h-1.5 rounded-full bg-orange-300 shrink-0"></span>
          <span class="text-xs font-mono text-stone-400 w-24 shrink-0 pt-0.5">{{ fmtDateTime(item.time) }}</span>
          <span class="text-stone-600 leading-relaxed">{{ item.summary || item.action }}</span>
        </div>
      </div>
      <div v-else class="text-sm text-stone-400 py-4 text-center">{{ loadingSide ? '加载中...' : '暂无操作记录' }}</div>
    </section>
  </div>
</template>

<script setup>
import { computed, inject, onMounted, reactive, ref } from 'vue'
import { api } from '../api.js'
import { termEmoji, fmtDateTime } from '../utils.js'

const props = defineProps({
  data: { type: Object, required: true },
})
const emit = defineEmits(['navigate', 'created'])
const notify = inject('notify', () => {})

const audit = ref([])
const audio = ref(null)
const audioError = ref(false)
const loadingSide = ref(false)
const showCreate = ref(false)
const creating = ref(false)
const syncingBuiltin = ref(false)
const newTerm = reactive({ id: '', label: '' })

async function syncBuiltinTerms() {
  syncingBuiltin.value = true
  try {
    const res = await api('/admin/terms/sync-builtin', { method: 'POST' })
    notify(res.message || '已同步内置教材')
    emit('created', '')
  } catch (err) {
    notify(err?.message || '同步失败', 'error')
  } finally {
    syncingBuiltin.value = false
  }
}

async function createTerm() {
  if (!/^[a-zA-Z0-9_]{2,32}$/.test(newTerm.id)) {
    notify('请输入合法的学段 ID，例如 g2_s2 或 g3_s1', 'warning')
    return
  }
  creating.value = true
  try {
    const res = await api('/admin/terms', {
      method: 'POST',
      body: { id: newTerm.id, ...(newTerm.label ? { label: newTerm.label } : {}) },
    })
    notify(res.message || '学段已创建')
    const createdId = newTerm.id
    newTerm.id = ''
    newTerm.label = ''
    showCreate.value = false
    emit('created', createdId)
  } catch (err) {
    notify(err.message || '创建失败', 'error')
  } finally {
    creating.value = false
  }
}

const totals = computed(() => {
  if (props.data.totals) return props.data.totals
  const t = { chars: 0, recognizeChars: 0, garden: 0, poems: 0, words: 0, keySentences: 0, phonics: 0 }
  for (const id of props.data.order) {
    const s = props.data.terms[id].stats
    t.chars += s.chars || 0
    t.recognizeChars += s.recognizeChars || 0
    t.garden += s.garden || 0
    t.poems += s.poems || 0
    t.words += s.words || 0
    t.keySentences += s.keySentences || 0
    t.phonics += s.phonics || 0
  }
  return t
})

const metricCards = computed(() => {
  const missing = audio.value?.missingCount ?? null
  const stale = audio.value?.staleCount ?? 0
  return [
    { label: '在管学段', value: `${props.data.order.length} 个`, sub: props.data.order.map((id) => props.data.terms[id]?.shortLabel || id).join(' / '), emoji: '🗂️', bg: 'bg-amber-50' },
    { label: '语文写字表', value: totals.value.chars, sub: `${totals.value.poems} 首古诗随堂跟读`, emoji: '✍️', bg: 'bg-rose-50' },
    { label: '二类识字', value: totals.value.recognizeChars || 0, sub: '全学段会认生字去重合计', emoji: '👀', bg: 'bg-orange-50' },
    { label: '语文园地', value: totals.value.garden || 0, sub: '日积月累名言与成语条数', emoji: '🌱', bg: 'bg-emerald-50' },
    { label: '英语词汇', value: totals.value.words, sub: `${totals.value.phonics} 张自然拼读卡`, emoji: '🔤', bg: 'bg-sky-50' },
    { label: 'PEP 核心句型', value: totals.value.keySentences || 0, sub: '3–6 年级教材核心句数', emoji: '💬', bg: 'bg-indigo-50' },
    {
      label: '自定义试卷库',
      value: props.data.papersCount ?? 0,
      sub: '点击管理模拟卷与导入试卷 →',
      emoji: '📝',
      bg: 'bg-teal-50',
      target: 'papers',
    },
    {
      label: '探索馆科普',
      value: props.data.exploreCount ?? 0,
      sub: '点击管理后台科普内容 →',
      emoji: '🧭',
      bg: 'bg-cyan-50',
      target: 'explore',
    },
    {
      label: '朗读音频',
      value: audio.value ? `${audio.value.ready} / ${audio.value.total}` : '—',
      sub: audio.value
        ? (missing ? `缺失 ${missing} 条${stale ? ` · 待更新 ${stale}` : ''}` : stale ? `待更新 ${stale} 条` : '全部已就绪')
        : audioError.value
          ? '音频状态加载失败，点击刷新重试'
          : '加载中...',
      emoji: '🔊',
      bg: 'bg-violet-50',
      target: 'audio',
    },
  ]
})

function termStatCells(term) {
  const s = term.stats
  return [
    { label: '语文单元', value: s.chineseUnits },
    { label: '写字生字', value: s.chars },
    { label: '古诗', value: s.poems },
    { label: '英语单元', value: s.englishUnits },
    { label: '英语单词', value: s.words },
    { label: '拼读卡', value: s.phonics },
  ]
}

async function loadSide() {
  loadingSide.value = true
  audioError.value = false
  try {
    const [auditRes, audioRes] = await Promise.allSettled([api('/admin/audit?limit=6'), api('/admin/audio/status')])
    if (auditRes.status === 'fulfilled') audit.value = auditRes.value?.items || []
    if (audioRes.status === 'fulfilled') {
      audio.value = audioRes.value
      audioError.value = false
    } else {
      audio.value = null
      audioError.value = true
    }
  } finally {
    loadingSide.value = false
  }
}

onMounted(loadSide)
</script>
