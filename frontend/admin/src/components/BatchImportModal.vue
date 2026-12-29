<template>
  <div v-if="open" role="dialog" aria-modal="true" aria-label="批量导入向导" class="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-3 sm:p-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))]" @click.self="emit('close')">
    <div class="bg-white rounded-3xl border-2 border-[#EDE3D3] shadow-2xl w-full max-w-2xl max-h-[88dvh] flex flex-col overflow-hidden">
      <div class="px-5 py-4 border-b border-[#F0E7D8] flex items-center justify-between gap-2">
        <div>
          <h3 class="text-base font-extrabold text-stone-800">📋 批量导入向导（CSV / 竖线表格）</h3>
          <p class="text-xs text-stone-400 mt-0.5">支持格式：每行 <span class="font-mono">英文 | 中文 | 表情</span>（英语）或单汉字序列（语文）</p>
        </div>
        <button type="button" aria-label="关闭" class="admin-touch-btn inline-flex items-center justify-center w-9 h-9 rounded-xl bg-stone-100 text-stone-500 font-bold" @click="emit('close')">×</button>
      </div>

      <div class="p-5 space-y-3 overflow-y-auto thin-scroll flex-1">
        <div class="flex items-center gap-2 text-xs">
          <button
            type="button"
            class="px-3 py-1.5 rounded-xl font-bold border touch-hit-expand"
            :class="mode === 'english' ? 'bg-sky-500 text-white border-sky-500' : 'bg-white text-stone-600 border-stone-200'"
            @click="mode = 'english'"
          >
            英语词汇
          </button>
          <button
            type="button"
            class="px-3 py-1.5 rounded-xl font-bold border touch-hit-expand"
            :class="mode === 'chinese' ? 'bg-orange-500 text-white border-orange-500' : 'bg-white text-stone-600 border-stone-200'"
            @click="mode = 'chinese'"
          >
            语文生字
          </button>
        </div>

        <textarea
          v-model="rawText"
          rows="6"
          class="w-full rounded-2xl border-2 border-stone-200 p-3 text-xs font-mono outline-none focus:border-orange-400"
          :placeholder="mode === 'english' ? 'apple | 苹果 | 🍎\nbook, 书本, 📘' : '春 风 花 草 雨 雪'"
        ></textarea>

        <div v-if="parsed.rows.length" class="space-y-1.5">
          <div class="text-xs font-bold text-stone-600 flex items-center gap-3">
            <span>共解析 {{ parsed.rows.length }} 条</span>
            <span class="text-emerald-600">有效 {{ parsed.validCount }}</span>
            <span v-if="parsed.dupCount" class="text-amber-600">重复 {{ parsed.dupCount }}</span>
            <span v-if="parsed.errCount" class="text-rose-600">非法 {{ parsed.errCount }}</span>
          </div>
          <div class="max-h-40 overflow-y-auto thin-scroll border border-stone-200 rounded-xl divide-y divide-stone-100 text-xs">
            <div v-for="(r, i) in parsed.rows" :key="i" class="px-3 py-1.5 flex items-center justify-between gap-2" :class="r.error ? 'bg-rose-50' : r.duplicate ? 'bg-amber-50' : 'bg-white'">
              <span class="font-mono text-stone-700 truncate">{{ r.display }}</span>
              <span class="shrink-0 font-bold" :class="r.error ? 'text-rose-600' : r.duplicate ? 'text-amber-600' : 'text-emerald-600'">
                {{ r.error || (r.duplicate ? '重复' : '可导入') }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div class="px-5 py-3 border-t border-[#F0E7D8] flex items-center justify-end gap-2">
        <button type="button" class="admin-touch-btn btn-ghost !py-2 !text-xs" @click="emit('close')">取消</button>
        <button
          type="button"
          class="admin-touch-btn btn-primary !py-2 !text-xs touch-hit-expand"
          :disabled="!parsed.validCount"
          @click="confirm"
        >
          确认导入 {{ parsed.validCount }} 条有效数据
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, toRef } from 'vue'
import { useAdminDialog } from '../composables/useAdminDialog.js'

const props = defineProps({
  open: { type: Boolean, default: false },
  existingWords: { type: Array, default: () => [] },
  existingChars: { type: Array, default: () => [] },
})
const emit = defineEmits(['close', 'import'])
useAdminDialog(toRef(props, 'open'), () => emit('close'))

const mode = ref('english')
const rawText = ref('')

const parsed = computed(() => {
  const rows = []
  const seen = new Set()
  if (mode.value === 'english') {
    const existed = new Set(props.existingWords.map((w) => String(w || '').toLowerCase()))
    const lines = rawText.value.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    for (const line of lines) {
      const parts = line.split(/[|,，\t]/).map((s) => s.trim())
      const word = parts[0] || ''
      const cn = parts[1] || ''
      const emoji = parts[2] || '📝'
      const low = word.toLowerCase()
      let error = ''
      if (!/^[a-zA-Z][a-zA-Z\s'-]*$/.test(word)) error = '非法英文'
      else if (!cn) error = '缺少中文'
      const duplicate = !error && (existed.has(low) || seen.has(low))
      if (!error) seen.add(low)
      rows.push({ value: { word, cn, emoji }, display: `${word} | ${cn} | ${emoji}`, error, duplicate })
    }
  } else {
    const existed = new Set(props.existingChars)
    const tokens = rawText.value.replace(/[\s,，|；;、]+/g, '').split('').filter(Boolean)
    for (const ch of tokens) {
      const error = /^[\u4e00-\u9fa5]$/.test(ch) ? '' : '非单个汉字'
      const duplicate = !error && (existed.has(ch) || seen.has(ch))
      if (!error) seen.add(ch)
      rows.push({ value: ch, display: ch, error, duplicate })
    }
  }
  const validItems = rows.filter((r) => !r.error && !r.duplicate).map((r) => r.value)
  return {
    rows,
    validItems,
    validCount: validItems.length,
    dupCount: rows.filter((r) => r.duplicate).length,
    errCount: rows.filter((r) => r.error).length,
  }
})

function confirm() {
  if (!parsed.value.validCount) return
  emit('import', { mode: mode.value, items: parsed.value.validItems })
  rawText.value = ''
  emit('close')
}
</script>
