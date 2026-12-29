<template>
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
    <!-- 左立体展开/填块舞台 (7 cols) -->
    <div class="lg:col-span-7 bg-gradient-to-b from-cyan-50 via-white to-indigo-50/40 border-4 border-cyan-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <span class="bg-white border-2 border-cyan-200 rounded-2xl px-4 py-1.5 text-base sm:text-lg font-extrabold text-cyan-950">
            {{ titleText }}
          </span>
          <span v-if="q.tierLabel" class="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-sky-50 text-sky-700 border border-sky-200">
            {{ q.tierLabel }}
          </span>
        </div>
        <span class="text-xs font-extrabold px-3 py-1 rounded-full bg-cyan-100 text-cyan-900 border border-cyan-300">
          {{ q.mode === 'surface' ? '求表面积 (cm²)' : '求体积 (cm³)' }}
        </span>
      </div>

      <div class="bg-white border-2 border-cyan-100 rounded-2xl p-3">
        <svg viewBox="0 0 380 200" class="w-full max-w-[440px] mx-auto block" aria-label="立体展开与体积演示">
          <!-- 长方体/正方体 -->
          <template v-if="q.shape !== 'cylinder'">
            <g
              class="transition-[opacity,transform] duration-300 ease-out"
              :style="{
                opacity: q.mode === 'surface' && unfolded ? 1 : 0,
                transform: q.mode === 'surface' && unfolded ? 'scale(1)' : 'scale(0.95)',
                transformOrigin: '190px 100px',
                pointerEvents: q.mode === 'surface' && unfolded ? 'auto' : 'none',
              }"
            >
              <!-- 十字展开图：三对彩色配对面 -->
              <rect x="130" y="16" width="80" height="44" fill="#86EFAC" stroke="#15803D" stroke-width="2" />
              <text x="170" y="42" text-anchor="middle" font-size="11" font-weight="800" fill="#14532D">上 {{ q.dims.l }}×{{ q.dims.w }}</text>
              <rect x="66" y="60" width="64" height="58" fill="#FDBA74" stroke="#C2410C" stroke-width="2" />
              <text x="98" y="93" text-anchor="middle" font-size="11" font-weight="800" fill="#7C2D12">左 {{ q.dims.w }}×{{ q.dims.h }}</text>
              <rect x="130" y="60" width="80" height="58" fill="#93C5FD" stroke="#1D4ED8" stroke-width="2" />
              <text x="170" y="93" text-anchor="middle" font-size="11" font-weight="800" fill="#1E3A8A">前 {{ q.dims.l }}×{{ q.dims.h }}</text>
              <rect x="210" y="60" width="64" height="58" fill="#FDBA74" stroke="#C2410C" stroke-width="2" />
              <text x="242" y="93" text-anchor="middle" font-size="11" font-weight="800" fill="#7C2D12">右 {{ q.dims.w }}×{{ q.dims.h }}</text>
              <rect x="130" y="118" width="80" height="44" fill="#86EFAC" stroke="#15803D" stroke-width="2" />
              <text x="170" y="144" text-anchor="middle" font-size="11" font-weight="800" fill="#14532D">下 {{ q.dims.l }}×{{ q.dims.w }}</text>
              <rect x="274" y="60" width="80" height="58" fill="#93C5FD" stroke="#1D4ED8" stroke-width="2" />
              <text x="314" y="93" text-anchor="middle" font-size="11" font-weight="800" fill="#1E3A8A">后 {{ q.dims.l }}×{{ q.dims.h }}</text>
            </g>
            <g
              class="transition-[opacity,transform] duration-300 ease-out"
              :style="{
                opacity: !(q.mode === 'surface' && unfolded) ? 1 : 0,
                transform: !(q.mode === 'surface' && unfolded) ? 'scale(1)' : 'scale(0.95)',
                transformOrigin: '190px 100px',
                pointerEvents: !(q.mode === 'surface' && unfolded) ? 'auto' : 'none',
              }"
            >
              <!-- 2.5D 等轴测立体图 -->
              <polygon points="120,66 220,66 260,40 160,40" :fill="fillLayers > 0 ? '#86EFAC' : '#E0F2FE'" stroke="#0E7490" stroke-width="2.5" />
              <polygon points="120,66 220,66 220,148 120,148" :fill="fillLayers > 0 ? '#60A5FA' : '#BAE6FD'" stroke="#0E7490" stroke-width="2.5" />
              <polygon points="220,66 260,40 260,122 220,148" :fill="fillLayers > 0 ? '#FDBA74' : '#7DD3FC'" stroke="#0E7490" stroke-width="2.5" />
              <text x="170" y="170" text-anchor="middle" font-size="12" font-weight="800" fill="#0E7490">长 {{ q.dims.l }} cm · 宽 {{ q.dims.w }} cm · 高 {{ q.dims.h }} cm</text>
              <text v-if="q.mode === 'volume' && fillLayers > 0" x="170" y="112" text-anchor="middle" font-size="13" font-weight="900" fill="#FFFFFF">
                已堆 {{ fillLayers }} / {{ q.dims.h }} 层
              </text>
            </g>
          </template>

          <!-- 圆柱体 -->
          <template v-else>
            <g
              class="transition-[opacity,transform] duration-300 ease-out"
              :style="{
                opacity: q.mode === 'surface' && unfolded ? 1 : 0,
                transform: q.mode === 'surface' && unfolded ? 'scale(1)' : 'scale(0.95)',
                transformOrigin: '190px 100px',
                pointerEvents: q.mode === 'surface' && unfolded ? 'auto' : 'none',
              }"
            >
              <circle cx="190" cy="36" r="24" fill="#86EFAC" stroke="#15803D" stroke-width="2" />
              <rect x="86" y="66" width="208" height="68" fill="#93C5FD" stroke="#1D4ED8" stroke-width="2" />
              <text x="190" y="104" text-anchor="middle" font-size="12" font-weight="800" fill="#1E3A8A">长 = 2πr · 高 = {{ q.dims.h }} cm</text>
              <circle cx="190" cy="166" r="24" fill="#86EFAC" stroke="#15803D" stroke-width="2" />
            </g>
            <g
              class="transition-[opacity,transform] duration-300 ease-out"
              :style="{
                opacity: !(q.mode === 'surface' && unfolded) ? 1 : 0,
                transform: !(q.mode === 'surface' && unfolded) ? 'scale(1)' : 'scale(0.95)',
                transformOrigin: '190px 100px',
                pointerEvents: !(q.mode === 'surface' && unfolded) ? 'auto' : 'none',
              }"
            >
              <ellipse cx="190" cy="54" rx="58" ry="18" fill="#86EFAC" stroke="#0F766E" stroke-width="2.5" />
              <rect x="132" y="54" width="116" height="92" :fill="fillLayers > 0 ? '#60A5FA' : '#BAE6FD'" stroke="none" />
              <line x1="132" y1="54" x2="132" y2="146" stroke="#0F766E" stroke-width="2.5" />
              <line x1="248" y1="54" x2="248" y2="146" stroke="#0F766E" stroke-width="2.5" />
              <ellipse cx="190" cy="146" rx="58" ry="18" fill="#38BDF8" stroke="#0F766E" stroke-width="2.5" />
              <text x="190" y="185" text-anchor="middle" font-size="12" font-weight="800" fill="#0F766E">底半径 r = {{ q.dims.r }} cm · 高 h = {{ q.dims.h }} cm (π≈3.14)</text>
            </g>
          </template>
        </svg>
      </div>

      <div class="flex flex-wrap justify-center gap-2">
        <button
          v-if="q.mode === 'surface' && !unfolded"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[48px] px-5 py-2.5 rounded-2xl bg-cyan-600 text-white font-extrabold text-sm shadow-xs"
          @click="doUnfold"
        >
          📦 展开立体表面图
        </button>
        <button
          v-else-if="q.mode === 'volume' && fillLayers < q.dims.h"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[48px] px-5 py-2.5 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm shadow-xs"
          @click="doFillLayer"
        >
          {{ fillLayers === 0 ? '🧱 铺满底层面积' : `⬆️ 再叠一层 (${fillLayers + 1}/${q.dims.h})` }}
        </button>
        <span v-else class="text-xs font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full">
          ✅ 演示完成！快选出正确结果
        </span>
      </div>
    </div>

    <!-- 右互动问答区 (5 cols) -->
    <div class="lg:col-span-5 bg-white border-4 border-cyan-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      <div class="text-sm font-extrabold text-cyan-900">
        {{ stage === 'step1' ? '第 1 步：点击展开或逐层填块' : stage === 'step2' ? `第 2 步：算出${q.mode === 'surface' ? '表面积' : '体积'} (${q.unit})` : '🎉 挑战通关！' }}
      </div>

      <div v-if="stage === 'step1'" class="bg-cyan-50 border-2 border-cyan-200 rounded-2xl p-4 text-center text-xs sm:text-sm font-extrabold text-cyan-900">
        {{ q.mode === 'surface' ? '把立体拆成平面展开图，看看一共有哪些面！' : 'V = 底面积 × 高，逐层堆满就秒懂！' }}
      </div>

      <div v-else-if="stage === 'step2'" class="grid grid-cols-2 gap-3">
        <button
          v-for="opt in q.options"
          :key="opt"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[56px] rounded-2xl border-2 text-lg sm:text-xl font-extrabold tabular-nums"
          :class="wrongOpt === opt ? 'bg-rose-100 border-rose-400 text-rose-700 animate-shake' : 'bg-cyan-50 border-cyan-200 text-cyan-900 hover:bg-cyan-100'"
          @click="answer(opt)"
        >
          {{ opt }} {{ q.unit }}
        </button>
      </div>

      <div v-else class="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-5 text-center space-y-3">
        <div class="text-5xl">🧊</div>
        <div class="text-base font-extrabold text-emerald-800 font-mono">{{ q.formula }} {{ q.unit }}</div>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-cyan-500 to-indigo-500 text-white font-extrabold text-sm shadow-sm"
          @click="resetQuestion"
        >
          🚀 再练一道立体题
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
import { generateSolidVolumeQuestion } from './labGenerators.js'
import { playClickSfx, playMagicMergeSound } from '../../utils/audio.js'

const props = defineProps({
  term: { type: String, default: 'g5_s2' },
  gradeNum: { type: Number, default: 5 },
  autoVoice: { type: Boolean, default: true },
  replayKey: { type: Number, default: 0 },
})
const emit = defineEmits(['update-teacher', 'complete', 'wrong'])

const q = ref(generateSolidVolumeQuestion(props.term))
const unfolded = ref(false)
const fillLayers = ref(0)
const stage = ref('step1')
const wrongOpt = ref(null)
const feedbackText = ref('')
const feedbackCls = ref('')

const titleText = computed(() => {
  const s = q.value.shape === 'cylinder' ? '圆柱体' : q.value.shape === 'cube' ? '正方体' : '长方体'
  return `${s}${q.value.mode === 'surface' ? '展开图' : '填块体积'}`
})

function doUnfold() {
  playMagicMergeSound()
  unfolded.value = true
  stage.value = 'step2'
}

function doFillLayer() {
  playClickSfx()
  fillLayers.value += 1
  if (fillLayers.value >= q.value.dims.h) {
    playMagicMergeSound()
    stage.value = 'step2'
  }
}

function resetQuestion() {
  q.value = generateSolidVolumeQuestion(props.term)
  unfolded.value = false
  fillLayers.value = 0
  stage.value = 'step1'
  wrongOpt.value = null
  feedbackText.value = ''
  emit('update-teacher', `一起来探索「${titleText.value}」，先点击左边按钮操作吧！`)
}

function answer(opt) {
  if (stage.value !== 'step2') return
  if (opt === q.value.answer) {
    stage.value = 'done'
    feedbackText.value = `🎉 答对啦！${q.value.answer} ${q.value.unit} (+3⭐)`
    feedbackCls.value = 'text-emerald-600'
    emit('complete', { stars: 3, knowledgeKey: 'math_solid_vol' })
  } else {
    wrongOpt.value = opt
    feedbackText.value = '💡 再检查一下各组面积或底面积乘高哦'
    feedbackCls.value = 'text-rose-500'
    emit('wrong', { knowledgeKey: 'math_solid_vol' })
    setTimeoutSafe(() => { if (wrongOpt.value === opt) wrongOpt.value = null }, 600)
  }
}

watch([() => props.term, () => props.gradeNum, () => props.replayKey], () => resetQuestion(), { immediate: true })
</script>
