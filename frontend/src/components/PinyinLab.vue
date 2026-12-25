<template>
  <div class="bg-white border-4 border-pink-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
    <!-- 模式切换：自由拼装 / 听音拼一拼 -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="btn-bounce px-3.5 py-1.5 rounded-xl text-xs font-extrabold border-2"
          :class="mode === 'free' ? 'bg-pink-500 text-white border-pink-500' : 'bg-white text-pink-700 border-pink-200'"
          @click="switchMode('free')"
        >
          🚂 自由拼装
        </button>
        <button
          type="button"
          class="btn-bounce px-3.5 py-1.5 rounded-xl text-xs font-extrabold border-2"
          :class="mode === 'challenge' ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-amber-700 border-amber-200'"
          @click="switchMode('challenge')"
        >
          🎯 听音拼一拼
        </button>
      </div>
      <div v-if="mode === 'challenge'" class="text-xs font-extrabold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full">
        已拼对 {{ challengeWins }} 题 · 每题 +2⭐
      </div>
    </div>

    <!-- 听音拼一拼目标条 -->
    <div
      v-if="mode === 'challenge' && target"
      class="bg-amber-50 border-2 border-amber-300 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3"
    >
      <div class="flex items-center gap-3">
        <button
          type="button"
          class="btn-bounce w-12 h-12 rounded-2xl bg-amber-500 text-white text-2xl shadow-sm flex items-center justify-center shrink-0"
          @click="playTarget"
        >
          🔊
        </button>
        <div>
          <div class="text-xs font-extrabold text-amber-900">请拼出「{{ target.char }}」的拼音</div>
          <div class="text-[11px] font-bold text-amber-700 mt-0.5">选好声母、韵母、声调，点「提交检验」</div>
        </div>
      </div>
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="btn-bounce bg-emerald-500 text-white font-extrabold px-4 py-2 rounded-xl text-xs sm:text-sm shadow-2xs"
          @click="checkChallenge"
        >
          ✅ 提交检验
        </button>
        <button
          type="button"
          class="btn-bounce bg-white border border-amber-300 text-amber-800 font-bold px-3 py-2 rounded-xl text-xs"
          @click="nextChallenge"
        >
          换一题
        </button>
      </div>
    </div>

    <!-- 顶部：声调小车滑轨 + 拼装结果 -->
    <div class="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
      <!-- 左侧：声调小车滑轨（SVG 可视化四声走向） -->
      <div class="md:col-span-6 bg-gradient-to-b from-sky-50 to-pink-50/50 border-2 border-pink-100 rounded-2xl p-4 space-y-3">
        <div class="flex items-center justify-between text-xs font-extrabold">
          <span class="text-pink-700">🚂 声调小车滑轨</span>
          <span class="bg-white border border-pink-200 text-pink-700 px-2.5 py-0.5 rounded-full">
            {{ TONES[toneIdx].short }} · {{ TONES[toneIdx].desc }}
          </span>
        </div>

        <svg viewBox="0 0 260 110" class="w-full h-28 overflow-visible">
          <line x1="20" y1="30" x2="240" y2="30" stroke="#FBCFE8" stroke-width="2" stroke-dasharray="5 5" />
          <line x1="20" y1="60" x2="240" y2="60" stroke="#FBCFE8" stroke-width="2" stroke-dasharray="5 5" />
          <line x1="20" y1="90" x2="240" y2="90" stroke="#FBCFE8" stroke-width="2" stroke-dasharray="5 5" />
          <path
            :d="TONES[toneIdx].path"
            fill="none"
            stroke="#EC4899"
            stroke-width="6"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <circle :cx="TONES[toneIdx].start.x" :cy="TONES[toneIdx].start.y" r="5" fill="#F472B6" />
          <circle :cx="TONES[toneIdx].end.x" :cy="TONES[toneIdx].end.y" r="5" fill="#DB2777" />
          <g
            :style="{
              transform: `translate(${carPos.x}px, ${carPos.y - 14}px)`,
              transition: 'transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1)',
            }"
          >
            <rect x="-18" y="-12" width="36" height="18" rx="6" fill="#0EA5E9" stroke="#0369A1" stroke-width="2" />
            <rect x="-10" y="-18" width="20" height="9" rx="4" fill="#38BDF8" stroke="#0369A1" stroke-width="1.5" />
            <circle cx="-10" cy="7" r="4.5" fill="#334155" />
            <circle cx="10" cy="7" r="4.5" fill="#334155" />
          </g>
        </svg>

        <!-- 四声选择按钮 -->
        <div class="grid grid-cols-2 xs:grid-cols-4 gap-2">
          <button
            v-for="(t, i) in TONES"
            :key="t.id"
            type="button"
            class="btn-bounce py-2 rounded-xl border-2 text-center transition"
            :class="
              toneIdx === i
                ? 'bg-pink-500 border-pink-500 text-white shadow-xs'
                : 'bg-white border-pink-200 text-pink-700 hover:bg-pink-50'
            "
            @click="selectTone(i)"
          >
            <div class="text-lg font-extrabold leading-none">{{ t.mark }}</div>
            <div class="text-[11px] font-bold mt-1">{{ t.short }}</div>
          </button>
        </div>
      </div>

      <!-- 右侧：拼装结果与朗读 -->
      <div class="md:col-span-6 text-center space-y-3 bg-amber-50/60 border-2 border-amber-200 rounded-2xl p-5">
        <div class="text-xs font-extrabold text-amber-800">
          {{ mode === 'challenge' ? '当前拼出的音节' : '拼一拼，点喇叭听发音' }}
        </div>
        <div class="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2.5 text-xl xs:text-2xl sm:text-4xl font-extrabold">
          <span class="min-w-[48px] xs:min-w-[56px] h-12 xs:h-16 px-2 rounded-2xl bg-sky-100 border-2 border-sky-300 text-sky-800 flex items-center justify-center">
            {{ initial }}
          </span>
          <span class="text-stone-400">+</span>
          <span class="min-w-[56px] xs:min-w-[64px] h-12 xs:h-16 px-2 rounded-2xl bg-emerald-100 border-2 border-emerald-300 text-emerald-800 flex items-center justify-center">
            {{ tonedFinal }}
          </span>
          <span class="text-stone-400">=</span>
          <button
            type="button"
            class="btn-bounce min-w-[76px] xs:min-w-[88px] h-12 xs:h-16 px-3 xs:px-4 rounded-2xl bg-gradient-to-br from-pink-500 to-rose-500 text-white border-2 border-rose-600 shadow-md flex items-center justify-center"
            :class="{ 'animate-pop': popKey }"
            @click="playCombined"
          >
            {{ combinedSyllable }}
          </button>
        </div>

        <div v-if="mode === 'free' && sampleChar" class="inline-flex items-center gap-2 bg-white border border-amber-200 rounded-full px-4 py-1.5 text-sm font-extrabold text-stone-700">
          <span>例字：</span>
          <span class="text-xl text-rose-600">{{ sampleChar }}</span>
        </div>
        <div v-else-if="challengeFeedback" class="text-sm font-extrabold" :class="challengeFeedbackCls">
          {{ challengeFeedback }}
        </div>
        <div v-else class="text-xs font-bold text-stone-400">
          听听「{{ combinedSyllable }}」的读音
        </div>

        <div class="flex items-center justify-center gap-2 pt-1">
          <button
            type="button"
            class="btn-bounce bg-pink-500 text-white font-extrabold px-5 py-2.5 rounded-2xl text-sm shadow-sm"
            @click="playCombined"
          >
            🔊 拼读发音
          </button>
          <button
            v-if="mode === 'free'"
            type="button"
            class="btn-bounce bg-white border-2 border-amber-300 text-amber-800 font-extrabold px-4 py-2.5 rounded-2xl text-sm"
            @click="randomCombo"
          >
            🎲 随机拼一个
          </button>
        </div>
      </div>
    </div>

    <!-- 下方：声母 & 韵母积木盘（支持复韵母） -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
      <div class="bg-sky-50/70 border-2 border-sky-200 rounded-2xl p-3 space-y-2">
        <div class="text-xs font-extrabold text-sky-800">① 选声母</div>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="ch in INITIALS"
            :key="ch"
            type="button"
            class="btn-bounce w-11 h-11 rounded-2xl border-2 text-lg font-extrabold"
            :class="
              initial === ch
                ? 'bg-sky-500 border-sky-500 text-white shadow-xs'
                : 'bg-white border-sky-200 text-sky-800 hover:bg-sky-100'
            "
            @click="selectInitial(ch)"
          >
            {{ ch }}
          </button>
        </div>
      </div>

      <div class="bg-emerald-50/70 border-2 border-emerald-200 rounded-2xl p-3 space-y-2">
        <div class="flex items-center justify-between">
          <div class="text-xs font-extrabold text-emerald-800">② 选韵母</div>
          <span class="text-[11px] font-bold text-emerald-700">单韵母 + 常用复韵母</span>
        </div>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="v in FINALS"
            :key="v"
            type="button"
            class="btn-bounce min-w-[46px] h-11 px-2.5 rounded-2xl border-2 text-base font-extrabold"
            :class="
              finalVowel === v
                ? 'bg-emerald-500 border-emerald-500 text-white shadow-xs'
                : 'bg-white border-emerald-200 text-emerald-800 hover:bg-emerald-100'
            "
            @click="selectFinal(v)"
          >
            {{ v }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onDeactivated } from 'vue'
import { useManagedTimers } from '../composables/useManagedTimers.js'
import { recordStat, rewardStars } from '../store/app.js'
import { speak, stopSpeaking, playClickSfx, playCorrectSound, playWrongSound, playMagicMergeSound } from '../utils/audio.js'

const INITIALS = ['b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h']
const FINALS = ['a', 'o', 'e', 'i', 'u', 'ai', 'ei', 'ui', 'ao', 'ou', 'iu']

const TONE_MARKS = {
  a: ['ā', 'á', 'ǎ', 'à'],
  o: ['ō', 'ó', 'ǒ', 'ò'],
  e: ['ē', 'é', 'ě', 'è'],
  i: ['ī', 'í', 'ǐ', 'ì'],
  u: ['ū', 'ú', 'ǔ', 'ù'],
}

function applyTone(vowel, tIdx) {
  if (vowel.length === 1) return TONE_MARKS[vowel]?.[tIdx] || vowel
  // 复韵母标调规则：有 a/o/e 标在上面；ui/iu 标在后一个字母
  if (vowel.includes('a')) return vowel.replace('a', TONE_MARKS.a[tIdx])
  if (vowel.includes('o')) return vowel.replace('o', TONE_MARKS.o[tIdx])
  if (vowel.includes('e')) return vowel.replace('e', TONE_MARKS.e[tIdx])
  if (vowel === 'ui') return `u${TONE_MARKS.i[tIdx]}`
  if (vowel === 'iu') return `i${TONE_MARKS.u[tIdx]}`
  return vowel
}

const TONES = [
  { id: 1, mark: 'ˉ', short: '一声', desc: '平平走', path: 'M 26 30 L 234 30', start: { x: 26, y: 30 }, end: { x: 234, y: 30 } },
  { id: 2, mark: 'ˊ', short: '二声', desc: '往上爬', path: 'M 26 84 L 234 26', start: { x: 26, y: 84 }, end: { x: 234, y: 26 } },
  { id: 3, mark: 'ˇ', short: '三声', desc: '先降再升', path: 'M 26 54 L 130 92 L 234 38', start: { x: 26, y: 54 }, end: { x: 234, y: 38 } },
  { id: 4, mark: 'ˋ', short: '四声', desc: '往下冲', path: 'M 26 26 L 234 88', start: { x: 26, y: 26 }, end: { x: 234, y: 88 } },
]

// 常见单韵母 + 复韵母例字表
const ENTRIES = [
  { i: 'b', f: 'a', t: 0, ch: '八' }, { i: 'b', f: 'a', t: 1, ch: '拔' }, { i: 'b', f: 'a', t: 2, ch: '把' }, { i: 'b', f: 'a', t: 3, ch: '爸' },
  { i: 'b', f: 'o', t: 0, ch: '波' }, { i: 'b', f: 'i', t: 2, ch: '笔' }, { i: 'b', f: 'u', t: 3, ch: '不' },
  { i: 'b', f: 'ai', t: 1, ch: '白' }, { i: 'b', f: 'ai', t: 2, ch: '百' }, { i: 'b', f: 'ei', t: 0, ch: '杯' }, { i: 'b', f: 'ao', t: 0, ch: '包' },
  { i: 'p', f: 'a', t: 1, ch: '爬' }, { i: 'p', f: 'o', t: 0, ch: '坡' }, { i: 'p', f: 'i', t: 1, ch: '皮' },
  { i: 'p', f: 'ai', t: 1, ch: '排' }, { i: 'p', f: 'ao', t: 2, ch: '跑' },
  { i: 'm', f: 'a', t: 0, ch: '妈' }, { i: 'm', f: 'a', t: 2, ch: '马' }, { i: 'm', f: 'i', t: 2, ch: '米' }, { i: 'm', f: 'u', t: 3, ch: '木' },
  { i: 'm', f: 'ai', t: 2, ch: '买' }, { i: 'm', f: 'ei', t: 2, ch: '美' }, { i: 'm', f: 'ao', t: 0, ch: '猫' }, { i: 'm', f: 'ao', t: 1, ch: '毛' },
  { i: 'f', f: 'a', t: 0, ch: '发' }, { i: 'f', f: 'u', t: 3, ch: '父' }, { i: 'f', f: 'ei', t: 0, ch: '飞' },
  { i: 'd', f: 'a', t: 2, ch: '打' }, { i: 'd', f: 'a', t: 3, ch: '大' }, { i: 'd', f: 'i', t: 3, ch: '地' }, { i: 'd', f: 'u', t: 1, ch: '读' },
  { i: 'd', f: 'ai', t: 3, ch: '带' }, { i: 'd', f: 'ao', t: 0, ch: '刀' }, { i: 'd', f: 'ui', t: 3, ch: '对' },
  { i: 't', f: 'a', t: 0, ch: '他' }, { i: 't', f: 'u', t: 2, ch: '土' }, { i: 't', f: 'u', t: 3, ch: '兔' },
  { i: 't', f: 'ao', t: 1, ch: '桃' }, { i: 't', f: 'ou', t: 1, ch: '头' },
  { i: 'n', f: 'i', t: 2, ch: '你' }, { i: 'n', f: 'a', t: 1, ch: '拿' }, { i: 'n', f: 'ai', t: 2, ch: '奶' }, { i: 'n', f: 'iu', t: 1, ch: '牛' },
  { i: 'l', f: 'e', t: 3, ch: '乐' }, { i: 'l', f: 'i', t: 1, ch: '梨' }, { i: 'l', f: 'u', t: 3, ch: '路' },
  { i: 'l', f: 'ai', t: 1, ch: '来' }, { i: 'l', f: 'ao', t: 2, ch: '老' }, { i: 'l', f: 'iu', t: 3, ch: '六' },
  { i: 'g', f: 'e', t: 0, ch: '歌' }, { i: 'g', f: 'e', t: 3, ch: '个' }, { i: 'g', f: 'u', t: 2, ch: '鼓' },
  { i: 'g', f: 'ao', t: 0, ch: '高' }, { i: 'g', f: 'ou', t: 2, ch: '狗' },
  { i: 'k', f: 'e', t: 2, ch: '可' }, { i: 'k', f: 'e', t: 3, ch: '课' }, { i: 'k', f: 'u', t: 0, ch: '哭' },
  { i: 'k', f: 'ai', t: 0, ch: '开' }, { i: 'k', f: 'ou', t: 2, ch: '口' },
  { i: 'h', f: 'e', t: 1, ch: '河' }, { i: 'h', f: 'u', t: 2, ch: '虎' },
  { i: 'h', f: 'ai', t: 2, ch: '海' }, { i: 'h', f: 'ao', t: 2, ch: '好' }, { i: 'h', f: 'ui', t: 3, ch: '会' },
]

const SAMPLE_MAP = Object.fromEntries(ENTRIES.map((e) => [`${e.i}${applyTone(e.f, e.t)}`, e.ch]))

const mode = ref('free') // free | challenge
const initial = ref('b')
const finalVowel = ref('a')
const toneIdx = ref(0)
const popKey = ref(0)

const target = ref(null)
const challengeWins = ref(0)
const challengeFeedback = ref('')
const challengeFeedbackCls = ref('')

const tonedFinal = computed(() => applyTone(finalVowel.value, toneIdx.value))
const combinedSyllable = computed(() => `${initial.value}${tonedFinal.value}`)
const sampleChar = computed(() => SAMPLE_MAP[combinedSyllable.value] || '')
const carPos = computed(() => TONES[toneIdx.value].end)

function triggerPop() {
  popKey.value = 0
  requestAnimationFrame(() => {
    popKey.value = 1
  })
}

function playCombined() {
  triggerPop()
  const text = sampleChar.value || combinedSyllable.value
  speak(text, 'zh-CN', 0.85, sampleChar.value ? `hz_${sampleChar.value}` : undefined)
}

function selectInitial(ch) {
  playClickSfx()
  initial.value = ch
  if (mode.value === 'free') playCombined()
}

function selectFinal(v) {
  playClickSfx()
  finalVowel.value = v
  if (mode.value === 'free') playCombined()
}

function selectTone(i) {
  playClickSfx()
  toneIdx.value = i
  if (mode.value === 'free') playCombined()
}

function randomCombo() {
  const pick = ENTRIES[Math.floor(Math.random() * ENTRIES.length)]
  initial.value = pick.i
  finalVowel.value = pick.f
  toneIdx.value = pick.t
  playClickSfx()
  playCombined()
}

function switchMode(next) {
  mode.value = next
  challengeFeedback.value = ''
  if (next === 'challenge') nextChallenge()
}

function nextChallenge() {
  const pick = ENTRIES[Math.floor(Math.random() * ENTRIES.length)]
  target.value = { ...pick, syllable: `${pick.i}${applyTone(pick.f, pick.t)}` }
  challengeFeedback.value = ''
  playTarget()
}

function playTarget() {
  if (!target.value) return
  speak(target.value.ch, 'zh-CN', 0.85, `hz_${target.value.ch}`)
}

const { setTimeoutSafe } = useManagedTimers()

onDeactivated(() => {
  stopSpeaking()
})

function checkChallenge() {
  if (!target.value) return
  const ok =
    initial.value === target.value.i &&
    finalVowel.value === target.value.f &&
    toneIdx.value === target.value.t
  if (ok) {
    challengeWins.value += 1
    playMagicMergeSound()
    recordStat('chinese', true)
    rewardStars(2, 'chinese')
    challengeFeedback.value = `🎉 拼对啦！${target.value.ch} = ${target.value.syllable} (+2⭐)`
    challengeFeedbackCls.value = 'text-emerald-600'
    setTimeoutSafe(() => {
      if (mode.value === 'challenge') nextChallenge()
    }, 1050)
  } else {
    playWrongSound()
    recordStat('chinese', false)
    const hints = []
    if (initial.value !== target.value.i) hints.push('声母')
    if (finalVowel.value !== target.value.f) hints.push('韵母')
    if (toneIdx.value !== target.value.t) hints.push('声调')
    challengeFeedback.value = `💡 再检查一下：${hints.join('、')}`
    challengeFeedbackCls.value = 'text-rose-500'
    playTarget()
  }
}
</script>
