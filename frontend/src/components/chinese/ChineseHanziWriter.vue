<template>
  <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
    <div ref="hanziCardRef" class="bg-white border-4 border-amber-200 rounded-3xl p-4 sm:p-5 flex flex-col items-center shadow-sm space-y-3 min-w-0">
      <div class="text-xs font-bold text-amber-700 text-center">一笔一划描红练习（完成 +2⭐）</div>
      <div
        class="tianzige rounded-2xl border-4 border-amber-300 relative overflow-hidden touch-none shrink-0"
        :style="{ width: boxSize + 'px', height: boxSize + 'px' }"
      >
        <!-- HanziWriter 渲染容器（仅由 JS 管理内部节点） -->
        <div v-show="!hanziFallback" ref="hanziContainer" class="absolute inset-0 flex items-center justify-center"></div>
        <!-- 离线 Canvas 兜底（复用 useCanvasScratchpad） -->
        <template v-if="hanziFallback">
          <span
            class="absolute inset-0 flex items-center justify-center font-bold text-stone-200 pointer-events-none select-none leading-none"
            :style="{ fontSize: Math.round(boxSize * 0.68) + 'px' }"
          >
            {{ currentHanzi }}
          </span>
          <canvas
            ref="canvasRef"
            class="relative z-10 cursor-crosshair touch-none w-full h-full block"
            @pointerdown="pad.onPointerDown"
            @pointermove="pad.onPointerMove"
            @pointerup="pad.onPointerUp"
            @pointercancel="pad.onPointerUp"
            @pointerleave="pad.onPointerUp"
          ></canvas>
        </template>
      </div>
      <div class="text-sm font-extrabold text-amber-700 min-h-[20px] text-center">{{ hanziStatus }}</div>
      <div class="flex gap-2.5 w-full justify-center">
        <button class="btn-bounce flex-1 bg-amber-500 text-white font-extrabold py-3 rounded-2xl text-sm shadow-sm" @click="animateCurrentHanzi">
          ▶️ 演示笔顺
        </button>
        <button class="btn-bounce flex-1 bg-emerald-500 text-white font-extrabold py-3 rounded-2xl text-sm shadow-sm" @click="startHanziQuiz">
          ✍️ 开始描红
        </button>
      </div>
      <div v-if="hanziFallback" class="flex gap-2.5 w-full justify-center">
        <button
          type="button"
          class="btn-bounce flex-1 bg-stone-100 text-stone-700 border border-stone-200 font-extrabold py-2.5 rounded-2xl text-sm"
          @click="pad.clear()"
        >
          🧹 清除重写
        </button>
        <button
          type="button"
          class="btn-bounce flex-1 bg-rose-500 text-white font-extrabold py-2.5 rounded-2xl text-sm shadow-sm disabled:opacity-45"
          :disabled="pad.strokes.value < 2"
          @click="checkinFallbackHanzi"
        >
          ✅ 写完打卡 (+2⭐)
        </button>
      </div>
    </div>

    <div class="bg-white border-4 border-rose-100 rounded-3xl p-5 shadow-sm space-y-3">
      <div class="flex items-center justify-between gap-2">
        <h4 class="font-extrabold text-stone-800 text-sm">
          选择生字（{{ currentHanziUnitLabel }} · {{ hanziChars.length }} 字）
        </h4>
        <button
          class="btn-bounce shrink-0 text-xs font-bold bg-rose-50 text-rose-600 px-3 py-1.5 rounded-xl border border-rose-200 touch-hit-expand"
          @click="speakCurrentHanzi"
        >
          🔊 读这个字
        </button>
      </div>
      <ScrollPillBar
        v-if="hanziUnitOptions.length > 2"
        :active-key="hanziUnitId"
        fade-from-class="from-white"
        track-class="flex gap-1.5 pb-1"
      >
        <button
          v-for="u in hanziUnitOptions"
          :key="u.id"
          :data-pill-active="hanziUnitId === u.id ? 'true' : undefined"
          class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 touch-hit-expand"
          :class="hanziUnitId === u.id ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-amber-700 border-amber-200'"
          @click="selectHanziUnit(u.id)"
        >
          {{ u.short }}
        </button>
      </ScrollPillBar>
      <div class="grid grid-cols-5 sm:grid-cols-6 lg:grid-cols-5 gap-2.5">
        <button
          v-for="ch in hanziPageChars"
          :key="ch"
          class="btn-bounce tablet-touch-btn min-h-[52px] py-3 rounded-2xl border-2 text-2xl font-extrabold"
          :class="ch === currentHanzi ? 'bg-amber-500 text-white border-amber-500' : 'bg-amber-50 text-stone-800 border-amber-200'"
          @click="selectHanziChar(ch)"
        >
          {{ ch }}
        </button>
      </div>
      <div v-if="hanziPages > 1" class="flex items-center justify-between gap-2 text-[11px] sm:text-xs font-bold text-stone-600">
        <button
          class="btn-bounce px-2.5 py-1.5 rounded-xl border-2 border-amber-200 bg-amber-50 text-amber-700 disabled:opacity-40 touch-hit-expand"
          :disabled="hanziPageIdx === 0"
          @click="changeHanziPage(-1)"
        >
          ⬅️ 上一页
        </button>
        <span>第 {{ hanziPageIdx + 1 }} / {{ hanziPages }} 页（每页 {{ HANZI_PAGE_SIZE }} 字）</span>
        <button
          class="btn-bounce px-2.5 py-1.5 rounded-xl border-2 border-amber-200 bg-amber-50 text-amber-700 disabled:opacity-40 touch-hit-expand"
          :disabled="hanziPageIdx >= hanziPages - 1"
          @click="changeHanziPage(1)"
        >
          下一页 ➡️
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, nextTick, onMounted, onActivated, onDeactivated, onBeforeUnmount } from 'vue'
import HanziWriterLib from 'hanzi-writer'
import { curriculum, gradeLabel, todayStr, recordStat, rewardStars } from '../../store/app.js'
import { buildChineseUnits } from '../../data/curriculum.js'
import { showToast, launchConfetti } from '../../store/ui.js'
import { speak, stopSpeaking, playWrongSound, playCelebrateSound } from '../../utils/audio.js'
import { useCanvasScratchpad } from '../../composables/useCanvasScratchpad.js'
import { useManagedTimers } from '../../composables/useManagedTimers.js'
import ScrollPillBar from '../common/ScrollPillBar.vue'

const { setTimeoutSafe, clearTimeoutSafe } = useManagedTimers()

const HanziWriter = HanziWriterLib?.default || HanziWriterLib
const HANZI_PAGE_SIZE = 16
const hanziCardRef = ref(null)
const boxSize = ref(240)
let cardObserver = null

function updateBoxSize() {
  const el = hanziCardRef.value
  if (!el) return
  const isShortLandscape = typeof window !== 'undefined' && window.innerWidth >= 900 && window.innerHeight <= 840
  const maxBox = isShortLandscape ? 260 : 300
  const next = Math.round(Math.min(maxBox, Math.max(220, el.getBoundingClientRect().width - 48)))
  if (Math.abs(next - boxSize.value) >= 8) {
    boxSize.value = next
    if (hanziWriter && !hanziFallback.value) nextTick(renderCurrentHanzi)
  }
}

const chineseUnits = computed(() => buildChineseUnits(curriculum.value, gradeLabel.value))
const allHanziChars = computed(() => [...new Set(curriculum.value.hanzi || [])])
const hanziUnits = computed(() =>
  chineseUnits.value
    .map((u) => ({
      id: u.id,
      title: u.title,
      short: u.title.split('·')[0].trim(),
      chars: [...new Set(u.chars.filter((ch) => Array.from(ch).length === 1 && /[\u4e00-\u9fa5]/.test(ch)))],
    }))
    .filter((u) => u.chars.length),
)
const hanziUnitOptions = computed(() => [{ id: 'all', short: '全部' }, ...hanziUnits.value])
const hanziUnitId = ref('all')
const hanziPageIdx = ref(0)
const hanziChars = computed(() => {
  const unit = hanziUnits.value.find((u) => u.id === hanziUnitId.value)
  return unit ? unit.chars : allHanziChars.value
})
const hanziPages = computed(() => Math.max(1, Math.ceil(hanziChars.value.length / HANZI_PAGE_SIZE)))
const hanziPageChars = computed(() => {
  const page = Math.min(hanziPageIdx.value, hanziPages.value - 1)
  return hanziChars.value.slice(page * HANZI_PAGE_SIZE, (page + 1) * HANZI_PAGE_SIZE)
})
const currentHanziUnitLabel = computed(() => {
  const unit = hanziUnits.value.find((u) => u.id === hanziUnitId.value)
  return unit ? unit.title : gradeLabel.value
})

const currentHanzi = ref('')
const hanziStatus = ref('')
const hanziFallback = ref(false)
const hanziContainer = ref(null)
const pad = useCanvasScratchpad({ strokeStyle: '#10B981', lineWidth: 10 })
const canvasRef = pad.canvasRef
let hanziWriter = null
let loadTimeoutId = null
let renderSeq = 0

function cleanupWriter() {
  renderSeq++
  if (loadTimeoutId) {
    clearTimeoutSafe(loadTimeoutId)
    loadTimeoutId = null
  }
  hanziWriter = null
  if (hanziContainer.value) hanziContainer.value.innerHTML = ''
}

function syncCurrentHanziToPage(forceSelect = false) {
  const list = hanziPageChars.value
  if (!list.length) {
    currentHanzi.value = ''
    cleanupWriter()
    return
  }
  if (forceSelect || !list.includes(currentHanzi.value)) {
    currentHanzi.value = list[0]
    nextTick(renderCurrentHanzi)
  }
}

function selectHanziUnit(id) {
  hanziUnitId.value = id
  hanziPageIdx.value = 0
  syncCurrentHanziToPage(true)
}

function changeHanziPage(step) {
  const next = hanziPageIdx.value + step
  if (next < 0 || next >= hanziPages.value) return
  hanziPageIdx.value = next
  syncCurrentHanziToPage(true)
}

function selectHanziChar(ch) {
  currentHanzi.value = ch
  renderCurrentHanzi()
  speakCurrentHanzi()
}

function speakCurrentHanzi() {
  speak(currentHanzi.value, 'zh-CN', 0.8, `hz_${currentHanzi.value}`)
}

function renderFallbackCanvas() {
  cleanupWriter()
  hanziFallback.value = true
  pad.clear()
  hanziStatus.value = `当前生字：“${currentHanzi.value}”，请在田字格内至少写 2 笔再打卡`
}

function renderCurrentHanzi() {
  const container = hanziContainer.value
  cleanupWriter()
  if (!container) return
  if (!currentHanzi.value) {
    hanziStatus.value = '本单元暂无可描红的生字'
    return
  }
  hanziStatus.value = '⏳ 正在加载笔顺动画…'
  hanziFallback.value = false

  if (HanziWriter && typeof HanziWriter.create === 'function') {
    try {
      const seq = renderSeq
      const targetChar = currentHanzi.value
      loadTimeoutId = setTimeoutSafe(() => {
        loadTimeoutId = null
        if (seq !== renderSeq || currentHanzi.value !== targetChar) return
        if (!hanziFallback.value) {
          renderFallbackCanvas()
          hanziStatus.value = `⚠️ 笔顺库加载超时，已切换离线手写模式：“${currentHanzi.value}”`
        }
      }, 4000)
      hanziWriter = HanziWriter.create(container, currentHanzi.value, {
        width: boxSize.value - 8,
        height: boxSize.value - 8,
        padding: 12,
        showOutline: true,
        strokeColor: '#4A3F35',
        outlineColor: '#E5D5C0',
        radicalColor: '#EA580C',
        drawingColor: '#10B981',
        drawingWidth: 16,
        onLoadCharDataSuccess: () => {
          if (seq !== renderSeq || currentHanzi.value !== targetChar) return
          if (loadTimeoutId) { clearTimeoutSafe(loadTimeoutId); loadTimeoutId = null }
          hanziStatus.value = `当前生字：“${currentHanzi.value}”，点击“开始描红”练一练`
        },
        onLoadCharDataError: () => {
          if (seq !== renderSeq || currentHanzi.value !== targetChar) return
          if (loadTimeoutId) { clearTimeoutSafe(loadTimeoutId); loadTimeoutId = null }
          renderFallbackCanvas()
        },
      })
      return
    } catch {}
  }
  renderFallbackCanvas()
}

function animateCurrentHanzi() {
  if (hanziWriter) hanziWriter.animateCharacter()
  else showToast('当前为离线描红模式，请直接在田字格内手写')
}

function grantHanziCheckin(char, successMsg) {
  const target = char || currentHanzi.value
  const granted = rewardStars(2, 'chinese', {
    refKey: `hanzi_checkin:${todayStr()}:${target}`,
    reason: `汉字描红：${target}`,
    skillTrack: 'language',
  })
  if (granted) {
    recordStat('chinese', true)
    playCelebrateSound()
    launchConfetti()
    hanziStatus.value = successMsg
  } else {
    hanziStatus.value = `🌟 “${target}”今天已经拿过描红奖励啦，多练一遍字更漂亮！`
  }
  return granted
}

function startHanziQuiz() {
  if (hanziWriter) {
    hanziStatus.value = '✍️ 请按正确笔顺一笔一划描红...'
    hanziWriter.quiz({
      onMistake: () => {
        playWrongSound()
        hanziStatus.value = '💡 这一笔顺序不对哦，跟着提示再写'
      },
      onComplete: () => {
        const ch = currentHanzi.value
        grantHanziCheckin(ch, `🎉 太棒了！“${ch}”写完啦！+2⭐`)
      },
    })
  } else {
    hanziFallback.value = true
    pad.clear()
    hanziStatus.value = `✍️ 请在田字格内描红“${currentHanzi.value}”`
  }
}

function checkinFallbackHanzi() {
  if (pad.strokes.value < 2) {
    showToast('先在田字格里至少写 2 笔再打卡哦！')
    return
  }
  const ch = currentHanzi.value
  grantHanziCheckin(ch, `🎉 太棒了！“${ch}”打卡成功！+2⭐`)
  pad.clear()
}

onMounted(() => {
  updateBoxSize()
  if (typeof ResizeObserver !== 'undefined' && hanziCardRef.value) {
    cardObserver = new ResizeObserver(updateBoxSize)
    cardObserver.observe(hanziCardRef.value)
  }
  currentHanzi.value = hanziChars.value[0] || ''
  nextTick(renderCurrentHanzi)
})
onActivated(() => {
  updateBoxSize()
  if (!hanziWriter && currentHanzi.value && !hanziFallback.value) nextTick(renderCurrentHanzi)
})
onDeactivated(() => {
  stopSpeaking()
  cleanupWriter()
})
onBeforeUnmount(() => {
  stopSpeaking()
  if (cardObserver) {
    cardObserver.disconnect()
    cardObserver = null
  }
  cleanupWriter()
})
</script>
