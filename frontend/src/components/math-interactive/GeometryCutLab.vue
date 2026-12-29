<template>
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
    <!-- 左割补方格纸舞台 (7 cols) -->
    <div class="lg:col-span-7 bg-gradient-to-b from-teal-50 via-white to-sky-50/40 border-2 border-teal-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <span class="bg-white border-2 border-teal-200 rounded-2xl px-4 py-1.5 text-base sm:text-lg font-extrabold text-teal-950">
            {{ shapeTitle }}
          </span>
          <span v-if="q.tierLabel" class="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-sky-50 text-sky-700 border border-sky-200">
            {{ q.tierLabel }}
          </span>
        </div>
        <span v-if="transformed" class="text-xs font-extrabold px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 animate-pop font-mono">
          {{ q.formula }}
        </span>
      </div>

      <!-- SVG 方格纸 + 割补动画 -->
      <div class="bg-white border-2 border-teal-100 rounded-2xl p-2 sm:p-3">
        <svg viewBox="0 0 420 200" class="w-full max-w-[460px] mx-auto block" aria-label="图形面积割补演示">
          <defs>
            <pattern id="geoGridV2" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#E2E8F0" stroke-width="1" />
            </pattern>
          </defs>
          <rect x="0" y="0" width="420" height="200" fill="url(#geoGridV2)" rx="12" />

          <!-- 1. 平行四边形 -> 长方形 -->
          <template v-if="q.shape === 'parallelogram'">
            <polygon points="118,44 310,44 262,148 118,148" fill="#5EEAD4" fill-opacity="0.7" stroke="#0F766E" stroke-width="2.5" />
            <line x1="118" y1="44" x2="118" y2="148" stroke="#E11D48" stroke-width="2.5" stroke-dasharray="6 4" />
            <g :style="{ transform: cutDone ? (transformed ? 'translate(192px, 0px)' : 'translate(-12px, 0px)') : 'translate(0px, 0px)', transition: 'transform 0.7s cubic-bezier(0.34, 1.56, 0.64, 1)' }">
              <polygon points="70,148 118,44 118,148" fill="#FCD34D" fill-opacity="0.88" stroke="#B45309" stroke-width="2.5" />
            </g>
            <text x="190" y="172" text-anchor="middle" font-size="13" font-weight="800" fill="#0F766E">底 a = {{ q.base }} cm</text>
            <text x="106" y="100" text-anchor="end" font-size="12" font-weight="800" fill="#E11D48">h={{ q.height }}</text>
          </template>

          <!-- 2. 双三角形 -> 平行四边形 -->
          <template v-else-if="q.shape === 'triangle'">
            <polygon points="110,148 250,148 160,48" fill="#93C5FD" fill-opacity="0.85" stroke="#1D4ED8" stroke-width="2.5" />
            <line x1="160" y1="48" x2="160" y2="148" stroke="#E11D48" stroke-width="2.5" stroke-dasharray="5 4" />
            <g class="transition-[transform,opacity] duration-700" :style="{ opacity: cutDone ? 1 : 0, transform: cutDone ? (transformed ? 'translate(140px, 0px) rotate(180deg)' : 'translate(32px, -18px) rotate(0deg)') : 'translate(0px, 0px) rotate(0deg)', transformOrigin: '180px 98px', transition: 'transform 0.8s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.7s ease-out', pointerEvents: cutDone ? 'auto' : 'none' }">
              <polygon points="110,148 250,148 160,48" fill="#FDE68A" fill-opacity="0.8" stroke="#B45309" stroke-width="2.5" stroke-dasharray="5 3" />
            </g>
            <text x="180" y="172" text-anchor="middle" font-size="13" font-weight="800" fill="#1D4ED8">底 a = {{ q.base }} cm</text>
            <text x="152" y="102" text-anchor="end" font-size="12" font-weight="800" fill="#E11D48">h={{ q.height }}</text>
          </template>

          <!-- 3. 双梯形 -> 平行四边形 -->
          <template v-else-if="q.shape === 'trapezoid'">
            <polygon points="118,52 198,52 246,148 86,148" fill="#C4B5FD" fill-opacity="0.85" stroke="#6D28D9" stroke-width="2.5" />
            <line x1="118" y1="52" x2="118" y2="148" stroke="#E11D48" stroke-width="2.5" stroke-dasharray="5 4" />
            <g class="transition-[transform,opacity] duration-700" :style="{ opacity: cutDone ? 1 : 0, transform: cutDone ? (transformed ? 'translate(166px, 0px) rotate(180deg)' : 'translate(40px, -16px) rotate(0deg)') : 'translate(0px, 0px) rotate(0deg)', transformOrigin: '166px 100px', transition: 'transform 0.8s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.7s ease-out', pointerEvents: cutDone ? 'auto' : 'none' }">
              <polygon points="118,52 198,52 246,148 86,148" fill="#FBCFE8" fill-opacity="0.8" stroke="#BE185D" stroke-width="2.5" stroke-dasharray="5 3" />
            </g>
            <text x="158" y="42" text-anchor="middle" font-size="12" font-weight="800" fill="#6D28D9">上底 a = {{ q.topBase }}</text>
            <text x="166" y="172" text-anchor="middle" font-size="12" font-weight="800" fill="#6D28D9">下底 b = {{ q.bottomBase }}</text>
            <text x="110" y="104" text-anchor="end" font-size="12" font-weight="800" fill="#E11D48">h={{ q.height }}</text>
          </template>

          <!-- 4. 五六年级：L 形组合图形（补全相减法） -->
          <template v-else-if="q.shape === 'composite'">
            <polygon points="110,36 226,36 226,86 300,86 300,158 110,158" fill="#5EEAD4" fill-opacity="0.8" stroke="#0F766E" stroke-width="2.5" />
            <g class="transition-[transform,opacity] duration-700" :style="{ opacity: cutDone ? 1 : 0, transform: cutDone ? 'scale(1)' : 'scale(0.95)', transformOrigin: '263px 61px', pointerEvents: cutDone ? 'auto' : 'none' }">
              <rect x="226" y="36" width="74" height="50" :fill="transformed ? '#FCA5A5' : '#FEF3C7'" fill-opacity="0.7" stroke="#E11D48" stroke-width="2" stroke-dasharray="6 4" />
              <text x="263" y="66" text-anchor="middle" font-size="11" font-weight="800" fill="#991B1B">缺 {{ q.w }}×{{ q.h }}</text>
            </g>
            <text x="205" y="178" text-anchor="middle" font-size="12" font-weight="800" fill="#0F766E">大宽 W = {{ q.W }} cm</text>
            <text x="98" y="102" text-anchor="end" font-size="12" font-weight="800" fill="#0F766E">H={{ q.H }}</text>
          </template>

          <!-- 5. 六年级：圆（16 等分扇形展开近似长方形） -->
          <template v-else-if="q.shape === 'circle'">
            <g
              class="transition-[opacity,transform] duration-300 ease-out"
              :style="{
                opacity: !transformed ? 1 : 0,
                transform: !transformed ? 'scale(1)' : 'scale(0.95)',
                transformOrigin: '210px 96px',
                pointerEvents: !transformed ? 'auto' : 'none',
              }"
            >
              <circle cx="210" cy="96" r="62" fill="#E0F2FE" stroke="#0284C7" stroke-width="2.5" />
              <g v-for="i in 16" :key="'sec-' + i">
                <path :d="circleSlicePath(210, 96, 62, i - 1, 16)" :fill="i % 2 === 0 ? '#60A5FA' : '#FB7185'" fill-opacity="0.82" stroke="#FFFFFF" stroke-width="1" />
              </g>
              <line x1="210" y1="96" x2="272" y2="96" stroke="#1E293B" stroke-width="2.5" />
              <text x="242" y="90" text-anchor="middle" font-size="12" font-weight="800" fill="#0F172A">r = {{ q.r }}</text>
            </g>
            <g
              class="transition-[opacity,transform] duration-300 ease-out"
              :style="{
                opacity: transformed ? 1 : 0,
                transform: transformed ? 'scale(1)' : 'scale(0.95)',
                transformOrigin: '210px 96px',
                pointerEvents: transformed ? 'auto' : 'none',
              }"
            >
              <rect x="92" y="66" width="236" height="60" rx="6" fill="#E0F2FE" stroke="#0284C7" stroke-width="2" stroke-dasharray="6 4" />
              <g v-for="i in 8" :key="'top-' + i">
                <polygon :points="`${92 + (i - 1) * 29.5},126 ${92 + i * 29.5},126 ${92 + (i - 0.5) * 29.5},66`" fill="#60A5FA" fill-opacity="0.85" stroke="#FFFFFF" stroke-width="1" />
              </g>
              <g v-for="i in 8" :key="'bot-' + i">
                <polygon :points="`${92 + (i - 0.5) * 29.5},66 ${92 + (i + 0.5) * 29.5},66 ${92 + i * 29.5},126`" fill="#FB7185" fill-opacity="0.85" stroke="#FFFFFF" stroke-width="1" />
              </g>
              <text x="210" y="150" text-anchor="middle" font-size="12" font-weight="800" fill="#0369A1">长 ≈ πr（半圆周长）= 3.14 × {{ q.r }}</text>
              <text x="80" y="100" text-anchor="end" font-size="12" font-weight="800" fill="#E11D48">宽=r</text>
            </g>
          </template>

          <!-- 6. 六年级：同心圆环（挖去内圆） -->
          <template v-else>
            <circle cx="210" cy="96" r="68" fill="#818CF8" fill-opacity="0.85" stroke="#3730A3" stroke-width="2.5" />
            <circle cx="210" cy="96" :r="transformed ? 34 : 36" :fill="transformed ? '#FFFFFF' : '#FDE68A'" stroke="#B45309" stroke-width="2.5" stroke-dasharray="5 3" />
            <text x="210" y="182" text-anchor="middle" font-size="12" font-weight="800" fill="#3730A3">外半径 R = {{ q.outerR }} cm · 内半径 r = {{ q.innerR }} cm</text>
          </template>
        </svg>
      </div>

      <!-- 动画操作按钮 -->
      <div class="flex flex-wrap justify-center gap-2">
        <button
          v-if="!cutDone"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[48px] px-5 py-2.5 rounded-2xl bg-teal-500 text-white font-extrabold text-sm shadow-xs"
          @click="doCutOrClone"
        >
          {{ step1BtnLabel }}
        </button>
        <button
          v-else-if="!transformed"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[48px] px-5 py-2.5 rounded-2xl bg-amber-500 text-white font-extrabold text-sm shadow-xs"
          @click="doTransform"
        >
          {{ step2BtnLabel }}
        </button>
        <span v-else class="text-xs font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full">
          ✅ 转化完成！公式：{{ q.formula }}
        </span>
      </div>
    </div>

    <!-- 右互动问答区 (5 cols) -->
    <div class="lg:col-span-5 bg-white border-2 border-teal-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      <div class="text-sm font-extrabold text-teal-900">
        {{ stage === 'step1' ? '第 1 步：亲手割补转化图形' : stage === 'step2' ? '第 2 步：算出图形面积 (cm²)' : '🎉 推导通关！' }}
      </div>

      <div v-if="stage === 'step1'" class="bg-teal-50 border-2 border-teal-200 rounded-2xl p-4 text-center space-y-2">
        <div class="text-4xl">✂️</div>
        <div class="text-sm font-extrabold text-teal-900">点击左边按钮，亲眼看看面积公式是怎么推导出来的！</div>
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
            class="btn-bounce tablet-touch-btn min-h-[56px] rounded-2xl border-2 text-lg sm:text-xl font-extrabold tabular-nums"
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
import { useManagedTimers } from '../../composables/useManagedTimers.js'

const { setTimeoutSafe } = useManagedTimers()
import { generateGeometryCutQuestion } from './labGenerators.js'
import { playClickSfx, playMagicMergeSound } from '../../utils/audio.js'

const props = defineProps({
  term: { type: String, default: 'g4_s1' },
  gradeNum: { type: Number, default: 4 },
  autoVoice: { type: Boolean, default: true },
  replayKey: { type: Number, default: 0 },
})
const emit = defineEmits(['update-teacher', 'complete', 'wrong'])

const q = ref(generateGeometryCutQuestion(props.term))
const cutDone = ref(false)
const transformed = ref(false)
const stage = ref('step1')
const wrongOpt = ref(null)
const feedbackText = ref('')
const feedbackCls = ref('')

const shapeTitle = computed(() => {
  if (q.value.shape === 'parallelogram') return '平行四边形 → 长方形'
  if (q.value.shape === 'triangle') return '双三角形 → 平行四边形'
  if (q.value.shape === 'trapezoid') return '双梯形 → 平行四边形'
  if (q.value.shape === 'composite') return 'L 形组合图形 → 补全相减'
  if (q.value.shape === 'circle') return '圆 → 16 等分近似长方形'
  return '圆环 → 大圆挖小圆'
})

const step1BtnLabel = computed(() => {
  if (q.value.shape === 'parallelogram') return '✂️ 沿高剪下左角'
  if (q.value.shape === 'composite') return '📐 补全右上角虚线框'
  if (q.value.shape === 'circle') return '🔪 沿半径切成 16 份'
  if (q.value.shape === 'ring') return '⭕ 标出内外圆'
  return '🔄 克隆一份相同的图形'
})

const step2BtnLabel = computed(() => {
  if (q.value.shape === 'parallelogram') return '➡️ 平移拼到右边变长方形'
  if (q.value.shape === 'composite') return '➖ 减去缺角算组合面积'
  if (q.value.shape === 'circle') return '↔️ 咬合展开成近似长方形'
  if (q.value.shape === 'ring') return '✂️ 挖去中间小圆'
  return '🔄 旋转 180° 拼成平行四边形'
})

function circleSlicePath(cx, cy, r, idx, total) {
  const a1 = -Math.PI / 2 + (idx * 2 * Math.PI) / total
  const a2 = -Math.PI / 2 + ((idx + 1) * 2 * Math.PI) / total
  return `M ${cx} ${cy} L ${(cx + r * Math.cos(a1)).toFixed(1)} ${(cy + r * Math.sin(a1)).toFixed(1)} A ${r} ${r} 0 0 1 ${(cx + r * Math.cos(a2)).toFixed(1)} ${(cy + r * Math.sin(a2)).toFixed(1)} Z`
}

function resetQuestion() {
  q.value = generateGeometryCutQuestion(props.term)
  cutDone.value = false
  transformed.value = false
  stage.value = 'step1'
  wrongOpt.value = null
  feedbackText.value = ''
  emit('update-teacher', `我们来推导「${shapeTitle.value}」的面积，点击左边按钮开始操作！`)
}

function doCutOrClone() {
  playClickSfx()
  cutDone.value = true
}

function doTransform() {
  playMagicMergeSound()
  transformed.value = true
  stage.value = 'step2'
  feedbackText.value = `✨ 推导成功：${q.value.formula}，快算出面积吧！`
  feedbackCls.value = 'text-emerald-600'
  emit('update-teacher', `转化成功！套用公式算出面积等于多少平方厘米？`)
}

function answer(opt) {
  if (stage.value !== 'step2') return
  if (opt === q.value.area) {
    stage.value = 'done'
    feedbackText.value = `🎉 答对啦！面积是 ${q.value.area} cm² (+3⭐)`
    feedbackCls.value = 'text-emerald-600'
    emit('complete', { stars: 3, knowledgeKey: 'math_geo_cut' })
  } else {
    wrongOpt.value = opt
    feedbackText.value = `💡 再对照公式 ${q.value.formula} 检查一下哦！`
    feedbackCls.value = 'text-rose-500'
    emit('wrong', { knowledgeKey: 'math_geo_cut', question: `${shapeTitle.value} 面积`, answer: q.value.area })
    setTimeoutSafe(() => { if (wrongOpt.value === opt) wrongOpt.value = null }, 600)
  }
}

watch([() => props.term, () => props.gradeNum, () => props.replayKey], () => resetQuestion(), { immediate: true })
</script>
