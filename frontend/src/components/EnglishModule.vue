<template>
  <section class="space-y-4">
    <div class="bg-violet-100/80 p-1.5 rounded-2xl">
      <ScrollPillBar
        :active-key="ui.sub.english"
        fade-from-class="from-violet-100"
        track-class="flex gap-1 snap-x snap-mandatory"
      >
        <button
          :data-pill-active="ui.sub.english === 'vocab' ? 'true' : undefined"
          class="flex-auto shrink-0 snap-start py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap px-2.5 md:px-2 lg:px-3"
          :class="ui.sub.english === 'vocab' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
          @click="onSwitchEnglishTab('vocab')"
        >
          📚 单词图卡
        </button>
        <button
          :data-pill-active="ui.sub.english === 'listen' ? 'true' : undefined"
          class="flex-auto shrink-0 snap-start py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap px-2.5 md:px-2 lg:px-3"
          :class="ui.sub.english === 'listen' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
          @click="onSwitchEnglishTab('listen')"
        >
          🎧 听音选图
        </button>
        <button
          :data-pill-active="ui.sub.english === 'match' ? 'true' : undefined"
          class="flex-auto shrink-0 snap-start py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap px-2.5 md:px-2 lg:px-3"
          :class="ui.sub.english === 'match' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
          @click="onSwitchEnglishTab('match')"
        >
          🎯 词义连连看
        </button>
        <button
          :data-pill-active="ui.sub.english === 'spell' ? 'true' : undefined"
          class="flex-auto shrink-0 snap-start py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap px-2.5 md:px-2 lg:px-3"
          :class="ui.sub.english === 'spell' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
          @click="onSwitchEnglishTab('spell')"
        >
          ✏️ 字母拼词
        </button>
        <button
          :data-pill-active="ui.sub.english === 'phonics' ? 'true' : undefined"
          class="flex-auto shrink-0 snap-start py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap px-2.5 md:px-2 lg:px-3"
          :class="ui.sub.english === 'phonics' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
          @click="onSwitchEnglishTab('phonics')"
        >
          🔤 自然拼读
        </button>
        <button
          :data-pill-active="ui.sub.english === 'dialog' ? 'true' : undefined"
          class="flex-auto shrink-0 snap-start py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap px-2.5 md:px-2 lg:px-3"
          :class="ui.sub.english === 'dialog' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
          @click="onSwitchEnglishTab('dialog')"
        >
          💬 日常句型
        </button>
        <button
          :data-pill-active="ui.sub.english === 'reader' ? 'true' : undefined"
          class="flex-auto shrink-0 snap-start py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap px-2.5 md:px-2 lg:px-3"
          :class="ui.sub.english === 'reader' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
          @click="onSwitchEnglishTab('reader')"
        >
          📖 分级阅读
        </button>
        <button
          :data-pill-active="ui.sub.english === 'paper' ? 'true' : undefined"
          class="flex-auto shrink-0 snap-start py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap px-2.5 md:px-2 lg:px-3"
          :class="ui.sub.english === 'paper' ? 'bg-white text-violet-700 shadow-sm' : 'text-violet-800/70'"
          @click="onSwitchEnglishTab('paper')"
        >
          📝 英语模拟卷
        </button>
      </ScrollPillBar>
    </div>

    <!-- ==================== 0. 常见英语单词图卡库 ==================== -->
    <EnglishVocabBank v-if="ui.sub.english === 'vocab'" />

    <!-- ==================== 共享词源筛选条（听音选图 / 连连看 / 拼词） ==================== -->
    <div
      v-if="isWordGameTab"
      class="bg-white border-2 border-violet-200 rounded-2xl p-3 space-y-2 shadow-2xs"
    >
      <div class="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          class="btn-bounce px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition touch-hit-expand"
          :class="gameSource === 'term' ? 'bg-violet-600 text-white border-violet-600' : 'bg-white text-violet-700 border-violet-100'"
          @click="selectGameSource('term')"
        >
          📖 本学期教材
        </button>
        <button
          type="button"
          class="btn-bounce px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition touch-hit-expand"
          :class="gameSource === 'bank' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-indigo-700 border-indigo-100'"
          @click="selectGameSource('bank')"
        >
          📚 {{ vocabBankData.length || 635 }} 词主题库
        </button>
        <button
          type="button"
          class="btn-bounce px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition touch-hit-expand"
          :class="gameSource === 'bookmarked' ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-amber-700 border-amber-200'"
          @click="selectGameSource('bookmarked')"
        >
          ⭐ 生词本 ({{ bookmarkedCount }})
        </button>
        <button
          type="button"
          class="btn-bounce px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition touch-hit-expand"
          :class="gameSource === 'due' ? 'bg-rose-500 text-white border-rose-500' : 'bg-white text-rose-700 border-rose-200'"
          @click="selectGameSource('due')"
        >
          ⏰ 今日复习 ({{ dueCount }})
        </button>
      </div>

      <!-- 二级：本学期教材单元 -->
      <ScrollPillBar
        v-if="gameSource === 'term' && englishUnitOptions.length > 2"
        :active-key="selectedEngUnitId"
        fade-from-class="from-white"
        track-class="flex gap-1.5 pb-0.5"
      >
        <button
          v-for="u in englishUnitOptions"
          :key="u.id"
          :data-pill-active="selectedEngUnitId === u.id ? 'true' : undefined"
          type="button"
          class="btn-bounce shrink-0 px-2.5 py-1 rounded-xl text-[11px] font-extrabold border-2 touch-hit-expand"
          :class="selectedEngUnitId === u.id ? 'bg-violet-500 text-white border-violet-500' : 'bg-violet-50/50 text-violet-700 border-violet-100'"
          @click="selectEnglishUnit(u.id)"
        >
          {{ u.short }}
        </button>
      </ScrollPillBar>

      <!-- 二级：主题库难度与 20 主题 -->
      <div v-else-if="gameSource === 'bank'" class="flex flex-wrap items-center gap-1.5">
        <button
          v-for="lv in VOCAB_LEVELS"
          :key="lv.id"
          type="button"
          class="btn-bounce px-2.5 py-1 rounded-xl text-[11px] font-extrabold border-2 touch-hit-expand"
          :class="bankLevel === lv.id ? 'bg-indigo-500 text-white border-indigo-500' : 'bg-white text-stone-600 border-stone-200'"
          @click="selectBankLevel(lv.id)"
        >
          {{ lv.short }}
        </button>
        <select
          v-model="bankCatId"
          class="border-2 border-indigo-200 rounded-xl px-2.5 py-1 text-xs font-extrabold text-indigo-800 bg-white outline-none"
          @change="refreshCurrentGame"
        >
          <option v-for="c in VOCAB_CATEGORIES" :key="c.id" :value="c.id">{{ c.emoji }} {{ c.label }}</option>
        </select>
      </div>
    </div>

    <!-- ==================== 1. 听音选图（防瞎蒙锁 + 快捷键 1-4 / Space） ==================== -->
    <div v-show="ui.sub.english === 'listen'" class="space-y-3">
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        <div class="tablet-compact-card bg-white border-4 border-violet-200 rounded-3xl p-5 text-center shadow-sm flex flex-col justify-center">
          <div class="flex justify-between items-center gap-2 flex-wrap mb-2">
            <span class="text-xs font-bold text-violet-500">听英文选图 · {{ currentSourceLabel }} (+2⭐)</span>
            <div class="flex items-center gap-1.5 flex-wrap">
              <span v-if="engStreak >= 2" class="text-[11px] font-extrabold bg-amber-100 text-amber-700 border border-amber-300 px-2 py-0.5 rounded-full">
                🔥 ×{{ engStreak }}
              </span>
              <span class="text-[11px] font-bold text-stone-400">已练 {{ engPracticed }} 题</span>
            </div>
          </div>
          <div class="flex justify-center gap-2 flex-wrap mb-2">
            <button
              type="button"
              class="text-xs font-bold bg-violet-50 text-violet-700 px-3 py-1 rounded-full border border-violet-200 touch-hit-expand"
              @click="showEngCn = !showEngCn"
            >
              {{ showEngCn ? '隐藏中文提示' : '显示中文提示' }}
            </button>
            <button
              type="button"
              class="text-xs font-bold bg-indigo-50 text-indigo-700 px-3 py-1 rounded-full border border-indigo-200 touch-hit-expand"
              @click="showOptCn = !showOptCn"
            >
              {{ showOptCn ? '隐藏选项中文' : '显示选项中文' }}
            </button>
          </div>
          <button
            type="button"
            class="btn-bounce mx-auto w-20 h-20 rounded-full bg-gradient-to-br from-violet-400 to-purple-500 text-white text-3xl shadow-md flex items-center justify-center my-2 border-4 border-violet-200"
            @click="playEnglishAudio"
          >
            🔊
          </button>
          <div class="text-2xl font-extrabold text-violet-900 mt-1">{{ currentEngQ?.word || '—' }}</div>
          <div v-if="currentEngQ?.ipa" class="text-xs font-mono text-stone-400 mt-0.5">{{ currentEngQ.ipa }}</div>
          <div v-show="showEngCn" class="text-sm font-bold text-stone-500 h-5">{{ currentEngQ?.cn || '' }}</div>
          <div class="min-h-[24px] text-sm font-extrabold mt-2" :class="engFeedback.cls">{{ engFeedback.text }}</div>
          <div class="hidden sm:block text-[10px] font-bold text-stone-400 mt-1">键盘快捷键：Space 重播 · 1–4 选图</div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <button
            v-for="(opt, idx) in engOptions"
            :key="opt.word"
            type="button"
            class="relative btn-bounce tablet-touch-btn bg-white border-2 border-violet-200 rounded-3xl py-5 lg:py-6 px-2 flex flex-col items-center justify-center gap-1 shadow-sm hover:border-violet-400"
            @click="answerEnglish(opt)"
          >
            <span class="hidden sm:inline-block absolute top-2 left-2.5 text-[10px] font-mono font-bold text-stone-400">{{ idx + 1 }}</span>
            <span class="text-5xl sm:text-6xl leading-none">{{ opt.emoji || '📘' }}</span>
            <span v-if="showOptCn || opt.showCnOnOption" class="text-xs font-extrabold text-stone-600 mt-1">{{ opt.cn }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- ==================== 2. 自然拼读：CVC 拼词台 + 卡片跟读 + 拼读闯关 ==================== -->
    <div v-show="ui.sub.english === 'phonics'" class="space-y-3">
      <div class="flex items-center justify-center gap-2 flex-wrap">
        <button
          type="button"
          class="btn-bounce px-4 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold border-2 touch-hit-expand"
          :class="phonicsView === 'lab' ? 'bg-indigo-500 text-white border-indigo-500' : 'bg-white text-indigo-700 border-indigo-200'"
          @click="phonicsView = 'lab'"
        >
          🧩 CVC 拼词台
        </button>
        <button
          type="button"
          class="btn-bounce px-4 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold border-2 touch-hit-expand"
          :class="phonicsView === 'cards' ? 'bg-indigo-500 text-white border-indigo-500' : 'bg-white text-indigo-700 border-indigo-200'"
          @click="phonicsView = 'cards'"
        >
          🃏 拼读卡片 ({{ phonicsCards.length }})
        </button>
        <button
          type="button"
          class="btn-bounce px-4 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold border-2 touch-hit-expand"
          :class="phonicsView === 'quiz' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-emerald-700 border-emerald-200'"
          @click="phonicsView = 'quiz'"
        >
          🎮 拼读闯关
        </button>
      </div>

      <PhonicsLab v-if="phonicsView === 'lab'" />
      <PhonicsQuiz v-else-if="phonicsView === 'quiz'" />

      <div v-show="phonicsView === 'cards'" class="space-y-3">
        <div class="flex gap-1.5 justify-center flex-wrap">
          <button
            v-for="st in phonicsStages"
            :key="st.id"
            type="button"
            class="btn-bounce px-3 py-1 rounded-full text-xs font-extrabold border-2 transition touch-hit-expand"
            :class="phonicsStage === st.id ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-indigo-700 border-indigo-200'"
            @click="selectPhonicsStage(st.id)"
          >
            {{ st.label }}
          </button>
        </div>
        <div v-if="phonicsCard" class="tablet-compact-card bg-white border-4 border-indigo-200 rounded-3xl p-5 sm:p-6 text-center shadow-sm max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6 items-center">
          <div class="space-y-3">
            <div class="text-xs font-bold text-indigo-500">点击字母听自然拼读，点击麦克风跟读对比</div>
            <div class="tablet-compact-emoji text-7xl animate-float">{{ phonicsCard.emoji }}</div>
            <div class="flex flex-wrap justify-center gap-2.5">
              <button
                class="btn-bounce tablet-touch-btn bg-gradient-to-r from-indigo-500 to-violet-500 text-white font-extrabold text-2xl px-7 py-3 rounded-2xl shadow-md tracking-widest"
                @click="playPhonicsWhole"
              >
                {{ phonicsCard.word }} 🔊
              </button>
              <button
                class="btn-bounce tablet-touch-btn font-extrabold px-4 py-3 rounded-2xl text-sm border-2"
                :class="
                  phonicsRec.state.recording
                    ? 'animate-pulse bg-rose-500 text-white border-rose-500'
                    : 'bg-rose-50 text-rose-700 border-rose-300'
                "
                @click="phonicsRec.toggle"
              >
                {{ phonicsRec.state.recording ? '⏹️ 停止录音' : '🎙️ 跟读' }}
              </button>
              <button
                v-show="phonicsRec.state.hasUrl"
                class="btn-bounce tablet-touch-btn bg-sky-50 text-sky-700 border-2 border-sky-300 font-extrabold px-4 py-3 rounded-2xl text-sm"
                @click="phonicsRec.play"
              >
                ▶️ 回放
              </button>
            </div>
            <div class="text-base font-bold text-stone-500">{{ phonicsCard.cn }}</div>
          </div>

          <div class="space-y-4">
            <div class="flex items-center justify-center gap-2 sm:gap-3 flex-wrap">
              <template v-for="(l, i) in phonicsCard.letters" :key="l + i">
                <span v-if="i > 0" class="text-lg font-bold text-stone-300">-</span>
                <button
                  class="btn-bounce tablet-touch-btn w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border-2 font-extrabold text-2xl sm:text-3xl shadow-sm"
                  :class="letterColors[i % letterColors.length]"
                  @click="playLetter(l)"
                >
                  {{ l }}
                </button>
              </template>
            </div>
            <div class="flex justify-between pt-2">
              <button
                class="btn-bounce tablet-touch-btn bg-indigo-50 text-indigo-700 font-bold px-5 py-3 rounded-2xl border-2 border-indigo-200"
                @click="changePhonicsCard(-1)"
              >
                ⬅️ 上一个
              </button>
              <span class="self-center font-bold text-stone-500 text-sm">{{ phonicsCounter }}</span>
              <button
                class="btn-bounce tablet-touch-btn bg-indigo-50 text-indigo-700 font-bold px-5 py-3 rounded-2xl border-2 border-indigo-200"
                @click="changePhonicsCard(1)"
              >
                下一个 ➡️
              </button>
            </div>
          </div>
        </div>
        <div v-else class="text-center text-sm font-bold text-stone-400 py-10">当前拼读阶段暂无卡片</div>
      </div>
    </div>

    <!-- ==================== 3. 词义连连看（4/6/8 对 + 听音模式 + 用时计时） ==================== -->
    <div v-show="ui.sub.english === 'match'" class="space-y-3">
      <div class="bg-white border-4 border-violet-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
        <div class="flex items-center justify-between flex-wrap gap-2">
          <div>
            <div class="font-extrabold text-violet-900">🎯 词义连连看</div>
            <div class="text-xs text-stone-500">先点左边{{ matchMode === 'audio' ? '播音按钮' : '英文' }}，再点右边对应意思，全部消完 +3⭐</div>
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            <span class="bg-stone-100 text-stone-600 px-2.5 py-1 rounded-full text-xs font-extrabold font-mono">⏱ {{ matchElapsedSec }}s</span>
            <span v-if="matchCombo >= 2" class="bg-amber-100 text-amber-700 border border-amber-300 px-2.5 py-1 rounded-full text-xs font-extrabold animate-pop">
              🔥 连击 ×{{ matchCombo }}
            </span>
            <button type="button" class="btn-bounce tablet-touch-btn bg-violet-100 text-violet-700 font-bold text-xs px-3.5 py-2 rounded-xl" @click="initMatchRound">
              🔄 换一组
            </button>
          </div>
        </div>

        <!-- 难度与模式 -->
        <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="flex items-center gap-1 bg-violet-50 p-1 rounded-xl">
            <button
              v-for="sz in [4, 6, 8]"
              :key="sz"
              type="button"
              class="px-2.5 py-1 rounded-lg font-extrabold transition touch-hit-expand"
              :class="matchSize === sz ? 'bg-violet-600 text-white' : 'text-violet-700'"
              @click="selectMatchSize(sz)"
            >
              {{ sz }} 对{{ sz === 4 ? '（轻松）' : sz === 6 ? '（标准）' : '（挑战）' }}
            </button>
          </div>
          <div class="flex items-center gap-1 bg-indigo-50 p-1 rounded-xl">
            <button
              type="button"
              class="px-2.5 py-1 rounded-lg font-extrabold transition touch-hit-expand"
              :class="matchMode === 'word' ? 'bg-indigo-600 text-white' : 'text-indigo-700'"
              @click="matchMode = 'word'"
            >
              看词连义
            </button>
            <button
              type="button"
              class="px-2.5 py-1 rounded-lg font-extrabold transition touch-hit-expand"
              :class="matchMode === 'audio' ? 'bg-indigo-600 text-white' : 'text-indigo-700'"
              @click="matchMode = 'audio'"
            >
              🎧 听音连义
            </button>
          </div>
        </div>

        <div v-if="matchLeft.length" class="grid grid-cols-2 gap-3 lg:gap-4">
          <div :class="matchSize === 8 ? 'space-y-2' : 'space-y-2.5'">
            <button
              v-for="(item, idx) in matchLeft"
              :key="'L-' + item.word"
              type="button"
              class="btn-bounce w-full px-3 rounded-2xl border-2 font-extrabold text-sm sm:text-lg transition-all"
              :class="[matchLeftClass(item), matchSize === 8 ? 'py-2 lg:py-2.5' : 'py-3.5']"
              :disabled="matchSolved.includes(item.word)"
              @click="pickMatchLeft(item)"
            >
              {{ matchMode === 'audio' && !matchSolved.includes(item.word) ? `🔊 词 ${idx + 1}` : item.word }}
            </button>
          </div>
          <div :class="matchSize === 8 ? 'space-y-2' : 'space-y-2.5'">
            <button
              v-for="item in matchRight"
              :key="'R-' + item.word"
              type="button"
              class="btn-bounce w-full px-3 rounded-2xl border-2 font-extrabold text-xs sm:text-base transition-all flex items-center justify-center gap-1.5"
              :class="[matchRightClass(item), matchSize === 8 ? 'py-2 lg:py-2.5' : 'py-3.5']"
              :disabled="matchSolved.includes(item.word)"
              @click="pickMatchRight(item)"
            >
              <span class="text-xl">{{ item.emoji || '📘' }}</span>
              <span class="truncate">{{ item.cn }}</span>
            </button>
          </div>
        </div>
        <div v-else class="text-center text-sm font-bold text-stone-400 py-8">当前词源数量不足，请切换词源或添加生词后再试</div>
        <div class="min-h-[24px] text-center text-sm font-extrabold" :class="matchFeedback.cls">{{ matchFeedback.text }}</div>
      </div>
    </div>

    <!-- ==================== 4. 字母拼词挑战（缺字母填空 / 全拼 + 提示 + 键盘输入） ==================== -->
    <div v-show="ui.sub.english === 'spell'" class="space-y-3">
      <div v-if="spellTarget" class="tablet-compact-card bg-white border-4 border-sky-200 rounded-3xl p-4 sm:p-5 text-center shadow-sm max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6 items-center">
        <div class="space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-sky-600">
            <span>✏️ 看图听音拼单词 ({{ spellHintsUsed > 0 ? '+1⭐' : '+3⭐' }})</span>
            <button type="button" class="tablet-touch-btn bg-sky-50 border border-sky-200 px-3 py-1.5 rounded-full" @click="nextSpellWord">换一个 ↻</button>
          </div>

          <!-- 拼词模式与长度筛选 -->
          <div class="flex flex-wrap items-center justify-center gap-2 text-[11px] font-extrabold">
            <div class="flex bg-sky-50 p-1 rounded-xl gap-1">
              <button
                type="button"
                class="px-2.5 py-1 rounded-lg transition touch-hit-expand"
                :class="spellMode === 'blank' ? 'bg-sky-600 text-white' : 'text-sky-700'"
                @click="selectSpellMode('blank')"
              >
                🌱 缺字母填空
              </button>
              <button
                type="button"
                class="px-2.5 py-1 rounded-lg transition touch-hit-expand"
                :class="spellMode === 'full' ? 'bg-sky-600 text-white' : 'text-sky-700'"
                @click="selectSpellMode('full')"
              >
                🔥 全字母拼写
              </button>
            </div>
            <div class="flex bg-stone-100 p-1 rounded-xl gap-1">
              <button
                v-for="lf in SPELL_LEN_FILTERS"
                :key="lf.id"
                type="button"
                class="px-2 py-1 rounded-lg transition touch-hit-expand"
                :class="spellLenFilter === lf.id ? 'bg-white text-stone-800 shadow-2xs' : 'text-stone-500'"
                @click="selectSpellLen(lf.id)"
              >
                {{ lf.label }}
              </button>
            </div>
          </div>

          <div class="tablet-compact-emoji text-6xl animate-float">{{ spellTarget.emoji || '📘' }}</div>
          <div class="text-lg font-extrabold text-stone-700">{{ spellTarget.cn }}</div>
          <div v-if="spellTarget.ipa" class="text-xs font-mono text-stone-400">{{ spellTarget.ipa }}</div>
          <button
            type="button"
            class="btn-bounce tablet-touch-btn mx-auto px-5 py-2 rounded-2xl bg-sky-100 text-sky-700 font-extrabold text-sm border border-sky-200"
            @click="playSpellAudio"
          >
            🔊 听发音
          </button>
        </div>

        <div class="space-y-3">
          <!-- 拼词槽位 -->
          <div class="flex items-center justify-center gap-2 flex-wrap py-2">
            <button
              v-for="(ch, idx) in spellChars"
              :key="idx"
              type="button"
              class="w-11 h-12 sm:w-12 sm:h-14 rounded-2xl border-2 font-extrabold text-xl sm:text-2xl flex items-center justify-center transition"
              :class="spellSlotClass(idx)"
              @click="removeSpellSlot(idx)"
            >
              {{ spellSlots[idx] ? spellSlots[idx].ch : '_' }}
            </button>
          </div>

          <!-- 候选字母池 -->
          <div class="flex items-center justify-center gap-2 flex-wrap">
            <button
              v-for="tile in spellTiles"
              :key="tile.id"
              type="button"
              class="btn-bounce tablet-touch-btn w-11 h-11 sm:w-12 sm:h-12 lg:w-[52px] lg:h-[52px] rounded-2xl border-2 font-extrabold text-xl shadow-xs"
              :class="tile.used ? 'bg-stone-100 border-stone-200 text-stone-300' : 'bg-white border-amber-300 text-stone-800 hover:bg-amber-50'"
              :disabled="tile.used || spellLocked"
              @click="pickSpellTile(tile)"
            >
              {{ tile.ch }}
            </button>
          </div>

          <div class="flex justify-center flex-wrap gap-2 pt-1">
            <button
              type="button"
              class="btn-bounce tablet-touch-btn px-4 py-2 rounded-xl bg-amber-100 text-amber-800 text-xs font-extrabold disabled:opacity-50"
              :disabled="spellLocked || spellHintsUsed >= 2"
              @click="hintOneSpellLetter"
            >
              💡 提示一个字母 ({{ 2 - spellHintsUsed }})
            </button>
            <button type="button" class="btn-bounce tablet-touch-btn px-4 py-2 rounded-xl bg-stone-100 text-stone-600 text-xs font-bold" @click="clearSpellSlots">
              清空重拼
            </button>
          </div>
          <div class="min-h-[24px] text-sm font-extrabold" :class="spellFeedback.cls">{{ spellFeedback.text }}</div>
          <div class="hidden sm:block text-[10px] font-bold text-stone-400">支持键盘直接输入字母 a–z，Backspace 退格</div>
        </div>
      </div>
      <div v-else class="text-center text-sm font-bold text-stone-400 py-10">当前词源暂无可拼写的单词</div>
    </div>

    <!-- ==================== 5. 日常情景小句型 ==================== -->
    <EnglishDialogModule v-if="ui.sub.english === 'dialog'" />

    <!-- ==================== 6. L1-L3 分级小短文阅读 ==================== -->
    <EnglishReaderModule v-if="ui.sub.english === 'reader'" />

    <!-- ==================== 7. 英语 100 分模拟卷 ==================== -->
    <SubjectPaperHall v-if="ui.sub.english === 'paper'" subject="english" />
  </section>
</template>

<script setup>
import { ref, reactive, computed, watch, defineAsyncComponent, onMounted, onActivated, onDeactivated, onBeforeUnmount } from 'vue'
import { store, activeTermMeta, curriculum, recordStat, rewardStars, addWrongQuestion, recordVocabReview, todayStr } from '../store/app.js'
import { buildEnglishUnits } from '../data/curriculum.js'
import { VOCAB_CATEGORIES, VOCAB_LEVELS } from '../data/englishBank/categories.js'
import { buildGameWordPool, pickListenQuestion, pickMatchPairs } from '../utils/englishGamePool.js'
import { normalizeVocabKey, isVocabDue } from '../utils/vocabSrs.js'
import { ui, switchSubTab, launchConfetti } from '../store/ui.js'
import { speak, stopSpeaking, playCorrectSound, playComboSound, playWrongSound, playCelebrateSound } from '../utils/audio.js'
import { useVoiceRecorder } from '../composables/useVoiceRecorder.js'
import PhonicsLab from './PhonicsLab.vue'
import PhonicsQuiz from './PhonicsQuiz.vue'
import EnglishDialogModule from './EnglishDialogModule.vue'
import EnglishVocabBank from './EnglishVocabBank.vue'
import ScrollPillBar from './common/ScrollPillBar.vue'

const EnglishReaderModule = defineAsyncComponent(() => import('./EnglishReaderModule.vue'))
const SubjectPaperHall = defineAsyncComponent(() => import('./papers/SubjectPaperHall.vue'))

// =========================================================================
// 共享词源与懒加载 635 词图卡库
// =========================================================================
const gameSource = ref('term')
const selectedEngUnitId = ref('all')
const bankCatId = ref('all')
const bankLevel = ref(0)
const vocabBankData = ref([])
let vocabBankLoading = null

async function ensureVocabBankLoaded() {
  if (vocabBankData.value.length) return vocabBankData.value
  if (!vocabBankLoading) {
    vocabBankLoading = import('../data/englishBank/index.js')
      .then((m) => {
        vocabBankData.value = m.ENGLISH_VOCAB_BANK || []
        return vocabBankData.value
      })
      .finally(() => { vocabBankLoading = null })
  }
  return vocabBankLoading
}

const isWordGameTab = computed(() => ['listen', 'match', 'spell'].includes(ui.sub.english))
const englishUnits = computed(() => buildEnglishUnits(curriculum.value))
const englishUnitOptions = computed(() => [
  { id: 'all', short: '全部' },
  ...englishUnits.value.map((u) => ({ id: u.id, short: u.title.split('·')[0].trim() })),
])
const masteryMap = computed(() => store.profile?.vocabMastery || {})

const aggregatedKeys = computed(() => {
  const keys = new Set()
  for (const u of englishUnits.value) {
    for (const w of u.words || []) {
      const k = normalizeVocabKey(w?.word)
      if (k) keys.add(k)
    }
  }
  for (const w of vocabBankData.value) {
    const k = normalizeVocabKey(w?.word)
    if (k) keys.add(k)
  }
  for (const k of Object.keys(masteryMap.value)) {
    if (k) keys.add(k)
  }
  return [...keys]
})

const bookmarkedCount = computed(() =>
  aggregatedKeys.value.filter((k) => Boolean(masteryMap.value[k]?.bookmarked)).length,
)
const dueCount = computed(() => {
  const today = todayStr()
  return aggregatedKeys.value.filter((k) => isVocabDue(masteryMap.value[k], today)).length
})

const currentSourceLabel = computed(() => {
  if (gameSource.value === 'bank') {
    const cat = VOCAB_CATEGORIES.find((c) => c.id === bankCatId.value)
    return cat ? `主题库·${cat.label}` : '635词主题库'
  }
  if (gameSource.value === 'bookmarked') return '生词本'
  if (gameSource.value === 'due') return '今日复习'
  const u = englishUnits.value.find((x) => x.id === selectedEngUnitId.value)
  return u?.title || '本学期全部词汇'
})

function buildPoolFor(mode, lenFilter = 'all') {
  return buildGameWordPool({
    source: gameSource.value,
    unitId: selectedEngUnitId.value,
    catId: bankCatId.value,
    level: bankLevel.value,
    termUnits: englishUnits.value,
    vocabBank: vocabBankData.value,
    masteryMap: masteryMap.value,
    todayStr: todayStr(),
    mode,
    lenFilter,
  })
}

const fallbackPoolAll = computed(() =>
  buildGameWordPool({
    source: vocabBankData.value.length ? 'bank' : 'term',
    termUnits: englishUnits.value,
    vocabBank: vocabBankData.value,
    mode: 'match',
  }),
)

async function selectGameSource(src) {
  gameSource.value = src
  if (src !== 'term') await ensureVocabBankLoaded()
  refreshCurrentGame()
}

function selectEnglishUnit(id) {
  selectedEngUnitId.value = id
  refreshCurrentGame()
}

function selectBankLevel(lv) {
  bankLevel.value = lv
  refreshCurrentGame()
}

function refreshCurrentGame() {
  nextEnglishQuestion()
  initMatchRound()
  nextSpellWord()
}

// =========================================================================
// 1. 听音选图（防瞎蒙 + 唯一 Emoji/中文选项 + 键盘快捷键）
// =========================================================================
const currentEngQ = ref(null)
const engOptions = ref([])
const engFeedback = reactive({ text: '', cls: '' })
const showEngCn = ref(false)
const showOptCn = ref(false)
const engWrongCount = ref(0)
const engLocked = ref(false)
const engStreak = ref(0)
const engPracticed = ref(0)
const recentListenWords = []
let engNextTimer = null

function nextEnglishQuestion() {
  engFeedback.text = ''
  engFeedback.cls = ''
  engWrongCount.value = 0
  engLocked.value = false
  const pool = buildPoolFor('listen')
  const picked = pickListenQuestion(pool, fallbackPoolAll.value, recentListenWords)
  if (!picked) {
    currentEngQ.value = null
    engOptions.value = []
    return
  }
  currentEngQ.value = picked.target
  engOptions.value = picked.options
  recentListenWords.push(picked.target.word)
  if (recentListenWords.length > 5) recentListenWords.shift()
}

function playEnglishAudio() {
  if (!currentEngQ.value) return
  speak(currentEngQ.value.word, 'en-US', 0.85, `en_${currentEngQ.value.word.toLowerCase()}`)
}

function answerEnglish(opt) {
  if (engLocked.value || !currentEngQ.value) return
  const q = currentEngQ.value
  if (opt.word === q.word) {
    playCorrectSound()
    recordStat('english', true)
    recordVocabReview(q.word, true)
    engPracticed.value++
    engStreak.value++
    if (engWrongCount.value <= 1) {
      engFeedback.text = `🎉 Great! ${q.word} = ${q.cn} (+2⭐)`
      rewardStars(2, 'english')
    } else {
      engFeedback.text = '✅ 答对啦（错超过1次不给星，已入错题）'
    }
    engFeedback.cls = 'text-emerald-600'
    clearTimeout(engNextTimer)
    engNextTimer = setTimeout(() => {
      nextEnglishQuestion()
      playEnglishAudio()
    }, 850)
  } else {
    engWrongCount.value++
    engStreak.value = 0
    engLocked.value = true
    playWrongSound()
    recordStat('english', false)
    recordVocabReview(q.word, false)
    engFeedback.text = '💡 别急着乱点哦，再听一遍（锁定1.5秒）'
    engFeedback.cls = 'text-rose-500'
    addWrongQuestion({
      type: '英语单词',
      prompt: `"${q.word}" 的意思是？`,
      answer: `${q.emoji} ${q.cn}`,
      options: engOptions.value.map((o) => `${o.emoji} ${o.cn}`),
    })
    setTimeout(() => {
      engLocked.value = false
    }, 1500)
  }
}

// =========================================================================
// 2. 自然拼读 + 智能默认阶段 + 拼读闯关
// =========================================================================
const phonicsView = ref('lab')
const phonicsStages = [
  { id: 'term', label: '本学期' },
  { id: 'abc', label: '26字母' },
  { id: 'cvc', label: '短元音CVC' },
  { id: 'magic_e', label: '长元音' },
  { id: 'blends', label: '字母组合' },
]
const phonicsStage = ref('term')
const phonicsBankData = ref([])
let phonicsBankLoading = null

async function selectPhonicsStage(stageId) {
  phonicsStage.value = stageId
  phonicsIdx.value = 0
  if (stageId !== 'term' && !phonicsBankData.value.length) {
    if (!phonicsBankLoading) {
      phonicsBankLoading = import('../data/phonicsBank.js')
        .then((m) => { phonicsBankData.value = m.PHONICS_BANK || [] })
        .finally(() => { phonicsBankLoading = null })
    }
    await phonicsBankLoading
  }
}

function autoEnsurePhonicsStage() {
  const termPhonics = curriculum.value?.phonics || []
  if (!termPhonics.length && phonicsStage.value === 'term') {
    const grade = Number(activeTermMeta.value?.grade) || 1
    selectPhonicsStage(grade <= 2 ? 'abc' : grade <= 4 ? 'magic_e' : 'blends')
  }
}

const phonicsCards = computed(() => {
  if (phonicsStage.value === 'term') return curriculum.value.phonics || []
  return phonicsBankData.value.filter((c) => c.stage === phonicsStage.value)
})
const phonicsIdx = ref(0)
const phonicsCard = computed(() => {
  const cards = phonicsCards.value
  return cards.length ? cards[phonicsIdx.value % cards.length] : null
})
const phonicsCounter = computed(() => {
  const len = phonicsCards.value.length
  return len ? `${(phonicsIdx.value % len) + 1} / ${len}` : '0 / 0'
})
const phonicsRec = useVoiceRecorder('phonics')
const letterColors = [
  'bg-rose-100 border-rose-300 text-rose-700',
  'bg-amber-100 border-amber-300 text-amber-700',
  'bg-sky-100 border-sky-300 text-sky-700',
  'bg-emerald-100 border-emerald-300 text-emerald-700',
]

function playLetter(l) {
  speak(l, 'en-US', 0.75, `ph_${l}`)
}

function playPhonicsWhole() {
  const c = phonicsCard.value
  if (c) speak(c.word, 'en-US', 0.8, `en_${c.word.toLowerCase()}`)
}

function changePhonicsCard(step) {
  const len = phonicsCards.value.length
  if (!len) return
  phonicsIdx.value = (phonicsIdx.value + step + len) % len
  playPhonicsWhole()
}

// =========================================================================
// 3. 词义连连看（修复 q.word ReferenceError + 4/6/8 对 + 听音模式 + 计时）
// =========================================================================
const matchSize = ref(4)
const matchMode = ref('word')
const matchLeft = ref([])
const matchRight = ref([])
const matchSolved = ref([])
const matchPickedLeft = ref(null)
const matchWrongRight = ref('')
const matchCombo = ref(0)
const matchElapsedSec = ref(0)
const matchFeedback = reactive({ text: '', cls: '' })
let matchTimer = null
let matchClock = null

function stopMatchClock() {
  clearInterval(matchClock)
  matchClock = null
}

function startMatchClock() {
  stopMatchClock()
  matchElapsedSec.value = 0
  matchClock = setInterval(() => {
    if (ui.sub.english === 'match' && matchLeft.value.length && matchSolved.value.length < matchLeft.value.length) {
      matchElapsedSec.value++
    }
  }, 1000)
}

function selectMatchSize(sz) {
  matchSize.value = sz
  initMatchRound()
}

function initMatchRound() {
  clearTimeout(matchTimer)
  stopMatchClock()
  const pool = buildPoolFor('match')
  const pairs = pickMatchPairs(pool.length >= 2 ? pool : fallbackPoolAll.value, matchSize.value)
  if (pairs.length < 2) {
    matchLeft.value = []
    matchRight.value = []
    return
  }
  matchLeft.value = [...pairs].sort(() => Math.random() - 0.5)
  matchRight.value = [...pairs].sort(() => Math.random() - 0.5)
  matchSolved.value = []
  matchPickedLeft.value = null
  matchWrongRight.value = ''
  matchCombo.value = 0
  matchFeedback.text = ''
  matchFeedback.cls = ''
  startMatchClock()
}

function matchLeftClass(item) {
  if (matchSolved.value.includes(item.word)) return 'bg-emerald-50 border-emerald-200 text-emerald-500 opacity-60'
  if (matchPickedLeft.value?.word === item.word) return 'bg-violet-500 border-violet-600 text-white shadow-sm'
  return 'bg-white border-violet-200 text-violet-900'
}

function matchRightClass(item) {
  if (matchSolved.value.includes(item.word)) return 'bg-emerald-50 border-emerald-200 text-emerald-500 opacity-60'
  if (matchWrongRight.value === item.word) return 'bg-rose-100 border-rose-400 text-rose-700 animate-shake'
  return 'bg-amber-50/70 border-amber-200 text-stone-800'
}

function pickMatchLeft(item) {
  matchPickedLeft.value = item
  speak(item.word, 'en-US', 0.85, `en_${item.word.toLowerCase()}`)
}

function pickMatchRight(item) {
  if (!matchPickedLeft.value) {
    matchFeedback.text = '👆 请先点选左边的单词'
    matchFeedback.cls = 'text-amber-600'
    return
  }
  const target = matchPickedLeft.value
  if (target.word === item.word) {
    matchSolved.value.push(item.word)
    matchPickedLeft.value = null
    matchCombo.value++
    playComboSound(matchCombo.value)
    recordStat('english', true)
    recordVocabReview(target.word, true)
    if (matchSolved.value.length >= matchLeft.value.length) {
      stopMatchClock()
      const bonusText = matchElapsedSec.value <= 20 ? '⚡ 速度超快！' : ''
      rewardStars(3, 'english')
      playCelebrateSound()
      launchConfetti()
      matchFeedback.text = `🎉 全部配对成功！用时 ${matchElapsedSec.value} 秒 ${bonusText}奖励 +3⭐`
      matchFeedback.cls = 'text-emerald-600'
      matchTimer = setTimeout(() => initMatchRound(), 1500)
    } else {
      matchFeedback.text = `✅ 配对成功！(${matchSolved.value.length}/${matchLeft.value.length})`
      matchFeedback.cls = 'text-emerald-600'
    }
  } else {
    matchCombo.value = 0
    matchWrongRight.value = item.word
    playWrongSound()
    recordStat('english', false)
    recordVocabReview(target.word, false)
    matchFeedback.text = '💡 再仔细看看，这个不是它的意思哦'
    matchFeedback.cls = 'text-rose-500'
    setTimeout(() => {
      if (matchWrongRight.value === item.word) matchWrongRight.value = ''
    }, 650)
  }
}

// =========================================================================
// 4. 字母拼词挑战（缺字母填空 / 全拼 + 提示 + 物理键盘输入）
// =========================================================================
const SPELL_LEN_FILTERS = [
  { id: 'all', label: '全部' },
  { id: 'short', label: '短词 2-5' },
  { id: 'long', label: '长词 6-12' },
]
const spellMode = ref('blank')
const spellLenFilter = ref('all')
const spellTarget = ref(null)
const spellTiles = ref([])
const spellSlots = ref([])
const spellLocked = ref(false)
const spellHintsUsed = ref(0)
const spellFeedback = reactive({ text: '', cls: '' })
let spellTimer = null

const spellChars = computed(() =>
  String(spellTarget.value?.word || '')
    .replace(/[^a-zA-Z]/g, '')
    .toLowerCase()
    .split(''),
)

function selectSpellMode(m) {
  spellMode.value = m
  nextSpellWord()
}

function selectSpellLen(lf) {
  spellLenFilter.value = lf
  nextSpellWord()
}

function playSpellAudio() {
  if (!spellTarget.value) return
  speak(spellTarget.value.word, 'en-US', 0.85, `en_${spellTarget.value.word.toLowerCase()}`)
}

function spellSlotClass(idx) {
  const slot = spellSlots.value[idx]
  if (!slot) return 'bg-sky-50 text-sky-300 border-dashed border-sky-300'
  if (slot.fixed) return 'bg-emerald-50 text-emerald-700 border-emerald-300'
  return 'bg-sky-500 text-white border-sky-600 shadow-sm'
}

function nextSpellWord() {
  clearTimeout(spellTimer)
  spellLocked.value = false
  spellHintsUsed.value = 0
  spellFeedback.text = ''
  spellFeedback.cls = ''
  const pool = buildPoolFor('spell', spellLenFilter.value)
  const usable = pool.length ? pool : buildGameWordPool({
    source: vocabBankData.value.length ? 'bank' : 'term',
    termUnits: englishUnits.value,
    vocabBank: vocabBankData.value,
    mode: 'spell',
  })
  if (!usable.length) {
    spellTarget.value = null
    spellTiles.value = []
    spellSlots.value = []
    return
  }
  const picked = usable[Math.floor(Math.random() * usable.length)]
  spellTarget.value = picked
  const letters = picked.word.trim().toLowerCase().split('')

  if (spellMode.value === 'blank' && letters.length >= 3) {
    const blankCount = Math.max(1, Math.min(3, Math.ceil(letters.length * 0.45)))
    const indices = [...Array(letters.length).keys()].sort(() => Math.random() - 0.5).slice(0, blankCount)
    const blankSet = new Set(indices)
    spellSlots.value = letters.map((ch, idx) =>
      blankSet.has(idx) ? null : { id: `fixed-${idx}`, ch, fixed: true },
    )
    spellTiles.value = indices
      .map((idx) => ({ id: `${idx}-${letters[idx]}`, ch: letters[idx], used: false }))
      .sort(() => Math.random() - 0.5)
  } else {
    spellSlots.value = letters.map(() => null)
    spellTiles.value = letters
      .map((ch, idx) => ({ id: `${idx}-${ch}`, ch, used: false }))
      .sort(() => Math.random() - 0.5)
  }
}

function checkSpellComplete() {
  if (!spellSlots.value.every((s) => s !== null)) return
  const attempt = spellSlots.value.map((s) => s.ch).join('')
  const expected = spellChars.value.join('')
  if (attempt === expected) {
    spellLocked.value = true
    playCorrectSound()
    recordStat('english', true)
    recordVocabReview(spellTarget.value.word, true)
    const reward = spellHintsUsed.value > 0 ? 1 : 3
    rewardStars(reward, 'english')
    spellFeedback.text = `🎉 拼对啦！${spellTarget.value.word} (+${reward}⭐)`
    spellFeedback.cls = 'text-emerald-600'
    playSpellAudio()
    spellTimer = setTimeout(() => nextSpellWord(), 1200)
  } else {
    playWrongSound()
    recordStat('english', false)
    recordVocabReview(spellTarget.value.word, false)
    spellFeedback.text = '💡 顺序不太对哦，点一下蓝色字母可以退回重拼'
    spellFeedback.cls = 'text-rose-500'
  }
}

function pickSpellTile(tile) {
  if (spellLocked.value || tile.used) return
  const emptyIdx = spellSlots.value.findIndex((s) => s === null)
  if (emptyIdx === -1) return
  tile.used = true
  spellSlots.value[emptyIdx] = tile
  speak(tile.ch, 'en-US', 0.85, `ph_${tile.ch}`)
  checkSpellComplete()
}

function hintOneSpellLetter() {
  if (spellLocked.value || spellHintsUsed.value >= 2 || !spellTarget.value) return
  const emptyIdx = spellSlots.value.findIndex((s) => s === null)
  if (emptyIdx === -1) return
  const want = spellChars.value[emptyIdx]
  const tile = spellTiles.value.find((t) => !t.used && t.ch === want)
  if (!tile) return
  spellHintsUsed.value++
  tile.used = true
  spellSlots.value[emptyIdx] = { ...tile, fixed: true }
  speak(tile.ch, 'en-US', 0.85, `ph_${tile.ch}`)
  checkSpellComplete()
}

function removeSpellSlot(idx) {
  if (spellLocked.value) return
  const tile = spellSlots.value[idx]
  if (!tile || tile.fixed) return
  tile.used = false
  spellSlots.value[idx] = null
  spellFeedback.text = ''
}

function clearSpellSlots() {
  if (spellLocked.value) return
  spellSlots.value = spellSlots.value.map((s) => (s?.fixed ? s : null))
  spellTiles.value.forEach((t) => {
    const stillUsedByFixed = spellSlots.value.some((s) => s?.fixed && s?.id === t.id)
    t.used = stillUsedByFixed
  })
  spellFeedback.text = ''
}

function onSwitchEnglishTab(tab) {
  stopSpeaking()
  switchSubTab('english', tab)
  if (tab === 'match' && !matchLeft.value.length) initMatchRound()
  if (tab === 'spell' && !spellTarget.value) nextSpellWord()
}

// =========================================================================
// 键盘快捷键（1-4 / Space 听音选图；a-z / Backspace 拼词）
// =========================================================================
function onKeydown(e) {
  const tag = String(e.target?.tagName || '').toLowerCase()
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return
  if (ui.sub.english === 'listen') {
    if (e.code === 'Space') {
      e.preventDefault()
      playEnglishAudio()
      return
    }
    const num = Number(e.key)
    if (num >= 1 && num <= 4 && engOptions.value[num - 1]) {
      answerEnglish(engOptions.value[num - 1])
    }
  } else if (ui.sub.english === 'spell' && !spellLocked.value) {
    if (e.key === 'Backspace') {
      for (let i = spellSlots.value.length - 1; i >= 0; i--) {
        if (spellSlots.value[i] && !spellSlots.value[i].fixed) {
          e.preventDefault()
          removeSpellSlot(i)
          break
        }
      }
      return
    }
    if (/^[a-zA-Z]$/.test(e.key)) {
      const ch = e.key.toLowerCase()
      const tile = spellTiles.value.find((t) => !t.used && t.ch === ch)
      if (tile) pickSpellTile(tile)
    }
  }
}

// =========================================================================
// 重置与生命周期
// =========================================================================
function resetAll() {
  if (selectedEngUnitId.value !== 'all' && !englishUnits.value.some((u) => u.id === selectedEngUnitId.value)) {
    selectedEngUnitId.value = 'all'
  }
  refreshCurrentGame()
  phonicsIdx.value = 0
  autoEnsurePhonicsStage()
}

watch(curriculum, () => resetAll())
watch(() => ui.sub.english, (tab) => {
  if (tab === 'phonics') autoEnsurePhonicsStage()
  if (tab === 'match') startMatchClock()
  else stopMatchClock()
})

onMounted(() => {
  resetAll()
  ensureVocabBankLoaded()
  window.addEventListener('keydown', onKeydown)
})

function cleanupTimersAndAudio() {
  clearTimeout(engNextTimer)
  clearTimeout(matchTimer)
  clearTimeout(spellTimer)
  stopMatchClock()
  try { stopSpeaking() } catch {}
}

onActivated(() => {
  window.addEventListener('keydown', onKeydown)
  if (ui.sub.english === 'match' && matchLeft.value.length && matchSolved.value.length < matchLeft.value.length) {
    startMatchClock()
  }
})

onDeactivated(() => {
  cleanupTimersAndAudio()
  window.removeEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  cleanupTimersAndAudio()
  window.removeEventListener('keydown', onKeydown)
})
</script>
