<template>
  <div class="bg-white border-4 border-violet-200 rounded-3xl p-4 sm:p-5 shadow-sm">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h3 class="text-xl font-extrabold text-violet-900">🎮 课程冒险</h3>
        <p class="text-xs text-stone-500 mt-1">{{ termLabel }} · 跟着课本目录一关一关闯</p>
      </div>
      <div v-if="hasToc" class="text-right bg-violet-50 border border-violet-100 rounded-2xl px-3 py-2">
        <div class="text-xs font-bold text-stone-500">已通关 {{ clearedCount }} / {{ totalPlayable }} 关</div>
        <div class="text-sm font-extrabold text-amber-600">共 ⭐{{ totalStars }}</div>
      </div>
    </div>

    <div
      v-if="!hasToc"
      class="mt-4 bg-stone-50 border-2 border-dashed border-stone-200 rounded-2xl p-6 text-center text-sm font-bold text-stone-400"
    >
      这本教材的闯关地图还在准备中，可以先切换其他已开放学期闯关
    </div>

    <div v-else class="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 mt-4">
      <button
        v-for="s in subjects"
        :key="s.id"
        :data-subject="s.id"
        class="btn-bounce justify-center sm:justify-start px-3 py-2.5 rounded-2xl border-2 text-sm font-extrabold flex items-center gap-1.5"
        :class="
          activeSubject === s.id
            ? 'bg-violet-500 border-violet-500 text-white shadow-sm'
            : 'bg-white border-stone-200 text-stone-600'
        "
        @click="emit('update:activeSubject', s.id)"
      >
        <span>{{ s.icon }} {{ s.label }}</span>
        <span class="text-[11px] font-bold opacity-80">{{ subjectProgressText(s) }}</span>
      </button>
    </div>

    <div class="text-[11px] text-stone-500 border-t border-stone-100 pt-2.5 mt-3 flex items-center gap-3 flex-wrap">
      <span class="font-bold text-stone-400">自由练习入口：</span>
      <button type="button" class="text-violet-600 hover:underline font-bold min-h-[44px] px-2.5 inline-flex items-center rounded-xl" @click="switchTab('math')">🧮 数学乐园</button>
      <button type="button" class="text-violet-600 hover:underline font-bold min-h-[44px] px-2.5 inline-flex items-center rounded-xl" @click="switchTab('chinese')">📖 语文城堡</button>
      <button type="button" class="text-violet-600 hover:underline font-bold min-h-[44px] px-2.5 inline-flex items-center rounded-xl" @click="switchTab('english')">🔤 英语岛</button>
    </div>
  </div>

  <template v-if="hasToc && currentSubject">
    <div
      v-if="!currentSubject.groups.length || !subjectPlayable(currentSubject)"
      class="bg-white border-2 border-dashed border-stone-200 rounded-2xl p-6 text-center text-sm font-bold text-stone-400"
    >
      本学期「{{ currentSubject.label }}」闯关关卡还在准备中，先去其他科目挑战吧
    </div>
    <div
      v-for="g in currentSubject.groups"
      :key="g.id"
      class="bg-white border-2 border-stone-200 rounded-2xl p-4"
    >
      <div class="flex items-center justify-between gap-2 mb-3">
        <h4 class="font-extrabold text-stone-700 text-sm">{{ g.title }}</h4>
        <span class="text-[11px] font-bold text-stone-400 shrink-0">{{ groupProgressText(g) }}</span>
      </div>

      <div v-if="!g.items.length" class="text-xs font-bold text-stone-400 py-3 text-center">
        这个板块暂时没有可闯的关卡
      </div>

      <div v-else class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5">
        <div
          v-for="lv in g.items"
          :key="lv.key"
          class="relative"
        >
          <button
            :data-level="lv.key"
            type="button"
            class="btn-bounce w-full h-full text-left rounded-2xl border-2 p-3 min-h-[92px] flex flex-col justify-between transition-colors"
            :class="[cardClass(lv), toyForLevel(lv) ? 'pb-14' : '']"
            @click="emit('start-level', lv)"
          >
            <div>
              <div class="flex items-start gap-1.5">
                <span class="text-[10px] font-extrabold text-stone-400 mt-0.5 shrink-0">{{ stationLabel(lv) }}</span>
                <div class="text-xs sm:text-sm font-extrabold leading-snug break-words line-clamp-2">{{ lv.title }}</div>
              </div>
              <div v-if="lv.subtitle" class="text-[10px] font-bold text-stone-400 mt-0.5 leading-tight">
                {{ lv.subtitle }}
              </div>
            </div>
            <div class="mt-2 flex items-center justify-between gap-1 flex-wrap">
              <span v-if="!lv.playable" class="text-[10px] font-bold text-stone-400">待补充</span>
              <span v-else-if="!isUnlocked(lv)" class="text-[10px] font-bold text-stone-400">🔒 先过上一关</span>
              <span v-else class="text-sm text-amber-400 tracking-tight">{{ starText(lv) }}</span>
            </div>
          </button>
          <button
            v-if="toyForLevel(lv)"
            type="button"
            class="btn-bounce absolute bottom-1.5 right-1.5 min-h-[44px] px-3 rounded-xl text-[10px] font-extrabold border inline-flex items-center transition hover:scale-105"
            :class="toyForLevel(lv).badgeCls"
            @click="emit('open-toy', toyForLevel(lv))"
          >
            {{ toyForLevel(lv).label }}
          </button>
        </div>
      </div>
    </div>

    <!-- 古诗拓展闯关：直接解锁仓库里一上～六下全部 116 首古诗 -->
    <div v-if="activeSubject === 'poem'" class="bg-white border-2 border-orange-200 rounded-2xl p-4 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 class="font-extrabold text-orange-900 text-sm">🏮 拓展古诗闯关（全年级 116 首）</h4>
          <p class="text-[11px] text-stone-500 mt-0.5">点选年级自由挑战接句与补字，不受本学期进度限制</p>
        </div>
        <span class="text-[11px] font-bold text-orange-700 bg-orange-50 px-2.5 py-0.5 rounded-full border border-orange-200">
          {{ extraPoemsList.length }} 首可玩
        </span>
      </div>

      <ScrollPillBar
        :active-key="extraPoemTerm"
        fade-from-class="from-white"
        track-class="flex gap-1.5 pb-1"
      >
        <button
          v-for="t in POEM_EXTRA_TERMS"
          :key="t.id"
          :data-pill-active="extraPoemTerm === t.id ? 'true' : undefined"
          type="button"
          class="btn-bounce shrink-0 px-2.5 py-1.5 rounded-xl text-xs font-extrabold border-2 touch-hit-expand"
          :class="extraPoemTerm === t.id ? 'bg-orange-500 border-orange-500 text-white' : 'bg-white border-orange-100 text-orange-700 hover:bg-orange-50'"
          @click="emit('load-poem-term', t.id)"
        >
          {{ t.label }}
        </button>
      </ScrollPillBar>

      <div v-if="extraPoemLoading" class="text-center text-xs font-bold text-orange-500 py-4">加载古诗中...</div>
      <div v-else class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5">
        <div
          v-for="(lv, idx) in extraPoemLevels"
          :key="lv.key"
          class="relative"
        >
          <button
            type="button"
            class="btn-bounce w-full h-full text-left rounded-2xl border-2 p-3 pb-14 min-h-[92px] flex flex-col justify-between transition-colors"
            :class="starsOf(lv) >= 1 ? 'bg-amber-50 border-amber-300 text-stone-800' : 'bg-orange-50/40 border-orange-200 text-stone-800 hover:border-orange-400'"
            @click="emit('start-extra-poem', lv)"
          >
            <div>
              <div class="flex items-start gap-1.5">
                <span class="text-[10px] font-extrabold text-orange-400 mt-0.5 shrink-0">{{ String(idx + 1).padStart(2, '0') }}</span>
                <div class="text-xs sm:text-sm font-extrabold leading-snug break-words line-clamp-2">{{ lv.title }}</div>
              </div>
              <div class="text-[10px] font-bold text-stone-400 mt-0.5 truncate">{{ lv.subtitle }}</div>
            </div>
            <div class="mt-2 flex items-center justify-between gap-1 flex-wrap">
              <span class="text-xs tracking-tight">{{ starText(lv) }}</span>
            </div>
          </button>
          <button
            type="button"
            class="btn-bounce absolute bottom-1.5 right-1.5 min-h-[44px] px-3 rounded-xl text-[10px] font-extrabold border bg-orange-50 border-orange-300 text-orange-700 inline-flex items-center transition hover:scale-105"
            @click="emit('open-toy', { tab: 'chinese', sub: 'poem' })"
          >
            🎋 跟读讲解
          </button>
        </div>
      </div>
    </div>
  </template>
</template>

<script setup>
import { computed } from 'vue'
import ScrollPillBar from '../common/ScrollPillBar.vue'
import { store } from '../../store/app.js'
import { switchTab } from '../../store/ui.js'
import { toyForLevel } from './toyHelpers.js'

const props = defineProps({
  termLabel: { type: String, default: '' },
  hasToc: { type: Boolean, default: false },
  subjects: { type: Array, default: () => [] },
  activeSubject: { type: String, default: 'chinese' },
  clearedCount: { type: Number, default: 0 },
  totalPlayable: { type: Number, default: 0 },
  totalStars: { type: Number, default: 0 },
  extraPoemTerm: { type: String, default: 'g1_s2' },
  extraPoemsList: { type: Array, default: () => [] },
  extraPoemLoading: { type: Boolean, default: false },
  extraPoemLevels: { type: Array, default: () => [] },
})

const emit = defineEmits([
  'update:activeSubject',
  'start-level',
  'start-extra-poem',
  'load-poem-term',
  'open-toy',
])

const POEM_EXTRA_TERMS = [
  { id: 'g1_s1', label: '一上' }, { id: 'g1_s2', label: '一下' },
  { id: 'g2_s1', label: '二上' }, { id: 'g2_s2', label: '二下' },
  { id: 'g3_s1', label: '三上' }, { id: 'g3_s2', label: '三下' },
  { id: 'g4_s1', label: '四上' }, { id: 'g4_s2', label: '四下' },
  { id: 'g5_s1', label: '五上' }, { id: 'g5_s2', label: '五下' },
  { id: 'g6_s1', label: '六上' }, { id: 'g6_s2', label: '六下' },
]

const currentSubject = computed(
  () => props.subjects.find((s) => s.id === props.activeSubject) || props.subjects[0] || null,
)

function progressOf(key) {
  return store.profile?.challengeProgress?.[key] || null
}

function starsOf(lv) {
  return Math.max(0, Math.min(3, Number(progressOf(lv.key)?.stars) || 0))
}

function starSlots(stars) {
  const s = Math.max(0, Math.min(3, Number(stars) || 0))
  return '⭐'.repeat(s) + '☆'.repeat(3 - s)
}

function starText(lv) {
  return starSlots(starsOf(lv))
}

function flatItems(subject) {
  return (subject?.groups || []).flatMap((g) => g.items || [])
}

function playableItems(subject) {
  return flatItems(subject).filter((lv) => lv.playable)
}

function isUnlocked(lv) {
  if (!lv?.playable) return false
  const subject = props.subjects.find((s) => s.id === lv.subject)
  if (!subject) return false
  const list = playableItems(subject)
  const idx = list.findIndex((x) => x.key === lv.key)
  if (idx <= 0) return true
  return starsOf(list[idx - 1]) >= 1 || starsOf(lv) >= 1
}

function subjectCleared(subject) {
  return playableItems(subject).filter((lv) => starsOf(lv) >= 1).length
}

function subjectPlayable(subject) {
  return playableItems(subject).length
}

function subjectProgressText(subject) {
  return `${subjectCleared(subject)}/${subjectPlayable(subject)}`
}

function groupProgressText(group) {
  const playable = (group.items || []).filter((lv) => lv.playable)
  return `${playable.filter((lv) => starsOf(lv) >= 1).length}/${playable.length}`
}

// 站点序号：按本科目录顺序（含占位项），保证课本顺序可见
const stationNoMap = computed(() => {
  const map = new Map()
  for (const s of props.subjects) {
    flatItems(s).forEach((lv, i) => map.set(lv.key, String(i + 1).padStart(2, '0')))
  }
  return map
})

function stationLabel(lv) {
  return stationNoMap.value.get(lv.key) || ''
}

function cardClass(lv) {
  if (!lv.playable) return 'bg-stone-50 border-dashed border-stone-200 text-stone-400'
  if (!isUnlocked(lv)) return 'bg-stone-100 border-stone-200 text-stone-400'
  if (starsOf(lv) >= 1) return 'bg-amber-50 border-amber-300 text-stone-800 hover:border-amber-400'
  return 'bg-white border-violet-200 text-stone-800 hover:border-violet-400'
}
</script>
