<template>
  <div class="bg-white border-4 border-indigo-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
    <!-- 模式切换 + 词族难度切换 -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          class="btn-bounce px-3.5 py-1.5 rounded-xl text-xs font-extrabold border-2 touch-hit-expand"
          :class="mode === 'free' ? 'bg-indigo-500 text-white border-indigo-500' : 'bg-white text-indigo-700 border-indigo-200'"
          @click="switchMode('free')"
        >
          🧩 自由拼词
        </button>
        <button
          type="button"
          class="btn-bounce px-3.5 py-1.5 rounded-xl text-xs font-extrabold border-2 touch-hit-expand"
          :class="mode === 'quiz' ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-amber-700 border-amber-200'"
          @click="switchMode('quiz')"
        >
          🎯 听音拼词
        </button>
        <div class="flex bg-indigo-50 p-1 rounded-xl border border-indigo-100 gap-1">
          <button
            v-for="lv in PHONICS_LEVELS"
            :key="lv.id"
            type="button"
            class="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-extrabold transition touch-hit-expand"
            :class="phonicsLevel === lv.id ? 'bg-indigo-500 text-white shadow-2xs' : 'text-indigo-700'"
            @click="switchPhonicsLevel(lv.id)"
          >
            {{ lv.label }}
          </button>
        </div>
      </div>
      <div v-if="mode === 'quiz'" class="text-xs font-extrabold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full">
        已拼对 {{ wins }} 词 · 每词 +2⭐
      </div>
    </div>

    <!-- 听音拼词目标条 -->
    <div
      v-if="mode === 'quiz' && target"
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
          <div class="text-sm font-extrabold text-amber-900">{{ target.emoji }} {{ target.cn }}</div>
          <div class="text-xs font-bold text-amber-700">选对首字母 + 词尾，拼出这个单词</div>
        </div>
      </div>
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="btn-bounce bg-emerald-500 text-white font-extrabold px-4 py-2 rounded-xl text-xs sm:text-sm"
          @click="checkQuiz"
        >
          ✅ 提交检验
        </button>
        <button
          type="button"
          class="btn-bounce bg-white border border-amber-300 text-amber-800 font-bold px-3 py-2 rounded-xl text-xs"
          @click="nextQuiz"
        >
          换一词
        </button>
      </div>
    </div>

    <!-- 拼词展示台 -->
    <div class="bg-gradient-to-b from-indigo-50/70 to-violet-50/40 border-2 border-indigo-100 rounded-2xl p-5 text-center space-y-3">
      <div class="flex flex-wrap items-center justify-center gap-1.5 sm:gap-3 text-2xl xs:text-3xl sm:text-4xl font-extrabold">
        <button
          type="button"
          class="btn-bounce min-w-[52px] xs:min-w-[64px] h-14 xs:h-16 px-2 rounded-2xl bg-sky-100 border-2 border-sky-300 text-sky-800 flex items-center justify-center"
          @click="speakLetter(onset)"
        >
          {{ onset }}
        </button>
        <span class="text-stone-500">+</span>
        <button
          type="button"
          class="btn-bounce min-w-[60px] xs:min-w-[72px] h-14 xs:h-16 px-2.5 xs:px-3 rounded-2xl bg-emerald-100 border-2 border-emerald-300 text-emerald-800 flex items-center justify-center"
          @click="speakLetter(rime)"
        >
          {{ rime }}
        </button>
        <span class="text-stone-500">=</span>
        <button
          type="button"
          class="btn-bounce min-w-[88px] xs:min-w-[104px] h-14 xs:h-16 px-3 xs:px-4 rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-500 text-white border-2 border-indigo-600 shadow-md flex items-center justify-center tracking-wide"
          :class="{ 'animate-pop': popKey }"
          @click="playCombined"
        >
          {{ combined }}
        </button>
      </div>

      <div v-if="mode === 'free' && matched" class="inline-flex items-center gap-2 bg-white border-2 border-emerald-200 rounded-full px-4 py-1.5 text-sm font-extrabold text-emerald-800">
        <span class="text-2xl">{{ matched.emoji }}</span>
        <span>{{ matched.cn }}</span>
      </div>
      <div v-else-if="feedback" class="text-sm font-extrabold" :class="feedbackCls">{{ feedback }}</div>
      <div v-else class="text-xs font-bold text-stone-500">
        {{ mode === 'free' ? '换个字母试试，拼出真单词！' : '拼好后点上方「提交检验」' }}
      </div>

      <div class="flex items-center justify-center gap-2">
        <button
          type="button"
          class="btn-bounce bg-indigo-500 text-white font-extrabold px-5 py-2 rounded-2xl text-sm shadow-sm"
          @click="playCombined"
        >
          🔊 读出单词
        </button>
        <button
          v-if="mode === 'free'"
          type="button"
          class="btn-bounce bg-white border-2 border-indigo-200 text-indigo-700 font-extrabold px-4 py-2 rounded-2xl text-sm"
          @click="randomWord"
        >
          🎲 随机一词
        </button>
      </div>
    </div>

    <!-- 下方：首字母 & 词尾积木盘 -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
      <div class="bg-sky-50/70 border-2 border-sky-200 rounded-2xl p-3 space-y-2">
        <div class="text-xs font-extrabold text-sky-800">① 选首字母</div>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="o in ONSETS"
            :key="o"
            type="button"
            class="btn-bounce w-11 h-11 rounded-2xl border-2 text-lg font-extrabold"
            :class="onset === o ? 'bg-sky-500 border-sky-500 text-white shadow-xs' : 'bg-white border-sky-200 text-sky-800 hover:bg-sky-100'"
            @click="pickOnset(o)"
          >
            {{ o }}
          </button>
        </div>
      </div>

      <div class="bg-emerald-50/70 border-2 border-emerald-200 rounded-2xl p-3 space-y-2">
        <div class="text-xs font-extrabold text-emerald-800">② 选词尾（Word Family）</div>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="r in RIMES"
            :key="r"
            type="button"
            class="btn-bounce min-w-[56px] h-11 px-3 rounded-2xl border-2 text-base font-extrabold"
            :class="rime === r ? 'bg-emerald-500 border-emerald-500 text-white shadow-xs' : 'bg-white border-emerald-200 text-emerald-800 hover:bg-emerald-100'"
            @click="pickRime(r)"
          >
            -{{ r }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onDeactivated, onBeforeUnmount } from 'vue'
import { useManagedTimers } from '../composables/useManagedTimers.js'
import { activeTerm, recordStat, rewardStars } from '../store/app.js'
import { speak, stopSpeaking, playClickSfx, playMagicMergeSound, playWrongSound } from '../utils/audio.js'
import { phonicsLevelForTerm } from '../utils/gradeNavConfig.js'

const PHONICS_LEVELS = [
  { id: 'cvc', label: 'L1 短元音' },
  { id: 'cvce', label: 'L2 Magic E' },
  { id: 'digraph', label: 'L3 字母组合' },
]

const ONSETS_BY_LEVEL = {
  cvc: ['b', 'c', 'd', 'f', 'h', 'j', 'l', 'm', 'n', 'p', 'r', 's', 't', 'w'],
  cvce: ['b', 'c', 'd', 'f', 'g', 'h', 'k', 'l', 'm', 'n', 'p', 'r', 's', 't'],
  digraph: ['sh', 'ch', 'th', 'b', 'f', 'm', 's', 'c', 'p', 't'],
}
const RIMES_BY_LEVEL = {
  cvc: ['at', 'an', 'ap', 'ag', 'ad', 'en', 'et', 'ig', 'in', 'ip', 'og', 'op', 'ot', 'ug', 'un', 'ut'],
  cvce: ['ake', 'ame', 'ate', 'ike', 'ine', 'ite', 'oke', 'one', 'ope', 'ube', 'ute'],
  digraph: ['ip', 'op', 'in', 'eep', 'eet', 'oon', 'ook', 'ar', 'ark'],
}

const phonicsLevel = ref(phonicsLevelForTerm(activeTerm.value))
const ONSETS = computed(() => ONSETS_BY_LEVEL[phonicsLevel.value] || ONSETS_BY_LEVEL.cvc)
const RIMES = computed(() => RIMES_BY_LEVEL[phonicsLevel.value] || RIMES_BY_LEVEL.cvc)

const WORD_ENTRIES_CVCE = [
  { o: 'c', r: 'ake', emoji: '🎂', cn: '蛋糕' }, { o: 'l', r: 'ake', emoji: '🏞️', cn: '湖泊' },
  { o: 'm', r: 'ake', emoji: '🔨', cn: '制作' }, { o: 'b', r: 'ake', emoji: '🥐', cn: '烘焙' },
  { o: 'n', r: 'ame', emoji: '🏷️', cn: '名字' }, { o: 'g', r: 'ame', emoji: '🎮', cn: '游戏' },
  { o: 's', r: 'ame', emoji: '🟰', cn: '相同的' }, { o: 'c', r: 'ame', emoji: '🚶', cn: '来(过去式)' },
  { o: 'g', r: 'ate', emoji: '🚪', cn: '大门' }, { o: 'l', r: 'ate', emoji: '⏰', cn: '迟到' },
  { o: 'd', r: 'ate', emoji: '📅', cn: '日期' }, { o: 'b', r: 'ike', emoji: '🚲', cn: '自行车' },
  { o: 'l', r: 'ike', emoji: '❤️', cn: '喜欢' }, { o: 'h', r: 'ike', emoji: '🥾', cn: '徒步' },
  { o: 'f', r: 'ine', emoji: '👍', cn: '好的' }, { o: 'l', r: 'ine', emoji: '📏', cn: '线条' },
  { o: 'n', r: 'ine', emoji: '9️⃣', cn: '九' }, { o: 'p', r: 'ine', emoji: '🌲', cn: '松树' },
  { o: 'k', r: 'ite', emoji: '🪁', cn: '风筝' }, { o: 'b', r: 'ite', emoji: '🦷', cn: '咬' },
  { o: 'j', r: 'oke', emoji: '😄', cn: '笑话' }, { o: 'p', r: 'oke', emoji: '👉', cn: '戳' },
  { o: 'b', r: 'one', emoji: '🦴', cn: '骨头' }, { o: 'c', r: 'one', emoji: '🍦', cn: '圆锥体' },
  { o: 'h', r: 'ope', emoji: '🌟', cn: '希望' }, { o: 'r', r: 'ope', emoji: '🪢', cn: '绳子' },
  { o: 'c', r: 'ube', emoji: '🧊', cn: '立方体' }, { o: 't', r: 'ube', emoji: '🧪', cn: '管子' },
  { o: 'c', r: 'ute', emoji: '🥰', cn: '可爱的' }, { o: 'm', r: 'ute', emoji: '🔇', cn: '静音' },
]

const WORD_ENTRIES_DIGRAPH = [
  { o: 'sh', r: 'ip', emoji: '🚢', cn: '大船' }, { o: 'sh', r: 'op', emoji: '🏪', cn: '商店' },
  { o: 'sh', r: 'eep', emoji: '🐑', cn: '绵羊' }, { o: 'ch', r: 'in', emoji: '🙂', cn: '下巴' },
  { o: 'ch', r: 'op', emoji: '🔪', cn: '切' }, { o: 'th', r: 'in', emoji: '📏', cn: '瘦的' },
  { o: 'f', r: 'eet', emoji: '🦶', cn: '双脚' }, { o: 'm', r: 'eet', emoji: '🤝', cn: '遇见' },
  { o: 'm', r: 'oon', emoji: '🌙', cn: '月亮' }, { o: 's', r: 'oon', emoji: '⏳', cn: '很快' },
  { o: 'b', r: 'ook', emoji: '📘', cn: '书本' }, { o: 'c', r: 'ook', emoji: '🍳', cn: '做饭' },
  { o: 'c', r: 'ar', emoji: '🚗', cn: '小汽车' }, { o: 'p', r: 'ark', emoji: '🌳', cn: '公园' },
]

const WORD_ENTRIES = [
  // -at
  { o: 'c', r: 'at', emoji: '🐱', cn: '小猫' },
  { o: 'h', r: 'at', emoji: '🎩', cn: '帽子' },
  { o: 'b', r: 'at', emoji: '🦇', cn: '球棒/蝙蝠' },
  { o: 'm', r: 'at', emoji: '🧘', cn: '垫子' },
  { o: 'r', r: 'at', emoji: '🐀', cn: '老鼠' },
  { o: 'f', r: 'at', emoji: '🐻', cn: '胖胖的' },
  { o: 's', r: 'at', emoji: '🪑', cn: '坐下(过去式)' },
  // -an
  { o: 'f', r: 'an', emoji: '🪭', cn: '风扇' },
  { o: 'm', r: 'an', emoji: '👨', cn: '男人' },
  { o: 'c', r: 'an', emoji: '🥫', cn: '易拉罐/能' },
  { o: 'p', r: 'an', emoji: '🍳', cn: '平底锅' },
  { o: 'r', r: 'an', emoji: '🏃', cn: '跑(过去式)' },
  // -ap
  { o: 'c', r: 'ap', emoji: '🧢', cn: '鸭舌帽' },
  { o: 'm', r: 'ap', emoji: '🗺️', cn: '地图' },
  { o: 't', r: 'ap', emoji: '🚰', cn: '水龙头' },
  { o: 'n', r: 'ap', emoji: '😴', cn: '打盹' },
  // -ag
  { o: 'b', r: 'ag', emoji: '👜', cn: '书包/袋子' },
  { o: 't', r: 'ag', emoji: '🏷️', cn: '标签' },
  { o: 'r', r: 'ag', emoji: '🧻', cn: '抹布' },
  // -ad
  { o: 'd', r: 'ad', emoji: '👨', cn: '爸爸' },
  { o: 's', r: 'ad', emoji: '😢', cn: '难过' },
  { o: 'b', r: 'ad', emoji: '👎', cn: '坏的' },
  { o: 'm', r: 'ad', emoji: '😠', cn: '生气的' },
  // -en
  { o: 'h', r: 'en', emoji: '🐔', cn: '母鸡' },
  { o: 'p', r: 'en', emoji: '🖊️', cn: '钢笔' },
  { o: 'm', r: 'en', emoji: '👥', cn: '男人们' },
  { o: 't', r: 'en', emoji: '🔟', cn: '十' },
  // -et
  { o: 'p', r: 'et', emoji: '🐾', cn: '宠物' },
  { o: 'n', r: 'et', emoji: '🥅', cn: '网' },
  { o: 'w', r: 'et', emoji: '💧', cn: '湿的' },
  { o: 'j', r: 'et', emoji: '✈️', cn: '喷气机' },
  // -ig
  { o: 'p', r: 'ig', emoji: '🐷', cn: '小猪' },
  { o: 'b', r: 'ig', emoji: '🐘', cn: '大的' },
  { o: 'd', r: 'ig', emoji: '⛏️', cn: '挖' },
  { o: 'w', r: 'ig', emoji: '💇', cn: '假发' },
  // -in
  { o: 'p', r: 'in', emoji: '📌', cn: '大头针' },
  { o: 'f', r: 'in', emoji: '🦈', cn: '鱼鳍' },
  { o: 'w', r: 'in', emoji: '🏆', cn: '赢' },
  { o: 't', r: 'in', emoji: '🥫', cn: '铁罐' },
  // -ip
  { o: 'l', r: 'ip', emoji: '👄', cn: '嘴唇' },
  { o: 't', r: 'ip', emoji: '💡', cn: '小提示' },
  { o: 's', r: 'ip', emoji: '🥤', cn: '小口喝' },
  // -og
  { o: 'd', r: 'og', emoji: '🐶', cn: '小狗' },
  { o: 'f', r: 'og', emoji: '🌫️', cn: '大雾' },
  { o: 'l', r: 'og', emoji: '🪵', cn: '原木' },
  { o: 'j', r: 'og', emoji: '🏃', cn: '慢跑' },
  // -op
  { o: 'h', r: 'op', emoji: '🐇', cn: '单脚跳' },
  { o: 'm', r: 'op', emoji: '🧹', cn: '拖把' },
  { o: 't', r: 'op', emoji: '🔝', cn: '陀螺/顶部' },
  { o: 'p', r: 'op', emoji: '🎈', cn: '砰地爆开' },
  // -ot
  { o: 'h', r: 'ot', emoji: '🔥', cn: '热的' },
  { o: 'p', r: 'ot', emoji: '🍲', cn: '锅' },
  { o: 'd', r: 'ot', emoji: '⚫', cn: '圆点' },
  { o: 'l', r: 'ot', emoji: '✨', cn: '很多' },
  // -ug
  { o: 'b', r: 'ug', emoji: '🐞', cn: '小虫子' },
  { o: 'm', r: 'ug', emoji: '☕', cn: '马克杯' },
  { o: 'r', r: 'ug', emoji: '🧶', cn: '地毯' },
  { o: 'h', r: 'ug', emoji: '🤗', cn: '拥抱' },
  // -un
  { o: 's', r: 'un', emoji: '☀️', cn: '太阳' },
  { o: 'r', r: 'un', emoji: '🏃', cn: '跑步' },
  { o: 'f', r: 'un', emoji: '🎉', cn: '乐趣' },
  { o: 'b', r: 'un', emoji: '🥯', cn: '小面包' },
  // -ut
  { o: 'c', r: 'ut', emoji: '✂️', cn: '剪开' },
  { o: 'n', r: 'ut', emoji: '🥜', cn: '坚果' },
  { o: 'h', r: 'ut', emoji: '🛖', cn: '小屋' },
]

const ALL_WORD_ENTRIES = computed(() =>
  phonicsLevel.value === 'cvce' ? WORD_ENTRIES_CVCE : phonicsLevel.value === 'digraph' ? WORD_ENTRIES_DIGRAPH : WORD_ENTRIES,
)
const WORD_MAP = Object.fromEntries([...WORD_ENTRIES, ...WORD_ENTRIES_CVCE, ...WORD_ENTRIES_DIGRAPH].map((e) => [`${e.o}${e.r}`, e]))

function switchPhonicsLevel(lv) {
  stopSpeaking()
  phonicsLevel.value = lv
  const list = ALL_WORD_ENTRIES.value
  onset.value = list[0].o
  rime.value = list[0].r
  feedback.value = ''
  if (mode.value === 'quiz') nextQuiz()
}

const mode = ref('free') // free | quiz
const initialEntries = WORD_ENTRIES_BY_LEVEL_INIT()
function WORD_ENTRIES_BY_LEVEL_INIT() {
  return phonicsLevel.value === 'cvce' ? WORD_ENTRIES_CVCE : phonicsLevel.value === 'digraph' ? WORD_ENTRIES_DIGRAPH : WORD_ENTRIES
}
const onset = ref(initialEntries[0].o)
const rime = ref(initialEntries[0].r)

watch(activeTerm, (next) => {
  const lv = phonicsLevelForTerm(next)
  if (phonicsLevel.value !== lv) {
    switchPhonicsLevel(lv)
  }
})
const popKey = ref(0)
const target = ref(null)
const wins = ref(0)
const feedback = ref('')
const feedbackCls = ref('')

const combined = computed(() => `${onset.value}${rime.value}`)
const matched = computed(() => WORD_MAP[combined.value] || null)

function triggerPop() {
  popKey.value = 0
  requestAnimationFrame(() => {
    popKey.value = 1
  })
}

function speakLetter(txt) {
  playClickSfx()
  speak(txt, 'en-US', 0.8)
}

function playCombined() {
  triggerPop()
  speak(combined.value, 'en-US', 0.82, `en_${combined.value}`)
}

function pickOnset(o) {
  playClickSfx()
  onset.value = o
  if (mode.value === 'free') playCombined()
}

function pickRime(r) {
  playClickSfx()
  rime.value = r
  if (mode.value === 'free') playCombined()
}

function randomWord() {
  const list = ALL_WORD_ENTRIES.value
  const e = list[Math.floor(Math.random() * list.length)]
  onset.value = e.o
  rime.value = e.r
  playClickSfx()
  playCombined()
}

function switchMode(next) {
  clearManagedTimers()
  quizLocked.value = false
  mode.value = next
  feedback.value = ''
  if (next === 'quiz') nextQuiz()
}

function nextQuiz() {
  clearManagedTimers()
  quizLocked.value = false
  const list = ALL_WORD_ENTRIES.value
  target.value = list[Math.floor(Math.random() * list.length)]
  feedback.value = ''
  playTarget()
}

function playTarget() {
  if (!target.value) return
  const w = `${target.value.o}${target.value.r}`
  speak(w, 'en-US', 0.82, `en_${w}`)
}

const { setTimeoutSafe, clearAll: clearManagedTimers } = useManagedTimers()
const quizLocked = ref(false)

function checkQuiz() {
  if (!target.value || quizLocked.value) return
  const ok = onset.value === target.value.o && rime.value === target.value.r
  if (ok) {
    quizLocked.value = true
    wins.value += 1
    playMagicMergeSound()
    recordStat('english', true, 'phonics')
    rewardStars(2, 'english')
    feedback.value = `🎉 拼对啦！${target.value.o}${target.value.r} = ${target.value.cn} (+2⭐)`
    feedbackCls.value = 'text-emerald-600'
    setTimeoutSafe(() => {
      if (mode.value === 'quiz') nextQuiz()
    }, 1050)
  } else {
    playWrongSound()
    recordStat('english', false, 'phonics')
    const hints = []
    if (onset.value !== target.value.o) hints.push('首字母')
    if (rime.value !== target.value.r) hints.push('词尾')
    feedback.value = `💡 再听听，检查一下：${hints.join('、')}`
    feedbackCls.value = 'text-rose-500'
    playTarget()
  }
}

onDeactivated(stopSpeaking)
onBeforeUnmount(stopSpeaking)
</script>
