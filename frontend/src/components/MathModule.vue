<template>
  <section class="space-y-4">
    <!-- 顶部信息条 -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-gradient-to-r from-sky-100 to-blue-50 border-2 border-sky-200 rounded-3xl px-4 py-3">
      <div>
        <div class="text-xs font-bold text-sky-600">{{ store.profile?.nickname }} · {{ gradeLabel }}数学</div>
        <div class="text-base sm:text-lg font-extrabold text-sky-900">
          今日数学打卡：<span>{{ store.profile?.dailyTasks?.math || 0 }}</span> / 5
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <div class="flex bg-white/85 p-1 rounded-2xl gap-1 shadow-xs border border-sky-100">
          <button
            v-for="t in playTabs"
            :key="t.id"
            class="px-2.5 sm:px-3 py-1.5 rounded-xl font-extrabold text-xs sm:text-sm transition"
            :class="ui.sub.math === t.id ? 'bg-amber-500 text-white shadow-xs' : 'text-amber-800/80 hover:bg-amber-50'"
            @click="switchSubTab('math', t.id)"
          >
            {{ t.label }}
          </button>
        </div>
        <div class="flex bg-white/85 p-1 rounded-2xl gap-1 shadow-xs border border-sky-100">
          <button
            v-for="t in drillTabs"
            :key="t.id"
            class="px-2.5 sm:px-3 py-1.5 rounded-xl font-extrabold text-xs sm:text-sm transition"
            :class="ui.sub.math === t.id ? 'bg-sky-500 text-white shadow-xs' : 'text-sky-800/80 hover:bg-sky-50'"
            @click="switchSubTab('math', t.id)"
          >
            {{ t.label }}
          </button>
        </div>
      </div>
    </div>

    <!-- 子模块 1：口算天天练（平板横屏双栏：左题干+算理图解 / 右大号键盘） -->
    <div v-show="ui.sub.math === 'calc'" class="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
      <div class="space-y-3">
        <div class="flex flex-wrap items-center gap-2">
          <button
            v-for="m in modes"
            :key="m.id"
            class="btn-bounce px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold border-2"
            :class="mode === m.id ? 'bg-sky-500 text-white border-sky-500' : 'bg-white text-sky-700 border-sky-200'"
            @click="setMode(m.id)"
          >
            {{ m.label }}
          </button>
          <button
            class="btn-bounce ml-auto px-3 py-1.5 rounded-xl text-xs font-bold border-2"
            :class="showScratch ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-amber-700 border-amber-200'"
            @click="toggleScratch"
          >
            ✏️ {{ showScratch ? '收起草稿' : '草稿板' }}
          </button>
        </div>

        <div
          class="bg-white border-4 border-sky-200 rounded-3xl p-6 text-center shadow-sm"
          :class="{ 'animate-shake': shaking }"
        >
          <div class="text-xs font-bold text-sky-500 mb-1">答对 +2⭐ · 答错展示算理图解并收录错题</div>
          <div class="text-4xl sm:text-5xl font-extrabold text-stone-800 tracking-wider py-5 flex items-center justify-center gap-2 flex-wrap">
            <template v-if="q.mode === 'normal'">
              <span>{{ q.a }}</span>
              <span>{{ q.op }}</span>
              <span>{{ q.b }}</span>
              <span>=</span>
              <span class="inline-block min-w-[68px] px-3 py-1 bg-sky-50 border-b-4 border-sky-400 rounded-xl text-sky-600">
                {{ mathInputVal === '' ? '?' : mathInputVal }}
              </span>
            </template>
            <template v-else-if="q.mode === 'expr'">
              <span>{{ q.exprText }}</span>
              <span>=</span>
              <span class="inline-block min-w-[68px] px-3 py-1 bg-sky-50 border-b-4 border-sky-400 rounded-xl text-sky-600">
                {{ mathInputVal === '' ? '?' : mathInputVal }}
              </span>
            </template>
            <template v-else>
              <span>{{ q.a }}</span>
              <span>+</span>
              <span>(</span>
              <span class="inline-block min-w-[68px] px-3 py-1 bg-sky-50 border-b-4 border-sky-400 rounded-xl text-sky-600">
                {{ mathInputVal === '' ? '?' : mathInputVal }}
              </span>
              <span>)</span>
              <span>=</span>
              <span>{{ q.sum }}</span>
            </template>
          </div>
          <div class="min-h-[28px] text-base font-extrabold mt-1" :class="feedback.cls">{{ feedback.text }}</div>
        </div>

        <!-- 平板手写草稿板（可折叠） -->
        <div v-if="showScratch" class="bg-amber-50/70 border-2 border-amber-200 rounded-3xl p-3 space-y-2">
          <div class="flex items-center justify-between text-xs font-bold text-amber-800 px-1">
            <span>✏️ 手写草稿区（支持手指 / 电容笔）</span>
            <button type="button" class="px-2.5 py-1 rounded-lg bg-white border border-amber-200 text-amber-700 hover:bg-amber-100" @click="clearScratch">清空草稿</button>
          </div>
          <canvas
            ref="scratchCanvas"
            width="480"
            height="180"
            class="w-full h-40 bg-white rounded-2xl border border-amber-200 touch-none cursor-crosshair"
            @pointerdown="onScratchDown"
            @pointermove="onScratchMove"
            @pointerup="onScratchUp"
            @pointercancel="onScratchUp"
          ></canvas>
        </div>

        <!-- 算理可视化卡片（凑十法 / 破十法，答错时自动展开） -->
        <div v-if="aid" class="bg-amber-50 border-2 border-amber-300 rounded-3xl p-4 space-y-2 animate-pop">
          <div class="flex items-center justify-between">
            <span class="text-sm font-extrabold text-amber-800">
              {{ aid.type === 'make10' ? '💡 凑十法小帮手' : '💡 破十法小帮手' }}
            </span>
            <span class="text-xs font-bold text-amber-600">跟着小圆点一起数一数</span>
          </div>

          <div v-if="aid.type === 'make10'" class="space-y-2 text-sm font-bold text-stone-700">
            <div>
              把 <b class="text-sky-600">{{ aid.b }}</b> 拆成 <b class="text-rose-500">{{ aid.need }}</b> 和
              <b class="text-emerald-600">{{ aid.rem }}</b>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 bg-white p-2.5 rounded-xl border border-amber-200">
              <span class="flex gap-1">
                <span v-for="n in aid.a" :key="'a' + n" class="inline-block w-3.5 h-3.5 rounded-full bg-sky-400"></span>
              </span>
              <span>+</span>
              <span class="flex gap-1">
                <span v-for="n in aid.need" :key="'n' + n" class="inline-block w-3.5 h-3.5 rounded-full bg-rose-400"></span>
              </span>
              <span class="text-amber-600 font-extrabold">= 10</span>
              <span>，再加上</span>
              <span class="flex gap-1">
                <span v-for="n in aid.rem" :key="'r' + n" class="inline-block w-3.5 h-3.5 rounded-full bg-emerald-400"></span>
              </span>
            </div>
            <div class="text-amber-800">
              步骤：{{ aid.a }} + {{ aid.need }} = 10 ➔ 10 + {{ aid.rem }} = <b>{{ aid.answer }}</b>
            </div>
          </div>

          <div v-else class="space-y-2 text-sm font-bold text-stone-700">
            <div>
              把 <b class="text-sky-600">{{ aid.a }}</b> 拆成 <b class="text-rose-500">10</b> 和
              <b class="text-emerald-600">{{ aid.ones }}</b>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 bg-white p-2.5 rounded-xl border border-amber-200">
              <span>先算 10 - {{ aid.b }} =</span>
              <span class="flex gap-1">
                <span v-for="n in aid.left" :key="'l' + n" class="inline-block w-3.5 h-3.5 rounded-full bg-rose-400"></span>
              </span>
              <span>，再加</span>
              <span class="flex gap-1">
                <span v-for="n in aid.ones" :key="'o' + n" class="inline-block w-3.5 h-3.5 rounded-full bg-emerald-400"></span>
              </span>
            </div>
            <div class="text-amber-800">
              步骤：10 - {{ aid.b }} = {{ aid.left }} ➔ {{ aid.left }} + {{ aid.ones }} = <b>{{ aid.answer }}</b>
            </div>
          </div>
        </div>
      </div>

      <!-- 右侧：大号自定义数字键盘 -->
      <div class="bg-white/80 border-2 border-sky-100 rounded-3xl p-3 sm:p-4">
        <div class="grid grid-cols-3 gap-2.5">
          <button
            v-for="n in ['1', '2', '3', '4', '5', '6', '7', '8', '9']"
            :key="n"
            class="btn-bounce bg-white border-2 border-sky-100 shadow-sm rounded-2xl py-4 sm:py-5 text-2xl sm:text-3xl font-extrabold text-stone-700 active:bg-sky-100"
            @click="keyInput(n)"
          >
            {{ n }}
          </button>
          <button
            class="btn-bounce bg-rose-50 border-2 border-rose-200 shadow-sm rounded-2xl py-4 sm:py-5 text-xl font-extrabold text-rose-600 active:bg-rose-100"
            @click="keyDelete"
          >
            ⌫ 删除
          </button>
          <button
            class="btn-bounce bg-white border-2 border-sky-100 shadow-sm rounded-2xl py-4 sm:py-5 text-2xl sm:text-3xl font-extrabold text-stone-700 active:bg-sky-100"
            @click="keyInput('0')"
          >
            0
          </button>
          <button
            class="btn-bounce bg-emerald-500 border-2 border-emerald-600 shadow-sm rounded-2xl py-4 sm:py-5 text-xl font-extrabold text-white active:bg-emerald-600"
            @click="keySubmit"
          >
            ✓ 确定
          </button>
        </div>
      </div>
    </div>

    <!-- 子模块 2：认识钟表（平板双栏） -->
    <div v-show="ui.sub.math === 'clock'" class="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
      <div class="bg-white border-4 border-amber-200 rounded-3xl p-5 flex flex-col items-center shadow-sm">
        <div class="flex gap-2 mb-3">
          <button
            class="btn-bounce px-3.5 py-1.5 rounded-xl font-bold text-xs sm:text-sm border-2"
            :class="clockMode === 'quiz' ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-amber-700 border-amber-200'"
            @click="setClockMode('quiz')"
          >
            🎯 看表选时间
          </button>
          <button
            class="btn-bounce px-3.5 py-1.5 rounded-xl font-bold text-xs sm:text-sm border-2"
            :class="clockMode === 'free' ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-amber-700 border-amber-200'"
            @click="setClockMode('free')"
          >
            🖐️ 自由拨一拨
          </button>
        </div>
        <svg viewBox="0 0 220 220" class="w-56 h-56 sm:w-64 sm:h-64 drop-shadow-sm">
          <circle cx="110" cy="110" r="102" fill="#FFFBEB" stroke="#F59E0B" stroke-width="8" />
          <circle cx="110" cy="110" r="94" fill="#FFFFFF" stroke="#FEF3C7" stroke-width="2" />
          <g>
            <template v-for="m in clockMarks" :key="m.i">
              <text
                :x="m.numX"
                :y="m.numY"
                text-anchor="middle"
                dominant-baseline="central"
                font-size="16"
                font-weight="800"
                fill="#4A3F35"
              >
                {{ m.i }}
              </text>
              <line
                :x1="m.tx1"
                :y1="m.ty1"
                :x2="m.tx2"
                :y2="m.ty2"
                stroke="#F59E0B"
                stroke-width="3"
                stroke-linecap="round"
              />
            </template>
          </g>
          <line
            x1="110"
            y1="110"
            x2="110"
            y2="55"
            stroke="#EF4444"
            stroke-width="8"
            stroke-linecap="round"
            :transform="`rotate(${hourAngle} 110 110)`"
          />
          <line
            x1="110"
            y1="110"
            x2="110"
            y2="32"
            stroke="#3B82F6"
            stroke-width="5"
            stroke-linecap="round"
            :transform="`rotate(${minuteAngle} 110 110)`"
          />
          <circle cx="110" cy="110" r="7" fill="#F59E0B" stroke="#FFFFFF" stroke-width="2" />
        </svg>
        <div class="flex items-center gap-4 text-xs font-bold mt-2">
          <span class="flex items-center gap-1 text-red-500">
            <span class="w-3 h-1.5 bg-red-500 rounded-full inline-block"></span> 短针时针
          </span>
          <span class="flex items-center gap-1 text-blue-500">
            <span class="w-3 h-1.5 bg-blue-500 rounded-full inline-block"></span> 长针分针
          </span>
        </div>
      </div>

      <div>
        <div v-show="clockMode === 'quiz'" class="space-y-3">
          <div class="text-center font-bold min-h-[24px] text-base" :class="clockFeedback.cls">{{ clockFeedback.text }}</div>
          <div class="grid grid-cols-2 gap-3">
            <button
              v-for="opt in clockOptions"
              :key="opt"
              class="btn-bounce bg-white border-2 border-amber-200 rounded-2xl py-4 text-xl font-extrabold text-stone-700 shadow-sm"
              @click="answerClock(opt)"
            >
              {{ opt }}
            </button>
          </div>
        </div>

        <div v-show="clockMode === 'free'" class="space-y-4 text-center">
          <div class="text-2xl font-extrabold text-amber-700 bg-amber-50 py-4 rounded-2xl border-2 border-amber-200">
            {{ clockFreeText.startsWith('现在是：') ? clockFreeText : `现在是：${clockFreeText}` }}
          </div>
          <div class="grid grid-cols-2 gap-3">
            <button
              class="btn-bounce bg-blue-500 text-white font-extrabold py-4 rounded-2xl text-lg shadow-sm"
              @click="adjustFreeClock(30)"
            >
              + 30 分钟
            </button>
            <button
              class="btn-bounce bg-red-500 text-white font-extrabold py-4 rounded-2xl text-lg shadow-sm"
              @click="adjustFreeClock(60)"
            >
              + 1 小时
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 子模块 3：小步龙小店（接单 → 算总价 → 收款凑钱 / 顾客找零 → 赚金币解锁新商品） -->
    <div v-show="ui.sub.math === 'market'" class="space-y-4">
      <!-- 模式切换 + 解锁货架 -->
      <div class="bg-white border-2 border-emerald-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="btn-bounce px-3.5 py-1.5 rounded-xl text-xs font-extrabold border-2"
            :class="shopMode === 'pay' ? 'bg-emerald-500 text-white border-emerald-500' : 'bg-white text-emerald-700 border-emerald-200'"
            @click="setShopMode('pay')"
          >
            💰 收款凑钱
          </button>
          <button
            type="button"
            class="btn-bounce px-3.5 py-1.5 rounded-xl text-xs font-extrabold border-2"
            :class="shopMode === 'change' ? 'bg-sky-500 text-white border-sky-500' : 'bg-white text-sky-700 border-sky-200'"
            @click="setShopMode('change')"
          >
            🔄 顾客找零
          </button>
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <button
            v-for="item in UNLOCKABLE_ITEMS"
            :key="item.name"
            type="button"
            class="btn-bounce px-2.5 py-1 rounded-xl text-[11px] font-extrabold border-2"
            :class="
              unlockedNames.includes(item.name)
                ? 'bg-amber-50 border-amber-300 text-amber-800 cursor-default'
                : shopGold >= item.unlockCost
                  ? 'bg-emerald-100 border-emerald-400 text-emerald-900 animate-pulse'
                  : 'bg-stone-50 border-stone-200 text-stone-400'
            "
            @click="unlockShopItem(item)"
          >
            {{ item.emoji }} {{ item.name }}
            <span v-if="unlockedNames.includes(item.name)">✓</span>
            <span v-else>({{ item.unlockCost }}🪙)</span>
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        <div class="bg-white border-4 border-emerald-200 rounded-3xl p-5 shadow-sm space-y-4">
          <!-- 顶部小店状态栏 -->
          <div class="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-2xl px-3.5 py-2">
            <div class="flex items-center gap-2">
              <span class="text-xl">🏪</span>
              <div class="text-left leading-tight">
                <div class="text-xs font-extrabold text-emerald-900">
                  小步龙小店
                  <span v-if="shopGold >= 20" class="ml-1 inline-block bg-amber-200 text-amber-900 text-[10px] px-1.5 py-0.5 rounded-full">⭐ 金星店长</span>
                </div>
                <div class="text-[11px] font-bold text-emerald-700">已接待 {{ shopCustomers }} 位客人</div>
              </div>
            </div>
            <div class="flex items-center gap-1 bg-amber-100 border border-amber-300 text-amber-800 px-3 py-1 rounded-full text-sm font-extrabold tabular-nums">
              <span>🪙</span>
              <span>{{ shopGold }}</span>
            </div>
          </div>

          <!-- 顾客订单区 -->
          <div class="bg-amber-50/70 border-2 border-amber-200 rounded-2xl p-4 space-y-3">
            <div class="flex items-center gap-2.5">
              <span class="w-11 h-11 rounded-2xl bg-white border-2 border-amber-200 flex items-center justify-center text-2xl shrink-0">
                {{ shopCustomer.emoji }}
              </span>
              <div class="flex-1 min-w-0">
                <div class="text-xs font-extrabold text-amber-800">{{ shopCustomer.name }} 来买东西啦</div>
                <button
                  type="button"
                  class="text-[11px] font-bold text-emerald-700 hover:underline"
                  @click="speakShopOrder"
                >
                  🔊 听订单
                </button>
              </div>
              <button
                type="button"
                class="btn-bounce text-xs font-bold bg-white border border-amber-200 text-amber-700 px-2.5 py-1 rounded-xl"
                @click="nextMarketItem"
              >
                换一单
              </button>
            </div>

            <div class="grid gap-2" :class="marketOrder.length > 1 ? 'grid-cols-2' : 'grid-cols-1'">
              <div
                v-for="(item, idx) in marketOrder"
                :key="item.name + '-' + idx"
                class="bg-white border-2 border-emerald-100 rounded-2xl p-3 text-center"
              >
                <div class="text-4xl my-1">{{ item.emoji }}</div>
                <div class="text-sm font-extrabold text-stone-800">{{ item.name }}</div>
                <div class="text-xs font-extrabold text-amber-700 mt-0.5">{{ formatJiao(item.priceJiao) }}</div>
              </div>
            </div>

            <div v-if="shopMode === 'pay'" class="text-center pt-1">
              <span class="inline-block bg-amber-200 text-amber-900 font-extrabold text-xl px-5 py-1.5 rounded-full border-2 border-amber-400">
                应收：{{ formatJiao(marketTotalJiao) }}
              </span>
            </div>
            <div v-else class="bg-sky-50 border-2 border-sky-200 rounded-2xl p-3 text-center space-y-1">
              <div class="text-xs font-extrabold text-sky-800">
                商品总价 <span class="text-amber-700">{{ formatJiao(marketTotalJiao) }}</span>，{{ shopCustomer.name }} 付了：
              </div>
              <div class="text-2xl font-extrabold text-sky-900">{{ formatJiao(customerPaidJiao) }}</div>
              <div class="text-[11px] font-bold text-sky-600">请在右侧凑出要找给客人的钱</div>
            </div>
          </div>

          <div class="min-h-[24px] text-center text-sm font-extrabold" :class="marketFeedback.cls">{{ marketFeedback.text }}</div>
        </div>

        <!-- 右侧收银台 -->
        <div class="space-y-3">
          <div class="bg-emerald-50 rounded-3xl p-4 border-2 border-emerald-200 text-center">
            <div class="flex items-center justify-between text-xs font-bold text-emerald-700">
              <span>{{ shopMode === 'change' ? '找零盘（点钱币可退回）' : '收银盘（点钱币可退回）' }}</span>
              <span class="tabular-nums">{{ paidJiao > 0 ? `已放 ${coins.length} 枚` : '还没放钱' }}</span>
            </div>
            <div class="text-3xl font-extrabold text-emerald-700 mt-1 tabular-nums">{{ formatJiao(paidJiao) }}</div>
            <div class="flex flex-wrap justify-center gap-1.5 mt-2.5 min-h-[34px]">
              <button
                v-for="(c, i) in coins"
                :key="i"
                type="button"
                class="btn-bounce text-xs font-extrabold px-2.5 py-1 rounded-full border shadow-2xs"
                :class="
                  c === 50
                    ? 'bg-purple-200 border-purple-400 text-purple-900'
                    : c === 10
                      ? 'bg-emerald-200 border-emerald-400 text-emerald-900'
                      : c === 5
                        ? 'bg-amber-200 border-amber-400 text-amber-900'
                        : 'bg-slate-200 border-slate-400 text-slate-800'
                "
                title="点击退回这张钱"
                @click="removeCoinAt(i)"
              >
                {{ c >= 10 ? `${c / 10}元` : c + '角' }} ×
              </button>
            </div>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              class="btn-bounce bg-purple-50 border-2 border-purple-400 rounded-2xl py-3 px-1.5 flex flex-col items-center gap-1 shadow-sm"
              @click="addMoney(50)"
            >
              <svg viewBox="0 0 64 36" class="w-12 h-7">
                <rect x="2" y="2" width="60" height="32" rx="6" fill="#DDD6FE" stroke="#7C3AED" stroke-width="2.5" />
                <circle cx="32" cy="18" r="9" fill="#F5F3FF" stroke="#8B5CF6" stroke-width="2" />
                <text x="32" y="22" text-anchor="middle" font-size="11" font-weight="800" fill="#5B21B6">5元</text>
              </svg>
              <span class="text-[11px] font-extrabold text-purple-800">纸币 5元</span>
            </button>
            <button
              type="button"
              class="btn-bounce bg-emerald-50 border-2 border-emerald-400 rounded-2xl py-3 px-1.5 flex flex-col items-center gap-1 shadow-sm"
              @click="addMoney(10)"
            >
              <svg viewBox="0 0 64 36" class="w-12 h-7">
                <rect x="2" y="2" width="60" height="32" rx="6" fill="#A7F3D0" stroke="#059669" stroke-width="2.5" />
                <circle cx="32" cy="18" r="9" fill="#ECFDF5" stroke="#10B981" stroke-width="2" />
                <text x="32" y="22" text-anchor="middle" font-size="11" font-weight="800" fill="#065F46">1元</text>
              </svg>
              <span class="text-[11px] font-extrabold text-emerald-800">纸币 1元</span>
            </button>
            <button
              type="button"
              class="btn-bounce bg-amber-50 border-2 border-amber-400 rounded-2xl py-3 px-1.5 flex flex-col items-center gap-1 shadow-sm"
              @click="addMoney(5)"
            >
              <svg viewBox="0 0 40 40" class="w-8 h-8">
                <circle cx="20" cy="20" r="17" fill="#FDE68A" stroke="#D97706" stroke-width="2.5" />
                <circle cx="20" cy="20" r="12" fill="none" stroke="#F59E0B" stroke-width="1.5" stroke-dasharray="3 2" />
                <text x="20" y="24" text-anchor="middle" font-size="11" font-weight="800" fill="#92400E">5角</text>
              </svg>
              <span class="text-[11px] font-extrabold text-amber-800">硬币 5角</span>
            </button>
            <button
              type="button"
              class="btn-bounce bg-slate-50 border-2 border-slate-300 rounded-2xl py-3 px-1.5 flex flex-col items-center gap-1 shadow-sm"
              @click="addMoney(1)"
            >
              <svg viewBox="0 0 40 40" class="w-8 h-8">
                <circle cx="20" cy="20" r="17" fill="#E2E8F0" stroke="#64748B" stroke-width="2.5" />
                <circle cx="20" cy="20" r="12" fill="none" stroke="#94A3B8" stroke-width="1.5" />
                <text x="20" y="24" text-anchor="middle" font-size="11" font-weight="800" fill="#334155">1角</text>
              </svg>
              <span class="text-[11px] font-extrabold text-slate-700">硬币 1角</span>
            </button>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <button
              type="button"
              class="btn-bounce bg-rose-100 text-rose-700 border-2 border-rose-200 font-extrabold py-3.5 rounded-2xl text-base"
              @click="clearMoney"
            >
              🔄 清空重选
            </button>
            <button
              type="button"
              class="btn-bounce bg-emerald-500 text-white border-2 border-emerald-600 font-extrabold py-3.5 rounded-2xl text-base shadow-sm"
              @click="payMarket"
            >
              {{ shopMode === 'change' ? '🔄 找零结账' : '💰 结账收钱' }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 子模块 4：60秒闪电口算挑战 -->
    <div v-show="ui.sub.math === 'sprint'" class="space-y-4">
      <div class="bg-white border-4 border-amber-200 rounded-3xl p-5 sm:p-6 shadow-sm max-w-xl mx-auto text-center space-y-4">
        <div class="flex items-center justify-between text-xs font-extrabold">
          <span class="bg-amber-100 text-amber-800 px-3 py-1 rounded-full">⚡ 60秒闪电冲刺</span>
          <span class="text-stone-500">最高纪录：{{ sprintBest }} 题</span>
        </div>

        <template v-if="sprintState === 'idle'">
          <div class="text-6xl py-2 animate-float">🚀</div>
          <h3 class="text-xl font-extrabold text-stone-800">准备好挑战手速和脑速了吗？</h3>
          <p class="text-xs text-stone-500">60 秒内连续答对越多，连击越高，结算按成绩奖励星星（最高 +8⭐）！</p>
          <button
            class="btn-bounce w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-extrabold text-base shadow-md"
            @click="startSprint"
          >
            🔥 开始 60 秒挑战
          </button>
        </template>

        <template v-else-if="sprintState === 'running'">
          <div class="flex items-center justify-between bg-sky-50 border border-sky-200 rounded-2xl px-4 py-2.5">
            <span class="text-base font-extrabold tabular-nums" :class="sprintTime <= 10 ? 'text-rose-600 animate-pulse' : 'text-sky-700'">
              ⏱️ {{ sprintTime }}s
            </span>
            <span v-if="sprintCombo >= 2" class="bg-amber-100 text-amber-700 border border-amber-300 px-2.5 py-0.5 rounded-full text-xs font-extrabold animate-pop">
              🔥 连击 ×{{ sprintCombo }}
            </span>
            <span class="text-base font-extrabold text-emerald-700">✅ {{ sprintScore }} 题</span>
          </div>

          <div class="text-4xl sm:text-5xl font-extrabold text-stone-800 py-4">{{ sprintQ.prompt }}</div>

          <div class="grid grid-cols-2 gap-3">
            <button
              v-for="opt in sprintQ.options"
              :key="opt"
              class="btn-bounce bg-sky-50 hover:bg-sky-100 border-2 border-sky-200 rounded-2xl py-4 text-2xl font-extrabold text-sky-900"
              @click="answerSprint(opt)"
            >
              {{ opt }}
            </button>
          </div>
          <div class="min-h-[22px] text-xs font-extrabold" :class="sprintFeedbackCls">{{ sprintFeedback }}</div>
        </template>

        <template v-else>
          <div class="text-6xl py-2">{{ sprintScore >= 10 ? '🏆' : '🎉' }}</div>
          <h3 class="text-2xl font-extrabold text-stone-800">时间到！答对 {{ sprintScore }} 题</h3>
          <div class="text-sm font-bold text-amber-600">
            最高连击 ×{{ sprintMaxCombo }} · 奖励 +{{ sprintReward }}⭐
          </div>
          <button
            class="btn-bounce w-full py-3.5 rounded-2xl bg-amber-500 text-white font-extrabold text-base shadow-sm"
            @click="startSprint"
          >
            🔄 再来一局
          </button>
        </template>
      </div>
    </div>
    <!-- 子模块 5：互动动画课（我问你答 + 动画演示 + 语音讲解） -->
    <MathInteractive v-if="ui.sub.math === 'interactive'" />
    <!-- 子模块 6：课外思维拓展（算法无限出题） -->
    <MathBrainModule v-if="ui.sub.math === 'brain'" />
    <!-- 子模块 7：一上数学平板交互试卷 -->
    <MathPaperModule v-if="ui.sub.math === 'paper'" />
  </section>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount, nextTick, defineAsyncComponent } from 'vue'
import MathInteractive from './MathInteractive.vue'
import MathBrainModule from './MathBrainModule.vue'
const MathPaperModule = defineAsyncComponent(() => import('./MathPaperModule.vue'))
import { MARKET_ITEMS } from '../data/curriculum.js'
import { store, gradeLabel, activeCapabilities, recordStat, rewardStars, addWrongQuestion, saveProfile } from '../store/app.js'
import { ui, switchSubTab, launchConfetti } from '../store/ui.js'
import { speak, playClickSfx, playCorrectSound, playComboSound, playWrongSound, playCelebrateSound, playCashRegisterSound } from '../utils/audio.js'

const playTabs = [
  { id: 'paper', label: '📝 互动卷' },
  { id: 'interactive', label: '🍎 玩算理' },
  { id: 'brain', label: '🧠 思维拓展' },
  { id: 'market', label: '🏪 小店' },
  { id: 'clock', label: '⏰ 钟表' },
]
const drillTabs = [
  { id: 'calc', label: '🔢 口算' },
  { id: 'sprint', label: '⚡ 冲刺' },
]

// =========================================================================
// 1. 口算天天练
// =========================================================================
const SKILL_MODE_MAP = {
  add_sub_20: { id: '20', label: '20以内加减' },
  fill_blank_20: { id: 'blank', label: '填括号 ( )' },
  add_sub_100: { id: '100', label: '100以内加减' },
  fill_blank_100: { id: 'blank', label: '填括号 ( )' },
  mul_table: { id: 'mul', label: '九九乘法表' },
  div_table: { id: 'div', label: '表内除法' },
  mixed_ops: { id: 'mixed', label: '乘加乘减混合' },
  within_10000: { id: '10000', label: '千以内加减' },
}

const modes = computed(() => {
  const skills = activeCapabilities.value?.math || ['add_sub_20', 'fill_blank_20']
  const list = []
  const seen = new Set()
  for (const s of skills) {
    const m = SKILL_MODE_MAP[s]
    if (m && !seen.has(m.id)) {
      seen.add(m.id)
      list.push(m)
    }
  }
  return list.length ? list : [{ id: '20', label: '20以内加减' }, { id: 'blank', label: '填括号 ( )' }]
})

const mode = ref('20')
const mathInputVal = ref('')
const q = reactive({ mode: 'normal', a: 0, b: 0, op: '+', sum: 0, answer: 0, exprText: '', rawPrompt: '' })
const feedback = reactive({ text: '', cls: '' })
const aid = ref(null)
const shaking = ref(false)
let mathNextTimer = null

// 手写草稿板状态
const showScratch = ref(false)
const scratchCanvas = ref(null)
let drawingScratch = false

function toggleScratch() {
  showScratch.value = !showScratch.value
  if (showScratch.value) nextTick(() => clearScratch())
}

function clearScratch() {
  const c = scratchCanvas.value
  if (!c) return
  const ctx = c.getContext('2d')
  ctx.clearRect(0, 0, c.width, c.height)
}

function scratchPos(e) {
  const c = scratchCanvas.value
  const rect = c.getBoundingClientRect()
  return {
    x: ((e.clientX - rect.left) / rect.width) * c.width,
    y: ((e.clientY - rect.top) / rect.height) * c.height,
  }
}

function onScratchDown(e) {
  const c = scratchCanvas.value
  if (!c) return
  drawingScratch = true
  c.setPointerCapture?.(e.pointerId)
  const ctx = c.getContext('2d')
  const { x, y } = scratchPos(e)
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#1e293b'
  ctx.beginPath()
  ctx.moveTo(x, y)
}

function onScratchMove(e) {
  if (!drawingScratch || !scratchCanvas.value) return
  const ctx = scratchCanvas.value.getContext('2d')
  const { x, y } = scratchPos(e)
  ctx.lineTo(x, y)
  ctx.stroke()
}

function onScratchUp() {
  drawingScratch = false
}

function setMode(id) {
  mode.value = id
  generateQuestion()
}

function setupMathForTerm() {
  mode.value = modes.value[0].id
  generateQuestion()
}

function generateQuestion() {
  mathInputVal.value = ''
  feedback.text = ''
  feedback.cls = ''
  aid.value = null
  let a, b, ans, op
  if (mode.value === '20') {
    op = Math.random() > 0.5 ? '+' : '-'
    if (op === '+') {
      a = Math.floor(Math.random() * 5) + 5
      b = Math.floor(Math.random() * 6) + 4
      ans = a + b
    } else {
      a = Math.floor(Math.random() * 8) + 11
      b = Math.floor(Math.random() * 6) + 4
      if (b >= a) b = a - 3
      ans = a - b
    }
    Object.assign(q, { mode: 'normal', a, b, op, sum: 0, answer: ans, rawPrompt: `${a} ${op} ${b} = ?` })
  } else if (mode.value === '100') {
    op = Math.random() > 0.5 ? '+' : '-'
    if (op === '+') {
      a = Math.floor(Math.random() * 60) + 10
      b = Math.floor(Math.random() * 35) + 5
      ans = a + b
    } else {
      a = Math.floor(Math.random() * 60) + 35
      b = Math.floor(Math.random() * 30) + 5
      ans = a - b
    }
    Object.assign(q, { mode: 'normal', a, b, op, sum: 0, answer: ans, rawPrompt: `${a} ${op} ${b} = ?` })
  } else if (mode.value === 'mul') {
    a = Math.floor(Math.random() * 8) + 2
    b = Math.floor(Math.random() * 8) + 2
    ans = a * b
    Object.assign(q, { mode: 'normal', a, b, op: '×', sum: 0, answer: ans, exprText: '', rawPrompt: `${a} × ${b} = ?` })
  } else if (mode.value === 'div') {
    b = Math.floor(Math.random() * 8) + 2
    ans = Math.floor(Math.random() * 8) + 2
    a = b * ans
    Object.assign(q, { mode: 'normal', a, b, op: '÷', sum: 0, answer: ans, exprText: '', rawPrompt: `${a} ÷ ${b} = ?` })
  } else if (mode.value === 'mixed') {
    a = Math.floor(Math.random() * 8) + 2
    b = Math.floor(Math.random() * 8) + 2
    const c = Math.floor(Math.random() * 15) + 1
    if (Math.random() > 0.45) {
      ans = a * b + c
      Object.assign(q, { mode: 'expr', a, b, op: '×', sum: 0, answer: ans, exprText: `${a} × ${b} + ${c}`, rawPrompt: `${a} × ${b} + ${c} = ?` })
    } else {
      const prod = a * b
      const sub = Math.min(prod - 1, c)
      ans = prod - sub
      Object.assign(q, { mode: 'expr', a, b, op: '×', sum: 0, answer: ans, exprText: `${a} × ${b} - ${sub}`, rawPrompt: `${a} × ${b} - ${sub} = ?` })
    }
  } else if (mode.value === '10000') {
    op = Math.random() > 0.5 ? '+' : '-'
    if (op === '+') {
      a = Math.floor(Math.random() * 500) + 100
      b = Math.floor(Math.random() * 400) + 50
      ans = a + b
    } else {
      a = Math.floor(Math.random() * 500) + 400
      b = Math.floor(Math.random() * 350) + 50
      ans = a - b
    }
    Object.assign(q, { mode: 'normal', a, b, op, sum: 0, answer: ans, exprText: '', rawPrompt: `${a} ${op} ${b} = ?` })
  } else {
    a = Math.floor(Math.random() * 9) + 2
    ans = Math.floor(Math.random() * 9) + 2
    Object.assign(q, { mode: 'blank', a, b: 0, op: '+', sum: a + ans, answer: ans, exprText: '', rawPrompt: `${a} + ( ) = ${a + ans}` })
  }
}

/** 答错时生成凑十法 / 破十法算理图解数据 */
function buildVisualAid(question) {
  if (
    question.mode === 'normal' &&
    question.op === '+' &&
    question.a < 10 &&
    question.b < 10 &&
    question.a + question.b > 10
  ) {
    const need = 10 - question.a
    const rem = question.b - need
    return { type: 'make10', a: question.a, b: question.b, need, rem, answer: question.answer }
  }
  if (
    question.mode === 'normal' &&
    question.op === '-' &&
    question.a > 10 &&
    question.a < 20 &&
    question.a % 10 < question.b
  ) {
    const ones = question.a - 10
    const left = 10 - question.b
    return { type: 'break10', a: question.a, b: question.b, ones, left, answer: question.answer }
  }
  return null
}

function keyInput(n) {
  playClickSfx()
  if (mathInputVal.value.length < 4) mathInputVal.value += n
}

function keyDelete() {
  playClickSfx()
  mathInputVal.value = mathInputVal.value.slice(0, -1)
}

function keySubmit() {
  if (mathInputVal.value === '') return
  if (parseInt(mathInputVal.value, 10) === q.answer) {
    playCorrectSound()
    recordStat('math', true)
    feedback.text = '🎉 答对啦！真棒！+2⭐'
    feedback.cls = 'text-emerald-600'
    rewardStars(2, 'math')
    clearTimeout(mathNextTimer)
    mathNextTimer = setTimeout(generateQuestion, 700)
  } else {
    playWrongSound()
    recordStat('math', false)
    shaking.value = true
    setTimeout(() => (shaking.value = false), 350)
    feedback.text = '💡 再算一算哦，看看下方小帮手！'
    feedback.cls = 'text-rose-500'
    aid.value = buildVisualAid(q)
    const opts = new Set([q.answer])
    while (opts.size < 4) opts.add(Math.max(0, q.answer + Math.floor(Math.random() * 9) - 4))
    addWrongQuestion({
      type: '数学口算',
      prompt: q.rawPrompt,
      answer: String(q.answer),
      options: Array.from(opts)
        .sort(() => Math.random() - 0.5)
        .map(String),
    })
    mathInputVal.value = ''
  }
}

// =========================================================================
// 2. 认识钟表
// =========================================================================
const clockMode = ref('quiz')
const clockHour = ref(3)
const clockMinute = ref(0)
const clockOptions = ref([])
const clockFeedback = reactive({ text: '', cls: '' })
let clockNextTimer = null

const clockMarks = computed(() =>
  Array.from({ length: 12 }, (_, idx) => {
    const i = idx + 1
    const rad = ((i * 30 - 90) * Math.PI) / 180
    return {
      i,
      numX: 110 + 74 * Math.cos(rad),
      numY: 110 + 74 * Math.sin(rad),
      tx1: 110 + 88 * Math.cos(rad),
      ty1: 110 + 88 * Math.sin(rad),
      tx2: 110 + 94 * Math.cos(rad),
      ty2: 110 + 94 * Math.sin(rad),
    }
  })
)

const minuteAngle = computed(() => clockMinute.value * 6)
const hourAngle = computed(() => ((clockHour.value % 12) + clockMinute.value / 60) * 30)

const formatClockText = (h, m) => (m === 0 ? `${h}点整` : `${h}点半`)
const clockFreeText = computed(
  () =>
    `现在是：${formatClockText(clockHour.value, clockMinute.value)} (${String(clockHour.value).padStart(2, '0')}:${String(
      clockMinute.value,
    ).padStart(2, '0')})`,
)

function setClockMode(m) {
  clockMode.value = m
  if (m === 'quiz') generateClockQuiz()
}

function generateClockQuiz() {
  clockFeedback.text = ''
  clockFeedback.cls = ''
  clockHour.value = Math.floor(Math.random() * 12) + 1
  clockMinute.value = Math.random() > 0.5 ? 0 : 30
  const ans = formatClockText(clockHour.value, clockMinute.value)
  const opts = new Set([ans])
  while (opts.size < 4) {
    opts.add(formatClockText(Math.floor(Math.random() * 12) + 1, Math.random() > 0.5 ? 0 : 30))
  }
  clockOptions.value = Array.from(opts).sort(() => Math.random() - 0.5)
}

function answerClock(opt) {
  const ans = formatClockText(clockHour.value, clockMinute.value)
  if (opt === ans) {
    playCorrectSound()
    recordStat('math', true)
    speak(`答对啦，现在是${ans}`)
    clockFeedback.text = '🎉 答对啦！+2⭐'
    clockFeedback.cls = 'text-emerald-600'
    rewardStars(2, 'math')
    clearTimeout(clockNextTimer)
    clockNextTimer = setTimeout(generateClockQuiz, 850)
  } else {
    playWrongSound()
    recordStat('math', false)
    clockFeedback.text = '💡 再看看短针和长针哦'
    clockFeedback.cls = 'text-rose-500'
  }
}

function adjustFreeClock(addMins) {
  const total = clockHour.value * 60 + clockMinute.value + addMins
  clockHour.value = Math.floor(total / 60) % 12 || 12
  clockMinute.value = total % 60
  speak(`现在是${formatClockText(clockHour.value, clockMinute.value)}`)
}

// =========================================================================
// 3. 小步龙小店（收款凑钱 + 顾客找零 + 赚金币解锁新商品）
// =========================================================================
const SHOP_CUSTOMERS = [
  { emoji: '🐻', name: '小熊' },
  { emoji: '🐰', name: '小兔' },
  { emoji: '🐱', name: '小猫' },
  { emoji: '🦆', name: '小鸭' },
  { emoji: '🐼', name: '熊猫' },
  { emoji: '🦊', name: '小狐狸' },
]
const UNLOCKABLE_ITEMS = [
  { emoji: '🧁', name: '草莓蛋糕', priceJiao: 35, unlockCost: 8 },
  { emoji: '🎁', name: '惊喜盲盒', priceJiao: 45, unlockCost: 15 },
  { emoji: '🧸', name: '毛绒小熊', priceJiao: 60, unlockCost: 25 },
]
const SHOP_STORAGE_PREFIX = 'xiaobu_shop_progress_v1'
function shopStorageKey() {
  const cid = store.profile?.childId || 'default'
  return `${SHOP_STORAGE_PREFIX}::${cid}`
}
function loadShopProgress() {
  try {
    const key = shopStorageKey()
    let raw = localStorage.getItem(key)
    // 无损兼容旧版全局 key：仅在默认孩子档案首次读取时迁移
    if (!raw && (store.profile?.childId || 'default') === 'default') {
      raw = localStorage.getItem(SHOP_STORAGE_PREFIX)
    }
    const parsed = raw ? JSON.parse(raw) : null
    return {
      gold: Number(parsed?.gold) || 0,
      customers: Number(parsed?.customers) || 0,
      unlocked: Array.isArray(parsed?.unlocked) ? parsed.unlocked : [],
    }
  } catch {
    return { gold: 0, customers: 0, unlocked: [] }
  }
}
const initShop = loadShopProgress()
const shopMode = ref('pay') // pay | change
const shopGold = ref(initShop.gold)
const shopCustomers = ref(initShop.customers)
const unlockedNames = ref(initShop.unlocked)
const shopCustomer = ref({ ...SHOP_CUSTOMERS[0] })
const marketOrder = ref([{ ...MARKET_ITEMS[0] }])
const marketTotalJiao = computed(() => marketOrder.value.reduce((sum, it) => sum + it.priceJiao, 0))
const customerPaidJiao = ref(50)
const paidJiao = ref(0)
const coins = ref([])
const marketFeedback = reactive({ text: '', cls: '' })
let marketNextTimer = null

const shopCatalog = computed(() => [
  ...MARKET_ITEMS,
  ...UNLOCKABLE_ITEMS.filter((it) => unlockedNames.value.includes(it.name)),
])

function saveShopProgress() {
  const next = {
    gold: Math.max(0, Number(shopGold.value) || 0),
    customers: Math.max(0, Number(shopCustomers.value) || 0),
    unlocked: [...unlockedNames.value],
  }
  if (store.profile) {
    store.profile.shopProgress = next
    saveProfile()
  }
  try {
    localStorage.setItem(shopStorageKey(), JSON.stringify(next))
  } catch {
    // ignore storage errors
  }
}

watch(
  () => [store.profile?.childId, store.profile?.shopProgress?.gold, store.profile?.shopProgress?.customers],
  () => {
    const sp = store.profile?.shopProgress
    if (sp && typeof sp === 'object') {
      shopGold.value = Math.max(0, Number(sp.gold) || 0)
      shopCustomers.value = Math.max(0, Number(sp.customers) || 0)
      unlockedNames.value = Array.isArray(sp.unlocked) ? [...sp.unlocked] : []
    } else {
      const next = loadShopProgress()
      shopGold.value = next.gold
      shopCustomers.value = next.customers
      unlockedNames.value = next.unlocked
    }
  },
)

const formatJiao = (j) => {
  const y = Math.floor(j / 10)
  const r = j % 10
  return y && r ? `${y}元${r}角` : y ? `${y}元` : `${r}角`
}

function setShopMode(next) {
  shopMode.value = next
  nextMarketItem()
}

function unlockShopItem(item) {
  if (unlockedNames.value.includes(item.name)) return
  if (shopGold.value < item.unlockCost) {
    marketFeedback.text = `💡 解锁「${item.name}」还需要 ${item.unlockCost - shopGold.value} 金币`
    marketFeedback.cls = 'text-amber-700'
    return
  }
  shopGold.value -= item.unlockCost
  unlockedNames.value = [...unlockedNames.value, item.name]
  saveShopProgress()
  playCelebrateSound()
  marketFeedback.text = `🎉 解锁新商品：${item.emoji} ${item.name}！`
  marketFeedback.cls = 'text-emerald-600'
}

function speakShopOrder() {
  const names = marketOrder.value.map((it) => it.name).join('和')
  if (shopMode.value === 'change') {
    speak(`${shopCustomer.value.name}买了${names}，一共${formatJiao(marketTotalJiao.value)}，付了${formatJiao(customerPaidJiao.value)}，要找多少钱呢？`)
  } else {
    speak(`${shopCustomer.value.name}想买${names}，一共${formatJiao(marketTotalJiao.value)}`)
  }
}

function nextMarketItem() {
  shopCustomer.value = { ...SHOP_CUSTOMERS[Math.floor(Math.random() * SHOP_CUSTOMERS.length)] }
  const pool = shopCatalog.value
  const count = shopMode.value === 'pay' && shopCustomers.value >= 1 && Math.random() > 0.4 ? 2 : 1
  const picks = []
  for (let i = 0; i < count; i++) {
    picks.push({ ...pool[Math.floor(Math.random() * pool.length)] })
  }
  marketOrder.value = picks
  const total = picks.reduce((sum, it) => sum + it.priceJiao, 0)
  // 找零模式：顾客付一张更大的整钱（2元 / 5元 / 10元）
  const billChoices = [20, 50, 100].filter((b) => b > total)
  customerPaidJiao.value = billChoices.length ? billChoices[0] : Math.ceil((total + 10) / 10) * 10
  paidJiao.value = 0
  coins.value = []
  marketFeedback.text = ''
  marketFeedback.cls = ''
}

function addMoney(j) {
  playClickSfx()
  paidJiao.value += j
  coins.value.push(j)
}

function removeCoinAt(idx) {
  if (idx < 0 || idx >= coins.value.length) return
  playClickSfx()
  const [removed] = coins.value.splice(idx, 1)
  paidJiao.value = Math.max(0, paidJiao.value - removed)
}

function clearMoney() {
  paidJiao.value = 0
  coins.value = []
  marketFeedback.text = ''
}

function payMarket() {
  const target =
    shopMode.value === 'change'
      ? Math.max(0, customerPaidJiao.value - marketTotalJiao.value)
      : marketTotalJiao.value
  if (paidJiao.value === target) {
    const earnedGold = shopMode.value === 'change' ? 6 : marketOrder.value.length >= 2 ? 5 : 3
    shopGold.value += earnedGold
    shopCustomers.value += 1
    saveShopProgress()
    playCashRegisterSound()
    recordStat('math', true)
    const names = marketOrder.value.map((it) => it.name).join('和')
    speak(
      shopMode.value === 'change'
        ? `找零正好！应找${formatJiao(target)}`
        : `结账成功！${shopCustomer.value.name}开心地拿走了${names}`,
    )
    marketFeedback.text = `🎉 ${shopMode.value === 'change' ? '找零正好' : '结账成功'}！赚到 +${earnedGold} 金币、+2⭐`
    marketFeedback.cls = 'text-emerald-600'
    rewardStars(2, 'math')
    clearTimeout(marketNextTimer)
    marketNextTimer = setTimeout(nextMarketItem, 1100)
  } else {
    playWrongSound()
    recordStat('math', false)
    const diff = Math.abs(target - paidJiao.value)
    marketFeedback.text =
      paidJiao.value < target ? `💡 还差 ${formatJiao(diff)} 哦！` : `💡 多了 ${formatJiao(diff)}，点钱币退回吧！`
    marketFeedback.cls = 'text-rose-500'
  }
}

// =========================================================================
// 学期切换时重置全部数学子模块
// =========================================================================
function resetAll() {
  setupMathForTerm()
  generateClockQuiz()
  nextMarketItem()
}

watch(
  () => store.profile?.gradeTerm,
  () => resetAll(),
)

// =========================================================================
// 4. 60秒闪电口算冲刺
// =========================================================================
const sprintState = ref('idle') // idle | running | done
const sprintTime = ref(60)
const sprintScore = ref(0)
const sprintCombo = ref(0)
const sprintMaxCombo = ref(0)
const sprintReward = ref(0)
const sprintFeedback = ref('')
const sprintFeedbackCls = ref('')
const sprintQ = reactive({ prompt: '', answer: 0, options: [] })
const sprintBest = computed(() => store.profile?.counters?.mathSprintBest || 0)
let sprintTimer = null

function genSprintQuestion() {
  const caps = activeCapabilities.value?.math || ['add_sub_20']
  let a, b, ans, op
  if (caps.includes('div_table') && Math.random() < 0.35) {
    b = Math.floor(Math.random() * 8) + 2
    ans = Math.floor(Math.random() * 8) + 2
    a = b * ans
    op = '÷'
  } else if (caps.includes('mul_table') && Math.random() < 0.5) {
    a = Math.floor(Math.random() * 8) + 2
    b = Math.floor(Math.random() * 8) + 2
    ans = a * b
    op = '×'
  } else {
    const max = caps.includes('add_sub_100') || caps.includes('within_10000') ? 99 : 20
    if (Math.random() > 0.45) {
      a = Math.floor(Math.random() * (max - 2)) + 1
      b = Math.floor(Math.random() * (max - a)) + 1
      ans = a + b
      op = '+'
    } else {
      a = Math.floor(Math.random() * (max - 2)) + 3
      b = Math.floor(Math.random() * (a - 1)) + 1
      ans = a - b
      op = '-'
    }
  }
  const opts = new Set([ans])
  let guard = 0
  while (opts.size < 4 && guard++ < 40) {
    const delta = Math.floor(Math.random() * 11) - 5
    if (delta !== 0 && ans + delta >= 0) opts.add(ans + delta)
  }
  sprintQ.prompt = `${a} ${op} ${b} = ?`
  sprintQ.answer = ans
  sprintQ.options = [...opts].sort(() => Math.random() - 0.5)
}

function startSprint() {
  clearInterval(sprintTimer)
  sprintState.value = 'running'
  sprintTime.value = 60
  sprintScore.value = 0
  sprintCombo.value = 0
  sprintMaxCombo.value = 0
  sprintReward.value = 0
  sprintFeedback.value = ''
  genSprintQuestion()
  sprintTimer = setInterval(() => {
    sprintTime.value--
    if (sprintTime.value <= 0) {
      finishSprint()
    }
  }, 1000)
}

function answerSprint(opt) {
  if (sprintState.value !== 'running') return
  if (opt === sprintQ.answer) {
    sprintScore.value++
    sprintCombo.value++
    if (sprintCombo.value > sprintMaxCombo.value) sprintMaxCombo.value = sprintCombo.value
    playComboSound(sprintCombo.value)
    recordStat('math', true)
    sprintFeedback.value = '⚡ 漂亮！'
    sprintFeedbackCls.value = 'text-emerald-600'
    genSprintQuestion()
  } else {
    sprintCombo.value = 0
    playWrongSound()
    recordStat('math', false)
    sprintFeedback.value = `💡 正确答案是 ${sprintQ.answer}`
    sprintFeedbackCls.value = 'text-rose-500'
    genSprintQuestion()
  }
}

function finishSprint() {
  clearInterval(sprintTimer)
  sprintState.value = 'done'
  const stars = Math.min(8, Math.max(sprintScore.value > 0 ? 1 : 0, Math.floor(sprintScore.value / 2)))
  sprintReward.value = stars
  if (stars > 0) rewardStars(stars, 'math')
  if (store.profile) {
    if (!store.profile.counters) store.profile.counters = {}
    if (sprintScore.value > (store.profile.counters.mathSprintBest || 0)) {
      store.profile.counters.mathSprintBest = sprintScore.value
      saveProfile()
    }
  }
  if (sprintScore.value >= 10) {
    playCelebrateSound()
    launchConfetti()
  }
}

onMounted(() => {
  resetAll()
})

onBeforeUnmount(() => {
  clearTimeout(mathNextTimer)
  clearInterval(sprintTimer)
})
</script>
