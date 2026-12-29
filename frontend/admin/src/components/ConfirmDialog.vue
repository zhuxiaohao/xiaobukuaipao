<template>
  <div v-if="open" role="dialog" aria-modal="true" aria-label="确认操作" class="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-3 sm:p-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))]" @click.self="emit('cancel')">
    <div class="bg-white rounded-3xl border-2 border-[#EDE3D3] shadow-2xl w-full max-w-md max-h-[90dvh] overflow-y-auto p-5 sm:p-6 space-y-4">
      <h3 class="text-base font-extrabold text-stone-800">{{ title }}</h3>
      <p class="text-sm text-stone-600 leading-relaxed whitespace-pre-line">{{ message }}</p>
      <div class="flex items-center justify-end gap-2 pt-2">
        <button type="button" class="btn-ghost admin-touch-btn min-h-[38px] !px-4 !py-2 !text-xs" @click="emit('cancel')">{{ cancelText }}</button>
        <button
          type="button"
          class="admin-touch-btn min-h-[38px] !px-4 !py-2 !text-xs touch-hit-expand"
          :class="danger ? 'btn-danger' : 'btn-primary'"
          @click="emit('confirm')"
        >
          {{ confirmText }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { toRef } from 'vue'
import { useAdminDialog } from '../composables/useAdminDialog.js'

const props = defineProps({
  open: { type: Boolean, default: false },
  title: { type: String, default: '确认操作' },
  message: { type: String, default: '' },
  confirmText: { type: String, default: '确认' },
  cancelText: { type: String, default: '取消' },
  danger: { type: Boolean, default: false },
})
const emit = defineEmits(['confirm', 'cancel'])
useAdminDialog(toRef(props, 'open'), () => emit('cancel'))
</script>
