<template>
  <div class="space-y-5">
    <!-- 头部 -->
    <section class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
      <div class="min-w-0">
        <div class="text-xs font-semibold text-stone-400 mb-1.5 flex items-center gap-1.5">
          <span>学段题库</span>
          <span class="text-stone-300">/</span>
          <span class="text-stone-500">{{ term.label }}</span>
        </div>
        <div class="flex flex-wrap items-center gap-2.5">
          <span class="w-11 h-11 rounded-2xl bg-white border border-[#EADFCB] shadow-sm flex items-center justify-center text-2xl">
            {{ termEmoji(term.id) }}
          </span>
          <h1 class="text-2xl font-extrabold tracking-tight text-stone-800">{{ term.label }}</h1>
          <span class="rounded-md bg-stone-800/90 text-amber-50 text-[11px] font-mono px-2 py-0.5">{{ term.id }}</span>
          <span class="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold px-2.5 py-0.5">
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>前台生效中
          </span>
        </div>
        <p class="mt-2 text-sm text-stone-500">
          已发布数据：语文 {{ term.stats.chineseUnits }} 单元 · {{ term.stats.lessons }} 课 · {{ term.stats.chars }} 字 · {{ term.stats.poems }} 首古诗；英语 {{ term.stats.englishUnits }} 单元 · {{ term.stats.words }} 词；拼读 {{ term.stats.phonics }} 卡
        </p>
      </div>

      <div class="shrink-0 flex flex-col items-start lg:items-end gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" class="btn-ghost" :disabled="!dirty || saving" @click="$emit('discard')">放弃修改</button>
          <button type="button" class="btn-primary !px-5" :disabled="!dirty || saving" @click="$emit('save')">
            <span v-if="saving" class="inline-block w-3.5 h-3.5 rounded-full border-2 border-white/40 border-t-white animate-spin"></span>
            {{ saving ? '保存中...' : '保存并发布' }}
          </button>
        </div>
        <div class="text-xs font-semibold" :class="dirty ? 'text-orange-600' : 'text-emerald-600'">
          {{ dirty ? '● 有未保存的修改，保存后学生端刷新即可看到' : '✓ 所有修改均已保存并发布' }}
        </div>
      </div>
    </section>

    <!-- 校验错误 -->
    <section v-if="errors.length" class="rounded-2xl border border-rose-200 bg-rose-50/80 p-4">
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-sm font-extrabold text-rose-700 flex items-center gap-1.5">⚠️ 保存失败，请修正以下 {{ errors.length }} 项问题</h2>
        <button type="button" class="text-xs font-bold text-rose-500 hover:text-rose-700" @click="$emit('dismiss-errors')">知道了</button>
      </div>
      <ul class="mt-2 space-y-1 max-h-48 overflow-y-auto thin-scroll pr-1">
        <li v-for="(msg, i) in errors" :key="i" class="text-[13px] leading-relaxed text-rose-700 flex gap-1.5">
          <span class="text-rose-400 shrink-0">•</span><span>{{ msg }}</span>
        </li>
      </ul>
    </section>

    <!-- 选项卡 + 内容 -->
    <section class="card overflow-hidden">
      <div class="flex flex-wrap gap-1 border-b border-[#F0E7D8] bg-[#FBF7EF] px-2 pt-2">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          class="px-4 py-2.5 text-sm font-bold rounded-t-xl transition flex items-center gap-1.5 border-b-2 -mb-px"
          :class="
            activeTab === tab.id
              ? 'bg-white text-orange-600 border-orange-500'
              : 'text-stone-500 border-transparent hover:text-stone-700 hover:bg-white/50'
          "
          @click="activeTab = tab.id"
        >
          <span>{{ tab.emoji }}</span>
          <span>{{ tab.label }}</span>
          <span class="text-[11px] font-semibold text-stone-400">{{ tab.count }}</span>
        </button>
      </div>

      <div class="p-3 sm:p-5">
        <ChinesePanel v-if="activeTab === 'chinese'" :units="draft.chineseUnits" />
        <PoemPanel v-else-if="activeTab === 'poems'" :poems="draft.poems" />
        <EnglishPanel v-else-if="activeTab === 'english'" :units="draft.englishUnits" />
        <PhonicsPanel v-else-if="activeTab === 'phonics'" :phonics="draft.phonics" />
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import ChinesePanel from './ChinesePanel.vue'
import PoemPanel from './PoemPanel.vue'
import EnglishPanel from './EnglishPanel.vue'
import PhonicsPanel from './PhonicsPanel.vue'
import { termEmoji } from '../utils.js'

const props = defineProps({
  term: { type: Object, required: true },
  draft: { type: Object, required: true },
  errors: { type: Array, default: () => [] },
  saving: { type: Boolean, default: false },
  dirty: { type: Boolean, default: false },
})
defineEmits(['save', 'discard', 'dismiss-errors'])

const activeTab = ref('chinese')

const draftChars = computed(() =>
  props.draft.chineseUnits.reduce((sum, u) => sum + u.lessons.reduce((n, l) => n + l.chars.length, 0), 0),
)
const draftWords = computed(() => props.draft.englishUnits.reduce((sum, u) => sum + u.words.length, 0))

const tabs = computed(() => [
  { id: 'chinese', emoji: '📖', label: '语文单元', count: `${props.draft.chineseUnits.length} 单元 · ${draftChars.value} 字` },
  { id: 'poems', emoji: '🎋', label: '古诗', count: `${props.draft.poems.length} 首` },
  { id: 'english', emoji: '🔤', label: '英语词汇', count: `${props.draft.englishUnits.length} 单元 · ${draftWords.value} 词` },
  { id: 'phonics', emoji: '🧩', label: '自然拼读', count: `${props.draft.phonics.length} 张` },
])
</script>
