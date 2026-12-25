<template>
  <div class="space-y-4">
    <!-- 5A：纯本地学习档案一键备份 / 智能合并恢复 -->
    <div class="bg-white border-2 border-emerald-200 rounded-2xl p-4 space-y-3">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <h4 class="font-extrabold text-emerald-900">💾 学习档案备份与恢复</h4>
        <span class="text-[11px] font-bold text-emerald-600">防清缓存丢档 · SHA-256 校验</span>
      </div>
      <p class="text-xs text-stone-500">纯本地模式下建议每月导出一次 JSON 备份；换平板时导入即可恢复星星、错题、徽章与宠物成长记录。</p>
      <div class="flex flex-wrap gap-2">
        <button type="button" class="btn-bounce min-h-[44px] bg-emerald-500 text-white font-extrabold text-xs px-4 py-2 rounded-xl" @click="exportBackup">📤 导出档案备份</button>
        <button type="button" class="btn-bounce min-h-[44px] bg-sky-50 border border-sky-200 text-sky-700 font-extrabold text-xs px-4 py-2 rounded-xl" @click="pickFile('merge')">📥 导入并智能合并（推荐）</button>
        <button type="button" class="btn-bounce min-h-[44px] bg-rose-50 border border-rose-200 text-rose-700 font-extrabold text-xs px-4 py-2 rounded-xl" @click="pickFile('replace')">♻️ 覆盖还原</button>
      </div>
      <p v-if="lastMessage" class="text-[11px] font-bold text-stone-600">{{ lastMessage }}</p>
    </div>

    <!-- TASK-06：按学期离线音频包管理器 -->
    <div v-if="cacheSupported" class="bg-white border-2 border-sky-200 rounded-2xl p-4 space-y-3">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <h4 class="font-extrabold text-sky-900">🎧 离线语音包管理</h4>
        <span class="text-[11px] font-bold text-sky-600">已缓存 {{ stats.cached }} / {{ stats.total }} 条 · 约 {{ stats.mb }} MB</span>
      </div>
      <p class="text-xs text-stone-500">高铁、车上或无网房间也能听课文和单词发音。仅缓存当前学期所需音频，支持随时取消与清理。</p>
      <div class="h-2.5 rounded-full bg-sky-100 overflow-hidden">
        <div class="h-full rounded-full bg-sky-500 transition-all" :style="{ width: `${stats.pct}%` }" />
      </div>
      <div class="flex flex-wrap gap-2">
        <button
          v-if="!downloading"
          type="button"
          class="btn-bounce min-h-[44px] bg-sky-500 text-white font-extrabold text-xs px-4 py-2 rounded-xl disabled:opacity-50"
          :disabled="!online || stats.cached >= stats.total"
          @click="startDownload"
        >⬇️ 一键下载本学期离线语音</button>
        <button
          v-else
          type="button"
          class="btn-bounce min-h-[44px] bg-amber-500 text-white font-extrabold text-xs px-4 py-2 rounded-xl"
          @click="cancelDownload"
        >⏸ 取消下载（{{ progress.done }} / {{ progress.total }}）</button>
        <button
          type="button"
          class="btn-bounce min-h-[44px] bg-stone-100 text-stone-600 font-extrabold text-xs px-4 py-2 rounded-xl disabled:opacity-50"
          :disabled="downloading || stats.cached === 0"
          @click="clearCache"
        >🧹 清理音频缓存</button>
      </div>
      <p class="text-[11px] text-stone-400">离线语音包与 PWA 音频缓存共用空间，清理后再次联网可重新缓存。</p>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { store } from '../../store/state.js'
import { saveProfile } from '../../store/app.js'
import { showToast, showModal } from '../../store/ui.js'
import { downloadBackup, parseBackupPayload, restoreBackupProfile } from '../../store/backup.js'
import { cacheSupported, getAudioCacheStats, startAudioPackDownload, cancelAudioPackDownload, clearAudioCache } from '../../utils/offlineAudioPack.js'

const lastMessage = ref('')
const stats = ref({ cached: 0, total: 0, pct: 0, mb: 0 })
const progress = ref({ done: 0, total: 0 })
const downloading = ref(false)
const online = ref(typeof navigator === 'undefined' ? true : navigator.onLine)

async function refreshStats() {
  if (!cacheSupported) return
  try {
    stats.value = await getAudioCacheStats(store.profile?.gradeTerm)
  } catch {}
}

function exportBackup() {
  try {
    downloadBackup(store.profile).then((file) => {
      lastMessage.value = `已导出：${file}`
      showToast('📤 学习档案备份已下载')
    }).catch((err) => showToast('导出失败：' + (err?.message || '未知错误')))
  } catch (err) {
    showToast('导出失败：' + (err?.message || '未知错误'))
  }
}

function pickFile(mode) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json,application/json'
  input.onchange = async () => {
    const file = input.files?.[0]
    if (!file) return
    try {
      const payload = await parseBackupPayload(await file.text())
      const apply = () => {
        const next = restoreBackupProfile(store.profile, payload.profile, mode)
        Object.keys(store.profile).forEach((k) => { delete store.profile[k] })
        Object.assign(store.profile, next)
        saveProfile()
        lastMessage.value = mode === 'merge' ? '✅ 已智能合并备份档案，进度与错题全部保留' : '✅ 已覆盖还原备份档案'
        showToast(lastMessage.value)
      }
      if (mode === 'replace') {
        showModal({
          emoji: '⚠️',
          title: '确认覆盖当前学习档案？',
          bodyParts: [{ text: '当前设备上的星星、错题、徽章将被备份文件替换，此操作不可撤销。建议先导出一份当前备份。' }],
          buttons: [
            { text: '取消', cls: 'bg-stone-200 text-stone-700' },
            { text: '确认覆盖还原', cls: 'bg-rose-500 text-white', onClick: apply },
          ],
        })
      } else {
        apply()
      }
    } catch (err) {
      showToast('导入失败：' + (err?.message || '格式不正确'))
    }
  }
  input.click()
}

async function startDownload() {
  downloading.value = true
  try {
    const result = await startAudioPackDownload(store.profile?.gradeTerm, (done, total) => {
      progress.value = { done, total }
    })
    showToast(result.cancelled ? '⏸ 已暂停离线语音下载' : `✅ 已缓存 ${result.cached} 条离线语音`)
    await refreshStats()
  } catch (err) {
    showToast('离线语音下载失败：' + (err?.message || '请检查网络'))
  } finally {
    downloading.value = false
  }
}

function cancelDownload() {
  cancelAudioPackDownload()
}

async function clearCache() {
  const removed = await clearAudioCache()
  await refreshStats()
  showToast(`🧹 已清理 ${removed} 条音频缓存`)
}

const onOnline = () => { online.value = true }
const onOffline = () => { online.value = false }

onMounted(() => {
  refreshStats()
  window.addEventListener('online', onOnline)
  window.addEventListener('offline', onOffline)
})
onBeforeUnmount(() => {
  cancelAudioPackDownload()
  window.removeEventListener('online', onOnline)
  window.removeEventListener('offline', onOffline)
})
</script>
