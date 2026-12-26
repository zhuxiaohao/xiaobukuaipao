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
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { store } from '../../store/state.js'
import { saveProfile } from '../../store/app.js'
import { showToast, showModal } from '../../store/ui.js'
import { downloadBackup, parseBackupPayload, restoreBackupProfile } from '../../store/backup.js'

const lastMessage = ref('')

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
</script>
