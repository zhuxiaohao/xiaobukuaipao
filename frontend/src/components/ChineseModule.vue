<template>
  <section class="space-y-4">
    <!-- 认 · 读 · 写 · 拼 · 练 · 拓 统一导航栏 -->
    <div class="bg-white border-2 border-rose-200 rounded-2xl p-2 flex items-center gap-1 overflow-x-auto no-scrollbar shadow-2xs">
      <button
        v-for="(step, idx) in learningSteps"
        :key="step.key"
        type="button"
        class="btn-bounce flex-1 min-w-[60px] py-2 px-2 rounded-xl flex items-center justify-center gap-1 text-xs sm:text-sm font-extrabold transition"
        :class="
          isStepActive(step)
            ? 'bg-rose-500 text-white shadow-sm'
            : 'bg-rose-50/70 text-rose-700 hover:bg-rose-100'
        "
        @click="goLearningStep(step)"
      >
        <span class="w-5 h-5 rounded-full text-[11px] flex items-center justify-center shrink-0" :class="isStepActive(step) ? 'bg-white/25 text-white' : 'bg-white text-rose-600'">
          {{ idx + 1 }}
        </span>
        <span>{{ step.label }}</span>
      </button>
    </div>

    <!-- ==================== 1. 自动报听写 + 纸面自查闭环 ==================== -->
    <div v-show="ui.sub.chinese === 'dictation'" class="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
      <div class="bg-white border-4 border-rose-200 rounded-3xl p-5 shadow-sm space-y-4">
        <!-- 单元选择（语文整学期内容按教材单元分组） -->
        <div v-if="unitFilterOptions.length > 2" class="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
          <button
            v-for="u in unitFilterOptions"
            :key="u.id"
            class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2"
            :class="
              selectedUnitId === u.id
                ? 'bg-rose-500 text-white border-rose-500'
                : 'bg-white text-rose-700 border-rose-200'
            "
            @click="selectDictationUnit(u.id)"
          >
            {{ u.short }}
          </button>
        </div>

        <div class="flex flex-wrap gap-2 items-center justify-between">
          <div class="flex items-center gap-1.5">
            <span class="text-xs font-extrabold text-rose-700 bg-rose-50 px-2.5 py-1 rounded-xl border border-rose-200">
              {{ dictationBadge }}
            </span>
            <button
              v-if="hasDictationWords && !dictationWrongOnly"
              type="button"
              class="btn-bounce text-xs font-bold px-2.5 py-1 rounded-xl border-2"
              :class="dictationMode === 'word' ? 'border-sky-500 bg-sky-500 text-white' : 'border-sky-300 bg-sky-50 text-sky-800'"
              @click="toggleDictationMode"
            >
              {{ dictationMode === 'word' ? '📖 词语听写' : '✏️ 单字听写' }}
            </button>
            <button
              class="btn-bounce text-xs font-bold px-2.5 py-1 rounded-xl border-2"
              :class="dictationWrongOnly ? 'border-amber-500 bg-amber-500 text-white' : 'border-amber-300 bg-amber-50 text-amber-800'"
              @click="toggleDictationWrongOnly"
            >
              🎯 只听写错词
            </button>
          </div>
          <div class="flex items-center gap-1 text-xs font-bold text-stone-600">
            <button
              v-for="s in [3, 5, 8]"
              :key="s"
              class="px-2 py-1 rounded-lg border"
              :class="dictationIntervalSec === s ? 'border-rose-500 bg-rose-500 text-white' : 'border-rose-200 bg-white text-rose-700'"
              @click="setDictationInterval(s)"
            >
              {{ s }}秒
            </button>
          </div>
        </div>

        <div v-if="dictationPages > 1" class="flex items-center justify-between gap-2 text-[11px] sm:text-xs font-bold text-stone-600">
          <button
            class="btn-bounce px-2.5 py-1.5 rounded-xl border-2 border-rose-200 bg-rose-50 text-rose-700 disabled:opacity-40"
            :disabled="dictationPageIdx === 0"
            @click="changeDictationPage(-1)"
          >
            ⬅️ 上一组
          </button>
          <span>第 {{ dictationPageIdx + 1 }} / {{ dictationPages }} 组（每组 {{ DICTATION_GROUP_SIZE }} 个）</span>
          <button
            class="btn-bounce px-2.5 py-1.5 rounded-xl border-2 border-rose-200 bg-rose-50 text-rose-700 disabled:opacity-40"
            :disabled="dictationPageIdx >= dictationPages - 1"
            @click="changeDictationPage(1)"
          >
            下一组 ➡️
          </button>
        </div>

        <div class="bg-orange-50/80 border-2 border-orange-200 rounded-2xl p-5 text-center">
          <div class="text-sm font-bold text-orange-600">{{ dictationProgressText }}</div>
          <div class="text-6xl my-3">{{ dictationPlaying ? '🔊' : '🎧' }}</div>
          <div class="text-sm font-extrabold text-stone-700">{{ dictationHint }}</div>
        </div>

        <div class="grid grid-cols-4 gap-2">
          <button class="btn-bounce bg-stone-100 text-stone-700 font-bold py-3 rounded-2xl text-sm" @click="stepDictationWord(-1)">
            ⬅️ 上词
          </button>
          <button
            class="col-span-2 btn-bounce bg-rose-500 text-white font-extrabold py-3 rounded-2xl shadow-sm text-base"
            @click="toggleDictationPlay"
          >
            {{ dictationPlaying ? '⏸️ 暂停' : '▶️ 开始报' }}
          </button>
          <button class="btn-bounce bg-stone-100 text-stone-700 font-bold py-3 rounded-2xl text-sm" @click="stepDictationWord(1)">
            下词 ➡️
          </button>
        </div>
      </div>

      <!-- 右侧：纸面自查批改卡片 -->
      <div class="bg-white border-4 border-orange-200 rounded-3xl p-5 shadow-sm space-y-3">
        <div class="flex items-center justify-between">
          <h4 class="font-extrabold text-stone-800 text-sm">📝 纸面自查批改（点错自动入错题怪兽）</h4>
          <button
            class="text-xs font-bold bg-rose-50 text-rose-600 px-3 py-1 rounded-xl border border-rose-200"
            @click="showAnswers = !showAnswers"
          >
            {{ showAnswers ? '🙈 隐藏答案' : '👁️ 显示答案' }}
          </button>
        </div>

        <div v-show="showAnswers" class="space-y-2 max-h-[340px] overflow-y-auto pr-1">
          <div class="space-y-2">
            <div
              v-for="(w, i) in dictationWords"
              :key="w + '-' + i"
              class="flex items-center justify-between bg-rose-50/70 border border-rose-200 px-3 py-2 rounded-2xl"
            >
              <button class="font-extrabold text-stone-800 text-base" @click="speak(w, 'zh-CN', 0.8, `dict_${w}`)">
                {{ i + 1 }}. {{ w }} 🔊
              </button>
              <div class="flex gap-1.5">
                <template v-if="!marked[w]">
                  <button
                    class="btn-bounce bg-emerald-100 text-emerald-700 text-xs font-extrabold px-2.5 py-1.5 rounded-xl"
                    @click="markDictationWord(w, true)"
                  >
                    ✅ 对了
                  </button>
                  <button
                    class="btn-bounce bg-rose-100 text-rose-700 text-xs font-extrabold px-2.5 py-1.5 rounded-xl"
                    @click="markDictationWord(w, false)"
                  >
                    ❌ 错了
                  </button>
                </template>
                <span v-else-if="marked[w] === 'right'" class="text-xs font-extrabold text-emerald-600">✅ 已掌握</span>
                <span v-else class="text-xs font-extrabold text-rose-500">👾 已入错题</span>
              </div>
            </div>
          </div>
        </div>
        <div v-show="!showAnswers" class="py-10 text-center text-stone-400 text-xs font-bold">
          听写完成后，点击右上角“显示答案”逐词核对 ✅ / ❌
        </div>
      </div>
    </div>

    <!-- ==================== 2. 汉字笔顺动画 + 屏幕手写描红 ==================== -->
    <div v-show="ui.sub.chinese === 'hanzi'" class="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
      <div class="bg-white border-4 border-amber-200 rounded-3xl p-5 flex flex-col items-center shadow-sm space-y-3">
        <div class="text-xs font-bold text-amber-700">一笔一划描红练习（完成 +2⭐）</div>
        <div class="tianzige w-[240px] h-[240px] rounded-2xl border-4 border-amber-300 relative overflow-hidden touch-none">
          <!-- HanziWriter 渲染容器（仅由 JS 管理内部节点） -->
          <div v-show="!hanziFallback" ref="hanziContainer" class="absolute inset-0 flex items-center justify-center"></div>
          <!-- 离线 Canvas 兜底 -->
          <template v-if="hanziFallback">
            <span class="absolute inset-0 flex items-center justify-center text-[160px] font-bold text-stone-200 pointer-events-none select-none">
              {{ currentHanzi }}
            </span>
            <canvas
              ref="canvasRef"
              width="232"
              height="232"
              class="relative z-10 cursor-crosshair touch-none mx-auto mt-[4px]"
              @pointerdown="startDraw"
              @pointermove="moveDraw"
              @pointerup="endDraw"
              @pointercancel="endDraw"
              @pointerleave="endDraw"
            ></canvas>
          </template>
        </div>
        <div class="text-sm font-extrabold text-amber-700 min-h-[20px] text-center">{{ hanziStatus }}</div>
        <div class="flex gap-2.5 w-full justify-center">
          <button class="btn-bounce flex-1 bg-amber-500 text-white font-extrabold py-3 rounded-2xl text-sm shadow-sm" @click="animateCurrentHanzi">
            ▶️ 演示笔顺
          </button>
          <button class="btn-bounce flex-1 bg-emerald-500 text-white font-extrabold py-3 rounded-2xl text-sm shadow-sm" @click="startHanziQuiz">
            ✍️ 开始描红
          </button>
        </div>
        <div v-if="hanziFallback" class="flex gap-2.5 w-full justify-center">
          <button
            type="button"
            class="btn-bounce flex-1 bg-stone-100 text-stone-700 border border-stone-200 font-extrabold py-2.5 rounded-2xl text-sm"
            @click="clearCanvas"
          >
            🧹 清除重写
          </button>
          <button
            type="button"
            class="btn-bounce flex-1 bg-rose-500 text-white font-extrabold py-2.5 rounded-2xl text-sm shadow-sm disabled:opacity-45"
            :disabled="fallbackStrokes < 2"
            @click="checkinFallbackHanzi"
          >
            ✅ 写完打卡 (+2⭐)
          </button>
        </div>
      </div>

      <div class="bg-white border-4 border-rose-100 rounded-3xl p-5 shadow-sm space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h4 class="font-extrabold text-stone-800 text-sm">
            选择生字（{{ currentHanziUnitLabel }} · {{ hanziChars.length }} 字）
          </h4>
          <button
            class="btn-bounce shrink-0 text-xs font-bold bg-rose-50 text-rose-600 px-3 py-1.5 rounded-xl border border-rose-200"
            @click="speakCurrentHanzi"
          >
            🔊 读这个字
          </button>
        </div>
        <div v-if="hanziUnitOptions.length > 2" class="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
          <button
            v-for="u in hanziUnitOptions"
            :key="u.id"
            class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2"
            :class="
              hanziUnitId === u.id
                ? 'bg-amber-500 text-white border-amber-500'
                : 'bg-white text-amber-700 border-amber-200'
            "
            @click="selectHanziUnit(u.id)"
          >
            {{ u.short }}
          </button>
        </div>
        <div class="grid grid-cols-4 gap-2.5">
          <button
            v-for="ch in hanziPageChars"
            :key="ch"
            class="btn-bounce py-3 rounded-2xl border-2 text-2xl font-extrabold"
            :class="ch === currentHanzi ? 'bg-amber-500 text-white border-amber-500' : 'bg-amber-50 text-stone-800 border-amber-200'"
            @click="selectHanziChar(ch)"
          >
            {{ ch }}
          </button>
        </div>
        <div v-if="hanziPages > 1" class="flex items-center justify-between gap-2 text-[11px] sm:text-xs font-bold text-stone-600">
          <button
            class="btn-bounce px-2.5 py-1.5 rounded-xl border-2 border-amber-200 bg-amber-50 text-amber-700 disabled:opacity-40"
            :disabled="hanziPageIdx === 0"
            @click="changeHanziPage(-1)"
          >
            ⬅️ 上一页
          </button>
          <span>第 {{ hanziPageIdx + 1 }} / {{ hanziPages }} 页（每页 {{ HANZI_PAGE_SIZE }} 字）</span>
          <button
            class="btn-bounce px-2.5 py-1.5 rounded-xl border-2 border-amber-200 bg-amber-50 text-amber-700 disabled:opacity-40"
            :disabled="hanziPageIdx >= hanziPages - 1"
            @click="changeHanziPage(1)"
          >
            下一页 ➡️
          </button>
        </div>
      </div>
    </div>

    <!-- ==================== 3. 拼音拼装台（声调小车）+ 听音选字 ==================== -->
    <div v-show="ui.sub.chinese === 'pinyin'" class="space-y-3">
      <div class="flex items-center justify-center gap-2">
        <button
          type="button"
          class="btn-bounce px-4 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold border-2"
          :class="pinyinView === 'lab' ? 'bg-pink-500 text-white border-pink-500' : 'bg-white text-pink-700 border-pink-200'"
          @click="pinyinView = 'lab'"
        >
          🚂 声调小车拼装
        </button>
        <button
          type="button"
          class="btn-bounce px-4 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold border-2"
          :class="pinyinView === 'quiz' ? 'bg-pink-500 text-white border-pink-500' : 'bg-white text-pink-700 border-pink-200'"
          @click="pinyinView = 'quiz'"
        >
          🎧 听音选字
        </button>
      </div>

      <PinyinLab v-if="pinyinView === 'lab'" />

      <div v-show="pinyinView === 'quiz'" class="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
        <div class="bg-white border-4 border-pink-200 rounded-3xl p-6 text-center shadow-sm">
          <div class="text-xs font-bold text-pink-500 mb-2">听声音选汉字 (+2⭐ · 错超过1次不给星)</div>
          <button
            class="btn-bounce mx-auto w-24 h-24 rounded-full bg-gradient-to-br from-pink-400 to-rose-500 text-white text-4xl shadow-md flex items-center justify-center my-3 border-4 border-pink-200"
            @click="playPinyinAudio"
          >
            🔊
          </button>
          <div class="text-sm font-bold text-stone-600">点击大喇叭再听一遍</div>
          <div class="min-h-[28px] text-base font-extrabold mt-2" :class="pinyinFeedback.cls">{{ pinyinFeedback.text }}</div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <button
            v-for="opt in pinyinOptions"
            :key="opt"
            class="btn-bounce bg-white border-2 border-pink-200 rounded-3xl py-6 text-4xl font-extrabold text-stone-800 shadow-sm"
            @click="answerPinyin(opt)"
          >
            {{ opt }}
          </button>
        </div>
      </div>
    </div>

    <!-- ==================== 4. 古诗打卡 + 全部年级古诗宝库 + 跟读录音回放 ==================== -->
    <div v-show="ui.sub.chinese === 'poem'" class="space-y-4">
      <!-- 按年级学期自由切换（盘活仓库全部 12 学期古诗） -->
      <div class="bg-orange-50/70 border-2 border-orange-200 rounded-2xl p-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <button
          type="button"
          class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border"
          :class="poemTermFilter === 'current' ? 'bg-orange-500 text-white border-orange-500' : 'bg-white text-orange-700 border-orange-200'"
          @click="selectPoemTerm('current')"
        >
          本学期
        </button>
        <button
          v-for="t in ALL_POEM_TERMS"
          :key="t.id"
          type="button"
          class="btn-bounce shrink-0 px-2.5 py-1.5 rounded-xl text-xs font-bold border"
          :class="poemTermFilter === t.id ? 'bg-orange-500 text-white border-orange-500' : 'bg-white text-orange-700 border-orange-200'"
          @click="selectPoemTerm(t.id)"
        >
          {{ t.label }}
        </button>
      </div>

      <div v-if="poemLoading" class="text-center text-xs font-bold text-orange-600 py-4">古诗加载中...</div>

      <div v-else class="flex gap-2 justify-center flex-wrap">
        <button
          v-for="(p, i) in poems"
          :key="p.title"
          class="btn-bounce px-4 py-1.5 rounded-xl font-bold text-sm border-2"
          :class="i === currentPoemIdx ? 'bg-orange-500 text-white border-orange-500' : 'bg-white text-orange-700 border-orange-200'"
          @click="selectPoem(i)"
        >
          《{{ p.title }}》
        </button>
      </div>

      <div v-if="poem" class="bg-white border-4 border-orange-200 rounded-3xl p-5 sm:p-6 text-center shadow-sm">
        <div class="text-2xl font-extrabold text-stone-800">{{ poem.title }}</div>
        <div class="text-sm font-bold text-stone-500 mt-1 mb-4">{{ poem.author }}</div>
        <div class="space-y-3 text-2xl sm:text-3xl font-extrabold text-stone-800 leading-loose">
          <div v-for="(line, li) in poem.lines" :key="li">
            <template v-for="([ch, py], ci) in line" :key="ci">
              <span v-if="!py">{{ ch }}</span>
              <button
                v-else-if="poemBlankMode && ci % 2 === 1 && !revealed.has(li + '-' + ci)"
                class="inline-block bg-amber-100 text-amber-500 px-2 rounded-lg mx-0.5 border border-amber-300"
                @click="revealPoemChar(li, ci)"
              >
                ?
              </button>
              <ruby v-else>{{ ch }}<rt>{{ py }}</rt></ruby>
            </template>
          </div>
        </div>
        <div class="mt-6 flex flex-wrap justify-center gap-2.5">
          <button class="btn-bounce bg-orange-500 text-white font-extrabold px-4 py-3 rounded-2xl shadow-sm text-sm" @click="readCurrentPoem">
            🔊 整首朗读
          </button>
          <button
            class="btn-bounce font-extrabold px-4 py-3 rounded-2xl text-sm border-2"
            :class="poemBlankMode ? 'bg-orange-100 text-orange-800 border-orange-300' : 'bg-amber-100 text-amber-800 border-amber-300'"
            @click="togglePoemBlankMode"
          >
            {{ poemBlankMode ? '📖 显示全文' : '🧩 挖空背诵' }}
          </button>
          <button
            class="btn-bounce font-extrabold px-4 py-3 rounded-2xl text-sm border-2"
            :class="
              poemRec.state.recording
                ? 'animate-pulse bg-rose-500 text-white border-rose-500'
                : 'bg-rose-50 text-rose-700 border-rose-300'
            "
            @click="poemRec.toggle"
          >
            {{ poemRec.state.recording ? '⏹️ 停止录音' : '🎙️ 跟读录音' }}
          </button>
          <button
            v-show="poemRec.state.hasUrl"
            class="btn-bounce bg-sky-50 text-sky-700 border-2 border-sky-300 font-extrabold px-4 py-3 rounded-2xl text-sm"
            @click="poemRec.play"
          >
            ▶️ 听我读的
          </button>
          <button class="btn-bounce bg-emerald-500 text-white font-extrabold px-4 py-3 rounded-2xl shadow-sm text-sm" @click="completePoemCheckin">
            ✅ 打卡 (+2⭐)
          </button>
        </div>

        <div class="mt-4 flex flex-wrap justify-center gap-2.5">
          <button
            class="btn-bounce font-extrabold px-4 py-2 rounded-2xl text-sm border-2"
            :class="poemNoteOpen ? 'bg-sky-100 text-sky-800 border-sky-300' : 'bg-white text-sky-700 border-sky-200'"
            @click="poemNoteOpen = !poemNoteOpen"
          >
            {{ poemNoteOpen ? '📕 收起讲解' : '📖 看讲解' }}
          </button>
          <button
            class="btn-bounce font-extrabold px-4 py-2 rounded-2xl text-sm border-2"
            :class="poemRetellOpen ? 'bg-rose-100 text-rose-800 border-rose-300' : 'bg-white text-rose-700 border-rose-200'"
            @click="poemRetellOpen = !poemRetellOpen"
          >
            {{ poemRetellOpen ? '🙈 收起提示' : '🗣️ 我讲给你听' }}
          </button>
        </div>

        <div v-if="poemNoteOpen" class="mt-4 text-left bg-sky-50/60 border-2 border-sky-100 rounded-2xl p-4 sm:p-5 space-y-3">
          <template v-if="poemNote">
            <div v-if="poemNote.translation">
              <div class="text-sm font-extrabold text-sky-800 mb-1">这首诗在说什么</div>
              <p class="text-sm text-stone-700 leading-relaxed">{{ poemNote.translation }}</p>
            </div>
            <div v-if="poemNote.notes && poemNote.notes.length">
              <div class="text-sm font-extrabold text-sky-800 mb-1">词语小注释</div>
              <div class="flex flex-wrap gap-2">
                <span
                  v-for="(n, ni) in poemNote.notes"
                  :key="ni"
                  class="bg-white border border-sky-200 rounded-xl px-3 py-1.5 text-sm text-stone-700"
                >
                  <b class="text-sky-700">{{ n.word }}</b>：{{ n.meaning }}
                </span>
              </div>
            </div>
            <div v-if="poemNote.famousLines && poemNote.famousLines.length">
              <div class="text-sm font-extrabold text-sky-800 mb-1">记住这两句</div>
              <p class="text-base font-bold text-stone-800">{{ poemNote.famousLines.join('　') }}</p>
            </div>
            <div v-if="poemNote.appreciation">
              <div class="text-sm font-extrabold text-sky-800 mb-1">好在哪里</div>
              <p class="text-sm text-stone-700 leading-relaxed">{{ poemNote.appreciation }}</p>
            </div>
            <div v-if="poemNote.background">
              <div class="text-sm font-extrabold text-sky-800 mb-1">小故事</div>
              <p class="text-sm text-stone-700 leading-relaxed">{{ poemNote.background }}</p>
            </div>
            <p class="text-xs text-stone-400 pt-1">讲解数据来源：PoeMath（Apache-2.0），由 poem-viz 整理</p>
          </template>
          <p v-else class="text-sm text-stone-500">这首诗暂时还没有讲解，先大声读几遍吧！</p>
        </div>

        <div v-if="poemRetellOpen" class="mt-4 text-left bg-rose-50/60 border-2 border-rose-100 rounded-2xl p-4 sm:p-5">
          <div class="text-sm font-extrabold text-rose-800 mb-2">合上书，讲给爸爸妈妈听：</div>
          <ol class="list-decimal list-inside space-y-2 text-sm text-stone-700">
            <li v-for="(q, qi) in retellQuestions" :key="qi">{{ q }}</li>
          </ol>
          <p class="text-xs text-stone-400 mt-3">讲完再打卡，记得更牢哦</p>
        </div>
      </div>
    </div>

    <!-- ==================== 5. 语文课外趣味拓展 ==================== -->
    <ChineseFunModule v-if="ui.sub.chinese === 'fun'" />
  </section>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { pinyin } from 'pinyin-pro'
import HanziWriterLib from 'hanzi-writer'
import PinyinLab from './PinyinLab.vue'
import ChineseFunModule from './ChineseFunModule.vue'
import { loadTermPoems } from '../data/poems/builtin.js'
import { curriculum, store, gradeLabel, recordStat, rewardStars, addWrongQuestion, saveProfile } from '../store/app.js'
import { buildChineseUnits } from '../data/curriculum.js'
import { ui, switchSubTab, showToast, launchConfetti } from '../store/ui.js'
import {
  speak,
  playCorrectSound,
  playWrongSound,
  playCelebrateSound,
} from '../utils/audio.js'
import { useVoiceRecorder } from '../composables/useVoiceRecorder.js'

const HanziWriter = HanziWriterLib?.default || HanziWriterLib

const pinyinView = ref('lab')
const learningSteps = [
  { key: 'know', label: '认', sub: 'pinyin', pinyinView: 'quiz' },
  { key: 'read', label: '读', sub: 'poem' },
  { key: 'write', label: '写', sub: 'hanzi' },
  { key: 'spell', label: '拼', sub: 'pinyin', pinyinView: 'lab' },
  { key: 'practice', label: '练', sub: 'dictation' },
  { key: 'fun', label: '拓', sub: 'fun' },
]

function isStepActive(step) {
  if (ui.sub.chinese !== step.sub) return false
  if (step.pinyinView) return pinyinView.value === step.pinyinView
  return true
}

function goLearningStep(step) {
  if (step.pinyinView) pinyinView.value = step.pinyinView
  switchSubTab('chinese', step.sub)
}

// =========================================================================
// 1. 报听写
// =========================================================================
const chineseUnits = computed(() => buildChineseUnits(curriculum.value, gradeLabel.value))

// ---- 听写：单元筛选 + 每组 10 个 ----
const DICTATION_GROUP_SIZE = 10
const selectedUnitId = ref('all')
const unitFilterOptions = computed(() => [
  { id: 'all', short: '全部' },
  ...chineseUnits.value.map((u) => ({ id: u.id, short: u.title.split('·')[0].trim() })),
])
const selectedUnit = computed(() => chineseUnits.value.find((u) => u.id === selectedUnitId.value) || null)
const currentUnitLabel = computed(() => selectedUnit.value?.title || gradeLabel.value)

const wrongSnapshot = ref([])
const dictationWrongOnly = ref(false)
const dictationMode = ref('char') // char | word
const dictationPageIdx = ref(0)
const unitWordsList = computed(() => {
  if (selectedUnit.value) return selectedUnit.value.words || []
  return [...new Set(chineseUnits.value.flatMap((u) => u.words || []))]
})
const hasDictationWords = computed(() => unitWordsList.value.length > 0)
const dictationPool = computed(() => {
  if (dictationWrongOnly.value) return wrongSnapshot.value
  if (dictationMode.value === 'word' && hasDictationWords.value) return unitWordsList.value
  if (selectedUnit.value) return selectedUnit.value.chars
  return chineseUnits.value.flatMap((u) => u.chars)
})

function toggleDictationMode() {
  dictationMode.value = dictationMode.value === 'char' ? 'word' : 'char'
  dictationPageIdx.value = 0
  resetDictationProgress()
}
const dictationPages = computed(() => Math.max(1, Math.ceil(dictationPool.value.length / DICTATION_GROUP_SIZE)))
const dictationWords = computed(() => {
  const page = Math.min(dictationPageIdx.value, dictationPages.value - 1)
  return dictationPool.value.slice(page * DICTATION_GROUP_SIZE, (page + 1) * DICTATION_GROUP_SIZE)
})
const dictationIdx = ref(0)
const dictationIntervalSec = ref(5)
const dictationPlaying = ref(false)
const dictationHint = ref('点击“开始报”，孩子在纸上写完后在右侧自查')
const showAnswers = ref(false)
const marked = reactive({})
let dictationTimer = null

const dictationBadge = computed(() =>
  dictationWrongOnly.value
    ? `错词本 (${dictationPool.value.length}个)`
    : `${currentUnitLabel.value} (${dictationPool.value.length}字)`,
)

const dictationProgressText = computed(() => {
  const total = dictationWords.value.length
  if (!total) return '暂无可听写内容'
  const scope = dictationWrongOnly.value ? '错词本 · ' : selectedUnit.value ? '' : `${currentUnitLabel.value} · `
  const group = dictationPages.value > 1 ? `第 ${dictationPageIdx.value + 1} 组 · ` : ''
  return `${scope}${group}第 ${Math.min(dictationIdx.value + 1, total)} / ${total} 个`
})

function resetDictationProgress() {
  stopDictationPlay()
  dictationIdx.value = 0
  Object.keys(marked).forEach((k) => delete marked[k])
}

function initDictationForTerm() {
  if (selectedUnitId.value !== 'all' && !chineseUnits.value.some((u) => u.id === selectedUnitId.value)) {
    selectedUnitId.value = 'all'
  }
  dictationPageIdx.value = 0
  if (dictationWrongOnly.value) wrongSnapshot.value = [...(store.profile?.wrongDictationWords || [])]
  resetDictationProgress()
}

function selectDictationUnit(id) {
  selectedUnitId.value = id
  dictationWrongOnly.value = false
  dictationPageIdx.value = 0
  resetDictationProgress()
}

function changeDictationPage(step) {
  const next = dictationPageIdx.value + step
  if (next < 0 || next >= dictationPages.value) return
  dictationPageIdx.value = next
  resetDictationProgress()
}

function toggleDictationWrongOnly() {
  if (!dictationWrongOnly.value && (!store.profile.wrongDictationWords || !store.profile.wrongDictationWords.length)) {
    showToast('目前还没有听写错词，先正常听写吧！')
    return
  }
  dictationWrongOnly.value = !dictationWrongOnly.value
  if (dictationWrongOnly.value) wrongSnapshot.value = [...store.profile.wrongDictationWords]
  dictationPageIdx.value = 0
  resetDictationProgress()
}

function setDictationInterval(sec) {
  dictationIntervalSec.value = sec
}

function speakCurrentDictationWord() {
  const w = dictationWords.value[dictationIdx.value]
  if (!w) return
  dictationHint.value = `正在播报第 ${dictationIdx.value + 1} 个词...`
  speak(`${w}，${w}`, 'zh-CN', 0.8, `dict_${w}`)
}

function stopDictationPlay() {
  dictationPlaying.value = false
  clearTimeout(dictationTimer)
}

function scheduleNextDictation() {
  clearTimeout(dictationTimer)
  dictationTimer = setTimeout(() => {
    if (!dictationPlaying.value) return
    dictationIdx.value++
    if (dictationIdx.value >= dictationWords.value.length) {
      stopDictationPlay()
      playCelebrateSound()
      dictationHint.value = '🎉 全部报完啦！请在右侧核对答案！'
      rewardStars(2, 'chinese')
      showToast('听写完成！奖励 +2⭐')
    } else {
      speakCurrentDictationWord()
      scheduleNextDictation()
    }
  }, dictationIntervalSec.value * 1000 + 1800)
}

function toggleDictationPlay() {
  if (!dictationWords.value.length) return
  if (dictationPlaying.value) {
    stopDictationPlay()
    return
  }
  if (dictationIdx.value >= dictationWords.value.length) dictationIdx.value = 0
  dictationPlaying.value = true
  showToast('🎧 开始报听写啦！')
  speakCurrentDictationWord()
  scheduleNextDictation()
}

function stepDictationWord(d) {
  const len = dictationWords.value.length
  if (!len) return
  dictationIdx.value = Math.max(0, Math.min(len - 1, dictationIdx.value + d))
  speakCurrentDictationWord()
}

function markDictationWord(word, isRight) {
  recordStat('chinese', isRight)
  if (isRight) {
    playCorrectSound()
    store.profile.wrongDictationWords = (store.profile.wrongDictationWords || []).filter((w) => w !== word)
    marked[word] = 'right'
    saveProfile()
  } else {
    playWrongSound()
    if (!store.profile.wrongDictationWords) store.profile.wrongDictationWords = []
    if (!store.profile.wrongDictationWords.includes(word)) store.profile.wrongDictationWords.push(word)
    const pool = [...new Set(curriculum.value.dictation || [])].filter((w) => w && w !== word)
    const distractors = pool.sort(() => Math.random() - 0.5).slice(0, 3)
    const opts = [word, ...distractors].sort(() => Math.random() - 0.5)
    let py = word
    try {
      py = pinyin(word, { toneType: 'symbol' })
    } catch {}
    addWrongQuestion({
      type: '语文听写',
      subject: 'chinese',
      prompt: `听音/看拼音“${py}”选字词`,
      audioText: word,
      answer: word,
      options: opts,
    })
    saveProfile()
    marked[word] = 'wrong'
  }
}

// 离开听写模块时停止自动播报
watch(
  () => `${ui.tab}:${ui.sub.chinese}`,
  (v) => {
    if (v !== 'chinese:dictation') stopDictationPlay()
  },
)

// =========================================================================
// 2. 汉字笔顺描红（HanziWriter + 离线 Canvas 兜底）
// =========================================================================
const HANZI_PAGE_SIZE = 16
const allHanziChars = computed(() => [...new Set(curriculum.value.hanzi || [])])
const hanziUnits = computed(() =>
  chineseUnits.value
    .map((u) => ({
      id: u.id,
      title: u.title,
      short: u.title.split('·')[0].trim(),
      chars: [...new Set(u.chars.filter((ch) => Array.from(ch).length === 1 && /[\u4e00-\u9fa5]/.test(ch)))],
    }))
    .filter((u) => u.chars.length),
)
const hanziUnitOptions = computed(() => [{ id: 'all', short: '全部' }, ...hanziUnits.value])
const hanziUnitId = ref('all')
const hanziPageIdx = ref(0)
const hanziChars = computed(() => {
  const unit = hanziUnits.value.find((u) => u.id === hanziUnitId.value)
  return unit ? unit.chars : allHanziChars.value
})
const hanziPages = computed(() => Math.max(1, Math.ceil(hanziChars.value.length / HANZI_PAGE_SIZE)))
const hanziPageChars = computed(() => {
  const page = Math.min(hanziPageIdx.value, hanziPages.value - 1)
  return hanziChars.value.slice(page * HANZI_PAGE_SIZE, (page + 1) * HANZI_PAGE_SIZE)
})
const currentHanziUnitLabel = computed(() => {
  const unit = hanziUnits.value.find((u) => u.id === hanziUnitId.value)
  return unit ? unit.title : gradeLabel.value
})
const currentHanzi = ref('天')
const hanziStatus = ref('')
const hanziFallback = ref(false)
const fallbackStrokes = ref(0)
const hanziContainer = ref(null)
const canvasRef = ref(null)
let hanziWriter = null
let drawing = false

function syncCurrentHanziToPage(forceSelect = false) {
  const list = hanziPageChars.value
  if (!list.length) {
    currentHanzi.value = ''
    return
  }
  if (forceSelect || !list.includes(currentHanzi.value)) {
    currentHanzi.value = list[0]
    if (ui.sub.chinese === 'hanzi') nextTick(renderCurrentHanzi)
  }
}

function initHanziForTerm() {
  hanziUnitId.value = 'all'
  hanziPageIdx.value = 0
  currentHanzi.value = hanziChars.value[0] || ''
  if (ui.sub.chinese === 'hanzi') nextTick(renderCurrentHanzi)
}

function selectHanziUnit(id) {
  hanziUnitId.value = id
  hanziPageIdx.value = 0
  syncCurrentHanziToPage(true)
}

function changeHanziPage(step) {
  const next = hanziPageIdx.value + step
  if (next < 0 || next >= hanziPages.value) return
  hanziPageIdx.value = next
  syncCurrentHanziToPage(true)
}

function selectHanziChar(ch) {
  currentHanzi.value = ch
  renderCurrentHanzi()
  speakCurrentHanzi()
}

function speakCurrentHanzi() {
  speak(currentHanzi.value, 'zh-CN', 0.8, `hz_${currentHanzi.value}`)
}

function renderFallbackCanvas() {
  hanziWriter = null
  hanziFallback.value = true
  fallbackStrokes.value = 0
  clearCanvas()
  hanziStatus.value = `当前生字：“${currentHanzi.value}”，请在田字格内至少写 2 笔再打卡`
}

function renderCurrentHanzi() {
  const container = hanziContainer.value
  hanziWriter = null
  if (!container) return
  container.innerHTML = ''
  if (!currentHanzi.value) {
    hanziStatus.value = '本单元暂无可描红的生字'
    return
  }
  hanziStatus.value = `当前生字：“${currentHanzi.value}”，点击“开始描红”练一练`
  hanziFallback.value = false

  if (HanziWriter && typeof HanziWriter.create === 'function' && container) {
    try {
      hanziWriter = HanziWriter.create(container, currentHanzi.value, {
        width: 232,
        height: 232,
        padding: 12,
        showOutline: true,
        strokeColor: '#4A3F35',
        outlineColor: '#E5D5C0',
        radicalColor: '#EA580C',
        drawingColor: '#10B981',
        drawingWidth: 16,
        onLoadCharDataError: () => {
          renderFallbackCanvas()
        },
      })
      return
    } catch {}
  }
  renderFallbackCanvas()
}

function animateCurrentHanzi() {
  if (hanziWriter) hanziWriter.animateCharacter()
  else showToast('当前为离线描红模式，请直接在田字格内手写')
}

function startHanziQuiz() {
  if (hanziWriter) {
    hanziStatus.value = '✍️ 请按正确笔顺一笔一划描红...'
    hanziWriter.quiz({
      onMistake: () => {
        playWrongSound()
        hanziStatus.value = '💡 这一笔顺序不对哦，跟着提示再写'
      },
      onComplete: () => {
        playCelebrateSound()
        launchConfetti()
        recordStat('chinese', true)
        rewardStars(2, 'chinese')
        hanziStatus.value = `🎉 太棒了！“${currentHanzi.value}”写完啦！+2⭐`
      },
    })
  } else {
    hanziFallback.value = true
    clearCanvas()
    hanziStatus.value = `✍️ 请在田字格内描红“${currentHanzi.value}”`
  }
}

// ---- 离线 Canvas 手写 ----
function getCanvasCtx() {
  const cv = canvasRef.value
  if (!cv) return null
  const ctx = cv.getContext('2d')
  ctx.strokeStyle = '#10B981'
  ctx.lineWidth = 10
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  return { cv, ctx }
}

function pointerPos(e, cv) {
  const r = cv.getBoundingClientRect()
  return {
    x: (e.clientX - r.left) * (cv.width / r.width),
    y: (e.clientY - r.top) * (cv.height / r.height),
  }
}

function startDraw(e) {
  const h = getCanvasCtx()
  if (!h) return
  drawing = true
  fallbackStrokes.value++
  const p = pointerPos(e, h.cv)
  h.ctx.beginPath()
  h.ctx.moveTo(p.x, p.y)
  try {
    e.target.setPointerCapture(e.pointerId)
  } catch {}
}

function moveDraw(e) {
  if (!drawing) return
  const h = getCanvasCtx()
  if (!h) return
  const p = pointerPos(e, h.cv)
  h.ctx.lineTo(p.x, p.y)
  h.ctx.stroke()
}

function endDraw() {
  drawing = false
}

function clearCanvas() {
  fallbackStrokes.value = 0
  nextTick(() => {
    const cv = canvasRef.value
    if (cv) cv.getContext('2d').clearRect(0, 0, cv.width, cv.height)
  })
}

function checkinFallbackHanzi() {
  if (fallbackStrokes.value < 2) {
    showToast('先在田字格里至少写 2 笔再打卡哦！')
    return
  }
  playCelebrateSound()
  launchConfetti()
  recordStat('chinese', true)
  rewardStars(2, 'chinese')
  hanziStatus.value = `🎉 太棒了！“${currentHanzi.value}”打卡成功！+2⭐`
  fallbackStrokes.value = 0
}

watch(
  () => ui.sub.chinese,
  (sub) => {
    if (sub === 'hanzi') nextTick(renderCurrentHanzi)
  },
)

// =========================================================================
// 3. 拼音识字辨音（防瞎蒙锁定）
// =========================================================================
const pinyinQ = ref(null)
const pinyinOptions = ref([])
const pinyinFeedback = reactive({ text: '', cls: '' })
const pinyinWrongCount = ref(0)
const pinyinLocked = ref(false)
let pinyinNextTimer = null

function nextPinyinQuestion() {
  pinyinFeedback.text = ''
  pinyinFeedback.cls = ''
  pinyinWrongCount.value = 0
  pinyinLocked.value = false
  const bank = curriculum.value.pinyin || []
  if (bank.length) {
    pinyinQ.value = bank[Math.floor(Math.random() * bank.length)]
    pinyinOptions.value = [...(pinyinQ.value.options || [])].sort(() => Math.random() - 0.5)
    return
  }
  // 新版整学期题库：直接从写字表生字生成“听音选字”题目，干扰项优先取同单元生字
  const allChars = allHanziChars.value
  if (!allChars.length) {
    pinyinQ.value = null
    pinyinOptions.value = []
    return
  }
  const answer = allChars[Math.floor(Math.random() * allChars.length)]
  const unit = hanziUnits.value.find((u) => u.chars.includes(answer))
  let candidates = (unit && unit.chars.length >= 4 ? unit.chars : allChars).filter((c) => c !== answer)
  if (candidates.length < 3) candidates = allChars.filter((c) => c !== answer)
  const opts = new Set([answer])
  const wanted = Math.min(4, allChars.length)
  let guard = 0
  while (opts.size < wanted && guard++ < 200) {
    opts.add(candidates[Math.floor(Math.random() * candidates.length)])
  }
  const optionList = [...opts]
  pinyinQ.value = { audio: answer, answer, options: optionList, auto: true }
  pinyinOptions.value = [...optionList].sort(() => Math.random() - 0.5)
}

function playPinyinAudio() {
  if (!pinyinQ.value) return
  const q = pinyinQ.value
  const key = q.audio === q.answer ? `hz_${q.answer}` : `py_${q.answer}`
  speak(q.audio, 'zh-CN', 0.8, key)
}

function answerPinyin(opt) {
  if (pinyinLocked.value || !pinyinQ.value) return
  const cur = pinyinQ.value
  if (opt === cur.answer) {
    playCorrectSound()
    recordStat('chinese', true)
    if (pinyinWrongCount.value <= 1) {
      pinyinFeedback.text = '🎉 答对啦！+2⭐'
      rewardStars(2, 'chinese')
    } else {
      pinyinFeedback.text = '✅ 答对啦（本题错多次不给星，已入错题）'
    }
    pinyinFeedback.cls = 'text-emerald-600'
    clearTimeout(pinyinNextTimer)
    pinyinNextTimer = setTimeout(() => {
      nextPinyinQuestion()
      playPinyinAudio()
    }, 850)
  } else {
    pinyinWrongCount.value++
    pinyinLocked.value = true
    playWrongSound()
    recordStat('chinese', false)
    pinyinFeedback.text = '💡 别急着乱点哦，再听一遍想想（锁定1.5秒）'
    pinyinFeedback.cls = 'text-rose-500'
    addWrongQuestion({
      type: '语文识字',
      prompt: `听音选字：“${cur.audio}”`,
      answer: cur.answer,
      options: cur.options,
    })
    setTimeout(() => {
      pinyinLocked.value = false
    }, 1500)
  }
}

// =========================================================================
// 4. 古诗跟读（支持切换一上～六下全部 12 学期古诗）
// =========================================================================
const ALL_POEM_TERMS = [
  { id: 'g1_s1', label: '一上' }, { id: 'g1_s2', label: '一下' },
  { id: 'g2_s1', label: '二上' }, { id: 'g2_s2', label: '二下' },
  { id: 'g3_s1', label: '三上' }, { id: 'g3_s2', label: '三下' },
  { id: 'g4_s1', label: '四上' }, { id: 'g4_s2', label: '四下' },
  { id: 'g5_s1', label: '五上' }, { id: 'g5_s2', label: '五下' },
  { id: 'g6_s1', label: '六上' }, { id: 'g6_s2', label: '六下' },
]
const poemTermFilter = ref('current')
const extraPoems = ref([])
const poemLoading = ref(false)
const poems = computed(() => (poemTermFilter.value === 'current' ? curriculum.value.poems || [] : extraPoems.value))
const currentPoemIdx = ref(0)
const poemBlankMode = ref(false)
const revealed = ref(new Set())
const poemRec = useVoiceRecorder('poem')

async function selectPoemTerm(termId) {
  poemTermFilter.value = termId
  currentPoemIdx.value = 0
  poemBlankMode.value = false
  revealed.value = new Set()
  if (termId === 'current') {
    extraPoems.value = []
    return
  }
  poemLoading.value = true
  try {
    extraPoems.value = await loadTermPoems(termId)
  } finally {
    poemLoading.value = false
  }
}

const poem = computed(() => poems.value[currentPoemIdx.value] || null)
// 讲解与复述：数据独立存放，按标题匹配；无匹配时不影响原有功能
const poemNotesGetter = ref(null)
let poemNotesPromise = null
function ensurePoemNotesLoaded() {
  if (poemNotesGetter.value) return
  if (!poemNotesPromise) {
    poemNotesPromise = import('../data/poemNotes.js')
      .then((mod) => {
        poemNotesGetter.value = mod.getPoemNote
      })
      .catch(() => {})
  }
}
const poemNote = computed(() => {
  const title = poem.value?.title
  if (!title) return null
  if (!poemNotesGetter.value) {
    ensurePoemNotesLoaded()
    return null
  }
  return poemNotesGetter.value(title)
})
const poemNoteOpen = ref(false)
const poemRetellOpen = ref(false)
const retellQuestions = [
  '这首诗写了什么？用自己的话说说看',
  '你最喜欢哪一句？为什么？',
  '诗里你看到了什么画面？',
]

function initPoemsForTerm() {
  currentPoemIdx.value = 0
  poemBlankMode.value = false
  revealed.value = new Set()
  poemNoteOpen.value = false
  poemRetellOpen.value = false
}

function selectPoem(i) {
  currentPoemIdx.value = i
  poemBlankMode.value = false
  revealed.value = new Set()
  poemNoteOpen.value = false
  poemRetellOpen.value = false
}

function togglePoemBlankMode() {
  poemBlankMode.value = !poemBlankMode.value
  revealed.value = new Set()
}

function revealPoemChar(li, ci) {
  const next = new Set(revealed.value)
  next.add(`${li}-${ci}`)
  revealed.value = next
}

function readCurrentPoem() {
  if (!poem.value) return
  speak(poem.value.fullText, 'zh-CN', 0.78, `poem_${poem.value.title}`)
}

function completePoemCheckin() {
  playCelebrateSound()
  launchConfetti()
  recordStat('chinese', true)
  rewardStars(2, 'chinese')
  showToast('🎉 古诗打卡成功！+2⭐')
}

// =========================================================================
// 题库 / 学期变化时重置全部语文子模块
// =========================================================================
function resetAll() {
  initDictationForTerm()
  initHanziForTerm()
  nextPinyinQuestion()
  initPoemsForTerm()
}

watch(curriculum, () => resetAll())

onMounted(() => {
  resetAll()
  if (ui.sub.chinese === 'hanzi') nextTick(renderCurrentHanzi)
})

onBeforeUnmount(() => {
  stopDictationPlay()
  clearTimeout(pinyinNextTimer)
})
</script>
