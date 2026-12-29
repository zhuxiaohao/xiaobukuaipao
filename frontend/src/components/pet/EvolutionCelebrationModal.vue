<template>
  <Transition name="modal-fade">
  <div
    v-if="stageConfig"
    role="dialog"
    aria-modal="true"
    aria-label="萌宠进化庆典"
    class="fixed inset-0 bg-black/60 backdrop-blur-xs z-[100] flex items-center justify-center p-3 sm:p-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
  >
    <div class="xb-modal-panel bg-gradient-to-b from-amber-50 via-white to-emerald-50 border-2 border-amber-300 rounded-3xl max-w-sm w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-6 text-center shadow-2xl space-y-4 relative">
      <div class="text-xs font-extrabold text-amber-700 bg-amber-100 inline-block px-3 py-1 rounded-full border border-amber-300">
        ✨ 进化庆典 · 阶段 {{ stageConfig.stage }}
      </div>

      <!-- 旋转金色光环 + 弹入新形态小步龙 -->
      <div class="relative w-44 h-44 mx-auto flex items-center justify-center">
        <div
          class="absolute inset-0 rounded-full pet-halo-spin opacity-60"
          style="background: conic-gradient(from 0deg, #FDE68A, transparent 25%, #FCD34D 50%, transparent 75%, #FDE68A);"
        ></div>
        <img
          v-if="!imgFailed"
          :src="stageConfig.assetUrl"
          :alt="stageConfig.title"
          class="relative z-10 w-36 h-36 object-contain pet-pop-in drop-shadow-md"
          @error="onImgError"
        />
        <span v-else class="relative z-10 text-7xl pet-pop-in">{{ stageConfig.emoji }}</span>
      </div>

      <div>
        <h3 class="text-2xl font-extrabold text-emerald-900">
          进化成「{{ stageConfig.title }}」！
        </h3>
        <div class="text-xs font-extrabold text-amber-700 mt-1">{{ stageConfig.tagline }} · {{ stageConfig.periodLabel || activeSpeciesName }}</div>
        <p class="text-sm font-bold text-stone-500 mt-2">{{ stageConfig.quote || stageConfig.description }}</p>
      </div>

      <button
        type="button"
        class="btn-bounce w-full h-14 rounded-2xl bg-gradient-to-r from-amber-400 to-emerald-500 text-white font-extrabold text-lg shadow-md"
        @click="onClose"
      >
        开心收下！🎉
      </button>
    </div>
  </div>
  </Transition>
</template>

<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import './petAnimations.css'
import { store, petState, clearPetEvolutionCelebration } from '../../store/app.js'
import { getStageConfig, getSpeciesConfig, getPetAssetUrl } from '../../utils/petEngine.js'
import { launchConfetti } from '../../store/ui.js'
import { speak, stopSpeaking, playCelebrateSound } from '../../utils/audio.js'
import { useDialogA11y } from '../../composables/useDialogA11y.js'

const imgFailed = ref(false)
const activeSpeciesId = computed(() => petState.value?.activeSpecies || 'dino')
const activeSpeciesName = computed(() => getSpeciesConfig(activeSpeciesId.value).name)
const stageConfig = computed(() =>
  store.petEvolutionStage ? getStageConfig(store.petEvolutionStage, activeSpeciesId.value) : null,
)

function onImgError(e) {
  const img = e.target
  if (!img.dataset.fallbackStage1) {
    img.dataset.fallbackStage1 = '1'
    img.src = getPetAssetUrl(activeSpeciesId.value, 1)
  } else {
    imgFailed.value = true
  }
}

watch(stageConfig, (cfg) => {
  if (!cfg) return
  imgFailed.value = false
  playCelebrateSound()
  launchConfetti()
  speak(`太棒啦！你的${activeSpeciesName.value}进化成${cfg.title}啦！`, 'zh-CN', 0.9)
})

function onClose() {
  stopSpeaking()
  clearPetEvolutionCelebration()
}
onBeforeUnmount(() => stopSpeaking())
useDialogA11y(computed(() => Boolean(stageConfig.value)), onClose)
</script>
