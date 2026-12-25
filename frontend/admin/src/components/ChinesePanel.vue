<template>
  <div class="space-y-4">
    <!-- 汇总与提示 -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-2 text-sm text-stone-500">
        <span class="inline-flex items-center gap-1 rounded-full bg-white border border-[#EDE3D3] px-3 py-1 font-semibold text-stone-700">
          📚 {{ units.length }} 个单元
        </span>
        <span class="inline-flex items-center gap-1 rounded-full bg-white border border-[#EDE3D3] px-3 py-1 font-semibold text-stone-700">
          📖 {{ totalLessons }} 课
        </span>
        <span class="inline-flex items-center gap-1 rounded-full bg-white border border-[#EDE3D3] px-3 py-1 font-semibold text-stone-700">
          ✍️ {{ totalChars }} 个生字
        </span>
        <span class="text-xs text-stone-400 hidden sm:inline">点击生字可移除；输入框支持一次粘贴多个汉字</span>
      </div>
      <button type="button" class="btn-primary" @click="addUnit">＋ 添加单元</button>
    </div>

    <div v-if="dupChars.length" class="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-sm text-amber-800 flex items-start gap-2">
      <span class="mt-0.5">⚠️</span>
      <div>
        发现 <b>{{ dupChars.length }}</b> 个重复生字（同一学段内每个字只能出现一次）：
        <span class="font-semibold">{{ dupChars.map((d) => d[0]).join('、') }}</span>
      </div>
    </div>

    <!-- 单元卡片 -->
    <div v-for="(u, ui) in units" :key="ui" class="rounded-2xl border border-[#EADFCB] bg-white shadow-sm overflow-hidden">
      <div class="flex flex-wrap items-center gap-2 px-4 py-3 bg-[#FBF7EF] border-b border-[#F0E7D8]">
        <span class="w-8 h-8 shrink-0 rounded-lg bg-[#2C241D] text-amber-100 text-sm font-extrabold flex items-center justify-center">
          {{ String(ui + 1).padStart(2, '0') }}
        </span>
        <input
          v-model="u.title"
          type="text"
          aria-label="单元标题"
          placeholder="单元标题，如：第一单元 · 识字启蒙"
          class="input-flat w-full sm:w-auto sm:flex-1 sm:min-w-[180px] min-w-0 text-base font-extrabold text-stone-800"
        />
        <span class="text-[11px] font-mono text-stone-400 bg-white border border-[#EDE3D3] rounded-md px-1.5 py-0.5" title="单元 ID">#{{ u.id }}</span>
        <span class="text-xs font-semibold text-stone-500 whitespace-nowrap">{{ unitCharCount(u) }} 字 · {{ u.lessons.length }} 课</span>
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" class="icon-btn" title="上移单元" :disabled="ui === 0" @click="moveUnit(ui, -1)">↑</button>
          <button type="button" class="icon-btn" title="下移单元" :disabled="ui === units.length - 1" @click="moveUnit(ui, 1)">↓</button>
          <button type="button" class="icon-btn icon-btn-danger" title="删除整个单元" @click="removeUnit(ui)">✕</button>
        </div>
      </div>

      <div class="p-3 sm:p-4 space-y-3">
        <div v-for="(l, li) in u.lessons" :key="li" class="rounded-xl border border-[#EEE4D4] bg-[#FDFBF7] p-3">
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-[11px] font-bold text-stone-400 w-6 text-center shrink-0">{{ li + 1 }}</span>
            <input
              v-model="l.title"
              type="text"
              aria-label="课文标题"
              placeholder="课文标题"
              class="input-flat w-full sm:w-auto sm:flex-1 sm:min-w-[160px] min-w-0 text-sm font-bold text-stone-700"
            />
            <span class="text-[11px] text-stone-400 whitespace-nowrap">{{ l.chars.length }} 字</span>
            <div class="flex items-center gap-1 shrink-0">
              <button type="button" class="mini-btn" title="上移课文" :disabled="li === 0" @click="moveLesson(u, li, -1)">↑</button>
              <button type="button" class="mini-btn" title="下移课文" :disabled="li === u.lessons.length - 1" @click="moveLesson(u, li, 1)">↓</button>
              <button
                type="button"
                class="mini-btn"
                :class="bulkOpen === keyOf(ui, li) ? 'text-orange-600 border-orange-300 bg-orange-50' : ''"
                @click="toggleBulk(ui, li, l)"
              >
                批量编辑
              </button>
              <button type="button" class="mini-btn hover:text-rose-600 hover:border-rose-200" title="删除课文" @click="removeLesson(u, li)">删除</button>
            </div>
          </div>

          <!-- 批量编辑 -->
          <div v-if="bulkOpen === keyOf(ui, li)" class="mt-3 rounded-lg border border-orange-200 bg-orange-50/60 p-3">
            <div class="text-xs text-orange-800/80 mb-1.5">直接编辑或粘贴该课全部生字（空格、换行、标点会自动忽略，仅保留汉字）</div>
            <textarea
              v-model="bulkText"
              rows="2"
              class="w-full rounded-lg border border-orange-200 bg-white px-3 py-2 text-lg leading-relaxed tracking-wide text-stone-800 outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100 font-mono"
            ></textarea>
            <div class="mt-2 flex items-center gap-2">
              <button type="button" class="mini-btn !bg-orange-500 !text-white !border-orange-500 hover:!bg-orange-600" @click="applyBulk(l)">应用</button>
              <button type="button" class="mini-btn" @click="bulkOpen = ''">取消</button>
              <span class="text-[11px] text-orange-700/70">将替换当前 {{ l.chars.length }} 个生字</span>
            </div>
          </div>

          <!-- 生字列表 + 快速添加 -->
          <div v-else class="mt-2.5 flex flex-wrap items-center gap-1.5">
            <button
              v-for="(ch, ci) in l.chars"
              :key="ci"
              type="button"
              class="group inline-flex items-center gap-0.5 rounded-lg border px-1.5 py-0.5 text-lg leading-7 font-semibold transition touch-hit-expand"
              :class="
                dupSet.has(ch)
                  ? 'bg-rose-50 border-rose-300 text-rose-600'
                  : 'bg-white border-[#E7DCC9] text-stone-800 hover:border-rose-300 hover:bg-rose-50'
              "
              :title="dupSet.has(ch) ? `「${ch}」重复出现，点击移除这一处` : `点击移除「${ch}」`"
              @click="removeChar(l, ci)"
            >
              {{ ch }}<span class="text-[10px] text-stone-300 group-hover:text-rose-400 leading-none ml-0.5">×</span>
            </button>
            <span v-if="!l.chars.length" class="text-xs text-rose-400 font-semibold px-1">还没有生字</span>
            <span class="inline-flex items-center gap-1 ml-1">
              <input
                v-model="addInputs[keyOf(ui, li)]"
                type="text"
                placeholder="＋ 添加汉字"
                class="w-28 rounded-lg border border-dashed border-[#DCCFB9] bg-white px-2 py-1 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
                @keydown.enter.prevent="addChars(l, keyOf(ui, li))"
              />
              <button type="button" class="mini-btn" @click="addChars(l, keyOf(ui, li))">添加</button>
            </span>
          </div>

          <!-- 识字表二类字（会认，空格分隔） -->
          <div class="mt-2 pt-2 border-t border-dashed border-[#EEE4D4] flex flex-wrap items-center gap-2 text-xs">
            <span class="font-bold text-stone-500 shrink-0">👀 识字表（会认）：</span>
            <input
              :value="(l.recognizeChars || []).join(' ')"
              type="text"
              placeholder="空格分隔二类会认字，如：坝 坪 戴"
              class="flex-1 min-w-[180px] rounded-lg border border-[#E7DCC9] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-orange-400"
              @change="l.recognizeChars = cjkCharsOf($event.target.value)"
            />
            <span class="text-[11px] text-stone-400 shrink-0">{{ (l.recognizeChars || []).length }} 字</span>
          </div>
        </div>

        <!-- 单元语文园地 · 日积月累 -->
        <div v-if="Array.isArray(u.garden) && u.garden.length" class="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 space-y-2 text-xs">
          <div class="font-extrabold text-emerald-800">🌱 单元日积月累（{{ u.garden.length }} 条）</div>
          <div v-for="(g, gi) in u.garden" :key="gi" class="flex flex-wrap items-center gap-1.5">
            <input v-model="g.text" type="text" placeholder="名言/古诗/成语" class="flex-1 min-w-[200px] rounded-lg border border-emerald-200 bg-white px-2 py-1 text-xs" />
            <input v-model="g.note" type="text" placeholder="简短释义" class="w-full sm:w-56 rounded-lg border border-emerald-200 bg-white px-2 py-1 text-xs" />
            <button type="button" class="mini-btn admin-touch-btn hover:text-rose-600" @click="u.garden.splice(gi, 1)">✕</button>
          </div>
        </div>

        <button
          type="button"
          class="w-full rounded-xl border border-dashed border-[#D9CCB7] py-2 text-sm font-semibold text-stone-500 hover:border-orange-300 hover:text-orange-600 hover:bg-orange-50/50 transition"
          @click="addLesson(u)"
        >
          ＋ 添加课文
        </button>
      </div>
    </div>

    <div v-if="!units.length" class="rounded-2xl border border-dashed border-[#D9CCB7] bg-white/60 py-12 text-center text-stone-400">
      还没有单元，点击右上角「添加单元」开始创建
    </div>
  </div>
</template>

<script setup>
import { computed, inject, reactive, ref } from 'vue'
import { cjkCharsOf, isCjkChar, nextUnitId } from '../utils.js'

const props = defineProps({
  units: { type: Array, required: true },
})
const notify = inject('notify', () => {})

const addInputs = reactive({})
const bulkOpen = ref('')
const bulkText = ref('')

function keyOf(ui, li) {
  return `${ui}-${li}`
}

const totalChars = computed(() => props.units.reduce((sum, u) => sum + unitCharCount(u), 0))
const totalLessons = computed(() => props.units.reduce((sum, u) => sum + (u.lessons?.length || 0), 0))

const dupMap = computed(() => {
  const counts = new Map()
  for (const u of props.units) {
    for (const l of u.lessons) {
      for (const ch of l.chars) counts.set(ch, (counts.get(ch) || 0) + 1)
    }
  }
  return counts
})
const dupChars = computed(() => [...dupMap.value.entries()].filter(([, n]) => n > 1))
const dupSet = computed(() => new Set(dupChars.value.map(([ch]) => ch)))

function unitCharCount(u) {
  return (u.lessons || []).reduce((n, l) => n + (l.chars?.length || 0), 0)
}

function addUnit() {
  props.units.push({
    id: nextUnitId(props.units),
    title: `新单元 ${props.units.length + 1}`,
    lessons: [{ title: '新课文', chars: [] }],
  })
}

function removeUnit(ui) {
  props.units.splice(ui, 1)
}

function moveUnit(ui, delta) {
  const target = ui + delta
  if (target < 0 || target >= props.units.length) return
  const [item] = props.units.splice(ui, 1)
  props.units.splice(target, 0, item)
}

function addLesson(u) {
  u.lessons.push({ title: '新课文', chars: [] })
}

function removeLesson(u, li) {
  if (u.lessons.length <= 1) {
    notify('每个单元至少保留 1 课；如需删除整个单元请点击单元右上角的 ✕', 'warning')
    return
  }
  u.lessons.splice(li, 1)
}

function moveLesson(u, li, delta) {
  const target = li + delta
  if (target < 0 || target >= u.lessons.length) return
  const [item] = u.lessons.splice(li, 1)
  u.lessons.splice(target, 0, item)
}

function removeChar(l, ci) {
  l.chars.splice(ci, 1)
}

function addChars(l, key) {
  const raw = String(addInputs[key] || '').trim()
  if (!raw) return
  const chars = Array.from(raw.replace(/\s+/g, ''))
  const bad = chars.filter((c) => !isCjkChar(c))
  if (bad.length) {
    notify(`只能添加单个汉字，「${bad.slice(0, 6).join('')}」无法添加`, 'error')
    return
  }
  const seen = new Set()
  let added = 0
  for (const ch of chars) {
    if (seen.has(ch)) continue
    seen.add(ch)
    l.chars.push(ch)
    added++
  }
  addInputs[key] = ''
  if (added) notify(`已添加 ${added} 个生字`, 'info')
}

function toggleBulk(ui, li, lesson) {
  const key = keyOf(ui, li)
  if (bulkOpen.value === key) {
    bulkOpen.value = ''
    return
  }
  bulkOpen.value = key
  bulkText.value = lesson.chars.join('')
}

function applyBulk(lesson) {
  const chars = cjkCharsOf(bulkText.value)
  lesson.chars = chars
  bulkOpen.value = ''
  notify(`已更新为 ${chars.length} 个生字（非汉字内容已忽略）`, 'info')
}
</script>
