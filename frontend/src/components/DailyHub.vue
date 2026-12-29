<template>
  <section class="space-y-4">
    <!-- 顶部：连续打卡 + 宠物养成 -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
      <div class="bg-white border-2 border-orange-200 rounded-3xl p-4 flex items-center justify-between">
        <div>
          <div class="text-xs font-bold text-orange-500">连续学习打卡</div>
          <div class="flex items-baseline gap-1 mt-1">
            <span class="text-3xl sm:text-4xl font-extrabold text-orange-600">{{ streakDays }}</span>
            <span class="text-sm font-extrabold text-orange-500">天</span>
          </div>
          <div class="text-xs text-stone-500 mt-1">连续打卡可解锁「坚持三天」「一周打卡王」徽章</div>
        </div>
        <div class="text-4xl sm:text-5xl shrink-0">🔥</div>
      </div>

      <PetStatusCard />
    </div>

    <!-- 跨学科艾宾浩斯统一复习中心：今日必复习 -->
    <div class="bg-gradient-to-r from-indigo-50 to-violet-50 border-2 border-indigo-200 rounded-3xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <div class="flex items-center gap-2">
          <span class="text-base font-extrabold text-indigo-900">⚡ 今日必复习</span>
          <span class="text-xs font-extrabold px-2.5 py-1 rounded-full bg-indigo-500 text-white">到期 {{ srsDueQueue.length }} 题</span>
        </div>
        <p class="text-xs text-stone-500 mt-1">数学错题 · 语文听写错词 · 英语单词，按艾宾浩斯节律三科交替 3 分钟快刷</p>
      </div>
      <button
        v-if="srsDueQueue.length"
        type="button"
        class="btn-bounce min-h-[48px] px-5 py-3 rounded-2xl bg-indigo-600 text-white font-extrabold text-sm shrink-0"
        @click="showSrsRunner = true"
      >
        🚀 开始今日复习
      </button>
      <div v-else class="shrink-0 px-4 py-2.5 rounded-2xl bg-emerald-100 text-emerald-800 font-extrabold text-sm">
        ✅ 今日错题已清空
      </div>
    </div>

    <!-- 顶部新玩法快捷入口 -->
    <div class="bg-white border-2 border-violet-200 rounded-3xl p-4 space-y-2.5">
      <div class="flex items-center justify-between">
        <h3 class="font-extrabold text-violet-900">🎮 动手玩一玩</h3>
        <span class="text-[11px] font-bold text-violet-500">点一下直接开玩</span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <button
          type="button"
          class="btn-bounce text-left rounded-2xl border-2 border-sky-200 bg-sky-50 hover:bg-sky-100 p-3 flex items-center gap-3 shadow-2xs"
          @click="goQuick('math', 'paper')"
        >
          <span class="w-11 h-11 rounded-xl bg-white border border-sky-200 flex items-center justify-center text-2xl shrink-0">📝</span>
          <div class="min-w-0">
            <div class="text-sm font-extrabold text-sky-900 truncate">数学模拟卷</div>
            <div class="text-[11px] font-bold text-sky-700 truncate">1~6 年级同步真题</div>
          </div>
        </button>

        <button
          type="button"
          class="btn-bounce text-left rounded-2xl border-2 border-sky-200 bg-sky-50 hover:bg-sky-100 p-3 flex items-center gap-3 shadow-2xs"
          @click="goQuick('math', 'interactive')"
        >
          <span class="w-11 h-11 rounded-xl bg-white border border-sky-200 flex items-center justify-center text-2xl shrink-0">{{ isLowGrade ? '🍎' : '🧪' }}</span>
          <div class="min-w-0">
            <div class="text-sm font-extrabold text-sky-900 truncate">{{ isLowGrade ? '凑十/破十操作台' : '数学互动实验台' }}</div>
            <div class="text-[11px] font-bold text-sky-700 truncate">{{ isLowGrade ? '动手摆一摆，秒懂加减法' : '分数/方程/几何可视化操作' }}</div>
          </div>
        </button>

        <button
          type="button"
          class="btn-bounce text-left rounded-2xl border-2 border-sky-200 bg-sky-50 hover:bg-sky-100 p-3 flex items-center gap-3 shadow-2xs"
          @click="goQuick('math', 'market')"
        >
          <span class="w-11 h-11 rounded-xl bg-white border border-sky-200 flex items-center justify-center text-2xl shrink-0">🏪</span>
          <div class="min-w-0">
            <div class="text-sm font-extrabold text-sky-900 truncate">小步龙小店</div>
            <div class="text-[11px] font-bold text-sky-700 truncate">接单算账 · 找零解锁</div>
          </div>
        </button>

        <button
          type="button"
          class="btn-bounce text-left rounded-2xl border-2 border-sky-200 bg-sky-50 hover:bg-sky-100 p-3 flex items-center gap-3 shadow-2xs"
          @click="goQuick('math', 'brain')"
        >
          <span class="w-11 h-11 rounded-xl bg-white border border-sky-200 flex items-center justify-center text-2xl shrink-0">🧠</span>
          <div class="min-w-0">
            <div class="text-sm font-extrabold text-sky-900 truncate">数学思维拓展</div>
            <div class="text-[11px] font-bold text-sky-700 truncate">课外逻辑 · 无限出题</div>
          </div>
        </button>

        <button
          type="button"
          class="btn-bounce text-left rounded-2xl border-2 border-rose-200 bg-rose-50 hover:bg-rose-100 p-3 flex items-center gap-3 shadow-2xs"
          @click="goQuick('chinese', isLowGrade ? 'pinyin' : 'reading')"
        >
          <span class="w-11 h-11 rounded-xl bg-white border border-rose-200 flex items-center justify-center text-2xl shrink-0">{{ isLowGrade ? '🚂' : '📖' }}</span>
          <div class="min-w-0">
            <div class="text-sm font-extrabold text-rose-900 truncate">{{ isLowGrade ? '声调小车拼装台' : '语文读写工坊' }}</div>
            <div class="text-[11px] font-bold text-rose-700 truncate">{{ isLowGrade ? '听音拼读 · 轻松学拼音' : '精读赏析 · 写作小教练' }}</div>
          </div>
        </button>

        <button
          type="button"
          class="btn-bounce text-left rounded-2xl border-2 border-rose-200 bg-rose-50 hover:bg-rose-100 p-3 flex items-center gap-3 shadow-2xs"
          @click="goQuick('chinese', 'fun')"
        >
          <span class="w-11 h-11 rounded-xl bg-white border border-rose-200 flex items-center justify-center text-2xl shrink-0">🎯</span>
          <div class="min-w-0">
            <div class="text-sm font-extrabold text-rose-900 truncate">语文趣味拓展</div>
            <div class="text-[11px] font-bold text-rose-700 truncate">反义词 · 成语歇后语</div>
          </div>
        </button>

        <button
          type="button"
          class="btn-bounce text-left rounded-2xl border-2 border-indigo-200 bg-indigo-50 hover:bg-indigo-100 p-3 flex items-center gap-3 shadow-2xs"
          @click="goQuick('english', 'dialog')"
        >
          <span class="w-11 h-11 rounded-xl bg-white border border-indigo-200 flex items-center justify-center text-2xl shrink-0">💬</span>
          <div class="min-w-0">
            <div class="text-sm font-extrabold text-indigo-900 truncate">英语日常句型</div>
            <div class="text-[11px] font-bold text-indigo-700 truncate">点读发音 · 跟读录音</div>
          </div>
        </button>

        <button
          type="button"
          class="btn-bounce text-left rounded-2xl border-2 border-indigo-200 bg-indigo-50 hover:bg-indigo-100 p-3 flex items-center gap-3 shadow-2xs"
          @click="goQuick('english', 'listen')"
        >
          <span class="w-11 h-11 rounded-xl bg-white border border-indigo-200 flex items-center justify-center text-2xl shrink-0">🔤</span>
          <div class="min-w-0">
            <div class="text-sm font-extrabold text-indigo-900 truncate">单词趣味闯关</div>
            <div class="text-[11px] font-bold text-indigo-700 truncate">听音选图 · 连连看 · 拼词</div>
          </div>
        </button>
      </div>
    </div>

    <!-- 每日任务（18 选 3 动态轮换 + 全勤宝箱） -->
    <div class="bg-white border-2 border-amber-200 rounded-3xl p-4 space-y-2.5">
      <div class="flex items-center justify-between">
        <h3 class="font-extrabold text-amber-900">📋 今日任务（每日轮换）</h3>
        <span class="text-xs font-bold text-stone-500">每天 0 点刷新 · 领完开启宝箱</span>
      </div>
      <div v-for="q in quests" :key="q.id" class="flex items-center gap-2.5 bg-amber-50/70 border border-amber-100 rounded-2xl px-3 py-2.5">
        <span class="text-xl">{{ q.icon }}</span>
        <div class="flex-1 min-w-0">
          <div class="text-sm font-extrabold text-stone-700">{{ q.name }}</div>
          <div class="flex items-center gap-2 mt-1 min-w-0">
            <div class="flex-1 min-w-[60px] h-2 bg-amber-100 rounded-full overflow-hidden max-w-[180px]">
              <div class="h-full bg-amber-500 rounded-full transition-[width] duration-300 ease-out" :style="{ width: Math.min(100, (q.current / q.target) * 100) + '%' }"></div>
            </div>
            <span class="text-[11px] font-bold text-stone-500 shrink-0 tabular-nums">{{ q.current }}/{{ q.target }}</span>
          </div>
        </div>
        <button
          class="btn-bounce tablet-touch-btn shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold"
          :class="q.claimed ? 'bg-stone-100 text-stone-400' : q.done ? 'bg-amber-500 text-white shadow-sm' : 'bg-stone-100 text-stone-400'"
          @click="onClaimQuest(q.id)"
        >
          {{ q.claimed ? '已领取' : `+${q.reward}⭐` }}
        </button>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 px-3 py-2.5" :class="bonusClaimed ? 'bg-stone-50 border-stone-200' : allQuestsDone ? 'bg-gradient-to-r from-amber-100 to-yellow-100 border-amber-400' : 'bg-stone-50/60 border-dashed border-amber-200'">
        <div class="text-xs font-extrabold" :class="allQuestsDone && !bonusClaimed ? 'text-amber-900' : 'text-stone-500'">
          🎁 每日全勤宝箱：领完今日 3 项任务额外奖 +{{ ALL_QUESTS_BONUS_STARS }}⭐ &amp; 宠物双倍好心情
        </div>
        <button
          type="button"
          class="btn-bounce tablet-touch-btn shrink-0 px-3.5 py-1.5 rounded-xl text-xs font-extrabold"
          :class="bonusClaimed ? 'bg-stone-100 text-stone-400' : allQuestsDone ? 'bg-amber-500 text-white shadow-sm' : 'bg-stone-100 text-stone-400'"
          :disabled="!allQuestsDone || bonusClaimed"
          @click="claimAllQuestsBonus()"
        >
          {{ bonusClaimed ? '已开启' : allQuestsDone ? '打开宝箱' : '待完成' }}
        </button>
      </div>
    </div>

    <!-- 每日一练 + 错题变式练 -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
      <div class="bg-white border-2 border-sky-200 rounded-3xl p-4 flex flex-col justify-between gap-3">
        <div>
          <div class="flex items-center justify-between">
            <h3 class="font-extrabold text-sky-900">🎯 每日一练</h3>
            <span class="text-[11px] font-bold px-2 py-0.5 rounded-full" :class="dailyPack ? 'bg-emerald-100 text-emerald-700' : 'bg-sky-100 text-sky-700'">
              {{ dailyPack ? '后台精选' : '智能组题' }}
            </span>
          </div>
          <p class="text-xs text-stone-500 mt-1.5">{{ dailyTitle }}</p>
          <p class="text-[11px] text-stone-500 mt-0.5">{{ dailyQuestions.length }} 道题 · 语文 / 数学 / 英语混合</p>
          <div v-if="dailyRecord" class="mt-2 inline-flex items-center gap-1 text-xs font-extrabold text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-full px-2.5 py-1">
            ✅ 今日已完成 {{ dailyRecord.done ?? dailyRecord.total }}/{{ dailyRecord.total }} 题 · 答对 {{ dailyRecord.correct }} 题
          </div>
        </div>
        <button
          class="btn-bounce w-full py-3 rounded-2xl font-extrabold text-sm"
          :class="dailyRecord ? 'bg-sky-100 text-sky-700' : 'bg-sky-500 text-white shadow-sm'"
          @click="startQuiz('daily')"
        >
          {{ dailyRecord ? '再挑战一次' : '🚀 开始每日一练' }}
        </button>
      </div>

      <div class="bg-white border-2 border-rose-200 rounded-3xl p-4 flex flex-col justify-between gap-3">
        <div>
          <div class="flex items-center justify-between">
            <h3 class="font-extrabold text-rose-900">⚔️ 错题变式练</h3>
            <span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">间隔复习</span>
          </div>
          <p class="text-xs text-stone-500 mt-1.5">根据错题自动生成同类新题，答对后按 1→3→7→15 天安排下次复习。</p>
          <p class="text-[11px] text-stone-500 mt-0.5">待复习 {{ dueCount }} 题 · 错题本共 {{ wrongTotal }} 题</p>
        </div>
        <button
          class="btn-bounce w-full py-3 rounded-2xl font-extrabold text-sm"
          :class="wrongTotal ? 'bg-rose-500 text-white shadow-sm' : 'bg-stone-100 text-stone-400'"
          :disabled="!wrongTotal"
          @click="startQuiz('review')"
        >
          {{ wrongTotal ? `🧠 开始复习 (${reviewQuestions.length} 题)` : '暂无错题，真棒！' }}
        </button>
      </div>
    </div>

    <!-- 折叠区：本周专题 / 徽章墙 / 家庭排行榜 / 内容同步（让首屏更清爽） -->
    <div class="bg-white border-2 border-stone-200 rounded-3xl overflow-hidden">
      <button
        type="button"
        class="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left hover:bg-stone-50 transition"
        @click="showMore = !showMore"
      >
        <div class="flex items-center gap-2 min-w-0">
          <span class="text-xl">🏅</span>
          <div class="min-w-0">
            <div class="text-sm font-extrabold text-stone-700 truncate">更多：我的成就、本周专题与同步</div>
            <div class="text-[11px] font-bold text-stone-500">
              徽章 {{ earnedCount }}/{{ BADGES.length }} · 题库 rev.{{ store.contentSync.revision ?? store.remoteRevision ?? '内置' }}
            </div>
          </div>
        </div>
        <span class="text-xs font-extrabold text-stone-500 bg-stone-100 px-2.5 py-1 rounded-full shrink-0">
          {{ showMore ? '收起 ▴' : '展开 ▾' }}
        </span>
      </button>

      <div v-if="showMore" class="p-3 sm:p-4 pt-1 space-y-3 border-t border-stone-100 bg-stone-50/40">
        <!-- 本周专题 -->
        <div class="bg-white border-2 border-violet-200 rounded-3xl p-4 space-y-2.5">
          <div class="flex items-center justify-between">
            <h3 class="font-extrabold text-violet-900">🌈 本周专题</h3>
            <span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-violet-100 text-violet-700">{{ weeklyPack ? '后台精选' : '本周主题' }}</span>
          </div>
          <template v-if="weeklyTheme">
            <div class="flex items-center gap-2">
              <span class="text-3xl">{{ weeklyTheme.emoji }}</span>
              <div>
                <div class="font-extrabold text-stone-800">{{ weeklyTheme.title }}</div>
                <div class="text-[11px] text-stone-500">{{ weeklyTheme.source === 'feed' ? '来自远程内容源' : '每周自动更新' }}</div>
              </div>
            </div>
            <p class="text-xs text-stone-600 leading-relaxed">{{ weeklyTheme.intro }}</p>
            <div v-if="weeklyTheme.words?.length" class="flex flex-wrap gap-1.5">
              <button
                v-for="w in weeklyTheme.words"
                :key="w.text"
                class="btn-bounce text-xs font-bold bg-violet-50 border border-violet-200 text-violet-800 rounded-full px-2.5 py-1 touch-hit-expand"
                @click="speakWord(w)"
              >
                {{ w.text }} <span class="text-[11px] font-normal text-violet-500">{{ w.pinyin }}</span>
              </button>
            </div>
          </template>
          <div v-else class="text-xs text-stone-500">本周专题准备中，后台发布后会自动同步到这里～</div>
        </div>

        <!-- 徽章进度摘要（完整徽章墙与纪念册已统一收拢至「成长」中心） -->
        <button
          type="button"
          class="w-full btn-bounce bg-white border-2 border-stone-200 hover:border-amber-300 rounded-3xl p-4 flex items-center justify-between gap-3 text-left"
          @click="switchTab('growth')"
        >
          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between">
              <span class="font-extrabold text-stone-700 text-sm">🏅 成就勋章与成长纪念册</span>
              <span class="text-xs font-extrabold text-amber-600">已获 {{ earnedCount }} / {{ BADGES.length }}</span>
            </div>
            <div class="h-2 bg-stone-100 rounded-full overflow-hidden mt-2">
              <div
                class="h-full bg-amber-400 rounded-full transition-[width] duration-300 ease-out"
                :style="{ width: Math.round((earnedCount / Math.max(1, BADGES.length)) * 100) + '%' }"
              ></div>
            </div>
          </div>
          <span class="text-xs font-extrabold text-amber-600 shrink-0">查看 →</span>
        </button>

        <!-- 排行榜 + 同步状态 -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div class="bg-white border-2 border-amber-200 rounded-3xl p-4 space-y-2">
            <h3 class="font-extrabold text-amber-900">👨‍👩‍👧 家庭共学足迹</h3>
            <div v-if="leaderboard.length" class="space-y-1.5">
              <div
                v-for="u in leaderboard"
                :key="u.username"
                class="flex items-center gap-2 rounded-xl px-2.5 py-1.5"
                :class="u.username === store.session?.username ? 'bg-amber-50 border border-amber-200' : 'bg-stone-50'"
              >
                <span class="text-lg">🦁</span>
                <span class="flex-1 text-sm font-extrabold text-stone-700 truncate">{{ u.nickname }}</span>
                <span class="text-[11px] font-bold text-emerald-600">已坚持 {{ u.streak }} 天</span>
                <span class="text-xs font-extrabold text-amber-600">⭐{{ u.stars }}</span>
              </div>
            </div>
            <p class="text-[11px] text-stone-500">每个小朋友都有自己的成长节奏，不作排名比较，只记录一起学习的足迹。</p>
          </div>

          <div class="bg-white border-2 border-sky-200 rounded-3xl p-4 space-y-2">
            <div class="flex items-center justify-between">
              <h3 class="font-extrabold text-sky-900">☁️ 内容自动同步</h3>
              <span class="inline-flex items-center gap-1 text-[11px] font-bold" :class="syncStatus.cls">
                <span class="w-2 h-2 rounded-full" :class="syncStatus.dot"></span>{{ syncStatus.text }}
              </span>
            </div>
            <div class="text-xs text-stone-600 space-y-1">
              <div>题库版本：<span class="font-extrabold">rev.{{ store.contentSync.revision ?? store.remoteRevision ?? '内置' }}</span></div>
              <div>上次检查：{{ lastCheckedText }}</div>
              <div class="text-[11px] text-stone-500">联网后自动比对版本，只下载变化内容；离线也能继续玩。</div>
            </div>
            <button
              class="btn-bounce w-full py-2 rounded-xl bg-sky-500 text-white font-extrabold text-xs"
              :disabled="store.contentSync.updating"
              @click="checkContentSync({ silent: false })"
            >
              {{ store.contentSync.updating ? '检查中...' : '🔄 立即检查更新' }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 答题弹窗 -->
    <div
      v-if="quiz"
      role="dialog"
      aria-modal="true"
      :aria-label="quiz.mode === 'daily' ? '每日一练' : '错题变式练'"
      class="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
    >
      <div class="bg-white rounded-3xl max-w-lg w-full p-4 sm:p-6 shadow-xl border-2 border-amber-200 space-y-4 max-h-[92dvh] overflow-y-auto">
        <template v-if="!quiz.finished">
          <div class="flex items-center justify-between">
            <span class="text-xs font-extrabold px-2.5 py-1 rounded-full" :class="quiz.mode === 'daily' ? 'bg-sky-100 text-sky-700' : 'bg-rose-100 text-rose-700'">
              {{ quiz.mode === 'daily' ? '🎯 每日一练' : '⚔️ 错题变式练' }}
            </span>
            <span class="text-xs font-bold text-stone-500">第 {{ quiz.index + 1 }} / {{ quiz.questions.length }} 题</span>
          </div>
          <div class="h-2 bg-stone-100 rounded-full overflow-hidden">
            <div class="h-full bg-amber-400 rounded-full transition-[width] duration-300 ease-out" :style="{ width: (quiz.index / quiz.questions.length) * 100 + '%' }"></div>
          </div>
          <div class="flex items-center gap-2">
            <span class="text-[11px] font-extrabold bg-stone-100 text-stone-600 px-2 py-0.5 rounded-lg">{{ currentQ.type }}</span>
            <span class="text-[11px] font-extrabold px-2 py-0.5 rounded-lg" :class="subjectBadgeCls">{{ subjectLabel(currentQ.subject) }}</span>
          </div>
          <div class="text-xl sm:text-2xl font-extrabold text-stone-800 text-center py-2 flex items-center justify-center gap-2 flex-wrap">
            <span>{{ currentQ.prompt }}</span>
            <button
              v-if="currentQ.audioText"
              type="button"
              class="btn-bounce px-2.5 py-1 rounded-full bg-amber-100 border border-amber-300 text-xs font-extrabold text-amber-800 touch-hit-expand"
              @click="speak(currentQ.audioText, 'zh-CN', 0.85, currentQ.audioKey || undefined)"
            >
              🔊 听一听
            </button>
          </div>
          <div class="grid grid-cols-2 gap-2.5">
            <button
              v-for="(o, i) in currentQ.options"
              :key="i"
              class="btn-bounce rounded-2xl border-2 py-3.5 px-2 font-extrabold text-stone-800 break-all text-base"
              :class="optionClass(o)"
              :disabled="quiz.locked"
              @click="answerQuiz(o)"
            >
              {{ o }}
            </button>
          </div>
          <div v-if="quiz.feedback" class="text-center text-sm font-extrabold" :class="quiz.feedbackOk ? 'text-emerald-600' : 'text-rose-500'">{{ quiz.feedback }}</div>
          <div class="flex justify-between items-center">
            <button class="btn-bounce text-xs font-bold text-stone-500 px-3 py-2" @click="closeQuiz">先退出</button>
            <button v-if="quiz.locked" class="btn-bounce px-5 py-2.5 rounded-2xl font-extrabold text-sm bg-amber-500 text-white" @click="nextQuestion">
              {{ quiz.index + 1 >= quiz.questions.length ? '查看成绩' : '下一题 →' }}
            </button>
          </div>
        </template>
        <template v-else>
          <div class="text-center space-y-3">
            <div class="text-6xl">{{ resultEmoji }}</div>
            <h3 class="text-2xl font-extrabold text-stone-800">{{ quiz.mode === 'daily' ? '每日一练完成！' : '错题复习完成！' }}</h3>
            <div class="text-lg font-extrabold text-amber-600">答对 {{ quiz.correct }} / {{ quiz.questions.length }} 题</div>
            <div v-if="quiz.reward > 0" class="text-sm font-extrabold text-emerald-600">奖励 +{{ quiz.reward }}⭐</div>
            <p v-if="quiz.alreadyClaimed" class="text-xs font-extrabold text-amber-600">今日奖励已领取，再练一遍巩固记忆！</p>
            <p v-if="quiz.mode === 'daily'" class="text-xs text-stone-500">明天再来挑战新的一套题吧！</p>
            <p v-else class="text-xs text-stone-500">答对的错题已按间隔重复安排下次复习。</p>
            <button class="btn-bounce w-full py-3 rounded-2xl bg-amber-500 text-white font-extrabold" @click="closeQuiz">太棒了，继续加油！</button>
          </div>
        </template>
      </div>
    </div>

    <UnifiedReviewRunner :open="showSrsRunner" :queue="srsDueQueue" @close="showSrsRunner = false" />
  </section>
</template>

<script setup>
import { computed, onMounted, onDeactivated, onBeforeUnmount, ref, watch } from 'vue'
import PetStatusCard from './pet/PetStatusCard.vue'
import UnifiedReviewRunner from './review/UnifiedReviewRunner.vue'
import { collectDueReviewQueue } from '../utils/srsEngine.js'
import {
  store,
  curriculum,
  activeTerm,
  todayStr,
  streakDays,
  dailyQuests,
  allDailyQuestsDone,
  allDailyQuestsBonusClaimed,
  claimQuest,
  claimAllQuestsBonus,
  checkContentSync,
  refreshPacks,
  recordStat,
  addWrongQuestion,
  rewardStars,
  recordDailyPractice,
  applyReviewResult,
  getFamilyLeaderboard,
} from '../store/app.js'
import { switchTab, switchSubTab, showToast, launchConfetti } from '../store/ui.js'
import { parseGradeNum } from '../../../shared/grade-stage.mjs'

const isLowGrade = computed(() => parseGradeNum(activeTerm.value) <= 2)

function goQuick(tab, sub) {
  switchTab(tab)
  if (sub) switchSubTab(tab, sub)
}
import { speak, stopSpeaking, playCorrectSound, playWrongSound, playCelebrateSound } from '../utils/audio.js'
import { BADGES, hasBadge, ALL_QUESTS_BONUS_STARS } from '../utils/game.js'
import { buildDailyQuestionsLocal, buildReviewQuestions, countDueWrong } from '../utils/daily.js'
import { useDialogA11y } from '../composables/useDialogA11y.js'

const quests = dailyQuests
const allQuestsDone = allDailyQuestsDone
const bonusClaimed = allDailyQuestsBonusClaimed
const showMore = ref(false)

const badgeList = computed(() => BADGES.map((b) => ({ ...b, earned: hasBadge(store.profile, b.id) })))
const earnedCount = computed(() => badgeList.value.filter((b) => b.earned).length)

const leaderboard = computed(() => getFamilyLeaderboard())

const dailyPack = computed(() => store.packs?.daily || null)
const dailyQuestions = computed(() => {
  const pack = dailyPack.value
  if (pack?.content?.questions?.length) return pack.content.questions
  return buildDailyQuestionsLocal(curriculum.value, todayStr(), activeTerm.value)
})
const dailyTitle = computed(() => dailyPack.value?.title || `今日智能组题 · ${todayStr().slice(5)}`)
const dailyRecord = computed(() => store.profile?.dailyPractice?.[todayStr()] || null)

const weeklyPack = computed(() => store.packs?.weekly || null)
const weeklyTheme = computed(() => weeklyPack.value?.content?.theme || null)

const wrongTotal = computed(() => (store.profile?.wrongQuestions || []).length)
const dueCount = computed(() => countDueWrong(store.profile?.wrongQuestions || [], todayStr()))
const showSrsRunner = ref(false)
const srsDueQueue = computed(() => collectDueReviewQueue(store.profile, todayStr(), 15))
const reviewQuestions = computed(() => buildReviewQuestions(store.profile?.wrongQuestions || [], curriculum.value, 5, todayStr()))

const syncStatus = computed(() => {
  const s = store.contentSync
  if (!store.online) return { text: '离线模式', cls: 'text-amber-600', dot: 'bg-amber-500' }
  if (s.updating || s.status === 'checking') return { text: '同步中...', cls: 'text-sky-600', dot: 'bg-sky-500 animate-pulse' }
  if (s.status === 'error') return { text: '同步失败', cls: 'text-rose-600', dot: 'bg-rose-500' }
  if (s.status === 'synced') return { text: '已是最新', cls: 'text-emerald-600', dot: 'bg-emerald-500' }
  return { text: '待检查', cls: 'text-stone-500', dot: 'bg-stone-400' }
})

const lastCheckedText = computed(() => {
  const t = store.contentSync.lastCheckedAt
  if (!t) return '尚未检查'
  const d = new Date(t)
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
})

function onClaimQuest(id) {
  const ok = claimQuest(id)
  if (!ok) {
    const q = quests.value.find((x) => x.id === id)
    if (q && q.done && q.claimed) showToast('今天的奖励已经领过啦')
    else showToast('还没有完成这个任务哦，快去加油吧！')
  }
}

function speakWord(w) {
  speak(w.text, 'zh-CN', 0.9)
}

// -------------------------------------------------------------------------
// 答题流程（每日一练 / 错题变式练共用）
// -------------------------------------------------------------------------
const quiz = ref(null)
function closeQuiz() {
  stopSpeaking()
  quiz.value = null
}
useDialogA11y(computed(() => Boolean(quiz.value)), () => { closeQuiz() })
watch(() => store.profile?.childId, () => { closeQuiz() })

const currentQ = computed(() => quiz.value?.questions?.[quiz.value.index] || null)

const resultEmoji = computed(() => {
  if (!quiz.value) return '🎉'
  const { correct, questions } = quiz.value
  if (correct === questions.length) return '🏆'
  if (correct >= questions.length / 2) return '🎉'
  return '💪'
})

const subjectLabel = (s) => ({ math: '数学', chinese: '语文', english: '英语' }[s] || '综合')
const subjectBadgeCls = computed(() => {
  const s = currentQ.value?.subject
  if (s === 'math') return 'bg-sky-100 text-sky-700'
  if (s === 'chinese') return 'bg-rose-100 text-rose-700'
  return 'bg-violet-100 text-violet-700'
})

function optionClass(o) {
  const qz = quiz.value
  if (!qz || !qz.locked) return 'bg-amber-50 border-amber-200'
  const q = currentQ.value
  if (String(o) === String(q.answer)) return 'bg-emerald-100 border-emerald-400 text-emerald-800'
  if (String(o) === String(qz.selected)) return 'bg-rose-100 border-rose-400 text-rose-700'
  return 'bg-stone-50 border-stone-200 opacity-60'
}

function startQuiz(mode) {
  const questions =
    mode === 'daily'
      ? dailyQuestions.value.map((q) => ({ ...q }))
      : reviewQuestions.value.map((q) => ({ ...q }))
  if (!questions.length) {
    showToast(mode === 'review' ? '暂时没有需要复习的错题' : '题目准备中，请稍后再试')
    return
  }
  quiz.value = {
    mode,
    questions,
    index: 0,
    correct: 0,
    selected: null,
    locked: false,
    feedback: '',
    feedbackOk: false,
    finished: false,
    reward: 0,
    alreadyClaimed: false,
  }
}

function answerQuiz(option) {
  const qz = quiz.value
  if (!qz || qz.locked) return
  const q = qz.questions[qz.index]
  const ok = String(option) === String(q.answer)
  qz.selected = option
  qz.locked = true
  qz.feedbackOk = ok
  if (ok) {
    qz.correct++
    playCorrectSound()
    qz.feedback = '🎉 答对啦！真棒！'
  } else {
    playWrongSound()
    qz.feedback = `💡 正确答案是：${q.answer}`
  }
  if (qz.mode === 'daily' && !ok) {
    addWrongQuestion({
      type: q.type || '每日一练',
      subject: q.subject,
      prompt: q.prompt,
      answer: q.answer,
      options: q.options,
      ...(q.explanation || q.explain ? { explanation: q.explanation || q.explain } : {}),
      ...(q.visual ? { visual: JSON.parse(JSON.stringify(q.visual)), visualSource: q.visualSource || 'paper' } : {}),
      ...(q.audioKey || q.audioText
        ? {
            audioKey: q.audioKey || '',
            audioText: q.audioText || '',
            audioLang: q.audioLang || (q.subject === 'english' ? 'en-US' : 'zh-CN'),
          }
        : {}),
    })
  }
  recordStat(q.subject, ok)
  if (qz.mode === 'review' && q.wrongId !== undefined) {
    applyReviewResult(q.wrongId, ok)
  }
}

function nextQuestion() {
  const qz = quiz.value
  if (!qz) return
  if (qz.index + 1 >= qz.questions.length) {
    finishQuiz()
    return
  }
  qz.index++
  qz.locked = false
  qz.selected = null
  qz.feedback = ''
  qz.feedbackOk = false
}

function finishQuiz() {
  const qz = quiz.value
  if (!qz || qz.finished) return
  qz.finished = true
  const total = qz.questions.length
  const correct = qz.correct
  if (qz.mode === 'daily') {
    const reward = Math.min(15, correct * 2)
    let granted = false
    if (reward > 0) {
      granted = rewardStars(reward, null, {
        refKey: `daily_practice:${todayStr()}`,
        reason: '每日一练完成奖励',
      })
    }
    qz.reward = granted ? reward : 0
    qz.alreadyClaimed = reward > 0 && !granted
    recordDailyPractice(correct, total)
    if (correct === total) {
      playCelebrateSound()
      launchConfetti()
    }
  } else {
    qz.reward = correct
    if (correct > 0) {
      rewardStars(correct)
      playCelebrateSound()
    }
  }
}

onMounted(() => {
  refreshPacks({ silent: true })
})

onDeactivated(stopSpeaking)
onBeforeUnmount(stopSpeaking)
</script>
