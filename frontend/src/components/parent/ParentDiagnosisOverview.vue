<template>
  <div class="space-y-4">
    <!-- 1. 学情小看板 -->
    <div class="bg-white border-2 border-sky-200 rounded-2xl p-4 space-y-4">
      <h4 class="font-extrabold text-sky-900">📊 学情小看板</h4>
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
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

      <div>
        <div class="text-xs font-bold text-stone-500 mb-1.5">高频错题薄弱点：</div>
        <div class="flex flex-wrap gap-1.5">
          <template v-if="weakTags.length">
            <span v-for="t in weakTags" :key="t.type" class="bg-rose-50 border border-rose-200 text-rose-700 text-xs font-extrabold px-3 py-1 rounded-full">
              {{ t.type }} ({{ t.count }}题待消灭)
            </span>
          </template>
          <span v-else class="text-xs font-bold text-emerald-600">🎉 目前暂无高频错题，表现很棒！</span>
        </div>
      </div>

      <div v-if="mathPaperRows.length" class="bg-indigo-50/70 rounded-2xl p-3 border border-indigo-100 space-y-2">
        <div class="flex items-center justify-between">
          <div class="text-xs font-extrabold text-indigo-800">📝 数学互动卷 · 单元掌握度</div>
          <span class="text-[10px] font-bold text-indigo-500">按最高得分记录</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div v-for="row in mathPaperRows" :key="row.id" class="bg-white border border-indigo-100 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs">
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

      <div class="bg-stone-50/70 rounded-2xl p-3 border border-stone-200 flex flex-col sm:flex-row items-center gap-4">
        <svg viewBox="0 0 220 200" class="w-44 h-40 shrink-0" aria-label="五维学习雷达图">
          <polygon v-for="lvl in [1, 0.66, 0.33]" :key="lvl" :points="radarPolygonPoints(lvl)" fill="none" stroke="#e5e7eb" stroke-width="1" />
          <line v-for="(pt, idx) in radarAxes" :key="idx" x1="110" y1="100" :x2="pt.x" :y2="pt.y" stroke="#e5e7eb" stroke-width="1" />
          <polygon :points="radarValuePoints" fill="rgba(139, 92, 246, 0.22)" stroke="#7c3aed" stroke-width="2" />
          <text v-for="(lbl, idx) in radarLabels" :key="idx" :x="lbl.x" :y="lbl.y" text-anchor="middle" dominant-baseline="middle" font-size="10" font-weight="700" fill="#57534e">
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
            <span class="text-[11px] font-bold ml-1">巩固卷素材 {{ diagnosis.consolidationPack.totalCount }} 题</span>
          </div>
        </div>
      </div>
      <div v-if="displayedWeakItems.length" class="space-y-2">
        <div v-for="item in displayedWeakItems" :key="item.id" class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-2xl border p-3" :class="weakItemCardClass(item.subject)">
          <div class="min-w-0 space-y-0.5">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-[10px] font-extrabold px-1.5 py-0.5 rounded-lg" :class="item.severity === 'high' ? 'bg-rose-500 text-white' : 'bg-amber-100 text-amber-800'">
                {{ item.severity === 'high' ? '优先巩固' : '建议加强' }}
              </span>
              <span class="text-sm font-extrabold text-stone-800 truncate">{{ item.title }}</span>
            </div>
            <div class="text-xs font-bold text-stone-500">{{ item.reason }}</div>
          </div>
          <button type="button" class="btn-bounce shrink-0 min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white border border-stone-200 text-stone-700 text-xs font-extrabold touch-hit-expand" @click="goWeakItemPractice(item)">
            去巩固 →
          </button>
        </div>
        <button v-if="diagnosis.weakItems.length > 6" type="button" class="text-xs font-extrabold text-amber-700 hover:underline" @click="showAllWeakItems = !showAllWeakItems">
          {{ showAllWeakItems ? '收起部分薄弱项' : `查看全部 ${diagnosis.weakItems.length} 项薄弱点` }}
        </button>
      </div>
      <div v-else class="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2">
        🎉 当前各科掌握良好，暂无待重点巩固的薄弱项！
      </div>
    </div>

    <!-- 1.3 拓展能力全景 -->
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
            <span class="text-indigo-700 tabular-nums">{{ moduleSnapshots.phonicsAndPinyin.pinyinConfuseAccuracy === null ? '暂无' : `${moduleSnapshots.phonicsAndPinyin.pinyinConfuseAccuracy}%` }}</span>
          </div>
          <div class="text-[11px] text-stone-500">对 {{ moduleSnapshots.phonicsAndPinyin.pinyinConfuseCorrect }} / 错 {{ moduleSnapshots.phonicsAndPinyin.pinyinConfuseWrong }}</div>
          <div class="text-stone-700 font-bold pt-0.5">
            自然拼读
            <span class="text-indigo-700 tabular-nums">{{ moduleSnapshots.phonicsAndPinyin.phonicsAccuracy === null ? '暂无' : `${moduleSnapshots.phonicsAndPinyin.phonicsAccuracy}%` }}</span>
          </div>
          <div class="text-[11px] text-stone-500">对 {{ moduleSnapshots.phonicsAndPinyin.phonicsCorrect }} / 错 {{ moduleSnapshots.phonicsAndPinyin.phonicsWrong }}</div>
        </div>
        <div class="bg-purple-50/70 border border-purple-100 rounded-2xl p-3 space-y-1.5">
          <div class="font-extrabold text-purple-800">🧠 数学思维拓展</div>
          <div class="text-stone-700 font-bold">累计答对 <span class="text-purple-700 tabular-nums">{{ moduleSnapshots.mathBrain.brainCorrect }}</span> 题</div>
          <div v-if="moduleSnapshots.mathBrain.brainWrong" class="text-[11px] text-stone-500">累计答错 {{ moduleSnapshots.mathBrain.brainWrong }} 题</div>
          <div v-if="moduleSnapshots.mathBrain.weakCategories.length" class="flex flex-wrap gap-1 pt-0.5">
            <span v-for="cat in moduleSnapshots.mathBrain.weakCategories" :key="cat.name" class="bg-white border border-purple-200 text-purple-700 text-[10px] font-extrabold px-2 py-0.5 rounded-full">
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
          <button type="button" class="no-print btn-bounce tablet-touch-btn min-h-[44px] bg-indigo-500 text-white px-3.5 py-2 rounded-xl text-[11px] font-extrabold" @click="emit('open-builder')">🎛️ 自定义组卷</button>
          <button type="button" class="no-print btn-bounce tablet-touch-btn bg-amber-50 border border-amber-200 text-amber-700 px-3.5 py-2 rounded-xl text-[11px] font-bold" @click="emit('open-print', null)">📄 印刷工坊</button>
          <button type="button" class="no-print btn-bounce tablet-touch-btn bg-violet-50 border border-violet-200 text-violet-700 px-3.5 py-2 rounded-xl text-[11px] font-bold" @click="printWeeklyReport">🖨️ 打印周报</button>
          <button type="button" class="no-print btn-bounce tablet-touch-btn bg-rose-500 text-white px-3.5 py-2 rounded-xl text-[11px] font-extrabold" @click="saveWeeklyPoster">🖼️ 保存周报长图</button>
        </div>
      </div>
      <div class="no-print flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-rose-50/60 border border-rose-100 rounded-xl px-3 py-2">
        <span class="text-[11px] font-bold text-rose-700 shrink-0">💌 家长寄语</span>
        <input v-model="posterMessage" type="text" maxlength="60" placeholder="写给孩子的本周鼓励（显示在长图底部）" class="flex-1 min-h-[40px] px-3 rounded-lg border border-rose-200 bg-white text-xs font-bold text-stone-700 outline-none focus:border-rose-400">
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
      <div v-if="pendingRedeems.length" class="bg-amber-50/80 border border-amber-200 rounded-xl p-3 space-y-2">
        <div class="text-xs font-extrabold text-amber-900">⏳ 待家长确认的兑换申请（{{ pendingRedeems.length }} 笔）</div>
        <div v-for="r in pendingRedeems" :key="r.id" class="bg-white border border-amber-100 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs">
          <div class="min-w-0">
            <div class="font-extrabold text-stone-800 truncate">🎁 {{ r.name }}（{{ r.cost }}⭐）</div>
            <div class="text-[10px] text-stone-400">{{ r.time }}</div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" class="btn-bounce bg-emerald-500 text-white font-bold px-2.5 py-1 rounded-lg touch-hit-expand" @click="onApproveRedeem(r.id)">确认兑现</button>
            <button type="button" class="btn-bounce bg-rose-50 border border-rose-200 text-rose-600 font-bold px-2.5 py-1 rounded-lg touch-hit-expand" @click="onRejectRedeem(r.id)">驳回退星</button>
          </div>
        </div>
      </div>
      <div v-if="(store.profile?.starLedger || []).length" class="max-h-56 overflow-y-auto divide-y divide-stone-100 border border-stone-100 rounded-xl">
        <div v-for="l in (store.profile?.starLedger || []).slice(0, 20)" :key="l.id" class="px-3 py-2 flex items-center justify-between gap-2 text-xs">
          <div class="min-w-0">
            <div class="font-bold text-stone-700 truncate">{{ l.reason }}</div>
            <div class="text-[10px] text-stone-400">{{ String(l.time || '').slice(0, 16).replace('T', ' ') }} · 结余 ⭐{{ l.balanceAfter }}</div>
          </div>
          <span class="font-extrabold shrink-0" :class="l.delta >= 0 ? 'text-emerald-600' : 'text-rose-500'">{{ l.delta >= 0 ? `+${l.delta}` : l.delta }}⭐</span>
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
          <button v-if="retellList.length" class="btn-bounce bg-sky-50 border border-sky-200 text-sky-700 font-bold px-2.5 py-1 rounded-lg text-[11px] touch-hit-expand" @click="exportRetells">📤 导出备份</button>
          <button class="btn-bounce bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold px-2.5 py-1 rounded-lg text-[11px] touch-hit-expand" @click="importRetells">📥 导入备份</button>
        </div>
      </div>
      <div v-if="retellList.length" class="space-y-2">
        <div v-for="r in retellList" :key="r.id" class="bg-sky-50/70 border border-sky-100 rounded-xl px-3 py-2 flex items-start justify-between gap-2">
          <div class="min-w-0 flex-1">
            <div class="text-xs font-bold text-sky-600">{{ r.createdAt.slice(5, 16).replace('T', ' ') }} · {{ r.seconds || 0 }} 秒</div>
            <div class="text-sm font-extrabold text-stone-800 break-words">{{ r.prompt }}</div>
            <div class="text-[11px] text-stone-500 mt-0.5">正确答案：{{ r.answer }}</div>
          </div>
          <div class="flex shrink-0 flex-col gap-1.5">
            <button class="btn-bounce bg-sky-500 text-white font-extrabold text-xs px-3 py-1.5 rounded-lg touch-hit-expand" @click="playRetellClip(r)">▶️ 播放</button>
            <button class="btn-bounce bg-stone-100 text-stone-500 font-extrabold text-xs px-3 py-1.5 rounded-lg touch-hit-expand" @click="removeRetellClip(r)">删除</button>
          </div>
        </div>
      </div>
      <div v-else class="text-xs text-stone-400">孩子还没有讲题录音。让他在「成长宝库」对错题点「🗣️ 讲思路」吧。</div>
      <p class="text-[11px] text-stone-400">录音存本机浏览器（IndexedDB），不随学习档案 JSON 或云端同步；可用上方「导出/导入备份」在两台平板间迁移。</p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import { useManagedTimers } from '../../composables/useManagedTimers.js'

const { setTimeoutSafe } = useManagedTimers()
import { store, localDateStr, saveProfile, approveRedeem, rejectRedeem } from '../../store/app.js'
import { ui, showToast, showModal, switchTab } from '../../store/ui.js'
import { buildRadarScores } from '../../utils/masteryEngine.js'
import { buildLearningDiagnosis } from '../../utils/learningDiagnosis.js'
import { calcStreak } from '../../utils/game.js'
import { PAPER_UNITS, PAPER_MODES } from '../../utils/mathPaper.js'
import { ALL_PAPER_TERMS, getHigherTermUnits, getHigherTermModes } from '../../utils/mathPaperHigher.js'
import { listRecordings, getRecordingBlob, deleteRecording, exportRecordingBackup, importRecordingBackup } from '../../utils/recordingStore.js'
import { downloadWeeklyPoster } from '../../utils/weeklyPoster.js'

const posterMessage = ref('')

const emit = defineEmits(['open-builder', 'open-print'])

const showAllWeakItems = ref(false)
const retellList = ref([])

const pendingRedeems = computed(() => (store.profile?.redeemHistory || []).filter((r) => r.status === 'pending'))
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
const displayedWeakItems = computed(() => (showAllWeakItems.value ? diagnosis.value.weakItems : diagnosis.value.weakItems.slice(0, 6)))

function weakItemCardClass(subject) {
  if (subject === 'math') return 'bg-sky-50/70 border-sky-200'
  if (subject === 'chinese') return 'bg-amber-50/70 border-amber-200'
  if (subject === 'explore') return 'bg-teal-50/70 border-teal-200'
  return 'bg-violet-50/70 border-violet-200'
}
function openConsolidationPrint() {
  if (!diagnosis.value.consolidationPack.totalCount) return
  emit('open-print', { kind: 'consolidation', pack: diagnosis.value.consolidationPack })
}
function goWeakItemPractice(item) {
  ui.parentUnlocked = false
  if (item.targetTab) switchTab(item.targetTab, item.targetSub || null)
}
function onApproveRedeem(id) { if (approveRedeem(id)) showToast('✅ 已确认兑现') }
function onRejectRedeem(id) { if (rejectRedeem(id, '家长驳回退星')) showToast('↩️ 已驳回并退回星星（已写反向流水）') }
function printWeeklyReport() { window.print() }

async function saveWeeklyPoster() {
  try {
    const file = await downloadWeeklyPoster(store.profile, posterMessage.value)
    showToast(`🖼️ 周报长图已保存：${file}（手机端可长按图片分享至微信）`)
  } catch (err) {
    showToast('周报图片生成失败：' + (err?.message || '请稍后重试'))
  }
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
  return defs.filter((d) => m[d.key]?.attempts > 0).map((d) => ({ id: d.key, ...d, ...m[d.key] }))
})

const radarData = computed(() => buildRadarScores(store.profile))
const RADAR_CX = 110
const RADAR_CY = 100
const RADAR_R = 64
function radarVertex(idx, ratio) {
  const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / 5
  return { x: RADAR_CX + Math.cos(angle) * RADAR_R * ratio, y: RADAR_CY + Math.sin(angle) * RADAR_R * ratio }
}
const radarAxes = computed(() => [0, 1, 2, 3, 4].map((i) => radarVertex(i, 1)))
function radarPolygonPoints(ratio) { return [0, 1, 2, 3, 4].map((i) => { const p = radarVertex(i, ratio); return `${p.x.toFixed(1)},${p.y.toFixed(1)}` }).join(' ') }
const radarValuePoints = computed(() => radarData.value.map((item, i) => { const p = radarVertex(i, Math.max(0.08, (item.score || 0) / 100)); return `${p.x.toFixed(1)},${p.y.toFixed(1)}` }).join(' '))
const radarLabels = computed(() => radarData.value.map((item, i) => { const p = radarVertex(i, 1.32); return { x: p.x.toFixed(1), y: p.y.toFixed(1), label: item.label } }))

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
    return { ...s, pct: cur.total ? Math.round((cur.right / cur.total) * 100) : 0, total: cur.total }
  })
})
const weakTags = computed(() => {
  const counts = {}
  ;(store.profile?.wrongQuestions || []).forEach((q) => { counts[q.type] = (counts[q.type] || 0) + 1 })
  return Object.keys(counts).map((type) => ({ type, count: counts[type] }))
})
const weeklyReport = computed(() => {
  const p = store.profile
  const today = localDateStr()
  const dates = []
  for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); dates.push(localDateStr(d)) }
  const history = new Set(p?.historyDates || [])
  const dr = p?.dailyRecords || {}
  let correct = 0
  let wrong = 0
  for (const d of dates) for (const s of Object.values(dr[d] || {})) { correct += s?.correct_count || 0; wrong += s?.wrong_count || 0 }
  const total = correct + wrong
  const weekAgo = Date.now() - 7 * 24 * 3600 * 1000
  const badgeCount = (p?.badges || []).filter((b) => { const t = new Date(typeof b === 'string' ? 0 : b.time || 0).getTime(); return Number.isFinite(t) && t >= weekAgo }).length
  const dueReview = (p?.wrongQuestions || []).filter((q) => { const rv = q.review || {}; return !rv.mastered && (!rv.dueDate || rv.dueDate <= today) }).length
  const focusEntries = dates.filter((d) => p?.focusSessions?.[d]).map((d) => ({ date: d, ...p.focusSessions[d] }))
  return {
    daysLearned: dates.filter((d) => history.has(d)).length,
    total,
    correct,
    wrong,
    accuracy: total ? Math.round((correct / total) * 100) : 0,
    practiceDays: dates.filter((d) => p?.dailyPractice?.[d]?.completed).length,
    badgeCount,
    petLevel: Math.min(5, Math.floor((p?.pet?.exp || 0) / 60) + 1),
    dueReview,
    focusDays: focusEntries.length,
    focusMinutes: focusEntries.reduce((sum, f) => sum + (Number(f.minutes) || 0), 0),
    focusReflections: focusEntries.filter((f) => f.reflection).slice(-3).reverse(),
    streak: calcStreak(p?.historyDates || [], today),
  }
})

import { stopSpeaking } from '../../utils/audio.js'

let activeRetellAudio = null
let activeRetellRevoke = null
let retellPlaySeq = 0
function stopRetellClip() {
  retellPlaySeq++
  if (activeRetellAudio) {
    try { activeRetellAudio.pause(); activeRetellAudio.currentTime = 0 } catch {}
    activeRetellAudio = null
  }
  if (activeRetellRevoke) {
    const fn = activeRetellRevoke
    activeRetellRevoke = null
    fn()
  }
}

async function refreshRetells() {
  try { retellList.value = await listRecordings(store.profile?.childId || 'default') } catch { retellList.value = [] }
}
async function playRetellClip(r) {
  stopSpeaking()
  stopRetellClip()
  const seq = ++retellPlaySeq
  try {
    const blob = await getRecordingBlob(r.id)
    if (seq !== retellPlaySeq) return
    if (!blob) { showToast('这条录音已丢失'); return }
    const url = URL.createObjectURL(blob)
    const audio = new Audio(url)
    let revoked = false
    const revoke = () => { if (!revoked) { revoked = true; URL.revokeObjectURL(url) } }
    activeRetellAudio = audio
    activeRetellRevoke = revoke
    audio.onended = () => { if (activeRetellAudio === audio) stopRetellClip(); else revoke() }
    audio.onerror = () => { if (activeRetellAudio === audio) stopRetellClip(); else revoke() }
    try { await audio.play() } catch {
      if (activeRetellAudio === audio) stopRetellClip()
      else revoke()
      showToast('播放失败，请检查浏览器是否支持')
    }
  } catch {
    if (seq === retellPlaySeq) showToast('播放失败，请检查浏览器是否支持')
  }
}

onBeforeUnmount(stopRetellClip)
async function exportRetells() {
  try {
    const payload = await exportRecordingBackup(store.profile?.childId || 'default')
    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `讲题录音备份-${store.profile?.childId || 'default'}-${localDateStr()}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeoutSafe(() => URL.revokeObjectURL(url), 1000)
    showToast(`📤 已导出 ${payload.clips.length} 条录音`)
  } catch (e) { showToast('导出失败：' + (e?.message || '请检查浏览器设置')) }
}
function importRetells() {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json,application/json'
  input.onchange = async () => {
    const file = input.files?.[0]
    if (!file) return
    try {
      const added = await importRecordingBackup(JSON.parse(await file.text()), store.profile?.childId || 'default')
      await refreshRetells()
      showToast(added ? `📥 已导入 ${added} 条录音` : '备份中的录音都已存在，无需重复导入')
    } catch (e) { showToast('导入失败：' + (e?.message || '文件格式不正确')) }
  }
  input.click()
}
function removeRetellClip(r) {
  showModal({
    emoji: '🗑️',
    title: '删除这条讲题录音？',
    bodyParts: [{ text: '“' }, { text: String(r.prompt || '这道题'), bold: true }, { text: '”的录音将被永久删除。' }],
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
          } catch { showToast('删除失败') }
        },
      },
    ],
  })
}

watch(() => [ui.parentUnlocked, store.profile?.childId], ([unlocked]) => { if (unlocked) refreshRetells() }, { immediate: true })
</script>
