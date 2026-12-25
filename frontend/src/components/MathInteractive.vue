<template>
  <div class="space-y-4">
    <!-- 顶部课程选择器（按当前年级智能排序） + 语音开关 -->
    <div class="space-y-2.5 bg-white border-2 border-indigo-200 rounded-2xl p-3 shadow-xs">
      <ScrollPillBar
        :active-key="topic"
        fade-from-class="from-white"
        track-class="flex items-center gap-1.5 pb-0.5"
      >
        <button
          v-for="t in sortedTopics"
          :key="t.id"
          type="button"
          :data-pill-active="topic === t.id ? 'true' : undefined"
          class="btn-bounce tablet-touch-btn shrink-0 min-h-[44px] px-3 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold border-2 transition whitespace-nowrap flex items-center gap-1"
          :class="topic === t.id ? 'bg-indigo-500 text-white border-indigo-500 shadow-xs' : 'bg-indigo-50/60 text-indigo-700 border-indigo-100 hover:border-indigo-300'"
          @click="selectTopic(t.id)"
        >
          <span>{{ t.icon }} {{ t.label }}</span>
          <span
            v-if="t.recommended"
            class="text-[10px] px-1.5 py-0.5 rounded-full leading-none font-extrabold"
            :class="topic === t.id ? 'bg-white/25 text-white' : 'bg-amber-100 text-amber-800'"
          >
            推荐
          </span>
        </button>
      </ScrollPillBar>
      <div class="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-indigo-50">
        <span class="text-[11px] font-bold text-stone-400">当前 {{ currentGradeNum }} 年级已置顶推荐玩法（共 {{ sortedTopics.length }} 个算理实验室）</span>
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold border-2"
            :class="autoVoice ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-stone-100 text-stone-500 border-stone-200'"
            @click="toggleAutoVoice"
          >
            {{ autoVoice ? '🔊 语音讲解开' : '🔇 语音讲解关' }}
          </button>
          <button
            type="button"
            class="btn-bounce tablet-touch-btn min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-50 text-amber-700 border-2 border-amber-200"
            @click="replayScene"
          >
            🔄 换一题 / 重播
          </button>
        </div>
      </div>
    </div>

    <!-- 新增 7 大算理实验室（按需异步懒加载独立分包） -->
    <div v-if="isNewLab" class="space-y-4">
      <div class="flex items-start gap-3 bg-white border-2 border-indigo-100 rounded-2xl p-3 shadow-2xs">
        <button
          type="button"
          class="btn-bounce tablet-touch-btn w-12 h-12 rounded-2xl bg-gradient-to-b from-amber-50 to-emerald-50 border border-emerald-200 flex items-center justify-center p-1 shrink-0"
          :class="{ 'animate-bounce': speakingNow }"
          title="点击重听语音"
          @click="speakNewLabLine"
        >
          <img :src="petAssetUrl" :alt="activePetName" class="w-full h-full object-contain pointer-events-none" draggable="false" />
        </button>
        <div class="flex-1 min-w-0">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[11px] font-extrabold text-indigo-500">{{ activePetName }}老师 · 动手玩算理</span>
            <button type="button" class="tablet-touch-btn min-h-[44px] text-xs font-bold text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-full" @click="speakNewLabLine">
              🔊 再听一遍
            </button>
          </div>
          <p class="text-sm sm:text-base font-extrabold text-stone-800 mt-1 leading-snug">
            {{ newLabTeacherLine }}
          </p>
        </div>
      </div>

      <component
        :is="activeNewLabComponent"
        :grade-num="currentGradeNum"
        :auto-voice="autoVoice"
        :replay-key="replayKey"
        @update-teacher="onNewLabTeacher"
        @complete="onNewLabComplete"
        @wrong="onNewLabWrong"
      />
    </div>

    <!-- 主舞台：左动画演示区 / 右互动问答区（保留现有 4 个经典玩法） -->
    <div v-else class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      <!-- 动画演示舞台 (7 cols) -->
      <div class="lg:col-span-7 bg-gradient-to-b from-sky-50 via-white to-amber-50/40 border-4 border-indigo-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
        <!-- 宠物老师对话气泡 -->
        <div class="flex items-start gap-3 bg-white border-2 border-indigo-100 rounded-2xl p-3 shadow-2xs">
          <button
            class="btn-bounce tablet-touch-btn w-12 h-12 rounded-2xl bg-gradient-to-b from-amber-50 to-emerald-50 border border-emerald-200 flex items-center justify-center p-1 shrink-0"
            :class="{ 'animate-bounce': speakingNow }"
            title="点击重听语音"
            @click="speakCurrentPrompt"
          >
            <img :src="petAssetUrl" :alt="activePetName" class="w-full h-full object-contain pointer-events-none" draggable="false" />
          </button>
          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between gap-2">
              <span class="text-[11px] font-extrabold text-indigo-500">{{ activePetName }}老师 · 动手玩算理</span>
              <button class="tablet-touch-btn min-h-[44px] text-xs font-bold text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-full" @click="speakCurrentPrompt">
                🔊 再听一遍
              </button>
            </div>
            <p class="text-sm sm:text-base font-extrabold text-stone-800 mt-1 leading-snug">
              {{ teacherLine }}
            </p>
          </div>
        </div>

        <!-- ========== 场景 1：凑十法亲手操作台（DragonBox 思路：不凑满 10 无法推进） ========== -->
        <div v-if="topic === 'make10'" class="space-y-4">
          <div class="text-center flex items-center justify-center gap-3 flex-wrap">
            <span class="inline-block bg-white border-2 border-sky-200 rounded-2xl px-5 py-2 text-2xl sm:text-3xl font-extrabold text-stone-800 shadow-2xs">
              {{ make10.a }} + {{ make10.b }} = <span class="text-indigo-600">{{ stage === 'done' ? make10.sum : '?' }}</span>
            </span>
            <span
              v-if="stage === 'step1'"
              class="inline-flex items-center gap-1 bg-amber-100 text-amber-800 border border-amber-300 rounded-full px-3 py-1 text-xs font-extrabold"
            >
              👆 还差 {{ make10Remaining }} 个满 10
            </span>
            <span
              v-else
              class="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-full px-3 py-1 text-xs font-extrabold animate-pop"
            >
              ✨ 已合成 1 根十棒！
            </span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-stretch">
            <!-- 左边：10格魔法框（凑满 10 自动发光变身十棒） -->
            <div
              class="rounded-2xl border-3 p-3 transition-all duration-500 flex flex-col justify-between"
              :class="stage === 'step1' ? 'border-sky-300 bg-sky-50/70' : 'border-amber-400 bg-gradient-to-br from-amber-50 to-yellow-100 shadow-md'"
            >
              <div class="flex items-center justify-between text-xs font-extrabold mb-2">
                <span :class="stage === 'step1' ? 'text-sky-700' : 'text-amber-800'">
                  {{ stage === 'step1' ? '10 格魔法框' : '✨ 满 10 变身「十棒」' }}
                </span>
                <span class="px-2 py-0.5 rounded-full tabular-nums" :class="stage === 'step1' ? 'bg-sky-100 text-sky-700' : 'bg-amber-300 text-amber-900'">
                  {{ make10.a + make10Added }} / 10
                </span>
              </div>

              <!-- 凑满 10 前：10 个真实槽位 -->
              <div v-if="stage === 'step1'" class="grid grid-cols-5 gap-1 sm:gap-1.5">
                <button
                  v-for="idx in 10"
                  :key="'slot-' + idx"
                  type="button"
                  class="h-11 rounded-xl border-2 flex items-center justify-center transition-all duration-300"
                  :class="
                    idx <= make10.a
                      ? 'bg-sky-100 border-sky-300 cursor-default'
                      : idx <= make10.a + make10Added
                        ? 'bg-rose-100 border-rose-400 scale-105 animate-pop cursor-pointer'
                        : 'bg-white/90 border-dashed border-sky-300 hover:bg-sky-50 cursor-pointer'
                  "
                  :title="idx > make10.a + make10Added ? '点苹果或点空格凑满 10' : idx > make10.a ? '点一下放回' : '原有积木'"
                  @click="onSlotClick(idx)"
                >
                  <svg v-if="idx <= make10.a" viewBox="0 0 28 28" class="w-7 h-7">
                    <circle cx="14" cy="14" r="11" fill="#38BDF8" stroke="#0284C7" stroke-width="2" />
                    <circle cx="10.5" cy="10.5" r="3" fill="#E0F2FE" />
                  </svg>
                  <svg v-else-if="idx <= make10.a + make10Added" viewBox="0 0 28 28" class="w-7 h-7">
                    <circle cx="14" cy="15" r="10" fill="#FB7185" stroke="#E11D48" stroke-width="2" />
                    <path d="M14 5 C16 2, 20 3, 19 6 C17 7, 15 6, 14 5Z" fill="#22C55E" />
                    <circle cx="10.5" cy="12" r="2.5" fill="#FFE4E6" />
                  </svg>
                  <span v-else class="w-2.5 h-2.5 rounded-full bg-sky-200"></span>
                </button>
              </div>

              <!-- 凑满 10 后：合体为高亮十棒 -->
              <div v-else class="flex flex-col items-center justify-center py-4 gap-2 animate-pop">
                <div class="w-full h-12 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 border-2 border-amber-500 shadow-inner flex items-center justify-center gap-1 px-2">
                  <span
                    v-for="n in 10"
                    :key="'rod-' + n"
                    class="flex-1 h-7 rounded-lg"
                    :class="n <= make10.a ? 'bg-sky-500/90' : 'bg-rose-500/90'"
                  ></span>
                </div>
                <div class="text-xs font-extrabold text-amber-800">
                  {{ make10.a }} + {{ make10.need }} = 10（已合成 1 个十）
                </div>
              </div>
            </div>

            <!-- 右边：可亲手点击飞入框里的糖豆/苹果 -->
            <div class="rounded-2xl border-2 border-rose-200 bg-rose-50/60 p-3 flex flex-col justify-between">
              <div class="flex items-center justify-between text-xs font-extrabold mb-2">
                <span class="text-rose-700">{{ stage === 'step1' ? `点苹果放进框里（${make10.b} 个）` : `剩下的 ${make10.rem} 个` }}</span>
                <span v-if="make10Added > 0 && stage === 'step1'" class="text-rose-600 bg-white px-2 py-0.5 rounded-full border border-rose-200">
                  已放 {{ make10Added }}
                </span>
              </div>
              <div class="flex flex-wrap gap-2 min-h-[92px] items-center justify-center bg-white/90 rounded-xl p-2.5 border border-rose-100">
                <button
                  v-for="i in make10.b"
                  :key="'apple-' + i"
                  type="button"
                  class="btn-bounce w-11 h-11 rounded-2xl flex items-center justify-center transition-all duration-300 border-2"
                  :class="
                    i <= make10Added
                      ? 'bg-stone-50 border-dashed border-stone-200 opacity-30 scale-90'
                      : 'bg-rose-50 border-rose-300 hover:bg-rose-100 shadow-2xs scale-100'
                  "
                  :disabled="stage !== 'step1' || i <= make10Added"
                  @click="addOneToTenFrame"
                >
                  <svg viewBox="0 0 28 28" class="w-7 h-7">
                    <circle cx="14" cy="15" r="10" fill="#FB7185" stroke="#E11D48" stroke-width="2" />
                    <path d="M14 5 C16 2, 20 3, 19 6 C17 7, 15 6, 14 5Z" fill="#22C55E" />
                    <circle cx="10.5" cy="12" r="2.5" fill="#FFE4E6" />
                  </svg>
                </button>
              </div>
              <div v-if="stage === 'step1'" class="mt-2 flex items-center justify-center gap-2">
                <button
                  type="button"
                  class="btn-bounce bg-rose-500 text-white text-xs font-extrabold px-4 py-1.5 rounded-xl shadow-2xs touch-hit-expand"
                  @click="addOneToTenFrame"
                >
                  放 1 个进去 ⬅
                </button>
                <button
                  v-if="make10Added > 0"
                  type="button"
                  class="btn-bounce bg-white text-stone-600 border border-stone-200 text-xs font-bold px-3 py-1.5 rounded-xl"
                  @click="removeOneFromTenFrame"
                >
                  退回 1 个
                </button>
              </div>
            </div>
          </div>

          <!-- 算理步骤条 -->
          <div class="bg-white/90 border border-indigo-100 rounded-2xl px-4 py-2 text-xs sm:text-sm font-bold text-stone-600 flex flex-wrap items-center justify-center gap-2">
            <span :class="stage !== 'step1' ? 'text-indigo-600 font-extrabold' : 'text-stone-400'">
              ① {{ make10.b }} → {{ stage === 'step1' ? make10Added || '?' : make10.need }} + {{ stage === 'step1' ? make10.b - make10Added : make10.rem }}
            </span>
            <span>➔</span>
            <span :class="stage !== 'step1' ? 'text-amber-600 font-extrabold' : 'text-stone-400'">
              ② {{ make10.a }} + {{ stage === 'step1' ? '?' : make10.need }} = 10
            </span>
            <span>➔</span>
            <span :class="stage === 'done' ? 'text-emerald-600 font-extrabold' : 'text-stone-400'">
              ③ 10 + {{ stage === 'done' ? make10.rem : '?' }} = {{ stage === 'done' ? make10.sum : '?' }}
            </span>
          </div>
        </div>

        <!-- ========== 场景 2：破十法亲手拿走气球（不拿走够 b 个无法推进） ========== -->
        <div v-else-if="topic === 'break10'" class="space-y-4">
          <div class="text-center flex items-center justify-center gap-3 flex-wrap">
            <span class="inline-block bg-white border-2 border-rose-200 rounded-2xl px-5 py-2 text-2xl sm:text-3xl font-extrabold text-stone-800 shadow-2xs">
              {{ break10.a }} - {{ break10.b }} = <span class="text-rose-600">{{ stage === 'done' ? break10.ans : '?' }}</span>
            </span>
            <span
              v-if="stage === 'step1'"
              class="inline-flex items-center gap-1 bg-rose-100 text-rose-800 border border-rose-300 rounded-full px-3 py-1 text-xs font-extrabold"
            >
              👆 还需拿走 {{ break10NeedMore }} 个气球
            </span>
            <span
              v-else
              class="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-full px-3 py-1 text-xs font-extrabold animate-pop"
            >
              ✨ 10 - {{ break10.b }} = {{ break10.left }}
            </span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-stretch">
            <!-- 整十气球束（可点击拿走） -->
            <div class="rounded-2xl border-3 border-sky-300 bg-sky-50/70 p-3 flex flex-col justify-between">
              <div class="flex items-center justify-between text-xs font-extrabold mb-2">
                <span class="text-sky-700">{{ stage === 'step1' ? `点气球拿走 ${break10.b} 个` : '整十气球束' }}</span>
                <span class="px-2 py-0.5 rounded-full bg-white text-sky-700 border border-sky-200 tabular-nums">
                  已拿 {{ break10Removed }} / {{ break10.b }}
                </span>
              </div>
              <div class="grid grid-cols-5 gap-1 sm:gap-1.5 bg-white/90 rounded-xl p-1.5 sm:p-2 border border-sky-100">
                <button
                  v-for="i in 10"
                  :key="'b10-' + i"
                  type="button"
                  class="btn-bounce h-11 rounded-xl border-2 flex items-center justify-center transition-all duration-300"
                  :class="
                    i <= break10Removed
                      ? 'bg-stone-50 border-dashed border-stone-200 opacity-35 scale-90'
                      : 'bg-sky-50 border-sky-300 hover:bg-sky-100 cursor-pointer'
                  "
                  :disabled="stage !== 'step1'"
                  @click="onBalloonClick(i)"
                >
                  <svg v-if="i > break10Removed" viewBox="0 0 28 32" class="w-7 h-8">
                    <ellipse cx="14" cy="12" rx="9" ry="10.5" fill="#38BDF8" stroke="#0284C7" stroke-width="2" />
                    <path d="M11 8 C11 6, 13 5, 14 5" stroke="#E0F2FE" stroke-width="2" stroke-linecap="round" fill="none" />
                    <path d="M14 22.5 L12 25 L16 25 Z" fill="#0284C7" />
                    <path d="M14 25 C12 28, 16 29, 14 31" stroke="#64748B" stroke-width="1.5" fill="none" />
                  </svg>
                  <span v-else class="w-2.5 h-2.5 rounded-full bg-stone-200"></span>
                </button>
              </div>
              <div v-if="stage === 'step1'" class="mt-2 flex items-center justify-center gap-2">
                <button
                  type="button"
                  class="btn-bounce bg-sky-500 text-white text-xs font-extrabold px-4 py-1.5 rounded-xl shadow-2xs touch-hit-expand"
                  @click="removeOneBalloon"
                >
                  拿走 1 个 💨
                </button>
                <button
                  v-if="break10Removed > 0"
                  type="button"
                  class="btn-bounce bg-white text-stone-600 border border-stone-200 text-xs font-bold px-3 py-1.5 rounded-xl"
                  @click="restoreOneBalloon"
                >
                  放回 1 个
                </button>
              </div>
            </div>

            <!-- 散落个位气球 -->
            <div class="rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 p-3 flex flex-col justify-between">
              <div class="flex items-center justify-between text-xs font-extrabold mb-2">
                <span class="text-emerald-700">散落的 {{ break10.ones }} 个</span>
                <span v-if="stage !== 'step1'" class="text-emerald-800 bg-emerald-200 px-2 py-0.5 rounded-full">
                  合并：{{ break10.left }} + {{ break10.ones }}
                </span>
              </div>
              <div class="flex flex-wrap gap-2 min-h-[96px] items-center justify-center bg-white/90 rounded-xl p-2.5 border border-emerald-100">
                <span
                  v-for="i in break10.ones"
                  :key="'ones-' + i"
                  class="w-10 h-10 rounded-xl bg-emerald-50 border-2 border-emerald-300 flex items-center justify-center"
                  :class="{ 'animate-bounce': stage === 'done' }"
                >
                  <svg viewBox="0 0 28 32" class="w-7 h-8">
                    <ellipse cx="14" cy="12" rx="9" ry="10.5" fill="#34D399" stroke="#059669" stroke-width="2" />
                    <path d="M11 8 C11 6, 13 5, 14 5" stroke="#ECFDF5" stroke-width="2" stroke-linecap="round" fill="none" />
                    <path d="M14 22.5 L12 25 L16 25 Z" fill="#059669" />
                    <path d="M14 25 C12 28, 16 29, 14 31" stroke="#64748B" stroke-width="1.5" fill="none" />
                  </svg>
                </span>
              </div>
            </div>
          </div>

          <div class="bg-white/90 border border-rose-100 rounded-2xl px-4 py-2 text-xs sm:text-sm font-bold text-stone-600 flex flex-wrap items-center justify-center gap-2">
            <span>① 拆成 10 和 {{ break10.ones }}</span>
            <span>➔</span>
            <span :class="stage !== 'step1' ? 'text-sky-600 font-extrabold' : 'text-stone-400'">
              ② 10 - {{ stage === 'step1' ? break10Removed || '?' : break10.b }} = {{ stage === 'step1' ? 10 - break10Removed : break10.left }}
            </span>
            <span>➔</span>
            <span :class="stage === 'done' ? 'text-emerald-600 font-extrabold' : 'text-stone-400'">
              ③ {{ stage === 'step1' ? '?' : break10.left }} + {{ break10.ones }} = {{ stage === 'done' ? break10.ans : '?' }}
            </span>
          </div>
        </div>

        <!-- ========== 场景 4：天平比大小（DragonBox 思路：亲手放积木看天平倾斜/平衡） ========== -->
        <div v-else-if="topic === 'balance'" class="space-y-4">
          <div class="text-center flex items-center justify-center gap-3 flex-wrap">
            <span class="inline-block bg-white border-2 border-emerald-200 rounded-2xl px-5 py-2 text-2xl sm:text-3xl font-extrabold text-stone-800 shadow-2xs tabular-nums">
              {{ balance.left }}
              <span class="mx-2 text-emerald-600">{{ stage === 'done' ? balanceSign : '?' }}</span>
              {{ balance.right }}
            </span>
            <span
              class="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold border"
              :class="
                balance.left === balance.right
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                  : balance.left > balance.right
                    ? 'bg-sky-100 text-sky-800 border-sky-300'
                    : 'bg-rose-100 text-rose-800 border-rose-300'
              "
            >
              {{ balance.left === balance.right ? '平衡一样重' : balance.left > balance.right ? '左边更重' : '右边更重' }}
            </span>
          </div>

          <!-- SVG 动态天平 -->
          <div class="bg-white/90 border-2 border-emerald-100 rounded-2xl p-3">
            <svg viewBox="0 0 320 140" class="w-full h-36 overflow-visible">
              <!-- 底座与立柱 -->
              <rect x="115" y="122" width="90" height="12" rx="6" fill="#D6D3D1" stroke="#78716C" stroke-width="2" />
              <rect x="154" y="42" width="12" height="82" rx="4" fill="#A8A29E" stroke="#57534E" stroke-width="2" />
              <circle cx="160" cy="42" r="9" fill="#F59E0B" stroke="#B45309" stroke-width="2" />

              <!-- 旋转横梁 -->
              <g
                :style="{
                  transform: `rotate(${balanceTilt}deg)`,
                  transformOrigin: '160px 42px',
                  transition: 'transform 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)',
                }"
              >
                <rect x="50" y="37" width="220" height="10" rx="5" fill="#FBBF24" stroke="#B45309" stroke-width="2" />
                <!-- 左托盘 -->
                <line x1="68" y1="47" x2="68" y2="86" stroke="#78716C" stroke-width="2.5" />
                <path d="M 32 86 Q 68 102 104 86 Z" fill="#BAE6FD" stroke="#0284C7" stroke-width="2" />
                <text x="68" y="80" text-anchor="middle" font-size="18" font-weight="800" fill="#0369A1">{{ balance.left }}</text>
                <!-- 右托盘 -->
                <line x1="252" y1="47" x2="252" y2="86" stroke="#78716C" stroke-width="2.5" />
                <path d="M 216 86 Q 252 102 288 86 Z" fill="#FECDD3" stroke="#E11D48" stroke-width="2" />
                <text x="252" y="80" text-anchor="middle" font-size="18" font-weight="800" fill="#BE123C">{{ balance.right }}</text>
              </g>
            </svg>
          </div>

          <!-- 亲手增减积木 -->
          <div class="grid grid-cols-2 gap-3">
            <div class="bg-sky-50 border-2 border-sky-200 rounded-2xl p-2.5 text-center space-y-1.5">
              <div class="text-xs font-extrabold text-sky-800">左边放积木（{{ balance.left }}）</div>
              <div class="flex items-center justify-center gap-2">
                <button type="button" class="btn-bounce w-9 h-9 rounded-xl bg-white border border-sky-300 font-extrabold text-sky-700" @click="adjustBalance('left', -1)">−</button>
                <button type="button" class="btn-bounce w-9 h-9 rounded-xl bg-sky-500 text-white font-extrabold" @click="adjustBalance('left', 1)">+</button>
              </div>
            </div>
            <div class="bg-rose-50 border-2 border-rose-200 rounded-2xl p-2.5 text-center space-y-1.5">
              <div class="text-xs font-extrabold text-rose-800">右边放积木（{{ balance.right }}）</div>
              <div class="flex items-center justify-center gap-2">
                <button type="button" class="btn-bounce w-9 h-9 rounded-xl bg-white border border-rose-300 font-extrabold text-rose-700" @click="adjustBalance('right', -1)">−</button>
                <button type="button" class="btn-bounce w-9 h-9 rounded-xl bg-rose-500 text-white font-extrabold" @click="adjustBalance('right', 1)">+</button>
              </div>
            </div>
          </div>
        </div>

        <!-- ========== 场景 3：乘法积木点一点 ========== -->
        <div v-else class="space-y-4">
          <div class="text-center">
            <span class="inline-block bg-white border-2 border-amber-200 rounded-2xl px-5 py-2 text-2xl sm:text-3xl font-extrabold text-stone-800 shadow-2xs">
              {{ mul.rows }} × {{ mul.cols }} = <span class="text-amber-600">{{ stage === 'done' ? mul.ans : '?' }}</span>
            </span>
          </div>

          <div class="bg-white/90 border-2 border-amber-200 rounded-2xl p-4 space-y-3">
            <div class="flex items-center justify-between text-xs font-extrabold">
              <span class="text-amber-800">🧱 已摆出 {{ mulBuiltRows }} / {{ mul.rows }} 排（每排 {{ mul.cols }} 个）</span>
              <span class="text-sky-700">当前共 {{ mulBuiltRows * mul.cols }} 个</span>
            </div>

            <div class="space-y-2 min-h-[120px] flex flex-col justify-center">
              <div
                v-for="r in mul.rows"
                :key="'row-' + r"
                class="flex items-center justify-center gap-2 transition-all duration-300"
                :class="r <= mulBuiltRows ? 'opacity-100 scale-100' : 'opacity-25 scale-95'"
              >
                <span class="text-[11px] font-bold text-stone-400 w-10 text-right">第{{ r }}排</span>
                <div class="flex gap-1.5">
                  <span
                    v-for="c in mul.cols"
                    :key="'c-' + r + '-' + c"
                    class="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border-2 flex items-center justify-center transition-all"
                    :class="r <= mulBuiltRows ? 'bg-amber-200 border-amber-400 shadow-2xs animate-pop' : 'bg-stone-100 border-dashed border-stone-300'"
                  >
                    <svg v-if="r <= mulBuiltRows" viewBox="0 0 24 24" class="w-5 h-5">
                      <rect x="3" y="5" width="18" height="14" rx="4" fill="#F59E0B" stroke="#B45309" stroke-width="1.8" />
                      <rect x="6" y="7.5" width="5" height="3" rx="1.5" fill="#FEF3C7" />
                    </svg>
                  </span>
                </div>
              </div>
            </div>

            <div v-if="stage === 'step1'" class="flex items-center justify-center gap-2 pt-1">
              <button
                class="btn-bounce bg-amber-500 text-white font-extrabold px-6 py-2.5 rounded-2xl text-sm shadow-sm"
                @click="addMulRow"
              >
                ➕ 再摆一排（+{{ mul.cols }}）
              </button>
              <button
                v-if="mulBuiltRows > 0"
                type="button"
                class="btn-bounce bg-white border border-stone-200 text-stone-600 font-bold px-3.5 py-2.5 rounded-2xl text-xs"
                @click="mulBuiltRows = Math.max(0, mulBuiltRows - 1)"
              >
                退回 1 排
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- 右侧：我问你答互动操作台 (5 cols) -->
      <div class="lg:col-span-5 bg-white border-4 border-sky-200 rounded-3xl p-5 shadow-sm space-y-4">
        <div class="flex items-center justify-between">
          <span class="text-xs font-extrabold text-sky-600 bg-sky-50 px-3 py-1 rounded-full">
            {{ stage === 'done' ? '🎉 本题通关' : stage === 'step1' ? '第 1 步 · 动手想一想' : '第 2 步 · 算出最后结果' }}
          </span>
          <span class="text-xs font-bold text-amber-600">通关 +3⭐</span>
        </div>

        <template v-if="stage !== 'done'">
          <div class="text-base font-extrabold text-stone-800 leading-snug">
            {{ questionText }}
          </div>

          <div v-if="topic === 'make10' && stage === 'step1'" class="bg-amber-50 border-2 border-amber-200 rounded-2xl p-4 text-center space-y-2">
            <div class="text-3xl">👈</div>
            <div class="text-sm font-extrabold text-amber-800">
              先点左边的红苹果，把 10 格框凑满！
            </div>
            <div class="text-xs font-bold text-amber-700 tabular-nums">
              进度：{{ make10.a + make10Added }} / 10（还差 {{ make10Remaining }} 个）
            </div>
          </div>

          <div v-else-if="topic === 'break10' && stage === 'step1'" class="bg-sky-50 border-2 border-sky-200 rounded-2xl p-4 text-center space-y-2">
            <div class="text-3xl">👈</div>
            <div class="text-sm font-extrabold text-sky-800">
              先从左边 10 个气球里拿走 {{ break10.b }} 个！
            </div>
            <div class="text-xs font-bold text-sky-700 tabular-nums">
              进度：已拿走 {{ break10Removed }} / {{ break10.b }} 个
            </div>
          </div>

          <div v-else-if="topic === 'mul' && stage === 'step1'" class="bg-amber-50 border-2 border-amber-200 rounded-2xl p-4 text-center space-y-2">
            <div class="text-3xl">👆</div>
            <div class="text-sm font-extrabold text-amber-800">先在左边点「➕ 再摆一排」，把 {{ mul.rows }} 排全部摆出来！</div>
          </div>

          <div v-else-if="topic === 'balance'" class="grid grid-cols-3 gap-1.5 sm:gap-3">
            <button
              v-for="s in ['>', '=', '<']"
              :key="s"
              type="button"
              class="btn-bounce py-5 rounded-2xl border-2 text-3xl font-extrabold transition"
              :class="wrongOption === s ? 'bg-rose-100 border-rose-400 text-rose-700 animate-shake' : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-900'"
              @click="answerBalance(s)"
            >
              {{ s }}
            </button>
          </div>

          <div v-else class="grid grid-cols-2 gap-3">
            <button
              v-for="opt in currentOptions"
              :key="opt"
              class="btn-bounce py-4 rounded-2xl border-2 text-2xl font-extrabold transition"
              :class="wrongOption === opt ? 'bg-rose-100 border-rose-400 text-rose-700 animate-shake' : 'bg-sky-50 hover:bg-sky-100 border-sky-200 text-sky-900'"
              @click="answerStep(opt)"
            >
              {{ opt }}
            </button>
          </div>
        </template>

        <template v-else>
          <div class="text-center py-3 space-y-3">
            <div class="text-5xl animate-bounce">🏆</div>
            <div class="text-xl font-extrabold text-emerald-700">太棒了！完全听懂啦！</div>
            <p class="text-xs text-stone-500">奖励 +3⭐，小步龙又长经验啦！</p>
            <button
              class="btn-bounce w-full py-3.5 rounded-2xl bg-gradient-to-r from-indigo-500 to-sky-500 text-white font-extrabold text-base shadow-md"
              @click="replayScene"
            >
              🚀 再来一题新动画
            </button>
          </div>
        </template>

        <div class="min-h-[24px] text-center text-sm font-extrabold" :class="feedbackCls">{{ feedbackText }}</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, defineAsyncComponent, onMounted, onDeactivated, onBeforeUnmount } from 'vue'
import { useManagedTimers } from '../composables/useManagedTimers.js'
import { store, activeTerm, recordStat, rewardStars } from '../store/app.js'
import { ui, launchConfetti } from '../store/ui.js'
import { petInfo } from '../utils/game.js'
import { speak, stopSpeaking, playCorrectSound, playWrongSound, playCelebrateSound, playClickSfx, playMagicMergeSound } from '../utils/audio.js'
import ScrollPillBar from './common/ScrollPillBar.vue'
import { NEW_LAB_IDS, parseGradeNum, sortTopicsForGrade } from './math-interactive/topicsConfig.js'

const NEW_LAB_COMPONENTS = {
  bond: defineAsyncComponent(() => import('./math-interactive/NumberBondLab.vue')),
  frog_line: defineAsyncComponent(() => import('./math-interactive/FrogNumberLineLab.vue')),
  sticks: defineAsyncComponent(() => import('./math-interactive/BundleSticksLab.vue')),
  cookie_div: defineAsyncComponent(() => import('./math-interactive/CookieDivisionLab.vue')),
  pizza_frac: defineAsyncComponent(() => import('./math-interactive/PizzaFractionLab.vue')),
  geo_cut: defineAsyncComponent(() => import('./math-interactive/GeometryCutLab.vue')),
  eq_balance: defineAsyncComponent(() => import('./math-interactive/EquationBalanceLab.vue')),
}

const currentGradeNum = computed(() => parseGradeNum(activeTerm.value))
const sortedTopics = computed(() => sortTopicsForGrade(currentGradeNum.value))
const TOPICS = sortedTopics

const topic = ref('make10')
const isNewLab = computed(() => NEW_LAB_IDS.has(topic.value))
const activeNewLabComponent = computed(() => NEW_LAB_COMPONENTS[topic.value] || null)
const replayKey = ref(0)
const newLabTeacherLine = ref('跟着引导亲手操作，边玩边懂算理！')
const stage = ref('step1') // step1 | step2 | done
const autoVoice = ref(true)
const speakingNow = ref(false)
const wrongOption = ref(null)
const feedbackText = ref('')
const feedbackCls = ref('')

const activePetInfo = computed(() => petInfo(store.profile?.pet || {}))
const petAssetUrl = computed(() => activePetInfo.value.assetUrl)
const activePetName = computed(() => activePetInfo.value.name || '小步龙')

// 题目数据
const make10 = ref({ a: 8, b: 5, need: 2, rem: 3, sum: 13 })
const make10Added = ref(0)
const make10Remaining = computed(() => Math.max(0, 10 - (make10.value.a + make10Added.value)))
const break10 = ref({ a: 13, b: 5, ones: 3, left: 5, ans: 8 })
const break10Removed = ref(0)
const break10NeedMore = computed(() => Math.max(0, break10.value.b - break10Removed.value))
const mul = ref({ rows: 3, cols: 4, ans: 12 })
const mulBuiltRows = ref(0)
const balance = ref({ left: 7, right: 4 })
const balanceDirty = ref(false)
const balanceSign = computed(() =>
  balance.value.left > balance.value.right ? '>' : balance.value.left < balance.value.right ? '<' : '=',
)
const balanceTilt = computed(() => {
  const diff = balance.value.right - balance.value.left
  return Math.max(-14, Math.min(14, diff * 3))
})

let voiceTimer = null

function say(text) {
  if (!autoVoice.value || !text) return
  speakingNow.value = true
  speak(text, 'zh-CN', 0.92)
  clearTimeout(voiceTimer)
  voiceTimer = setTimeout(() => {
    speakingNow.value = false
  }, Math.min(5000, Math.max(1500, text.length * 180)))
}

function toggleAutoVoice() {
  autoVoice.value = !autoVoice.value
  if (!autoVoice.value) {
    stopSpeaking()
    speakingNow.value = false
  } else {
    speakCurrentPrompt()
  }
}

function genMake10() {
  const a = [9, 8, 7, 6][Math.floor(Math.random() * 4)]
  const need = 10 - a
  const rem = Math.floor(Math.random() * 5) + 1
  const b = need + rem
  make10.value = { a, b, need, rem, sum: 10 + rem }
  make10Added.value = 0
}

function addOneToTenFrame() {
  if (topic.value !== 'make10' || stage.value !== 'step1') return
  if (make10.value.a + make10Added.value >= 10) return
  if (make10Added.value >= make10.value.b) return
  playClickSfx()
  make10Added.value++
  const cur = make10.value.a + make10Added.value
  if (cur === 10) {
    playMagicMergeSound()
    recordStat('math', true)
    stage.value = 'step2'
    feedbackText.value = '✨ 满 10 啦！合体变成一根十棒！'
    feedbackCls.value = 'text-amber-600'
    say(`凑满十啦！旁边还剩 ${make10.value.rem} 个，十加 ${make10.value.rem} 等于几？`)
  } else {
    say(`${cur}`)
  }
}

function removeOneFromTenFrame() {
  if (topic.value !== 'make10' || stage.value !== 'step1' || make10Added.value <= 0) return
  playClickSfx()
  make10Added.value--
}

function onSlotClick(idx) {
  if (stage.value !== 'step1') return
  const cur = make10.value.a + make10Added.value
  if (idx > cur) addOneToTenFrame()
  else if (idx > make10.value.a) removeOneFromTenFrame()
}

function genBreak10() {
  const ones = Math.floor(Math.random() * 6) + 1
  const b = Math.min(9, ones + Math.floor(Math.random() * 4) + 2)
  const a = 10 + ones
  break10.value = { a, b, ones, left: 10 - b, ans: a - b }
  break10Removed.value = 0
}

function removeOneBalloon() {
  if (topic.value !== 'break10' || stage.value !== 'step1') return
  if (break10Removed.value >= break10.value.b) return
  playClickSfx()
  break10Removed.value++
  if (break10Removed.value === break10.value.b) {
    playMagicMergeSound()
    recordStat('math', true)
    stage.value = 'step2'
    feedbackText.value = `✨ 拿走 ${break10.value.b} 个啦！还剩 ${break10.value.left} 个！`
    feedbackCls.value = 'text-sky-600'
    say(`拿走 ${break10.value.b} 个啦！剩下 ${break10.value.left} 加 ${break10.value.ones} 等于几？`)
  } else {
    say(`拿走${break10Removed.value}个`)
  }
}

function restoreOneBalloon() {
  if (topic.value !== 'break10' || stage.value !== 'step1' || break10Removed.value <= 0) return
  playClickSfx()
  break10Removed.value--
}

function onBalloonClick(i) {
  if (stage.value !== 'step1') return
  if (i > break10Removed.value) removeOneBalloon()
  else restoreOneBalloon()
}

function genMul() {
  const rows = Math.floor(Math.random() * 3) + 2 // 2~4 排，屏幕展示清楚
  const cols = Math.floor(Math.random() * 4) + 2 // 2~5 个
  mul.value = { rows, cols, ans: rows * cols }
  mulBuiltRows.value = 0
}

function selectTopic(id) {
  stopSpeaking()
  topic.value = id
  ui.sub.mathTopic = id
  replayScene()
}

function genBalance() {
  balance.value = {
    left: Math.floor(Math.random() * 12) + 1,
    right: Math.floor(Math.random() * 12) + 1,
  }
  balanceDirty.value = false
}

function adjustBalance(side, delta) {
  playClickSfx()
  balanceDirty.value = true
  const next = Math.max(0, Math.min(20, balance.value[side] + delta))
  balance.value = { ...balance.value, [side]: next }
}

function answerBalance(sign) {
  if (sign === balanceSign.value) {
    stage.value = 'done'
    playMagicMergeSound()
    if (!balanceDirty.value) {
      recordStat('math', true)
      rewardStars(3, 'math')
      feedbackText.value = `🎉 答对啦！${balance.value.left} ${sign} ${balance.value.right} (+3⭐)`
    } else {
      feedbackText.value = `✨ 探索成功！${balance.value.left} ${sign} ${balance.value.right}（自由调节模式不重复发星）`
    }
    feedbackCls.value = 'text-emerald-600'
    playCelebrateSound()
    launchConfetti()
    speakCurrentPrompt()
  } else {
    wrongOption.value = sign
    playWrongSound()
    recordStat('math', false)
    feedbackText.value = '💡 看看左边还是右边沉下去啦'
    feedbackCls.value = 'text-rose-500'
    setTimeoutSafe(() => {
      if (wrongOption.value === sign) wrongOption.value = null
    }, 600)
  }
}

function onNewLabTeacher(line) {
  newLabTeacherLine.value = line || ''
  say(line)
}

function speakNewLabLine() {
  say(newLabTeacherLine.value)
}

function onNewLabComplete({ stars = 3, knowledgeKey = null } = {}) {
  playCelebrateSound()
  launchConfetti()
  recordStat('math', true, knowledgeKey)
  rewardStars(stars, 'math')
}

function onNewLabWrong({ knowledgeKey = null } = {}) {
  playWrongSound()
  recordStat('math', false, knowledgeKey)
}

function replayScene() {
  stopSpeaking()
  stage.value = 'step1'
  wrongOption.value = null
  feedbackText.value = ''
  if (isNewLab.value) {
    replayKey.value++
    return
  }
  if (topic.value === 'make10') genMake10()
  else if (topic.value === 'break10') genBreak10()
  else if (topic.value === 'balance') genBalance()
  else genMul()
  speakCurrentPrompt()
}

const teacherLine = computed(() => {
  if (topic.value === 'make10') {
    const m = make10.value
    if (stage.value === 'step1') return `点右边的苹果，放进 10 格框里凑满 10！`
    if (stage.value === 'step2') return `满 10 啦！旁边还剩 ${m.rem} 个，10 加 ${m.rem} 等于几？`
    return `${m.a} + ${m.b} = ${m.sum}！凑十完成！`
  }
  if (topic.value === 'break10') {
    const k = break10.value
    if (stage.value === 'step1') return `点左边 10 个气球，拿走 ${k.b} 个！`
    if (stage.value === 'step2') return `拿走 ${k.b} 个剩 ${k.left} 个，加上散落的 ${k.ones} 个等于几？`
    return `${k.a} - ${k.b} = ${k.ans}！破十完成！`
  }
  if (topic.value === 'balance') {
    if (stage.value === 'done') return `${balance.value.left} ${balanceSign.value} ${balance.value.right}，你真棒！`
    return `看一看天平哪边更沉？你也可以自己点加减放积木！`
  }
  const x = mul.value
  if (stage.value === 'step1') return `我们要算 ${x.rows} 乘 ${x.cols}，请你点一点“再摆一排”，摆出 ${x.rows} 排积木！`
  if (stage.value === 'step2') return `摆好啦！一共有 ${x.rows} 排，每排有 ${x.cols} 块积木，一共有多少块积木呢？`
  return `太厉害了！${x.rows} 个 ${x.cols} 相加就是 ${x.rows} 乘 ${x.cols} 等于 ${x.ans}！`
})

const questionText = computed(() => {
  if (topic.value === 'make10') {
    return stage.value === 'step1'
      ? `问：${make10.value.a} 还需要几个才能凑成 10？`
      : `问：凑成 10 后，10 + ${make10.value.rem} = ?`
  }
  if (topic.value === 'break10') {
    return stage.value === 'step1'
      ? `问：先算 10 - ${break10.value.b} = ?`
      : `问：剩下的 ${break10.value.left} 加上散落的 ${break10.value.ones}，等于多少？`
  }
  if (topic.value === 'balance') {
    return `问：${balance.value.left} 和 ${balance.value.right} 比，中间填哪个符号？`
  }
  return `问：${mul.value.rows} × ${mul.value.cols} 一共有多少块积木？`
})

const currentOptions = computed(() => {
  let ans = 0
  if (topic.value === 'make10') {
    ans = stage.value === 'step1' ? make10.value.need : make10.value.sum
  } else if (topic.value === 'break10') {
    ans = stage.value === 'step1' ? break10.value.left : break10.value.ans
  } else {
    ans = mul.value.ans
  }
  const set = new Set([ans])
  let guard = 0
  while (set.size < 4 && guard++ < 30) {
    const d = Math.floor(Math.random() * 7) - 3
    if (d !== 0 && ans + d > 0) set.add(ans + d)
  }
  return [...set].sort((a, b) => a - b)
})

function speakCurrentPrompt() {
  say(teacherLine.value)
}

function addMulRow() {
  if (mulBuiltRows.value >= mul.value.rows) return
  playClickSfx()
  mulBuiltRows.value++
  const curTotal = mulBuiltRows.value * mul.value.cols
  say(`${mulBuiltRows.value} 个 ${mul.value.cols} 是 ${curTotal}`)
  if (mulBuiltRows.value >= mul.value.rows) {
    stage.value = 'step2'
    setTimeoutSafe(() => speakCurrentPrompt(), 900)
  }
}

function answerStep(opt) {
  let expected = 0
  if (topic.value === 'make10') {
    expected = stage.value === 'step1' ? make10.value.need : make10.value.sum
  } else if (topic.value === 'break10') {
    expected = stage.value === 'step1' ? break10.value.left : break10.value.ans
  } else {
    expected = mul.value.ans
  }

  if (opt === expected) {
    playCorrectSound()
    recordStat('math', true)
    if (stage.value === 'step1') {
      stage.value = 'step2'
      feedbackText.value = '✅ 太棒了！看左边动画变化~'
      feedbackCls.value = 'text-emerald-600'
      speakCurrentPrompt()
    } else {
      stage.value = 'done'
      feedbackText.value = '🎉 回答正确！+3⭐'
      feedbackCls.value = 'text-emerald-600'
      rewardStars(3, 'math')
      playCelebrateSound()
      launchConfetti()
      speakCurrentPrompt()
    }
  } else {
    wrongOption.value = opt
    playWrongSound()
    recordStat('math', false)
    feedbackText.value = '💡 再数一数左边的魔法框/气球哦'
    feedbackCls.value = 'text-rose-500'
    say('再仔细数一数左边的画面哦')
    setTimeoutSafe(() => {
      if (wrongOption.value === opt) wrongOption.value = null
    }, 600)
  }
}

watch(
  () => ui.sub.mathTopic,
  (next) => {
    if (next && sortedTopics.value.some((t) => t.id === next) && topic.value !== next) {
      topic.value = next
      replayScene()
    }
  },
)

onMounted(() => {
  if (ui.sub.mathTopic && sortedTopics.value.some((t) => t.id === ui.sub.mathTopic)) {
    topic.value = ui.sub.mathTopic
  } else {
    topic.value = sortedTopics.value[0]?.id || 'make10'
  }
  replayScene()
})

const { setTimeoutSafe, clearAll: clearManagedTimers } = useManagedTimers()

onDeactivated(() => {
  clearTimeout(voiceTimer)
  clearManagedTimers()
  stopSpeaking()
})

onBeforeUnmount(() => {
  clearTimeout(voiceTimer)
  clearManagedTimers()
  stopSpeaking()
})
</script>
