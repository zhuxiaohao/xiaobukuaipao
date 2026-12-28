<template>
  <section class="space-y-4">
    <!-- 角色等级与经验总览 -->
    <div class="bg-white border-4 border-emerald-200 rounded-3xl p-5 shadow-sm">
      <div class="flex items-center gap-4">
        <div class="w-16 h-16 rounded-2xl bg-gradient-to-b border-2 flex items-center justify-center p-1 shrink-0" :class="pet.speciesGradient || 'from-amber-50 to-emerald-50 border-emerald-200'">
          <img v-if="pet.assetUrl && !petImgFailed" :src="pet.assetUrl" :alt="pet.title" class="w-full h-full object-contain pet-idle-float" draggable="false" @error="onPetImgError" />
          <span v-else class="text-4xl pet-idle-float">{{ pet.emoji }}</span>
        </div>
        <div class="flex-1 min-w-0">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-lg font-extrabold text-emerald-900 truncate">{{ store.profile?.pet?.name || '小步龙' }} · {{ pet.title }}</h3>
            <div class="flex items-center gap-1.5 shrink-0">
              <span class="bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-extrabold px-2.5 py-0.5 rounded-full">
                Lv.{{ pet.level }}
              </span>
              <button
                type="button"
                class="btn-bounce bg-amber-100 text-amber-800 border border-amber-300 text-xs font-extrabold px-2.5 py-0.5 rounded-full touch-hit-expand"
                @click="showPetGallery = true"
              >
                进化图鉴
              </button>
            </div>
          </div>
          <div class="h-3 bg-emerald-100 rounded-full overflow-hidden mt-2">
            <div class="h-full bg-emerald-500 rounded-full transition-[width] duration-300 ease-out" :style="{ width: pet.progress + '%' }"></div>
          </div>
          <div class="flex items-center justify-between text-[11px] font-bold text-stone-500 mt-1.5">
            <span>累计经验 {{ pet.exp }} EXP</span>
            <span>{{ pet.isMax ? '已达最高阶段' : `距离下一级还差 ${pet.nextExp} EXP` }}</span>
          </div>
        </div>
      </div>
      <p class="text-[11px] text-stone-400 mt-3">
        经验只记录你的参与和探索过程，不会因为休息或没打卡而减少。
      </p>
      <div class="grid grid-cols-3 gap-1.5 sm:gap-2 mt-3">
        <div class="bg-amber-50 border border-amber-100 rounded-2xl p-2 sm:p-2.5 text-center min-w-0">
          <div class="text-base sm:text-lg font-extrabold text-amber-700 truncate">⭐ {{ store.profile?.stars ?? 0 }}</div>
          <div class="text-[10px] font-bold text-stone-400">当前星星</div>
        </div>
        <div class="bg-teal-50 border border-teal-100 rounded-2xl p-2 sm:p-2.5 text-center min-w-0">
          <div class="text-base sm:text-lg font-extrabold text-teal-700 truncate">🧭 {{ (store.profile?.exploreDone || []).length }}</div>
          <div class="text-[10px] font-bold text-stone-400">已探索主题</div>
        </div>
        <div class="bg-violet-50 border border-violet-100 rounded-2xl p-2 sm:p-2.5 text-center min-w-0">
          <div class="text-base sm:text-lg font-extrabold text-violet-700 truncate">🏅 {{ earnedCount }}</div>
          <div class="text-[10px] font-bold text-stone-400">已获勋章</div>
        </div>
      </div>
    </div>

    <!-- 五条成长路线（技能树轨迹） -->
    <div class="bg-white border-2 border-sky-200 rounded-3xl p-4 sm:p-5 space-y-3">
      <div class="flex items-center justify-between">
        <h4 class="font-extrabold text-sky-900">🌳 成长路线（技能树）</h4>
        <span class="text-[11px] font-bold text-stone-400">仅作学习轨迹记录</span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div
          v-for="t in skillTracks"
          :key="t.key"
          class="rounded-2xl border-2 p-3 flex items-center gap-3"
          :class="t.cardCls"
        >
          <span class="w-11 h-11 rounded-2xl bg-white border flex items-center justify-center text-2xl shrink-0" :class="t.iconBorder">
            {{ t.icon }}
          </span>
          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between text-xs font-extrabold">
              <span :class="t.textCls">{{ t.name }}</span>
              <span class="text-stone-500">{{ t.points }} 点 · Lv.{{ t.nodeLv }}</span>
            </div>
            <div class="h-2 bg-white/80 rounded-full overflow-hidden mt-1.5">
              <div class="h-full rounded-full transition-[width] duration-300 ease-out" :class="t.barCls" :style="{ width: t.pct + '%' }"></div>
            </div>
            <div class="text-[10px] font-bold text-stone-400 mt-1 truncate">{{ t.desc }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- 成就勋章（6 大系列 + 实时进度条） -->
    <div class="bg-white border-2 border-amber-200 rounded-3xl p-4 sm:p-5 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h4 class="font-extrabold text-amber-900">🏅 成就勋章</h4>
        <div class="flex items-center gap-1.5">
          <button
            v-for="sf in STATUS_FILTERS"
            :key="sf.id"
            type="button"
            class="px-2.5 py-1 rounded-full text-[11px] font-extrabold border touch-hit-expand"
            :class="badgeStatus === sf.id ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-stone-500 border-stone-200'"
            @click="badgeStatus = sf.id"
          >
            {{ sf.label }}
          </button>
          <span class="text-[11px] font-bold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
            {{ earnedCount }} / {{ BADGES.length }}
          </span>
        </div>
      </div>

      <ScrollPillBar
        :active-key="badgeCat"
        fade-from-class="from-white"
        track-class="flex gap-1.5 pb-1"
      >
        <button
          v-for="cat in BADGE_CATEGORIES"
          :key="cat.id"
          type="button"
          :data-pill-active="badgeCat === cat.id ? 'true' : undefined"
          class="btn-bounce shrink-0 px-3 py-1 rounded-full text-xs font-extrabold border whitespace-nowrap touch-hit-expand"
          :class="badgeCat === cat.id ? 'bg-amber-400 border-amber-500 text-amber-950' : 'bg-amber-50/60 border-amber-100 text-amber-800'"
          @click="badgeCat = cat.id"
        >
          {{ cat.label }}
        </button>
      </ScrollPillBar>

      <div class="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
        <div
          v-for="b in filteredBadgeList"
          :key="b.id"
          class="rounded-2xl border-2 p-2.5 text-center flex flex-col justify-between gap-1"
          :class="b.earned ? 'bg-amber-50 border-amber-200' : 'bg-stone-50 border-stone-100 opacity-75'"
          :title="b.desc"
        >
          <div class="text-2xl" :class="b.earned ? '' : 'grayscale opacity-50'">{{ b.icon }}</div>
          <div class="text-[11px] font-extrabold leading-tight" :class="b.earned ? 'text-amber-800' : 'text-stone-500'">
            {{ b.name }}
          </div>
          <div class="text-[9px] text-stone-400 leading-tight">{{ b.desc }}</div>
          <div class="mt-1 space-y-0.5">
            <div class="h-1.5 bg-stone-200/70 rounded-full overflow-hidden">
              <div class="h-full rounded-full transition-[width] duration-300 ease-out" :class="b.earned ? 'bg-emerald-500' : 'bg-amber-400'" :style="{ width: Math.min(100, Math.round((b.current / Math.max(1, b.target)) * 100)) + '%' }"></div>
            </div>
            <div class="text-[9px] font-bold tabular-nums" :class="b.earned ? 'text-emerald-600' : 'text-stone-400'">
              {{ b.earned ? '已解锁' : `${Math.min(b.current, b.target)} / ${b.target}` }}
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 成长纪念册（最近事件时间线，仅本家庭可见） -->
    <div class="bg-white border-2 border-violet-200 rounded-3xl p-4 sm:p-5 space-y-3">
      <div class="flex items-center justify-between">
        <h4 class="font-extrabold text-violet-900">📖 成长纪念册</h4>
        <span class="text-[11px] font-bold text-stone-400">仅本人与家长可见</span>
      </div>
      <div v-if="memories.length" class="space-y-2">
        <div
          v-for="m in memories"
          :key="m.id"
          class="flex items-center gap-3 bg-violet-50/60 border border-violet-100 rounded-2xl px-3 py-2.5"
        >
          <span class="text-xl shrink-0">{{ m.icon }}</span>
          <div class="flex-1 min-w-0">
            <div class="text-xs sm:text-sm font-extrabold text-stone-800 truncate">{{ m.title }}</div>
            <div class="text-[10px] font-bold text-stone-400">{{ m.time }}</div>
          </div>
          <span v-if="m.tag" class="text-[11px] font-extrabold px-2 py-0.5 rounded-full shrink-0" :class="m.tagCls">
            {{ m.tag }}
          </span>
        </div>
      </div>
      <div v-else class="text-center text-xs font-bold text-stone-400 py-6">
        还没有成长记录，去课程冒险或知识探索完成第一个任务吧！
      </div>
    </div>

    <EvolutionGalleryModal :visible="showPetGallery" :pet="pet" @close="showPetGallery = false" />
  </section>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import './pet/petAnimations.css'
import EvolutionGalleryModal from './pet/EvolutionGalleryModal.vue'
import ScrollPillBar from './common/ScrollPillBar.vue'
import { store, petState, streakDays } from '../store/app.js'
import { BADGES, BADGE_CATEGORIES, hasBadge, getBadgeProgress } from '../utils/game.js'
import { getPetAssetUrl } from '../utils/petEngine.js'

const pet = petState
const petImgFailed = ref(false)
watch(() => pet.value?.assetUrl, () => { petImgFailed.value = false })
function onPetImgError(e) {
  const img = e.target
  if (!img.dataset.fallbackStage1) {
    img.dataset.fallbackStage1 = '1'
    img.src = getPetAssetUrl(pet.value?.activeSpecies || 'dino', 1)
  } else {
    petImgFailed.value = true
  }
}
const showPetGallery = ref(false)
const badgeCat = ref('all')
const badgeStatus = ref('all')
const STATUS_FILTERS = [
  { id: 'all', label: '全部' },
  { id: 'earned', label: '已获' },
  { id: 'todo', label: '待解锁' },
]

const TRACK_DEFS = [
  { key: 'math', name: '数学探索', icon: '🧮', desc: '口算、算理、小店与逻辑', cardCls: 'bg-sky-50/70 border-sky-200', iconBorder: 'border-sky-200', textCls: 'text-sky-900', barCls: 'bg-sky-500' },
  { key: 'language', name: '语言表达', icon: '📖', desc: '识字、拼音、古诗与故事', cardCls: 'bg-rose-50/70 border-rose-200', iconBorder: 'border-rose-200', textCls: 'text-rose-900', barCls: 'bg-rose-500' },
  { key: 'english', name: '英语探索', icon: '🔤', desc: '词汇、听力与拼读', cardCls: 'bg-indigo-50/70 border-indigo-200', iconBorder: 'border-indigo-200', textCls: 'text-indigo-900', barCls: 'bg-indigo-500' },
  { key: 'science', name: '科学探索', icon: '🔬', desc: '自然、天文、地理与生活', cardCls: 'bg-teal-50/70 border-teal-200', iconBorder: 'border-teal-200', textCls: 'text-teal-900', barCls: 'bg-teal-500' },
  { key: 'creative', name: '创意实践', icon: '🎨', desc: '编程、艺术与动手实践', cardCls: 'bg-amber-50/70 border-amber-200', iconBorder: 'border-amber-200', textCls: 'text-amber-900', barCls: 'bg-amber-500' },
]

const skillTracks = computed(() => {
  const sp = store.profile?.skillPoints || {}
  return TRACK_DEFS.map((d) => {
    const points = Math.max(0, Number(sp[d.key]) || 0)
    const nodeLv = Math.floor(points / 10) + 1
    const pct = Math.min(100, Math.round(((points % 10) / 10) * 100))
    return { ...d, points, nodeLv, pct }
  })
})

const badgeList = computed(() =>
  BADGES.map((b) => {
    const prog = getBadgeProgress(b.id, store.profile, streakDays.value)
    return {
      ...b,
      earned: hasBadge(store.profile, b.id),
      current: prog.current,
      target: prog.target,
    }
  }),
)
const filteredBadgeList = computed(() =>
  badgeList.value.filter((b) => {
    if (badgeCat.value !== 'all' && b.category !== badgeCat.value) return false
    if (badgeStatus.value === 'earned' && !b.earned) return false
    if (badgeStatus.value === 'todo' && b.earned) return false
    return true
  }),
)
const earnedCount = computed(() => badgeList.value.filter((b) => b.earned).length)

function memoryIcon(reason = '') {
  if (reason.includes('探索')) return '🧭'
  if (reason.includes('思维')) return '🧠'
  if (reason.includes('趣味')) return '🎯'
  if (reason.includes('句型') || reason.includes('英语')) return '💬'
  if (reason.includes('古诗')) return '🏮'
  if (reason.includes('数学')) return '🧮'
  if (reason.includes('语文')) return '📖'
  if (reason.includes('任务')) return '📋'
  if (reason.includes('家长')) return '👨‍👩‍👧'
  return '⭐'
}

const memories = computed(() => {
  const out = []
  for (const l of (store.profile?.starLedger || []).slice(0, 15)) {
    if (l.delta > 0) {
      out.push({
        id: l.id,
        icon: memoryIcon(l.reason),
        title: l.reason,
        time: String(l.time || '').slice(0, 16).replace('T', ' '),
        tag: `+${l.delta}⭐`,
        tagCls: 'bg-amber-100 text-amber-800',
      })
    }
  }
  return out
})
</script>
