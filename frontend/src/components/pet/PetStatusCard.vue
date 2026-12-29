<template>
  <div
    class="border-2 rounded-3xl p-4 relative select-none space-y-3 transition-colors duration-300"
    :class="cardClass"
  >
    <!-- 顶部：4 物种迷你真实头像切换胶囊 -->
    <ScrollPillBar
      :active-key="pet.activeSpecies"
      fade-from-class="from-white"
      track-class="flex items-center gap-1.5 pb-0.5"
    >
      <button
        v-for="sp in speciesTabs"
        :key="sp.id"
        type="button"
        :data-pill-active="pet.activeSpecies === sp.id ? 'true' : undefined"
        class="btn-bounce tablet-touch-btn shrink-0 px-3 py-1.5 rounded-full border-2 flex items-center gap-2 text-xs font-extrabold transition whitespace-nowrap relative"
        :class="pillClass(sp)"
        @click="onClickSpeciesPill(sp)"
      >
        <span class="w-7 h-7 rounded-full bg-white/90 border border-black/5 overflow-hidden flex items-center justify-center shrink-0 shadow-2xs relative">
          <img
            v-if="!failedPills[sp.id]"
            :src="sp.avatarUrl"
            :alt="sp.name"
            class="w-6 h-6 object-contain"
            :class="sp.unlocked ? (pet.activeSpecies === sp.id ? 'pet-idle-breathe' : '') : 'grayscale brightness-90 opacity-65'"
            draggable="false"
            @error="onPetImgError($event, sp.id, () => (failedPills[sp.id] = true))"
          />
          <span v-else class="text-base leading-none" :class="sp.unlocked ? '' : 'grayscale opacity-60'">{{ sp.emoji }}</span>
        </span>
        <span>{{ sp.name }}</span>
        <span v-if="pet.activeSpecies === sp.id" class="text-[10px] bg-white/25 px-1.5 py-0.5 rounded-full">出战中</span>
        <span v-else-if="!sp.unlocked" class="text-[11px]" aria-label="未解锁">🔒</span>
      </button>
    </ScrollPillBar>

    <!-- 未解锁宠物进度提示卡（点击锁住胶囊弹出） -->
    <div
      v-if="lockedTip"
      class="rounded-2xl bg-amber-50 border-2 border-amber-200 px-3.5 py-2.5 flex items-center justify-between gap-3 animate-pop"
    >
      <div class="min-w-0 flex-1 space-y-1">
        <div class="text-xs font-extrabold text-amber-900">{{ lockedTip.emoji }} {{ lockedTip.name }} 解锁进度</div>
        <div class="text-[11px] font-bold text-stone-600">{{ lockedTip.text }}</div>
        <div class="h-1.5 bg-amber-200/70 rounded-full overflow-hidden max-w-xs">
          <div class="h-full bg-amber-500 rounded-full transition-[width] duration-300 ease-out" :style="{ width: lockedTip.pct + '%' }"></div>
        </div>
      </div>
      <button type="button" class="tablet-touch-btn text-xs font-extrabold text-stone-500 px-3 py-2 rounded-xl shrink-0" @click="lockedTip = null">知道了</button>
    </div>

    <div class="flex items-center gap-3.5">
      <!-- 左侧放大头像舞台（80px / 96px，点击摸摸头） -->
      <div class="relative shrink-0">
        <!-- 鼓励气泡 -->
        <div
          v-if="bubbleText"
          class="absolute -top-10 left-1/2 -translate-x-1/2 sm:left-0 sm:translate-x-0 max-w-[200px] whitespace-normal text-center bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-extrabold px-2.5 py-1 rounded-full shadow-sm z-30 animate-pop pointer-events-none"
        >
          {{ bubbleText }}
        </div>
        <!-- 经验飘字 -->
        <div
          v-if="floatExpText"
          class="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap text-xs font-extrabold text-emerald-600 z-20 pointer-events-none pet-float-up"
        >
          {{ floatExpText }}
        </div>
        <!-- 爱心/食物微动效飘字 -->
        <div
          v-if="floatEffect"
          class="absolute top-2 left-3 whitespace-nowrap text-base z-20 pointer-events-none pet-heart-float"
        >
          {{ floatEffect }}
        </div>

        <button
          type="button"
          class="relative w-20 h-20 sm:w-24 sm:h-24 rounded-3xl border-2 flex items-center justify-center p-1.5 cursor-pointer focus:outline-none focus-visible:ring-3 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 touch-manipulation shadow-inner transition-colors duration-300"
          :class="stageBgClass"
          title="点我摸摸头"
          @click="onTouchPet"
        >
          <span
            v-if="pet.accessoryConfig"
            class="absolute -top-1.5 -right-1.5 text-xl leading-none z-10 pointer-events-none drop-shadow-xs"
            :title="pet.accessoryConfig.name"
          >{{ pet.accessoryConfig.emoji }}</span>
          <img
            v-if="mainImgSrc && !mainImgFailed"
            :key="mainImgKey"
            :src="mainImgSrc"
            :alt="pet.title"
            class="w-full h-full object-contain pointer-events-none"
            :class="animClass"
            draggable="false"
            @error="onPetImgError($event, pet.activeSpecies, () => (mainImgFailed = true))"
          />
          <span v-else class="text-5xl select-none pointer-events-none" :class="animClass">{{ pet.emoji }}</span>
        </button>
      </div>

      <!-- 中间信息区 -->
      <div class="flex-1 min-w-0">
        <div class="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
          <span class="font-extrabold text-sm sm:text-base truncate" :class="theme.titleCls">
            {{ pet.name }} · {{ pet.title }}
          </span>
          <div class="flex items-center gap-1 shrink-0">
            <span class="text-xs font-extrabold px-2 py-0.5 rounded-full border" :class="theme.badgeCls">
              Lv.{{ pet.level }}
            </span>
            <button
              type="button"
              class="btn-bounce tablet-touch-btn min-h-[44px] inline-flex items-center justify-center text-[11px] font-extrabold text-amber-800 bg-amber-100 border border-amber-300 px-3 py-1 rounded-full"
              @click="showGallery = true"
            >
              图鉴
            </button>
          </div>
        </div>

        <!-- 平滑物种专属经验条 -->
        <div class="h-2.5 bg-stone-200/60 rounded-full overflow-hidden mt-2">
          <div
            class="h-full rounded-full transition-[width] duration-300 ease-out"
            :class="theme.barCls"
            :style="{ width: pet.progress + '%' }"
          ></div>
        </div>

        <div class="flex items-center justify-between mt-1.5 gap-2">
          <span class="text-[11px] font-bold text-stone-500 truncate">
            {{ pet.isMax ? '已达最高等级' : `还差 ${pet.nextExp} 经验升级` }}
          </span>
          <button
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] inline-flex items-center justify-center text-[11px] font-extrabold px-3 py-1.5 rounded-xl shrink-0"
            :class="!fedToday ? 'bg-emerald-500 text-white shadow-2xs' : 'bg-stone-100 text-stone-400'"
            @click="onFeed('__free__')"
          >
            {{ !fedToday ? '🍎 每日免费喂' : '今日已喂' }}
          </button>
        </div>

        <!-- 零食背包栏 -->
        <div v-if="foodButtons.length" class="flex flex-wrap items-center gap-1.5 mt-2">
          <span class="text-[10px] font-bold text-stone-400">🎒 零食</span>
          <button
            v-for="f in foodButtons"
            :key="f.code"
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] inline-flex items-center justify-center text-[11px] font-extrabold px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 shadow-2xs"
            :title="`喂${f.name} (+${f.exp} EXP)`"
            @click="onFeed(f.code)"
          >
            {{ f.emoji }}×{{ f.count }}
          </button>
        </div>
      </div>
    </div>

    <!-- 底部状态栏 -->
    <div class="flex items-center justify-between gap-2 text-[11px] font-bold text-stone-500 pt-1 border-t border-black/5">
      <span class="truncate">{{ pet.desc }}</span>
      <span class="flex items-center gap-1.5 shrink-0">
        <span>心情 {{ pet.mood }}</span>
        <span
          v-if="pet.moodBonus"
          class="bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded-lg text-[10px] font-extrabold"
        >
          经验×1.2
        </span>
      </span>
    </div>

    <!-- 进化图鉴弹窗 -->
    <EvolutionGalleryModal
      :visible="showGallery"
      :pet="pet"
      @close="showGallery = false"
    />
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch } from 'vue'
import './petAnimations.css'
import ScrollPillBar from '../common/ScrollPillBar.vue'
import EvolutionGalleryModal from './EvolutionGalleryModal.vue'
import { useManagedTimers } from '../../composables/useManagedTimers.js'
import { store, petState, streakDays, feedPet, petTouchHead, switchPetSpecies, todayStr } from '../../store/app.js'
import {
  PET_SPECIES_CATALOG,
  PET_TOUCH_QUOTES,
  PET_FOOD_DEFS,
  getPetAssetUrl,
  getSpeciesTheme,
  getSpeciesUnlockProgress,
  derivePetFromTotalExp,
} from '../../utils/petEngine.js'
import { showToast } from '../../store/ui.js'
import { playClickSfx, playCorrectSound } from '../../utils/audio.js'

const pet = petState
const showGallery = ref(false)
const animClass = ref('pet-idle-breathe')
const bubbleText = ref('')
const floatExpText = ref('')
const floatEffect = ref('')
const lockedTip = ref(null)
const mainImgFailed = ref(false)
const failedPills = reactive({})
const { setTimeoutSafe, clearTimeoutSafe } = useManagedTimers()
let bubbleTimer = null
let animTimer = null
let floatTimer = null
let effectTimer = null

const theme = computed(() => getSpeciesTheme(pet.value.activeSpecies))
const cardClass = computed(() => {
  if (pet.value.roomTheme && pet.value.roomTheme !== 'meadow' && pet.value.roomThemeConfig?.bgCls) {
    return pet.value.roomThemeConfig.bgCls
  }
  return theme.value.cardCls
})
const stageBgClass = computed(() => `bg-gradient-to-b ${pet.value.speciesGradient || 'from-amber-50 to-emerald-50 border-emerald-200'}`)
const mainImgSrc = computed(() => pet.value.assetUrl || getPetAssetUrl(pet.value.activeSpecies, pet.value.stage))
const mainImgKey = computed(() => `${pet.value.activeSpecies}:${pet.value.stage}`)

watch(mainImgKey, () => {
  mainImgFailed.value = false
})

const fedToday = computed(() => store.profile?.pet?.lastFedDate === todayStr())

const speciesTabs = computed(() => {
  const unlockedList = pet.value.unlockedSpecies || ['dino']
  return PET_SPECIES_CATALOG.map((sp) => {
    const exp = Number(pet.value.speciesExp?.[sp.id] ?? (sp.id === pet.value.activeSpecies ? pet.value.totalExp : 0)) || 0
    const st = derivePetFromTotalExp(exp).stage
    return {
      id: sp.id,
      name: sp.name,
      emoji: sp.emoji,
      currentStage: st,
      unlocked: unlockedList.includes(sp.id),
      avatarUrl: getPetAssetUrl(sp.id, st),
      theme: getSpeciesTheme(sp.id),
    }
  })
})

function pillClass(sp) {
  if (pet.value.activeSpecies === sp.id) return sp.theme.pillActiveCls + ' shadow-xs'
  if (sp.unlocked) return sp.theme.pillIdleCls
  return 'bg-stone-100/90 text-stone-500 border-stone-200'
}

function onPetImgError(e, speciesId, onFinalFail) {
  const img = e.target
  if (!img.dataset.fallbackStage1) {
    img.dataset.fallbackStage1 = '1'
    img.src = getPetAssetUrl(speciesId, 1)
  } else if (typeof onFinalFail === 'function') {
    onFinalFail()
  }
}

function triggerAnim(cls, ms = 500) {
  animClass.value = cls
  clearTimeoutSafe(animTimer)
  animTimer = setTimeoutSafe(() => {
    animClass.value = 'pet-idle-breathe'
  }, ms)
}

function showBubble(msg) {
  bubbleText.value = msg
  clearTimeoutSafe(bubbleTimer)
  bubbleTimer = setTimeoutSafe(() => {
    bubbleText.value = ''
  }, 2200)
}

function showFloatExp(msg) {
  floatExpText.value = msg
  clearTimeoutSafe(floatTimer)
  floatTimer = setTimeoutSafe(() => {
    floatExpText.value = ''
  }, 1300)
}

function showEffect(emoji) {
  floatEffect.value = emoji
  clearTimeoutSafe(effectTimer)
  effectTimer = setTimeoutSafe(() => {
    floatEffect.value = ''
  }, 1100)
}

function onClickSpeciesPill(sp) {
  playClickSfx()
  if (!sp.unlocked) {
    const info = getSpeciesUnlockProgress(sp.id, store.profile, streakDays.value)
    lockedTip.value = { id: sp.id, name: sp.name, emoji: sp.emoji, ...info }
    return
  }
  lockedTip.value = null
  if (pet.value.activeSpecies === sp.id) {
    onTouchPet()
    return
  }
  if (switchPetSpecies(sp.id)) {
    mainImgFailed.value = false
    triggerAnim('pet-switch-pop', 450)
    showEffect('✨')
    showBubble(`${sp.name}报到！今天一起拿星星！`)
  }
}

function onTouchPet() {
  playClickSfx()
  triggerAnim('pet-happy-hop', 460)
  showEffect('💛✨')
  const res = petTouchHead()
  const pool = pet.value.quotes?.length ? pet.value.quotes : PET_TOUCH_QUOTES
  const quote = pool[Math.floor(Math.random() * pool.length)]
  showBubble(res.moodGained ? `${quote} 心情+5` : quote)
}

const foodButtons = computed(() =>
  PET_FOOD_DEFS.map((f) => ({
    ...f,
    count: pet.value.inventory?.[f.code] || 0,
  })).filter((f) => f.count > 0),
)

function onFeed(foodCode = null) {
  const res = feedPet(foodCode === '__free__' ? null : foodCode)
  if (!res.ok) {
    showToast(res.reason || '今天已经喂过啦')
    return
  }
  playCorrectSound()
  triggerAnim('pet-eat-chomp', 560)
  showEffect(res.mode === 'food' ? res.food.emoji : '🍎')
  showFloatExp(`+${res.expGained} EXP${res.moodBonus ? ' (×1.2)' : ''}`)
  showBubble(res.mode === 'food' ? `真好吃！${res.food.name}` : '吃饱啦，充满能量！')
}
</script>
