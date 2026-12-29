<template>
  <Transition name="modal-fade">
  <div v-if="open" role="dialog" aria-modal="true" aria-label="混合学习印刷工坊" class="fixed inset-0 z-[95] bg-black/50 flex items-center justify-center p-3 sm:p-5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] print:static print:bg-white print:p-0">
    <div class="xb-modal-panel bg-white rounded-3xl border-2 border-amber-200 shadow-2xl w-full max-w-4xl max-h-[92dvh] flex flex-col overflow-hidden print:max-w-none print:max-h-none print:border-0 print:shadow-none print:rounded-none">
      <!-- 顶部控制栏（打印时隐藏） -->
      <div class="no-print px-5 py-3.5 border-b border-stone-100 flex flex-wrap items-center justify-between gap-2 bg-amber-50/60">
        <div>
          <h3 class="text-base font-extrabold text-stone-800">🖨️ 混合学习印刷工坊</h3>
          <p class="text-[11px] text-stone-500">一键生成 A4 纸面练习纸，少盯屏、保留纸笔书写习惯</p>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" class="btn-bounce tablet-touch-btn bg-emerald-500 text-white px-3.5 py-2 rounded-xl text-xs font-extrabold" @click="doPrint">
            🖨️ 打印当前练习纸
          </button>
          <button type="button" aria-label="关闭" class="tablet-touch-btn min-w-[44px] min-h-[44px] text-stone-400 hover:text-stone-700 font-bold text-xl px-2" @click="emit('close')">×</button>
        </div>
      </div>

      <!-- 类型切换与参数（打印时隐藏） -->
      <div class="no-print px-5 py-3 border-b border-stone-100 flex flex-wrap items-center gap-2 text-xs">
        <button
          v-for="tab in visibleTabs"
          :key="tab.id"
          type="button"
          class="px-3 py-1.5 rounded-xl font-extrabold border transition touch-hit-expand"
          :class="kind === tab.id ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-stone-600 border-stone-200 hover:bg-amber-50'"
          @click="kind = tab.id"
        >
          {{ tab.label }}
        </button>

        <template v-if="kind === 'hanzi'">
          <div class="w-full sm:w-auto sm:ml-auto flex flex-wrap items-center gap-2">
            <select v-model="hanziMode" class="min-h-[44px] border border-stone-200 rounded-xl px-2.5 py-1.5 font-bold bg-white">
              <option value="write">写字表（会写字）</option>
              <option value="recognize">识字表（二类认读字）</option>
            </select>
            <select v-model="selectedUnitIdx" class="min-h-[44px] border border-stone-200 rounded-xl px-2.5 py-1.5 font-bold bg-white">
              <option v-for="(u, i) in chineseUnits" :key="u.id || i" :value="i">{{ u.title || `第 ${i + 1} 单元` }}</option>
            </select>
            <label class="min-h-[44px] inline-flex items-center gap-1.5 font-bold text-stone-600 cursor-pointer">
              <input v-model="showPinyinGrid" type="checkbox" class="w-5 h-5 accent-amber-500" />
              带拼音格
            </label>
          </div>
        </template>

        <template v-else-if="kind === 'garden_poem'">
          <div class="w-full flex flex-wrap items-center gap-2 pt-1 border-t border-stone-100 mt-1">
            <span class="font-bold text-stone-500">本学期语文园地日积月累 + 古诗名句默写</span>
            <button type="button" class="tablet-touch-btn px-3.5 py-2 rounded-xl border border-sky-200 bg-sky-50 text-sky-700 font-bold ml-auto" @click="refreshSeed">
              🔄 换一组题
            </button>
          </div>
        </template>

        <template v-else-if="kind === 'key_sentences'">
          <div class="w-full flex flex-wrap items-center gap-2 pt-1 border-t border-stone-100 mt-1">
            <select v-model="sentenceMode" class="min-h-[44px] border border-stone-200 rounded-xl px-2.5 py-1 font-bold bg-white">
              <option value="copy">四线三格抄写</option>
              <option value="cn2en">看中文默写英文</option>
            </select>
            <button type="button" class="tablet-touch-btn px-3.5 py-2 rounded-xl border border-sky-200 bg-sky-50 text-sky-700 font-bold ml-auto" @click="refreshSeed">
              🔄 换一组句型
            </button>
          </div>
        </template>

        <template v-else-if="kind === 'dictation_words'">
          <div class="w-full flex flex-wrap items-center gap-2 pt-1 border-t border-stone-100 mt-1">
            <select v-model="cnWordSource" class="min-h-[44px] border border-stone-200 rounded-xl px-2.5 py-1 font-bold bg-white">
              <option value="unit">当前单元词语</option>
              <option value="all">本学期全部词语</option>
              <option value="wrong">语文错词本</option>
            </select>
            <select v-if="cnWordSource === 'unit'" v-model="selectedUnitIdx" class="min-h-[44px] border border-stone-200 rounded-xl px-2.5 py-1 font-bold bg-white">
              <option v-for="(u, i) in chineseUnits" :key="u.id || i" :value="i">{{ u.title || `第 ${i + 1} 单元` }}</option>
            </select>
            <select v-model.number="cnWordCount" class="min-h-[44px] border border-stone-200 rounded-xl px-2.5 py-1 font-bold bg-white">
              <option :value="12">12 词</option>
              <option :value="16">16 词</option>
              <option :value="20">20 词</option>
            </select>
            <label class="min-h-[44px] inline-flex items-center gap-1.5 font-bold text-stone-600 cursor-pointer">
              <input v-model="showDictPinyin" type="checkbox" class="w-5 h-5 accent-amber-500" />
              显示拼音提示
            </label>
            <button type="button" class="tablet-touch-btn px-3.5 py-2 rounded-xl border border-sky-200 bg-sky-50 text-sky-700 font-bold ml-auto" @click="refreshSeed">
              🔄 换一组词
            </button>
          </div>
        </template>

        <template v-else-if="kind === 'english_dictation'">
          <div class="w-full flex flex-wrap items-center gap-2 pt-1 border-t border-stone-100 mt-1">
            <select v-model="enWordSource" class="min-h-[44px] border border-stone-200 rounded-xl px-2.5 py-1 font-bold bg-white">
              <option value="term">当前学期教材词</option>
              <option value="bookmarked">⭐ 英语生词本</option>
              <option value="due">⏰ 今日待复习词</option>
              <option value="bank">图卡词库随机抽测</option>
            </select>
            <select v-model="enMode" class="min-h-[44px] border border-stone-200 rounded-xl px-2.5 py-1 font-bold bg-white">
              <option value="cn2en">看中文写英文</option>
              <option value="en2cn">看英文写中文</option>
              <option value="mixed">中英混合</option>
            </select>
            <select v-model.number="enWordCount" class="min-h-[44px] border border-stone-200 rounded-xl px-2.5 py-1 font-bold bg-white">
              <option :value="15">15 词</option>
              <option :value="20">20 词</option>
              <option :value="30">30 词</option>
            </select>
            <label v-if="enMode !== 'cn2en'" class="min-h-[44px] inline-flex items-center gap-1.5 font-bold text-stone-600 cursor-pointer">
              <input v-model="showEnIpa" type="checkbox" class="w-5 h-5 accent-amber-500" />
              显示音标
            </label>
            <button type="button" class="tablet-touch-btn px-3.5 py-2 rounded-xl border border-sky-200 bg-sky-50 text-sky-700 font-bold ml-auto" @click="refreshSeed">
              🔄 换一组词
            </button>
          </div>
        </template>

        <template v-else-if="kind === 'custom_paper'">
          <div class="w-full flex flex-wrap items-center gap-3 pt-1 border-t border-stone-100 mt-1">
            <label class="min-h-[44px] inline-flex items-center gap-1.5 font-bold text-stone-700 cursor-pointer">
              <input v-model="showAnswerKey" type="checkbox" class="w-5 h-5 accent-emerald-500" />
              末页附带参考答案与解析
            </label>
            <span class="text-[11px] font-bold text-stone-400">
              共 {{ customPaperGroups.reduce((s, g) => s + g.items.length, 0) }} 题 · 满分 {{ props.customPaper?.totalScore || 100 }} 分
            </span>
          </div>
        </template>

        <template v-else-if="kind === 'calc'">
          <div class="w-full sm:w-auto sm:ml-auto flex flex-wrap items-center gap-2">
            <select v-model.number="calcRange" class="min-h-[44px] border border-stone-200 rounded-xl px-2.5 py-1.5 font-bold bg-white">
              <option :value="20">20 以内加减</option>
              <option :value="100">100 以内加减</option>
            </select>
            <button type="button" class="tablet-touch-btn px-3.5 py-2 rounded-xl border border-sky-200 bg-sky-50 text-sky-700 font-bold" @click="refreshSeed">
              🔄 换一组题
            </button>
          </div>
        </template>
      </div>

      <!-- A4 打印预览区 -->
      <div class="flex-1 overflow-y-auto p-3 sm:p-6 bg-stone-50 print:bg-white print:p-0 print:overflow-visible">
        <div class="bg-white mx-auto max-w-[210mm] p-4 sm:p-8 shadow-sm border border-stone-200 print:border-0 print:shadow-none print:p-2 space-y-5">
          <!-- 抬头 -->
          <div class="border-b-2 border-stone-800 pb-3 flex flex-wrap items-end justify-between gap-2 sm:gap-4">
            <div>
              <h2 class="text-xl font-extrabold text-stone-900">{{ sheetTitle }}</h2>
              <p class="text-xs text-stone-500 mt-1">
                {{ store.profile?.nickname || '小朋友' }} · {{ gradeLabel }} · 日期：{{ today }}
              </p>
            </div>
            <div class="text-xs text-stone-600 font-mono text-right">
              <div v-if="kind === 'calc'">卷面种子：#{{ seed }}</div>
              <div>姓名：_________　得分：_____</div>
            </div>
          </div>

          <!-- 1. 田字格听写空白纸 -->
          <div v-if="kind === 'custom_paper' && props.customPaper" class="space-y-5">
            <div v-for="(grp, gIdx) in customPaperGroups" :key="gIdx" class="space-y-3">
              <div class="text-sm font-extrabold text-stone-900 border-l-4 border-stone-800 pl-2.5">
                {{ grp.title }}
              </div>
              <div v-if="grp.passage" class="bg-stone-50 border border-stone-300 rounded-lg p-3 text-xs leading-relaxed text-stone-800 whitespace-pre-wrap">
                {{ grp.passage }}
              </div>
              <div class="space-y-3">
                <div v-for="q in grp.items" :key="q.no" class="break-inside-avoid space-y-1.5 text-sm">
                  <div class="font-bold text-stone-900 whitespace-pre-wrap">
                    {{ q.no }}. {{ q.prompt }}
                    <span class="text-xs font-normal text-stone-500">（{{ q.score }} 分）</span>
                  </div>
                  <div v-if="q.options.length" class="grid grid-cols-2 gap-x-6 gap-y-1 pl-5 text-xs text-stone-800">
                    <div v-for="(opt, oi) in q.options" :key="oi">
                      {{ OPTION_LETTERS[oi] || oi + 1 }}. {{ opt }}
                    </div>
                  </div>
                  <div v-else class="pl-5 pt-1 text-xs text-stone-400">
                    答：__________________________________
                  </div>
                </div>
              </div>
            </div>

            <div v-if="showAnswerKey" class="pt-4 mt-6 border-t-2 border-dashed border-stone-400 break-before-page space-y-2">
              <div class="text-sm font-extrabold text-stone-800">参考答案与解析（家长可剪下或折起）</div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-stone-700">
                <div v-for="q in customPaperFlat" :key="`ans-${q.no}`" class="break-inside-avoid">
                  <span class="font-extrabold">{{ q.no }}.</span> {{ q.answerText }}
                  <span v-if="q.explain" class="text-stone-500">（{{ q.explain }}）</span>
                </div>
              </div>
            </div>
          </div>

          <!-- 1. 田字格听写空白纸 -->
          <div v-else-if="kind === 'hanzi'" class="space-y-4">
            <div v-if="hanziChars.length" class="grid grid-cols-4 xs:grid-cols-5 sm:grid-cols-6 md:grid-cols-8 print:grid-cols-8 gap-2 sm:gap-3">
              <div v-for="(ch, idx) in hanziChars" :key="idx" class="flex flex-col items-center gap-1">
                <div v-if="showPinyinGrid" class="w-12 sm:w-14 h-5 border border-stone-400 border-b-0 bg-stone-50/40 text-[11px] font-bold text-stone-600 flex items-center justify-center leading-none">
                  {{ hanziMode === 'recognize' ? hanziPinyinOf(ch) : '' }}
                </div>
                <div class="w-12 h-12 sm:w-14 sm:h-14 border-2 border-stone-600 tianzige relative flex items-center justify-center">
                  <span class="text-[11px] text-stone-400 absolute top-0.5 left-1">{{ idx + 1 }}</span>
                  <span v-if="hanziMode === 'recognize'" class="text-xl font-bold text-stone-700">{{ ch }}</span>
                </div>
              </div>
            </div>
            <div v-else class="text-sm text-stone-500 py-8 text-center">当前单元暂无{{ hanziMode === 'recognize' ? '识字表二类字' : '写字表生字' }}数据。</div>
            <div v-if="hanziChars.length" class="pt-4 border-t border-dashed border-stone-300 text-xs text-stone-600">
              <span class="font-bold">{{ hanziMode === 'recognize' ? '识字表认读核对（可折起）：' : '家长报听写参考（可折起）：' }}</span>
              <span class="tracking-widest ml-1">{{ hanziChars.join('　') }}</span>
            </div>
          </div>

          <!-- 1b. 语文园地 & 古诗背诵检测纸 -->
          <div v-else-if="kind === 'garden_poem'" class="space-y-4">
            <div v-if="gardenPoemItems.length" class="space-y-3">
              <div
                v-for="(it, idx) in gardenPoemItems"
                :key="idx"
                class="border border-stone-300 rounded-xl p-3 space-y-1.5 break-inside-avoid"
              >
                <div class="text-xs font-bold text-stone-500">
                  <span class="font-mono mr-1">{{ idx + 1 }}.</span>{{ it.label }}
                </div>
                <div class="text-sm sm:text-base font-bold text-stone-800 leading-relaxed">
                  {{ it.prompt }} <span class="inline-block min-w-[96px] sm:min-w-[140px] border-b-2 border-stone-600 h-5 align-bottom"></span>
                </div>
              </div>
              <div class="pt-6 mt-6 border-t-2 border-dashed border-stone-400 break-before-page">
                <div class="text-xs font-extrabold text-stone-700 mb-2">✂️ 参考答案（家长可沿虚线折起/撕下批改）</div>
                <div class="space-y-1 text-xs text-stone-700">
                  <div v-for="(it, idx) in gardenPoemItems" :key="'gp-' + idx">
                    <b>{{ idx + 1 }}.</b> {{ it.answer }}
                  </div>
                </div>
              </div>
            </div>
            <div v-else class="text-sm text-stone-500 py-8 text-center">当前学期暂无语文园地或古诗数据。</div>
          </div>

          <!-- 1c. PEP 核心句型抄写/默写纸 -->
          <div v-else-if="kind === 'key_sentences'" class="space-y-4">
            <div v-if="keySentenceItems.length" class="space-y-4">
              <div v-for="(s, idx) in keySentenceItems" :key="idx" class="space-y-1.5 break-inside-avoid">
                <div class="text-xs font-bold text-stone-700">
                  <span class="font-mono text-stone-400 mr-1">{{ idx + 1 }}.</span>
                  <span class="text-[11px] text-violet-700 mr-1">[{{ s.unitTitle }}]</span>
                  <template v-if="sentenceMode === 'copy'">
                    <span class="text-sm font-extrabold text-stone-900">{{ s.en }}</span>
                    <span class="text-stone-500 ml-2">{{ s.cn }}</span>
                  </template>
                  <template v-else>
                    <span class="text-sm font-extrabold text-stone-900">{{ s.cn || '（请默写本单元核心句型）' }}</span>
                  </template>
                </div>
                <div class="ml-5 en-lines h-9"></div>
              </div>
              <div v-if="sentenceMode === 'cn2en'" class="pt-6 mt-6 border-t-2 border-dashed border-stone-400 break-before-page">
                <div class="text-xs font-extrabold text-stone-700 mb-2">✂️ 句型参考答案（家长可沿虚线折起/撕下批改）</div>
                <div class="space-y-1 text-xs text-stone-700">
                  <div v-for="(s, idx) in keySentenceItems" :key="'ksa-' + idx">
                    <b>{{ idx + 1 }}.</b> {{ s.en }} <span class="text-stone-500 ml-1">{{ s.cn }}</span>
                  </div>
                </div>
              </div>
            </div>
            <div v-else class="text-sm text-stone-500 py-8 text-center">当前学期暂无 PEP 核心句型数据。</div>
          </div>

          <!-- 2. 语文看拼音写词语 -->
          <div v-else-if="kind === 'dictation_words'" class="space-y-4">
            <div v-if="cnDictWords.length" class="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-x-8 gap-y-5">
              <div
                v-for="(item, idx) in cnDictWords"
                :key="`${item.word}-${idx}`"
                class="flex items-end gap-2 break-inside-avoid"
              >
                <span class="text-xs font-mono text-stone-400 pb-3 w-5 shrink-0">{{ idx + 1 }}.</span>
                <div class="flex gap-1 flex-wrap">
                  <div v-for="(ch, ci) in item.chars" :key="ci" class="flex flex-col items-center">
                    <div class="w-11 h-5 border border-stone-400 border-b-0 text-[11px] font-bold text-stone-700 flex items-center justify-center leading-none">
                      {{ showDictPinyin ? item.pinyins[ci] : '' }}
                    </div>
                    <div class="w-11 h-11 border-2 border-stone-600 tianzige"></div>
                  </div>
                </div>
              </div>
            </div>
            <div v-else class="text-sm text-stone-500 py-8 text-center space-y-2">
              <div>当前来源暂无可用词语。</div>
              <button v-if="cnWordSource !== 'all'" type="button" class="no-print tablet-touch-btn px-3.5 py-2 rounded-xl bg-amber-100 text-amber-800 text-xs font-extrabold" @click="cnWordSource = 'all'">
                切换为本学期全部词语
              </button>
            </div>
            <div v-if="cnDictWords.length" class="pt-4 mt-4 border-t border-dashed border-stone-400 text-xs text-stone-600">
              <div class="font-bold mb-1">家长批改参考答案（可沿虚线折起）：</div>
              <div class="grid grid-cols-2 sm:grid-cols-4 print:grid-cols-4 gap-1.5">
                <span v-for="(item, idx) in cnDictWords" :key="'dw-' + idx"><b>{{ idx + 1 }}.</b> {{ item.word }}</span>
              </div>
            </div>
          </div>

          <!-- 3. 英语单词默写单 -->
          <div v-else-if="kind === 'english_dictation'" class="space-y-4">
            <div v-if="enDictWords.length" class="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-x-8 gap-y-4">
              <div
                v-for="(item, idx) in enDictWords"
                :key="`${item.word}-${idx}`"
                class="flex flex-col gap-1 break-inside-avoid"
              >
                <div class="flex items-baseline gap-1.5 text-sm font-bold text-stone-800">
                  <span class="text-xs font-mono text-stone-400 w-5 shrink-0">{{ idx + 1 }}.</span>
                  <template v-if="item.dir === 'cn2en'">
                    <span>{{ item.cn }}</span>
                  </template>
                  <template v-else>
                    <span class="tracking-wide">{{ item.word }}</span>
                    <span v-if="showEnIpa && item.ipa" class="text-[11px] font-mono text-stone-400">{{ item.ipa }}</span>
                  </template>
                </div>
                <div v-if="item.dir === 'cn2en'" class="ml-6 en-lines h-7"></div>
                <div v-else class="ml-6 border-b border-stone-400 h-6"></div>
              </div>
            </div>
            <div v-else class="text-sm text-stone-500 py-8 text-center space-y-2">
              <div>当前词源暂无可默写单词。</div>
              <button
                v-if="enWordSource !== 'term'"
                type="button"
                class="no-print px-3 py-1.5 rounded-xl bg-amber-100 text-amber-800 text-xs font-extrabold touch-hit-expand"
                @click="enWordSource = 'term'"
              >
                切换至当前学期教材词
              </button>
            </div>
            <div v-if="enDictWords.length" class="pt-6 mt-6 border-t-2 border-dashed border-stone-400 break-before-page">
              <div class="text-xs font-extrabold text-stone-700 mb-2">✂️ 参考答案（家长可沿虚线折起/撕下批改）</div>
              <div class="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-1.5 text-xs text-stone-700">
                <div v-for="(item, idx) in enDictWords" :key="'ea-' + idx">
                  <b>{{ idx + 1 }}.</b> {{ item.word }}
                  <span v-if="item.ipa" class="font-mono text-stone-400 ml-1">{{ item.ipa }}</span>
                  <span class="ml-1.5 text-stone-600">{{ item.cn }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- 4. 到期错题重练卷 -->
          <div v-else-if="kind === 'wrong'" class="space-y-4">
            <div v-if="wrongItems.length" class="space-y-3">
              <div
                v-for="(q, i) in wrongItems"
                :key="q.id || i"
                class="border border-stone-300 rounded-xl p-3 flex items-center justify-between gap-4 break-inside-avoid"
              >
                <div class="text-sm font-bold text-stone-800">
                  <span class="inline-block w-6 text-stone-400">{{ i + 1 }}.</span>
                  <span class="text-[11px] bg-stone-100 px-1.5 py-0.5 rounded mr-1.5">{{ q.type || q.subject }}</span>
                  {{ q.prompt || q.q }}
                </div>
                <div class="w-28 border-b border-stone-500 h-6 shrink-0"></div>
              </div>
              <div class="pt-6 mt-6 border-t-2 border-dashed border-stone-400 break-before-page">
                <div class="text-xs font-extrabold text-stone-700 mb-2">✂️ 答案页（家长可沿虚线撕下批改）</div>
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs text-stone-700">
                  <div v-for="(q, i) in wrongItems" :key="'ans-' + i">
                    <b>{{ i + 1 }}.</b> {{ q.answer || q.a }}
                  </div>
                </div>
              </div>
            </div>
            <div v-else class="text-sm text-emerald-700 py-8 text-center font-bold">
              🎉 太棒啦！目前没有待复习错题，可以打印一份口算速算纸练练手。
            </div>
          </div>

          <!-- 5. 50 题口算速算纸 -->
          <div v-else-if="kind === 'calc'" class="space-y-4">
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-2.5 text-sm font-bold text-stone-800">
              <div v-for="(item, i) in calcQuestions" :key="i" class="flex items-center justify-between border-b border-dotted border-stone-300 pb-1">
                <span><span class="text-xs text-stone-400 mr-1">{{ i + 1 }}.</span>{{ item.text }} =</span>
                <span class="w-10 inline-block"></span>
              </div>
            </div>
            <div class="pt-4 border-t-2 border-dashed border-stone-400">
              <div class="text-[11px] font-extrabold text-stone-600 mb-1.5">参考答案（种子 #{{ seed }}）：</div>
              <div class="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-5 md:grid-cols-10 print:grid-cols-10 gap-1 text-[11px] font-mono text-stone-600">
                <span v-for="(item, i) in calcQuestions" :key="'ca-' + i">{{ i + 1 }}:{{ item.ans }}</span>
              </div>
            </div>
          </div>

          <!-- 6. 薄弱项专属巩固卷（家长端诊断一键生成） -->
          <div v-else-if="kind === 'consolidation'" class="space-y-6">
            <template v-if="activePack && activePack.totalCount > 0">
              <div v-if="activePack.mathQuestions?.length" class="space-y-2.5">
                <h4 class="text-sm font-extrabold text-sky-900 border-l-4 border-sky-500 pl-2">一、数学错题重练</h4>
                <div
                  v-for="(q, i) in activePack.mathQuestions"
                  :key="q.id || i"
                  class="border border-stone-300 rounded-xl p-2.5 flex items-center justify-between gap-4 break-inside-avoid"
                >
                  <div class="text-sm font-bold text-stone-800">
                    <span class="text-stone-400 mr-1">{{ i + 1 }}.</span>{{ q.prompt || q.q }}
                  </div>
                  <div class="w-28 border-b border-stone-500 h-5 shrink-0"></div>
                </div>
              </div>

              <div v-if="consolidationCnItems.length" class="space-y-2.5">
                <h4 class="text-sm font-extrabold text-amber-900 border-l-4 border-amber-500 pl-2">二、语文易错词看拼音写词语</h4>
                <div class="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-x-8 gap-y-4">
                  <div v-for="(item, i) in consolidationCnItems" :key="item.word + i" class="flex items-end gap-2 break-inside-avoid">
                    <span class="text-xs font-mono text-stone-400 pb-3 w-5 shrink-0">{{ i + 1 }}.</span>
                    <div class="flex gap-1 flex-wrap">
                      <div v-for="(ch, ci) in item.chars" :key="ci" class="flex flex-col items-center">
                        <div class="w-10 h-4 border border-stone-400 border-b-0 text-[11px] font-bold text-stone-700 flex items-center justify-center">
                          {{ item.pinyins[ci] }}
                        </div>
                        <div class="w-10 h-10 border-2 border-stone-600 tianzige"></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div v-if="consolidationEnItems.length" class="space-y-2.5">
                <h4 class="text-sm font-extrabold text-violet-900 border-l-4 border-violet-500 pl-2">三、英语高频错词默写</h4>
                <div class="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-x-8 gap-y-3">
                  <div v-for="(item, i) in consolidationEnItems" :key="item.word + i" class="space-y-1 break-inside-avoid">
                    <div class="text-sm font-bold text-stone-800">
                      <span class="text-xs text-stone-400 mr-1">{{ i + 1 }}.</span>
                      {{ item.cn || item.word }}
                    </div>
                    <div class="ml-5 en-lines h-7"></div>
                  </div>
                </div>
              </div>

              <div class="pt-6 mt-6 border-t-2 border-dashed border-stone-400 break-before-page space-y-3">
                <div class="text-xs font-extrabold text-stone-700">✂️ 巩固卷参考答案（家长可沿虚线撕下批改）</div>
                <div v-if="activePack.mathQuestions?.length" class="text-xs text-stone-700 space-y-1">
                  <div class="font-bold text-sky-900">一、数学答案</div>
                  <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    <span v-for="(q, i) in activePack.mathQuestions" :key="'cm-' + i"><b>{{ i + 1 }}.</b> {{ q.answer || q.a }}</span>
                  </div>
                </div>
                <div v-if="consolidationCnItems.length" class="text-xs text-stone-700 space-y-1">
                  <div class="font-bold text-amber-900">二、语文答案</div>
                  <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    <span v-for="(item, i) in consolidationCnItems" :key="'cc-' + i"><b>{{ i + 1 }}.</b> {{ item.word }}</span>
                  </div>
                </div>
                <div v-if="consolidationEnItems.length" class="text-xs text-stone-700 space-y-1">
                  <div class="font-bold text-violet-900">三、英语答案</div>
                  <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    <span v-for="(item, i) in consolidationEnItems" :key="'ce-' + i"><b>{{ i + 1 }}.</b> {{ item.word }} {{ item.cn }}</span>
                  </div>
                </div>
              </div>
            </template>
            <div v-else class="text-sm text-emerald-700 py-8 text-center font-bold">
              暂无待巩固的薄弱项，继续保持哦！
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
  </Transition>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { pinyin } from 'pinyin-pro'
import { store, activeTerm, curriculum, gradeLabel, todayStr } from '../store/app.js'
import { parseGradeNum } from '../../../shared/grade-stage.mjs'
import { normalizeVocabKey, normalizeVocabRecord, isVocabDue } from '../utils/vocabSrs.js'
import { hashSeed, mulberry32, randInt } from '../../../shared/date-rng.mjs'
import { useDialogA11y } from '../composables/useDialogA11y.js'

const props = defineProps({
  open: { type: Boolean, default: false },
  preset: { type: Object, default: null },
  customPaper: { type: Object, default: null },
})
const emit = defineEmits(['close'])
useDialogA11y(computed(() => props.open), () => emit('close'))

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']
const showAnswerKey = ref(true)

const baseTabs = [
  { id: 'hanzi', label: '✍️ 田字格单字纸' },
  { id: 'dictation_words', label: '📝 看拼音写词语' },
  { id: 'english_dictation', label: '🔤 英语默写单' },
  { id: 'wrong', label: '👾 错题重练卷' },
  { id: 'calc', label: '🔢 口算 50 题' },
]

const kind = ref('hanzi')
const activePack = ref(null)
const today = computed(() => todayStr())
const selectedUnitIdx = ref(0)
const hanziMode = ref('write')
const sentenceMode = ref('copy')
const showPinyinGrid = ref(true)
const cnWordSource = ref('unit')
const cnWordCount = ref(16)
const showDictPinyin = ref(true)
const enWordSource = ref('term')
const enMode = ref('cn2en')
const enWordCount = ref(20)
const showEnIpa = ref(true)
const calcRange = ref(20)
const seed = ref(Math.floor(Math.random() * 9000) + 1000)
const bankWords = ref([])

const gardenPoemItems = computed(() => {
  const out = []
  for (const u of curriculum.value?.chineseUnits || []) {
    for (const g of u.garden || []) {
      const txt = String(g?.text || '').trim()
      if (!txt) continue
      const parts = txt.split(/[，,。；;]/).map((s) => s.trim()).filter(Boolean)
      if (parts.length >= 2) {
        out.push({ label: `${u.title || '语文园地'} · 日积月累`, prompt: `${parts[0]}，`, answer: txt })
      } else {
        out.push({ label: `${u.title || '语文园地'} · 日积月累`, prompt: g?.note ? `提示：${String(g.note).slice(0, 26)}` : '请默写：', answer: txt })
      }
    }
  }
  for (const p of curriculum.value?.poems || []) {
    const segs = String(p?.fullText || '')
      .replace(/^《[^》]+》[^。！？]*[。！？]/, '')
      .split(/[。！？]/)
      .map((s) => s.trim())
      .filter((s) => s.includes('，'))
    if (segs.length) {
      const parts = segs[0].split('，').map((s) => s.trim()).filter(Boolean)
      if (parts.length >= 2) {
        out.push({ label: `古诗《${p.title}》`, prompt: `${parts[0]}，`, answer: `${parts[0]}，${parts[1]}。` })
      }
    }
  }
  return seededPick(out, 14, 'garden-poem')
})

const keySentenceItems = computed(() => {
  const out = []
  for (const u of curriculum.value?.englishUnits || []) {
    for (const s of u.keySentences || []) {
      if (!s?.en) continue
      out.push({ unitTitle: u.title || 'Unit', en: String(s.en).trim(), cn: String(s.cn || '').trim() })
    }
  }
  return seededPick(out, 12, 'key-sentences')
})

const visibleTabs = computed(() => {
  const isUpper = parseGradeNum(activeTerm.value) >= 3
  const tabs = [...baseTabs]
  if (keySentenceItems.value.length) {
    const item = { id: 'key_sentences', label: '💬 核心句型纸' }
    if (isUpper) tabs.unshift(item)
    else tabs.push(item)
  }
  if (gardenPoemItems.value.length) {
    const item = { id: 'garden_poem', label: '📜 园地古诗纸' }
    if (isUpper) tabs.unshift(item)
    else tabs.push(item)
  }
  if (props.customPaper) tabs.unshift({ id: 'custom_paper', label: '📋 当前试卷 A4 版' })
  if (activePack.value?.totalCount > 0) tabs.push({ id: 'consolidation', label: '🎯 薄弱项巩固卷' })
  return tabs
})

watch(activeTerm, () => {
  selectedUnitIdx.value = 0
  refreshSeed()
})

function hanziPinyinOf(ch) {
  return pinyin(String(ch || ''), { toneType: 'symbol' })
}

function buildPinyinItem(word) {
  const chars = Array.from(String(word || '').trim())
  const pinyins = chars.length ? pinyin(chars.join(''), { type: 'array', toneType: 'symbol' }) : []
  return { word: chars.join(''), chars, pinyins }
}

async function ensureBankWordsLoaded() {
  if (bankWords.value.length) return
  try {
    const mod = await import('../data/englishBank/index.js')
    bankWords.value = mod.ENGLISH_VOCAB_BANK || []
  } catch {
    bankWords.value = []
  }
}

watch(
  () => [props.open, props.preset, props.customPaper],
  ([open, preset, customPaper]) => {
    if (!open) {
      activePack.value = null
      if (kind.value === 'consolidation' || kind.value === 'custom_paper') kind.value = 'hanzi'
      return
    }
    if (customPaper) {
      kind.value = 'custom_paper'
      return
    }
    if (preset?.kind === 'consolidation' && preset?.pack) {
      activePack.value = preset.pack
      kind.value = 'consolidation'
      ensureBankWordsLoaded()
    }
  },
  { immediate: true },
)

const customPaperFlat = computed(() => {
  const p = props.customPaper
  if (!p || !Array.isArray(p.questions)) return []
  return p.questions.map((q, idx) => {
    const isMath = Boolean(q.interaction)
    const prompt = isMath ? (q.title || '') : (q.prompt || '')
    const opts = isMath
      ? (q.interaction?.kind === 'choice' ? (q.interaction.options || []).map((o) => o.label ?? o.value ?? String(o)) : [])
      : (Array.isArray(q.options) ? q.options.map(String) : [])
    const ansText = isMath
      ? ((q.answer?.validSets?.[0] || []).join(' / ') || '')
      : q.type === 'fill'
        ? ((q.fillAnswers || [])[0] || '')
        : `${OPTION_LETTERS[Number(q.answer)] || ''}. ${opts[Number(q.answer)] ?? ''}`
    return {
      no: idx + 1,
      section: q.section || (isMath ? `第 ${q.unit || 1} 单元` : '综合题'),
      passage: q.passage || '',
      prompt,
      options: opts,
      score: Number(q.score) || 0,
      answerText: ansText,
      explain: q.explanation || q.explain || '',
    }
  })
})

const customPaperGroups = computed(() => {
  const groups = []
  const map = new Map()
  for (const q of customPaperFlat.value) {
    if (!map.has(q.section)) {
      const g = { title: q.section, passage: q.passage || '', items: [] }
      map.set(q.section, g)
      groups.push(g)
    }
    const grp = map.get(q.section)
    if (!grp.passage && q.passage) grp.passage = q.passage
    grp.items.push(q)
  }
  return groups
})

watch(enWordSource, (src) => {
  if (src === 'bank' || src === 'bookmarked' || src === 'due') ensureBankWordsLoaded()
})

const chineseUnits = computed(() => curriculum.value?.chineseUnits || [])
const hanziChars = computed(() => {
  const unit = chineseUnits.value[selectedUnitIdx.value]
  if (!unit) return []
  const key = hanziMode.value === 'recognize' ? 'recognizeChars' : 'chars'
  return [...new Set((unit.lessons || []).flatMap((l) => l[key] || []))].slice(0, 48)
})

function seededPick(list, count, tag) {
  const rnd = mulberry32(hashSeed(`${tag}-${seed.value}`))
  const arr = [...list]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr.slice(0, count)
}

const cnDictWords = computed(() => {
  let pool = []
  if (cnWordSource.value === 'unit') {
    const unit = chineseUnits.value[selectedUnitIdx.value]
    pool = (unit?.lessons || []).flatMap((l) => l.words || [])
    if (!pool.length) pool = unit?.words || []
    if (!pool.length) pool = chineseUnits.value.flatMap((u) => (u.lessons || []).flatMap((l) => l.words || []))
  } else if (cnWordSource.value === 'wrong') {
    pool = (store.profile?.wrongDictationWords || [])
      .map((item) => (typeof item === 'string' ? item : item?.word || ''))
      .filter(Boolean)
  } else {
    pool = chineseUnits.value.flatMap((u) => (u.lessons || []).flatMap((l) => l.words || []))
    if (!pool.length) pool = curriculum.value?.words || []
  }
  const uniq = [...new Set(pool.map((w) => String(w || '').trim()).filter(Boolean))]
  return seededPick(uniq, cnWordCount.value, `cn-dict-${cnWordSource.value}-${selectedUnitIdx.value}`).map(buildPinyinItem)
})

const enDictLookup = computed(() => {
  const map = new Map()
  for (const w of bankWords.value) {
    const k = normalizeVocabKey(w.word)
    if (k && !map.has(k)) map.set(k, { word: w.word, cn: w.cn || '', ipa: w.ipa || '' })
  }
  for (const u of curriculum.value?.englishUnits || []) {
    for (const w of u.words || []) {
      const k = normalizeVocabKey(w.word)
      if (k && !map.has(k)) map.set(k, { word: w.word, cn: w.cn || '', ipa: w.ipa || '' })
    }
  }
  return map
})

const enDictWords = computed(() => {
  const mastery = store.profile?.vocabMastery || {}
  let pool = []
  if (enWordSource.value === 'term') {
    pool = (curriculum.value?.englishUnits || []).flatMap((u) => u.words || [])
    if (!pool.length) pool = curriculum.value?.english || []
  } else if (enWordSource.value === 'bookmarked') {
    for (const [key, raw] of Object.entries(mastery)) {
      const rec = normalizeVocabRecord(raw)
      if (!rec?.bookmarked) continue
      pool.push(enDictLookup.value.get(key) || { word: key, cn: '', ipa: '' })
    }
  } else if (enWordSource.value === 'due') {
    for (const [key, raw] of Object.entries(mastery)) {
      if (!isVocabDue(raw, today.value)) continue
      pool.push(enDictLookup.value.get(key) || { word: key, cn: '', ipa: '' })
    }
  } else {
    pool = bankWords.value
  }
  const seen = new Set()
  const deduped = []
  for (const w of pool) {
    const k = normalizeVocabKey(w?.word)
    if (!k || seen.has(k)) continue
    seen.add(k)
    deduped.push({ word: String(w.word).trim(), cn: String(w.cn || '').trim(), ipa: String(w.ipa || '').trim() })
  }
  return seededPick(deduped, enWordCount.value, `en-dict-${enWordSource.value}-${enMode.value}`).map((w, idx) => ({
    ...w,
    dir: enMode.value === 'mixed' ? (idx % 2 === 0 ? 'cn2en' : 'en2cn') : enMode.value,
  }))
})

const consolidationCnItems = computed(() =>
  (activePack.value?.chineseWords || []).map(buildPinyinItem),
)

const consolidationEnItems = computed(() =>
  (activePack.value?.englishWords || []).map((item) => {
    const info = enDictLookup.value.get(normalizeVocabKey(item.word))
    return {
      word: item.word,
      cn: item.cn || info?.cn || '',
      ipa: info?.ipa || '',
    }
  }),
)

const wrongItems = computed(() => {
  const list = store.profile?.wrongQuestions || []
  const due = list.filter((q) => !q.review?.mastered && (!q.review?.dueDate || q.review.dueDate <= today.value))
  return (due.length ? due : list).slice(0, 20)
})

const calcQuestions = computed(() => {
  const rnd = mulberry32(hashSeed(`print-${calcRange.value}-${seed.value}`))
  const out = []
  for (let i = 0; i < 50; i++) {
    const isAdd = rnd() < 0.55
    if (isAdd) {
      const a = randInt(rnd, 1, calcRange.value - 1)
      const b = randInt(rnd, 1, calcRange.value - a)
      out.push({ text: `${a} + ${b}`, ans: a + b })
    } else {
      const a = randInt(rnd, 2, calcRange.value)
      const b = randInt(rnd, 1, a)
      out.push({ text: `${a} - ${b}`, ans: a - b })
    }
  }
  return out
})

const sheetTitle = computed(() => {
  if (kind.value === 'custom_paper' && props.customPaper) return props.customPaper.title || '标准综合练习卷'
  if (kind.value === 'hanzi') {
    const u = chineseUnits.value[selectedUnitIdx.value]
    return `${hanziMode.value === 'recognize' ? '识字表认读检测纸' : '听写练习纸'} · ${u?.title || '本单元'}`
  }
  if (kind.value === 'garden_poem') return '语文园地与古诗背诵检测纸'
  if (kind.value === 'key_sentences') return `英语核心句型${sentenceMode.value === 'copy' ? '抄写纸' : '默写单'}`
  if (kind.value === 'dictation_words') return '语文看拼音写词语听写单'
  if (kind.value === 'english_dictation') return '英语单词默写单'
  if (kind.value === 'consolidation') return '本周薄弱项专属巩固卷'
  if (kind.value === 'wrong') return '本周到期错题重练卷'
  return `${calcRange.value} 以内口算速算 50 题`
})

function refreshSeed() {
  seed.value = Math.floor(Math.random() * 9000) + 1000
}

function doPrint() {
  window.print()
}
</script>

<style scoped>
.en-lines {
  background-image: linear-gradient(
    to bottom,
    #cbd5e1 0,
    #cbd5e1 1px,
    transparent 1px,
    transparent 33%,
    #e2e8f0 33%,
    #e2e8f0 calc(33% + 1px),
    transparent calc(33% + 1px),
    transparent 66%,
    #94a3b8 66%,
    #94a3b8 calc(66% + 1px),
    transparent calc(66% + 1px),
    transparent calc(100% - 1px),
    #cbd5e1 calc(100% - 1px),
    #cbd5e1 100%
  );
}
</style>
