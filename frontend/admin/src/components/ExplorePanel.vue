<template>
  <div class="space-y-5">
    <!-- 顶部标题与主操作 -->
    <section class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
      <div>
        <h1 class="text-xl sm:text-2xl font-extrabold tracking-tight text-stone-800">🧭 探索馆内容管理</h1>
        <p class="mt-1 text-xs sm:text-sm text-stone-500">
          维护后台扩展科普 · 支持 4 种互动题型与节气置顶
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button type="button" class="admin-touch-btn btn-primary !py-2 !text-xs" @click="openNew">＋ 新建科普</button>
        <button type="button" class="admin-touch-btn btn-ghost !py-2 !text-xs" @click="importOpen = true">📥 JSON 批量导入</button>
        <button type="button" class="admin-touch-btn btn-ghost !py-2 !text-xs" :disabled="loading" @click="load">🔄 刷新</button>
      </div>
    </section>

    <!-- 统计 -->
    <div class="grid gap-3 grid-cols-2 sm:grid-cols-4">
      <div class="card p-4">
        <div class="text-xs font-bold text-stone-400">扩展总篇数</div>
        <div class="text-2xl font-extrabold text-stone-800 mt-0.5">{{ counts.total }}</div>
      </div>
      <div class="card p-4">
        <div class="text-xs font-bold text-stone-400">已发布</div>
        <div class="text-2xl font-extrabold text-emerald-600 mt-0.5">{{ counts.published }}</div>
      </div>
      <div class="card p-4">
        <div class="text-xs font-bold text-stone-400">草稿</div>
        <div class="text-2xl font-extrabold text-amber-600 mt-0.5">{{ counts.draft }}</div>
      </div>
      <div class="card p-4">
        <div class="text-xs font-bold text-stone-400">置顶推荐</div>
        <div class="text-2xl font-extrabold text-sky-600 mt-0.5">{{ counts.pinned }}</div>
      </div>
    </div>

    <!-- 筛选栏 -->
    <section class="card p-4 flex flex-wrap items-center gap-2">
      <select v-model="filterCat" class="rounded-xl border border-[#E5D9C6] bg-white px-3 py-2 text-xs font-bold text-stone-700">
        <option value="all">全部分类</option>
        <option v-for="c in CATEGORIES" :key="c.id" :value="c.id">{{ c.icon }} {{ c.label }}</option>
      </select>
      <select v-model="filterStatus" class="rounded-xl border border-[#E5D9C6] bg-white px-3 py-2 text-xs font-bold text-stone-700">
        <option value="all">全部状态</option>
        <option value="published">已发布</option>
        <option value="draft">草稿</option>
      </select>
      <input
        v-model="searchQ"
        type="search"
        placeholder="搜索 ID / 标题 / 标签 / 节气…"
        class="flex-1 min-w-[180px] rounded-xl border border-[#E5D9C6] bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-orange-400"
      />
    </section>

    <div v-if="loading" class="card p-8 text-center text-sm text-stone-400">加载中...</div>
    <div v-else-if="loadError" class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-start justify-between gap-3">
      <span>⚠️ {{ loadError }}</span>
      <button type="button" class="text-xs font-bold underline shrink-0" @click="load">重试</button>
    </div>
    <div v-else-if="!filteredItems.length" class="card p-8 text-center text-sm text-stone-400">
      暂无后台扩展科普条目（学生端默认已内置 160 篇）。点击右上角「＋ 新建科普」或「📥 JSON 批量导入」即可扩充。
    </div>

    <!-- 列表：平板竖屏卡片 / 横屏与桌面表格 -->
    <template v-else>
      <div class="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:hidden">
        <div v-for="it in filteredItems" :key="it.id" class="card p-4 space-y-2.5">
          <div class="flex items-start gap-2.5">
            <span class="text-2xl shrink-0">{{ it.icon || '🧭' }}</span>
            <div class="min-w-0 flex-1">
              <div class="font-extrabold text-sm text-stone-800 truncate">{{ it.title }}</div>
              <div class="text-[11px] font-mono text-stone-400 truncate">{{ it.id }}</div>
            </div>
            <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full shrink-0" :class="it.status === 'published' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'">
              {{ it.hidden ? '已屏蔽' : it.status === 'published' ? '已发布' : '草稿' }}
            </span>
          </div>
          <div class="text-xs text-stone-500 line-clamp-2">{{ it.summary }}</div>
          <div class="flex flex-wrap gap-1.5 text-[10px] font-bold text-stone-500">
            <span class="px-2 py-0.5 rounded bg-stone-100">{{ catLabel(it.category) }}</span>
            <span class="px-2 py-0.5 rounded bg-stone-100">{{ it.grades }}</span>
            <span v-if="it.seasonalTag" class="px-2 py-0.5 rounded bg-orange-50 text-orange-700">节气：{{ it.seasonalTag }}</span>
            <span v-if="it.pinned" class="px-2 py-0.5 rounded bg-sky-50 text-sky-700">置顶</span>
          </div>
          <div class="flex flex-wrap gap-1.5 pt-1">
            <button type="button" class="admin-touch-btn btn-ghost !py-1.5 !px-3 !text-xs" :disabled="busyId === it.id" @click="openEdit(it)">编辑</button>
            <button type="button" class="admin-touch-btn btn-ghost !py-1.5 !px-3 !text-xs" :disabled="busyId === it.id" @click="toggleField(it, 'status')">{{ it.status === 'published' ? '下线' : '发布' }}</button>
            <button type="button" class="admin-touch-btn btn-ghost !py-1.5 !px-3 !text-xs" :disabled="busyId === it.id" @click="toggleField(it, 'pinned')">{{ it.pinned ? '取消置顶' : '置顶' }}</button>
            <button type="button" class="admin-touch-btn btn-danger !py-1.5 !px-3 !text-xs" :disabled="busyId === it.id" @click="askDelete(it)">删除</button>
          </div>
        </div>
      </div>

      <div class="hidden lg:block card overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-sm text-left">
            <thead class="bg-[#FBF7EF] text-xs font-extrabold text-stone-500 border-b border-[#EDE3D3]">
              <tr>
                <th class="px-4 py-3">标题 / ID</th>
                <th class="px-3 py-3">分类 / 学段</th>
                <th class="px-3 py-3">题型</th>
                <th class="px-3 py-3">状态</th>
                <th class="px-4 py-3 text-right">操作</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[#F4EDE0]">
              <tr v-for="it in filteredItems" :key="it.id" class="hover:bg-[#FFFBF4]">
                <td class="px-4 py-3">
                  <div class="flex items-center gap-2">
                    <span class="text-xl">{{ it.icon || '🧭' }}</span>
                    <div class="min-w-0">
                      <div class="font-bold text-stone-800 truncate max-w-[260px]">
                        {{ it.title }}
                        <span v-if="it.pinned" class="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-sky-100 text-sky-700">置顶</span>
                        <span v-if="it.seasonalTag" class="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-orange-100 text-orange-700">{{ it.seasonalTag }}</span>
                      </div>
                      <div class="text-[11px] font-mono text-stone-400">{{ it.id }}</div>
                    </div>
                  </div>
                </td>
                <td class="px-3 py-3 text-xs text-stone-600 whitespace-nowrap">{{ catLabel(it.category) }} · {{ it.grades }}</td>
                <td class="px-3 py-3 text-xs font-bold text-stone-600 whitespace-nowrap">{{ challengeTypeLabel(it.challenge?.type) }}</td>
                <td class="px-3 py-3 whitespace-nowrap">
                  <span class="text-xs font-extrabold px-2.5 py-0.5 rounded-full" :class="it.hidden ? 'bg-stone-200 text-stone-600' : it.status === 'published' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'">
                    {{ it.hidden ? '已屏蔽' : it.status === 'published' ? '已发布' : '草稿' }}
                  </span>
                </td>
                <td class="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                  <button type="button" class="admin-touch-btn btn-ghost !py-1.5 !px-3 !text-xs" :disabled="busyId === it.id" @click="openEdit(it)">编辑</button>
                  <button type="button" class="admin-touch-btn btn-ghost !py-1.5 !px-3 !text-xs" :disabled="busyId === it.id" @click="toggleField(it, 'status')">{{ it.status === 'published' ? '下线' : '发布' }}</button>
                  <button type="button" class="admin-touch-btn btn-ghost !py-1.5 !px-3 !text-xs" :disabled="busyId === it.id" @click="toggleField(it, 'pinned')">{{ it.pinned ? '取消置顶' : '置顶' }}</button>
                  <button type="button" class="admin-touch-btn btn-danger !py-1.5 !px-3 !text-xs" :disabled="busyId === it.id" @click="askDelete(it)">删除</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>

    <!-- 新建/编辑弹窗 -->
    <div v-if="editing" role="dialog" aria-modal="true" aria-label="编辑科普条目" class="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-3 sm:p-4" @click.self="editing = null">
      <div class="bg-white rounded-3xl border-2 border-[#EDE3D3] shadow-2xl w-full max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden">
        <div class="px-5 py-4 border-b border-[#F0E7D8] flex items-center justify-between shrink-0">
          <h3 class="text-base font-extrabold text-stone-800">{{ isNew ? '＋ 新建科普条目' : `编辑：${editing.id}` }}</h3>
          <button type="button" aria-label="关闭" class="admin-touch-btn inline-flex items-center justify-center w-9 h-9 rounded-xl bg-stone-100 text-stone-500 font-bold" @click="editing = null">×</button>
        </div>

        <div class="flex-1 overflow-y-auto thin-scroll p-5 space-y-4 text-xs">
          <div class="grid gap-3 sm:grid-cols-2">
            <label class="block">
              <span class="font-bold text-stone-500">唯一 ID（小写字母/数字/_/-）</span>
              <input v-model.trim="editing.id" :disabled="!isNew" class="mt-1 input-box font-mono" placeholder="custom_science_aurora" />
            </label>
            <label class="block">
              <span class="font-bold text-stone-500">分类</span>
              <select v-model="editing.category" class="mt-1 input-box">
                <option v-for="c in CATEGORIES" :key="c.id" :value="c.id">{{ c.icon }} {{ c.label }}</option>
              </select>
            </label>
            <label class="block">
              <span class="font-bold text-stone-500">标题</span>
              <input v-model.trim="editing.title" class="mt-1 input-box" placeholder="极光为什么像天上的彩带？" />
            </label>
            <div class="grid grid-cols-3 gap-2">
              <label class="block">
                <span class="font-bold text-stone-500">图标</span>
                <input v-model.trim="editing.icon" class="mt-1 input-box text-center text-base" />
              </label>
              <label class="block col-span-2">
                <span class="font-bold text-stone-500">学段</span>
                <select v-model="editing.grades" class="mt-1 input-box">
                  <option>1-2 年级</option>
                  <option>1-3 年级</option>
                  <option>3-4 年级</option>
                  <option>3-6 年级</option>
                  <option>5-6 年级</option>
                </select>
              </label>
            </div>
          </div>

          <label class="block">
            <span class="font-bold text-stone-500">摘要（1-2 句）</span>
            <textarea v-model="editing.summary" rows="2" class="mt-1 input-box"></textarea>
          </label>

          <div class="grid gap-3 sm:grid-cols-3">
            <label class="block">
              <span class="font-bold text-stone-500">难度 / 奖励星</span>
              <select v-model="editing.difficulty" class="mt-1 input-box" @change="editing.rewardStars = editing.difficulty === '挑战' ? 5 : editing.difficulty === '进阶' ? 4 : 3">
                <option>轻松</option>
                <option>进阶</option>
                <option>挑战</option>
              </select>
            </label>
            <label class="block">
              <span class="font-bold text-stone-500">节气标签（可选）</span>
              <input v-model.trim="editing.seasonalTag" class="mt-1 input-box" placeholder="如 冬至 / 立春" />
            </label>
            <label class="block">
              <span class="font-bold text-stone-500">检索标签（逗号分隔）</span>
              <input v-model="tagsText" class="mt-1 input-box" placeholder="极光,磁场,太阳风" />
            </label>
          </div>

          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <span class="font-bold text-stone-500">科普要点（2-8 条）</span>
              <button type="button" class="admin-touch-btn mini-btn" @click="editing.points.push('')">＋ 添加要点</button>
            </div>
            <div v-for="(pt, i) in editing.points" :key="i" class="flex gap-2">
              <input v-model="editing.points[i]" class="input-box flex-1" :placeholder="`要点 ${i + 1}`" />
              <button v-if="editing.points.length > 2" type="button" class="admin-touch-btn mini-btn" @click="editing.points.splice(i, 1)">删</button>
            </div>
          </div>

          <label class="block">
            <span class="font-bold text-stone-500">线下实践任务</span>
            <textarea v-model="editing.offlineTask" rows="2" class="mt-1 input-box"></textarea>
          </label>

          <!-- 4 种互动题型录入 -->
          <div class="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="font-extrabold text-amber-900">🎮 互动挑战</span>
              <select v-model="editing.challenge.type" class="rounded-xl border border-amber-200 bg-white px-2.5 py-1.5 text-xs font-bold" @change="onChangeChallengeType">
                <option value="quiz">选择题（单选闯关）</option>
                <option value="order">排序题（排序实验）</option>
                <option value="judge">判断题（真假小侦探）</option>
                <option value="match">连线题（趣味配对）</option>
              </select>
            </div>
            <input v-model="editing.challenge.prompt" class="input-box" placeholder="题目描述…" />

            <template v-if="editing.challenge.type === 'quiz'">
              <div class="grid gap-2 sm:grid-cols-2">
                <input v-for="(o, i) in editing.challenge.options" :key="i" v-model="editing.challenge.options[i]" class="input-box" :placeholder="`选项 ${i + 1}`" />
              </div>
              <div class="grid gap-2 sm:grid-cols-2">
                <select v-model="editing.challenge.answer" class="input-box">
                  <option v-for="(o, i) in editing.challenge.options" :key="i" :value="o">答案：{{ o || `选项 ${i + 1}` }}</option>
                </select>
                <input v-model="editing.challenge.explain" class="input-box" placeholder="解析说明" />
              </div>
            </template>

            <template v-else-if="editing.challenge.type === 'order'">
              <div class="space-y-1.5">
                <input v-for="(it, i) in editing.challenge.items" :key="i" v-model="editing.challenge.items[i]" class="input-box" :placeholder="`步骤 ${i + 1}（按正确顺序填写）`" />
              </div>
            </template>

            <template v-else-if="editing.challenge.type === 'judge'">
              <div v-for="(st, i) in editing.challenge.statements" :key="i" class="grid gap-2 sm:grid-cols-12 items-center">
                <input v-model="st.text" class="input-box sm:col-span-5" placeholder="判断句" />
                <select v-model="st.isTrue" class="input-box sm:col-span-3">
                  <option :value="true">真的</option>
                  <option :value="false">假的</option>
                </select>
                <input v-model="st.explain" class="input-box sm:col-span-4" placeholder="解析" />
              </div>
            </template>

            <template v-else-if="editing.challenge.type === 'match'">
              <div v-for="(pair, i) in editing.challenge.pairs" :key="i" class="grid grid-cols-2 gap-2">
                <input v-model="pair.left" class="input-box" :placeholder="`左项 ${i + 1}`" />
                <input v-model="pair.right" class="input-box" :placeholder="`右项 ${i + 1}`" />
              </div>
            </template>
          </div>

          <div class="flex flex-wrap items-center gap-4 text-xs font-bold text-stone-600">
            <label class="inline-flex items-center gap-1.5"><input v-model="editing.pinned" type="checkbox" class="accent-orange-500" /> 置顶推荐</label>
            <label class="inline-flex items-center gap-1.5"><input v-model="editing.hidden" type="checkbox" class="accent-rose-500" /> 屏蔽隐藏（覆盖内置旧 ID）</label>
            <select v-model="editing.status" class="rounded-lg border border-stone-200 px-2.5 py-1.5">
              <option value="published">已发布</option>
              <option value="draft">草稿</option>
            </select>
          </div>

          <div v-if="saveErr" class="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">{{ saveErr }}</div>
        </div>

        <div class="px-5 py-3 border-t border-[#F0E7D8] flex justify-end gap-2 shrink-0">
          <button type="button" class="admin-touch-btn btn-ghost !py-2 !text-xs" @click="editing = null">取消</button>
          <button type="button" class="admin-touch-btn btn-primary !py-2 !text-xs" :disabled="saving" @click="saveItem">
            {{ saving ? '保存中...' : '保存条目' }}
          </button>
        </div>
      </div>
    </div>

    <ExploreImportModal :open="importOpen" @close="importOpen = false" @imported="load" />
    <ConfirmDialog
      :open="!!pendingDelete"
      title="确认删除科普条目"
      :message="pendingDelete ? `确定删除「${pendingDelete.title}」吗？删除后不可恢复。` : ''"
      confirm-text="确认删除"
      :danger="true"
      @confirm="confirmDelete"
      @cancel="pendingDelete = null"
    />
  </div>
</template>

<script setup>
import { useAdminDialog } from '../composables/useAdminDialog.js'
import { computed, inject, onMounted, ref } from 'vue'
import { api } from '../api.js'
import ConfirmDialog from './ConfirmDialog.vue'
import ExploreImportModal from './ExploreImportModal.vue'

const CATEGORIES = [
  { id: 'science', label: '科学探索', icon: '🔬' },
  { id: 'space', label: '宇宙天文', icon: '🚀' },
  { id: 'history', label: '历史文化', icon: '🏛️' },
  { id: 'geo', label: '地理世界', icon: '🌍' },
  { id: 'coding', label: '编程创造', icon: '💻' },
  { id: 'reading', label: '阅读故事', icon: '📚' },
  { id: 'art', label: '艺术创意', icon: '🎨' },
  { id: 'life', label: '生活百科', icon: '🏠' },
]

const notify = inject('notify', () => {})
const loading = ref(true)
const loadError = ref('')
const items = ref([])
const counts = ref({ total: 0, published: 0, draft: 0, pinned: 0 })
const filterCat = ref('all')
const filterStatus = ref('all')
const searchQ = ref('')
const importOpen = ref(false)
const editing = ref(null)
useAdminDialog(computed(() => Boolean(editing.value)), () => { editing.value = null })
const isNew = ref(false)
const tagsText = ref('')
const saving = ref(false)
const saveErr = ref('')
const busyId = ref('')
const pendingDelete = ref(null)

const CHALLENGE_TYPE_LABELS = {
  quiz: '选择题',
  order: '排序题',
  judge: '判断题',
  match: '连线题',
  offlineTask: '线下实践任务',
}
const challengeTypeLabel = (type) => CHALLENGE_TYPE_LABELS[type || 'quiz'] || type || '选择题'
const catLabel = (id) => CATEGORIES.find((c) => c.id === id)?.label || id

const filteredItems = computed(() => {
  const kw = searchQ.value.trim().toLowerCase()
  return items.value.filter((it) => {
    if (filterCat.value !== 'all' && it.category !== filterCat.value) return false
    if (filterStatus.value !== 'all' && it.status !== filterStatus.value) return false
    if (kw && !`${it.id} ${it.title} ${it.summary} ${(it.tags || []).join(' ')} ${it.seasonalTag || ''}`.toLowerCase().includes(kw)) return false
    return true
  })
})

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    const res = await api('/admin/explore')
    items.value = res.items || []
    counts.value = res.counts || { total: 0, published: 0, draft: 0, pinned: 0 }
  } catch (err) {
    loadError.value = err.message || '加载失败'
    notify(loadError.value, 'error')
  } finally {
    loading.value = false
  }
}

function openNew() {
  isNew.value = true
  saveErr.value = ''
  tagsText.value = ''
  editing.value = {
    id: `custom_science_${Date.now().toString(36).slice(-5)}`,
    category: 'science',
    title: '',
    icon: '🔬',
    summary: '',
    grades: '3-6 年级',
    durationMin: 3,
    difficulty: '轻松',
    rewardStars: 3,
    source: '后台扩展科普',
    points: ['', '', ''],
    offlineTask: '',
    challenge: { type: 'quiz', prompt: '', options: ['', '', '', ''], answer: '', explain: '' },
    status: 'published',
    pinned: false,
    hidden: false,
    seasonalTag: '',
  }
}

function openEdit(it) {
  isNew.value = false
  saveErr.value = ''
  editing.value = JSON.parse(JSON.stringify(it))
  if (!Array.isArray(editing.value.points)) editing.value.points = ['', '']
  if (!editing.value.challenge) editing.value.challenge = { type: 'quiz', prompt: '', options: ['', '', '', ''], answer: '', explain: '' }
  tagsText.value = (it.tags || []).join(', ')
}

function onChangeChallengeType() {
  const t = editing.value.challenge.type
  const prompt = editing.value.challenge.prompt || ''
  if (t === 'quiz') editing.value.challenge = { type: 'quiz', prompt, options: ['', '', '', ''], answer: '', explain: '' }
  else if (t === 'order') editing.value.challenge = { type: 'order', prompt, items: ['', '', '', ''] }
  else if (t === 'judge') editing.value.challenge = { type: 'judge', prompt, statements: [{ text: '', isTrue: true, explain: '' }, { text: '', isTrue: false, explain: '' }] }
  else editing.value.challenge = { type: 'match', prompt, pairs: [{ left: '', right: '' }, { left: '', right: '' }, { left: '', right: '' }] }
}

async function saveItem() {
  if (!editing.value) return
  saving.value = true
  saveErr.value = ''
  try {
    const payload = {
      ...editing.value,
      tags: tagsText.value.split(/[,，]/).map((s) => s.trim()).filter(Boolean),
    }
    if (isNew.value) {
      await api('/admin/explore', { method: 'POST', body: payload })
      notify('已保存并发布，学生端刷新后生效')
    } else {
      await api(`/admin/explore/${editing.value.id}`, { method: 'PUT', body: payload })
      notify('已保存并发布，学生端刷新后生效')
    }
    editing.value = null
    await load()
  } catch (err) {
    saveErr.value = err.message || '保存失败'
  } finally {
    saving.value = false
  }
}

async function toggleField(it, field) {
  if (busyId.value === it.id) return
  busyId.value = it.id
  try {
    const next = field === 'status' ? { status: it.status === 'published' ? 'draft' : 'published' } : { pinned: !it.pinned }
    await api(`/admin/explore/${it.id}`, { method: 'PUT', body: { ...it, ...next } })
    notify(field === 'status' ? (next.status === 'published' ? '已发布，学生端刷新后生效' : '已下线为草稿') : (next.pinned ? '已置顶推荐' : '已取消置顶'))
    await load()
  } catch (err) {
    notify(err.message || '操作失败', 'error')
  } finally {
    busyId.value = ''
  }
}

function askDelete(it) {
  pendingDelete.value = it
}

async function confirmDelete() {
  const it = pendingDelete.value
  if (!it || busyId.value === it.id) return
  pendingDelete.value = null
  busyId.value = it.id
  try {
    await api(`/admin/explore/${it.id}`, { method: 'DELETE' })
    notify(`已删除「${it.title}」`)
    await load()
  } catch (err) {
    notify(err.message || '删除失败', 'error')
  } finally {
    busyId.value = ''
  }
}

onMounted(load)
</script>
