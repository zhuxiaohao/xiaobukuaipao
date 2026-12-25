<template>
  <section class="space-y-4">
    <!-- 乘法锁 -->
    <div v-if="!ui.parentUnlocked" class="bg-white border-4 border-stone-200 rounded-3xl p-6 text-center space-y-4 shadow-sm max-w-md mx-auto">
      <div class="text-5xl">🔒</div>
      <h3 class="text-xl font-extrabold text-stone-800">家长专属后台</h3>
      <p class="text-sm text-stone-500">请回答下面这道乘法题解锁管理功能：</p>
      <div class="text-3xl font-extrabold text-amber-600">{{ lockQuestion.a }} × {{ lockQuestion.b }} = ?</div>
      <div class="flex justify-center gap-2 max-w-xs mx-auto">
        <input
          v-model="lockInput"
          type="number"
          inputmode="numeric"
          placeholder="输入答案"
          class="w-32 min-h-[48px] text-center text-xl font-bold border-2 border-stone-300 rounded-xl px-3 py-2 outline-none focus:border-amber-500"
          @keyup.enter="verifyLock"
        />
        <button class="btn-bounce min-h-[48px] bg-amber-500 text-white font-extrabold px-5 py-2 rounded-xl" @click="verifyLock">解锁</button>
      </div>
      <div class="text-sm font-bold text-red-500 h-5">{{ lockMsg }}</div>
    </div>

    <!-- 家长面板 -->
    <div v-else class="space-y-4">
      <div class="flex justify-between items-center bg-stone-800 text-white px-4 py-3 rounded-2xl">
        <span class="font-bold text-sm">🔓 家长模式 ({{ accountBadge }})</span>
        <button class="tablet-touch-btn text-xs bg-stone-600 px-3.5 py-2 rounded-xl font-bold" @click="lockPanel">重新锁定</button>
      </div>

      <!-- 1. 学情小看板 -->
      <div class="bg-white border-2 border-sky-200 rounded-2xl p-4 space-y-4">
        <h4 class="font-extrabold text-sky-900">📊 学情小看板</h4>
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <!-- 最近7天打卡日历 -->
          <div class="bg-sky-50/70 rounded-2xl p-2.5 sm:p-3 border border-sky-100 overflow-x-auto">
            <div class="text-xs font-bold text-sky-700 mb-2">最近 7 天学习打卡</div>
            <div class="grid grid-cols-7 gap-1 sm:gap-2 text-center min-w-[238px]">
              <div
                v-for="d in last7Days"
                :key="d.ds"
                class="p-1 sm:p-1.5 rounded-xl border"
                :class="d.checked ? 'bg-emerald-500 text-white border-emerald-600' : 'bg-white text-stone-400 border-stone-200'"
              >
                <div class="text-[10px] sm:text-xs truncate">{{ d.label }}</div>
                <div class="text-xs sm:text-sm font-extrabold mt-0.5">{{ d.checked ? '✓' : '·' }}</div>
              </div>
            </div>
          </div>
          <!-- 各科正确率 -->
          <div class="bg-stone-50 rounded-2xl p-3 border border-stone-200 space-y-2">
            <div class="text-xs font-bold text-stone-600">各科答题正确率</div>
            <div class="space-y-1.5 text-xs font-bold">
              <div v-for="s in accuracyRows" :key="s.k" class="flex items-center gap-2">
                <span class="w-8">{{ s.name }}</span>
                <div class="flex-1 bg-stone-200 h-2.5 rounded-full overflow-hidden">
                  <div class="h-full rounded-full" :class="s.color" :style="{ width: s.pct + '%' }"></div>
                </div>
                <span class="w-16 text-right text-stone-600">{{ s.total ? s.pct + '%' : '暂无' }}</span>
              </div>
            </div>
          </div>
        </div>
        <!-- 高频薄弱点标签 -->
        <div>
          <div class="text-xs font-bold text-stone-500 mb-1.5">高频错题薄弱点：</div>
          <div class="flex flex-wrap gap-1.5">
            <template v-if="weakTags.length">
              <span
                v-for="t in weakTags"
                :key="t.type"
                class="bg-rose-50 border border-rose-200 text-rose-700 text-xs font-extrabold px-3 py-1 rounded-full"
              >
                {{ t.type }} ({{ t.count }}题待消灭)
              </span>
            </template>
            <span v-else class="text-xs font-bold text-emerald-600">🎉 目前暂无高频错题，表现很棒！</span>
          </div>
        </div>

        <!-- 数学互动卷·单元掌握度（覆盖 1~6 年级，有作答记录时展示） -->
        <div v-if="mathPaperRows.length" class="bg-indigo-50/70 rounded-2xl p-3 border border-indigo-100 space-y-2">
          <div class="flex items-center justify-between">
            <div class="text-xs font-extrabold text-indigo-800">📝 数学互动卷 · 单元掌握度</div>
            <span class="text-[10px] font-bold text-indigo-500">按最高得分记录</span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div
              v-for="row in mathPaperRows"
              :key="row.id"
              class="bg-white border border-indigo-100 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs"
            >
              <div class="min-w-0">
                <div class="font-extrabold text-stone-700 truncate">{{ row.icon }} {{ row.title }}</div>
                <div class="text-[10px] text-stone-400">已练 {{ row.attempts }} 次</div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <span class="font-extrabold text-emerald-600 tabular-nums">{{ row.bestPct }}%</span>
                <span v-if="row.bestStars" class="text-[11px]">{{ '⭐'.repeat(row.bestStars) }}</span>
              </div>
            </div>
          </div>
        </div>
        <!-- 五维学习能力雷达图（纯 SVG） -->
        <div class="bg-stone-50/70 rounded-2xl p-3 border border-stone-200 flex flex-col sm:flex-row items-center gap-4">
          <svg viewBox="0 0 220 200" class="w-44 h-40 shrink-0" aria-label="五维学习雷达图">
            <polygon v-for="lvl in [1, 0.66, 0.33]" :key="lvl" :points="radarPolygonPoints(lvl)" fill="none" stroke="#e5e7eb" stroke-width="1" />
            <line v-for="(pt, idx) in radarAxes" :key="idx" x1="110" y1="100" :x2="pt.x" :y2="pt.y" stroke="#e5e7eb" stroke-width="1" />
            <polygon :points="radarValuePoints" fill="rgba(139, 92, 246, 0.22)" stroke="#7c3aed" stroke-width="2" />
            <text
              v-for="(lbl, idx) in radarLabels"
              :key="idx"
              :x="lbl.x"
              :y="lbl.y"
              text-anchor="middle"
              dominant-baseline="middle"
              font-size="10"
              font-weight="700"
              fill="#57534e"
            >
              {{ lbl.label }}
            </text>
          </svg>
          <div class="flex-1 w-full grid grid-cols-2 sm:grid-cols-1 gap-1.5 text-xs">
            <div v-for="item in radarData" :key="item.key" class="flex items-center justify-between gap-2 bg-white border border-stone-100 rounded-lg px-2.5 py-1">
              <span class="font-bold text-stone-600">{{ item.label }}</span>
              <span class="font-extrabold text-violet-700 tabular-nums">{{ item.score }} 分</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 1.2 薄弱点诊断与一键巩固 -->
      <div class="bg-white border-2 border-amber-200 rounded-2xl p-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h4 class="font-extrabold text-amber-900">🩺 薄弱点诊断与一键巩固</h4>
          <button
            type="button"
            class="no-print btn-bounce min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-extrabold transition"
            :class="diagnosis.consolidationPack.totalCount > 0 ? 'bg-amber-500 text-white shadow-xs' : 'bg-stone-100 text-stone-400 cursor-not-allowed'"
            :disabled="!diagnosis.consolidationPack.totalCount"
            @click="openConsolidationPrint"
          >
            🖨️ 一键生成本周薄弱项巩固卷
          </button>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div class="bg-sky-50 border border-sky-100 rounded-2xl p-3">
            <div class="font-bold text-sky-600">本周学习天数</div>
            <div class="text-xl font-extrabold text-sky-900 mt-0.5">
              {{ diagnosis.weeklyTrend.thisWeekDays }} 天
              <span class="text-[11px] font-bold ml-1" :class="trendDayDelta >= 0 ? 'text-emerald-600' : 'text-rose-500'">
                vs 上周 {{ trendDayDelta >= 0 ? '+' : '' }}{{ trendDayDelta }} 天
              </span>
            </div>
          </div>
          <div class="bg-violet-50 border border-violet-100 rounded-2xl p-3">
            <div class="font-bold text-violet-600">本周练习题量</div>
            <div class="text-xl font-extrabold text-violet-900 mt-0.5">
              {{ diagnosis.weeklyTrend.thisWeekDone }} 题
              <span class="text-[11px] font-bold ml-1" :class="diagnosis.weeklyTrend.deltaDone >= 0 ? 'text-emerald-600' : 'text-rose-500'">
                {{ diagnosis.weeklyTrend.deltaDone >= 0 ? '+' : '' }}{{ diagnosis.weeklyTrend.deltaDone }} 题
              </span>
            </div>
          </div>
          <div class="rounded-2xl p-3 border" :class="diagnosis.weakItems.length ? 'bg-rose-50 border-rose-100' : 'bg-emerald-50 border-emerald-100'">
            <div class="font-bold" :class="diagnosis.weakItems.length ? 'text-rose-600' : 'text-emerald-600'">待巩固薄弱项</div>
            <div class="text-xl font-extrabold mt-0.5" :class="diagnosis.weakItems.length ? 'text-rose-800' : 'text-emerald-800'">
              {{ diagnosis.weakItems.length }} 项
              <span class="text-[11px] font-bold ml-1">
                巩固卷素材 {{ diagnosis.consolidationPack.totalCount }} 题
              </span>
            </div>
          </div>
        </div>
        <div v-if="displayedWeakItems.length" class="space-y-2">
          <div
            v-for="item in displayedWeakItems"
            :key="item.id"
            class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-2xl border p-3"
            :class="weakItemCardClass(item.subject)"
          >
            <div class="min-w-0 space-y-0.5">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md" :class="item.severity === 'high' ? 'bg-rose-500 text-white' : 'bg-amber-100 text-amber-800'">
                  {{ item.severity === 'high' ? '优先巩固' : '建议加强' }}
                </span>
                <span class="text-sm font-extrabold text-stone-800 truncate">{{ item.title }}</span>
              </div>
              <div class="text-xs font-bold text-stone-500">{{ item.reason }}</div>
            </div>
            <button
              type="button"
              class="btn-bounce shrink-0 min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white border border-stone-200 text-stone-700 text-xs font-extrabold touch-hit-expand"
              @click="goWeakItemPractice(item)"
            >
              去巩固 →
            </button>
          </div>
          <button
            v-if="diagnosis.weakItems.length > 6"
            type="button"
            class="text-xs font-extrabold text-amber-700 hover:underline"
            @click="showAllWeakItems = !showAllWeakItems"
          >
            {{ showAllWeakItems ? '收起部分薄弱项' : `查看全部 ${diagnosis.weakItems.length} 项薄弱点` }}
          </button>
        </div>
        <div v-else class="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2">
          🎉 当前各科掌握良好，暂无待重点巩固的薄弱项！
        </div>
      </div>

      <!-- 1.3 拓展能力全景（4 宫格） -->
      <div class="bg-white border-2 border-teal-200 rounded-2xl p-4 space-y-3 break-inside-avoid">
        <h4 class="font-extrabold text-teal-900">📈 拓展能力全景</h4>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div class="bg-rose-50/70 border border-rose-100 rounded-2xl p-3 space-y-1.5">
            <div class="font-extrabold text-rose-800">📖 阅读与写作</div>
            <div class="text-stone-700 font-bold">语文阅读 <span class="text-rose-700 tabular-nums">{{ moduleSnapshots.reading.cnDone }} / {{ moduleSnapshots.reading.cnTotal }}</span></div>
            <div class="text-stone-700 font-bold">英语阅读 <span class="text-rose-700 tabular-nums">{{ moduleSnapshots.reading.enDone }} / {{ moduleSnapshots.reading.enTotal }}</span></div>
            <div class="text-stone-700 font-bold">已存小作文 <span class="text-rose-700 tabular-nums">{{ moduleSnapshots.reading.writingWorks }}</span> 篇</div>
          </div>

          <div class="bg-indigo-50/70 border border-indigo-100 rounded-2xl p-3 space-y-1.5">
            <div class="font-extrabold text-indigo-800">🎧 拼音与自然拼读</div>
            <div class="text-stone-700 font-bold">
              易混音正确率
              <span class="text-indigo-700 tabular-nums">
                {{ moduleSnapshots.phonicsAndPinyin.pinyinConfuseAccuracy === null ? '暂无' : `${moduleSnapshots.phonicsAndPinyin.pinyinConfuseAccuracy}%` }}
              </span>
            </div>
            <div class="text-[11px] text-stone-500">对 {{ moduleSnapshots.phonicsAndPinyin.pinyinConfuseCorrect }} / 错 {{ moduleSnapshots.phonicsAndPinyin.pinyinConfuseWrong }}</div>
            <div class="text-stone-700 font-bold pt-0.5">
              自然拼读
              <span class="text-indigo-700 tabular-nums">
                {{ moduleSnapshots.phonicsAndPinyin.phonicsAccuracy === null ? '暂无' : `${moduleSnapshots.phonicsAndPinyin.phonicsAccuracy}%` }}
              </span>
            </div>
            <div class="text-[11px] text-stone-500">对 {{ moduleSnapshots.phonicsAndPinyin.phonicsCorrect }} / 错 {{ moduleSnapshots.phonicsAndPinyin.phonicsWrong }}</div>
          </div>

          <div class="bg-purple-50/70 border border-purple-100 rounded-2xl p-3 space-y-1.5">
            <div class="font-extrabold text-purple-800">🧠 数学思维拓展</div>
            <div class="text-stone-700 font-bold">累计答对 <span class="text-purple-700 tabular-nums">{{ moduleSnapshots.mathBrain.brainCorrect }}</span> 题</div>
            <div v-if="moduleSnapshots.mathBrain.brainWrong" class="text-[11px] text-stone-500">累计答错 {{ moduleSnapshots.mathBrain.brainWrong }} 题</div>
            <div v-if="moduleSnapshots.mathBrain.weakCategories.length" class="flex flex-wrap gap-1 pt-0.5">
              <span
                v-for="cat in moduleSnapshots.mathBrain.weakCategories"
                :key="cat.name"
                class="bg-white border border-purple-200 text-purple-700 text-[10px] font-extrabold px-2 py-0.5 rounded-full"
              >
                薄弱：{{ cat.name }}({{ cat.count }})
              </span>
            </div>
            <div v-else class="text-[11px] font-bold text-emerald-600">暂无高频思维薄弱题型</div>
          </div>

          <div class="bg-teal-50/70 border border-teal-100 rounded-2xl p-3 space-y-1.5">
            <div class="font-extrabold text-teal-800">🧭 知识探索馆</div>
            <div class="text-stone-700 font-bold">已探索 <span class="text-teal-700 tabular-nums">{{ moduleSnapshots.explore.doneCount }} / {{ moduleSnapshots.explore.totalCount }}</span> 篇</div>
            <div class="grid grid-cols-2 gap-x-2 gap-y-1 pt-0.5">
              <div v-for="ec in exploreSnapshotBars" :key="ec.key" class="flex items-center gap-1 text-[10px]">
                <span class="w-6 shrink-0 text-stone-500">{{ ec.short }}</span>
                <div class="flex-1 h-1.5 bg-teal-100 rounded-full overflow-hidden">
                  <div class="h-full bg-teal-500 rounded-full" :style="{ width: ec.pct + '%' }"></div>
                </div>
                <span class="w-4 text-right text-stone-500 tabular-nums">{{ ec.count }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 1.5 本周学习报告 -->
      <div class="bg-white border-2 border-violet-200 rounded-2xl p-4 space-y-3">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <h4 class="font-extrabold text-violet-900">📅 本周学习报告（最近 7 天）</h4>
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-[11px] font-bold text-violet-500">🔥 连续打卡 {{ weeklyReport.streak }} 天</span>
            <button type="button" class="no-print btn-bounce tablet-touch-btn min-h-[44px] bg-indigo-500 text-white px-3.5 py-2 rounded-xl text-[11px] font-extrabold" @click="customBuilderOpen = true">🎛️ 自定义组卷</button>
            <button type="button" class="no-print btn-bounce tablet-touch-btn bg-amber-50 border border-amber-200 text-amber-700 px-3.5 py-2 rounded-xl text-[11px] font-bold" @click="printStudioOpen = true">
              📄 印刷工坊
            </button>
            <button type="button" class="no-print btn-bounce tablet-touch-btn bg-violet-50 border border-violet-200 text-violet-700 px-3.5 py-2 rounded-xl text-[11px] font-bold" @click="printWeeklyReport">
              🖨️ 打印周报
            </button>
          </div>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div class="bg-violet-50 border border-violet-100 rounded-2xl p-3">
            <div class="text-[11px] font-bold text-violet-500">学习天数</div>
            <div class="text-2xl font-extrabold text-violet-700 mt-0.5">{{ weeklyReport.daysLearned }}<span class="text-xs font-bold"> / 7 天</span></div>
          </div>
          <div class="bg-sky-50 border border-sky-100 rounded-2xl p-3">
            <div class="text-[11px] font-bold text-sky-500">答题总数</div>
            <div class="text-2xl font-extrabold text-sky-700 mt-0.5">{{ weeklyReport.total }}<span class="text-xs font-bold"> 题</span></div>
          </div>
          <div class="bg-emerald-50 border border-emerald-100 rounded-2xl p-3">
            <div class="text-[11px] font-bold text-emerald-500">正确率</div>
            <div class="text-2xl font-extrabold text-emerald-700 mt-0.5">{{ weeklyReport.total ? weeklyReport.accuracy + '%' : '—' }}</div>
          </div>
          <div class="bg-amber-50 border border-amber-100 rounded-2xl p-3">
            <div class="text-[11px] font-bold text-amber-500">每日一练</div>
            <div class="text-2xl font-extrabold text-amber-700 mt-0.5">{{ weeklyReport.practiceDays }}<span class="text-xs font-bold"> 天</span></div>
          </div>
        </div>
        <div class="flex flex-wrap gap-1.5 text-[11px] font-bold">
          <span class="bg-amber-50 border border-amber-200 text-amber-700 px-2.5 py-1 rounded-full">本周新徽章 {{ weeklyReport.badgeCount }} 枚</span>
          <span class="bg-sky-50 border border-sky-200 text-sky-700 px-2.5 py-1 rounded-full">宠物 Lv.{{ weeklyReport.petLevel }}</span>
          <span class="bg-rose-50 border border-rose-200 text-rose-700 px-2.5 py-1 rounded-full">待复习错题 {{ weeklyReport.dueReview }} 题</span>
          <span class="bg-stone-50 border border-stone-200 text-stone-600 px-2.5 py-1 rounded-full">答对 {{ weeklyReport.correct }} · 答错 {{ weeklyReport.wrong }}</span>
          <span class="bg-teal-50 border border-teal-200 text-teal-700 px-2.5 py-1 rounded-full">专注 {{ weeklyReport.focusDays }} 天 · {{ weeklyReport.focusMinutes }} 分钟</span>
        </div>
        <div v-if="weeklyReport.focusReflections.length" class="bg-teal-50/60 border border-teal-100 rounded-xl p-3 space-y-1.5">
          <div class="text-[11px] font-bold text-teal-700">孩子写的专注复盘</div>
          <div v-for="f in weeklyReport.focusReflections" :key="f.date" class="text-xs text-stone-700">
            <b class="text-teal-600">{{ f.date.slice(5) }}</b> · {{ f.minutes }} 分钟：{{ f.reflection }}
          </div>
        </div>
      </div>

      <!-- 1.9 星星积分流水核对与兑换审批 -->
      <div class="bg-white border-2 border-amber-200 rounded-2xl p-4 space-y-3">
        <div class="flex items-center justify-between">
          <h4 class="font-extrabold text-amber-900">📜 星星流水与兑换审批</h4>
          <span class="text-xs font-extrabold text-amber-700">当前余额 ⭐{{ store.profile?.stars ?? 0 }}</span>
        </div>

        <!-- 待审批兑换申请 -->
        <div v-if="pendingRedeems.length" class="bg-amber-50/80 border border-amber-200 rounded-xl p-3 space-y-2">
          <div class="text-xs font-extrabold text-amber-900">⏳ 待家长确认的兑换申请（{{ pendingRedeems.length }} 笔）</div>
          <div
            v-for="r in pendingRedeems"
            :key="r.id"
            class="bg-white border border-amber-100 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs"
          >
            <div class="min-w-0">
              <div class="font-extrabold text-stone-800 truncate">🎁 {{ r.name }}（{{ r.cost }}⭐）</div>
              <div class="text-[10px] text-stone-400">{{ r.time }}</div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                class="btn-bounce bg-emerald-500 text-white font-bold px-2.5 py-1 rounded-lg touch-hit-expand"
                @click="onApproveRedeem(r.id)"
              >
                确认兑现
              </button>
              <button
                type="button"
                class="btn-bounce bg-rose-50 border border-rose-200 text-rose-600 font-bold px-2.5 py-1 rounded-lg touch-hit-expand"
                @click="onRejectRedeem(r.id)"
              >
                驳回退星
              </button>
            </div>
          </div>
        </div>

        <div v-if="(store.profile?.starLedger || []).length" class="max-h-56 overflow-y-auto divide-y divide-stone-100 border border-stone-100 rounded-xl">
          <div v-for="l in (store.profile?.starLedger || []).slice(0, 20)" :key="l.id" class="px-3 py-2 flex items-center justify-between gap-2 text-xs">
            <div class="min-w-0">
              <div class="font-bold text-stone-700 truncate">{{ l.reason }}</div>
              <div class="text-[10px] text-stone-400">{{ String(l.time || '').slice(0, 16).replace('T', ' ') }} · 结余 ⭐{{ l.balanceAfter }}</div>
            </div>
            <span class="font-extrabold shrink-0" :class="l.delta >= 0 ? 'text-emerald-600' : 'text-rose-500'">
              {{ l.delta >= 0 ? `+${l.delta}` : l.delta }}⭐
            </span>
          </div>
        </div>
        <div v-else class="text-xs text-stone-400">暂无流水记录</div>
      </div>

      <!-- 1.8 讲题录音回放 -->
      <div class="bg-white border-2 border-sky-200 rounded-2xl p-4 space-y-3">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <h4 class="font-extrabold text-sky-900">🗣️ 讲题录音（孩子讲思路）</h4>
          <div class="flex items-center gap-2">
            <span class="text-[11px] font-bold text-sky-500">{{ retellList.length }} 条</span>
            <button
              v-if="retellList.length"
              class="btn-bounce bg-sky-50 border border-sky-200 text-sky-700 font-bold px-2.5 py-1 rounded-lg text-[11px] touch-hit-expand"
              @click="exportRetells"
            >
              📤 导出备份
            </button>
            <button
              class="btn-bounce bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold px-2.5 py-1 rounded-lg text-[11px] touch-hit-expand"
              @click="importRetells"
            >
              📥 导入备份
            </button>
          </div>
        </div>
        <div v-if="retellList.length" class="space-y-2">
          <div
            v-for="r in retellList"
            :key="r.id"
            class="bg-sky-50/70 border border-sky-100 rounded-xl px-3 py-2 flex items-start justify-between gap-2"
          >
            <div class="min-w-0 flex-1">
              <div class="text-xs font-bold text-sky-600">{{ r.createdAt.slice(5, 16).replace('T', ' ') }} · {{ r.seconds || 0 }} 秒</div>
              <div class="text-sm font-extrabold text-stone-800 break-words">{{ r.prompt }}</div>
              <div class="text-[11px] text-stone-500 mt-0.5">正确答案：{{ r.answer }}</div>
            </div>
            <div class="flex shrink-0 flex-col gap-1.5">
              <button
                class="btn-bounce bg-sky-500 text-white font-extrabold text-xs px-3 py-1.5 rounded-lg touch-hit-expand"
                @click="playRetellClip(r)"
              >
                ▶️ 播放
              </button>
              <button
                class="btn-bounce bg-stone-100 text-stone-500 font-extrabold text-xs px-3 py-1.5 rounded-lg touch-hit-expand"
                @click="removeRetellClip(r)"
              >
                删除
              </button>
            </div>
          </div>
        </div>
        <div v-else class="text-xs text-stone-400">孩子还没有讲题录音。让他在「成长宝库」对错题点「🗣️ 讲思路」吧。</div>
        <p class="text-[11px] text-stone-400">录音存本机浏览器（IndexedDB），不随学习档案 JSON 或云端同步；可用上方「导出/导入备份」在两台平板间迁移。</p>
      </div>

      <!-- 2. 孩子信息、年级学期与护眼设置 -->
      <div class="bg-white border-2 border-stone-200 rounded-2xl p-4 space-y-3">
        <h4 class="font-extrabold text-stone-700">🎒 孩子信息与学期切换</h4>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label class="text-xs font-bold text-stone-500">孩子昵称</label>
            <input v-model="form.nickname" type="text" class="w-full mt-1 border-2 border-stone-200 rounded-xl px-3 py-2 text-sm font-bold outline-none focus:border-sky-400" />
          </div>
          <div>
            <label class="text-xs font-bold text-stone-500">当前年级学期</label>
            <select v-model="form.gradeTerm" class="w-full mt-1 border-2 border-stone-200 rounded-xl px-3 py-2 text-sm font-bold bg-white outline-none focus:border-sky-400">
              <option v-for="t in termOptions" :key="t.id" :value="t.id">{{ t.title }} ({{ t.id }})</option>
            </select>
          </div>
          <div>
            <label class="text-xs font-bold text-stone-500">护眼时长 (分钟)</label>
            <input v-model="form.eyeLimitMin" type="number" inputmode="numeric" min="1" max="60" class="w-full mt-1 border-2 border-stone-200 rounded-xl px-3 py-2 text-sm font-bold outline-none focus:border-sky-400" />
          </div>
        </div>
        <div class="flex flex-wrap gap-2 pt-1">
          <button class="btn-bounce bg-sky-500 text-white font-bold px-4 py-2 rounded-xl text-sm" @click="saveSettings">💾 保存设置</button>
          <button
            type="button"
            data-testid="parent-test-eyelock"
            class="btn-bounce bg-stone-100 text-stone-700 border border-stone-200 font-bold px-3 py-2 rounded-xl text-sm"
            @click="onTestEyeLock"
          >
            🔒 立即测试护眼锁屏
          </button>
          <button class="btn-bounce bg-emerald-100 text-emerald-700 font-bold px-3 py-2 rounded-xl text-sm" @click="adjustStars(10)">+10 星星</button>
          <button class="btn-bounce bg-rose-100 text-rose-700 font-bold px-3 py-2 rounded-xl text-sm" @click="adjustStars(-5)">-5 星星</button>
          <button class="btn-bounce bg-amber-100 text-amber-800 font-bold px-3 py-2 rounded-xl text-sm" @click="onArchiveMastered">🧹 归档已掌握错题</button>
        </div>
      </div>

      <!-- 3. 去 JSON 化极简题库录入 -->
      <div class="bg-white border-2 border-emerald-200 rounded-2xl p-4 space-y-3">
        <h4 class="font-extrabold text-emerald-800">📝 极简题库录入（免手写 JSON）</h4>
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div class="space-y-2">
            <label class="text-xs font-bold text-stone-600">批量追加听写词（每行一个词）</label>
            <textarea
              v-model="quickDictation"
              rows="3"
              class="w-full border-2 border-stone-200 rounded-xl p-2.5 text-xs font-bold outline-none focus:border-emerald-400"
              placeholder="例如：
开心
阳光
小草"
            ></textarea>
            <button class="btn-bounce bg-emerald-500 text-white font-bold px-3.5 py-2 rounded-xl text-xs" @click="submitDictationWords">
              ➕ 追加到本学期听写
            </button>
          </div>
          <div class="space-y-2">
            <label class="text-xs font-bold text-stone-600">批量追加英语单词（每行格式：英文=中文）</label>
            <textarea
              v-model="quickEnglish"
              rows="3"
              class="w-full border-2 border-stone-200 rounded-xl p-2.5 text-xs font-bold outline-none focus:border-emerald-400"
              placeholder="例如：
Moon=月亮
Star=星星"
            ></textarea>
            <button class="btn-bounce bg-violet-500 text-white font-bold px-3.5 py-2 rounded-xl text-xs" @click="submitEnglishWords">
              ➕ 追加到本学期英语
            </button>
          </div>
        </div>
      </div>

      <!-- 4. 自定义积分商城 -->
      <div class="bg-white border-2 border-stone-200 rounded-2xl p-4 space-y-3">
        <h4 class="font-extrabold text-stone-700">🎁 自定义家庭积分商城</h4>
        <div class="flex flex-col sm:flex-row gap-2">
          <input
            v-model="newShopName"
            type="text"
            placeholder="奖励名称 (如: 吃冰淇淋)"
            class="flex-1 border-2 border-stone-200 rounded-xl px-3 py-2 text-sm font-bold outline-none focus:border-amber-400"
          />
          <input
            v-model="newShopCost"
            type="number"
            placeholder="所需星星"
            class="w-full sm:w-28 border-2 border-stone-200 rounded-xl px-3 py-2 text-sm font-bold outline-none focus:border-amber-400"
          />
          <button class="btn-bounce bg-amber-500 text-white font-bold px-4 py-2 rounded-xl text-sm" @click="addShopItem">添加奖励</button>
        </div>
        <div class="space-y-1.5 pt-1">
          <div
            v-for="i in shopItems"
            :key="i.id"
            class="flex justify-between items-center bg-stone-50 px-3 py-2 rounded-xl text-sm"
          >
            <span class="font-bold">{{ i.name }} ({{ i.cost }}⭐)</span>
            <button class="text-xs text-rose-500 font-bold" @click="deleteShopItem(i.id)">删除</button>
          </div>
        </div>
      </div>

      <!-- 5. 自建音频服务器 + PocketBase + JSON 备份 -->
      <div class="bg-white border-2 border-stone-200 rounded-2xl p-4 space-y-3">
        <h4 class="font-extrabold text-stone-700">☁️ 音频服务器、PocketBase 与档案备份</h4>
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
          <div>
            <label class="text-xs font-bold text-stone-500">自托管 MP3 音频基础 URL（默认 /audio/，留空则用系统 TTS）</label>
            <input
              v-model="form.audioUrl"
              type="text"
              placeholder="/audio/"
              class="w-full mt-1 border-2 border-stone-200 rounded-xl px-3 py-2 text-xs font-bold outline-none focus:border-amber-400"
            />
          </div>
          <div>
            <label class="text-xs font-bold text-stone-500">PocketBase 后端域名（留空为本地模式）</label>
            <input
              v-model="form.pbUrl"
              type="url"
              placeholder="https://study.yourdomain.com"
              class="w-full mt-1 border-2 border-stone-200 rounded-xl px-3 py-2 text-xs font-bold outline-none focus:border-amber-400"
            />
          </div>
        </div>
        <div class="flex flex-wrap gap-2 pt-1">
          <button class="btn-bounce bg-stone-700 text-white font-bold px-4 py-2 rounded-xl text-xs" @click="saveServer">💾 保存服务器配置</button>
          <button
            class="btn-bounce bg-sky-50 border border-sky-200 text-sky-700 font-bold px-3.5 py-2 rounded-xl text-xs disabled:opacity-60"
            :disabled="precacheBusy"
            @click="startPrecacheAudio"
          >
            {{ precacheBusy ? `⏳ ${precacheStatus}` : '📥 预下载本学期离线语音' }}
          </button>
          <button class="btn-bounce bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold px-3.5 py-2 rounded-xl text-xs" @click="copyBackup">
            📋 复制档案备份
          </button>
          <button class="btn-bounce bg-amber-50 border border-amber-200 text-amber-700 font-bold px-3.5 py-2 rounded-xl text-xs" @click="openRestore">
            🔄 恢复档案
          </button>
          <button class="btn-bounce bg-rose-500 text-white font-bold px-3.5 py-2 rounded-xl text-xs ml-auto" @click="logout">🚪 退出登录</button>
        </div>
        <div v-if="precacheStatus && !precacheBusy" class="text-[11px] font-bold text-sky-700">{{ precacheStatus }}</div>
      </div>
    </div>
    <CustomPaperBuilderModal
      :open="customBuilderOpen"
      default-subject="math"
      @close="customBuilderOpen = false"
      @start="onParentCustomStart"
      @print="onParentCustomPrint"
    />
    <PrintWorksheetModal :open="printStudioOpen" :preset="printPreset" :custom-paper="customPrintPaper" @close="closePrintStudio" />
  </section>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import CustomPaperBuilderModal from './papers/CustomPaperBuilderModal.vue'
import { GRADE_LABELS } from '../data/curriculum.js'
import {
  store,
  curriculum,
  termOptions,
  gradeLabel,
  localDateStr,
  saveParentSettings,
  archiveMasteredWrongQuestions,
  parentAdjustStars,
  addCustomDictation,
  addCustomEnglish,
  saveServerSettings,
  restoreProfile,
  backupProfileJson,
  handleLogout,
  saveProfile,
  approveRedeem,
  rejectRedeem,
} from '../store/app.js'

const pendingRedeems = computed(() =>
  (store.profile?.redeemHistory || []).filter((r) => r.status === 'pending'),
)
const customBuilderOpen = ref(false)
const customPrintPaper = ref(null)

function onParentCustomStart(paper) {
  customBuilderOpen.value = false
  if (paper?.subject === 'chinese') {
    switchTab('chinese', 'paper')
    showToast('已打开语文模拟卷大厅')
  } else if (paper?.subject === 'english') {
    switchTab('english', 'paper')
    showToast('已打开英语模拟卷大厅')
  } else {
    switchTab('math', 'paper')
    showToast('已打开数学互动卷大厅')
  }
}

function onParentCustomPrint(paper) {
  customBuilderOpen.value = false
  customPrintPaper.value = paper
  printStudioOpen.value = true
}

const mathPaperRows = computed(() => {
  const m = store.profile?.mathPaperMastery || {}
  const defs = [
    ...PAPER_UNITS.map((u) => ({ key: `g1_s1::${u.id}`, icon: u.icon, title: `一上·第${u.unit}单元·${u.title}` })),
    ...PAPER_MODES.map((p) => ({ key: `g1_s1::${p.id}`, icon: p.icon, title: `一上·${p.title}` })),
    ...ALL_PAPER_TERMS.filter((t) => t.id !== 'g1_s1').flatMap((t) => [
      ...getHigherTermUnits(t.id).map((u) => ({ key: `${t.id}::${u.id}`, icon: u.icon, title: `${t.label}·${u.title}` })),
      ...getHigherTermModes(t.id).map((p) => ({ key: `${t.id}::${p.id}`, icon: p.icon, title: `${t.label}·${p.title}` })),
    ]),
  ]
  return defs
    .filter((d) => m[d.key]?.attempts > 0)
    .map((d) => ({ id: d.key, ...d, ...m[d.key] }))
})

function onTestEyeLock() {
  if (typeof ui.triggerHardLock === 'function') ui.triggerHardLock()
  else openEyeLock()
}

function onApproveRedeem(id) {
  if (approveRedeem(id)) showToast('✅ 已确认兑现')
}

function onRejectRedeem(id) {
  if (rejectRedeem(id, '家长驳回退星')) showToast('↩️ 已驳回并退回星星（已写反向流水）')
}
import { ui, showToast, showModal, openEyeLock, switchTab, switchSubTab } from '../store/ui.js'
import { playWrongSound, precacheTermAudio } from '../utils/audio.js'
import { buildRadarScores } from '../utils/masteryEngine.js'
import { buildLearningDiagnosis } from '../utils/learningDiagnosis.js'
import PrintWorksheetModal from './PrintWorksheetModal.vue'
import { calcStreak } from '../utils/game.js'
import { PAPER_UNITS, PAPER_MODES } from '../utils/mathPaper.js'
import { ALL_PAPER_TERMS, getHigherTermUnits, getHigherTermModes } from '../utils/mathPaperHigher.js'
import {
  listRecordings,
  getRecordingBlob,
  deleteRecording,
  exportRecordingBackup,
  importRecordingBackup,
} from '../utils/recordingStore.js'

// =========================================================================
// 讲题录音回放（IndexedDB）
// =========================================================================
const retellList = ref([])

async function refreshRetells() {
  try {
    retellList.value = await listRecordings(store.profile?.childId || 'default')
  } catch {
    retellList.value = []
  }
}

async function playRetellClip(r) {
  try {
    const blob = await getRecordingBlob(r.id)
    if (!blob) {
      showToast('这条录音已丢失')
      return
    }
    const url = URL.createObjectURL(blob)
    const audio = new Audio(url)
    let revoked = false
    const revoke = () => {
      if (revoked) return
      revoked = true
      URL.revokeObjectURL(url)
    }
    audio.onended = revoke
    audio.onerror = revoke
    try {
      await audio.play()
    } catch {
      revoke()
      showToast('播放失败，请检查浏览器是否支持')
    }
  } catch {
    showToast('播放失败，请检查浏览器是否支持')
  }
}

async function exportRetells() {
  try {
    const payload = await exportRecordingBackup(store.profile?.childId || 'default')
    const json = JSON.stringify(payload)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `讲题录音备份-${store.profile?.childId || 'default'}-${localDateStr()}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    showToast(`📤 已导出 ${payload.clips.length} 条录音`)
  } catch (e) {
    showToast('导出失败：' + (e?.message || '请检查浏览器设置'))
  }
}

function importRetells() {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json,application/json'
  input.onchange = async () => {
    const file = input.files?.[0]
    if (!file) return
    try {
      const payload = JSON.parse(await file.text())
      const added = await importRecordingBackup(payload)
      await refreshRetells()
      showToast(added ? `📥 已导入 ${added} 条录音` : '备份中的录音都已存在，无需重复导入')
    } catch (e) {
      showToast('导入失败：' + (e?.message || '文件格式不正确'))
    }
  }
  input.click()
}

function removeRetellClip(r) {
  showModal({
    emoji: '🗑️',
    title: '删除这条讲题录音？',
    bodyParts: [
      { text: '“' },
      { text: String(r.prompt || '这道题'), bold: true },
      { text: '”的录音将被永久删除。' },
    ],
    buttons: [
      { text: '取消', cls: 'bg-stone-200 text-stone-700' },
      {
        text: '确认删除',
        cls: 'bg-rose-500 text-white',
        onClick: async () => {
          try {
            await deleteRecording(r.id)
            if (Array.isArray(store.profile?.retellRecords)) {
              store.profile.retellRecords = store.profile.retellRecords.filter((x) => x.id !== r.id)
              saveProfile(false)
            }
            await refreshRetells()
            showToast('已删除')
          } catch {
            showToast('删除失败')
          }
        },
      },
    ],
  })
}

watch(
  () => [ui.parentUnlocked, store.profile?.childId],
  ([unlocked]) => {
    if (unlocked) refreshRetells()
  },
  { immediate: true },
)

// =========================================================================
// 乘法锁
// =========================================================================
const lockQuestion = reactive({ a: 6, b: 8, answer: 48 })
const lockInput = ref('')
const lockMsg = ref('')

function genLock() {
  lockQuestion.a = Math.floor(Math.random() * 4) + 6
  lockQuestion.b = Math.floor(Math.random() * 4) + 6
  lockQuestion.answer = lockQuestion.a * lockQuestion.b
  lockInput.value = ''
  lockMsg.value = ''
}

function verifyLock() {
  if (parseInt(lockInput.value, 10) === lockQuestion.answer) {
    ui.parentUnlocked = true
    populate()
  } else {
    playWrongSound()
    lockMsg.value = '答案不对哦，请家长来输入'
  }
}

function lockPanel() {
  ui.parentUnlocked = false
  genLock()
  lockInput.value = ''
  lockMsg.value = ''
}

watch(
  () => ui.tab,
  (tab) => {
    if (tab === 'parent' && !ui.parentUnlocked) genLock()
  },
)

// =========================================================================
// 家长面板表单
// =========================================================================
const form = reactive({ nickname: '', gradeTerm: 'g1_s1', eyeLimitMin: 15, pbUrl: '', audioUrl: '' })
const precacheBusy = ref(false)
const precacheStatus = ref('')
const printStudioOpen = ref(false)
const printPreset = ref(null)
const showAllWeakItems = ref(false)

const diagnosis = computed(() => buildLearningDiagnosis(store.profile, localDateStr()))
const moduleSnapshots = computed(() => diagnosis.value.moduleSnapshots)
const EXPLORE_BAR_DEFS = [
  { key: 'science', short: '科学' },
  { key: 'space', short: '天文' },
  { key: 'history', short: '历史' },
  { key: 'geo', short: '地理' },
  { key: 'coding', short: '编程' },
  { key: 'reading', short: '阅读' },
  { key: 'art', short: '艺术' },
  { key: 'life', short: '生活' },
]
const exploreSnapshotBars = computed(() =>
  EXPLORE_BAR_DEFS.map((d) => {
    const count = moduleSnapshots.value.explore.categoryCounts?.[d.key] || 0
    return { ...d, count, pct: Math.min(100, Math.round((count / 20) * 100)) }
  }),
)
const trendDayDelta = computed(() => diagnosis.value.weeklyTrend.thisWeekDays - diagnosis.value.weeklyTrend.lastWeekDays)
const displayedWeakItems = computed(() =>
  showAllWeakItems.value ? diagnosis.value.weakItems : diagnosis.value.weakItems.slice(0, 6),
)

function weakItemCardClass(subject) {
  if (subject === 'math') return 'bg-sky-50/70 border-sky-200'
  if (subject === 'chinese') return 'bg-amber-50/70 border-amber-200'
  if (subject === 'explore') return 'bg-teal-50/70 border-teal-200'
  return 'bg-violet-50/70 border-violet-200'
}

function openConsolidationPrint() {
  if (!diagnosis.value.consolidationPack.totalCount) return
  printPreset.value = { kind: 'consolidation', pack: diagnosis.value.consolidationPack }
  printStudioOpen.value = true
}

function closePrintStudio() {
  printStudioOpen.value = false
  printPreset.value = null
}

function goWeakItemPractice(item) {
  ui.parentUnlocked = false
  if (item.targetTab) switchTab(item.targetTab, item.targetSub || null)
}

const radarData = computed(() => buildRadarScores(store.profile))
const RADAR_CX = 110
const RADAR_CY = 100
const RADAR_R = 64
function radarVertex(idx, ratio) {
  const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / 5
  return {
    x: RADAR_CX + Math.cos(angle) * RADAR_R * ratio,
    y: RADAR_CY + Math.sin(angle) * RADAR_R * ratio,
  }
}
const radarAxes = computed(() => [0, 1, 2, 3, 4].map((i) => radarVertex(i, 1)))
function radarPolygonPoints(ratio) {
  return [0, 1, 2, 3, 4].map((i) => {
    const p = radarVertex(i, ratio)
    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`
  }).join(' ')
}
const radarValuePoints = computed(() =>
  radarData.value.map((item, i) => {
    const p = radarVertex(i, Math.max(0.08, (item.score || 0) / 100))
    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`
  }).join(' '),
)
const radarLabels = computed(() =>
  radarData.value.map((item, i) => {
    const p = radarVertex(i, 1.32)
    return { x: p.x.toFixed(1), y: p.y.toFixed(1), label: item.label }
  }),
)
function printWeeklyReport() {
  window.print()
}

async function startPrecacheAudio() {
  if (precacheBusy.value) return
  precacheBusy.value = true
  precacheStatus.value = '正在统计音频列表...'
  try {
    const res = await precacheTermAudio(curriculum.value, ({ processed, total }) => {
      precacheStatus.value = `已缓存 ${processed} / ${total} 条`
    })
    precacheStatus.value = res.total
      ? `✅ 预缓存完成：成功 ${res.done} / ${res.total} 条${res.failed ? `（${res.failed} 条缺失）` : ''}`
      : '未配置音频地址或本学期无音频词条'
    showToast(precacheStatus.value)
  } catch (err) {
    precacheStatus.value = `预下载失败：${err.message || '网络异常'}`
    showToast(precacheStatus.value)
  } finally {
    precacheBusy.value = false
  }
}
const quickDictation = ref('')
const quickEnglish = ref('')
const newShopName = ref('')
const newShopCost = ref('')

const accountBadge = computed(() => {
  const s = store.session
  if (!s) return ''
  return s.mode === 'pocketbase' ? `云端: ${s.username}` : `本地: ${s.username}`
})

const shopItems = computed(() => store.profile?.shopItems || [])

function populate() {
  const p = store.profile
  if (!p) return
  form.nickname = p.nickname || '乐乐'
  form.gradeTerm = p.gradeTerm || 'g1_s1'
  form.eyeLimitMin = p.eyeLimitMin || 15
  form.pbUrl = store.pbUrl || ''
  form.audioUrl = store.audioUrl || ''
}

watch(
  () => ui.parentUnlocked,
  (unlocked) => {
    if (unlocked) populate()
  },
)

// =========================================================================
// 学情看板
// =========================================================================
const last7Days = computed(() => {
  const dates = store.profile?.historyDates || []
  const out = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const ds = localDateStr(d)
    out.push({ ds, label: ds.slice(5), checked: dates.includes(ds) })
  }
  return out
})

const accuracyRows = computed(() => {
  const st = store.profile?.stats || {}
  return [
    { k: 'math', name: '数学', color: 'bg-sky-500' },
    { k: 'chinese', name: '语文', color: 'bg-rose-500' },
    { k: 'english', name: '英语', color: 'bg-violet-500' },
  ].map((s) => {
    const cur = st[s.k] || { right: 0, total: 0 }
    const pct = cur.total ? Math.round((cur.right / cur.total) * 100) : 0
    return { ...s, pct, total: cur.total }
  })
})

const weakTags = computed(() => {
  const counts = {}
  ;(store.profile?.wrongQuestions || []).forEach((q) => {
    counts[q.type] = (counts[q.type] || 0) + 1
  })
  return Object.keys(counts).map((type) => ({ type, count: counts[type] }))
})

// 本周学习报告（最近 7 天）
const weeklyReport = computed(() => {
  const p = store.profile
  const today = localDateStr()
  const dates = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    dates.push(localDateStr(d))
  }
  const history = new Set(p?.historyDates || [])
  const daysLearned = dates.filter((d) => history.has(d)).length
  const dr = p?.dailyRecords || {}
  let correct = 0
  let wrong = 0
  for (const d of dates) {
    for (const s of Object.values(dr[d] || {})) {
      correct += s?.correct_count || 0
      wrong += s?.wrong_count || 0
    }
  }
  const total = correct + wrong
  const accuracy = total ? Math.round((correct / total) * 100) : 0
  const practiceDays = dates.filter((d) => p?.dailyPractice?.[d]?.completed).length
  const weekAgo = Date.now() - 7 * 24 * 3600 * 1000
  const badgeCount = (p?.badges || []).filter((b) => {
    const t = new Date(typeof b === 'string' ? 0 : b.time || 0).getTime()
    return Number.isFinite(t) && t >= weekAgo
  }).length
  const petLevel = Math.min(5, Math.floor((p?.pet?.exp || 0) / 60) + 1)
  const dueReview = (p?.wrongQuestions || []).filter((q) => {
    const rv = q.review || {}
    return !rv.mastered && (!rv.dueDate || rv.dueDate <= today)
  }).length
  const focusEntries = dates
    .filter((d) => p?.focusSessions?.[d])
    .map((d) => ({ date: d, ...p.focusSessions[d] }))
  return {
    daysLearned,
    total,
    correct,
    wrong,
    accuracy,
    practiceDays,
    badgeCount,
    petLevel,
    dueReview,
    focusDays: focusEntries.length,
    focusMinutes: focusEntries.reduce((sum, f) => sum + (Number(f.minutes) || 0), 0),
    focusReflections: focusEntries.filter((f) => f.reflection).slice(-3).reverse(),
    streak: calcStreak(p?.historyDates || [], today),
  }
})

// =========================================================================
// 设置 / 星星 / 题库 / 商城
// =========================================================================
function saveSettings() {
  const changed = saveParentSettings({
    nickname: form.nickname,
    gradeTerm: form.gradeTerm,
    eyeLimitMin: form.eyeLimitMin,
  })
  const picked = termOptions.value.find((t) => t.id === form.gradeTerm)
  showToast(changed ? `已切换至 ${picked?.label || GRADE_LABELS[form.gradeTerm] || form.gradeTerm}` : '孩子设置已保存')
  populate()
}

function onArchiveMastered() {
  const count = archiveMasteredWrongQuestions()
  showToast(count > 0 ? `🧹 已归档清理 ${count} 道已掌握的旧错题` : '暂无已掌握的错题需要归档')
}

function adjustStars(d) {
  parentAdjustStars(d)
  showToast(`当前星星：${store.profile?.stars || 0} ⭐`)
}

function submitDictationWords() {
  const lines = quickDictation.value
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
  if (!lines.length) {
    showToast('请先输入词语，每行一个')
    return
  }
  const n = addCustomDictation(lines)
  quickDictation.value = ''
  showToast(`✅ 成功追加 ${n} 个听写词！`)
}

function submitEnglishWords() {
  const lines = quickEnglish.value
    .split('\n')
    .map((s) => s.trim())
    .filter((s) => s.includes('='))
  if (!lines.length) {
    showToast('请按“英文=中文”格式输入，每行一个')
    return
  }
  const pairs = lines
    .map((line) => {
      const [w, cn] = line.split('=').map((s) => s.trim())
      return { word: w, cn }
    })
    .filter((x) => x.word && x.cn)
  if (!pairs.length) {
    showToast('请按“英文=中文”格式输入，每行一个')
    return
  }
  const n = addCustomEnglish(pairs)
  quickEnglish.value = ''
  showToast(`✅ 成功追加 ${n} 个英语单词！`)
}

function addShopItem() {
  const name = newShopName.value.trim()
  const cost = parseInt(newShopCost.value, 10)
  if (!name || isNaN(cost) || cost <= 0) {
    showToast('请输入有效名称和星星数')
    return
  }
  store.profile.shopItems.push({ id: Date.now(), name, cost, emoji: '🎁' })
  newShopName.value = ''
  newShopCost.value = ''
  saveProfile()
  showToast('已添加新奖励')
}

function deleteShopItem(id) {
  store.profile.shopItems = store.profile.shopItems.filter((i) => i.id !== id)
  saveProfile()
}

// =========================================================================
// 服务器配置 / 备份恢复 / 退出
// =========================================================================
function saveServer() {
  saveServerSettings(form.pbUrl, form.audioUrl)
  form.pbUrl = store.pbUrl
  form.audioUrl = store.audioUrl
  showToast('☁️ 服务器与音频地址已保存')
}

async function copyBackup() {
  const text = backupProfileJson()
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text)
      showToast('📋 学习档案 JSON 已复制到剪贴板！')
      return
    }
    throw new Error('no clipboard')
  } catch {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(ta)
      showToast(ok ? '📋 学习档案 JSON 已复制到剪贴板！' : '复制失败，请检查浏览器权限')
    } catch {
      showToast('复制失败，请检查浏览器权限')
    }
  }
}

function openRestore() {
  showModal({
    emoji: '🔄',
    title: '恢复学习档案',
    textarea: { placeholder: '粘贴备份的档案 JSON...', value: '' },
    buttons: [
      { text: '取消', cls: 'bg-stone-200 text-stone-700' },
      {
        text: '确认恢复',
        cls: 'bg-emerald-500 text-white',
        onClick: (rawText) => {
          try {
            const data = JSON.parse(rawText || '')
            if (!restoreProfile(data)) throw new Error('invalid')
            populate()
            showToast('🎉 学习档案恢复成功！')
          } catch {
            showToast('恢复失败：JSON 格式不正确')
          }
        },
      },
    ],
  })
}

function logout() {
  handleLogout()
  ui.parentUnlocked = false
  ui.tab = 'math'
  ui.sub = { math: 'calc', chinese: 'dictation', english: 'listen', vault: 'monsters' }
  showToast('已退出登录')
}

onMounted(() => {
  if (ui.parentUnlocked) populate()
  else genLock()
})
</script>
