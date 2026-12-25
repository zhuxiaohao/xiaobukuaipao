<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-2 text-sm">
        <span class="inline-flex items-center gap-1 rounded-full bg-white border border-[#EDE3D3] px-3 py-1 font-semibold text-stone-700">
          🔤 {{ units.length }} 个单元
        </span>
        <span class="inline-flex items-center gap-1 rounded-full bg-white border border-[#EDE3D3] px-3 py-1 font-semibold text-stone-700">
          💬 {{ totalWords }} 个单词
        </span>
        <span class="text-xs text-stone-400 hidden sm:inline">每个单词自动生成英文朗读音频；表情用于听音选图</span>
      </div>
      <button type="button" class="btn-primary" @click="addUnit">＋ 添加单元</button>
    </div>

    <div v-if="dupWords.length" class="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-sm text-amber-800 flex items-start gap-2">
      <span class="mt-0.5">⚠️</span>
      <div>
        发现 <b>{{ dupWords.length }}</b> 个重复单词（不区分大小写）：
        <span class="font-semibold">{{ dupWords.join('、') }}</span>
      </div>
    </div>

    <div v-for="(u, ui) in units" :key="ui" class="card overflow-hidden">
      <div class="flex flex-wrap items-center gap-2 px-4 py-3 bg-[#FBF7EF] border-b border-[#F0E7D8]">
        <span class="w-8 h-8 shrink-0 rounded-lg bg-[#2C241D] text-amber-100 text-sm font-extrabold flex items-center justify-center">
          {{ String(ui + 1).padStart(2, '0') }}
        </span>
        <input
          v-model="u.title"
          type="text"
          aria-label="英语单元标题"
          placeholder="单元标题，如：Unit 1 School"
          class="input-flat w-full sm:w-auto sm:flex-1 sm:min-w-[180px] min-w-0 text-base font-extrabold text-stone-800"
        />
        <span class="text-[11px] font-mono text-stone-400 bg-white border border-[#EDE3D3] rounded-md px-1.5 py-0.5">#{{ u.id }}</span>
        <span class="text-xs font-semibold text-stone-500 whitespace-nowrap">{{ u.words.length }} 词</span>
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" class="icon-btn" title="上移单元" :disabled="ui === 0" @click="moveUnit(ui, -1)">↑</button>
          <button type="button" class="icon-btn" title="下移单元" :disabled="ui === units.length - 1" @click="moveUnit(ui, 1)">↓</button>
          <button type="button" class="icon-btn icon-btn-danger" title="删除整个单元" @click="removeUnit(ui)">✕</button>
        </div>
      </div>

      <div class="p-3 sm:p-4">
        <!-- 表头 -->
        <div class="hidden sm:grid grid-cols-[1.2fr_1.2fr_5rem_2.5rem] gap-2 px-2 pb-1.5 text-[11px] font-bold text-stone-400">
          <span>英文单词</span><span>中文释义</span><span class="text-center">表情</span><span></span>
        </div>

        <div class="space-y-1.5">
          <div
            v-for="(w, wi) in u.words"
            :key="wi"
            class="grid grid-cols-1 sm:grid-cols-[1.2fr_1.2fr_5rem_2.5rem] gap-1.5 sm:gap-2 items-center rounded-xl border border-[#F0E7D8] bg-[#FDFBF7] sm:bg-transparent sm:border-0 p-2 sm:p-0"
          >
            <input
              v-model="w.word"
              type="text"
              aria-label="英文单词"
              placeholder="word"
              class="input-box !py-1.5 font-semibold"
              :class="wordDupSet.has(String(w.word || '').trim().toLowerCase()) ? '!border-amber-300 !bg-amber-50' : ''"
            />
            <input v-model="w.cn" type="text" aria-label="中文释义" placeholder="中文释义" class="input-box !py-1.5" />
            <input v-model="w.emoji" type="text" aria-label="表情" placeholder="🌟" class="input-box !py-1.5 text-center text-lg" />
            <button type="button" class="mini-btn justify-self-end sm:justify-self-center hover:text-rose-600 hover:border-rose-200" title="删除单词" @click="u.words.splice(wi, 1)">✕</button>
          </div>
        </div>

        <!-- 快速添加 & 批量编辑 -->
        <div class="mt-3 rounded-xl border border-dashed border-[#DCCFB9] bg-[#FCFAF6] p-2.5">
          <div class="flex flex-wrap items-center gap-1.5">
            <input
              v-model="quick[ui].word"
              type="text"
              placeholder="新单词，如 apple"
              class="input-box !w-40 !py-1.5"
              @keydown.enter.prevent="addWord(u, ui)"
            />
            <input
              v-model="quick[ui].cn"
              type="text"
              placeholder="中文释义，如 苹果"
              class="input-box !w-36 !py-1.5"
              @keydown.enter.prevent="addWord(u, ui)"
            />
            <input
              v-model="quick[ui].emoji"
              type="text"
              placeholder="🍎"
              class="input-box !w-14 !py-1.5 text-center text-lg"
              @keydown.enter.prevent="addWord(u, ui)"
            />
            <button type="button" class="mini-btn admin-touch-btn !px-3.5 !py-2" @click="addWord(u, ui)">＋ 添加单词</button>
            <button
              type="button"
              class="mini-btn !px-3 !py-1.5 ml-auto touch-hit-expand"
              :class="bulkOpen === ui ? '!text-orange-600 !border-orange-300 !bg-orange-50' : ''"
              @click="toggleBulk(ui, u)"
            >
              批量编辑
            </button>
          </div>

          <div v-if="bulkOpen === ui" class="mt-2.5">
            <div class="text-xs text-orange-800/80 mb-1.5">每行一个：<span class="font-mono">单词 | 中文释义 | 表情（可省略）</span>，应用后将替换本单元全部 {{ u.words.length }} 个单词</div>
            <textarea
              v-model="bulkText"
              rows="5"
              class="w-full rounded-lg border border-orange-200 bg-white px-3 py-2 text-sm leading-6 text-stone-800 outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100 font-mono"
            ></textarea>
            <div class="mt-2 flex items-center gap-2">
              <button type="button" class="mini-btn !bg-orange-500 !text-white !border-orange-500 hover:!bg-orange-600" @click="applyBulk(u)">应用</button>
              <button type="button" class="mini-btn" @click="bulkOpen = ''">取消</button>
            </div>
          </div>
        </div>

        <!-- 单元核心句型（keySentences） -->
        <div v-if="Array.isArray(u.keySentences) && u.keySentences.length" class="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 space-y-2 text-xs">
          <div class="font-extrabold text-indigo-800">💬 单元核心句型（{{ u.keySentences.length }} 句）</div>
          <div v-for="(ks, ki) in u.keySentences" :key="ki" class="grid grid-cols-1 sm:grid-cols-[1.4fr_1fr_auto] gap-1.5 items-center">
            <input v-model="ks.en" type="text" placeholder="英文句型" class="rounded-lg border border-indigo-200 bg-white px-2 py-1 text-xs" />
            <input v-model="ks.cn" type="text" placeholder="中文翻译" class="rounded-lg border border-indigo-200 bg-white px-2 py-1 text-xs" />
            <button type="button" class="mini-btn admin-touch-btn hover:text-rose-600" @click="u.keySentences.splice(ki, 1)">✕</button>
          </div>
        </div>
      </div>
    </div>

    <div v-if="!units.length" class="rounded-2xl border border-dashed border-[#D9CCB7] bg-white/60 py-12 text-center text-stone-400">
      还没有英语单元，点击右上角「添加单元」
    </div>
  </div>
</template>

<script setup>
import { computed, inject, reactive, ref } from 'vue'
import { nextUnitId } from '../utils.js'

const props = defineProps({
  units: { type: Array, required: true },
})
const notify = inject('notify', () => {})

const quick = reactive({})
const bulkOpen = ref(-1)
const bulkText = ref('')

function ensureQuick(ui) {
  if (!quick[ui]) quick[ui] = { word: '', cn: '', emoji: '🌟' }
  return quick[ui]
}
props.units.forEach((_, i) => ensureQuick(i))

const totalWords = computed(() => props.units.reduce((sum, u) => sum + (u.words?.length || 0), 0))

const dupWords = computed(() => {
  const seen = new Map()
  for (const u of props.units) {
    for (const w of u.words) {
      const key = String(w.word || '').trim().toLowerCase()
      if (!key) continue
      seen.set(key, (seen.get(key) || 0) + 1)
    }
  }
  return [...seen.entries()].filter(([, n]) => n > 1).map(([w]) => w)
})
const wordDupSet = computed(() => new Set(dupWords.value))

function addUnit() {
  props.units.push({
    id: nextUnitId(props.units),
    title: `Unit ${props.units.length + 1} 新单元`,
    words: [],
  })
  ensureQuick(props.units.length - 1)
}

function removeUnit(ui) {
  props.units.splice(ui, 1)
  delete quick[ui]
  bulkOpen.value = -1
}

function moveUnit(ui, delta) {
  const target = ui + delta
  if (target < 0 || target >= props.units.length) return
  const [item] = props.units.splice(ui, 1)
  props.units.splice(target, 0, item)
  bulkOpen.value = -1
}

function addWord(u, ui) {
  const q = ensureQuick(ui)
  const word = q.word.trim()
  const cn = q.cn.trim()
  if (!word || !cn) {
    notify('请填写英文单词与中文释义', 'warning')
    return
  }
  u.words.push({ word, cn, emoji: Array.from(q.emoji.trim() || '🌟').slice(0, 8).join('') || '🌟' })
  q.word = ''
  q.cn = ''
  q.emoji = '🌟'
}

function toggleBulk(ui, u) {
  if (bulkOpen.value === ui) {
    bulkOpen.value = -1
    return
  }
  bulkOpen.value = ui
  bulkText.value = u.words.map((w) => [w.word, w.cn, w.emoji].filter(Boolean).join(' | ')).join('\n')
}

function applyBulk(u) {
  const words = []
  let skipped = 0
  for (const line of bulkText.value.split(/\r?\n/)) {
    const text = line.trim()
    if (!text) continue
    const parts = text.split(/\s*[|｜\t]\s*/)
    const word = (parts[0] || '').trim()
    const cn = (parts[1] || '').trim()
    const emoji = (parts[2] || '🌟').trim() || '🌟'
    if (!word) {
      skipped++
      continue
    }
    words.push({ word, cn, emoji: Array.from(emoji).slice(0, 8).join('') })
  }
  u.words = words
  bulkOpen.value = -1
  notify(`已更新为 ${words.length} 个单词${skipped ? `，忽略 ${skipped} 行无效内容` : ''}`, 'info')
}
</script>
