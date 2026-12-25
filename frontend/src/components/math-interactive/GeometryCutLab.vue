<template>
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
    <!-- 左割补方格纸舞台 (7 cols) -->
    <div class="lg:col-span-7 bg-gradient-to-b from-teal-50 via-white to-sky-50/40 border-4 border-teal-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="bg-white border-2 border-teal-200 rounded-2xl px-4 py-1.5 text-base sm:text-lg font-extrabold text-teal-950">
          {{ shapeTitle }}
        </span>
        <span v-if="transformed" class="text-xs font-extrabold px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 animate-pop font-mono">
          {{ q.formula }}
        </span>
      </div>

      <!-- SVG 方格纸 + 平滑割补动画 -->
      <div class="bg-white border-2 border-teal-100 rounded-2xl p-2 sm:p-3">
        <svg viewBox="0 0 420 200" class="w-full max-w-[460px] mx-auto block" aria-label="图形面积割补演示">
          <defs>
            <pattern id="geoGrid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#E2E8F0" stroke-width="1" />
            </pattern>
          </defs>
          <rect x="0" y="0" width="420" height="200" fill="url(#geoGrid)" rx="12" />

          <!-- 1. 平行四边形 -> 长方形 -->
          <template v-if="q.shape === 'parallelogram'">
            <!-- 主体梯形部分 -->
            <polygon points="118,44 310,44 262,148 118,148" fill="#5EEAD4" fill-opacity="0.7" stroke="#0F766E" stroke-width="2.5" />
            <!-- 沿高虚线 -->
            <line x1="118" y1="44" x2="118" y2="148" stroke="#E11D48" stroke-width="2.5" stroke-dasharray="6 4" />
            <!-- 左侧被剪下的直角三角形，点击平移到右侧 -->
            <g
              :style="{
                transform: cutDone ? (transformed ? 'translate(192px, 0px)' : 'translate(-12px, 0px)') : 'translate(0px, 0px)',
                transition: 'transform 0.7s cubic-bezier(0.34, 1.56, 0.64, 1)',
              }"
            >
              <polygon points="70,148 118,44 118,148" fill="#FCD34D" fill-opacity="0.88" stroke="#B45309" stroke-width="2.5" />
            </g>
            <text x="190" y="172" text-anchor="middle" font-size="13" font-weight="800" fill="#0F766E">底 a = {{ q.base }} cm</text>
            <text x="106" y="100" text-anchor="end" font-size="12" font-weight="800" fill="#E11D48">h={{ q.height }}</text>
          </template>

          <!-- 2. 两个全等三角形 -> 平行四边形 -->
          <template v-else-if="q.shape === 'triangle'">
            <polygon points="110,148 250,148 160,48" fill="#93C5FD" fill-opacity="0.85" stroke="#1D4ED8" stroke-width="2.5" />
            <line x1="160" y1="48" x2="160" y2="148" stroke="#E11D48" stroke-width="2.5" stroke-dasharray="5 4" />
            <g
              v-if="cutDone"
              :style="{
                transform: transformed ? 'translate(140px, 0px) rotate(180deg)' : 'translate(32px, -18px) rotate(0deg)',
                transformOrigin: '180px 98px',
                transition: 'transform 0.8s cubic-bezier(0.34, 1.56, 0.64, 1)',
              }"
            >
              <polygon points="110,148 250,148 160,48" fill="#FDE68A" fill-opacity="0.8" stroke="#B45309" stroke-width="2.5" stroke-dasharray="5 3" />
            </g>
            <text x="180" y="172" text-anchor="middle" font-size="13" font-weight="800" fill="#1D4ED8">底 a = {{ q.base }} cm</text>
            <text x="152" y="102" text-anchor="end" font-size="12" font-weight="800" fill="#E11D48">h={{ q.height }}</text>
          </template>

          <!-- 3. 两个全等梯形 -> 平行四边形 -->
          <template v-else>
            <polygon points="118,52 198,52 246,148 86,148" fill="#C4B5FD" fill-opacity="0.85" stroke="#6D28D9" stroke-width="2.5" />
            <line x1="118" y1="52" x2="118" y2="148" stroke="#E11D48" stroke-width="2.5" stroke-dasharray="5 4" />
            <g
              v-if="cutDone"
              :style="{
                transform: transformed ? 'translate(166px, 0px) rotate(180deg)' : 'translate(40px, -16px) rotate(0deg)',
                transformOrigin: '166px 100px',
                transition: 'transform 0.8s cubic-bezier(0.34, 1.56, 0.64, 1)',
              }"
            >
              <polygon points="118,52 198,52 246,148 86,148" fill="#FBCFE8" fill-opacity="0.8" stroke="#BE185D" stroke-width="2.5" stroke-dasharray="5 3" />
            </g>
            <text x="158" y="42" text-anchor="middle" font-size="12" font-weight="800" fill="#6D28D9">上底 a = {{ q.topBase }}</text>
            <text x="166" y="172" text-anchor="middle" font-size="12" font-weight="800" fill="#6D28D9">下底 b = {{ q.bottomBase }}</text>
            <text x="110" y="104" text-anchor="end" font-size="12" font-weight="800" fill="#E11D48">h={{ q.height }}</text>
          </template>
        </svg>
      </div>

      <!-- 割补动画按钮 -->
      <div class="flex flex-wrap justify-center gap-2">
        <button
          v-if="!cutDone"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[48px] px-5 py-2.5 rounded-2xl bg-teal-500 text-white font-extrabold text-sm shadow-xs"
          @click="doCutOrClone"
        >
          {{ q.shape === 'parallelogram' ? '✂️ 沿高剪下左角' : '🔄 克隆一份相同的图形' }}
        </button>
        <button
          v-else-if="!transformed"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[48px] px-5 py-2.5 rounded-2xl bg-amber-500 text-white font-extrabold text-sm shadow-xs"
          @click="doTransform"
        >
          {{ q.shape === 'parallelogram' ? '➡️ 平移拼到右边变长方形' : '🔄 旋转 180° 拼成平行四边形' }}
        </button>
        <span v-else class="text-xs font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full">
          {{ q.shape === 'parallelogram' ? '✅ 拼成长方形！面积 = 底 × 高' : q.shape === 'triangle' ? '✅ 两个拼成平行四边形，所以要 ÷ 2！' : '✅ 新底 = 上底 + 下底，两个拼一起所以要 ÷ 2！' }}
        </span>
      </div>
    </div>

    <!-- 右互动问答区 (5 cols) -->
    <div class="lg:col-span-5 bg-white border-4 border-teal-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      <div class="text-sm font-extrabold text-teal-900">
        {{ stage === 'step1' ? '第 1 步：亲手割补转化图形' : stage === 'step2' ? '第 2 步：算出图形面积 (cm²)' : '🎉 推导通关！' }}
      </div>

      <div v-if="stage === 'step1'" class="bg-teal-50 border-2 border-teal-200 rounded-2xl p-4 text-center space-y-2">
        <div class="text-4xl">✂️</div>
        <div class="text-sm font-extrabold text-teal-900">
          点击左边按钮，亲眼看看面积公式是怎么推导出来的！
        </div>
      </div>

      <div v-else-if="stage === 'step2'" class="space-y-3">
        <div class="bg-amber-50 border border-amber-200 rounded-2xl p-3 text-center font-mono text-sm font-extrabold text-amber-900">
          {{ q.formula }}
        </div>
        <div class="grid grid-cols-2 gap-3">
          <button
            v-for="opt in q.options"
            :key="opt"
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[56px] rounded-2xl border-2 text-xl font-extrabold tabular-nums"
            :class="wrongOpt === opt ? 'bg-rose-100 border-rose-400 text-rose-700 animate-shake' : 'bg-teal-50 border-teal-200 text-teal-900 hover:bg-teal-100'"
            @click="answer(opt)"
          >
            {{ opt }} cm²
          </button>
        </div>
      </div>

      <div v-else class="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-5 text-center space-y-3">
        <div class="text-5xl">🏆</div>
        <div class="text-base font-extrabold text-emerald-800">面积 = {{ q.area }} cm²</div>
        <div class="text-xs font-mono font-bold text-emerald-700">{{ q.formula }}</div>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-teal-500 to-sky-500 text-white font-extrabold text-sm shadow-sm"
          @click="resetQuestion"
        >
          🚀 再推一道新图形
        </button>
      </div>

      <div class="min-h-[24px] text-center text-sm font-extrabold" :class="feedbackCls">{{ feedbackText }}</div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { generateGeometryCutQuestion } from './labGenerators.js'
import { playClickSfx, playMagicMergeSound } from '../../utils/audio.js'

const props = defineProps({
  gradeNum: { type: Number, default: 4 },
  autoVoice: { type: Boolean, default: true },
  replayKey: { type: Number, default: 0 },
})
const emit = defineEmits(['update-teacher', 'complete', 'wrong'])

const q = ref(generateGeometryCutQuestion(props.gradeNum))
const cutDone = ref(false)
const transformed = ref(false)
const stage = ref('step1')
const wrongOpt = ref(null)
const feedbackText = ref('')
const feedbackCls = ref('')

const shapeTitle = computed(() =>
  q.value.shape === 'parallelogram'
    ? '平行四边形 → 长方形'
    : q.value.shape === 'triangle'
      ? '双三角形 → 平行四边形'
      : '双梯形 → 平行四边形',
)

function resetQuestion() {
  q.value = generateGeometryCutQuestion(props.gradeNum)
  cutDone.value = false
  transformed.value = false
  stage.value = 'step1'
  wrongOpt.value = null
  feedbackText.value = ''
  const line = q.value.shape === 'parallelogram'
    ? '我们来求平行四边形的面积，先沿高剪下左边的三角形吧！'
    : q.value.shape === 'triangle'
      ? '先克隆一个一模一样的三角形，看看能拼成什么图形！'
      : '先克隆一个一模一样的梯形，再旋转拼合推导公式！'
  emit('update-teacher', line)
}

function doCutOrClone() {
  playClickSfx()
  cutDone.value = true
  emit('update-teacher', q.value.shape === 'parallelogram' ? '剪好啦！再点击平移拼到右边！' : '克隆好啦！点击旋转一百八十度拼合！')
}

function doTransform() {
  playMagicMergeSound()
  transformed.value = true
  stage.value = 'step2'
  feedbackText.value = `✨ 推导成功：${q.value.formula}，快算出面积吧！`
  feedbackCls.value = 'text-emerald-600'
  emit('update-teacher', q.value.shape === 'parallelogram' ? '拼成长方形啦！面积就是底乘高，算算等于多少？' : '拼成平行四边形啦！因为用了两个一样的图形，别忘了除以二哦！')
}

function answer(opt) {
  if (stage.value !== 'step2') return
  if (opt === q.value.area) {
    stage.value = 'done'
    feedbackText.value = `🎉 答对啦！面积是 ${q.value.area} cm² (+3⭐)`
    feedbackCls.value = 'text-emerald-600'
    emit('update-teacher', `太棒了！面积就是 ${q.value.area} 平方厘米！`)
    emit('complete', { stars: 3, knowledgeKey: 'math_geo_cut' })
  } else {
    wrongOpt.value = opt
    feedbackText.value = q.value.shape === 'parallelogram' ? '💡 用底乘高试试看哦' : '💡 记得最后要除以 2 哦！'
    feedbackCls.value = 'text-rose-500'
    emit('wrong', { knowledgeKey: 'math_geo_cut', question: `${shapeTitle.value} 面积`, answer: q.value.area })
    setTimeout(() => { if (wrongOpt.value === opt) wrongOpt.value = null }, 600)
  }
}

watch(() => props.replayKey, () => resetQuestion())
watch(() => props.gradeNum, () => resetQuestion(), { immediate: true })
</script>
