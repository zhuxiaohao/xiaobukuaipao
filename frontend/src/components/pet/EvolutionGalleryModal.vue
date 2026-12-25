<template>
  <div
    v-if="visible"
    class="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
    @click.self="$emit('close')"
  >
    <div class="bg-[#FAF6ED] border-4 border-emerald-200 rounded-3xl max-w-4xl w-full max-h-[88dvh] overflow-y-auto p-4 sm:p-6 shadow-2xl space-y-4">
      <div class="flex items-center justify-between gap-2">
        <div class="min-w-0">
          <h3 class="text-xl font-extrabold text-emerald-950">🦕 小步龙 · 成长进化图鉴</h3>
          <p class="text-xs font-bold text-stone-500 mt-0.5">
            伴学成长，见证蜕变！当前 Lv.{{ pet.level }} · 已解锁 {{ pet.unlockedStages.length }} / 5 阶段
          </p>
        </div>
        <button
          type="button"
          class="btn-bounce w-11 h-11 rounded-2xl bg-white border-2 border-stone-200 text-stone-600 font-extrabold text-lg shrink-0"
          @click="$emit('close')"
        >
          ✕
        </button>
      </div>

      <!-- 5 阶段卡片：横屏 5 列 / 平板竖屏 2~3 列 -->
      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
        <div
          v-for="s in PET_STAGE_CONFIGS"
          :key="s.stage"
          class="rounded-3xl p-3 text-center flex flex-col justify-between gap-2 border-3 transition relative"
          :class="cardCls(s.stage)"
        >
          <span
            v-if="pet.stage === s.stage"
            class="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-emerald-500 text-white text-[10px] font-extrabold px-2.5 py-0.5 rounded-full whitespace-nowrap shadow-xs"
          >
            当前形态
          </span>

          <div class="text-[10px] font-extrabold px-2 py-0.5 rounded-full mx-auto" :class="isUnlocked(s.stage) ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-500'">
            阶段 {{ s.stage }} · Lv.{{ s.minLevel }}{{ s.maxLevel >= 999 ? '+' : `-${s.maxLevel}` }}
          </div>

          <div class="w-24 h-24 mx-auto flex items-center justify-center">
            <img
              :src="s.assetUrl"
              :alt="isUnlocked(s.stage) ? s.title : '未解锁形态'"
              class="w-full h-full object-contain select-none pointer-events-none"
              :class="isUnlocked(s.stage) ? 'pet-idle-float' : 'pet-silhouette'"
              draggable="false"
            />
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
        </div>
      </div>

      <!-- 食物背包 -->
      <div class="bg-white border-2 border-amber-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2">
        <span class="text-xs font-extrabold text-amber-900">🎒 食物背包（学习自动掉落）</span>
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
</template>

<script setup>
import './petAnimations.css'
import { PET_STAGE_CONFIGS, PET_FOOD_DEFS } from '../../utils/petEngine.js'

const props = defineProps({
  visible: { type: Boolean, default: false },
  pet: { type: Object, required: true },
})
defineEmits(['close'])

function isUnlocked(stageId) {
  return (props.pet?.unlockedStages || [1]).includes(stageId)
}

function cardCls(stageId) {
  if (props.pet?.stage === stageId) return 'bg-white border-emerald-400 shadow-md'
  if (isUnlocked(stageId)) return 'bg-white border-amber-200'
  return 'bg-stone-100/80 border-stone-200'
}
</script>
