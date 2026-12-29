<template>
  <div class="space-y-4">
    <!-- 3. 去 JSON 化极简题库录入 -->
    <div class="bg-white border-2 border-emerald-200 rounded-2xl p-4 space-y-3">
      <h4 class="font-extrabold text-emerald-800">📝 快速批量录入题库</h4>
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
          <button class="btn-bounce min-h-[44px] bg-emerald-500 text-white font-bold px-3.5 py-2 rounded-xl text-xs" @click="submitDictationWords">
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
          <button class="btn-bounce min-h-[44px] bg-violet-500 text-white font-bold px-3.5 py-2 rounded-xl text-xs" @click="submitEnglishWords">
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
        <button class="btn-bounce min-h-[44px] bg-amber-500 text-white font-bold px-4 py-2 rounded-xl text-sm" @click="addShopItem">添加奖励</button>
      </div>
      <div v-if="shopItems.length" class="space-y-1.5 pt-1">
        <div v-for="i in shopItems" :key="i.id" class="flex justify-between items-center bg-stone-50 px-3 py-2 rounded-xl text-sm">
          <span class="font-bold">{{ i.name }} ({{ i.cost }}⭐)</span>
          <button
            type="button"
            class="btn-bounce min-h-[44px] px-3 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold"
            @click="deleteShopItem(i.id)"
          >
            删除
          </button>
        </div>
      </div>
      <div v-else class="text-xs font-bold text-stone-500 bg-stone-50 border border-dashed border-stone-200 rounded-xl px-3 py-3 text-center">
        还没有自定义奖励，添加一条鼓励孩子吧！
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { store, addCustomDictation, addCustomEnglish, saveProfile } from '../../store/app.js'
import { showToast, showModal } from '../../store/ui.js'

const quickDictation = ref('')
const quickEnglish = ref('')
const newShopName = ref('')
const newShopCost = ref('')
const shopItems = computed(() => store.profile?.shopItems || [])

function submitDictationWords() {
  const lines = quickDictation.value.split('\n').map((s) => s.trim()).filter(Boolean)
  if (!lines.length) { showToast('请先输入词语，每行一个'); return }
  const n = addCustomDictation(lines)
  quickDictation.value = ''
  showToast(`✅ 成功追加 ${n} 个听写词！`)
}

function submitEnglishWords() {
  const lines = quickEnglish.value.split('\n').map((s) => s.trim()).filter((s) => s.includes('='))
  if (!lines.length) { showToast('请按“英文=中文”格式输入，每行一个'); return }
  const pairs = lines.map((line) => { const [w, cn] = line.split('=').map((s) => s.trim()); return { word: w, cn } }).filter((x) => x.word && x.cn)
  if (!pairs.length) { showToast('请按“英文=中文”格式输入，每行一个'); return }
  const n = addCustomEnglish(pairs)
  quickEnglish.value = ''
  showToast(`✅ 成功追加 ${n} 个英语单词！`)
}

function addShopItem() {
  const name = newShopName.value.trim()
  const cost = parseInt(newShopCost.value, 10)
  if (!name || isNaN(cost) || cost <= 0) { showToast('请输入有效名称和星星数'); return }
  store.profile.shopItems.push({ id: Date.now(), name, cost, emoji: '🎁' })
  newShopName.value = ''
  newShopCost.value = ''
  saveProfile()
  showToast('已添加新奖励')
}

function deleteShopItem(id) {
  const target = shopItems.value.find((i) => i.id === id)
  showModal({
    emoji: '🗑️',
    title: '确认删除这条奖励？',
    bodyParts: [{ text: '删除后「' }, { text: String(target?.name || '该奖励'), bold: true }, { text: '」将从积分商城移除。' }],
    buttons: [
      { text: '取消', cls: 'bg-stone-200 text-stone-700' },
      {
        text: '确认删除',
        cls: 'bg-rose-500 text-white',
        onClick: () => {
          store.profile.shopItems = store.profile.shopItems.filter((i) => i.id !== id)
          saveProfile()
          showToast('已删除奖励')
        },
      },
    ],
  })
}
</script>
