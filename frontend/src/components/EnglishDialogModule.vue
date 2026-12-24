<template>
  <section class="space-y-4">
    <!-- 顶部说明 + 场景切换 -->
    <div class="bg-white border-4 border-indigo-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="text-lg sm:text-xl font-extrabold text-indigo-900">💬 日常情景小句型</h3>
          <p class="text-xs text-stone-500 mt-1">点击听整句发音，跟着大声读出来（每句打卡 +1⭐）</p>
        </div>
        <button
          type="button"
          class="btn-bounce text-xs font-extrabold px-3 py-1.5 rounded-xl border-2"
          :class="showCn ? 'bg-indigo-500 border-indigo-500 text-white' : 'bg-white border-indigo-200 text-indigo-700'"
          @click="showCn = !showCn"
        >
          {{ showCn ? '隐藏中文' : '显示中文' }}
        </button>
      </div>

      <div class="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <button
          v-for="s in SCENES"
          :key="s.id"
          type="button"
          class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2"
          :class="activeScene === s.id ? 'bg-indigo-500 border-indigo-500 text-white shadow-2xs' : 'bg-white border-indigo-100 text-indigo-800 hover:bg-indigo-50'"
          @click="activeScene = s.id"
        >
          {{ s.icon }} {{ s.label }}
        </button>
      </div>
    </div>

    <!-- 情景问答对话模式 -->
    <div v-if="currentPairs.length" class="space-y-2.5">
      <div class="text-xs font-extrabold text-indigo-800 px-1">🎭 情景小对话（一键连播，孩子跟读 B 角）</div>
      <div
        v-for="(pair, pi) in currentPairs"
        :key="pi"
        class="bg-indigo-50/70 border-2 border-indigo-200 rounded-2xl p-3.5 space-y-2"
      >
        <div class="flex items-start justify-between gap-2 text-xs sm:text-sm">
          <div class="font-extrabold text-indigo-900">A: {{ pair.a.en }} <span v-show="showCn" class="text-stone-500 font-bold">({{ pair.a.cn }})</span></div>
        </div>
        <div class="flex items-start justify-between gap-2 text-xs sm:text-sm">
          <div class="font-extrabold text-emerald-800">B: {{ pair.b.en }} <span v-show="showCn" class="text-stone-500 font-bold">({{ pair.b.cn }})</span></div>
        </div>
        <button
          type="button"
          class="btn-bounce bg-indigo-500 text-white font-extrabold px-3 py-1.5 rounded-xl text-xs"
          @click="playPair(pair)"
        >
          🔊 播放整段对话
        </button>
      </div>
    </div>

    <!-- 句型列表 -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
      <div
        v-for="item in currentSentences"
        :key="item.en"
        class="bg-white border-2 rounded-3xl p-4 shadow-sm space-y-3"
        :class="practiced.includes(item.en) ? 'border-emerald-300 bg-emerald-50/30' : 'border-indigo-100'"
      >
        <div class="flex items-start justify-between gap-2">
          <div class="space-y-1 min-w-0">
            <div class="text-base sm:text-lg font-extrabold text-indigo-950 leading-snug">{{ item.en }}</div>
            <div v-show="showCn" class="text-xs font-bold text-stone-500">{{ item.cn }}</div>
          </div>
          <span class="text-2xl shrink-0">{{ item.emoji }}</span>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="btn-bounce bg-indigo-500 text-white font-extrabold px-3.5 py-2 rounded-xl text-xs"
            @click="playSentence(item)"
          >
            🔊 听发音
          </button>
          <button
            type="button"
            class="btn-bounce font-extrabold px-3.5 py-2 rounded-xl text-xs border-2"
            :class="practiced.includes(item.en) ? 'bg-emerald-100 border-emerald-300 text-emerald-700' : 'bg-amber-50 border-amber-200 text-amber-800'"
            @click="markPracticed(item)"
          >
            {{ practiced.includes(item.en) ? '✅ 已跟读' : '✓ 我读完啦 (+1⭐)' }}
          </button>
        </div>
      </div>
    </div>

    <!-- 底部录音练习工具栏 -->
    <div class="bg-rose-50/70 border-2 border-rose-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2">
      <div class="text-xs font-extrabold text-rose-800">🎙️ 想听听自己的英语发音？点右侧录音试一试</div>
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="btn-bounce font-extrabold px-4 py-2 rounded-xl text-xs border-2"
          :class="rec.state.recording ? 'animate-pulse bg-rose-500 text-white border-rose-500' : 'bg-white text-rose-700 border-rose-300'"
          @click="rec.toggle"
        >
          {{ rec.state.recording ? '⏹️ 停止录音' : '🎙️ 开始录音' }}
        </button>
        <button
          v-show="rec.state.hasUrl"
          type="button"
          class="btn-bounce bg-sky-50 text-sky-700 border-2 border-sky-300 font-extrabold px-3.5 py-2 rounded-xl text-xs"
          @click="rec.play"
        >
          ▶️ 回放
        </button>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { store, rewardStars } from '../store/app.js'
import { speak, playMagicMergeSound } from '../utils/audio.js'
import { useVoiceRecorder } from '../composables/useVoiceRecorder.js'

const SCENES = ref([])
const SENTENCES = ref({})
const PAIRS = ref({})

onMounted(async () => {
  const mod = await import('../data/englishDialogBank.js')
  SCENES.value = mod.DIALOG_SCENES
  SENTENCES.value = mod.DIALOG_SENTENCES
  PAIRS.value = mod.DIALOG_PAIRS || {}
})

const activeScene = ref('greet')
const showCn = ref(true)
const rec = useVoiceRecorder('en_dialog')

// 从档案幂等键读取已跟读句子：刷新不丢、按儿童隔离、零额外存储字段
const practiced = computed(() =>
  (store.profile?.rewardEventKeys || [])
    .filter((k) => typeof k === 'string' && k.startsWith('en_dialog:'))
    .map((k) => k.slice('en_dialog:'.length)),
)

const currentSentences = computed(() => SENTENCES.value[activeScene.value] || [])
const currentPairs = computed(() => PAIRS.value[activeScene.value] || [])

function playPair(pair) {
  speak(`${pair.a.en} ${pair.b.en}`, 'en-US', 0.85)
}

function playSentence(item) {
  speak(item.en, 'en-US', 0.85)
}

function markPracticed(item) {
  if (practiced.value.includes(item.en)) {
    playSentence(item)
    return
  }
  playMagicMergeSound()
  rewardStars(1, 'english', {
    refKey: `en_dialog:${item.en}`,
    reason: `英语日常句型：${item.en}`,
    skillTrack: 'english',
  })
}
</script>
