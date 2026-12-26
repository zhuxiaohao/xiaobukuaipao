<template>
  <div v-if="open" role="dialog" aria-modal="true" aria-label="批量导入真题试卷 JSON" class="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-5" @click.self="emit('close')">
    <div class="bg-[#FAF6ED] border-2 border-amber-200 rounded-3xl shadow-2xl w-full max-w-3xl max-h-[90dvh] flex flex-col overflow-hidden">
      <div class="px-5 py-4 bg-white border-b border-stone-200 flex items-center justify-between gap-2">
        <div>
          <h3 class="text-base sm:text-lg font-extrabold text-stone-800">📥 批量导入真题试卷 JSON</h3>
          <p class="text-xs text-stone-500 mt-0.5">支持 Dry Run 预校验与一键合并入库，自动拦截非法字段与不安全片段</p>
        </div>
        <button
          type="button"
          aria-label="关闭"
          class="admin-touch-btn min-w-[44px] min-h-[44px] rounded-xl text-stone-500 hover:bg-stone-100 text-xl font-bold"
          @click="emit('close')"
        >
          ×
        </button>
      </div>

      <div class="flex-1 overflow-y-auto p-5 space-y-4">
        <!-- 拍照转试卷 Prompt 一键复制 -->
        <div class="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2">
          <div class="text-xs text-amber-900 leading-relaxed">
            <span class="font-extrabold">📸 拍照/PDF 转电子卷技巧：</span>
            把学校纸质卷或公开真题发给任意大模型，附上标准 Schema Prompt 即可生成可直接粘贴导入的 JSON。
          </div>
          <button
            type="button"
            class="admin-touch-btn min-h-[44px] px-3.5 py-2 rounded-xl bg-amber-500 text-white text-xs font-extrabold shrink-0"
            @click="copyPrompt"
          >
            📋 复制拍照转试卷 Prompt
          </button>
        </div>

        <div class="flex flex-wrap items-center gap-3 text-xs font-bold text-stone-700">
          <label class="inline-flex items-center gap-1.5 cursor-pointer">
            <input v-model="mode" type="radio" value="merge" class="accent-amber-500" />
            同 ID 覆盖更新（merge）
          </label>
          <label class="inline-flex items-center gap-1.5 cursor-pointer">
            <input v-model="mode" type="radio" value="skip" class="accent-amber-500" />
            同 ID 跳过（skip）
          </label>
        </div>

        <textarea
          v-model="rawJson"
          rows="10"
          placeholder='粘贴 JSON 数组 [ { "id": "ext_math_...", ... } ] 或 { "papers": [ ... ] }'
          class="w-full rounded-2xl border-2 border-stone-200 bg-white p-3 font-mono text-xs outline-none focus:border-amber-500"
        ></textarea>

        <div v-if="parseError" class="rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold px-3 py-2">
          ⛔ {{ parseError }}
        </div>

        <!-- Dry Run 预览结果 -->
        <div v-if="preview" class="bg-white border border-stone-200 rounded-2xl p-4 space-y-2.5 text-xs">
          <div class="flex flex-wrap items-center gap-2 font-extrabold">
            <span>{{ preview.dryRun ? '🔍 预校验结果（未写入）' : '✅ 正式导入结果' }}</span>
            <span class="px-2 py-0.5 rounded-full bg-stone-100 text-stone-700">共 {{ preview.summary.total }} 套</span>
            <span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">新增 {{ preview.summary.inserted }}</span>
            <span class="px-2 py-0.5 rounded-full bg-sky-100 text-sky-700">更新 {{ preview.summary.updated }}</span>
            <span class="px-2 py-0.5 rounded-full bg-stone-100 text-stone-500">跳过 {{ preview.summary.skipped }}</span>
            <span v-if="preview.summary.invalid" class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">失败 {{ preview.summary.invalid }}</span>
          </div>
          <div class="max-h-48 overflow-y-auto divide-y divide-stone-100">
            <div v-for="r in preview.results" :key="`${r.index}-${r.id}`" class="py-1.5 flex items-start justify-between gap-2">
              <div class="min-w-0">
                <span class="font-mono text-stone-500">#{{ r.index + 1 }}</span>
                <span class="font-bold text-stone-800 ml-1">{{ r.title || r.id || '(无ID)' }}</span>
                <span v-if="r.questionCount" class="text-stone-400 ml-1">({{ r.questionCount }}题)</span>
                <div v-if="r.errors?.length" class="text-rose-600 mt-0.5">{{ r.errors.join('；') }}</div>
              </div>
              <span
                class="shrink-0 font-extrabold px-2 py-0.5 rounded-full"
                :class="r.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'"
              >
                {{ r.action }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div class="px-5 py-3.5 bg-white border-t border-stone-200 flex flex-wrap items-center justify-end gap-2">
        <button type="button" class="admin-touch-btn min-h-[44px] px-4 py-2 rounded-xl bg-stone-100 text-stone-700 text-xs font-extrabold" @click="emit('close')">
          取消
        </button>
        <button
          type="button"
          :disabled="busy"
          class="admin-touch-btn min-h-[44px] px-4 py-2 rounded-xl bg-sky-500 text-white text-xs font-extrabold disabled:opacity-50"
          @click="submitImport(true)"
        >
          🔍 Dry Run 预校验
        </button>
        <button
          type="button"
          :disabled="busy"
          class="admin-touch-btn min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold disabled:opacity-50"
          @click="submitImport(false)"
        >
          ✅ 正式导入入库
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { inject, ref, toRef } from 'vue'
import { useAdminDialog } from '../composables/useAdminDialog.js'
import { api } from '../api.js'

const OCR_PROMPT = `请把下面试卷内容转换为严格符合小步成长乐园 Schema 的 JSON 数组，不要输出多余解释文字：
[
  {
    "id": "ext_math_g1_s1_custom_01",
    "subject": "math",
    "termId": "g1_s1",
    "paperType": "final",
    "title": "一年级上册数学真题精选卷（一）",
    "source": "公开教研精选 / 家长录入",
    "difficulty": "标准",
    "durationMin": 40,
    "status": "published",
    "pinned": false,
    "sections": [
      {
        "title": "一、仔细选一选",
        "pointsEach": 5,
        "questions": [
          {
            "type": "choice",
            "prompt": "比 9 大 5 的数是（ ）。",
            "passage": "",
            "audioText": "",
            "options": ["12", "13", "14", "15"],
            "answer": 2,
            "explain": "9 + 5 = 14。"
          }
        ]
      }
    ]
  }
]
要求：id 仅用小写字母/数字/_/-；subject 仅限 math|chinese|english；termId 仅限 g1_s1~g6_s2；type 仅限 choice|judge|fill|reading；choice/reading 的 answer 为 0-based 整数索引且 options 含 2-4 个不重复选项。`

const props = defineProps({
  open: { type: Boolean, default: false },
})
const emit = defineEmits(['close', 'imported'])
useAdminDialog(toRef(props, 'open'), () => emit('close'))
const notify = inject('notify', () => {})

const rawJson = ref('')
const mode = ref('merge')
const busy = ref(false)
const parseError = ref('')
const preview = ref(null)

async function copyPrompt() {
  try {
    await navigator.clipboard.writeText(OCR_PROMPT)
    notify('已复制拍照转试卷 Prompt 到剪贴板')
  } catch {
    notify('复制失败，请检查浏览器剪贴板权限', 'warning')
  }
}

async function submitImport(dryRun) {
  parseError.value = ''
  let parsed
  try {
    parsed = JSON.parse(rawJson.value || '')
  } catch (err) {
    parseError.value = `JSON 解析失败：${err.message}`
    return
  }
  const papers = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.papers) ? parsed.papers : null
  if (!papers || !papers.length) {
    parseError.value = '请提供非空数组 [ ... ] 或包含 papers 数组的对象'
    return
  }
  busy.value = true
  try {
    const res = await api('/admin/papers/import', {
      method: 'POST',
      body: { papers, mode: mode.value, dryRun },
    })
    preview.value = res
    if (dryRun) {
      notify(`预校验完成：新增 ${res.summary.inserted} / 更新 ${res.summary.updated} / 失败 ${res.summary.invalid}`, res.summary.invalid ? 'warning' : 'success')
    } else {
      notify(`导入完成：新增 ${res.summary.inserted}，更新 ${res.summary.updated}，跳过 ${res.summary.skipped}`)
      emit('imported')
    }
  } catch (err) {
    parseError.value = err?.message || '导入请求失败'
  } finally {
    busy.value = false
  }
}
</script>
