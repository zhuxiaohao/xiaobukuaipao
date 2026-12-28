<template>
  <div class="space-y-4">
    <div class="bg-gradient-to-r from-indigo-50 via-sky-50 to-amber-50 border-3 border-indigo-200 rounded-3xl p-4 sm:p-5 space-y-3">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div class="text-xs font-extrabold text-indigo-600">人教版小学数学 · 跟随顶部当前学期 · 平板触控专属</div>
          <h3 class="text-lg sm:text-xl font-extrabold text-indigo-950 mt-0.5">📝 交互试卷 · {{ currentTermLabel }}</h3>
          <p class="text-xs font-bold text-stone-500 mt-1">
            {{ isEngineTerm ? '按人教版真实单元参数化出题 · 难度梯队 · 分步解析 · 内置大按键键盘支持小数与负数' : '参数化精确图形 · 自动拼音标注 · 点击小喇叭读题 · 内置大按键键盘不遮挡' }}
          </p>
        </div>
        <div class="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] px-3.5 py-2 rounded-2xl bg-indigo-500 text-white text-xs sm:text-sm font-extrabold shadow-xs"
            @click="emit('open-builder')"
          >
            🎛️ 自定义组卷
          </button>
          <button
            v-if="selectedTerm.startsWith('g1_') || selectedTerm.startsWith('g2_')"
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] px-3 py-2 rounded-xl text-xs font-extrabold border-2"
            :class="showRuby ? 'bg-indigo-500 text-white border-indigo-500' : 'bg-white text-indigo-700 border-indigo-200'"
            @click="emit('toggle-ruby')"
          >
            {{ showRuby ? '🔤 拼音开' : '🔤 拼音关' }}
          </button>
        </div>
      </div>

      <!-- 试卷分类筛选条 -->
      <ScrollPillBar
        :active-key="catalogFilter"
        fade-from-class="from-indigo-50"
        track-class="flex items-center gap-1.5 pt-1"
      >
        <button
          v-for="tab in catalogTabs"
          :key="tab.id"
          type="button"
          :data-pill-active="catalogFilter === tab.id ? 'true' : undefined"
          class="btn-bounce tablet-touch-btn min-h-[44px] shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-extrabold border-2 transition"
          :class="catalogFilter === tab.id ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-stone-600 border-stone-200 hover:border-indigo-300'"
          @click="emit('update:catalogFilter', tab.id)"
        >
          {{ tab.label }}
        </button>
      </ScrollPillBar>

      <!-- 单元专项题量档位（仅参数化引擎学期生效） -->
      <div v-if="isEngineTerm" class="flex flex-wrap items-center gap-2 pt-1 border-t border-indigo-100">
        <span class="text-[11px] font-extrabold text-indigo-700">单元题量：</span>
        <button
          v-for="p in paperSizePresets"
          :key="p.id"
          type="button"
          class="btn-bounce px-3 py-1 rounded-xl text-[11px] font-extrabold border-2 transition touch-hit-expand"
          :class="paperSizePreset === p.id ? 'bg-amber-400 text-amber-950 border-amber-500' : 'bg-white text-stone-500 border-stone-200 hover:border-amber-300'"
          @click="emit('update:paperSizePreset', p.id)"
        >
          {{ p.label }}
        </button>
        <span class="text-[10px] font-bold text-stone-400">期中 16 题 · 期末 24 题自动组卷</span>
      </div>
    </div>

    <!-- 阶梯标准套卷库（16+ 套 + 远程真题精选） -->
    <div class="space-y-2.5">
      <div class="flex items-center justify-between px-1 gap-2 flex-wrap">
        <h4 class="font-extrabold text-stone-700 text-sm">{{ currentTermLabel }} · 标准套卷库（{{ filteredCatalog.length }} 套）</h4>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[44px] px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-extrabold"
          @click="emit('open-mistakes')"
        >
          👾 错题本（{{ paperMistakeCount }}）
        </button>
      </div>
      <div v-if="!filteredCatalog.length" class="bg-white border-2 border-dashed border-stone-200 rounded-3xl p-8 text-center space-y-3">
        <div class="text-4xl">{{ catalogFilter === 'remote' ? '🏛️' : catalogFilter === 'wrong' ? '🎉' : '📄' }}</div>
        <p class="text-sm font-bold text-stone-600 max-w-md mx-auto leading-relaxed">
          {{
            catalogFilter === 'remote'
              ? '当前学期暂无后台发布的真题卷，可在管理后台导入真题，或先练习本学期内置标准套卷。'
              : catalogFilter === 'wrong'
                ? '当前还没有生成专属错题卷，先做几套练习或去错题本消灭错题怪兽吧。'
                : '当前分类下暂无试卷。'
          }}
        </p>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[44px] px-5 py-2 rounded-2xl bg-indigo-500 text-white text-xs sm:text-sm font-extrabold"
          @click="emit('update:catalogFilter', 'all')"
        >
          查看全部套卷
        </button>
      </div>
      <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        <div
          v-for="item in filteredCatalog"
          :key="item.id"
          class="bg-white border-2 rounded-3xl p-4 flex flex-col justify-between gap-3 shadow-2xs transition"
          :class="item.isRemote ? 'border-amber-300 bg-amber-50/30' : 'border-stone-200 hover:border-indigo-300'"
        >
          <div class="space-y-2">
            <div class="flex items-start justify-between gap-2">
              <div class="flex items-center gap-2 min-w-0">
                <span class="text-2xl shrink-0">{{ item.icon || '📄' }}</span>
                <div class="flex flex-wrap items-center gap-1">
                  <span v-if="item.isRemote" class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                    🏛️ 真题精选
                  </span>
                  <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full" :class="tierBadgeClass(item.tier)">
                    {{ item.tier === 'C' ? 'C 卷·冲刺' : item.tier === 'B' ? 'B 卷·培优' : 'A 卷·基础' }}
                  </span>
                  <span v-if="paperRecOf(item.id).perfect" class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                    💯 满分印章
                  </span>
                </div>
              </div>
              <span v-if="paperRecOf(item.id).attempts" class="text-xs font-extrabold text-amber-600 shrink-0 tabular-nums">
                🏆 {{ paperRecOf(item.id).bestScore }} 分
              </span>
            </div>
            <div>
              <h5 class="font-extrabold text-stone-800 text-sm sm:text-base leading-snug">{{ item.title }}</h5>
              <p class="text-[11px] font-bold text-stone-500 mt-1 leading-relaxed">{{ item.subtitle }}</p>
            </div>
            <div v-if="paperRecOf(item.id).attempts" class="text-[11px] font-bold text-emerald-700">
              {{ '⭐'.repeat(paperRecOf(item.id).bestStars) }}{{ '☆'.repeat(3 - paperRecOf(item.id).bestStars) }} · 已考 {{ paperRecOf(item.id).attempts }} 次
            </div>
          </div>
          <div class="flex items-center gap-2 pt-1">
            <button
              type="button"
              class="btn-bounce tablet-touch-btn flex-1 min-h-[44px] px-3 py-2 rounded-2xl bg-indigo-500 text-white text-xs sm:text-sm font-extrabold"
              @click="emit('start-catalog', item)"
            >
              ✍️ 开始作答
            </button>
            <button
              type="button"
              class="btn-bounce tablet-touch-btn min-h-[44px] px-3 py-2 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-extrabold shrink-0"
              @click="emit('print-catalog', item)"
            >
              🖨️ 打印 A4 卷
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 综合模拟卷 + 我的错题本 -->
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <button
        v-for="m in activeModes"
        :key="m.id"
        type="button"
        class="btn-bounce text-left bg-white border-3 border-amber-300 rounded-3xl p-4 shadow-sm hover:border-amber-400 flex items-center gap-3"
        @click="emit('start-paper', m.id)"
      >
        <div class="w-12 h-12 rounded-2xl bg-amber-50 border-2 border-amber-200 flex items-center justify-center text-2xl shrink-0">
          {{ m.icon }}
        </div>
        <div class="flex-1 min-w-0">
          <div class="flex items-center justify-between gap-1">
            <span class="font-extrabold text-amber-950 text-sm sm:text-base truncate">{{ m.title }}</span>
            <span v-if="masteryOf(m.id).attempts" class="text-[11px] font-extrabold text-amber-600 shrink-0">
              {{ '⭐'.repeat(masteryOf(m.id).bestStars || 0) || '已练' }}
            </span>
          </div>
          <div class="text-[11px] font-bold text-stone-500 mt-0.5 truncate">{{ m.desc }}</div>
          <div v-if="masteryOf(m.id).attempts" class="text-[10px] font-bold text-emerald-600 mt-0.5">
            最高 {{ masteryOf(m.id).bestPct }}% · 已练 {{ masteryOf(m.id).attempts }} 次
          </div>
        </div>
      </button>

      <button
        type="button"
        class="btn-bounce text-left bg-white border-3 border-rose-200 rounded-3xl p-4 shadow-sm hover:border-rose-300 flex items-center gap-3"
        @click="emit('open-mistakes')"
      >
        <div class="w-12 h-12 rounded-2xl bg-rose-50 border-2 border-rose-200 flex items-center justify-center text-2xl shrink-0">
          👾
        </div>
        <div class="flex-1 min-w-0">
          <div class="font-extrabold text-rose-900 text-sm sm:text-base">我的错题本</div>
          <div class="text-[11px] font-bold text-stone-500 mt-0.5">
            {{ paperMistakeCount > 0 ? `共有 ${paperMistakeCount} 道错题待消灭` : '暂无错题，保持很棒！' }}
          </div>
        </div>
      </button>
    </div>

    <!-- 单元专项练习 -->
    <div class="space-y-2">
      <h4 class="font-extrabold text-stone-700 text-sm px-1">{{ currentTermLabel }} · 按单元专项练习</h4>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <button
          v-for="u in activeUnits"
          :key="u.id"
          type="button"
          class="btn-bounce text-left bg-white border-2 border-stone-200 hover:border-indigo-300 rounded-2xl p-3.5 shadow-2xs flex flex-col justify-between gap-2"
          @click="emit('start-paper', u.id)"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              <span class="text-2xl shrink-0">{{ u.icon }}</span>
              <div class="min-w-0">
                <div class="text-[10px] font-extrabold text-stone-400">第 {{ u.unit }} 单元</div>
                <div class="text-sm font-extrabold text-stone-800 truncate">{{ u.title }}</div>
              </div>
            </div>
            <span v-if="masteryOf(u.id).bestStars" class="text-xs shrink-0">
              {{ '⭐'.repeat(masteryOf(u.id).bestStars) }}
            </span>
          </div>
          <div class="text-[11px] font-bold text-stone-500 leading-snug">{{ u.desc }}</div>
          <div class="h-1.5 bg-stone-100 rounded-full overflow-hidden">
            <div
              class="h-full bg-emerald-400 rounded-full transition-[width] duration-300 ease-out"
              :style="{ width: (masteryOf(u.id).bestPct || 0) + '%' }"
            ></div>
          </div>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import ScrollPillBar from '../common/ScrollPillBar.vue'
import { getPaperRecord } from '../../utils/papers/paperHistory.js'
import { store } from '../../store/app.js'

const props = defineProps({
  selectedTerm: { type: String, required: true },
  currentTermLabel: { type: String, required: true },
  isEngineTerm: { type: Boolean, default: false },
  showRuby: { type: Boolean, default: false },
  catalogFilter: { type: String, default: 'all' },
  catalogTabs: { type: Array, required: true },
  paperSizePreset: { type: String, default: 'standard' },
  paperSizePresets: { type: Array, required: true },
  filteredCatalog: { type: Array, default: () => [] },
  paperMistakeCount: { type: Number, default: 0 },
  activeModes: { type: Array, default: () => [] },
  activeUnits: { type: Array, default: () => [] },
})

const emit = defineEmits([
  'open-builder',
  'toggle-ruby',
  'update:catalogFilter',
  'update:paperSizePreset',
  'open-mistakes',
  'start-catalog',
  'print-catalog',
  'start-paper',
])

function paperRecOf(paperId) {
  return getPaperRecord(store.profile, paperId)
}

function tierBadgeClass(tier) {
  if (tier === 'C') return 'bg-rose-50 text-rose-700 border border-rose-200'
  if (tier === 'B') return 'bg-amber-50 text-amber-700 border border-amber-200'
  return 'bg-emerald-50 text-emerald-700 border border-emerald-200'
}

function masteryKey(modeId) {
  return `${props.selectedTerm}::${modeId}`
}

function masteryOf(modeId) {
  const m = store.profile?.mathPaperMastery || {}
  const scoped = m[masteryKey(modeId)]
  if (scoped) return scoped
  if (props.selectedTerm === 'g1_s1' && m[modeId]) return m[modeId]
  return { bestPct: 0, bestStars: 0, attempts: 0 }
}
</script>
