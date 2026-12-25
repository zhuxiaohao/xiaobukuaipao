<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-2 text-sm">
        <span class="inline-flex items-center gap-1 rounded-full bg-white border border-[#EDE3D3] px-3 py-1 font-semibold text-stone-700">
          🎋 {{ poems.length }} 首古诗
        </span>
        <span class="text-xs text-stone-400">每行一句；保存后由服务端自动生成逐字拼音与朗读全文</span>
      </div>
      <button type="button" class="btn-primary" @click="addPoem">＋ 添加古诗</button>
    </div>

    <div class="grid gap-4 grid-cols-1 lg:grid-cols-2">
      <div v-for="(poem, pi) in poems" :key="pi" class="card p-4 flex flex-col gap-2.5">
        <div class="flex items-center gap-2">
          <span class="w-7 h-7 shrink-0 rounded-lg bg-rose-50 text-rose-500 text-xs font-extrabold flex items-center justify-center border border-rose-100">
            {{ pi + 1 }}
          </span>
          <input
            v-model="poem.title"
            type="text"
            aria-label="古诗标题"
            placeholder="诗名，如：咏鹅"
            class="input-flat flex-1 min-w-0 text-base font-extrabold text-stone-800"
          />
          <button type="button" class="mini-btn hover:text-rose-600 hover:border-rose-200" title="删除这首诗" @click="removePoem(pi)">删除</button>
        </div>

        <input
          v-model="poem.author"
          type="text"
          aria-label="作者"
          placeholder="作者，如：【唐】骆宾王"
          class="input-box !py-1.5 !text-xs !text-stone-600"
        />

        <textarea
          :value="poem.lines.join('\n')"
          rows="4"
          aria-label="古诗正文"
          placeholder="每行一句，如：&#10;鹅，鹅，鹅，&#10;曲项向天歌。"
          class="w-full rounded-xl border border-[#E5D9C6] bg-[#FCFAF5] px-3 py-2 text-base leading-8 tracking-wide text-stone-800 outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100 resize-y font-serif"
          @input="setLines(poem, $event.target.value)"
        ></textarea>
        <div class="text-[11px] text-stone-400 leading-relaxed">
          当前 {{ poemLineCount(poem) }} 行 · 保存后自动生成拼音与朗读文本（如「曲项」多音字已内置校正）
        </div>
      </div>
    </div>

    <div v-if="!poems.length" class="rounded-2xl border border-dashed border-[#D9CCB7] bg-white/60 py-12 text-center text-stone-400">
      还没有古诗，点击右上角「添加古诗」
    </div>
  </div>
</template>

<script setup>
import { inject } from 'vue'

const props = defineProps({
  poems: { type: Array, required: true },
})
const notify = inject('notify', () => {})

function setLines(poem, text) {
  poem.lines = String(text).split('\n')
}

function poemLineCount(poem) {
  return poem.lines.filter((l) => l.trim()).length
}

function addPoem() {
  props.poems.push({ title: '新古诗', author: '', lines: [''] })
}

function removePoem(pi) {
  const poem = props.poems[pi]
  props.poems.splice(pi, 1)
  notify(`已从草稿移除《${poem?.title || '未命名'}》，保存后生效`, 'info')
}
</script>
