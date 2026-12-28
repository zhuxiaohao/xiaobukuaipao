<template>
  <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
    <div class="space-y-3">
      <div class="flex flex-wrap items-center gap-2">
        <button
          v-for="m in modes"
          :key="m.id"
          class="btn-bounce px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold border-2 touch-hit-expand"
          :class="mode === m.id ? 'bg-sky-500 text-white border-sky-500' : 'bg-white text-sky-700 border-sky-200'"
          @click="setMode(m.id)"
        >
          {{ m.label }}
        </button>
        <button
          class="btn-bounce ml-auto px-3 py-1.5 rounded-xl text-xs font-bold border-2 touch-hit-expand"
          :class="showScratch ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-amber-700 border-amber-200'"
          @click="toggleScratch"
        >
          ✏️ {{ showScratch ? '收起草稿' : '草稿板' }}
        </button>
      </div>

      <div
        class="tablet-compact-card bg-white border-4 border-sky-200 rounded-3xl p-6 text-center shadow-sm"
        :class="{ 'animate-shake': shaking }"
      >
        <div class="text-xs font-bold text-sky-500 mb-1">答对 +2⭐ · 答错展示算理图解并收录错题</div>
        <div class="text-4xl sm:text-5xl font-extrabold text-stone-800 tracking-wider py-5 flex items-center justify-center gap-2 flex-wrap">
          <template v-if="q.mode === 'normal'">
            <span>{{ q.a }}</span>
            <span>{{ q.op }}</span>
            <span>{{ q.b }}</span>
            <span>=</span>
            <span class="inline-block min-w-[68px] px-3 py-1 bg-sky-50 border-b-4 border-sky-400 rounded-xl text-sky-600">
              {{ mathInputVal === '' ? '?' : mathInputVal }}
            </span>
          </template>
          <template v-else-if="q.mode === 'expr'">
            <span>{{ q.exprText }}</span>
            <span>=</span>
            <span class="inline-block min-w-[68px] px-3 py-1 bg-sky-50 border-b-4 border-sky-400 rounded-xl text-sky-600">
              {{ mathInputVal === '' ? '?' : mathInputVal }}
            </span>
          </template>
          <template v-else>
            <span>{{ q.a }}</span>
            <span>+</span>
            <span>(</span>
            <span class="inline-block min-w-[68px] px-3 py-1 bg-sky-50 border-b-4 border-sky-400 rounded-xl text-sky-600">
              {{ mathInputVal === '' ? '?' : mathInputVal }}
            </span>
            <span>)</span>
            <span>=</span>
            <span>{{ q.sum }}</span>
          </template>
        </div>
        <div class="min-h-[28px] text-base font-extrabold mt-1" :class="feedback.cls">{{ feedback.text }}</div>
      </div>

      <!-- 平板手写草稿板（复用 useCanvasScratchpad） -->
      <div v-if="showScratch" class="bg-amber-50/70 border-2 border-amber-200 rounded-3xl p-3 space-y-2">
        <div class="flex items-center justify-between text-xs font-bold text-amber-800 px-1">
          <span>✏️ 手写草稿区（支持手指 / 电容笔）</span>
          <button type="button" class="tablet-touch-btn px-3.5 py-2 rounded-xl bg-white border border-amber-200 text-amber-700 hover:bg-amber-100" @click="scratch.clear()">清空草稿</button>
        </div>
        <canvas
          ref="scratchCanvas"
          width="480"
          height="180"
          class="w-full h-40 bg-white rounded-2xl border border-amber-200 touch-none cursor-crosshair"
          @pointerdown="scratch.onPointerDown"
          @pointermove="scratch.onPointerMove"
          @pointerup="scratch.onPointerUp"
          @pointercancel="scratch.onPointerUp"
        ></canvas>
      </div>

      <!-- 算理可视化卡片（凑十法 / 破十法） -->
      <div v-if="aid" class="bg-amber-50 border-2 border-amber-300 rounded-3xl p-4 space-y-2 animate-pop">
        <div class="flex items-center justify-between">
          <span class="text-sm font-extrabold text-amber-800">
            {{ aid.type === 'make10' ? '💡 凑十法小帮手' : '💡 破十法小帮手' }}
          </span>
          <span class="text-xs font-bold text-amber-600">跟着小圆点一起数一数</span>
        </div>

        <div v-if="aid.type === 'make10'" class="space-y-2 text-sm font-bold text-stone-700">
          <div>
            把 <b class="text-sky-600">{{ aid.b }}</b> 拆成 <b class="text-rose-500">{{ aid.need }}</b> 和
            <b class="text-emerald-600">{{ aid.rem }}</b>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 bg-white p-2.5 rounded-xl border border-amber-200">
            <span class="flex gap-1">
              <span v-for="n in aid.a" :key="'a' + n" class="inline-block w-3.5 h-3.5 rounded-full bg-sky-400"></span>
            </span>
            <span>+</span>
            <span class="flex gap-1">
              <span v-for="n in aid.need" :key="'n' + n" class="inline-block w-3.5 h-3.5 rounded-full bg-rose-400"></span>
            </span>
            <span class="text-amber-600 font-extrabold">= 10</span>
            <span>，再加上</span>
            <span class="flex gap-1">
              <span v-for="n in aid.rem" :key="'r' + n" class="inline-block w-3.5 h-3.5 rounded-full bg-emerald-400"></span>
            </span>
          </div>
          <div class="text-amber-800">
            步骤：{{ aid.a }} + {{ aid.need }} = 10 ➔ 10 + {{ aid.rem }} = <b>{{ aid.answer }}</b>
          </div>
        </div>

        <div v-else class="space-y-2 text-sm font-bold text-stone-700">
          <div>
            把 <b class="text-sky-600">{{ aid.a }}</b> 拆成 <b class="text-rose-500">10</b> 和
            <b class="text-emerald-600">{{ aid.ones }}</b>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 bg-white p-2.5 rounded-xl border border-amber-200">
            <span>先算 10 - {{ aid.b }} =</span>
            <span class="flex gap-1">
              <span v-for="n in aid.left" :key="'l' + n" class="inline-block w-3.5 h-3.5 rounded-full bg-rose-400"></span>
            </span>
            <span>，再加</span>
            <span class="flex gap-1">
              <span v-for="n in aid.ones" :key="'o' + n" class="inline-block w-3.5 h-3.5 rounded-full bg-emerald-400"></span>
            </span>
          </div>
          <div class="text-amber-800">
            步骤：10 - {{ aid.b }} = {{ aid.left }} ➔ {{ aid.left }} + {{ aid.ones }} = <b>{{ aid.answer }}</b>
          </div>
        </div>
      </div>
    </div>

    <!-- 右侧：大号自定义数字键盘 -->
    <div class="tablet-compact-card bg-white/80 border-2 border-sky-100 rounded-3xl p-3 sm:p-4 flex flex-col justify-center">
      <div class="grid grid-cols-3 gap-2.5">
        <button
          v-for="n in ['1', '2', '3', '4', '5', '6', '7', '8', '9']"
          :key="n"
          class="btn-bounce tablet-touch-btn min-h-[48px] bg-white border-2 border-sky-100 shadow-sm rounded-2xl py-4 lg:py-3.5 text-2xl sm:text-3xl font-extrabold text-stone-700 active:bg-sky-100"
          @click="keyInput(n)"
        >
          {{ n }}
        </button>
        <button
          v-if="allowDecimal"
          class="btn-bounce tablet-touch-btn min-h-[48px] bg-sky-50 border-2 border-sky-200 shadow-sm rounded-2xl py-4 lg:py-3.5 text-2xl font-extrabold text-sky-700 active:bg-sky-100"
          @click="keyInput('.')"
        >
          .
        </button>
        <button
          v-else
          class="btn-bounce tablet-touch-btn min-h-[48px] bg-rose-50 border-2 border-rose-200 shadow-sm rounded-2xl py-4 lg:py-3.5 text-xl font-extrabold text-rose-600 active:bg-rose-100"
          @click="keyDelete"
        >
          ⌫ 删除
        </button>
        <button
          class="btn-bounce tablet-touch-btn min-h-[48px] bg-white border-2 border-sky-100 shadow-sm rounded-2xl py-4 lg:py-3.5 text-2xl sm:text-3xl font-extrabold text-stone-700 active:bg-sky-100"
          @click="keyInput('0')"
        >
          0
        </button>
        <button
          v-if="allowDecimal"
          class="btn-bounce tablet-touch-btn min-h-[48px] bg-rose-50 border-2 border-rose-200 shadow-sm rounded-2xl py-4 lg:py-3.5 text-xl font-extrabold text-rose-600 active:bg-rose-100"
          @click="keyDelete"
        >
          ⌫ 删除
        </button>
        <button
          v-else
          class="btn-bounce tablet-touch-btn min-h-[48px] bg-emerald-500 border-2 border-emerald-600 shadow-sm rounded-2xl py-4 lg:py-3.5 text-xl font-extrabold text-white active:bg-emerald-600"
          @click="keySubmit"
        >
          ✓ 确定
        </button>
        <button
          v-if="allowDecimal"
          class="btn-bounce tablet-touch-btn col-span-3 min-h-[48px] bg-emerald-500 border-2 border-emerald-600 shadow-sm rounded-2xl py-3 text-xl font-extrabold text-white active:bg-emerald-600"
          @click="keySubmit"
        >
          ✓ 确定
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onActivated, onBeforeUnmount, onDeactivated } from 'vue'
import { activeCapabilities, recordStat, rewardStars, addWrongQuestion } from '../../store/app.js'
import { playClickSfx, playCorrectSound, playWrongSound } from '../../utils/audio.js'
import { useCanvasScratchpad } from '../../composables/useCanvasScratchpad.js'
import { useMathKeyboard } from '../../composables/useMathKeyboard.js'

const SKILL_MODE_MAP = {
  add_sub_20: { id: '20', label: '20以内加减' },
  fill_blank_20: { id: 'blank', label: '填括号 ( )' },
  add_sub_100: { id: '100', label: '100以内加减' },
  fill_blank_100: { id: 'blank', label: '填括号 ( )' },
  mul_table: { id: 'mul', label: '九九乘法表' },
  div_table: { id: 'div', label: '表内除法' },
  mixed_ops: { id: 'mixed', label: '乘加乘减混合' },
  within_10000: { id: '10000', label: '千以内加减' },
  mul_2x1: { id: 'mul_2x1', label: '两位数×一位数' },
  mul_2x2: { id: 'mul_2x2', label: '两位数×两位数' },
  div_2d: { id: 'div_2d', label: '整十数除法' },
  decimal_add_sub: { id: 'decimal_add_sub', label: '小数加减' },
  decimal_mul_div: { id: 'decimal_mul_div', label: '小数乘除' },
  simple_eq: { id: 'simple_eq', label: '简易方程' },
  percent_calc: { id: 'percent_calc', label: '百分数口算' },
  ratio_calc: { id: 'ratio_calc', label: '比与比例' },
}

const modes = computed(() => {
  const skills = activeCapabilities.value?.math || ['add_sub_20', 'fill_blank_20']
  const list = []
  const seen = new Set()
  for (const s of skills) {
    const m = SKILL_MODE_MAP[s]
    if (m && !seen.has(m.id)) {
      seen.add(m.id)
      list.push(m)
    }
  }
  return list.length ? list : [{ id: '20', label: '20以内加减' }, { id: 'blank', label: '填括号 ( )' }]
})

const mode = ref('20')
const allowDecimal = computed(() => mode.value === 'decimal_add_sub' || mode.value === 'decimal_mul_div')
const mathInputVal = ref('')
const q = reactive({ mode: 'normal', a: 0, b: 0, op: '+', sum: 0, answer: 0, exprText: '', rawPrompt: '' })
const feedback = reactive({ text: '', cls: '' })
const aid = ref(null)
const shaking = ref(false)
const calcLocked = ref(false)
let mathNextTimer = null
let shakeTimer = null

const showScratch = ref(false)
const scratch = useCanvasScratchpad({ strokeStyle: '#1e293b', lineWidth: 3 })
const scratchCanvas = scratch.canvasRef

function toggleScratch() {
  showScratch.value = !showScratch.value
  if (showScratch.value) scratch.clear()
}

function setMode(id) {
  mode.value = id
  generateQuestion()
}

function generateQuestion() {
  clearTimeout(mathNextTimer)
  calcLocked.value = false
  mathInputVal.value = ''
  feedback.text = ''
  feedback.cls = ''
  aid.value = null
  let a, b, ans, op
  if (mode.value === '20') {
    op = Math.random() > 0.5 ? '+' : '-'
    if (op === '+') {
      a = Math.floor(Math.random() * 5) + 5
      b = Math.floor(Math.random() * 6) + 4
      ans = a + b
    } else {
      a = Math.floor(Math.random() * 8) + 11
      b = Math.floor(Math.random() * 6) + 4
      if (b >= a) b = a - 3
      ans = a - b
    }
    Object.assign(q, { mode: 'normal', a, b, op, sum: 0, answer: ans, rawPrompt: `${a} ${op} ${b} = ?` })
  } else if (mode.value === '100') {
    op = Math.random() > 0.5 ? '+' : '-'
    if (op === '+') {
      a = Math.floor(Math.random() * 60) + 10
      b = Math.floor(Math.random() * 35) + 5
      ans = a + b
    } else {
      a = Math.floor(Math.random() * 60) + 35
      b = Math.floor(Math.random() * 30) + 5
      ans = a - b
    }
    Object.assign(q, { mode: 'normal', a, b, op, sum: 0, answer: ans, rawPrompt: `${a} ${op} ${b} = ?` })
  } else if (mode.value === 'mul') {
    a = Math.floor(Math.random() * 8) + 2
    b = Math.floor(Math.random() * 8) + 2
    ans = a * b
    Object.assign(q, { mode: 'normal', a, b, op: '×', sum: 0, answer: ans, exprText: '', rawPrompt: `${a} × ${b} = ?` })
  } else if (mode.value === 'div') {
    b = Math.floor(Math.random() * 8) + 2
    ans = Math.floor(Math.random() * 8) + 2
    a = b * ans
    Object.assign(q, { mode: 'normal', a, b, op: '÷', sum: 0, answer: ans, exprText: '', rawPrompt: `${a} ÷ ${b} = ?` })
  } else if (mode.value === 'mixed') {
    a = Math.floor(Math.random() * 8) + 2
    b = Math.floor(Math.random() * 8) + 2
    const c = Math.floor(Math.random() * 15) + 1
    if (Math.random() > 0.45) {
      ans = a * b + c
      Object.assign(q, { mode: 'expr', a, b, op: '×', sum: 0, answer: ans, exprText: `${a} × ${b} + ${c}`, rawPrompt: `${a} × ${b} + ${c} = ?` })
    } else {
      const prod = a * b
      const sub = Math.min(prod - 1, c)
      ans = prod - sub
      Object.assign(q, { mode: 'expr', a, b, op: '×', sum: 0, answer: ans, exprText: `${a} × ${b} - ${sub}`, rawPrompt: `${a} × ${b} - ${sub} = ?` })
    }
  } else if (mode.value === '10000') {
    op = Math.random() > 0.5 ? '+' : '-'
    if (op === '+') {
      a = Math.floor(Math.random() * 500) + 100
      b = Math.floor(Math.random() * 400) + 50
      ans = a + b
    } else {
      a = Math.floor(Math.random() * 500) + 400
      b = Math.floor(Math.random() * 350) + 50
      ans = a - b
    }
    Object.assign(q, { mode: 'normal', a, b, op, sum: 0, answer: ans, exprText: '', rawPrompt: `${a} ${op} ${b} = ?` })
  } else if (mode.value === 'mul_2x1') {
    a = Math.floor(Math.random() * 30) + 12
    b = Math.floor(Math.random() * 7) + 3
    ans = a * b
    Object.assign(q, { mode: 'normal', a, b, op: '×', sum: 0, answer: ans, exprText: '', rawPrompt: `${a} × ${b} = ?` })
  } else if (mode.value === 'mul_2x2') {
    const pairs = [[15, 12], [25, 16], [12, 14], [18, 20], [24, 15], [35, 12], [14, 15], [16, 25], [22, 15], [30, 18], [40, 16], [25, 12]]
    const p = pairs[Math.floor(Math.random() * pairs.length)]
    a = p[0]
    b = p[1]
    ans = a * b
    Object.assign(q, { mode: 'normal', a, b, op: '×', sum: 0, answer: ans, exprText: '', rawPrompt: `${a} × ${b} = ?` })
  } else if (mode.value === 'div_2d') {
    const divs = [20, 30, 40, 50, 60, 70, 80, 90]
    b = divs[Math.floor(Math.random() * divs.length)]
    ans = Math.floor(Math.random() * 8) + 2
    a = b * ans
    Object.assign(q, { mode: 'normal', a, b, op: '÷', sum: 0, answer: ans, exprText: '', rawPrompt: `${a} ÷ ${b} = ?` })
  } else if (mode.value === 'decimal_add_sub') {
    op = Math.random() > 0.5 ? '+' : '-'
    const ia = Math.floor(Math.random() * 45) + 12
    const ib = Math.floor(Math.random() * (op === '+' ? 35 : Math.max(5, ia - 5))) + 5
    a = Number((ia / 10).toFixed(1))
    b = Number((ib / 10).toFixed(1))
    ans = Number((op === '+' ? a + b : a - b).toFixed(2))
    Object.assign(q, { mode: 'normal', a, b, op, sum: 0, answer: ans, exprText: '', rawPrompt: `${a} ${op} ${b} = ?` })
  } else if (mode.value === 'decimal_mul_div') {
    if (Math.random() > 0.45) {
      const mPairs = [[0.4, 5], [2.5, 4], [1.5, 4], [0.8, 5], [1.2, 5], [0.6, 5], [0.5, 8], [2.5, 8], [1.5, 2], [0.3, 4], [0.2, 6], [1.2, 3]]
      const p = mPairs[Math.floor(Math.random() * mPairs.length)]
      a = p[0]
      b = p[1]
      ans = Number((a * b).toFixed(2))
      Object.assign(q, { mode: 'normal', a, b, op: '×', sum: 0, answer: ans, exprText: '', rawPrompt: `${a} × ${b} = ?` })
    } else {
      const dPairs = [[3.6, 0.6], [4.8, 0.8], [2.4, 0.4], [5.6, 0.7], [4.5, 0.5], [7.2, 0.9], [6.4, 0.8], [3.5, 0.7]]
      const p = dPairs[Math.floor(Math.random() * dPairs.length)]
      a = p[0]
      b = p[1]
      ans = Number((a / b).toFixed(2))
      Object.assign(q, { mode: 'normal', a, b, op: '÷', sum: 0, answer: ans, exprText: '', rawPrompt: `${a} ÷ ${b} = ?` })
    }
  } else if (mode.value === 'simple_eq') {
    const k = Math.floor(Math.random() * 4) + 2
    ans = Math.floor(Math.random() * 9) + 2
    const c0 = Math.floor(Math.random() * 10) + 2
    if (Math.random() > 0.4) {
      const rhs = k * ans + c0
      Object.assign(q, { mode: 'expr', a: k, b: c0, op: '=', sum: 0, answer: ans, exprText: `${k}x + ${c0} = ${rhs}，x`, rawPrompt: `${k}x + ${c0} = ${rhs}，x = ?` })
    } else {
      const sub = Math.min(k * ans - 1, c0)
      const rhs = k * ans - sub
      Object.assign(q, { mode: 'expr', a: k, b: sub, op: '=', sum: 0, answer: ans, exprText: `${k}x - ${sub} = ${rhs}，x`, rawPrompt: `${k}x - ${sub} = ${rhs}，x = ?` })
    }
  } else if (mode.value === 'percent_calc') {
    if (Math.random() > 0.45) {
      const bases = [100, 200, 300, 400, 500]
      const pcts = [5, 10, 15, 20, 25, 30, 40, 50, 75, 80]
      a = bases[Math.floor(Math.random() * bases.length)]
      b = pcts[Math.floor(Math.random() * pcts.length)]
      ans = Number(((a * b) / 100).toFixed(2))
      Object.assign(q, { mode: 'expr', a, b, op: '%', sum: 0, answer: ans, exprText: `${a} 的 ${b}%`, rawPrompt: `${a} 的 ${b}% = ?` })
    } else {
      const prices = [80, 100, 120, 200, 240, 300, 400]
      const discounts = [[8, '八'], [7, '七'], [9, '九'], [6, '六'], [5, '五']]
      a = prices[Math.floor(Math.random() * prices.length)]
      const d = discounts[Math.floor(Math.random() * discounts.length)]
      ans = Number(((a * d[0]) / 10).toFixed(2))
      Object.assign(q, { mode: 'expr', a, b: d[0], op: '%', sum: 0, answer: ans, exprText: `${a} 打${d[1]}折`, rawPrompt: `${a} 打${d[1]}折 = ?` })
    }
  } else if (mode.value === 'ratio_calc') {
    const rCases = [[4, 3, 2], [6, 5, 3], [8, 3, 4], [9, 4, 6], [10, 3, 5], [12, 5, 6], [15, 2, 5], [6, 4, 3]]
    const rc = rCases[Math.floor(Math.random() * rCases.length)]
    ans = (rc[0] * rc[1]) / rc[2]
    Object.assign(q, { mode: 'expr', a: rc[0], b: rc[1], op: ':', sum: 0, answer: ans, exprText: `x : ${rc[0]} = ${rc[1]} : ${rc[2]}，x`, rawPrompt: `x : ${rc[0]} = ${rc[1]} : ${rc[2]}，x = ?` })
  } else {
    a = Math.floor(Math.random() * 9) + 2
    ans = Math.floor(Math.random() * 9) + 2
    Object.assign(q, { mode: 'blank', a, b: 0, op: '+', sum: a + ans, answer: ans, exprText: '', rawPrompt: `${a} + ( ) = ${a + ans}` })
  }
}

function buildVisualAid(question) {
  if (question.mode === 'normal' && question.op === '+' && question.a < 10 && question.b < 10 && question.a + question.b > 10) {
    const need = 10 - question.a
    const rem = question.b - need
    return { type: 'make10', a: question.a, b: question.b, need, rem, answer: question.answer }
  }
  if (question.mode === 'normal' && question.op === '-' && question.a > 10 && question.a < 20 && question.a % 10 < question.b) {
    const ones = question.a - 10
    const left = 10 - question.b
    return { type: 'break10', a: question.a, b: question.b, ones, left, answer: question.answer }
  }
  return null
}

function keyInput(n) {
  if (calcLocked.value) return
  playClickSfx()
  if (n === '.') {
    if (!allowDecimal.value || mathInputVal.value.includes('.')) return
    mathInputVal.value = mathInputVal.value === '' ? '0.' : `${mathInputVal.value}.`
    return
  }
  if (mathInputVal.value.length < 7) mathInputVal.value += n
}

function keyDelete() {
  if (calcLocked.value) return
  playClickSfx()
  mathInputVal.value = mathInputVal.value.slice(0, -1)
}

function keySubmit() {
  if (calcLocked.value) return
  if (mathInputVal.value === '' || mathInputVal.value === '.') return
  const userNum = Number(mathInputVal.value)
  if (Number.isFinite(userNum) && Math.abs(userNum - Number(q.answer)) < 1e-6) {
    calcLocked.value = true
    playCorrectSound()
    recordStat('math', true)
    feedback.text = '🎉 答对啦！真棒！+2⭐'
    feedback.cls = 'text-emerald-600'
    rewardStars(2, 'math')
    clearTimeout(mathNextTimer)
    mathNextTimer = setTimeout(generateQuestion, 700)
  } else {
    playWrongSound()
    recordStat('math', false)
    shaking.value = true
    clearTimeout(shakeTimer)
    shakeTimer = setTimeout(() => (shaking.value = false), 350)
    feedback.text = '💡 再算一算哦，看看下方小帮手！'
    feedback.cls = 'text-rose-500'
    aid.value = buildVisualAid(q)
    const isDec = !Number.isInteger(q.answer)
    const opts = new Set([q.answer])
    let guard = 0
    while (opts.size < 4 && guard++ < 40) {
      const step = isDec ? (Math.floor(Math.random() * 5) + 1) * 0.1 * (Math.random() > 0.5 ? 1 : -1) : Math.floor(Math.random() * 9) - 4
      const cand = Number((q.answer + step).toFixed(2))
      if (cand >= 0 && cand !== q.answer) opts.add(cand)
    }
    addWrongQuestion({
      type: '数学口算',
      subject: 'math',
      prompt: q.rawPrompt,
      answer: String(q.answer),
      options: Array.from(opts).sort(() => Math.random() - 0.5).map(String),
    })
    mathInputVal.value = ''
  }
}

watch(modes, (list) => {
  if (list.length && !list.some((m) => m.id === mode.value)) {
    mode.value = list[0].id
    generateQuestion()
  }
})

useMathKeyboard((e) => {
  if (/^[0-9]$/.test(e.key)) keyInput(e.key)
  else if (e.key === '.' && allowDecimal.value) keyInput('.')
  else if (e.key === 'Backspace') { e.preventDefault(); keyDelete() }
  else if (e.key === 'Delete' || e.key === 'Escape') { if (!calcLocked.value) mathInputVal.value = '' }
  else if (e.key === 'Enter') { e.preventDefault(); keySubmit() }
})

onMounted(() => {
  mode.value = modes.value[0].id
  generateQuestion()
})

onActivated(() => {
  if (calcLocked.value) generateQuestion()
})

onDeactivated(() => { clearTimeout(mathNextTimer); clearTimeout(shakeTimer) })
onBeforeUnmount(() => { clearTimeout(mathNextTimer); clearTimeout(shakeTimer) })
</script>
