<template>
  <section class="space-y-4">
    <!-- 学段与主题列表 -->
    <div class="bg-white border-4 border-amber-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-3">
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 class="text-lg font-extrabold text-amber-900">✏️ 看图写话与作文五步提纲</h4>
          <p class="text-xs text-stone-500 mt-0.5">本学段 {{ bandPrompts.length }} 个高频主题（全套 {{ prompts.length }} 个） · 点选好词胶囊轻松成文 · 支持保存与打印稿纸</p>
        </div>
        <div class="flex gap-1.5">
          <button
            v-for="b in BANDS"
            :key="b.id"
            type="button"
            class="tablet-touch-btn px-3 py-1.5 rounded-xl text-xs font-extrabold border-2"
            :class="activeBand === b.id ? 'bg-amber-500 border-amber-600 text-white' : 'bg-white border-amber-100 text-amber-800'"
            @click="activeBand = b.id; activePrompt = null"
          >
            {{ b.label }}
          </button>
        </div>
      </div>

      <div v-if="!activePrompt" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <button
          v-for="pr in bandPrompts"
          :key="pr.id"
          type="button"
          class="btn-bounce tablet-touch-btn text-left rounded-2xl border-2 border-amber-100 bg-amber-50/40 hover:border-amber-300 p-3 space-y-1 transition"
          @click="selectPrompt(pr)"
        >
          <div class="flex items-center gap-2">
            <span class="text-2xl">{{ pr.icon }}</span>
            <span class="text-sm font-extrabold text-stone-800 line-clamp-1">{{ pr.title }}</span>
          </div>
          <div class="text-[11px] font-bold text-stone-400">{{ pr.category }} · 建议 {{ pr.minChars }}+ 字</div>
        </button>
      </div>
    </div>

    <!-- 五步提纲写作区 -->
    <div v-if="activePrompt" class="bg-white border-4 border-amber-200 rounded-3xl p-4 sm:p-6 shadow-sm space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          class="btn-bounce tablet-touch-btn bg-stone-100 text-stone-600 font-extrabold text-xs px-3.5 py-2 rounded-xl border border-stone-200"
          @click="activePrompt = null"
        >
          ← 换个主题
        </button>
        <div class="flex flex-wrap gap-2">
          <button
            type="button"
            class="btn-bounce tablet-touch-btn bg-emerald-500 text-white font-extrabold text-xs px-4 py-2 rounded-xl"
            @click="onSave"
          >
            💾 保存我的作文
          </button>
          <button
            type="button"
            class="btn-bounce tablet-touch-btn bg-white border-2 border-amber-300 text-amber-800 font-extrabold text-xs px-3.5 py-2 rounded-xl"
            @click="onPrint"
          >
            🖨️ 打印草稿
          </button>
        </div>
      </div>

      <div class="flex items-center gap-3">
        <span class="text-3xl">{{ activePrompt.icon }}</span>
        <div>
          <h5 class="text-lg font-extrabold text-stone-800">{{ activePrompt.title }}</h5>
          <p class="text-xs font-bold text-stone-500">{{ activePrompt.guide }}</p>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <!-- 左栏：5 步要素与好词胶囊 -->
        <div class="lg:col-span-6 space-y-2.5 min-w-0">
          <div
            v-for="st in activePrompt.steps"
            :key="st.key"
            class="bg-amber-50/60 border border-amber-200 rounded-2xl p-3 space-y-2"
          >
            <div class="text-xs font-extrabold text-amber-900">{{ st.label }}：{{ st.question }}</div>
            <div class="flex flex-wrap gap-1.5">
              <button
                v-for="chip in st.chips"
                :key="chip"
                type="button"
                class="btn-bounce tablet-touch-btn px-3 py-1.5 rounded-full bg-white border border-amber-300 text-xs font-bold text-stone-700 hover:bg-amber-100"
                @click="insertChip(st.key, chip)"
              >
                + {{ chip }}
              </button>
            </div>
            <input
              v-model="parts[st.key]"
              type="text"
              :placeholder="`填一填「${st.label}」...`"
              class="w-full min-h-[40px] rounded-xl border border-amber-200 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 outline-none focus:border-amber-400"
            />
          </div>
        </div>

        <!-- 右栏：完整作文区 + 结构检查 -->
        <div class="lg:col-span-6 space-y-3 min-w-0">
          <div class="flex items-center justify-between text-xs font-extrabold">
            <span class="text-stone-700">📝 我的正文（点左侧胶囊自动拼进来）</span>
            <button type="button" class="text-amber-700 hover:underline" @click="composeFromParts">一键拼成草稿</button>
          </div>
          <textarea
            v-model="draftText"
            rows="9"
            :placeholder="`可以参考开头：${activePrompt.sampleOpening}`"
            class="w-full rounded-2xl border-2 border-amber-200 bg-[var(--xb-surface)] p-3.5 text-sm font-bold text-stone-800 leading-relaxed outline-none focus:border-amber-400"
          ></textarea>

          <div class="bg-sky-50 border border-sky-200 rounded-2xl p-3 space-y-1.5 text-xs font-bold">
            <div class="flex items-center justify-between text-sky-900">
              <span>当前字数：{{ charCount }} 字（建议 {{ activePrompt.minChars }}+ 字）</span>
              <span :class="charCount >= activePrompt.minChars ? 'text-emerald-600' : 'text-amber-700'">
                {{ charCount >= activePrompt.minChars ? '🎉 达到目标字数啦' : '继续加油写几句～' }}
              </span>
            </div>
            <div class="flex flex-wrap gap-1.5">
              <span
                v-for="chk in structureChecks"
                :key="chk.label"
                class="px-2 py-0.5 rounded-full text-[11px]"
                :class="chk.ok ? 'bg-emerald-100 text-emerald-700' : 'bg-white border border-stone-200 text-stone-400'"
              >
                {{ chk.ok ? '✓' : '○' }} {{ chk.label }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 已保存的小作文 -->
    <div v-if="savedWorks.length" class="bg-white border-2 border-stone-200 rounded-3xl p-4 space-y-2.5">
      <div class="text-sm font-extrabold text-stone-700">📚 我的作品集（{{ savedWorks.length }} / 30）</div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        <div
          v-for="w in savedWorks"
          :key="w.id"
          class="bg-stone-50 border border-stone-200 rounded-2xl p-3 flex items-center justify-between gap-2"
        >
          <div class="min-w-0">
            <div class="text-xs font-extrabold text-stone-800 truncate">{{ w.title }}</div>
            <div class="text-[10px] font-bold text-stone-400">{{ w.charCount }} 字</div>
          </div>
          <div class="flex gap-1.5 shrink-0">
            <button type="button" class="tablet-touch-btn text-xs font-bold text-sky-700 px-3 py-2 rounded-xl bg-sky-50" @click="loadWork(w)">编辑</button>
            <button type="button" class="tablet-touch-btn text-xs font-bold text-rose-500 px-3 py-2 rounded-xl bg-rose-50" @click="confirmDeleteWork(w)">删除</button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { store, activeTerm, saveWritingWork, deleteWritingWork } from '../../store/app.js'
import { showToast, showModal } from '../../store/ui.js'
import { getGradeStage } from '../../../../shared/grade-stage.mjs'

const BANDS = [
  { id: 'low', label: '1-2 年级看图写话' },
  { id: 'mid', label: '3-4 年级提纲' },
  { id: 'high', label: '5-6 年级作文' },
]

const prompts = ref([])
const activeBand = ref('low')
const activePrompt = ref(null)
const editingId = ref('')
const parts = reactive({})
const draftText = ref('')

const savedWorks = computed(() => store.profile?.writingWorks || [])
const bandPrompts = computed(() => prompts.value.filter((p) => p.band === activeBand.value))
const charCount = computed(() => draftText.value.replace(/\s/g, '').length)

const structureChecks = computed(() => [
  { label: '含时间', ok: Boolean(parts.when?.trim()) || /(早晨|早上|中午|下午|傍晚|晚上|周末|星期|春天|夏天|秋天|冬天|一天|那年)/.test(draftText.value) },
  { label: '含地点', ok: Boolean(parts.where?.trim()) || /(家里|公园|操场|教室|学校|路上|河边|森林|草地|小区)/.test(draftText.value) },
  { label: '含感受/心情', ok: Boolean(parts.ending?.trim()) || /(开心|高兴|难忘|兴奋|自豪|快乐|感动|喜欢|温暖|明白)/.test(draftText.value) },
  { label: '有标点断句', ok: /[，。！？]/.test(draftText.value) },
])

function selectPrompt(pr) {
  activePrompt.value = pr
  editingId.value = ''
  for (const k of Object.keys(parts)) delete parts[k]
  for (const st of pr.steps) parts[st.key] = ''
  draftText.value = ''
}

function insertChip(key, chip) {
  parts[key] = parts[key] ? `${parts[key]}，${chip}` : chip
  if (!draftText.value.includes(chip)) {
    draftText.value = draftText.value ? `${draftText.value}${chip}。` : `${chip}，`
  }
}

function composeFromParts() {
  if (!activePrompt.value) return
  const joined = activePrompt.value.steps
    .map((st) => String(parts[st.key] || '').trim())
    .filter(Boolean)
    .join('。')
  if (joined) draftText.value = joined.endsWith('。') ? joined : `${joined}。`
}

function onSave() {
  if (!activePrompt.value) return
  if (!draftText.value.trim()) {
    showToast('先写一两句话再保存吧～')
    return
  }
  const saved = saveWritingWork({
    id: editingId.value || undefined,
    promptId: activePrompt.value.id,
    title: activePrompt.value.title,
    band: activePrompt.value.band,
    text: draftText.value,
    parts: { ...parts },
  })
  if (saved) {
    editingId.value = saved.id
    showToast('💾 已保存到我的作品集！')
  }
}

function loadWork(w) {
  const found = prompts.value.find((p) => p.id === w.promptId) || prompts.value[0]
  if (!found) return
  activeBand.value = w.band || found.band
  activePrompt.value = found
  editingId.value = w.id
  for (const k of Object.keys(parts)) delete parts[k]
  Object.assign(parts, w.parts || {})
  draftText.value = w.text || ''
}

function confirmDeleteWork(w) {
  const title = String(w?.title || '未命名作品')
  const charCount = Number(w?.charCount) || 0
  showModal({
    emoji: '🗑️',
    title: '确认删除这篇作品？',
    bodyParts: [
      { text: '作品《' },
      { text: title, bold: true },
      { text: `》（${charCount} 字）将被永久删除，删除后无法恢复。` },
    ],
    buttons: [
      { text: '取消', cls: 'bg-stone-200 text-stone-700' },
      {
        text: '确认删除',
        cls: 'bg-rose-500 text-white',
        onClick: () => {
          deleteWritingWork(w.id)
          if (editingId.value === w.id) editingId.value = ''
          showToast('已删除该篇作品')
        },
      },
    ],
  })
}

function onPrint() {
  window.print()
}

watch(
  activeTerm,
  (nextTerm) => {
    activeBand.value = getGradeStage(nextTerm || 'g1_s1')
    if (!draftText.value.trim()) {
      activePrompt.value = null
    }
  },
)

onMounted(async () => {
  const mod = await import('../../data/chineseWritingPrompts.js')
  prompts.value = mod.WRITING_PROMPTS || []
  activeBand.value = getGradeStage(activeTerm.value || 'g1_s1')
})
</script>
