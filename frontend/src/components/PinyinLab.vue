<template>
  <div class="space-y-4">
    <!-- 顶部 3 大模式切换 -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h4 class="text-base sm:text-lg font-extrabold text-rose-900">🔤 拼音全集实验室</h4>
        <p class="text-[11px] font-bold text-stone-600">23 声母 · 24 韵母 · 16 整体认读音节 · 三拼音节 · 易混音听辨</p>
      </div>
      <div class="flex bg-rose-100 p-1 rounded-2xl gap-1 flex-wrap">
        <button
          v-for="m in MODES"
          :key="m.id"
          type="button"
          class="tablet-touch-btn px-3 py-1.5 rounded-xl text-xs font-extrabold transition whitespace-nowrap"
          :class="mode === m.id ? 'bg-white text-rose-700 shadow-2xs' : 'text-rose-800/70'"
          @click="switchMode(m.id)"
        >
          {{ m.label }}
        </button>
      </div>
    </div>

    <!-- ==================== 1. 自由拼读台 ==================== -->
    <div v-if="mode === 'free'" class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      <!-- 左栏（7 列）：声母 + 介母（可选）+ 韵母 -->
      <div class="lg:col-span-7 space-y-3 min-w-0">
        <div class="flex flex-wrap items-center gap-2 bg-white border-2 border-rose-200 rounded-2xl px-3 py-2">
          <button
            type="button"
            class="tablet-touch-btn px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition"
            :class="!useMedial ? 'bg-rose-500 border-rose-500 text-white' : 'bg-rose-50 border-rose-100 text-rose-800'"
            @click="useMedial = false; medial = ''"
          >
            双拼模式
          </button>
          <button
            type="button"
            class="tablet-touch-btn px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition"
            :class="useMedial ? 'bg-amber-500 border-amber-500 text-white' : 'bg-amber-50 border-amber-100 text-amber-800'"
            @click="useMedial = true; medial = medial || 'i'"
          >
            三拼模式（加介母）
          </button>
          <div v-if="useMedial" class="flex items-center gap-1.5 ml-auto">
            <span class="text-[11px] font-bold text-stone-600">介母：</span>
            <button
              v-for="md in MEDIALS"
              :key="md"
              type="button"
              class="btn-bounce tablet-touch-btn w-10 h-10 rounded-xl border-2 text-base font-extrabold"
              :class="medial === md ? 'bg-amber-500 border-amber-600 text-white' : 'bg-white border-amber-200 text-amber-800'"
              @click="selectMedial(md)"
            >
              {{ md }}
            </button>
          </div>
        </div>

        <!-- 23 个声母分组 -->
        <div class="bg-rose-50/70 border-2 border-rose-200 rounded-2xl p-3 space-y-2">
          <div class="text-xs font-extrabold text-rose-800">① 选声母（23 个）</div>
          <div v-for="grp in PINYIN_INITIAL_GROUPS" :key="grp.label" class="flex flex-wrap items-center gap-1.5">
            <span class="text-xs font-bold text-rose-700 w-14 shrink-0">{{ grp.label }}</span>
            <button
              v-for="ch in grp.items"
              :key="ch"
              type="button"
              class="btn-bounce tablet-touch-btn min-w-[42px] h-11 px-2 rounded-2xl border-2 text-base font-extrabold"
              :class="initial === ch ? 'bg-rose-500 border-rose-600 text-white shadow-xs' : 'bg-white border-rose-200 text-rose-800 hover:bg-rose-100'"
              @click="selectInitial(ch)"
            >
              {{ ch }}
            </button>
          </div>
        </div>

        <!-- 24 个韵母分组 -->
        <div class="bg-emerald-50/70 border-2 border-emerald-200 rounded-2xl p-3 space-y-2">
          <div class="text-xs font-extrabold text-emerald-800">② 选韵母（24 个）</div>
          <div v-for="grp in PINYIN_FINAL_GROUPS" :key="grp.label" class="flex flex-wrap items-center gap-1.5">
            <span class="text-xs font-bold text-emerald-700 w-14 shrink-0">{{ grp.label }}</span>
            <button
              v-for="v in grp.items"
              :key="v"
              type="button"
              class="btn-bounce tablet-touch-btn min-w-[46px] h-11 px-2.5 rounded-2xl border-2 text-sm font-extrabold"
              :class="finalVowel === v ? 'bg-emerald-500 border-emerald-600 text-white shadow-xs' : 'bg-white border-emerald-200 text-emerald-800 hover:bg-emerald-100'"
              @click="selectFinal(v)"
            >
              {{ v }}
            </button>
          </div>
        </div>
      </div>

      <!-- 右栏（5 列）：合成大字展示 + 声调切换 + 口诀提示 -->
      <div class="lg:col-span-5 bg-white border-2 border-rose-200 rounded-3xl p-4 sm:p-5 text-center space-y-4 min-w-0">
        <div class="flex items-center justify-center gap-1.5 text-lg font-extrabold text-stone-600 flex-wrap">
          <span class="bg-rose-100 text-rose-800 px-3 py-1 rounded-xl">{{ initial }}</span>
          <template v-if="useMedial && medial">
            <span>+</span>
            <span class="bg-amber-100 text-amber-800 px-3 py-1 rounded-xl">{{ medial }}</span>
          </template>
          <span>+</span>
          <span class="bg-emerald-100 text-emerald-800 px-3 py-1 rounded-xl">{{ finalVowel }}</span>
          <span>=</span>
        </div>

        <div
          class="rounded-3xl p-5 border-2 space-y-2 transition"
          :class="combo.valid ? 'bg-gradient-to-b from-amber-50 to-rose-50 border-amber-200' : 'bg-stone-50 border-dashed border-stone-300'"
        >
          <div class="text-5xl font-black tracking-wide" :class="combo.valid ? 'text-rose-700' : 'text-stone-500'">
            {{ combo.valid ? combo.syllable : '—' }}
          </div>
          <div v-if="combo.valid && combo.example" class="flex items-center justify-center gap-2 text-lg font-extrabold text-stone-700">
            <span class="text-2xl">{{ combo.example.emoji || '📘' }}</span>
            <span>{{ combo.example.char }}</span>
            <span class="text-xs font-bold bg-white border border-stone-200 px-2 py-0.5 rounded-full text-stone-500">{{ combo.example.word }}</span>
          </div>
          <div v-else-if="!combo.valid" class="text-xs font-bold text-amber-700 leading-relaxed">
            {{ combo.hint || '这两个好朋友不能直接拼在一起哦，试试加介母或换一个韵母吧！' }}
          </div>
        </div>

        <div v-if="combo.ruleTip" class="bg-amber-50 border-2 border-amber-200 rounded-2xl p-2.5 text-xs font-extrabold text-amber-900">
          {{ combo.ruleTip }}
        </div>

        <!-- 四声调切换 -->
        <div class="grid grid-cols-2 xs:grid-cols-4 gap-2">
          <button
            v-for="t in TONES"
            :key="t.id"
            type="button"
            class="btn-bounce tablet-touch-btn py-2.5 rounded-2xl border-2 text-xs font-extrabold"
            :class="toneNum === t.id ? 'bg-amber-400 border-amber-500 text-amber-950' : 'bg-stone-50 border-stone-200 text-stone-600'"
            @click="selectTone(t.id)"
          >
            <div class="text-base leading-none">{{ t.mark }}</div>
            <div class="mt-1">{{ t.short }}</div>
          </button>
        </div>

        <button
          type="button"
          class="btn-bounce tablet-touch-btn w-full py-3 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white text-sm font-extrabold shadow-xs"
          :disabled="!combo.valid"
          @click="playCombined"
        >
          🔊 拼读发音
        </button>

        <div v-if="useMedial" class="text-left space-y-1.5 pt-1 border-t border-stone-100">
          <div class="text-[11px] font-extrabold text-amber-800">常见三拼快捷示例：</div>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="m in MEDIAL_COMBOS.slice(0, 12)"
              :key="`${m.initial}-${m.medial}-${m.final}`"
              type="button"
              class="btn-bounce px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800 touch-hit-expand"
              @click="applyMedialPreset(m)"
            >
              {{ m.syllable }}（{{ m.char }}）
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- ==================== 2. 整体认读音节墙（16 个） ==================== -->
    <div v-else-if="mode === 'whole'" class="space-y-3">
      <div class="bg-amber-50 border-2 border-amber-200 rounded-2xl px-4 py-2.5 text-xs font-bold text-amber-900">
        🏅 小口诀：整体认读音节共 16 个，不用拼读，直接整体读出来！点击卡片听读并查看 4 声调例字。
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          v-for="ws in WHOLE_SYLLABLES"
          :key="ws.syllable"
          type="button"
          class="btn-bounce tablet-touch-btn rounded-3xl border-2 p-3.5 text-left transition space-y-2"
          :class="selectedWhole === ws.syllable ? 'bg-amber-50 border-amber-400 shadow-sm' : 'bg-white border-rose-100 hover:border-rose-300'"
          @click="pickWhole(ws)"
        >
          <div class="flex items-center justify-between">
            <span class="text-2xl font-black text-rose-700">{{ ws.syllable }}</span>
            <span class="text-sm">🔊</span>
          </div>
          <div class="text-[11px] font-bold text-stone-500">{{ ws.tip }}</div>
          <div v-if="selectedWhole === ws.syllable" class="flex flex-wrap gap-1 pt-1 border-t border-amber-200">
            <span
              v-for="t in ws.tones"
              :key="t.marked"
              class="text-[11px] font-bold bg-white border border-amber-200 rounded-lg px-2 py-0.5 text-stone-700"
            >
              {{ t.marked }} {{ t.char }}
            </span>
          </div>
        </button>
      </div>
    </div>

    <!-- ==================== 3. 易混音听辨闯关（4 专项） ==================== -->
    <div v-else class="space-y-3">
      <div class="flex flex-wrap gap-2">
        <button
          v-for="dr in DRILL_TABS"
          :key="dr.id"
          type="button"
          class="btn-bounce tablet-touch-btn px-3.5 py-2 rounded-2xl text-xs font-extrabold border-2"
          :class="drillKey === dr.id ? 'bg-rose-500 border-rose-600 text-white' : 'bg-white border-rose-100 text-rose-800'"
          @click="startDrill(dr.id)"
        >
          {{ dr.label }}
        </button>
      </div>

      <div v-if="drillTip" class="bg-rose-50 border border-rose-200 rounded-2xl px-3.5 py-2 text-xs font-bold text-rose-800">
        💡 {{ drillTip }}
      </div>
      <div v-if="drillQ" class="bg-white border-2 border-rose-200 rounded-3xl p-5 text-center space-y-4">
        <div class="flex items-center justify-between text-xs font-extrabold">
          <span class="text-rose-600">第 {{ drillIdx + 1 }} / {{ DRILL_SIZE }} 题</span>
          <span class="text-emerald-600">本轮答对 {{ drillScore }} 题</span>
        </div>
        <div v-if="!drillFinished" class="space-y-4">
          <button
            type="button"
            class="btn-bounce mx-auto w-20 h-20 rounded-full bg-gradient-to-br from-rose-400 to-orange-400 text-white text-3xl shadow-md flex items-center justify-center border-2 border-rose-200"
            @click="playDrillAudio"
          >
            🔊
          </button>
          <div class="text-xs font-bold text-stone-500">听一听，你听到的是哪个音节？（每答对 1 题计入「拼音全能王」勋章）</div>
          <div class="grid grid-cols-2 gap-3 max-w-md mx-auto">
            <button
              v-for="opt in drillQ.options"
              :key="opt"
              type="button"
              class="btn-bounce tablet-touch-btn py-4 rounded-2xl border-2 text-xl font-black transition"
              :class="drillOptCls(opt)"
              @click="answerDrill(opt)"
            >
              {{ opt }}
            </button>
          </div>
          <div v-if="drillFeedback" class="text-sm font-extrabold" :class="drillOk ? 'text-emerald-600' : 'text-rose-500'">
            {{ drillFeedback }}
          </div>
        </div>
        <div v-else class="space-y-3 py-4">
          <div class="text-5xl">🎉</div>
          <div class="text-xl font-extrabold text-stone-800">闯关完成！答对 {{ drillScore }} / {{ DRILL_SIZE }} 题</div>
          <button
            type="button"
            class="btn-bounce tablet-touch-btn px-6 py-3 rounded-2xl bg-rose-500 text-white font-extrabold text-sm"
            @click="startDrill(drillKey)"
          >
            再来一轮
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onActivated, onDeactivated, onBeforeUnmount } from 'vue'
import {
  PINYIN_INITIAL_GROUPS,
  PINYIN_FINAL_GROUPS,
  WHOLE_SYLLABLES,
  MEDIAL_COMBOS,
  CONFUSE_DRILLS,
  inspectPinyinCombo,
} from '../data/pinyinCatalog.js'
import { recordStat, rewardStars, addWrongQuestion } from '../store/app.js'
import { speak, stopSpeaking, playClickSfx, playCorrectSound, playWrongSound, playCelebrateSound } from '../utils/audio.js'
import { useManagedTimers } from '../composables/useManagedTimers.js'

const { setTimeoutSafe, clearTimeoutSafe } = useManagedTimers()

const MODES = [
  { id: 'free', label: '🧪 自由拼读台' },
  { id: 'whole', label: '🏅 整体认读(16)' },
  { id: 'drill', label: '🎧 易混音闯关' },
]
const MEDIALS = ['i', 'u', 'ü']
const TONES = [
  { id: 1, mark: 'ˉ', short: '一声' },
  { id: 2, mark: 'ˊ', short: '二声' },
  { id: 3, mark: 'ˇ', short: '三声' },
  { id: 4, mark: 'ˋ', short: '四声' },
]
const DRILL_TABS = [
  { id: 'flat_retroflex', label: '平翘舌 z/zh' },
  { id: 'nasal', label: '前后鼻音 an/ang' },
  { id: 'n_l', label: 'n / l 鼻边音' },
  { id: 'tones', label: '四声调听辨' },
]
const DRILL_SIZE = 8

const mode = ref('free')
const initial = ref('b')
const useMedial = ref(false)
const medial = ref('')
const finalVowel = ref('a')
const toneNum = ref(1)
const selectedWhole = ref('')

const drillKey = ref('flat_retroflex')
const drillList = ref([])
const drillIdx = ref(0)
const drillScore = ref(0)
const drillPicked = ref('')
const drillOk = ref(false)
const drillFeedback = ref('')
const drillFinished = ref(false)
let drillTimer = null

const combo = computed(() =>
  inspectPinyinCombo(initial.value, useMedial.value ? medial.value : '', finalVowel.value, toneNum.value),
)
const drillQ = computed(() => drillList.value[drillIdx.value] || null)

function switchMode(next) {
  stopSpeaking()
  clearTimeoutSafe(drillTimer)
  mode.value = next
  if (next === 'drill' && !drillList.value.length) startDrill(drillKey.value)
}

function playCombined() {
  if (!combo.value.valid) return
  const ex = combo.value.example
  const text = ex?.char || combo.value.syllable
  speak(text, 'zh-CN', 0.85, ex?.char ? `hz_${ex.char}` : undefined)
}

function selectInitial(ch) {
  playClickSfx()
  initial.value = ch
  if (combo.value.valid) playCombined()
}
function selectMedial(md) {
  playClickSfx()
  medial.value = md
  if (combo.value.valid) playCombined()
}
function selectFinal(v) {
  playClickSfx()
  finalVowel.value = v
  if (combo.value.valid) playCombined()
}
function selectTone(t) {
  playClickSfx()
  toneNum.value = t
  if (combo.value.valid) playCombined()
}
function applyMedialPreset(m) {
  playClickSfx()
  useMedial.value = true
  initial.value = m.initial
  medial.value = m.medial
  finalVowel.value = m.final
  toneNum.value = 1
  if (m.char) speak(m.char, 'zh-CN', 0.85, `hz_${m.char}`)
}

function pickWhole(ws) {
  playClickSfx()
  selectedWhole.value = ws.syllable
  const first = ws.tones?.[0]
  speak(first?.char || ws.syllable, 'zh-CN', 0.85, first?.char ? `hz_${first.char}` : undefined)
}

const drillTip = computed(() => CONFUSE_DRILLS[drillKey.value]?.tip || '')

function startDrill(key) {
  clearTimeoutSafe(drillTimer)
  drillKey.value = key
  const raw = CONFUSE_DRILLS[key]
  const pool = [...(Array.isArray(raw) ? raw : raw?.items || [])].sort(() => Math.random() - 0.5)
  drillList.value = pool.slice(0, DRILL_SIZE)
  drillIdx.value = 0
  drillScore.value = 0
  drillPicked.value = ''
  drillFeedback.value = ''
  drillFinished.value = false
  if (drillList.value.length) playDrillAudio()
}

function playDrillAudio() {
  const q = drillQ.value
  if (!q) return
  const text = q.promptAudio || q.char || q.answer
  speak(text, 'zh-CN', 0.85, q.char && text === q.char ? `hz_${q.char}` : undefined)
}

function drillOptCls(opt) {
  if (!drillPicked.value) return 'bg-rose-50 border-rose-200 text-stone-800 hover:bg-rose-100'
  if (opt === drillQ.value.answer) return 'bg-emerald-500 border-emerald-600 text-white'
  if (opt === drillPicked.value && !drillOk.value) return 'bg-rose-500 border-rose-600 text-white'
  return 'bg-stone-50 border-stone-200 text-stone-500'
}

function answerDrill(opt) {
  if (!drillQ.value || drillPicked.value) return
  drillPicked.value = opt
  const q = drillQ.value
  if (opt === q.answer) {
    drillOk.value = true
    drillScore.value += 1
    playCorrectSound()
    recordStat('chinese', true, 'pinyin_confuse')
    rewardStars(1, 'chinese', { reason: '拼音易混音闯关', skillTrack: 'language' })
    drillFeedback.value = `✅ 答对啦！${q.answer}（${q.char || ''}）`
  } else {
    drillOk.value = false
    playWrongSound()
    recordStat('chinese', false, 'pinyin_confuse')
    addWrongQuestion({
      type: '拼音易混音',
      subject: 'chinese',
      prompt: `听音分辨：${q.char || q.answer}（对比 ${q.contrastChar || ''}）`,
      answer: q.answer,
      options: q.options,
      audioText: q.char || q.answer,
      audioLang: 'zh-CN',
      audioKey: q.char ? `hz_${q.char}` : undefined,
    })
    drillFeedback.value = `💡 正确答案是 ${q.answer}（再听一遍对比发音）`
    if (q.contrastChar) {
      speak(`${q.char || q.answer}，不是${q.contrastChar}`, 'zh-CN', 0.8)
    }
  }
  drillTimer = setTimeoutSafe(() => {
    if (drillIdx.value + 1 >= drillList.value.length) {
      drillFinished.value = true
      playCelebrateSound()
    } else {
      drillIdx.value += 1
      drillPicked.value = ''
      drillFeedback.value = ''
      playDrillAudio()
    }
  }, 1100)
}

onActivated(() => {
  if (!drillPicked.value || drillFinished.value || !drillList.value.length) return
  if (drillIdx.value + 1 >= drillList.value.length) {
    drillFinished.value = true
  } else {
    drillIdx.value += 1
    drillPicked.value = ''
    drillFeedback.value = ''
  }
})
onDeactivated(() => { stopSpeaking() })
onBeforeUnmount(() => { stopSpeaking() })
</script>
