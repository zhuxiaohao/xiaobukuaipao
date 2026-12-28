<template>
  <section class="space-y-4">
    <div class="bg-white border-2 border-amber-200 rounded-2xl p-1.5 shadow-2xs">
      <ScrollPillBar
        :active-key="ui.sub.vault"
        fade-from-class="from-white"
        track-class="flex gap-1"
      >
        <button
          :data-pill-active="ui.sub.vault === 'monsters' ? 'true' : undefined"
          class="flex-auto shrink-0 tablet-touch-btn min-h-[44px] px-3 py-2 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap transition"
          :class="ui.sub.vault === 'monsters' ? 'bg-amber-500 text-white shadow-sm' : 'text-amber-800 hover:bg-amber-50'"
          @click="switchSubTab('vault', 'monsters')"
        >
          👾 错题怪兽
        </button>
        <button
          :data-pill-active="ui.sub.vault === 'shop' ? 'true' : undefined"
          class="flex-auto shrink-0 tablet-touch-btn min-h-[44px] px-3 py-2 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap transition"
          :class="ui.sub.vault === 'shop' ? 'bg-amber-500 text-white shadow-sm' : 'text-amber-800 hover:bg-amber-50'"
          @click="switchSubTab('vault', 'shop')"
        >
          🎁 心愿屋
        </button>
        <button
          :data-pill-active="ui.sub.vault === 'petdecor' ? 'true' : undefined"
          class="flex-auto shrink-0 tablet-touch-btn min-h-[44px] px-3 py-2 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap transition"
          :class="ui.sub.vault === 'petdecor' ? 'bg-amber-500 text-white shadow-sm' : 'text-amber-800 hover:bg-amber-50'"
          @click="switchSubTab('vault', 'petdecor')"
        >
          🏡 装扮
        </button>
        <button
          :data-pill-active="ui.sub.vault === 'ledger' ? 'true' : undefined"
          class="flex-auto shrink-0 tablet-touch-btn min-h-[44px] px-3 py-2 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap transition"
          :class="ui.sub.vault === 'ledger' ? 'bg-amber-500 text-white shadow-sm' : 'text-amber-800 hover:bg-amber-50'"
          @click="switchSubTab('vault', 'ledger')"
        >
          📜 星星账本
        </button>
        <button
          :data-pill-active="ui.sub.vault === 'focus' ? 'true' : undefined"
          class="flex-auto shrink-0 tablet-touch-btn min-h-[44px] px-3 py-2 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap transition"
          :class="ui.sub.vault === 'focus' ? 'bg-amber-500 text-white shadow-sm' : 'text-amber-800 hover:bg-amber-50'"
          @click="switchSubTab('vault', 'focus')"
        >
          ⏱️ 专注
        </button>
      </ScrollPillBar>
    </div>

    <!-- ==================== 错题怪兽 ==================== -->
    <div v-show="ui.sub.vault === 'monsters'" class="space-y-3">
      <div class="bg-red-50 border-2 border-red-200 rounded-2xl p-3.5 flex items-center justify-between">
        <div>
          <h3 class="font-extrabold text-red-800">消灭错题怪兽，赢双倍星星！</h3>
          <p class="text-xs text-red-600 mt-0.5">每重新答对一道错题，奖励 +4⭐</p>
        </div>
        <span class="text-3xl">⚔️</span>
      </div>

      <div v-if="!allWrongQuestions.length" class="col-span-full bg-white border-2 border-dashed border-emerald-200 rounded-3xl p-8 text-center">
        <div class="text-5xl mb-2">🛡️</div>
        <div class="font-extrabold text-emerald-700">太棒了！目前没有错题怪兽！</div>
      </div>

      <template v-else>
        <!-- 学期与学科双筛选条 -->
        <div class="bg-white border-2 border-red-100 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap gap-1.5">
            <button
              type="button"
              class="btn-bounce tablet-touch-btn min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition"
              :class="wrongTermFilter === 'current' ? 'bg-red-500 text-white border-red-500' : 'bg-red-50 text-red-700 border-red-100'"
              @click="wrongTermFilter = 'current'; autoFallbackAll = false"
            >
              本学期（{{ currentTermShort }}）
            </button>
            <button
              type="button"
              class="btn-bounce tablet-touch-btn min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition"
              :class="wrongTermFilter === 'all' ? 'bg-red-500 text-white border-red-500' : 'bg-red-50 text-red-700 border-red-100'"
              @click="wrongTermFilter = 'all'; autoFallbackAll = false"
            >
              全部学期（{{ allWrongQuestions.length }}）
            </button>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="sf in WRONG_SUBJECT_FILTERS"
              :key="sf.id"
              type="button"
              class="btn-bounce tablet-touch-btn min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-extrabold border transition"
              :class="wrongSubjectFilter === sf.id ? 'bg-amber-500 text-white border-amber-500' : 'bg-stone-50 text-stone-600 border-stone-200'"
              @click="wrongSubjectFilter = sf.id"
            >
              {{ sf.label }} ({{ wrongSubjectCounts[sf.id] || 0 }})
            </button>
          </div>
        </div>

        <div v-if="autoFallbackAll" class="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
          💡 本学期（{{ currentTermShort }}）暂无错题，已自动展示历史学期的 {{ allWrongQuestions.length }} 道错题。
        </div>

        <div v-if="!wrongQuestions.length" class="bg-white border-2 border-dashed border-stone-200 rounded-3xl p-6 text-center text-sm font-bold text-stone-400">
          当前筛选条件下暂无错题怪兽～
        </div>

        <div v-else class="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
          <div
            v-for="q in wrongQuestions"
            :key="q.id"
            class="bg-white border-2 border-red-100 rounded-2xl p-4 flex items-center justify-between shadow-sm"
          >
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-xs font-bold bg-red-50 text-red-600 px-2 py-0.5 rounded-lg">{{ q.type }}</span>
                <span class="text-[11px] font-bold bg-stone-100 text-stone-500 px-2 py-0.5 rounded-lg">{{ wrongBadgeLabel(q) }}</span>
              </div>
              <div class="font-extrabold text-stone-800 text-sm sm:text-base mt-1 break-words">{{ q.prompt }}</div>
            </div>
            <div class="flex flex-wrap justify-end shrink-0 flex-col sm:flex-row gap-1.5 ml-2">
              <button
                class="btn-bounce bg-sky-100 text-sky-700 font-extrabold text-xs px-3 py-2.5 rounded-xl border-2 border-sky-200"
                @click="openRetell(q)"
              >
                🗣️ 讲思路
              </button>
              <button
                class="btn-bounce bg-red-500 text-white font-extrabold text-xs px-3.5 py-2.5 rounded-xl shadow-sm"
                @click="fighting = q"
              >
                ⚔️ 消灭 (+4⭐)
              </button>
            </div>
          </div>
        </div>
      </template>
    </div>

    <!-- ==================== 宠物小屋装扮与零食店 ==================== -->
    <div v-show="ui.sub.vault === 'petdecor'" class="space-y-4">
      <div class="bg-gradient-to-r from-emerald-50 to-amber-50 border-2 border-emerald-200 rounded-2xl p-4 flex items-center justify-between">
        <div>
          <div class="text-xs font-bold text-emerald-700">当前可用星星</div>
          <div class="text-2xl font-extrabold text-amber-600 mt-0.5">⭐ {{ store.profile?.stars || 0 }}</div>
        </div>
        <div class="text-xs font-extrabold text-stone-600 text-right">
          <div>{{ petState.speciesEmoji }} {{ petState.speciesName }}</div>
          <div class="text-[11px] text-emerald-600">小屋：{{ petState.roomThemeConfig?.name }}</div>
        </div>
      </div>

      <!-- 6 套小屋主题 -->
      <div class="space-y-2">
        <h4 class="font-extrabold text-stone-700 text-sm">🏡 宠物小屋主题</h4>
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          <button
            v-for="th in PET_ROOM_THEMES"
            :key="th.id"
            type="button"
            class="btn-bounce tablet-touch-btn rounded-2xl border-2 p-3 text-center space-y-1 transition"
            :class="petState.roomTheme === th.id ? 'border-emerald-500 ring-2 ring-emerald-200 ' + th.bgCls : th.bgCls"
            @click="onThemeAction(th)"
          >
            <div class="text-3xl">{{ th.emoji }}</div>
            <div class="text-xs font-extrabold text-stone-800">{{ th.name }}</div>
            <div class="text-[11px] font-bold" :class="petState.roomTheme === th.id ? 'text-emerald-700' : petState.unlockedDecor?.includes(th.id) ? 'text-sky-700' : 'text-amber-700'">
              {{ petState.roomTheme === th.id ? '使用中' : petState.unlockedDecor?.includes(th.id) ? '切换' : `⭐ ${th.cost}` }}
            </div>
          </button>
        </div>
      </div>

      <!-- 8 件宠物配饰 -->
      <div class="space-y-2">
        <h4 class="font-extrabold text-stone-700 text-sm">🎩 宠物可爱配饰（点击佩戴/取下）</h4>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <button
            v-for="acc in PET_ACCESSORIES"
            :key="acc.id"
            type="button"
            class="btn-bounce tablet-touch-btn rounded-2xl border-2 p-3 text-center space-y-1 bg-white transition"
            :class="petState.accessories?.[petState.activeSpecies] === acc.id ? 'border-amber-400 bg-amber-50' : 'border-stone-200 hover:border-amber-200'"
            @click="onAccessoryAction(acc)"
          >
            <div class="text-2xl">{{ acc.emoji }}</div>
            <div class="text-xs font-extrabold text-stone-800">{{ acc.name }}</div>
            <div class="text-[11px] font-bold" :class="petState.accessories?.[petState.activeSpecies] === acc.id ? 'text-emerald-700' : petState.unlockedAccessories?.includes(acc.id) ? 'text-sky-700' : 'text-amber-700'">
              {{ petState.accessories?.[petState.activeSpecies] === acc.id ? '佩戴中' : petState.unlockedAccessories?.includes(acc.id) ? '佩戴' : `⭐ ${acc.cost}` }}
            </div>
          </button>
        </div>
      </div>

      <!-- 5 种可兑换营养零食 -->
      <div class="space-y-2">
        <h4 class="font-extrabold text-stone-700 text-sm">🍓 营养零食店</h4>
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          <button
            v-for="f in shopFoods"
            :key="f.code"
            type="button"
            class="btn-bounce tablet-touch-btn rounded-2xl border-2 border-amber-200 bg-white p-3 text-center space-y-1 hover:bg-amber-50 transition"
            @click="onBuyFood(f)"
          >
            <div class="text-2xl">{{ f.emoji }}</div>
            <div class="text-xs font-extrabold text-stone-800">{{ f.name }}</div>
            <div class="text-[10px] font-bold text-stone-400">+{{ f.exp }} EXP · 背包×{{ petState.inventory?.[f.code] || 0 }}</div>
            <div class="text-[11px] font-extrabold text-amber-700">⭐ {{ f.cost }} 兑换</div>
          </button>
        </div>
      </div>
    </div>

    <!-- ==================== 积分商城 ==================== -->
    <div v-show="ui.sub.vault === 'shop'" class="space-y-4">
      <div class="bg-gradient-to-r from-amber-100 to-yellow-100 border-2 border-amber-300 rounded-2xl p-4 flex items-center justify-between">
        <div>
          <div class="text-xs font-bold text-amber-700">当前可用星星</div>
          <div class="text-3xl font-extrabold text-amber-600 flex items-center gap-1 mt-0.5">
            <span>⭐</span> <span>{{ store.profile?.stars || 0 }}</span>
          </div>
        </div>
        <div class="text-4xl">🏪</div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div
          v-for="item in shopItems"
          :key="item.id"
          class="bg-white border-2 border-amber-200 rounded-3xl p-4 flex items-center justify-between shadow-sm"
        >
          <div class="flex items-center gap-3">
            <span class="text-4xl">{{ item.emoji || '🎁' }}</span>
            <div>
              <div class="font-extrabold text-stone-800">{{ item.name }}</div>
              <div class="text-sm font-extrabold text-amber-600 mt-0.5">⭐ {{ item.cost }} 颗星</div>
            </div>
          </div>
          <button
            class="btn-bounce px-4 py-2.5 rounded-2xl font-extrabold text-sm"
            :class="(store.profile?.stars || 0) >= item.cost ? 'bg-amber-500 text-white shadow-sm' : 'bg-stone-100 text-stone-400'"
            @click="redeemShopItem(item)"
          >
            兑换
          </button>
        </div>
      </div>

      <div class="bg-white border-2 border-stone-200 rounded-2xl p-4">
        <h3 class="font-extrabold text-stone-700 text-sm mb-2">📜 最近兑换记录</h3>
        <div v-if="redeemHistory.length" class="space-y-1.5 text-sm text-stone-600">
          <div
            v-for="h in redeemHistory"
            :key="h.id || h.time + h.name"
            class="flex items-center justify-between gap-2 bg-stone-50 border border-stone-100 rounded-xl px-3 py-2"
          >
            <div class="min-w-0">
              <div class="text-sm font-bold text-stone-700 truncate">🎁 {{ h.name }}</div>
              <div class="text-[11px] text-stone-400">{{ h.time }} (-{{ h.cost }}⭐)</div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <span
                class="text-[10px] font-extrabold px-2 py-0.5 rounded-full"
                :class="
                  h.status === 'pending'
                    ? 'bg-amber-100 text-amber-800'
                    : h.status === 'rejected'
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-emerald-100 text-emerald-700'
                "
              >
                {{ h.status === 'pending' ? '待家长确认' : h.status === 'rejected' ? '已退回' : '已完成' }}
              </span>
              <button
                v-if="h.status === 'pending'"
                type="button"
                class="text-[10px] font-bold text-rose-600 bg-white border border-rose-200 px-2 py-0.5 rounded-lg touch-hit-expand"
                @click="onCancelRedeem(h.id)"
              >
                取消
              </button>
            </div>
          </div>
        </div>
        <div v-else class="text-stone-400 text-xs">还没有兑换记录，快去攒星星吧！</div>
      </div>
    </div>

    <!-- ==================== 积分流水账本 ==================== -->
    <div v-show="ui.sub.vault === 'ledger'" class="space-y-3">
      <div class="bg-amber-50 border-2 border-amber-200 rounded-2xl p-4 flex items-center justify-between">
        <div>
          <div class="text-xs font-bold text-amber-700">当前星星余额</div>
          <div class="text-3xl font-extrabold text-amber-600 mt-0.5">⭐ {{ store.profile?.stars ?? 0 }}</div>
        </div>
        <div class="text-right text-[11px] font-bold text-stone-500">
          <div>共 {{ starLedger.length }} 笔记录</div>
          <div class="mt-0.5">只增不改 · 可追溯</div>
        </div>
      </div>

      <div v-if="!starLedger.length" class="bg-white border-2 border-dashed border-stone-200 rounded-3xl p-8 text-center text-sm font-bold text-stone-400">
        还没有星星流水记录
      </div>
      <div v-else class="bg-white border-2 border-stone-200 rounded-3xl divide-y divide-stone-100 overflow-hidden">
        <div v-for="l in starLedger" :key="l.id" class="px-4 py-3 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="text-sm font-extrabold text-stone-800 truncate">{{ l.reason }}</div>
            <div class="text-[11px] font-bold text-stone-400 mt-0.5">
              {{ String(l.time || '').slice(0, 16).replace('T', ' ') }} · 余额 ⭐{{ l.balanceAfter }}
            </div>
          </div>
          <span
            class="shrink-0 font-extrabold text-sm px-2.5 py-1 rounded-full"
            :class="l.delta >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'"
          >
            {{ l.delta >= 0 ? `+${l.delta}` : l.delta }}⭐
          </span>
        </div>
      </div>
    </div>

    <!-- ==================== 专注时刻 ==================== -->
    <FocusModule v-if="ui.sub.vault === 'focus'" />

    <!-- 讲题录音弹窗：孩子口头讲思路，家长后台可回放 -->
    <Transition name="xb-modal">
    <div
      v-if="retelling"
      role="dialog"
      aria-modal="true"
      aria-label="讲讲这道题"
      class="fixed inset-0 bg-black/50 backdrop-blur-xs z-[70] flex items-center justify-center p-3 sm:p-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
      @click.self="closeRetell"
    >
      <div class="xb-modal-panel bg-white rounded-3xl max-w-sm w-full max-h-[90dvh] overflow-y-auto p-4 sm:p-6 text-center shadow-xl border-2 border-sky-200 space-y-4">
        <div class="text-5xl">🗣️</div>
        <h3 class="text-xl font-extrabold text-stone-800">讲讲这道题</h3>
        <div class="bg-sky-50 border border-sky-100 rounded-2xl p-3 text-left">
          <div class="text-xs font-bold text-sky-600">{{ retelling.type }}</div>
          <div class="text-sm font-extrabold text-stone-800 mt-1 break-words">{{ retelling.prompt }}</div>
          <div class="text-xs text-stone-500 mt-1">正确答案：{{ retelling.answer }}</div>
        </div>
        <p class="text-xs text-stone-500">先自己想一想，再对着平板说出你的思路</p>

        <div class="flex flex-wrap justify-center gap-2">
          <button
            class="btn-bounce font-extrabold px-4 py-2.5 rounded-2xl text-sm border-2"
            :class="retellRecording ? 'animate-pulse bg-rose-500 text-white border-rose-500' : 'bg-rose-50 text-rose-700 border-rose-300'"
            @click="toggleRetellRecord"
          >
            {{ retellRecording ? '⏹️ 停止录音' : '🎙️ 开始录音' }}
          </button>
          <button
            v-if="retellUrl"
            class="btn-bounce bg-sky-50 text-sky-700 border-2 border-sky-300 font-extrabold px-4 py-2.5 rounded-2xl text-sm"
            @click="playRetell"
          >
            ▶️ 听我讲的
          </button>
        </div>
        <div v-if="retellSeconds" class="text-xs font-bold text-stone-400">已录 {{ retellSeconds }} 秒</div>

        <div class="flex flex-wrap justify-center gap-2">
          <button
            v-if="retellUrl"
            class="btn-bounce bg-teal-500 text-white font-extrabold px-5 py-2.5 rounded-2xl text-sm disabled:opacity-60"
            :disabled="savingRetell"
            @click="saveRetell"
          >
            {{ savingRetell ? '保存中…' : '✅ 保存 (+3⭐)' }}
          </button>
          <button
            class="btn-bounce bg-stone-200 text-stone-700 font-extrabold px-5 py-2.5 rounded-2xl text-sm"
            @click="closeRetell"
          >
            关闭
          </button>
        </div>
      </div>
    </div>
    </Transition>

    <!-- 战斗弹窗（选择正确选项消灭错题怪兽） -->
    <Transition name="xb-modal">
    <div
      v-if="fighting"
      role="dialog"
      aria-modal="true"
      aria-label="消灭错题怪兽"
      class="fixed inset-0 bg-black/50 backdrop-blur-xs z-[70] flex items-center justify-center p-3 sm:p-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
      @click.self="closeFighting"
    >
      <div class="xb-modal-panel bg-white rounded-3xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-4 sm:p-6 text-center shadow-xl border-2 border-amber-200 space-y-4">
        <div class="text-5xl">👾</div>
        <h3 class="text-xl font-extrabold text-stone-800">消灭错题怪兽！</h3>
        <div class="text-lg font-extrabold text-stone-800 mb-1 break-words">{{ fighting.prompt }}</div>

        <WrongVisualPreview v-if="fighting.visual" :visual="fighting.visual" />

        <button
          v-if="fighting.audioKey || fighting.audioText"
          type="button"
          class="btn-bounce tablet-touch-btn min-h-[44px] px-4 py-2 rounded-2xl bg-sky-50 text-sky-700 border-2 border-sky-200 text-xs sm:text-sm font-extrabold"
          @click="playFightingAudio"
        >
          🔊 再听一遍
        </button>

        <!-- 图形/连线/历史遗留无图或无选项错题：兜底自查解析模式，彻底杜绝盲猜 -->
        <template v-if="fighting.reviewMode === 'self_check' || isMissingRequiredVisual(fighting) || !fighting.options || fighting.options.length < 2">
          <div class="bg-amber-50 border-2 border-amber-200 rounded-2xl p-3.5 text-left space-y-1.5">
            <div v-if="isMissingRequiredVisual(fighting)" class="text-xs font-extrabold text-amber-900 bg-amber-100/80 rounded-xl px-2.5 py-1.5">
              🖼️ 这道历史错题的原配图未保存，查看解析确认学会即可直接消灭怪兽！
            </div>
            <div class="text-xs font-extrabold text-amber-800">正确答案：{{ fighting.answer }}</div>
            <div v-if="fighting.explanation" class="text-xs font-bold text-stone-600 leading-relaxed whitespace-pre-line">
              💡 {{ fighting.explanation }}
            </div>
          </div>
          <button
            class="btn-bounce w-full bg-emerald-500 text-white font-extrabold py-3 rounded-2xl text-sm shadow-sm"
            @click="resolveMonster(fighting.answer)"
          >
            ✅ 我学会啦（消灭怪兽 +4⭐）
          </button>
        </template>

        <div v-else class="grid grid-cols-2 gap-2.5">
          <button
            v-for="(o, i) in fighting.options"
            :key="i"
            class="btn-bounce bg-amber-50 border-2 border-amber-200 rounded-xl py-3 font-extrabold text-stone-800 break-all"
            @click="resolveMonster(o)"
          >
            {{ o }}
          </button>
        </div>
        <button class="btn-bounce font-extrabold px-5 py-2.5 rounded-2xl text-sm bg-stone-200 text-stone-700" @click="closeFighting">
          先撤退
        </button>
      </div>
    </div>
    </Transition>
  </section>
</template>

<script setup>
import { ref, computed, watch, onDeactivated, onBeforeUnmount } from 'vue'
import { store, activeTerm, petState, saveProfile, rewardStars, redeemStarItem, rejectRedeem, noteMonsterDefeated, buyPetFood, buyOrEquipRoomTheme, buyOrEquipAccessory } from '../store/app.js'
import { TERM_SHORT_LABELS } from '../../../shared/term-meta.mjs'
import { PET_FOOD_DEFS, PET_ROOM_THEMES, PET_ACCESSORIES } from '../utils/petEngine.js'
import { ui, switchSubTab, showModal, showToast, launchConfetti } from '../store/ui.js'
import { defineResilientAsyncTab } from '../utils/asyncTab.js'
import { isMissingRequiredVisual } from '../utils/wrongQuestionUtils.js'

const shopFoods = PET_FOOD_DEFS.filter((f) => f.cost > 0)
function onThemeAction(th) {
  const res = buyOrEquipRoomTheme(th.id)
  if (!res.ok) showToast(res.reason)
}
function onAccessoryAction(acc) {
  const res = buyOrEquipAccessory(acc.id)
  if (!res.ok) showToast(res.reason)
}
function onBuyFood(f) {
  const res = buyPetFood(f.code)
  if (!res.ok) showToast(res.reason)
}
import { speak, stopSpeaking, playCelebrateSound, playWrongSound } from '../utils/audio.js'
import { saveRecording } from '../utils/recordingStore.js'
import { useDialogA11y } from '../composables/useDialogA11y.js'
import ScrollPillBar from './common/ScrollPillBar.vue'

const FocusModule = defineResilientAsyncTab(() => import('./FocusModule.vue'))
const WrongVisualPreview = defineResilientAsyncTab(() => import('./math-paper/WrongVisualPreview.vue'))

const fighting = ref(null)
function closeFighting() {
  stopSpeaking()
  fighting.value = null
}
function playFightingAudio() {
  if (!fighting.value) return
  speak(fighting.value.audioText || fighting.value.answer || '', fighting.value.audioLang || 'zh-CN', 0.85, fighting.value.audioKey)
}
useDialogA11y(computed(() => Boolean(fighting.value)), closeFighting)
const WRONG_SUBJECT_FILTERS = [
  { id: 'all', label: '全科' },
  { id: 'math', label: '数学' },
  { id: 'chinese', label: '语文' },
  { id: 'english', label: '英语' },
]
const wrongTermFilter = ref('current')
const wrongSubjectFilter = ref('all')
const autoFallbackAll = ref(false)
const currentTermShort = computed(() => TERM_SHORT_LABELS[activeTerm.value] || activeTerm.value || '本学期')
const allWrongQuestions = computed(() => store.profile?.wrongQuestions || [])
const currentTermWrongs = computed(() => allWrongQuestions.value.filter((q) => q.termId === activeTerm.value))
const wrongTermScoped = computed(() => (wrongTermFilter.value === 'current' ? currentTermWrongs.value : allWrongQuestions.value))
const wrongSubjectCounts = computed(() => {
  const counts = { all: wrongTermScoped.value.length, math: 0, chinese: 0, english: 0 }
  for (const q of wrongTermScoped.value) {
    const s = q.subject === 'math' ? 'math' : q.subject === 'english' ? 'english' : 'chinese'
    counts[s]++
  }
  return counts
})
const wrongQuestions = computed(() =>
  wrongTermScoped.value.filter((q) => {
    if (wrongSubjectFilter.value === 'all') return true
    const s = q.subject === 'math' ? 'math' : q.subject === 'english' ? 'english' : 'chinese'
    return s === wrongSubjectFilter.value
  }),
)
function wrongBadgeLabel(q) {
  const termShort = q.termId ? (TERM_SHORT_LABELS[q.termId] || q.termId) : '历史'
  const subj = q.subject === 'math' ? '数学' : q.subject === 'english' ? '英语' : '语文'
  return `${termShort} · ${subj}`
}
function syncWrongFilterForTerm() {
  if (allWrongQuestions.value.length > 0 && currentTermWrongs.value.length === 0) {
    wrongTermFilter.value = 'all'
    autoFallbackAll.value = true
  } else {
    autoFallbackAll.value = false
  }
}
watch(activeTerm, () => {
  wrongTermFilter.value = 'current'
  wrongSubjectFilter.value = 'all'
  syncWrongFilterForTerm()
}, { immediate: true })
const shopItems = computed(() => store.profile?.shopItems || [])
const redeemHistory = computed(() => store.profile?.redeemHistory || [])
const starLedger = computed(() => store.profile?.starLedger || [])

// ---- 讲题录音 ----
const retelling = ref(null)
useDialogA11y(computed(() => Boolean(retelling.value)), closeRetell)
const retellRecording = ref(false)
const savingRetell = ref(false)
const retellUrl = ref('')
const retellSeconds = ref(0)
let retellRec = null
let retellStream = null
let retellChunks = []
let retellTimer = null
let retellBlob = null
let retellAudio = null

function pickSupportedAudioMimeType() {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return ''
  const candidates = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm']
  return candidates.find((m) => MediaRecorder.isTypeSupported(m)) || ''
}

function stopRetellPlayback() {
  if (retellAudio) {
    try { retellAudio.pause(); retellAudio.currentTime = 0 } catch {}
    retellAudio = null
  }
}

function openRetell(q) {
  stopRetellPlayback()
  if (retellUrl.value) URL.revokeObjectURL(retellUrl.value)
  stopRetellStream(true)
  clearInterval(retellTimer)
  retelling.value = q
  retellRecording.value = false
  retellUrl.value = ''
  retellBlob = null
  retellSeconds.value = 0
}

function closeRetell() {
  stopRetellPlayback()
  stopRetellStream(true)
  clearInterval(retellTimer)
  if (retellUrl.value) URL.revokeObjectURL(retellUrl.value)
  retellUrl.value = ''
  retelling.value = null
  retellRecording.value = false
  retellBlob = null
}

function stopRetellStream(discard = false) {
  if (discard && retellRec) {
    retellRec.ondataavailable = null
    retellRec.onstop = null
    retellChunks = []
  }
  try {
    if (retellRec && retellRec.state === 'recording') retellRec.stop()
  } catch {}
  if (retellStream) retellStream.getTracks().forEach((t) => t.stop())
  retellStream = null
  retellRecording.value = false
}

async function toggleRetellRecord() {
  stopRetellPlayback()
  if (retellRecording.value) {
    stopRetellStream(false)
    return
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    showToast('当前浏览器不支持录音，请在 HTTPS 或安卓端使用')
    return
  }
  try {
    retellStream = await navigator.mediaDevices.getUserMedia({ audio: true })
    retellChunks = []
    retellBlob = null
    retellSeconds.value = 0
    const preferredMime = pickSupportedAudioMimeType()
    retellRec = preferredMime ? new MediaRecorder(retellStream, { mimeType: preferredMime }) : new MediaRecorder(retellStream)
    retellRec.ondataavailable = (e) => {
      if (e.data.size > 0) retellChunks.push(e.data)
    }
    retellRec.onstop = () => {
      if (retellUrl.value) URL.revokeObjectURL(retellUrl.value)
      const mime = retellChunks[0]?.type || retellRec?.mimeType || 'audio/webm'
      retellBlob = new Blob(retellChunks, { type: mime })
      retellUrl.value = URL.createObjectURL(retellBlob)
      retellRecording.value = false
      clearInterval(retellTimer)
      showToast('🎙️ 录好啦，点“听我讲的”检查一下')
    }
    retellRec.start()
    retellRecording.value = true
    clearInterval(retellTimer)
    retellTimer = setInterval(() => { retellSeconds.value++ }, 1000)
  } catch {
    stopRetellStream()
    clearInterval(retellTimer)
    showToast('未获取到麦克风权限，请在浏览器设置中允许')
  }
}

function playRetell() {
  if (!retellUrl.value) return
  stopSpeaking()
  stopRetellPlayback()
  const audio = new Audio(retellUrl.value)
  retellAudio = audio
  audio.onended = () => { if (retellAudio === audio) retellAudio = null }
  audio.onerror = () => { if (retellAudio === audio) retellAudio = null }
  audio.play().catch(() => {
    if (retellAudio === audio) retellAudio = null
    showToast('播放失败，请再试一次')
  })
}

async function saveRetell() {
  if (savingRetell.value || !retellBlob || !retelling.value) return
  savingRetell.value = true
  try {
    const q = retelling.value
    const meta = await saveRecording(
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        childId: store.profile?.childId || 'default',
        wrongId: q.id,
        prompt: q.prompt,
        answer: q.answer,
        subject: q.subject || '',
        seconds: retellSeconds.value,
      },
      retellBlob,
    )
    if (!Array.isArray(store.profile.retellRecords)) store.profile.retellRecords = []
    store.profile.retellRecords.unshift(meta)
    store.profile.retellRecords = store.profile.retellRecords.slice(0, 100)
    const granted = rewardStars(3, q.subject || null, {
      refKey: `retell:${q.id}`,
      reason: '错题讲题录音',
    })
    if (!granted) saveProfile()
    closeRetell()
    playCelebrateSound()
    showToast(
      granted === true
        ? '🎉 讲题录音已保存，+3⭐ 爸爸妈妈可以在家长后台听到'
        : '🎉 讲题录音已保存，爸爸妈妈可以在家长后台听到（本题讲题奖励已领过）',
    )
  } catch (e) {
    showToast('录音保存失败：' + (e?.message || '请检查浏览器存储设置'))
  } finally {
    savingRetell.value = false
  }
}

onDeactivated(() => {
  stopRetellPlayback()
  stopRetellStream(true)
  clearInterval(retellTimer)
})

onBeforeUnmount(() => {
  stopRetellPlayback()
  stopRetellStream(true)
  clearInterval(retellTimer)
  if (retellUrl.value) URL.revokeObjectURL(retellUrl.value)
})

function resolveMonster(sel) {
  const q = fighting.value
  if (!q) return
  const list = store.profile.wrongQuestions
  const idx = list.findIndex((i) => i.id === q.id)
  if (idx === -1) {
    fighting.value = null
    return
  }
  if (sel === q.answer) {
    fighting.value = null
    playCelebrateSound()
    launchConfetti()
    list.splice(idx, 1)
    rewardStars(4)
    noteMonsterDefeated()
    showToast('⚔️ 怪兽被消灭啦！+4⭐')
  } else {
    playWrongSound()
    showToast('💡 还没打中哦，再想想！')
  }
}

function redeemShopItem(item) {
  const p = store.profile
  if (p.stars < item.cost) {
    playWrongSound()
    showToast(`还差 ${item.cost - p.stars} 颗星哦`)
    return
  }
  showModal({
    emoji: item.emoji || '🎁',
    title: '确认兑换奖励？',
    bodyParts: [
      { text: '确定花 ' },
      { text: `${item.cost} ⭐`, bold: true },
      { text: ' 兑换“' },
      { text: String(item.name || ''), bold: true },
      { text: '”吗？' },
    ],
    buttons: [
      { text: '取消', cls: 'bg-stone-200 text-stone-700' },
      {
        text: '确定兑换',
        cls: 'bg-amber-500 text-white',
        onClick: () => {
          const res = redeemStarItem(item)
          if (!res.ok) {
            playWrongSound()
            showToast(res.reason || '兑换失败')
            return
          }
          playCelebrateSound()
          launchConfetti()
          showToast('🎉 已提交兑换申请！请找爸爸妈妈确认兑现吧！')
        },
      },
    ],
  })
}

function onCancelRedeem(id) {
  if (rejectRedeem(id, '取消兑换退星')) {
    showToast('已取消申请，星星已退回')
  }
}
</script>
