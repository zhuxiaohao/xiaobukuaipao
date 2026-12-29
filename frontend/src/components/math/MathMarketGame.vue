<template>
  <div class="space-y-4">
    <!-- 模式切换 + 解锁货架 -->
    <div class="bg-white border-2 border-emerald-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="btn-bounce px-3.5 py-1.5 rounded-xl text-xs font-extrabold border-2 touch-hit-expand"
          :class="shopMode === 'pay' ? 'bg-emerald-500 text-white border-emerald-500' : 'bg-white text-emerald-700 border-emerald-200'"
          @click="setShopMode('pay')"
        >
          💰 收款凑钱
        </button>
        <button
          type="button"
          class="btn-bounce px-3.5 py-1.5 rounded-xl text-xs font-extrabold border-2 touch-hit-expand"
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
          class="btn-bounce px-2.5 py-1 rounded-xl text-[11px] font-extrabold border-2 touch-hit-expand"
          :class="
            unlockedNames.includes(item.name)
              ? 'bg-amber-50 border-amber-300 text-amber-800 cursor-default'
              : shopGold >= item.unlockCost
                ? 'bg-emerald-100 border-emerald-400 text-emerald-900 animate-pulse'
                : 'bg-stone-50 border-stone-200 text-stone-500'
          "
          @click="unlockShopItem(item)"
        >
          {{ item.emoji }} {{ item.name }}
          <span v-if="unlockedNames.includes(item.name)">✓</span>
          <span v-else>({{ item.unlockCost }}🪙)</span>
        </button>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
      <div class="tablet-compact-card bg-white border-4 border-emerald-200 rounded-3xl p-5 shadow-sm space-y-4">
        <div class="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-2xl px-3.5 py-2">
          <div class="flex items-center gap-2">
            <span class="text-xl">🏪</span>
            <div class="text-left leading-tight">
              <div class="text-xs font-extrabold text-emerald-900">
                小步龙小店
                <span v-if="shopGold >= 20" class="ml-1 inline-block bg-amber-200 text-amber-900 text-[11px] px-1.5 py-0.5 rounded-full">⭐ 金星店长</span>
              </div>
              <div class="text-[11px] font-bold text-emerald-700">已接待 {{ shopCustomers }} 位客人</div>
            </div>
          </div>
          <div class="flex items-center gap-1 bg-amber-100 border border-amber-300 text-amber-800 px-3 py-1 rounded-full text-sm font-extrabold tabular-nums">
            <span>🪙</span>
            <span>{{ shopGold }}</span>
          </div>
        </div>

        <div class="bg-amber-50/70 border-2 border-amber-200 rounded-2xl p-4 space-y-3">
          <div class="flex items-center gap-2.5">
            <span class="w-11 h-11 rounded-2xl bg-white border-2 border-amber-200 flex items-center justify-center text-2xl shrink-0">
              {{ shopCustomer.emoji }}
            </span>
            <div class="flex-1 min-w-0">
              <div class="text-xs font-extrabold text-amber-800">{{ shopCustomer.name }} 来买东西啦</div>
              <button type="button" class="text-[11px] font-bold text-emerald-700 hover:underline" @click="speakShopOrder">
                🔊 听订单
              </button>
            </div>
            <button
              type="button"
              class="btn-bounce text-xs font-bold bg-white border border-amber-200 text-amber-700 px-2.5 py-1 rounded-xl touch-hit-expand"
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
            <div class="text-[11px] font-bold text-sky-600">请在<span class="lg:hidden">下方</span><span class="hidden lg:inline">右侧</span>凑出要找给客人的钱</div>
          </div>
        </div>

        <div class="min-h-[24px] text-center text-sm font-extrabold" :class="marketFeedback.cls">{{ marketFeedback.text }}</div>
      </div>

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
              class="btn-bounce text-xs font-extrabold px-2.5 py-1 rounded-full border shadow-2xs touch-hit-expand"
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
            class="btn-bounce tablet-touch-btn min-h-[48px] bg-purple-50 border-2 border-purple-400 rounded-2xl py-3 px-1.5 flex flex-col items-center gap-1 shadow-sm"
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
            class="btn-bounce tablet-touch-btn min-h-[48px] bg-emerald-50 border-2 border-emerald-400 rounded-2xl py-3 px-1.5 flex flex-col items-center gap-1 shadow-sm"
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
            class="btn-bounce tablet-touch-btn min-h-[48px] bg-amber-50 border-2 border-amber-400 rounded-2xl py-3 px-1.5 flex flex-col items-center gap-1 shadow-sm"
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
            class="btn-bounce tablet-touch-btn min-h-[48px] bg-slate-50 border-2 border-slate-300 rounded-2xl py-3 px-1.5 flex flex-col items-center gap-1 shadow-sm"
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
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onActivated, onBeforeUnmount, onDeactivated } from 'vue'
import { MARKET_ITEMS } from '../../data/curriculum.js'
import { store, recordStat, rewardStars, saveProfile } from '../../store/app.js'
import { speak, stopSpeaking, playClickSfx, playWrongSound, playCelebrateSound, playCashRegisterSound } from '../../utils/audio.js'
import { useManagedTimers } from '../../composables/useManagedTimers.js'

const { setTimeoutSafe, clearTimeoutSafe } = useManagedTimers()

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

function readProfileShopProgress() {
  const sp = store.profile?.shopProgress
  return {
    gold: Math.max(0, Number(sp?.gold) || 0),
    customers: Math.max(0, Number(sp?.customers) || 0),
    unlocked: Array.isArray(sp?.unlocked) ? [...sp.unlocked] : [],
  }
}

const initShop = readProfileShopProgress()
const shopMode = ref('pay')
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
const marketLocked = ref(false)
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
}

watch(
  () => [
    store.profile?.childId,
    store.profile?.shopProgress?.gold,
    store.profile?.shopProgress?.customers,
    store.profile?.shopProgress?.unlocked?.length,
  ],
  () => {
    const next = readProfileShopProgress()
    shopGold.value = next.gold
    shopCustomers.value = next.customers
    unlockedNames.value = next.unlocked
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
  clearTimeoutSafe(marketNextTimer)
  marketLocked.value = false
  shopCustomer.value = { ...SHOP_CUSTOMERS[Math.floor(Math.random() * SHOP_CUSTOMERS.length)] }
  const pool = shopCatalog.value
  const count = shopMode.value === 'pay' && shopCustomers.value >= 1 && Math.random() > 0.4 ? 2 : 1
  const picks = []
  for (let i = 0; i < count; i++) {
    picks.push({ ...pool[Math.floor(Math.random() * pool.length)] })
  }
  marketOrder.value = picks
  const total = picks.reduce((sum, it) => sum + it.priceJiao, 0)
  const billChoices = [20, 50, 100].filter((b) => b > total)
  customerPaidJiao.value = billChoices.length ? billChoices[0] : Math.ceil((total + 10) / 10) * 10
  paidJiao.value = 0
  coins.value = []
  marketFeedback.text = ''
  marketFeedback.cls = ''
}

function addMoney(j) {
  if (marketLocked.value) return
  playClickSfx()
  paidJiao.value += j
  coins.value.push(j)
}

function removeCoinAt(idx) {
  if (marketLocked.value) return
  if (idx < 0 || idx >= coins.value.length) return
  playClickSfx()
  const [removed] = coins.value.splice(idx, 1)
  paidJiao.value = Math.max(0, paidJiao.value - removed)
}

function clearMoney() {
  if (marketLocked.value) return
  paidJiao.value = 0
  coins.value = []
  marketFeedback.text = ''
}

function payMarket() {
  if (marketLocked.value) return
  const target =
    shopMode.value === 'change'
      ? Math.max(0, customerPaidJiao.value - marketTotalJiao.value)
      : marketTotalJiao.value
  if (paidJiao.value === target) {
    marketLocked.value = true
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
    clearTimeoutSafe(marketNextTimer)
    marketNextTimer = setTimeoutSafe(nextMarketItem, 1100)
  } else {
    playWrongSound()
    recordStat('math', false)
    const diff = Math.abs(target - paidJiao.value)
    marketFeedback.text =
      paidJiao.value < target ? `💡 还差 ${formatJiao(diff)} 哦！` : `💡 多了 ${formatJiao(diff)}，点钱币退回吧！`
    marketFeedback.cls = 'text-rose-500'
  }
}

onMounted(nextMarketItem)
onActivated(() => {
  if (marketLocked.value) nextMarketItem()
})
onDeactivated(() => {
  stopSpeaking()
})
onBeforeUnmount(() => {
  stopSpeaking()
})
</script>
