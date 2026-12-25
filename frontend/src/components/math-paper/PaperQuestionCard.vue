<template>
      <!-- 单题卡片 -->
      <div class="bg-white border-4 border-indigo-200 rounded-3xl p-4 sm:p-6 shadow-sm space-y-5">
        <div
          :class="
            currentQ.visual && currentQ.interaction.kind === 'slots'
              ? 'space-y-4 lg:space-y-0 lg:grid lg:grid-cols-12 lg:gap-5 lg:items-start'
              : 'space-y-4 sm:space-y-5'
          "
        >
          <div :class="currentQ.visual && currentQ.interaction.kind === 'slots' ? 'space-y-4 lg:col-span-7 min-w-0' : 'space-y-4 sm:space-y-5 min-w-0'">
            <!-- 题干与小喇叭朗读 -->
            <div class="flex items-start gap-2.5 sm:gap-3">
              <button
                type="button"
                class="btn-bounce w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-indigo-100 border-2 border-indigo-200 flex items-center justify-center text-xl sm:text-2xl shrink-0"
                title="点击朗读题目"
                @click="emit('read')"
              >
                🔊
              </button>
              <div class="flex-1 min-w-0">
                <div class="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] font-extrabold text-indigo-500">
                  <span>第 {{ currentIndex + 1 }} / {{ questions.length }} 题</span>
                  <span class="bg-indigo-50 px-2 py-0.5 rounded-full">第{{ currentQ.unit }}单元</span>
                  <span
                    v-if="currentQ.difficulty"
                    class="px-2 py-0.5 rounded-full"
                    :class="difficultyBadgeClass(currentQ.difficulty)"
                  >
                    {{ difficultyLabel(currentQ.difficulty) }}
                  </span>
                  <span v-if="currentQ.section" class="text-stone-400">{{ currentQ.section }}</span>
                </div>
                <h4 class="text-base xs:text-lg sm:text-xl font-extrabold text-stone-800 mt-1 break-words">
                  <RubyText v-if="showRuby" :text="currentQ.title" />
                  <span v-else>{{ currentQ.title }}</span>
                </h4>
              </div>
            </div>

            <!-- 参数化图形展示区 -->
            <div
              v-if="currentQ.visual"
              class="bg-[#FAF6ED] border-2 border-amber-100 rounded-2xl p-2.5 sm:p-4 max-h-[34dvh] sm:max-h-none flex justify-center items-center overflow-hidden [&>svg]:max-h-[30dvh] sm:[&>svg]:max-h-none [&>svg]:w-auto [&>svg]:max-w-full"
            >
              <component
                v-if="parametricVisualComponents[currentQ.visual.component]"
                :is="parametricVisualComponents[currentQ.visual.component]"
                :props-data="currentQ.visual.props"
              />
              <component
                v-else-if="legacyVisualComponents[currentQ.visual.component]"
                :is="legacyVisualComponents[currentQ.visual.component]"
                v-bind="currentQ.visual.props"
                :slot-values="currentQ.visual.component === 'NumberBondSVG' ? getCurrentSlots() : undefined"
              />
              <SceneVisuals
                v-else
                :component="currentQ.visual.component"
                :props-data="currentQ.visual.props"
              />
            </div>
          </div>

          <!-- 1. 槽位填空 -->
          <div
            v-if="currentQ.interaction.kind === 'slots'"
            :class="currentQ.visual ? 'space-y-3 sm:space-y-4 lg:col-span-5 min-w-0' : 'space-y-3 sm:space-y-4 min-w-0'"
          >
            <div v-if="isFractionLayout" class="flex items-center justify-center gap-3">
              <div class="flex flex-col items-center gap-1">
                <span v-if="currentQ.interaction.slotLabels?.[0]" class="text-[11px] font-bold text-stone-500">
                  {{ currentQ.interaction.slotLabels[0] }}
                </span>
                <button
                  type="button"
                  class="btn-bounce min-w-[60px] xs:min-w-[76px] h-12 xs:h-14 px-3 rounded-2xl border-3 text-xl xs:text-2xl font-extrabold transition tabular-nums"
                  :class="slotBtnClass(0)"
                  @click="emit('update:activeSlotIdx', 0)"
                >
                  {{ getCurrentSlots()[0] || '?' }}
                </button>
                <div class="w-16 xs:w-20 h-1 bg-stone-700 rounded-full my-0.5"></div>
                <button
                  type="button"
                  class="btn-bounce min-w-[60px] xs:min-w-[76px] h-12 xs:h-14 px-3 rounded-2xl border-3 text-xl xs:text-2xl font-extrabold transition tabular-nums"
                  :class="slotBtnClass(1)"
                  @click="emit('update:activeSlotIdx', 1)"
                >
                  {{ getCurrentSlots()[1] || '?' }}
                </button>
                <span v-if="currentQ.interaction.slotLabels?.[1]" class="text-[11px] font-bold text-stone-500">
                  {{ currentQ.interaction.slotLabels[1] }}
                </span>
              </div>
              <span v-if="currentQ.interaction.unitSuffix" class="text-base sm:text-lg font-extrabold text-stone-500">
                （{{ currentQ.interaction.unitSuffix }}）
              </span>
            </div>
            <div v-else class="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5">
              <template v-for="(slot, sIdx) in currentQ.interaction.slots" :key="slot.id">
                <span v-if="slot.fixedValue !== undefined" class="text-xl xs:text-2xl sm:text-3xl font-extrabold text-stone-700 px-1">
                  {{ slot.fixedValue }}
                </span>
                <div v-else class="flex flex-col items-center gap-1">
                  <span v-if="currentQ.interaction.slotLabels?.[sIdx]" class="text-[11px] font-bold text-stone-500">
                    {{ currentQ.interaction.slotLabels[sIdx] }}
                  </span>
                  <button
                    type="button"
                    class="btn-bounce min-w-[48px] xs:min-w-[60px] h-12 xs:h-14 px-2.5 xs:px-3 rounded-2xl border-3 text-xl xs:text-2xl font-extrabold transition tabular-nums"
                    :class="slotBtnClass(sIdx)"
                    @click="emit('update:activeSlotIdx', sIdx)"
                  >
                    {{ getCurrentSlots()[sIdx] || (slot.placeholder || '?') }}
                  </button>
                </div>
              </template>
              <span v-if="currentQ.interaction.unitSuffix" class="text-base sm:text-lg font-extrabold text-stone-500">
                （{{ currentQ.interaction.unitSuffix }}）
              </span>
            </div>

            <MathKeypad
              :keyboard-type="currentQ.interaction.keyboardType || 'digits'"
              @input="emit('keypad-input', $event)"
              @backspace="emit('keypad-backspace')"
              @clear="emit('keypad-clear')"
              @next-slot="emit('focus-next-slot')"
            />
          </div>

          <!-- 2. 大圆角选择题 -->
          <div v-else-if="currentQ.interaction.kind === 'choice'" class="grid grid-cols-1 xs:grid-cols-2 gap-2.5 sm:gap-3 max-w-md lg:max-w-none w-full mx-auto">
            <button
              v-for="opt in currentQ.interaction.options"
              :key="opt.value"
              type="button"
              class="btn-bounce min-h-[64px] px-4 py-3 rounded-2xl border-3 text-xl font-extrabold transition"
              :class="
                answers[currentQ.id] === opt.value
                  ? 'bg-indigo-500 border-indigo-600 text-white shadow-sm scale-[1.02]'
                  : 'bg-stone-50 border-stone-200 text-stone-800 hover:border-indigo-300'
              "
              @click="emit('set-answer', opt.value)"
            >
              {{ opt.label }}
            </button>
          </div>

          <!-- 3. 点击配对连线题 -->
          <MatchPairsBoard
            v-else-if="currentQ.interaction.kind === 'match_pairs'"
            :left-items="currentQ.interaction.leftItems"
            :right-items="currentQ.interaction.rightItems"
            :model-value="Array.isArray(answers[currentQ.id]) ? answers[currentQ.id] : []"
            @update:model-value="emit('set-answer', $event)"
          />

          <!-- 4. 画一画 -->
          <div v-else-if="currentQ.interaction.kind === 'draw_count'" class="space-y-4 max-w-md lg:max-w-none w-full mx-auto text-center">
            <div class="bg-emerald-50/70 border-2 border-emerald-200 rounded-2xl p-4 min-h-[84px] flex items-center justify-center flex-wrap gap-2">
              <svg v-for="i in drawCurrentCount" :key="i" viewBox="0 0 40 40" class="w-10 h-10 animate-pop">
                <use :href="`#mp-icon-${currentQ.interaction.shape}`" />
              </svg>
              <span v-if="drawCurrentCount === 0" class="text-xs font-bold text-stone-400">还没有画，点下面「添一个」</span>
            </div>
            <div class="flex items-center justify-center gap-4">
              <button type="button" class="btn-bounce h-14 px-6 rounded-2xl bg-white border-2 border-stone-300 text-base font-extrabold text-stone-700" @click="emit('update-draw-count', -1)">
                − 减一个
              </button>
              <span class="text-2xl font-extrabold text-emerald-800 tabular-nums min-w-[40px]">{{ drawCurrentCount }}</span>
              <button type="button" class="btn-bounce h-14 px-6 rounded-2xl bg-emerald-500 text-white text-base font-extrabold shadow-xs" @click="emit('update-draw-count', 1)">
                ＋ 添一个
              </button>
            </div>
          </div>

          <!-- 5. 涂一涂 / 圈一圈 -->
          <div v-else-if="currentQ.interaction.kind === 'paint_ordinal'" class="space-y-3 max-w-md lg:max-w-none w-full mx-auto text-center">
            <div class="flex items-center justify-center gap-3 flex-wrap bg-amber-50/60 border-2 border-amber-200 rounded-2xl p-4">
              <button
                v-for="idx in currentQ.interaction.count"
                :key="idx"
                type="button"
                class="btn-bounce w-14 h-14 rounded-2xl border-3 flex items-center justify-center transition"
                :class="
                  String(answers[currentQ.id]) === String(idx - 1)
                    ? 'bg-amber-300 border-amber-500 scale-110 shadow-sm'
                    : 'bg-white border-stone-200 opacity-50 hover:opacity-80'
                "
                @click="emit('set-answer', String(idx - 1))"
              >
                <svg viewBox="0 0 40 40" class="w-10 h-10">
                  <use :href="`#mp-icon-${currentQ.interaction.asset || 'star'}`" />
                </svg>
              </button>
            </div>
            <div class="flex justify-between text-[11px] font-bold text-stone-400 px-2">
              <span>← 左边</span>
              <span class="text-stone-500">从{{ currentQ.interaction.direction === 'left' ? '左' : '右' }}边数，点选那一颗</span>
              <span>右边 →</span>
            </div>
          </div>

          <!-- 6. 计数器拨珠 -->
          <div v-else-if="currentQ.interaction.kind === 'counter_build'" class="max-w-md lg:max-w-none w-full mx-auto">
            <CounterSVG
              :tens="getCounterVal()[0]"
              :ones="getCounterVal()[1]"
              :interactive="true"
              @update:tens="emit('set-counter-val', $event, getCounterVal()[1])"
              @update:ones="emit('set-counter-val', getCounterVal()[0], $event)"
            />
          </div>
        </div>

        <!-- 难点突破锦囊 -->
        <div v-if="currentQ.methodTip" class="max-w-md lg:max-w-none w-full mx-auto">
          <button
            type="button"
            class="btn-bounce w-full px-4 py-2.5 rounded-2xl bg-amber-50 border-2 border-amber-200 text-xs font-extrabold text-amber-800"
            @click="emit('update:showMethodTip', !showMethodTip)"
          >
            {{ showMethodTip ? '💡 收起思路锦囊' : '💡 难点突破（看思路）' }}
          </button>
          <div v-if="showMethodTip" class="mt-2 px-4 py-3 rounded-2xl bg-amber-50/70 border-2 border-amber-100 text-xs font-bold text-amber-900 leading-relaxed">
            {{ currentQ.methodTip }}
          </div>
        </div>

        <!-- 上一题 / 下一题 -->
        <div class="flex items-center justify-between gap-3 pt-2 border-t border-stone-100">
          <button
            type="button"
            class="btn-bounce px-5 h-12 rounded-2xl bg-stone-100 text-stone-700 font-extrabold text-sm disabled:opacity-40"
            :disabled="currentIndex === 0"
            @click="emit('go', currentIndex - 1)"
          >
            ← 上一题
          </button>
          <button
            v-if="currentIndex < questions.length - 1"
            type="button"
            class="btn-bounce px-6 h-12 rounded-2xl bg-indigo-500 text-white font-extrabold text-sm shadow-xs"
            @click="emit('go', currentIndex + 1)"
          >
            下一题 →
          </button>
          <button
            v-else
            type="button"
            class="btn-bounce px-6 h-12 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm shadow-xs"
            @click="emit('submit')"
          >
            完成并交卷 🎉
          </button>
        </div>
      </div>
</template>

<script setup>
import RubyText from './RubyText.vue'
import CounterSVG from './CounterSVG.vue'
import SceneVisuals from './SceneVisuals.vue'
import { parametricVisualComponents, legacyVisualComponents } from './visualRegistry.js'
import MathKeypad from './MathKeypad.vue'
import MatchPairsBoard from './MatchPairsBoard.vue'

defineProps({
  currentQ: { type: Object, required: true },
  currentIndex: { type: Number, default: 0 },
  total: { type: Number, default: 0 },
  showRuby: { type: Boolean, default: false },
  answers: { type: Object, default: () => ({}) },
  activeSlotIdx: { type: Number, default: 0 },
  showMethodTip: { type: Boolean, default: false },
  isFractionLayout: { type: Boolean, default: false },
  drawCurrentCount: { type: Number, default: 0 },
  getCurrentSlots: { type: Function, required: true },
  getCounterVal: { type: Function, required: true },
  slotBtnClass: { type: Function, required: true },
  difficultyLabel: { type: Function, required: true },
  difficultyBadgeClass: { type: Function, required: true },
})
const emit = defineEmits(['update:activeSlotIdx', 'update:showMethodTip', 'read', 'keypad-input', 'keypad-backspace', 'keypad-clear', 'focus-next-slot', 'set-answer', 'update-draw-count', 'set-counter-val', 'go', 'submit'])
</script>
