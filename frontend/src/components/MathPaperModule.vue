<template>
  <section class="space-y-4">
    <!-- 根目录级参数化矢量图标库 -->
    <SpriteDefs />

    <!-- ==================== 视图 A：单元 / 模拟卷选择首页 ==================== -->
    <template v-if="phase === 'lobby'">
      <div class="bg-gradient-to-r from-indigo-50 via-sky-50 to-amber-50 border-3 border-indigo-200 rounded-3xl p-4 sm:p-5 space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div class="text-xs font-extrabold text-indigo-600">人教版小学数学 · 跟随顶部当前学期 · 平板触控专属</div>
            <h3 class="text-lg sm:text-xl font-extrabold text-indigo-950 mt-0.5">📝 交互试卷 · {{ currentTermLabel }}</h3>
            <p class="text-xs font-bold text-stone-500 mt-1">
              {{ hasTermEngine(selectedTerm) ? '按人教版真实单元参数化出题 · 难度梯队 · 分步解析 · 内置大按键键盘支持小数与负数' : '参数化精确图形 · 自动拼音标注 · 点击小喇叭读题 · 内置大按键键盘不遮挡' }}
            </p>
          </div>
          <div class="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              class="btn-bounce tablet-touch-btn min-h-[44px] px-3.5 py-2 rounded-2xl bg-indigo-500 text-white text-xs sm:text-sm font-extrabold shadow-xs"
              @click="builderOpen = true"
            >
              🎛️ 自定义组卷
            </button>
            <button
              v-if="selectedTerm.startsWith('g1_') || selectedTerm.startsWith('g2_')"
              type="button"
              class="btn-bounce tablet-touch-btn min-h-[44px] px-3 py-2 rounded-xl text-xs font-extrabold border-2"
              :class="showRuby ? 'bg-indigo-500 text-white border-indigo-500' : 'bg-white text-indigo-700 border-indigo-200'"
              @click="showRuby = !showRuby"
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
            v-for="tab in CATALOG_TABS"
            :key="tab.id"
            type="button"
            :data-pill-active="catalogFilter === tab.id ? 'true' : undefined"
            class="btn-bounce tablet-touch-btn min-h-[44px] shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-extrabold border-2 transition"
            :class="catalogFilter === tab.id ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-stone-600 border-stone-200 hover:border-indigo-300'"
            @click="catalogFilter = tab.id"
          >
            {{ tab.label }}
          </button>
        </ScrollPillBar>

        <!-- 单元专项题量档位（仅参数化引擎学期生效） -->
        <div v-if="hasTermEngine(selectedTerm)" class="flex flex-wrap items-center gap-2 pt-1 border-t border-indigo-100">
          <span class="text-[11px] font-extrabold text-indigo-700">单元题量：</span>
          <button
            v-for="p in PAPER_SIZE_PRESETS"
            :key="p.id"
            type="button"
            class="btn-bounce px-3 py-1 rounded-xl text-[11px] font-extrabold border-2 transition touch-hit-expand"
            :class="paperSizePreset === p.id ? 'bg-amber-400 text-amber-950 border-amber-500' : 'bg-white text-stone-500 border-stone-200 hover:border-amber-300'"
            @click="paperSizePreset = p.id"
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
            @click="openMistakeVault"
          >
            👾 错题本（{{ paperMistakeCount }}）
          </button>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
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
                @click="startCatalogPaper(item)"
              >
                ✍️ 开始作答
              </button>
              <button
                type="button"
                class="btn-bounce tablet-touch-btn min-h-[44px] px-3 py-2 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-extrabold shrink-0"
                @click="printCatalogPaper(item)"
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
          @click="startPaper(m.id)"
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
          @click="openMistakeVault"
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
            @click="startPaper(u.id)"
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
                class="h-full bg-emerald-400 rounded-full transition-all"
                :style="{ width: (masteryOf(u.id).bestPct || 0) + '%' }"
              ></div>
            </div>
          </button>
        </div>
      </div>
    </template>

    <!-- ==================== 视图 B：单题聚焦做题流 ==================== -->
    <template v-else-if="phase === 'quiz' && currentQ">
      <!-- 顶部导航条 -->
      <div class="bg-white border-2 border-indigo-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0">
          <button
            type="button"
            class="btn-bounce px-3 py-1.5 rounded-xl bg-stone-100 text-stone-700 text-xs font-extrabold shrink-0 touch-hit-expand"
            @click="phase = 'lobby'"
          >
            ← 返回
          </button>
          <span class="font-extrabold text-indigo-900 text-sm truncate">{{ paperTitle }}</span>
        </div>
        <div class="flex items-center gap-1.5 flex-wrap">
          <button
            v-if="activeCatalogItem && !activeCatalogItem.isRemote"
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] px-2.5 py-1.5 rounded-xl bg-sky-50 text-sky-700 border border-sky-200 text-xs font-extrabold"
            @click="reshuffleActivePaper"
          >
            🎲 换一组新数字重考
          </button>
          <button
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] px-2.5 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-extrabold"
            @click="printCurrentQuizPaper"
          >
            🖨️ 打印
          </button>
          <button
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-bold border"
            :class="showRuby ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 'bg-stone-50 text-stone-500 border-stone-200'"
            @click="showRuby = !showRuby"
          >
            {{ showRuby ? '拼音开' : '拼音关' }}
          </button>
          <button
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] px-3.5 py-1.5 rounded-xl bg-emerald-500 text-white text-xs font-extrabold shadow-xs"
            @click="submitPaper"
          >
            交卷 ✓
          </button>
        </div>
      </div>

      <!-- 题号胶囊导航 -->
      <ScrollPillBar
        :active-key="currentIndex"
        fade-from-class="from-[#FAF6ED]"
        track-class="flex items-center gap-1.5 pb-1"
      >
        <button
          v-for="(qItem, idx) in questions"
          :key="qItem.id"
          type="button"
          :data-pill-active="currentIndex === idx ? 'true' : undefined"
          class="btn-bounce shrink-0 min-w-[44px] h-11 rounded-xl font-extrabold text-sm border-2 transition"
          :class="navCapsuleClass(idx)"
          @click="goTo(idx)"
        >
          {{ idx + 1 }}
        </button>
      </ScrollPillBar>

      <!-- 单题卡片 -->
      <div class="bg-white border-4 border-indigo-200 rounded-3xl p-4 sm:p-6 shadow-sm space-y-5">
        <!-- 题干与视觉/交互容器（平板横屏 lg+ 带图槽位题启用左图右键盘分栏，一屏零滚动） -->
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
                @click="readCurrentQuestion"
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

            <!-- 参数化图形展示区（新引擎组件走 propsData 协议，旧组件保持 v-bind 兼容） -->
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

          <!-- ==================== 交互区（按 kind 切换） ==================== -->
          <!-- 1. 槽位填空（内置大键盘输入，绝不唤起系统软键盘） -->
          <div
            v-if="currentQ.interaction.kind === 'slots'"
            :class="currentQ.visual ? 'space-y-3 sm:space-y-4 lg:col-span-5 min-w-0' : 'space-y-3 sm:space-y-4 min-w-0'"
          >
            <!-- 分数上下排布槽位 -->
            <div
              v-if="isFractionLayout"
              class="flex items-center justify-center gap-3"
            >
              <div class="flex flex-col items-center gap-1">
                <span v-if="currentQ.interaction.slotLabels?.[0]" class="text-[11px] font-bold text-stone-500">
                  {{ currentQ.interaction.slotLabels[0] }}
                </span>
                <button
                  type="button"
                  class="btn-bounce min-w-[60px] xs:min-w-[76px] h-12 xs:h-14 px-3 rounded-2xl border-3 text-xl xs:text-2xl font-extrabold transition tabular-nums"
                  :class="slotBtnClass(0)"
                  @click="activeSlotIdx = 0"
                >
                  {{ getCurrentSlots()[0] || '?' }}
                </button>
                <div class="w-16 xs:w-20 h-1 bg-stone-700 rounded-full my-0.5"></div>
                <button
                  type="button"
                  class="btn-bounce min-w-[60px] xs:min-w-[76px] h-12 xs:h-14 px-3 rounded-2xl border-3 text-xl xs:text-2xl font-extrabold transition tabular-nums"
                  :class="slotBtnClass(1)"
                  @click="activeSlotIdx = 1"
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
                <span
                  v-if="slot.fixedValue !== undefined"
                  class="text-xl xs:text-2xl sm:text-3xl font-extrabold text-stone-700 px-1"
                >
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
                    @click="activeSlotIdx = sIdx"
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
              @input="onKeypadInput"
              @backspace="onKeypadBackspace"
              @clear="onKeypadClear"
              @next-slot="focusNextSlot"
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
            @click="setAnswer(opt.value)"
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
          @update:model-value="setAnswer($event)"
        />

        <!-- 4. 画一画（+ 添一个 / - 减一个） -->
        <div v-else-if="currentQ.interaction.kind === 'draw_count'" class="space-y-4 max-w-md lg:max-w-none w-full mx-auto text-center">
          <div class="bg-emerald-50/70 border-2 border-emerald-200 rounded-2xl p-4 min-h-[84px] flex items-center justify-center flex-wrap gap-2">
            <svg
              v-for="i in drawCurrentCount"
              :key="i"
              viewBox="0 0 40 40"
              class="w-10 h-10 animate-pop"
            >
              <use :href="`#mp-icon-${currentQ.interaction.shape}`" />
            </svg>
            <span v-if="drawCurrentCount === 0" class="text-xs font-bold text-stone-400">还没有画，点下面「添一个」</span>
          </div>
          <div class="flex items-center justify-center gap-4">
            <button
              type="button"
              class="btn-bounce h-14 px-6 rounded-2xl bg-white border-2 border-stone-300 text-base font-extrabold text-stone-700"
              @click="updateDrawCount(-1)"
            >
              − 减一个
            </button>
            <span class="text-2xl font-extrabold text-emerald-800 tabular-nums min-w-[40px]">{{ drawCurrentCount }}</span>
            <button
              type="button"
              class="btn-bounce h-14 px-6 rounded-2xl bg-emerald-500 text-white text-base font-extrabold shadow-xs"
              @click="updateDrawCount(1)"
            >
              ＋ 添一个
            </button>
          </div>
        </div>

        <!-- 5. 涂一涂 / 圈一圈（几和第几） -->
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
              @click="setAnswer(String(idx - 1))"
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
            @update:tens="setCounterVal($event, getCounterVal()[1])"
            @update:ones="setCounterVal(getCounterVal()[0], $event)"
          />
        </div>
        </div>

        <!-- 「难点突破」折叠锦囊（纯文本插值，不剧透套路） -->
        <div v-if="currentQ.methodTip" class="max-w-md lg:max-w-none w-full mx-auto">
          <button
            type="button"
            class="btn-bounce w-full px-4 py-2.5 rounded-2xl bg-amber-50 border-2 border-amber-200 text-xs font-extrabold text-amber-800"
            @click="showMethodTip = !showMethodTip"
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
            @click="goTo(currentIndex - 1)"
          >
            ← 上一题
          </button>
          <button
            v-if="currentIndex < questions.length - 1"
            type="button"
            class="btn-bounce px-6 h-12 rounded-2xl bg-indigo-500 text-white font-extrabold text-sm shadow-xs"
            @click="goTo(currentIndex + 1)"
          >
            下一题 →
          </button>
          <button
            v-else
            type="button"
            class="btn-bounce px-6 h-12 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm shadow-xs"
            @click="submitPaper"
          >
            完成并交卷 🎉
          </button>
        </div>
      </div>
    </template>

    <!-- ==================== 视图 C：交卷结算与错题解析 ==================== -->
    <template v-else-if="phase === 'result'">
      <div class="bg-white border-4 border-amber-300 rounded-3xl p-5 sm:p-6 text-center space-y-3 shadow-sm">
        <div class="text-5xl">{{ resultStars >= 2 ? '🎉' : '💪' }}</div>
        <h3 class="text-2xl font-extrabold text-stone-800">{{ paperTitle }} · 成绩单</h3>
        <div class="text-4xl font-extrabold text-amber-500 tracking-wider">
          {{ '⭐'.repeat(resultStars) }}{{ '☆'.repeat(3 - resultStars) }}
        </div>
        <div class="flex items-center justify-center gap-4 text-sm font-extrabold">
          <span class="bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 rounded-full">
            答对 {{ resultCorrect }} / {{ questions.length }} 题
          </span>
          <span class="bg-amber-50 text-amber-700 border border-amber-200 px-3 py-1 rounded-full">
            {{ resultPct }} 分
          </span>
          <span v-if="resultReward > 0" class="bg-indigo-50 text-indigo-700 border border-indigo-200 px-3 py-1 rounded-full">
            奖励 +{{ resultReward }}⭐<span v-if="resultDroppedFruit"> · 掉落 1 个 🍎 数学小果</span>
          </span>
        </div>
        <p class="text-sm font-bold text-stone-500">{{ resultMessage }}</p>
        <div class="flex flex-wrap justify-center gap-2.5 pt-2">
          <button
            v-if="wrongQuestionsList.length"
            type="button"
            class="btn-bounce px-5 h-12 rounded-2xl bg-rose-500 text-white font-extrabold text-sm shadow-xs"
            @click="retryWrongOnly"
          >
            🔁 只重做错题（{{ wrongQuestionsList.length }}）
          </button>
          <button
            type="button"
            class="btn-bounce px-5 h-12 rounded-2xl bg-indigo-500 text-white font-extrabold text-sm shadow-xs"
            @click="startPaper(currentModeId)"
          >
            🔄 再来一套新题
          </button>
          <button
            type="button"
            class="btn-bounce px-5 h-12 rounded-2xl bg-stone-100 text-stone-700 font-extrabold text-sm"
            @click="phase = 'lobby'"
          >
            返回选题
          </button>
        </div>
      </div>

      <!-- 逐题解析（支持切换“只看错题” + 作答对比） -->
      <div class="flex items-center justify-between px-1">
        <span class="text-sm font-extrabold text-stone-700">
          逐题解析（{{ onlyWrongReview ? `错题 ${wrongQuestionsList.length}` : `全部 ${resultDetails.length}` }}）
        </span>
        <button
          v-if="wrongQuestionsList.length"
          type="button"
          class="btn-bounce px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 touch-hit-expand"
          :class="onlyWrongReview ? 'bg-rose-500 text-white border-rose-500' : 'bg-white text-rose-600 border-rose-200'"
          @click="onlyWrongReview = !onlyWrongReview"
        >
          {{ onlyWrongReview ? '显示全部' : '只看错题' }}
        </button>
      </div>
      <div class="space-y-2.5">
        <div
          v-for="(r, idx) in filteredResultDetails"
          :key="r.q.id"
          class="bg-white rounded-2xl border-2 p-4 space-y-2"
          :class="r.ok ? 'border-emerald-200' : 'border-rose-200'"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="font-extrabold text-sm text-stone-800">
              <span class="mr-1.5">{{ r.ok ? '✅' : '❌' }}</span>
              <span>第 {{ r.index + 1 }} 题：{{ r.q.title }}</span>
            </div>
            <span
              class="shrink-0 text-[11px] font-extrabold px-2 py-0.5 rounded-full"
              :class="r.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'"
            >
              {{ r.ok ? '答对啦' : '再看看' }}
            </span>
          </div>
          <div v-if="!r.ok" class="flex flex-wrap gap-2 text-xs font-bold">
            <span class="bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-1 rounded-lg">
              你的作答：{{ formatUserAnswer(r.q, r.userVal) }}
            </span>
            <span class="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded-lg">
              正确答案：{{ formatCorrectAnswer(r.q) }}
            </span>
          </div>
          <div v-if="r.q.explanation" class="text-xs font-bold text-stone-600 bg-stone-50 border border-stone-100 rounded-xl px-3 py-2 leading-relaxed">
            💡 {{ r.q.explanation }}
          </div>
          <ol v-if="r.q.steps?.length" class="list-decimal list-inside space-y-1 text-xs font-bold text-indigo-800 bg-indigo-50/60 border border-indigo-100 rounded-xl px-3 py-2 leading-relaxed">
            <li v-for="(step, sIdx) in r.q.steps" :key="sIdx">{{ step }}</li>
          </ol>
        </div>
      </div>
    </template>

    <CustomPaperBuilderModal
      :open="builderOpen"
      default-subject="math"
      @close="builderOpen = false"
      @start="onCustomMathStart"
      @print="onCustomMathPrint"
    />
    <PrintWorksheetModal
      :open="printOpen"
      :custom-paper="printPaperData"
      @close="printOpen = false; printPaperData = null"
    />
  </section>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onDeactivated, onBeforeUnmount } from 'vue'
import SpriteDefs from './math-paper/SpriteDefs.vue'
import ScrollPillBar from './common/ScrollPillBar.vue'
import CustomPaperBuilderModal from './papers/CustomPaperBuilderModal.vue'
import PrintWorksheetModal from './PrintWorksheetModal.vue'
import { fetchPublishedPapers } from '../api/papers.js'
import { getPaperRecord, savePaperRecord } from '../utils/papers/paperHistory.js'
import { buildTermPaperCatalog, generateCatalogMathPaper, adaptRemoteMathPaper } from '../utils/papers/mathPaperCatalog.js'
import RubyText from './math-paper/RubyText.vue'
import CounterSVG from './math-paper/CounterSVG.vue'
import SceneVisuals from './math-paper/SceneVisuals.vue'
import { parametricVisualComponents, legacyVisualComponents } from './math-paper/visualRegistry.js'
import MathKeypad from './math-paper/MathKeypad.vue'
import MatchPairsBoard from './math-paper/MatchPairsBoard.vue'
import {
  PAPER_UNITS,
  PAPER_MODES,
  generatePaper,
  gradeQuestion,
  formatPaperStarRating,
  formatUserAnswer,
  formatCorrectAnswer,
  toWrongQuestionEntry,
} from '../utils/mathPaper.js'
import {
  ALL_PAPER_TERMS,
  hasTermEngine,
  getHigherTermUnits,
  getHigherTermModes,
  generateHigherPaper,
} from '../utils/mathPaperHigher.js'
import {
  store,
  recordStat,
  rewardStars,
  addWrongQuestion,
  recordMathPaperResult,
  rewardPetFromActivity,
  ensureDailyExtra,
  saveProfile,
} from '../store/app.js'
import { launchConfetti, showToast, switchTab } from '../store/ui.js'
import { speak, stopSpeaking, playClickSfx, playCelebrateSound, playCorrectSound, playWrongSound } from '../utils/audio.js'

const phase = ref('lobby') // lobby | quiz | result
const initialTerm = ALL_PAPER_TERMS.some((t) => t.id === store.profile?.gradeTerm) ? store.profile.gradeTerm : 'g1_s1'
const selectedTerm = ref(initialTerm)
watch(
  () => store.profile?.gradeTerm,
  (nextTerm) => {
    if (phase.value === 'lobby' && nextTerm && ALL_PAPER_TERMS.some((t) => t.id === nextTerm)) {
      selectedTerm.value = nextTerm
    }
  },
)
const showRuby = ref(initialTerm.startsWith('g1_') || initialTerm.startsWith('g2_'))
watch(selectedTerm, (t) => {
  showRuby.value = t.startsWith('g1_') || t.startsWith('g2_')
})
const currentModeId = ref('u1')
const showMethodTip = ref(false)
const paperSizePreset = ref('standard')
const PAPER_SIZE_PRESETS = [
  { id: 'quick', label: '精简 6 题' },
  { id: 'standard', label: '标准 10 题' },
  { id: 'challenge', label: '冲A 15 题' },
]
const CATALOG_TABS = [
  { id: 'all', label: '全部' },
  { id: 'unit', label: '单元卷' },
  { id: 'monthly', label: '月考' },
  { id: 'midterm', label: '期中' },
  { id: 'final', label: '期末' },
  { id: 'remote', label: '🏛️ 真题' },
  { id: 'wrong', label: '错题卷' },
]
const catalogFilter = ref('all')
const remotePapers = ref([])
const activeCatalogItem = ref(null)
const attemptCounter = ref(0)
const builderOpen = ref(false)
const printOpen = ref(false)
const printPaperData = ref(null)

const catalogItems = computed(() => buildTermPaperCatalog(selectedTerm.value))
const remoteCatalogItems = computed(() =>
  remotePapers.value.map((r) => ({
    id: r.id,
    subject: 'math',
    termId: r.termId,
    category: r.paperType || 'final',
    tier: r.difficulty === '培优' ? 'C' : r.difficulty === '基础' ? 'A' : 'B',
    icon: '🏛️',
    title: r.title,
    subtitle: `${r.source || '真题精选'} · ${r.questionCount || 0} 题 / ${r.totalScore || 100} 分`,
    isRemote: true,
    raw: r,
  })),
)
const allCatalogItems = computed(() => [...remoteCatalogItems.value, ...catalogItems.value])
const filteredCatalog = computed(() => {
  if (catalogFilter.value === 'all') return allCatalogItems.value
  if (catalogFilter.value === 'remote') return remoteCatalogItems.value
  return allCatalogItems.value.filter((it) => it.category === catalogFilter.value)
})

function paperRecOf(paperId) {
  return getPaperRecord(store.profile, paperId)
}
function tierBadgeClass(tier) {
  if (tier === 'C') return 'bg-rose-50 text-rose-700 border border-rose-200'
  if (tier === 'B') return 'bg-amber-50 text-amber-700 border border-amber-200'
  return 'bg-emerald-50 text-emerald-700 border border-emerald-200'
}
async function loadRemotePapers() {
  const res = await fetchPublishedPapers({ subject: 'math', termId: selectedTerm.value })
  remotePapers.value = res.papers || []
}
function launchLoadedPaper(paper, modeId) {
  currentModeId.value = modeId || paper.id
  isRetryWrongMode.value = false
  paperTitle.value = paper.title
  paperAttemptId.value = `${paper.id}_${Date.now()}`
  questions.value = paper.questions
  for (const k of Object.keys(answers)) delete answers[k]
  for (const q of paper.questions) initQuestionAnswer(q)
  currentIndex.value = 0
  showMethodTip.value = false
  focusFirstEditableSlot(paper.questions[0])
  phase.value = 'quiz'
}
function startCatalogPaper(item) {
  playClickSfx()
  activeCatalogItem.value = item
  attemptCounter.value = 0
  const paper = item.isRemote
    ? adaptRemoteMathPaper(item.raw)
    : generateCatalogMathPaper(item, 'std', store.profile)
  if (!paper?.questions?.length) {
    showToast('这套试卷暂时没有题目')
    return
  }
  launchLoadedPaper(paper, item.id)
}
function reshuffleActivePaper() {
  if (!activeCatalogItem.value || activeCatalogItem.value.isRemote) return
  attemptCounter.value++
  const paper = generateCatalogMathPaper(activeCatalogItem.value, `r${attemptCounter.value}`, store.profile)
  launchLoadedPaper(paper, activeCatalogItem.value.id)
  showToast('🎲 已换一组新数字重考')
}
function printCatalogPaper(item) {
  const paper = item.isRemote
    ? adaptRemoteMathPaper(item.raw)
    : generateCatalogMathPaper(item, 'std', store.profile)
  if (!paper?.questions?.length) return
  printPaperData.value = paper
  printOpen.value = true
}
function printCurrentQuizPaper() {
  printPaperData.value = { title: paperTitle.value, totalScore: 100, questions: questions.value }
  printOpen.value = true
}
function onCustomMathStart(paper) {
  builderOpen.value = false
  activeCatalogItem.value = null
  launchLoadedPaper(paper, paper.id)
}
function onCustomMathPrint(paper) {
  builderOpen.value = false
  printPaperData.value = paper
  printOpen.value = true
}
watch(selectedTerm, () => loadRemotePapers())
onMounted(() => loadRemotePapers())

function difficultyLabel(d) {
  return d === 3 ? '🔥 冲A' : d === 2 ? '⭐ 变式' : '🌱 基础'
}
function difficultyBadgeClass(d) {
  if (d === 3) return 'bg-rose-50 text-rose-700'
  if (d === 2) return 'bg-amber-50 text-amber-700'
  return 'bg-emerald-50 text-emerald-700'
}
function slotBtnClass(sIdx) {
  return activeSlotIdx.value === sIdx
    ? 'bg-amber-100 border-amber-500 text-amber-900 scale-105 shadow-sm'
    : 'bg-sky-50 border-sky-300 text-sky-900'
}

const currentTermLabel = computed(() => ALL_PAPER_TERMS.find((t) => t.id === selectedTerm.value)?.label || '一年级上')
const activeUnits = computed(() =>
  hasTermEngine(selectedTerm.value) ? getHigherTermUnits(selectedTerm.value) : PAPER_UNITS,
)
const activeModes = computed(() =>
  hasTermEngine(selectedTerm.value) ? getHigherTermModes(selectedTerm.value) : PAPER_MODES,
)
const paperTitle = ref('')
const paperAttemptId = ref('')
const questions = ref([])
const currentIndex = ref(0)
const answers = reactive({})
const activeSlotIdx = ref(0)
const resultDetails = ref([])
const resultReward = ref(0)
const resultDroppedFruit = ref(false)
const onlyWrongReview = ref(false)
const isRetryWrongMode = ref(false)

const currentQ = computed(() => questions.value[currentIndex.value] || null)
const isFractionLayout = computed(() =>
  currentQ.value?.interaction?.slotLayout === 'fraction' && (currentQ.value.interaction.slots?.length || 0) >= 2,
)

const paperMistakeCount = computed(() =>
  (store.profile?.wrongQuestions || []).filter((q) => q.subject === 'math').length,
)

const filteredResultDetails = computed(() => {
  const withIdx = resultDetails.value.map((d, index) => ({ ...d, index }))
  return onlyWrongReview.value ? withIdx.filter((d) => !d.ok) : withIdx
})

function openMistakeVault() {
  switchTab('vault', 'monsters')
}

const resultCorrect = computed(() => resultDetails.value.filter((d) => d.ok).length)
const resultPct = computed(() =>
  questions.value.length ? Math.round((resultCorrect.value / questions.value.length) * 100) : 0,
)
const resultStars = computed(() => formatPaperStarRating(questions.value.length ? resultCorrect.value / questions.value.length : 0))
const wrongQuestionsList = computed(() => resultDetails.value.filter((d) => !d.ok).map((d) => d.q))

const resultMessage = computed(() => {
  if (resultStars.value === 3) return '太厉害了！全盘思路清晰，继续保持！'
  if (resultStars.value === 2) return '很棒的进步！看看下面几道解析就满分啦！'
  if (resultStars.value === 1) return '敢于动手挑战就很赞，再试一次会更好！'
  return '没关系，先听听小喇叭讲解，我们一起再练一次！'
})

function masteryKey(modeId) {
  return `${selectedTerm.value}::${modeId}`
}

function masteryOf(modeId) {
  const m = store.profile?.mathPaperMastery || {}
  const scoped = m[masteryKey(modeId)]
  if (scoped) return scoped
  // 兼容旧版未带学期前缀的一年级上册键
  if (selectedTerm.value === 'g1_s1' && m[modeId]) return m[modeId]
  return { bestPct: 0, bestStars: 0, attempts: 0 }
}

function initQuestionAnswer(q) {
  if (!q) return
  if (q.interaction.kind === 'slots') {
    answers[q.id] = q.interaction.slots.map((s) => (s.fixedValue !== undefined ? s.fixedValue : ''))
  } else if (q.interaction.kind === 'draw_count') {
    answers[q.id] = String(q.interaction.initialCount ?? 0)
  } else if (q.interaction.kind === 'counter_build') {
    answers[q.id] = [1, 0]
  } else if (q.interaction.kind === 'match_pairs') {
    answers[q.id] = []
  } else {
    answers[q.id] = ''
  }
}

function focusFirstEditableSlot(q) {
  if (!q || q.interaction.kind !== 'slots') return
  const idx = q.interaction.slots.findIndex((s) => s.fixedValue === undefined)
  activeSlotIdx.value = idx >= 0 ? idx : 0
}

function startPaper(modeId) {
  playClickSfx()
  const paper = hasTermEngine(selectedTerm.value)
    ? generateHigherPaper(selectedTerm.value, modeId, { preset: paperSizePreset.value })
    : generatePaper(modeId)
  currentModeId.value = modeId
  isRetryWrongMode.value = false
  paperTitle.value = paper.title
  paperAttemptId.value = `${modeId}_${Date.now()}`
  questions.value = paper.questions
  for (const k of Object.keys(answers)) delete answers[k]
  for (const q of paper.questions) initQuestionAnswer(q)
  currentIndex.value = 0
  showMethodTip.value = false
  focusFirstEditableSlot(paper.questions[0])
  phase.value = 'quiz'
}

function retryWrongOnly() {
  const list = wrongQuestionsList.value
  if (!list.length) return
  isRetryWrongMode.value = true
  questions.value = list
  paperAttemptId.value = `${currentModeId.value}_retry_${Date.now()}`
  for (const k of Object.keys(answers)) delete answers[k]
  for (const q of list) initQuestionAnswer(q)
  currentIndex.value = 0
  showMethodTip.value = false
  focusFirstEditableSlot(list[0])
  phase.value = 'quiz'
}

function goTo(idx) {
  if (idx < 0 || idx >= questions.value.length) return
  currentIndex.value = idx
  showMethodTip.value = false
  focusFirstEditableSlot(questions.value[idx])
}

function isAnswered(q) {
  const v = answers[q.id]
  if (q.interaction.kind === 'slots') {
    return q.interaction.slots.every((s, i) => s.fixedValue !== undefined || (Array.isArray(v) && v[i] !== ''))
  }
  if (q.interaction.kind === 'match_pairs') {
    return Array.isArray(v) && v.length === q.interaction.leftItems.length
  }
  if (q.interaction.kind === 'counter_build') {
    return Array.isArray(v) && (v[0] > 0 || v[1] > 0)
  }
  return v !== '' && v !== undefined
}

function navCapsuleClass(idx) {
  const q = questions.value[idx]
  if (idx === currentIndex.value) return 'bg-indigo-500 text-white border-indigo-600 shadow-xs'
  if (q && isAnswered(q)) return 'bg-emerald-50 text-emerald-700 border-emerald-300'
  return 'bg-white text-stone-500 border-stone-200'
}

function readCurrentQuestion() {
  if (!currentQ.value) return
  speak(currentQ.value.ttsText || currentQ.value.title, 'zh-CN', 0.85)
}

function getCurrentSlots() {
  if (!currentQ.value) return []
  if (!Array.isArray(answers[currentQ.value.id])) initQuestionAnswer(currentQ.value)
  return answers[currentQ.value.id]
}

function setAnswer(val) {
  if (!currentQ.value) return
  playClickSfx()
  answers[currentQ.value.id] = val
}

// 槽位内置键盘输入（输入运算符或满 2 位自动跳下一个空位）
function onKeypadInput(ch) {
  const q = currentQ.value
  if (!q || q.interaction.kind !== 'slots') return
  const slots = q.interaction.slots
  const arr = [...getCurrentSlots()]
  let idx = activeSlotIdx.value
  if (slots[idx]?.fixedValue !== undefined) {
    idx = slots.findIndex((s) => s.fixedValue === undefined)
    if (idx < 0) return
    activeSlotIdx.value = idx
  }
  const slot = slots[idx]
  const kt = q.interaction.keyboardType || 'digits'
  if (['+', '-', '>', '<', '='].includes(ch) && !['decimal', 'fraction', 'time'].includes(kt)) {
    arr[idx] = ch
  } else if (['decimal', 'fraction', 'time'].includes(kt)) {
    const cur = String(arr[idx] || '')
    if (ch === '-') {
      arr[idx] = cur.startsWith('-') ? cur.slice(1) : `-${cur}`
    } else if (ch === '.' && kt === 'decimal') {
      arr[idx] = cur.includes('.') ? cur : `${cur || '0'}.`
    } else if (ch === '/' && kt === 'fraction') {
      arr[idx] = cur.includes('/') ? cur : `${cur || '0'}/`
    } else if (ch === ':' && kt === 'time') {
      arr[idx] = cur.includes(':') ? cur : `${cur || '0'}:`
    } else {
      arr[idx] = cur.length >= 8 ? ch : cur + ch
    }
  } else {
    // 大按键数字输入（高年级最多支持 6 位整数）
    const cur = slot.slotType === 'operator' ? '' : String(arr[idx] || '')
    const maxLen = selectedTerm.value === 'g1_s1' ? 2 : 6
    arr[idx] = cur.length >= maxLen ? ch : cur + ch
  }
  answers[q.id] = arr
  playClickSfx()

  // 自动跳转下一个空位（仅当填了运算符或比大小）
  if (!['decimal', 'fraction', 'time'].includes(q.interaction.keyboardType) && (slot.slotType === 'operator' || ['+', '-', '>', '<', '='].includes(ch))) {
    const nextIdx = slots.findIndex((s, i) => i > idx && s.fixedValue === undefined)
    if (nextIdx >= 0) activeSlotIdx.value = nextIdx
  }
}

function onKeypadBackspace() {
  const q = currentQ.value
  if (!q || q.interaction.kind !== 'slots') return
  if (q.interaction.slots[activeSlotIdx.value]?.fixedValue !== undefined) return
  const arr = [...getCurrentSlots()]
  const cur = String(arr[activeSlotIdx.value] || '')
  arr[activeSlotIdx.value] = cur.slice(0, -1)
  answers[q.id] = arr
}

function onKeypadClear() {
  const q = currentQ.value
  if (!q || q.interaction.kind !== 'slots') return
  if (q.interaction.slots[activeSlotIdx.value]?.fixedValue !== undefined) return
  const arr = [...getCurrentSlots()]
  arr[activeSlotIdx.value] = ''
  answers[q.id] = arr
}

function focusNextSlot() {
  const q = currentQ.value
  if (!q || q.interaction.kind !== 'slots') return
  const slots = q.interaction.slots
  let next = slots.findIndex((s, i) => i > activeSlotIdx.value && s.fixedValue === undefined)
  if (next < 0) next = slots.findIndex((s) => s.fixedValue === undefined)
  if (next >= 0) activeSlotIdx.value = next
}

// 画一画
const drawCurrentCount = computed(() => {
  if (!currentQ.value) return 0
  return Math.max(0, Number(answers[currentQ.value.id]) || 0)
})
function updateDrawCount(delta) {
  const q = currentQ.value
  if (!q) return
  const next = Math.max(q.interaction.min ?? 0, Math.min(q.interaction.max ?? 12, drawCurrentCount.value + delta))
  answers[q.id] = String(next)
  playClickSfx()
}

// 计数器拨珠
function getCounterVal() {
  if (!currentQ.value) return [1, 0]
  const v = answers[currentQ.value.id]
  return Array.isArray(v) ? v : [1, 0]
}
function setCounterVal(tens, ones) {
  if (!currentQ.value) return
  answers[currentQ.value.id] = [tens, ones]
  playClickSfx()
}

// 交卷与统一结算（走现有 store/app.js 幂等发奖 + 错题怪兽本）
function submitPaper() {
  const details = questions.value.map((q) => {
    const ok = gradeQuestion(q, answers[q.id])
    recordStat('math', ok)
    if (!ok) {
      addWrongQuestion(toWrongQuestionEntry(q))
    }
    return { q, ok, userVal: answers[q.id] }
  })
  resultDetails.value = details
  onlyWrongReview.value = false
  const correct = details.filter((d) => d.ok).length
  const pct = questions.value.length ? Math.round((correct / questions.value.length) * 100) : 0
  const stars = formatPaperStarRating(questions.value.length ? correct / questions.value.length : 0)

  // 错题重做模式不覆盖原整卷掌握度，防止重做 1 题刷成 100% 3★
  if (!isRetryWrongMode.value) {
    recordMathPaperResult(masteryKey(currentModeId.value), pct, stars, questions.value.length)
    savePaperRecord(store.profile, currentModeId.value, pct, {
      subject: 'math',
      termId: selectedTerm.value,
      title: paperTitle.value,
    })
  }

  // 防刷保护：0 分不发星、不发经验、不掉食物；非重做模式且 >= 60 分才掉数学小果（每日最多 3 颗）
  const reward = correct > 0 ? Math.min(10, Math.max(2, correct)) : 0
  resultReward.value = reward
  resultDroppedFruit.value = false
  if (reward > 0) {
    rewardStars(reward, 'math', {
      refKey: `math_paper:${paperAttemptId.value}`,
      reason: `数学互动卷：${paperTitle.value}（${correct}/${questions.value.length}）`,
      skillTrack: 'math',
      skipPetExp: true,
      skipFoodDrop: true,
    })
    const dropFood = !isRetryWrongMode.value && pct >= 60
    const p = store.profile
    let allowFood = false
    if (dropFood && p) {
      const extra = ensureDailyExtra(p)
      const cnt = Number(extra.mathPaperFruits) || 0
      if (cnt < 3) {
        extra.mathPaperFruits = cnt + 1
        allowFood = true
        saveProfile()
      }
    }
    if (allowFood) {
      resultDroppedFruit.value = true
      rewardPetFromActivity({
        rawExp: Math.max(10, Math.round(pct * 0.4)),
        subject: 'math',
        moodDelta: 10,
      })
    } else {
      rewardPetFromActivity({
        rawExp: Math.max(5, Math.round(pct * 0.2)),
        subject: null,
        moodDelta: 5,
      })
    }
  }

  phase.value = 'result'
  if (stars >= 2) {
    playCelebrateSound()
    launchConfetti()
  } else if (correct > 0) {
    playCorrectSound()
  } else {
    playWrongSound()
  }
  showToast(correct > 0 ? `交卷成功！得分 ${pct} 分` : '还没有答对题目哦，看看解析再试一次！')
}

onDeactivated(stopSpeaking)
onBeforeUnmount(stopSpeaking)
</script>
