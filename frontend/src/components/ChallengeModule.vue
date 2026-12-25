<template>
  <section class="space-y-4">
    <SpriteDefs />
    <!-- ================= 地图页 ================= -->
    <template v-if="phase === 'map'">
      <div class="bg-white border-4 border-violet-200 rounded-3xl p-4 sm:p-5 shadow-sm">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 class="text-xl font-extrabold text-violet-900">🎮 课程冒险</h3>
            <p class="text-xs text-stone-500 mt-1">{{ termLabel }} · 跟着课本目录一关一关闯</p>
          </div>
          <div v-if="hasToc" class="text-right bg-violet-50 border border-violet-100 rounded-2xl px-3 py-2">
            <div class="text-xs font-bold text-stone-500">已通关 {{ clearedCount }} / {{ totalPlayable }} 关</div>
            <div class="text-sm font-extrabold text-amber-600">共 ⭐{{ totalStars }}</div>
          </div>
        </div>

        <div
          v-if="!hasToc"
          class="mt-4 bg-stone-50 border-2 border-dashed border-stone-200 rounded-2xl p-6 text-center text-sm font-bold text-stone-400"
        >
          这本教材的闯关地图还在准备中，先去一年级上册 / 下册闯关吧
        </div>

        <div v-else class="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 mt-4">
          <button
            v-for="s in subjects"
            :key="s.id"
            :data-subject="s.id"
            class="btn-bounce justify-center sm:justify-start px-3 py-2.5 rounded-2xl border-2 text-sm font-extrabold flex items-center gap-1.5"
            :class="
              activeSubject === s.id
                ? 'bg-violet-500 border-violet-500 text-white shadow-sm'
                : 'bg-white border-stone-200 text-stone-600'
            "
            @click="activeSubject = s.id"
          >
            <span>{{ s.icon }} {{ s.label }}</span>
            <span class="text-[11px] font-bold opacity-80">{{ subjectProgressText(s) }}</span>
          </button>
        </div>

        <div class="text-[11px] text-stone-500 border-t border-stone-100 pt-2.5 mt-3 flex items-center gap-3 flex-wrap">
          <span class="font-bold text-stone-400">自由练习入口：</span>
          <button type="button" class="text-violet-600 hover:underline font-bold" @click="switchTab('math')">🧮 数学乐园</button>
          <button type="button" class="text-violet-600 hover:underline font-bold" @click="switchTab('chinese')">📖 语文城堡</button>
          <button type="button" class="text-violet-600 hover:underline font-bold" @click="switchTab('english')">🔤 英语岛</button>
        </div>
      </div>

      <template v-if="hasToc && currentSubject">
        <div
          v-if="!currentSubject.groups.length || !subjectPlayable(currentSubject)"
          class="bg-white border-2 border-dashed border-stone-200 rounded-2xl p-6 text-center text-sm font-bold text-stone-400"
        >
          本学期「{{ currentSubject.label }}」闯关关卡还在准备中，先去其他科目挑战吧
        </div>
        <div
          v-for="g in currentSubject.groups"
          :key="g.id"
          class="bg-white border-2 border-stone-200 rounded-2xl p-4"
        >
          <div class="flex items-center justify-between gap-2 mb-3">
            <h4 class="font-extrabold text-stone-700 text-sm">{{ g.title }}</h4>
            <span class="text-[11px] font-bold text-stone-400 shrink-0">{{ groupProgressText(g) }}</span>
          </div>

          <div v-if="!g.items.length" class="text-xs font-bold text-stone-400 py-3 text-center">
            这个板块暂时没有可闯的关卡
          </div>

          <div v-else class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5">
            <button
              v-for="lv in g.items"
              :key="lv.key"
              :data-level="lv.key"
              class="btn-bounce text-left rounded-2xl border-2 p-3 min-h-[92px] flex flex-col justify-between transition-colors"
              :class="cardClass(lv)"
              @click="onLevelClick(lv)"
            >
              <div>
                <div class="flex items-start gap-1.5">
                  <span class="text-[10px] font-extrabold text-stone-400 mt-0.5 shrink-0">{{ stationLabel(lv) }}</span>
                  <div class="text-xs sm:text-sm font-extrabold leading-snug break-words line-clamp-2">{{ lv.title }}</div>
                </div>
                <div v-if="lv.subtitle" class="text-[10px] font-bold text-stone-400 mt-0.5 leading-tight">
                  {{ lv.subtitle }}
                </div>
              </div>
              <div class="mt-2 flex items-center justify-between gap-1 flex-wrap">
                <span v-if="!lv.playable" class="text-[10px] font-bold text-stone-400">待补充</span>
                <span v-else-if="!isUnlocked(lv)" class="text-[10px] font-bold text-stone-400">🔒 先过上一关</span>
                <span v-else class="text-sm text-amber-400 tracking-tight">{{ starText(lv) }}</span>
                <span
                  v-if="toyForLevel(lv)"
                  role="button"
                  tabindex="0"
                  class="text-[10px] font-extrabold px-2 py-0.5 rounded-full border transition hover:scale-105"
                  :class="toyForLevel(lv).badgeCls"
                  @click.stop="openToy(toyForLevel(lv))"
                  @keydown.enter.stop="openToy(toyForLevel(lv))"
                >
                  {{ toyForLevel(lv).label }}
                </span>
              </div>
            </button>
          </div>
        </div>

        <!-- 古诗拓展闯关：直接解锁仓库里一上～六下全部 116 首古诗 -->
        <div v-if="activeSubject === 'poem'" class="bg-white border-2 border-orange-200 rounded-2xl p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 class="font-extrabold text-orange-900 text-sm">🏮 拓展古诗闯关（全年级 116 首）</h4>
              <p class="text-[11px] text-stone-500 mt-0.5">点选年级自由挑战接句与补字，不受本学期进度限制</p>
            </div>
            <span class="text-[11px] font-bold text-orange-700 bg-orange-50 px-2.5 py-0.5 rounded-full border border-orange-200">
              {{ extraPoemsList.length }} 首可玩
            </span>
          </div>

          <ScrollPillBar
            :active-key="extraPoemTerm"
            fade-from-class="from-white"
            track-class="flex gap-1.5 pb-1"
          >
            <button
              v-for="t in POEM_EXTRA_TERMS"
              :key="t.id"
              :data-pill-active="extraPoemTerm === t.id ? 'true' : undefined"
              type="button"
              class="btn-bounce shrink-0 px-2.5 py-1.5 rounded-xl text-xs font-extrabold border-2 touch-hit-expand"
              :class="extraPoemTerm === t.id ? 'bg-orange-500 border-orange-500 text-white' : 'bg-white border-orange-100 text-orange-700 hover:bg-orange-50'"
              @click="loadExtraPoemTerm(t.id)"
            >
              {{ t.label }}
            </button>
          </ScrollPillBar>

          <div v-if="extraPoemLoading" class="text-center text-xs font-bold text-orange-500 py-4">加载古诗中...</div>
          <div v-else class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5">
            <button
              v-for="(lv, idx) in extraPoemLevels"
              :key="lv.key"
              type="button"
              class="btn-bounce text-left rounded-2xl border-2 p-3 min-h-[92px] flex flex-col justify-between transition-colors"
              :class="starsOf(lv) >= 1 ? 'bg-amber-50 border-amber-300 text-stone-800' : 'bg-orange-50/40 border-orange-200 text-stone-800 hover:border-orange-400'"
              @click="startExtraPoemLevel(lv)"
            >
              <div>
                <div class="flex items-start gap-1.5">
                  <span class="text-[10px] font-extrabold text-orange-400 mt-0.5 shrink-0">{{ String(idx + 1).padStart(2, '0') }}</span>
                  <div class="text-xs sm:text-sm font-extrabold leading-snug break-words line-clamp-2">{{ lv.title }}</div>
                </div>
                <div class="text-[10px] font-bold text-stone-400 mt-0.5 truncate">{{ lv.subtitle }}</div>
              </div>
              <div class="mt-2 flex items-center justify-between gap-1 flex-wrap">
                <span class="text-xs tracking-tight">{{ starText(lv) }}</span>
                <span
                  role="button"
                  tabindex="0"
                  class="text-[10px] font-extrabold px-2 py-0.5 rounded-full border bg-orange-50 border-orange-300 text-orange-700"
                  @click.stop="openToy({ tab: 'chinese', sub: 'poem' })"
                  @keydown.enter.stop="openToy({ tab: 'chinese', sub: 'poem' })"
                >
                  🎋 跟读讲解
                </span>
              </div>
            </button>
          </div>
        </div>
      </template>
    </template>

    <!-- ================= 答题页 ================= -->
    <template v-else-if="phase === 'quiz' && currentQ">
      <div class="bg-white border-4 border-violet-200 rounded-3xl p-5 shadow-sm">
        <div class="flex items-center justify-between gap-2">
          <button
            class="btn-bounce bg-stone-100 text-stone-600 font-extrabold text-xs px-3 py-2 rounded-xl border-2 border-stone-200"
            @click="exitQuiz"
          >
            ✕ 返回地图
          </button>
          <div class="text-xs font-extrabold text-stone-500">第 {{ qIndex + 1 }} / {{ questions.length }} 题</div>
        </div>
        <div class="mt-2 text-center text-xs font-bold text-violet-600">{{ quizLevel?.title }}</div>

        <!-- 关卡目标条 + 连击 -->
        <div
          data-testid="challenge-goal"
          class="mt-2 flex items-center gap-2 bg-violet-50 border border-violet-100 rounded-2xl px-3 py-2"
        >
          <img :src="petAssetUrl" alt="小步龙" class="w-8 h-8 object-contain shrink-0 pointer-events-none" draggable="false" />
          <span class="text-xs font-extrabold text-violet-800 leading-snug">{{ goalText }}</span>
          <span
            v-if="combo >= 2"
            data-testid="challenge-combo"
            class="ml-auto shrink-0 bg-amber-100 border border-amber-300 text-amber-700 text-[11px] font-extrabold px-2 py-1 rounded-full animate-pop"
          >
            🔥 连击 ×{{ combo }}
          </span>
          <button
            v-else-if="toyForLevel(quizLevel)"
            type="button"
            class="btn-bounce ml-auto shrink-0 text-[11px] font-extrabold px-2.5 py-1 rounded-full border touch-hit-expand"
            :class="toyForLevel(quizLevel).badgeCls"
            @click="openToy(toyForLevel(quizLevel))"
          >
            {{ toyForLevel(quizLevel).label }} →
          </button>
        </div>

        <!-- 数学：过河搭桥 -->
        <div
          v-if="levelMode === 'math_bridge'"
          data-testid="bridge"
          class="mt-3 bg-sky-50 border-2 border-sky-100 rounded-2xl p-3"
        >
          <div class="flex items-center gap-1.5">
            <span class="text-xl shrink-0">🌳</span>
            <div
              class="grid flex-1 gap-1"
              :style="{ gridTemplateColumns: `repeat(${questions.length}, minmax(0, 1fr))` }"
            >
              <div
                v-for="(q, i) in questions"
                :key="i"
                :data-plank-state="plankState(i)"
                class="h-7 rounded-lg border-2 flex items-center justify-center text-xs font-extrabold"
                :class="plankClass(i)"
              >
                {{ plankLabel(i) }}
              </div>
            </div>
            <span class="text-xl shrink-0">🏁</span>
          </div>
          <div class="mt-1.5 flex items-center justify-between text-[11px] font-bold text-sky-700">
            <span class="inline-flex items-center gap-1"><img :src="petAssetUrl" alt="小步龙" class="w-5 h-5 object-contain inline-block" draggable="false" /> 小步龙：已铺好 {{ resolvedCount }} / {{ questions.length }} 块桥板</span>
            <span>🌊 过河搭桥</span>
          </div>
        </div>

        <!-- 题干区（按玩法换皮肤） -->
        <div
          class="mt-3 border-2 rounded-2xl p-5 min-h-[120px] flex flex-col items-center justify-center text-center"
          :class="promptPanelClass"
        >
          <div class="text-[11px] font-extrabold mb-1 text-stone-500">{{ promptTag }}</div>
          <div
            data-testid="challenge-prompt"
            class="font-extrabold text-stone-800 whitespace-pre-wrap break-words"
            :class="promptTextClass"
          >
            {{ currentQ.prompt }}
          </div>
          <button
            v-if="currentQ.audioText"
            class="btn-bounce mt-3 bg-white border-2 border-violet-300 text-violet-700 font-extrabold px-5 py-2.5 rounded-2xl text-sm shadow-sm"
            @click="playQuestionAudio"
          >
            🔊 听一听
          </button>
          <div
            v-if="currentQ.visual"
            class="mt-3 w-full max-w-lg max-h-[34dvh] sm:max-h-[42dvh] flex items-center justify-center overflow-hidden [&>svg]:max-h-[32dvh] sm:[&>svg]:max-h-[40dvh] [&>svg]:w-auto [&>svg]:max-w-full"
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
            />
            <SceneVisuals
              v-else
              :component="currentQ.visual.component"
              :props-data="currentQ.visual.props"
            />
          </div>
          <span
            v-if="currentQ.difficultyLabel"
            class="mt-2 inline-block text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border"
            :class="currentQ.difficulty === 3 ? 'bg-rose-50 border-rose-200 text-rose-600' : currentQ.difficulty === 2 ? 'bg-amber-50 border-amber-200 text-amber-700' : 'bg-emerald-50 border-emerald-200 text-emerald-700'"
          >
            {{ currentQ.difficultyLabel }}
          </span>
        </div>

        <!-- 选项 -->
        <div :class="optionsGridClass">
          <button
            v-for="(opt, idx) in currentQ.options"
            :key="idx"
            data-option
            :data-value="opt"
            class="btn-bounce border-2 font-extrabold transition-colors break-words relative"
            :class="[optionClass(opt), optionShapeClass(idx)]"
            :disabled="answered && !needsFix"
            @click="choose(opt)"
          >
            <span
              v-if="levelMode === 'chinese_orchard'"
              aria-hidden="true"
              class="absolute -top-2 -right-1.5 text-lg leading-none select-none"
            >{{ fruitEmoji(idx) }}</span>
            <span>{{ opt }}</span>
          </button>
        </div>

        <!-- 语文果园：摘字篮子 -->
        <div
          v-if="levelMode === 'chinese_orchard'"
          data-testid="orchard-basket"
          class="mt-3 flex flex-wrap items-center gap-2 bg-amber-50 border-2 border-amber-100 rounded-2xl px-3 py-2"
        >
          <span class="text-xl leading-none">🧺</span>
          <span class="text-xs font-bold text-amber-800">已摘：</span>
          <span v-if="!basketItems.length" class="text-xs font-bold text-amber-400">还没有摘到字</span>
          <span
            v-for="(b, i) in basketItems"
            :key="i"
            class="text-sm font-extrabold text-stone-800 bg-white border border-amber-200 rounded-lg px-2 py-0.5"
          >
            {{ b.char }}<span v-if="b.state === 'fixed'" class="text-[10px]">🔧</span>
          </span>
        </div>

        <!-- 反馈 / 护盾订正提示 -->
        <div
          v-if="answered"
          data-testid="challenge-feedback"
          class="mt-3 text-center text-sm font-extrabold leading-snug"
          :class="feedbackClass"
        >
          {{ feedbackText }}
        </div>
        <div
          v-if="answered && (currentQ.methodTip || currentQ.steps?.length)"
          class="mt-2 bg-amber-50 border border-amber-200 rounded-2xl px-3 py-2 text-left text-xs text-stone-700 space-y-1"
        >
          <div v-if="currentQ.methodTip" class="font-bold text-amber-800">💡 {{ currentQ.methodTip }}</div>
          <ol v-if="currentQ.steps?.length" class="list-decimal list-inside text-stone-600">
            <li v-for="(s, i) in currentQ.steps" :key="i">{{ s }}</li>
          </ol>
        </div>
      </div>
    </template>

    <!-- ================= 结算页 ================= -->
    <template v-else-if="phase === 'result' && result">
      <div class="bg-white border-4 border-amber-200 rounded-3xl p-6 text-center shadow-sm">
        <div class="text-xs font-bold text-stone-400">{{ quizLevel?.title }}</div>
        <div class="text-4xl sm:text-5xl my-3 tracking-widest">{{ starSlots(result.stars) }}</div>
        <div class="text-xl font-extrabold text-stone-800">
          {{ result.stars === 3 ? '完美通关！' : result.stars >= 1 ? '闯关成功！' : '差一点点，再试一次吧！' }}
        </div>
        <div class="text-sm font-bold text-stone-500 mt-1.5">一次答对 {{ result.correct }} / {{ result.total }} 题</div>
        <div v-if="result.maxCombo >= 2" class="text-xs font-bold text-amber-600 mt-1">
          🔥 最高连击 ×{{ result.maxCombo }}
        </div>

        <div
          data-testid="result-chest"
          class="mt-3 inline-flex flex-col items-center gap-1 bg-amber-50 border-2 border-amber-200 rounded-2xl px-4 py-2.5"
        >
          <div class="text-3xl leading-none" :class="{ 'animate-pop': result.stars >= 1 }">{{ chestIcon }}</div>
          <div class="text-xs font-extrabold text-amber-700">{{ chestText }}</div>
        </div>

        <div
          v-if="result.stars >= 1 && quizLevel?.subject === 'poem'"
          class="mt-2 text-[11px] font-bold text-amber-700"
        >
          🏮 诗卷盖章成功（诗卷册收集后续开放）
        </div>
      </div>

      <div v-if="result.wrong.length" class="bg-white border-2 border-rose-100 rounded-2xl p-4">
        <h4 class="font-extrabold text-rose-600 text-sm mb-2">📝 错题回顾（已收进错题本）</h4>
        <div class="space-y-2">
          <div
            v-for="(w, idx) in result.wrong"
            :key="idx"
            class="bg-rose-50/60 border border-rose-100 rounded-xl px-3 py-2"
          >
            <div class="text-xs font-bold text-stone-500 break-words">{{ w.prompt }}</div>
            <div class="text-sm font-extrabold text-emerald-700 mt-0.5 break-words">✅ {{ w.answer }}</div>
          </div>
        </div>
      </div>

      <div class="flex flex-wrap justify-center gap-2.5">
        <button
          class="btn-bounce bg-violet-500 text-white font-extrabold px-5 py-3 rounded-2xl text-sm shadow-sm"
          @click="retryLevel"
        >
          🔄 再来一次
        </button>
        <button
          v-if="result.stars >= 1 && nextLevel"
          class="btn-bounce bg-emerald-500 text-white font-extrabold px-5 py-3 rounded-2xl text-sm shadow-sm"
          :title="nextLevel.title"
          @click="nextLevel.isExtraPoem ? startExtraPoemLevel(nextLevel) : startLevel(nextLevel)"
        >
          ➡️ 下一关
        </button>
        <button
          class="btn-bounce bg-white text-stone-600 font-extrabold px-5 py-3 rounded-2xl text-sm border-2 border-stone-200"
          @click="backToMap"
        >
          🗺️ 返回地图
        </button>
      </div>
    </template>
  </section>
</template>

<script setup>
import { ref, computed, watch, onMounted, onDeactivated, onBeforeUnmount } from 'vue'
import ScrollPillBar from './common/ScrollPillBar.vue'
import {
  store,
  curriculum,
  activeTerm,
  activeTermMeta,
  recordStat,
  addWrongQuestion,
  recordChallengeResult,
  rewardPetFromActivity,
} from '../store/app.js'
import { ui, showToast, launchConfetti, switchTab } from '../store/ui.js'
import { playCorrectSound, playComboSound, playWrongSound, playCelebrateSound, speak, stopSpeaking } from '../utils/audio.js'
import { petInfo } from '../utils/game.js'
import { getTextbookToc } from '../data/textbookToc.js'
import { parametricVisualComponents, legacyVisualComponents } from './math-paper/visualRegistry.js'
import SceneVisuals from './math-paper/SceneVisuals.vue'
import SpriteDefs from './math-paper/SpriteDefs.vue'
import { loadTermPoems } from '../data/poems/builtin.js'
import {
  buildChallengeSubjects,
  buildLevelQuestions,
  rateLevel,
  statSubject,
  resolveLevelMode,
} from '../utils/challenge.js'

// -------------------------------------------------------------------------
// 目录 → 科目/关卡
// -------------------------------------------------------------------------
const toc = computed(() => getTextbookToc(activeTerm.value))
const subjects = computed(() => buildChallengeSubjects(curriculum.value, toc.value, activeTerm.value).subjects)
const hasToc = computed(() => subjects.value.length > 0)
const termLabel = computed(() => activeTermMeta.value?.label || '当前教材')

const activeSubject = ref('chinese')
const currentSubject = computed(
  () => subjects.value.find((s) => s.id === activeSubject.value) || subjects.value[0] || null,
)

// -------------------------------------------------------------------------
// 进度与解锁
// -------------------------------------------------------------------------
function progressOf(key) {
  return store.profile?.challengeProgress?.[key] || null
}

function starsOf(lv) {
  return Math.max(0, Math.min(3, Number(progressOf(lv.key)?.stars) || 0))
}

function flatItems(subject) {
  return (subject?.groups || []).flatMap((g) => g.items || [])
}

function playableItems(subject) {
  return flatItems(subject).filter((lv) => lv.playable)
}

function isUnlocked(lv) {
  if (!lv?.playable) return false
  const subject = subjects.value.find((s) => s.id === lv.subject)
  if (!subject) return false
  const list = playableItems(subject)
  const idx = list.findIndex((x) => x.key === lv.key)
  if (idx <= 0) return true
  return starsOf(list[idx - 1]) >= 1 || starsOf(lv) >= 1
}

function subjectCleared(subject) {
  return playableItems(subject).filter((lv) => starsOf(lv) >= 1).length
}

function subjectPlayable(subject) {
  return playableItems(subject).length
}

function subjectProgressText(subject) {
  return `${subjectCleared(subject)}/${subjectPlayable(subject)}`
}

function groupProgressText(group) {
  const playable = (group.items || []).filter((lv) => lv.playable)
  return `${playable.filter((lv) => starsOf(lv) >= 1).length}/${playable.length}`
}

const allPlayableLevels = computed(() => subjects.value.flatMap((s) => playableItems(s)))
const totalPlayable = computed(() => allPlayableLevels.value.length)
const clearedCount = computed(() => allPlayableLevels.value.filter((lv) => starsOf(lv) >= 1).length)
const totalStars = computed(() => allPlayableLevels.value.reduce((sum, lv) => sum + starsOf(lv), 0))

// 站点序号：按本科目录顺序（含占位项），保证课本顺序可见
const stationNoMap = computed(() => {
  const map = new Map()
  for (const s of subjects.value) {
    flatItems(s).forEach((lv, i) => map.set(lv.key, String(i + 1).padStart(2, '0')))
  }
  return map
})

function stationLabel(lv) {
  return stationNoMap.value.get(lv.key) || ''
}

// 为闯关章节关联可亲手操作的互动玩具（点击直达，不干扰原闯关答题）
function toyForLevel(lv) {
  if (!lv) return null
  const title = String(lv.title || '')
  if (lv.subject === 'math') {
    if (lv.kind === 'money' || title.includes('人民币') || title.includes('元、角') || title.includes('购物') || title.includes('付钱')) {
      return { label: '🏪 小店', tab: 'math', sub: 'market', badgeCls: 'bg-emerald-50 border-emerald-300 text-emerald-700' }
    }
    if (title.includes('时间') || title.includes('钟')) {
      return { label: '⏰ 钟表', tab: 'math', sub: 'clock', badgeCls: 'bg-amber-50 border-amber-300 text-amber-700' }
    }
    if (title.includes('乘法') || lv.kind === 'mul') {
      return { label: '🧱 积木', tab: 'math', sub: 'interactive', topic: 'mul', badgeCls: 'bg-amber-50 border-amber-300 text-amber-700' }
    }
    if (title.includes('退位') || title.includes('20以内的减法')) {
      return { label: '🎈 破十', tab: 'math', sub: 'interactive', topic: 'break10', badgeCls: 'bg-rose-50 border-rose-300 text-rose-700' }
    }
    if (lv.kind === 'carry9' || lv.kind === 'carry876' || lv.kind === 'carry5432' || title.includes('进位') || title.includes('凑十') || title.includes('20以内')) {
      return { label: '🍎 凑十', tab: 'math', sub: 'interactive', topic: 'make10', badgeCls: 'bg-sky-50 border-sky-300 text-sky-700' }
    }
    if (lv.kind === 'add5_compare' || lv.kind === 'add10_compare' || lv.kind === 'count20_order' || title.includes('比大小') || title.includes('5以内') || title.includes('6~10') || title.includes('11~20')) {
      return { label: '⚖️ 天平', tab: 'math', sub: 'interactive', topic: 'balance', badgeCls: 'bg-emerald-50 border-emerald-300 text-emerald-700' }
    }
    return { label: '🍎 玩算理', tab: 'math', sub: 'interactive', topic: 'make10', badgeCls: 'bg-sky-50 border-sky-300 text-sky-700' }
  }
  if (lv.subject === 'chinese' && lv.kind === 'pinyin') {
    return { label: '🚂 声调车', tab: 'chinese', sub: 'pinyin', badgeCls: 'bg-pink-50 border-pink-300 text-pink-700' }
  }
  if (lv.subject === 'english') {
    return { label: '🧩 拼词台', tab: 'english', sub: 'phonics', badgeCls: 'bg-indigo-50 border-indigo-300 text-indigo-700' }
  }
  if (lv.subject === 'poem') {
    return { label: '🎋 跟读讲解', tab: 'chinese', sub: 'poem', badgeCls: 'bg-orange-50 border-orange-300 text-orange-700' }
  }
  return null
}

function openToy(toy) {
  if (!toy) return
  if (toy.topic) ui.sub.mathTopic = toy.topic
  switchTab(toy.tab, toy.sub)
}

// -------------------------------------------------------------------------
// 拓展古诗闯关（按需加载一上～六下全部 12 学期共 116 首古诗）
// -------------------------------------------------------------------------
const POEM_EXTRA_TERMS = [
  { id: 'g1_s2', label: '一下' }, { id: 'g2_s1', label: '二上' },
  { id: 'g2_s2', label: '二下' }, { id: 'g3_s1', label: '三上' },
  { id: 'g3_s2', label: '三下' }, { id: 'g4_s1', label: '四上' },
  { id: 'g4_s2', label: '四下' }, { id: 'g5_s1', label: '五上' },
  { id: 'g5_s2', label: '五下' }, { id: 'g6_s1', label: '六上' },
  { id: 'g6_s2', label: '六下' }, { id: 'g1_s1', label: '一上' },
]
const extraPoemTerm = ref('g1_s2')
const extraPoemsList = ref([])
const extraPoemLoading = ref(false)

async function loadExtraPoemTerm(termId) {
  extraPoemTerm.value = termId
  extraPoemLoading.value = true
  try {
    extraPoemsList.value = await loadTermPoems(termId)
  } finally {
    extraPoemLoading.value = false
  }
}

const extraPoemLevels = computed(() =>
  extraPoemsList.value.map((p) => ({
    key: `extra_poem::${extraPoemTerm.value}::${p.title}`,
    itemId: p.title,
    subject: 'poem',
    title: p.title,
    poemTitle: p.title,
    subtitle: p.author || '',
    kind: 'poem',
    playable: true,
    isExtraPoem: true,
  })),
)

function enterQuiz(lv, qs) {
  if (!qs.length) {
    showToast(lv.isExtraPoem ? '这首古诗暂时无法出题，换一首试试' : '这一关的题目还在准备中')
    return
  }
  clearAdvance()
  quizLevel.value = lv
  questions.value = qs
  qIndex.value = 0
  answered.value = false
  needsFix.value = false
  picked.value = ''
  lastCorrect.value = false
  correctCount.value = 0
  wrongList.value = []
  result.value = null
  combo.value = 0
  maxCombo.value = 0
  questionResults.value = qs.map(() => null)
  phase.value = 'quiz'
  scrollTop()
  maybeAutoPlayQuestionAudio()
}

function startExtraPoemLevel(lv) {
  const mergedCur = {
    ...curriculum.value,
    poems: extraPoemsList.value,
  }
  enterQuiz(lv, buildLevelQuestions(lv, mergedCur))
}

onMounted(() => {
  loadExtraPoemTerm('g1_s2')
})

function starSlots(stars) {
  const s = Math.max(0, Math.min(3, Number(stars) || 0))
  return '⭐'.repeat(s) + '☆'.repeat(3 - s)
}

function starText(lv) {
  return starSlots(starsOf(lv))
}

function cardClass(lv) {
  if (!lv.playable) return 'bg-stone-50 border-dashed border-stone-200 text-stone-400'
  if (!isUnlocked(lv)) return 'bg-stone-100 border-stone-200 text-stone-400'
  if (starsOf(lv) >= 1) return 'bg-amber-50 border-amber-300 text-stone-800 hover:border-amber-400'
  return 'bg-white border-violet-200 text-stone-800 hover:border-violet-400'
}

// -------------------------------------------------------------------------
// 答题状态
// -------------------------------------------------------------------------
const phase = ref('map')
const quizLevel = ref(null)
const questions = ref([])
const qIndex = ref(0)
const answered = ref(false)
const needsFix = ref(false)
const picked = ref('')
const lastCorrect = ref(false)
const correctCount = ref(0)
const wrongList = ref([])
const result = ref(null)
const combo = ref(0)
const maxCombo = ref(0)
const questionResults = ref([])
let advanceTimer = null
let autoAudioTimer = null

const currentQ = computed(() => questions.value[qIndex.value] || null)

const nextLevel = computed(() => {
  const lv = quizLevel.value
  if (!lv) return null
  if (lv.isExtraPoem) {
    const list = extraPoemLevels.value
    const idx = list.findIndex((x) => x.key === lv.key)
    if (idx < 0 || idx + 1 >= list.length) return null
    return list[idx + 1]
  }
  const subject = subjects.value.find((s) => s.id === lv.subject)
  if (!subject) return null
  const list = playableItems(subject)
  const idx = list.findIndex((x) => x.key === lv.key)
  if (idx < 0 || idx + 1 >= list.length) return null
  return list[idx + 1]
})

// -------------------------------------------------------------------------
// 玩法模板与文案
// -------------------------------------------------------------------------
const levelMode = computed(() => resolveLevelMode(quizLevel.value))
const petAssetUrl = computed(() => petInfo(store.profile?.pet || {}).assetUrl)

const goalText = computed(() => {
  const lv = quizLevel.value
  if (!lv) return ''
  if (lv.subject === 'math') return '小步龙要过河啦！答对题目搭桥板，带它到对岸'
  if (lv.subject === 'chinese') {
    if (lv.kind === 'pinyin') return '听字母，送它们上拼音小火车'
    return '听一听，把正确的字摘进篮子'
  }
  if (lv.subject === 'poem') return '补全诗句，给诗卷盖上印章'
  if (lv.subject === 'english') return '听音选词，帮小步龙找到正确的单词'
  return '闯关开始！'
})

const promptTag = computed(() => {
  const q = currentQ.value
  const lv = quizLevel.value
  if (!q || !lv) return ''
  if (levelMode.value === 'math_bridge') return '🧮 算一算'
  if (levelMode.value === 'chinese_orchard') return '🍎 听音摘字'
  if (levelMode.value === 'poem_scroll') return q.variant === 'fill' ? '🖋️ 补全诗句' : '📜 接下一句'
  if (lv.subject === 'chinese') return '🔤 拼音小火车'
  if (lv.subject === 'english') return '🔤 听音选词'
  return '🎯 闯关题'
})

const promptPanelClass = computed(() => {
  const m = levelMode.value
  if (m === 'math_bridge') return 'bg-sky-50 border-sky-100'
  if (m === 'chinese_orchard') return 'bg-emerald-50 border-emerald-200'
  if (m === 'poem_scroll') return 'bg-amber-50 border-amber-200'
  return 'bg-violet-50 border-violet-100'
})

const promptTextClass = computed(() =>
  levelMode.value === 'poem_scroll'
    ? 'font-serif text-xl sm:text-2xl leading-relaxed'
    : 'text-lg sm:text-xl',
)

const optionsGridClass = computed(() => {
  const q = currentQ.value
  if (levelMode.value === 'poem_scroll' && q?.variant === 'join') {
    return 'grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-4'
  }
  return 'grid grid-cols-1 xs:grid-cols-2 gap-2 sm:gap-2.5 mt-3 sm:mt-4'
})

const FRUITS = ['🍎', '🍐', '🍊', '🍋', '🍇', '🍓', '🍑', '🥝']
function fruitEmoji(idx) {
  return FRUITS[idx % FRUITS.length]
}

function optionShapeClass(idx) {
  const m = levelMode.value
  if (m === 'chinese_orchard') return 'min-h-[76px] px-4 py-4 text-xl relative'
  if (m === 'poem_scroll' && currentQ.value?.variant === 'fill') return 'min-h-[76px] px-3 py-3 text-2xl text-center'
  if (m === 'poem_scroll') return 'min-h-[64px] px-4 py-3 text-sm sm:text-base text-left leading-relaxed'
  return 'min-h-[64px] px-3 py-3 text-base sm:text-lg'
}

// 数学搭桥状态
const resolvedCount = computed(() => questionResults.value.filter(Boolean).length)

function plankState(i) {
  const r = questionResults.value[i]
  if (r === 'perfect') return 'perfect'
  if (r === 'fixed') return 'fixed'
  if (i === qIndex.value) return 'current'
  return 'future'
}

function plankClass(i) {
  const s = plankState(i)
  if (s === 'perfect') return 'bg-amber-200 border-amber-400 text-amber-800'
  if (s === 'fixed') return 'bg-stone-200 border-stone-400 text-stone-600'
  if (s === 'current') return 'bg-white border-sky-300 text-sky-500 border-dashed'
  return 'bg-sky-50 border-sky-200 text-sky-300 border-dashed'
}

function plankLabel(i) {
  const s = plankState(i)
  if (s === 'perfect') return '⭐'
  if (s === 'fixed') return '🔧'
  if (s === 'current') return '…'
  return ''
}

// 语文果园篮子
const basketItems = computed(() => {
  if (levelMode.value !== 'chinese_orchard') return []
  return questions.value
    .map((q, i) => ({ char: q.answer, state: questionResults.value[i] }))
    .filter((x) => x.state)
})

// 护盾订正反馈
const feedbackText = computed(() => {
  if (!answered.value || !currentQ.value) return ''
  if (needsFix.value) {
    return `🛡️ 小步龙护盾挡住啦！正确答案是「${currentQ.value.answer}」，点一下绿色卡片记住它再继续`
  }
  if (!lastCorrect.value) return '✅ 订正成功，记住它啦！'
  if (combo.value >= 2) return `✅ 答对啦！连击 ×${combo.value}`
  return '✅ 答对啦！'
})

const feedbackClass = computed(() => (needsFix.value ? 'text-amber-600' : 'text-emerald-600'))

function clearAdvance() {
  if (advanceTimer) clearTimeout(advanceTimer)
  advanceTimer = null
  if (autoAudioTimer) clearTimeout(autoAudioTimer)
  autoAudioTimer = null
}

function maybeAutoPlayQuestionAudio() {
  if (autoAudioTimer) clearTimeout(autoAudioTimer)
  autoAudioTimer = null
  const lv = quizLevel.value
  const q = currentQ.value
  if (!lv || !q?.audioText) return
  const shouldAuto =
    levelMode.value === 'chinese_orchard' ||
    lv.kind === 'pinyin' ||
    lv.subject === 'english'
  if (!shouldAuto) return
  autoAudioTimer = setTimeout(() => {
    if (phase.value === 'quiz' && currentQ.value === q) {
      playQuestionAudio()
    }
  }, 250)
}

function scrollTop() {
  const main = document.getElementById('main-content')
  if (main) main.scrollTop = 0
}

function onLevelClick(lv) {
  if (!lv.playable) {
    showToast('这一课的内容还在准备中')
    return
  }
  if (!isUnlocked(lv)) {
    showToast('先通过上一关才能解锁哦')
    return
  }
  startLevel(lv)
}

function startLevel(lv) {
  if (!lv || !lv.playable) return
  enterQuiz(lv, buildLevelQuestions(lv, curriculum.value))
}

function playQuestionAudio() {
  const q = currentQ.value
  if (!q?.audioText) return
  speak(q.audioText, q.lang || 'zh-CN', q.rate || 0.8, q.audioKey || null)
}

function markResult(state) {
  questionResults.value[qIndex.value] = state
}

function optionClass(opt) {
  if (!answered.value) return 'bg-white border-violet-200 text-stone-800 hover:border-violet-400'
  const q = currentQ.value
  if (q && opt === q.answer) {
    if (needsFix.value) {
      return 'bg-emerald-100 border-emerald-500 text-emerald-800 ring-2 ring-emerald-300 animate-pulse'
    }
    return 'bg-emerald-100 border-emerald-400 text-emerald-800'
  }
  if (opt === picked.value) {
    return needsFix.value
      ? 'bg-rose-100 border-rose-400 text-rose-700'
      : 'bg-rose-50 border-rose-200 text-rose-400'
  }
  return 'bg-stone-50 border-stone-200 text-stone-400'
}

function choose(opt) {
  if (!currentQ.value) return
  const q = currentQ.value

  // 订正阶段：必须点中绿色正确答案才会继续
  if (needsFix.value) {
    if (opt !== q.answer) {
      showToast('点亮绿色的那个才是正确答案哦')
      return
    }
    needsFix.value = false
    markResult('fixed')
    playCorrectSound()
    clearAdvance()
    advanceTimer = setTimeout(nextQuestion, 700)
    return
  }

  if (answered.value) return
  answered.value = true
  picked.value = opt
  const ok = opt === q.answer
  lastCorrect.value = ok
  const subj = statSubject(quizLevel.value.subject)

  if (ok) {
    combo.value++
    maxCombo.value = Math.max(maxCombo.value, combo.value)
    correctCount.value++
    markResult('perfect')
    playComboSound(combo.value)
    recordStat(subj, true)
    clearAdvance()
    advanceTimer = setTimeout(nextQuestion, 800)
  } else {
    combo.value = 0
    needsFix.value = true
    wrongList.value.push({ prompt: q.wrongPrompt || q.prompt, answer: q.answer })
    playWrongSound()
    recordStat(subj, false)
    const extraNotes = [q.methodTip && `思路锦囊：${q.methodTip}`, q.steps?.length && `分步解析：${q.steps.map((s, i) => `${i + 1}. ${s}`).join(' ')}`].filter(Boolean)
    addWrongQuestion({
      type: q.type || '闯关错题',
      subject: subj,
      prompt: q.wrongPrompt || q.prompt,
      answer: q.answer,
      options: q.options,
      ...(extraNotes.length ? { explanation: extraNotes.join('；') } : {}),
    })
  }
}

function nextQuestion() {
  advanceTimer = null
  if (qIndex.value + 1 < questions.value.length) {
    qIndex.value++
    answered.value = false
    needsFix.value = false
    picked.value = ''
    lastCorrect.value = false
    maybeAutoPlayQuestionAudio()
    return
  }
  finishLevel()
}

function finishLevel() {
  const total = questions.value.length
  const correct = correctCount.value
  const stars = rateLevel(correct, total)
  const res = recordChallengeResult(quizLevel.value.key, { stars, correct, total })
  result.value = {
    stars,
    correct,
    total,
    wrong: [...wrongList.value],
    gainedStars: res.gainedStars,
    improved: res.improved,
    maxCombo: maxCombo.value,
  }
  phase.value = 'result'
  scrollTop()

  if (stars >= 1) {
    // 闯关通关统一掉落对应学科食物，彻底打通 语文嫩叶 / 数学小果 / 英语糖果 三科闭环
    const lvSubj = quizLevel.value?.subject
    const dropSubj = lvSubj === 'math' ? 'math' : lvSubj === 'english' ? 'english' : 'chinese'
    rewardPetFromActivity({
      rawExp: res.gainedStars > 0 ? 12 : 4,
      subject: dropSubj,
      moodDelta: 6,
    })
  }
  if (stars === 3) {
    playCelebrateSound()
    launchConfetti()
    showToast(res.gainedStars > 0 ? `🎉 完美通关！获得 +${res.gainedStars}⭐` : '🌟 完美通关！')
  } else if (stars >= 1) {
    playCelebrateSound()
    showToast(res.gainedStars > 0 ? `🎉 闯关成功！获得 +${res.gainedStars}⭐` : '🎉 闯关成功！')
  } else {
    showToast('差一点点，再来一次吧！')
  }
}

const chestIcon = computed(() => (result.value?.stars >= 1 ? '🎁' : '📦'))

const chestText = computed(() => {
  const r = result.value
  if (!r) return ''
  if (r.gainedStars > 0) return `宝箱打开！获得 +${r.gainedStars}⭐`
  if (r.stars >= 1) return '宝箱已经开过啦，不重复发星'
  return '宝箱还差一点点，再来一次就能打开'
})

function resetQuizState() {
  clearAdvance()
  phase.value = 'map'
  quizLevel.value = null
  questions.value = []
  qIndex.value = 0
  answered.value = false
  needsFix.value = false
  picked.value = ''
  lastCorrect.value = false
  wrongList.value = []
  combo.value = 0
  maxCombo.value = 0
  questionResults.value = []
}

function exitQuiz() {
  resetQuizState()
}

function retryLevel() {
  if (!quizLevel.value) return
  if (quizLevel.value.isExtraPoem) startExtraPoemLevel(quizLevel.value)
  else startLevel(quizLevel.value)
}

function backToMap() {
  resetQuizState()
  result.value = null
  scrollTop()
}

function ensurePlayableSubject() {
  const cur = subjects.value.find((s) => s.id === activeSubject.value)
  if (cur && subjectPlayable(cur) > 0) return
  const firstPlayable = subjects.value.find((s) => subjectPlayable(s) > 0)
  activeSubject.value = firstPlayable?.id || subjects.value[0]?.id || 'chinese'
}

// 切换学期 / 孩子档案时回到地图，避免串进度
watch(
  () => [activeTerm.value, store.profile?.childId],
  () => {
    resetQuizState()
    result.value = null
    ensurePlayableSubject()
  },
)

watch(
  subjects,
  () => {
    if (phase.value === 'map') ensurePlayableSubject()
  },
  { immediate: true },
)

onDeactivated(() => {
  clearAdvance()
  try { stopSpeaking() } catch {}
})

onBeforeUnmount(() => {
  clearAdvance()
})
</script>
