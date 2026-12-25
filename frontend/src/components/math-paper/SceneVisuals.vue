<template>
  <!-- 一一对应比多少 / 画一画参考行 -->
  <div v-if="component === 'CompareRowSVG'" class="space-y-3 max-w-md lg:max-w-lg mx-auto">
    <div class="bg-rose-50/70 border-2 border-rose-200 rounded-2xl px-3 py-2.5 flex items-center gap-2 flex-wrap justify-center">
      <svg v-for="i in propsData.topCount" :key="'t' + i" viewBox="0 0 40 40" class="w-9 h-9">
        <use :href="`#mp-icon-${propsData.topAsset || 'apple'}`" />
      </svg>
    </div>
    <div
      v-if="propsData.mode === 'compare'"
      class="bg-sky-50/70 border-2 border-sky-200 rounded-2xl px-3 py-2.5 flex items-center gap-2 flex-wrap justify-center"
    >
      <svg v-for="i in propsData.bottomCount" :key="'b' + i" viewBox="0 0 40 40" class="w-9 h-9">
        <use :href="`#mp-icon-${propsData.bottomAsset || 'peach'}`" />
      </svg>
    </div>
  </div>

  <!-- 2D 位置网格（3×3 储物柜，上下左右观察者视角） -->
  <div v-else-if="component === 'PositionGridSVG'" class="max-w-sm lg:max-w-md mx-auto">
    <div class="grid grid-cols-3 gap-2 sm:gap-2.5 bg-amber-100/70 p-2.5 sm:p-3 rounded-3xl border-4 border-amber-300">
      <template v-for="(row, rIdx) in propsData.grid" :key="rIdx">
        <div
          v-for="(cell, cIdx) in row"
          :key="`${rIdx}-${cIdx}`"
          class="rounded-2xl border-2 py-3 px-1 text-center shadow-2xs transition"
          :class="
            propsData.highlightPos && propsData.highlightPos.r === rIdx && propsData.highlightPos.c === cIdx
              ? 'bg-amber-200 border-amber-500 ring-2 ring-amber-400/60 scale-[1.03]'
              : 'bg-white border-amber-200'
          "
        >
          <div class="text-3xl leading-none">{{ cell.emoji }}</div>
          <div class="text-[11px] font-extrabold text-stone-700 mt-1">{{ cell.name }}</div>
        </div>
      </template>
    </div>
    <div class="flex justify-between text-[11px] font-bold text-stone-400 px-3 mt-1.5">
      <span>← 左边</span>
      <span>右边 →</span>
    </div>
  </div>

  <!-- 1D 排队前后 / 排队之间问题 -->
  <div v-else-if="component === 'QueueStripSVG'" class="space-y-2 max-w-md mx-auto">
    <template v-if="propsData.mode === 'order'">
      <div class="flex items-center justify-center gap-2.5 bg-amber-50/80 border-2 border-amber-200 rounded-2xl p-4 flex-wrap">
        <div
          v-for="(it, idx) in propsData.line"
          :key="it.id"
          class="flex flex-col items-center px-3 py-2 rounded-2xl border-2 transition"
          :class="idx === propsData.highlightIdx ? 'bg-amber-200 border-amber-500 scale-105' : 'bg-white border-amber-100'"
        >
          <span class="text-3xl">{{ it.emoji }}</span>
          <span class="text-xs font-extrabold text-stone-700 mt-0.5">{{ it.name }}</span>
          <span class="text-[10px] font-bold text-stone-400">第{{ idx + 1 }}</span>
        </div>
      </div>
      <div class="flex justify-between text-[11px] font-bold text-stone-400 px-2">
        <span>← 前面（第1）</span>
        <span>后面 →</span>
      </div>
    </template>

    <!-- 排队之间示意图 ○○○●○○ -->
    <template v-else>
      <div class="flex items-center justify-center gap-1.5 flex-wrap bg-indigo-50/70 border-2 border-indigo-200 rounded-2xl p-4">
        <div v-for="n in propsData.endPos" :key="n" class="flex flex-col items-center gap-1">
          <div
            class="w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-extrabold"
            :class="
              n === propsData.startPos || n === propsData.endPos
                ? 'bg-indigo-600 border-indigo-700 text-white'
                : n > propsData.startPos && n < propsData.endPos
                  ? 'bg-amber-200 border-amber-400 text-amber-900'
                  : 'bg-white border-stone-300 text-stone-400'
            "
          >
            {{ n === propsData.startPos ? '美' : n === propsData.endPos ? '明' : n }}
          </div>
          <span class="text-[10px] font-bold text-stone-400">{{ n }}</span>
        </div>
      </div>
      <div class="text-center text-xs font-bold text-indigo-700">黄色圆点是他们“之间”的小朋友</div>
    </template>
  </div>

  <!-- 立体图形分类 -->
  <div v-else-if="component === 'ShapeGroupSVG'" class="bg-cyan-50/60 border-2 border-cyan-200 rounded-3xl p-4 max-w-md mx-auto">
    <div class="grid grid-cols-4 sm:grid-cols-5 gap-3 justify-items-center">
      <svg v-for="(s, idx) in propsData.shapes" :key="idx" viewBox="0 0 40 40" class="w-12 h-12 sm:w-14 sm:h-14">
        <use :href="`#mp-icon-${s}`" />
      </svg>
    </div>
  </div>
</template>

<script setup>
defineProps({
  component: { type: String, required: true },
  propsData: { type: Object, default: () => ({}) },
})
</script>
