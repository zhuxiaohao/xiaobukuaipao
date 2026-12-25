<template>
  <div class="border-2 rounded-3xl p-4 relative select-none" :class="pet.roomThemeConfig?.bgCls || 'bg-white border-emerald-200'">
    <div class="flex items-center gap-3">
      <!-- 左侧头像区（点击摸摸头） -->
      <div class="relative shrink-0">
        <!-- 鼓励气泡 -->
        <div
          v-if="bubbleText"
          class="absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-extrabold px-2.5 py-1 rounded-full shadow-sm z-20 animate-pop"
        >
          {{ bubbleText }}
        </div>
        <!-- 经验飘字 -->
        <div
          v-if="floatExpText"
          class="absolute -top-4 left-1/2 whitespace-nowrap text-xs font-extrabold text-emerald-600 z-20 pointer-events-none pet-float-up"
        >
          {{ floatExpText }}
        </div>

        <button
          type="button"
          class="relative w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl bg-gradient-to-b border-2 flex items-center justify-center p-1 cursor-pointer focus:outline-none touch-manipulation"
          :class="pet.speciesGradient || 'from-amber-50 to-emerald-50 border-emerald-100'"
          title="点我摸摸头"
          @click="onTouchPet"
        >
          <span
            v-if="pet.accessoryConfig"
            class="absolute -top-2.5 -right-2 text-lg leading-none z-10 pointer-events-none"
            :title="pet.accessoryConfig.name"
          >{{ pet.accessoryConfig.emoji }}</span>
          <img
            v-if="pet.assetUrl"
            :src="pet.assetUrl"
            :alt="pet.title"
            class="w-full h-full object-contain pointer-events-none"
            :class="animClass"
            draggable="false"
          />
          <span v-else class="text-4xl select-none pointer-events-none" :class="animClass">{{ pet.emoji }}</span>
        </button>
      </div>

      <!-- 中间信息区 -->
      <div class="flex-1 min-w-0">
        <div class="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
          <span class="font-extrabold text-emerald-900 text-sm truncate">
            {{ pet.name }} · {{ pet.title }}
          </span>
          <div class="flex items-center gap-1 shrink-0">
            <span class="text-xs font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
              Lv.{{ pet.level }}
            </span>
            <button
              type="button"
              class="btn-bounce text-[11px] font-extrabold text-amber-800 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-full"
              @click="showGallery = true"
            >
              图鉴
            </button>
          </div>
        </div>

        <!-- 平滑经验条 -->
        <div class="h-2.5 bg-emerald-100 rounded-full overflow-hidden mt-2">
          <div
            class="h-full bg-gradient-to-r from-emerald-400 to-teal-500 rounded-full transition-all duration-500 ease-out"
            :style="{ width: pet.progress + '%' }"
          ></div>
        </div>

        <div class="flex items-center justify-between mt-1.5 gap-2">
          <span class="text-[11px] font-bold text-stone-400 truncate">
            {{ pet.isMax ? '已达最高等级' : `还差 ${pet.nextExp} 经验升级` }}
          </span>
          <button
            type="button"
            class="btn-bounce text-[11px] font-extrabold px-2.5 py-1.5 min-h-[32px] rounded-xl shrink-0"
            :class="!fedToday ? 'bg-emerald-500 text-white shadow-2xs' : 'bg-stone-100 text-stone-400'"
            @click="onFeed('__free__')"
          >
            {{ !fedToday ? '🍎 每日免费喂' : '今日已喂' }}
          </button>
        </div>

        <!-- 零食背包栏（有食物时单独一行展示，与每日免费喂食共存） -->
        <div v-if="foodButtons.length" class="flex flex-wrap items-center gap-1.5 mt-2">
          <span class="text-[10px] font-bold text-stone-400">🎒 零食投喂</span>
          <button
            v-for="f in foodButtons"
            :key="f.code"
            type="button"
            class="btn-bounce text-[11px] font-extrabold px-2 py-1 min-h-[28px] rounded-xl bg-amber-50 border border-amber-300 text-amber-900 shadow-2xs"
            :title="`喂${f.name} (+${f.exp} EXP)`"
            @click="onFeed(f.code)"
          >
            {{ f.emoji }}×{{ f.count }}
          </button>
        </div>
      </div>
    </div>

    <!-- 底部状态栏 -->
    <div class="flex items-center justify-between gap-2 mt-2.5 text-[11px] font-bold text-stone-400">
      <span class="truncate">{{ pet.desc }}</span>
      <span class="flex items-center gap-1.5 shrink-0">
        <span>心情 {{ pet.mood }}</span>
        <span
          v-if="pet.moodBonus"
          class="bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded-md text-[10px] font-extrabold"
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
import { ref, computed, onBeforeUnmount } from 'vue'
import './petAnimations.css'
import EvolutionGalleryModal from './EvolutionGalleryModal.vue'
import { store, petState, feedPet, petTouchHead, todayStr } from '../../store/app.js'
import { PET_TOUCH_QUOTES, PET_FOOD_DEFS } from '../../utils/petEngine.js'
import { showToast } from '../../store/ui.js'
import { playClickSfx, playCorrectSound } from '../../utils/audio.js'

const pet = petState
const showGallery = ref(false)
const animClass = ref('pet-idle-float')
const bubbleText = ref('')
const floatExpText = ref('')
let bubbleTimer = null
let animTimer = null
let floatTimer = null

const fedToday = computed(() => store.profile?.pet?.lastFedDate === todayStr())
const availFood = computed(() => PET_FOOD_DEFS.find((f) => (pet.value.inventory?.[f.code] || 0) > 0))
const canFeed = computed(() => !!availFood.value || !fedToday.value)

const feedBtnText = computed(() => {
  if (availFood.value) {
    const cnt = pet.value.inventory[availFood.value.code]
    return `${availFood.value.emoji} 喂${availFood.value.name.slice(2)} (×${cnt})`
  }
  if (!fedToday.value) return '🍎 每日喂食'
  return '今日已喂'
})

function triggerAnim(cls, ms = 560) {
  animClass.value = cls
  clearTimeout(animTimer)
  animTimer = setTimeout(() => {
    animClass.value = 'pet-idle-float'
  }, ms)
}

function showBubble(msg) {
  bubbleText.value = msg
  clearTimeout(bubbleTimer)
  bubbleTimer = setTimeout(() => {
    bubbleText.value = ''
  }, 2000)
}

function showFloatExp(msg) {
  floatExpText.value = msg
  clearTimeout(floatTimer)
  floatTimer = setTimeout(() => {
    floatExpText.value = ''
  }, 1150)
}

function onTouchPet() {
  playClickSfx()
  triggerAnim('pet-wiggle', 420)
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

onBeforeUnmount(() => {
  clearTimeout(bubbleTimer)
  clearTimeout(animTimer)
  clearTimeout(floatTimer)
})

function onFeed(foodCode = null) {
  const res = feedPet(foodCode === '__free__' ? null : foodCode)
  if (!res.ok) {
    showToast(res.reason || '今天已经喂过啦')
    return
  }
  playCorrectSound()
  triggerAnim('pet-bounce', 560)
  showFloatExp(`+${res.expGained} EXP${res.moodBonus ? ' (×1.2)' : ''}`)
  showBubble(res.mode === 'food' ? `真好吃！${res.food.name}` : '吃饱啦，充满能量！')
}
</script>
