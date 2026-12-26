<template>
  <div v-if="open" role="dialog" aria-modal="true" aria-label="探索馆 JSON 批量导入" class="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-3 sm:p-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))]" @click.self="emit('close')">
    <div class="bg-white rounded-3xl border-2 border-[#EDE3D3] shadow-2xl w-full max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden">
      <div class="px-5 py-4 border-b border-[#F0E7D8] flex items-center justify-between gap-2 shrink-0">
        <div>
          <h3 class="text-base font-extrabold text-stone-800">📥 探索馆 JSON 批量导入</h3>
          <p class="text-xs text-stone-400 mt-0.5">支持粘贴 JSON 或上传 .json 文件（数组或 { items: [...] }）</p>
        </div>
        <button type="button" aria-label="关闭" class="admin-touch-btn inline-flex items-center justify-center w-9 h-9 rounded-xl bg-stone-100 text-stone-500 font-bold" @click="emit('close')">×</button>
      </div>

      <div class="flex-1 overflow-y-auto thin-scroll p-5 space-y-4">
        <div class="flex flex-wrap items-center gap-2 text-xs">
          <label class="admin-touch-btn btn-ghost !py-2 !text-xs cursor-pointer">
            📂 选择 .json 文件
            <input type="file" accept=".json,application/json" class="hidden" @change="onPickFile" />
          </label>
          <select v-model="mode" class="rounded-xl border border-[#E5D9C6] bg-white px-3 py-2 text-xs font-bold text-stone-700">
            <option value="merge">冲突策略：merge（同 ID 覆盖更新）</option>
            <option value="skip">冲突策略：skip（同 ID 跳过）</option>
          </select>
          <button type="button" class="admin-touch-btn btn-ghost !py-2 !text-xs ml-auto" @click="copyPrompt">
            📋 复制 AI 批量生成提示词
          </button>
        </div>

        <textarea
          v-model="rawText"
          rows="8"
          placeholder='[ { "id": "custom_science_aurora", "category": "science", "title": "极光为什么会发光？", ... } ]'
          class="w-full rounded-2xl border border-[#E5D9C6] bg-[#FFFDF9] p-3 text-xs font-mono leading-relaxed text-stone-700 outline-none focus:border-orange-400"
        ></textarea>

        <div v-if="parseErr" class="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
          {{ parseErr }}
        </div>

        <div v-if="preview" class="rounded-2xl border border-[#E5D9C6] bg-[#FBF7EF] p-4 space-y-2.5">
          <div class="flex flex-wrap items-center gap-2 text-xs font-extrabold">
            <span class="px-2.5 py-1 rounded-full bg-white border border-stone-200 text-stone-700">共 {{ preview.summary.total }} 篇</span>
            <span class="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700">将新增 {{ preview.summary.inserted }}</span>
            <span class="px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-sky-700">将更新 {{ preview.summary.updated }}</span>
            <span class="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700">将跳过 {{ preview.summary.skipped }}</span>
            <span v-if="preview.summary.invalid" class="px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700">校验失败 {{ preview.summary.invalid }}</span>
          </div>
          <ul v-if="preview.errors?.length" class="max-h-36 overflow-y-auto thin-scroll space-y-1 text-xs text-rose-700">
            <li v-for="(err, idx) in preview.errors" :key="idx" class="bg-white rounded-lg border border-rose-200 px-3 py-1.5">
              <b>第 {{ err.index + 1 }} 条</b>{{ err.id ? ` (${err.id})` : '' }}：{{ err.messages.join('；') }}
            </li>
          </ul>
        </div>
      </div>

      <div class="px-5 py-3 border-t border-[#F0E7D8] flex flex-wrap items-center justify-end gap-2 shrink-0">
        <button type="button" class="admin-touch-btn btn-ghost !py-2 !text-xs" @click="emit('close')">取消</button>
        <button type="button" class="admin-touch-btn btn-ghost !py-2 !text-xs" :disabled="busy || !rawText.trim()" @click="runImport(true)">
          🔍 先校验预览（Dry Run）
        </button>
        <button type="button" class="admin-touch-btn btn-primary !py-2 !text-xs" :disabled="busy || !rawText.trim()" @click="runImport(false)">
          {{ busy ? '导入中...' : '✅ 确认导入' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { inject, ref, toRef } from 'vue'
import { api } from '../api.js'
import { useAdminDialog } from '../composables/useAdminDialog.js'

const props = defineProps({
  open: { type: Boolean, default: false },
})
const emit = defineEmits(['close', 'imported'])
useAdminDialog(toRef(props, 'open'), () => emit('close'))
const notify = inject('notify', () => {})

const rawText = ref('')
const mode = ref('merge')
const busy = ref(false)
const parseErr = ref('')
const preview = ref(null)

const AI_PROMPT = `请按以下 JSON 数组格式生成 10 篇小学生原创科普条目（分类限 science/space/history/geo/coding/reading/art/life）：
每篇包含：
- id: 小写字母数字下划线（如 custom_science_aurora）
- category: 8 大分类之一
- title: 4-22 字趣味中文标题
- icon: 1 个基础 Emoji
- summary: 1-2 句简介（<=48 字）
- grades: '1-2 年级' | '1-3 年级' | '3-4 年级' | '3-6 年级' | '5-6 年级'
- durationMin: 2-6 整数
- difficulty: '轻松' | '进阶' | '挑战'
- rewardStars: 轻松3/进阶4/挑战5
- tags: 2-4 个中文检索词数组
- source: '原创科普编写'
- points: 3-4 条核心科普要点（每条 18-55 字）
- offlineTask: 安全的居家小实践（严禁明火/强酸碱/刀具）
- challenge: 4 选 1：
  1) { type: 'quiz', prompt, options: [4项], answer: '与options某项完全相同的字符串', explain }
  2) { type: 'order', prompt, items: [4项正确顺序] }
  3) { type: 'judge', prompt, statements: [{ text, isTrue: true/false, explain }] }
  4) { type: 'match', prompt, pairs: [{ left, right }] }
- status: 'published'
- seasonalTag: 可选，如 '冬至' / '立春' / ''
只输出纯 JSON 数组，不要多余解释。`

function parseItems() {
  parseErr.value = ''
  let data
  try {
    data = JSON.parse(rawText.value)
  } catch (err) {
    parseErr.value = `JSON 解析失败：${err.message}`
    return null
  }
  const items = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : null
  if (!items || !items.length) {
    parseErr.value = '请提供非空 JSON 数组或包含 items 数组的对象'
    return null
  }
  return items
}

async function onPickFile(ev) {
  const file = ev.target.files?.[0]
  if (!file) return
  try {
    rawText.value = await file.text()
    preview.value = null
    parseErr.value = ''
  } finally {
    ev.target.value = ''
  }
}

async function copyPrompt() {
  try {
    await navigator.clipboard.writeText(AI_PROMPT)
    notify('已复制 AI 批量生成 Prompt 模板')
  } catch {
    notify('复制失败，请手动授权剪贴板', 'warning')
  }
}

async function runImport(dryRun) {
  const items = parseItems()
  if (!items) return
  busy.value = true
  try {
    const res = await api('/admin/explore/import', {
      method: 'POST',
      body: JSON.stringify({ items, mode: mode.value, dryRun }),
    })
    preview.value = res
    if (!dryRun) {
      notify(`导入完成：新增 ${res.summary.inserted}，更新 ${res.summary.updated}，跳过 ${res.summary.skipped}`, res.summary.invalid ? 'warning' : 'success')
      emit('imported')
      if (!res.summary.invalid) emit('close')
    }
  } catch (err) {
    parseErr.value = err.message || '请求失败'
  } finally {
    busy.value = false
  }
}
</script>
