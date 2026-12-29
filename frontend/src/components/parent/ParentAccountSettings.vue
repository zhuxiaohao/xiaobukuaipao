<template>
  <div class="space-y-4">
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
        <button class="btn-bounce min-h-[44px] bg-emerald-100 text-emerald-700 font-bold px-3 py-2 rounded-xl text-sm" @click="adjustStars(10)">+10 星星</button>
        <button class="btn-bounce min-h-[44px] bg-rose-100 text-rose-700 font-bold px-3 py-2 rounded-xl text-sm" @click="adjustStars(-5)">-5 星星</button>
        <button class="btn-bounce min-h-[44px] bg-amber-100 text-amber-800 font-bold px-3 py-2 rounded-xl text-sm" @click="onArchiveMastered">🧹 归档已掌握错题</button>
      </div>
    </div>

    <!-- 5. 自建音频服务器 + PocketBase + JSON 备份 -->
    <div class="bg-white border-2 border-stone-200 rounded-2xl p-4 space-y-3">
      <h4 class="font-extrabold text-stone-700">☁️ 云同步、语音服务与档案备份</h4>
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
        <div>
          <label class="text-xs font-bold text-stone-500">离线语音包地址（默认 /audio/，留空则使用设备自带朗读）</label>
          <input v-model="form.audioUrl" type="text" placeholder="/audio/" class="w-full mt-1 border-2 border-stone-200 rounded-xl px-3 py-2 text-xs font-bold outline-none focus:border-amber-400" />
        </div>
        <div>
          <label class="text-xs font-bold text-stone-500">云同步服务器地址（留空仅本机保存）</label>
          <input v-model="form.pbUrl" type="url" placeholder="https://study.yourdomain.com" class="w-full mt-1 border-2 border-stone-200 rounded-xl px-3 py-2 text-xs font-bold outline-none focus:border-amber-400" />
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
        <button class="btn-bounce bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold px-3.5 py-2 rounded-xl text-xs" @click="copyBackup">📋 复制档案备份</button>
        <button class="btn-bounce bg-amber-50 border border-amber-200 text-amber-700 font-bold px-3.5 py-2 rounded-xl text-xs" @click="openRestore">🔄 恢复档案</button>
        <button class="btn-bounce min-h-[44px] bg-rose-500 text-white font-bold px-3.5 py-2 rounded-xl text-xs ml-auto" @click="emit('logout')">🚪 退出登录</button>
      </div>
      <div v-if="precacheStatus && !precacheBusy" class="text-[11px] font-bold text-sky-700">{{ precacheStatus }}</div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, watch, onMounted } from 'vue'
import { GRADE_LABELS } from '../../data/curriculum.js'
import {
  store,
  curriculum,
  termOptions,
  saveParentSettings,
  archiveMasteredWrongQuestions,
  parentAdjustStars,
  saveServerSettings,
  restoreProfile,
  backupProfileJson,
} from '../../store/app.js'
import { ui, showToast, showModal, openEyeLock } from '../../store/ui.js'
import { precacheTermAudio } from '../../utils/audio.js'

const emit = defineEmits(['logout'])
const form = reactive({ nickname: '', gradeTerm: 'g1_s1', eyeLimitMin: 15, pbUrl: '', audioUrl: '' })
const precacheBusy = ref(false)
const precacheStatus = ref('')

function populate() {
  const p = store.profile
  if (!p) return
  form.nickname = p.nickname || '乐乐'
  form.gradeTerm = p.gradeTerm || 'g1_s1'
  form.eyeLimitMin = p.eyeLimitMin || 15
  form.pbUrl = store.pbUrl || ''
  form.audioUrl = store.audioUrl || ''
}

function saveSettings() {
  const changed = saveParentSettings({ nickname: form.nickname, gradeTerm: form.gradeTerm, eyeLimitMin: form.eyeLimitMin })
  const picked = termOptions.value.find((t) => t.id === form.gradeTerm)
  showToast(changed ? `已切换至 ${picked?.label || GRADE_LABELS[form.gradeTerm] || form.gradeTerm}` : '孩子设置已保存')
  populate()
}

function onTestEyeLock() {
  if (typeof ui.triggerHardLock === 'function') ui.triggerHardLock()
  else openEyeLock()
}

function onArchiveMastered() {
  const count = archiveMasteredWrongQuestions()
  showToast(count > 0 ? `🧹 已归档清理 ${count} 道已掌握的旧错题` : '暂无已掌握的错题需要归档')
}

function adjustStars(d) {
  parentAdjustStars(d)
  showToast(`当前星星：${store.profile?.stars || 0} ⭐`)
}

function saveServer() {
  saveServerSettings(form.pbUrl, form.audioUrl)
  form.pbUrl = store.pbUrl
  form.audioUrl = store.audioUrl
  showToast('☁️ 服务器与音频地址已保存')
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

async function copyBackup() {
  const text = backupProfileJson()
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text)
      showToast('📋 学习档案备份文本已复制到剪贴板！')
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
      showToast(ok ? '📋 学习档案备份文本已复制到剪贴板！' : '复制失败，请检查浏览器权限')
    } catch { showToast('复制失败，请检查浏览器权限') }
  }
}

function openRestore() {
  showModal({
    emoji: '🔄',
    title: '恢复学习档案',
    textarea: { placeholder: '粘贴备份文本...', value: '' },
    buttons: [
      { text: '取消', cls: 'bg-stone-200 text-stone-700' },
      {
        text: '确认恢复',
        cls: 'bg-emerald-500 text-white',
        onClick: (rawText) => {
          try {
            if (!restoreProfile(JSON.parse(rawText || ''))) throw new Error('invalid')
            populate()
            showToast('🎉 学习档案恢复成功！')
          } catch { showToast('恢复失败：备份内容格式不正确') }
        },
      },
    ],
  })
}

watch(() => [ui.parentUnlocked, store.profile?.childId], ([unlocked]) => { if (unlocked) populate() })
onMounted(populate)
</script>
