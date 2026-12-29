<template>
  <Transition name="modal-fade">
  <div
    v-if="visible"
    role="dialog"
    aria-modal="true"
    aria-label="萌宠图鉴与成长进化"
    class="fixed inset-0 bg-black/50 backdrop-blur-xs z-[80] flex items-center justify-center p-3 sm:p-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
    @click.self="$emit('close')"
  >
    <div class="xb-modal-panel bg-[var(--xb-bg)] border-2 border-emerald-200 rounded-3xl max-w-4xl w-full max-h-[88dvh] overflow-y-auto p-4 sm:p-6 shadow-2xl space-y-4">
      <div class="flex items-center justify-between gap-2">
        <div class="min-w-0">
          <h3 class="text-xl font-extrabold text-emerald-950">{{ currentSpecies.emoji }} 萌宠图鉴与成长进化</h3>
          <p class="text-xs font-bold text-stone-500 mt-0.5">
            已领养 {{ pet.unlockedSpecies?.length || 1 }} / {{ PET_SPECIES_CATALOG.length }} 种伙伴 · {{ currentSpecies.bonusLabel }}
          </p>
        </div>
        <button
          type="button"
          aria-label="关闭"
          class="btn-bounce tablet-touch-btn w-11 h-11 rounded-2xl bg-white border-2 border-stone-200 text-stone-600 font-extrabold text-lg shrink-0"
          @click="$emit('close')"
        >
          ✕
        </button>
      </div>

      <!-- 4 大物种迷你头像切换 Tab -->
      <ScrollPillBar
        :active-key="viewingId"
        fade-from-class="from-[#FAF6ED]"
        track-class="flex items-center gap-2 pb-0.5"
      >
        <button
          v-for="sp in PET_SPECIES_CATALOG"
          :key="sp.id"
          type="button"
          :data-pill-active="viewingId === sp.id ? 'true' : undefined"
          class="btn-bounce tablet-touch-btn shrink-0 px-3 py-1.5 rounded-full text-xs sm:text-sm font-extrabold border-2 flex items-center gap-2 transition whitespace-nowrap"
          :class="tabClass(sp.id)"
          @click="viewingId = sp.id"
        >
          <span class="w-7 h-7 rounded-full bg-white/90 border border-black/5 overflow-hidden flex items-center justify-center shrink-0">
            <img
              v-if="!failedTabs[sp.id]"
              :src="getPetAssetUrl(sp.id, 1)"
              :alt="sp.name"
              class="w-6 h-6 object-contain"
              :class="isSpeciesUnlocked(sp.id) ? '' : 'grayscale opacity-60'"
              draggable="false"
              @error="onImgError($event, sp.id, () => (failedTabs[sp.id] = true))"
            />
            <span v-else class="text-base leading-none">{{ sp.emoji }}</span>
          </span>
          <span>{{ sp.name }}</span>
          <span v-if="pet.activeSpecies === sp.id" class="text-[10px] bg-white/25 px-1.5 py-0.5 rounded-full">出战中</span>
          <span v-else-if="!isSpeciesUnlocked(sp.id)" class="text-[10px]">🔒</span>
        </button>
      </ScrollPillBar>

      <!-- 物种信息 + 切换出战 -->
      <div class="rounded-2xl border-2 p-3.5 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r" :class="currentSpecies.gradient">
        <div class="min-w-0">
          <div class="text-sm font-extrabold text-stone-800">{{ currentSpecies.personality }}</div>
          <div class="text-xs font-bold text-stone-500 mt-0.5">
            {{ isSpeciesUnlocked(currentSpecies.id) ? `当前经验 ${speciesDerived.totalExp} EXP · Lv.${speciesDerived.level}` : `解锁条件：${currentSpecies.unlockHint}` }}
          </div>
        </div>
        <button
          v-if="isSpeciesUnlocked(currentSpecies.id) && pet.activeSpecies !== currentSpecies.id"
          type="button"
          class="btn-bounce tablet-touch-btn px-4 py-2 rounded-xl bg-emerald-500 text-white text-xs font-extrabold shadow-xs"
          @click="onSwitchSpecies(currentSpecies.id)"
        >
          设为出战伙伴
        </button>
        <span v-else-if="pet.activeSpecies === currentSpecies.id" class="text-xs font-extrabold bg-emerald-100 text-emerald-800 px-3 py-1.5 rounded-xl border border-emerald-200">
          当前出战中
        </span>
      </div>

      <!-- 5 阶段卡片 -->
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <button
          v-for="s in currentSpecies.stages"
          :key="`${currentSpecies.id}-${s.stage}`"
          type="button"
          class="rounded-2xl p-3 text-center flex flex-col justify-between gap-2 border-2 transition relative"
          :class="cardCls(s.stage)"
          @click="onClickStageCard(s)"
        >
          <span
            v-if="isSpeciesUnlocked(currentSpecies.id) && speciesDerived.stage === s.stage"
            class="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-emerald-500 text-white text-[10px] font-extrabold px-2.5 py-0.5 rounded-full whitespace-nowrap shadow-xs"
          >
            当前形态
          </span>

          <div class="text-[10px] font-extrabold px-2 py-0.5 rounded-full mx-auto" :class="isUnlocked(s.stage) ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-500'">
            阶段 {{ s.stage }} · Lv.{{ s.minLevel }}{{ s.maxLevel >= 999 ? '+' : `-${s.maxLevel}` }}
          </div>

          <div class="w-24 h-24 mx-auto flex items-center justify-center">
            <img
              v-if="!failedCards[`${currentSpecies.id}-${s.stage}`]"
              :src="s.assetUrl || getPetAssetUrl(currentSpecies.id, s.stage)"
              :alt="isUnlocked(s.stage) ? s.title : '未解锁形态'"
              class="w-full h-full object-contain select-none pointer-events-none"
              :class="[
                isUnlocked(s.stage) ? (bounceStage === s.stage ? 'pet-happy-hop' : (speciesDerived.stage === s.stage ? 'pet-idle-breathe' : '')) : 'grayscale opacity-45 blur-[0.5px]',
              ]"
              draggable="false"
              @error="onImgError($event, currentSpecies.id, () => (failedCards[`${currentSpecies.id}-${s.stage}`] = true))"
            />
            <span v-else class="text-5xl select-none" :class="isUnlocked(s.stage) ? (speciesDerived.stage === s.stage ? 'pet-idle-breathe' : '') : 'grayscale opacity-35'">{{ s.emoji }}</span>
          </div>

          <div>
            <div class="text-sm font-extrabold" :class="isUnlocked(s.stage) ? 'text-stone-800' : 'text-stone-400'">
              {{ isUnlocked(s.stage) ? s.title : '???' }}
            </div>
            <div
              class="inline-block text-[10px] font-extrabold px-2 py-0.5 rounded-full mt-1"
              :class="isUnlocked(s.stage) ? 'bg-amber-100 text-amber-800' : 'bg-stone-200 text-stone-500'"
            >
              {{ isUnlocked(s.stage) ? s.tagline : `Lv.${s.minLevel} 解锁` }}
            </div>
            <p class="text-[10px] font-bold text-stone-400 mt-1.5 leading-snug">
              {{ isUnlocked(s.stage) ? s.description : '继续学习和喂养就能解锁哦！' }}
            </p>
          </div>
        </button>
      </div>

      <!-- 8 种食物背包 -->
      <div class="bg-white border-2 border-amber-200 rounded-2xl p-3.5 space-y-2">
        <span class="text-xs font-extrabold text-amber-900">🎒 食物背包（学习自动掉落 · 也可在「成长宝库 → 装扮」兑换）</span>
        <div class="flex flex-wrap gap-2">
          <span
            v-for="f in PET_FOOD_DEFS"
            :key="f.code"
            class="text-xs font-extrabold px-2.5 py-1 rounded-xl border bg-amber-50 border-amber-200 text-amber-800"
          >
            {{ f.emoji }} {{ f.name }} ×{{ pet.inventory?.[f.code] || 0 }}
          </span>
        </div>
      </div>
    </div>
  </div>
  </Transition>
</template>

<script setup>
import { ref, reactive, computed, watch } from 'vue'
import { useManagedTimers } from '../../composables/useManagedTimers.js'

const { setTimeoutSafe } = useManagedTimers()
import './petAnimations.css'
import ScrollPillBar from '../common/ScrollPillBar.vue'
import {
  PET_SPECIES_CATALOG,
  PET_FOOD_DEFS,
  getSpeciesConfig,
  getSpeciesTheme,
  getPetAssetUrl,
  derivePetFromTotalExp,
} from '../../utils/petEngine.js'
import { switchPetSpecies } from '../../store/app.js'
import { launchConfetti, showToast } from '../../store/ui.js'
import { playClickSfx } from '../../utils/audio.js'
import { useDialogA11y } from '../../composables/useDialogA11y.js'

const props = defineProps({
  visible: { type: Boolean, default: false },
  pet: { type: Object, required: true },
})
const emit = defineEmits(['close'])
useDialogA11y(computed(() => props.visible), () => emit('close'))

const viewingId = ref(props.pet?.activeSpecies || 'dino')
const failedTabs = reactive({})
const failedCards = reactive({})
const bounceStage = ref(0)

watch(() => props.visible, (v) => {
  if (v) viewingId.value = props.pet?.activeSpecies || 'dino'
})

const currentSpecies = computed(() => getSpeciesConfig(viewingId.value))
const isSpeciesUnlocked = (id) => (props.pet?.unlockedSpecies || ['dino']).includes(id)
const speciesDerived = computed(() => {
  const exp = Number(props.pet?.speciesExp?.[viewingId.value] ?? (viewingId.value === props.pet?.activeSpecies ? props.pet?.totalExp : 0)) || 0
  return derivePetFromTotalExp(exp)
})

function tabClass(id) {
  const theme = getSpeciesTheme(id)
  if (viewingId.value === id) return theme.pillActiveCls + ' shadow-xs'
  if (isSpeciesUnlocked(id)) return theme.pillIdleCls
  return 'bg-stone-100 border-stone-200 text-stone-500'
}

function onImgError(e, speciesId, onFinalFail) {
  const img = e.target
  if (!img.dataset.fallbackStage1) {
    img.dataset.fallbackStage1 = '1'
    img.src = getPetAssetUrl(speciesId, 1)
  } else if (typeof onFinalFail === 'function') {
    onFinalFail()
  }
}

function isUnlocked(stageId) {
  if (!isSpeciesUnlocked(viewingId.value)) return false
  return speciesDerived.value.unlockedStages.includes(stageId)
}

function cardCls(stageId) {
  if (isSpeciesUnlocked(viewingId.value) && speciesDerived.value.stage === stageId) return 'bg-white border-emerald-400 shadow-md'
  if (isUnlocked(stageId)) return 'bg-white border-amber-200 hover:border-amber-300'
  return 'bg-stone-100/80 border-stone-200 cursor-default'
}

function onClickStageCard(s) {
  if (!isUnlocked(s.stage)) {
    showToast(`🔒 升到 Lv.${s.minLevel} 就能解锁该形态哦！`)
    return
  }
  playClickSfx()
  bounceStage.value = s.stage
  setTimeoutSafe(() => { if (bounceStage.value === s.stage) bounceStage.value = 0 }, 500)
  if (s.stage === 5) launchConfetti()
}

function onSwitchSpecies(id) {
  switchPetSpecies(id)
}
</script>
