<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-2 text-sm">
        <span class="inline-flex items-center gap-1 rounded-full bg-white border border-[#EDE3D3] px-3 py-1 font-semibold text-stone-700">
          🧩 {{ phonics.length }} 张拼读卡
        </span>
        <span class="text-xs text-stone-400">字母拆分与逐个字母朗读自动生成，仅需维护单词、中文与表情</span>
      </div>
      <button type="button" class="btn-primary" @click="addCard">＋ 添加拼读卡</button>
    </div>

    <div v-if="dupWords.length" class="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-sm text-amber-800 flex items-start gap-2">
      <span class="mt-0.5">⚠️</span>
      <div>发现重复的拼读单词：<span class="font-semibold">{{ dupWords.join('、') }}</span></div>
    </div>

    <div class="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
      <div v-for="(p, pi) in phonics" :key="pi" class="card p-3.5 flex flex-col gap-2.5">
        <div class="flex items-center gap-2">
          <input
            v-model="p.emoji"
            type="text"
            aria-label="表情"
            placeholder="🌟"
            class="w-12 h-12 shrink-0 rounded-xl border border-[#E5D9C6] bg-[#FCFAF5] text-center text-2xl outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
          />
          <input
            :value="p.word"
            type="text"
            aria-label="拼读单词"
            placeholder="小写英文，如 frog"
            class="input-box !text-lg !font-extrabold !tracking-wide flex-1 min-w-0"
            @input="setWord(p, $event.target.value)"
          />
          <button type="button" class="mini-btn hover:text-rose-600 hover:border-rose-200" title="删除拼读卡" @click="phonics.splice(pi, 1)">✕</button>
        </div>

        <div class="flex items-center gap-1.5 min-h-[30px]">
          <span
            v-for="(letter, li) in p.word.split('')"
            :key="li"
            class="w-7 h-7 rounded-lg bg-violet-50 border border-violet-200 text-violet-700 font-extrabold text-sm flex items-center justify-center"
          >
            {{ letter }}
          </span>
          <span v-if="!p.word" class="text-xs text-stone-300">输入单词后自动拆出字母</span>
          <span v-if="p.word.length > 15" class="text-[11px] text-rose-500 font-semibold">最多 15 个字母</span>
        </div>

        <input v-model="p.cn" type="text" aria-label="中文释义" placeholder="中文释义，如 青蛙" class="input-box !py-1.5" />
      </div>
    </div>

    <div v-if="!phonics.length" class="rounded-2xl border border-dashed border-[#D9CCB7] bg-white/60 py-12 text-center text-stone-400">
      还没有自然拼读卡，点击右上角「添加拼读卡」
    </div>
  </div>
</template>

<script setup>
import { computed, inject } from 'vue'

const props = defineProps({
  phonics: { type: Array, required: true },
})
const notify = inject('notify', () => {})

const dupWords = computed(() => {
  const seen = new Map()
  for (const p of props.phonics) {
    const w = String(p.word || '').trim().toLowerCase()
    if (!w) continue
    seen.set(w, (seen.get(w) || 0) + 1)
  }
  return [...seen.entries()].filter(([, n]) => n > 1).map(([w]) => w)
})

function setWord(card, value) {
  card.word = String(value || '').toLowerCase().replace(/[^a-z]/g, '').slice(0, 15)
}

function addCard() {
  props.phonics.push({ word: '', cn: '', emoji: '🌟' })
  notify('已添加一张空白拼读卡，请填写单词与中文', 'info')
}
</script>
