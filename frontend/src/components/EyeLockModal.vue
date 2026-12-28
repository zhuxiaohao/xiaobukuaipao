<template>
  <Transition name="xb-modal">
  <div
    v-if="ui.eyeLock.visible"
    role="alertdialog"
    aria-modal="true"
    aria-label="护眼休息锁屏"
    class="fixed inset-0 z-[100] bg-[var(--xb-bg)]/98 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
  >
    <div class="xb-modal-panel bg-white border-2 border-emerald-300 rounded-3xl max-w-sm w-full max-h-[92dvh] flex flex-col overflow-hidden p-5 sm:p-6 text-center shadow-2xl">
      <div class="flex-1 overflow-y-auto space-y-3 sm:space-y-4">
      <div class="text-4xl sm:text-6xl animate-float">🌿</div>
      <h2 class="text-2xl font-extrabold text-emerald-800">眼睛累啦，休息一下吧！</h2>
      <p class="text-sm font-bold text-stone-600">
        护眼时间到啦，快看看窗外绿树、喝口水哦！如需继续学习，请家长输入乘法答案解锁：
      </p>
      <div class="text-3xl font-extrabold text-amber-600">{{ ui.eyeLock.a }} × {{ ui.eyeLock.b }} = ?</div>
      <div class="flex justify-center gap-2">
        <input
          v-model="inputVal"
          type="number"
          inputmode="numeric"
          placeholder="答案"
          class="w-28 min-h-[48px] text-center text-xl font-bold border-2 border-emerald-300 rounded-xl px-3 py-2 outline-none focus:border-emerald-500"
          @keyup.enter="verify"
        />
        <button class="btn-bounce tablet-touch-btn min-h-[48px] bg-emerald-500 text-white font-extrabold px-5 py-2 rounded-xl" @click="verify">解锁续时</button>
      </div>
      <div class="text-xs font-bold text-rose-500 min-h-[16px]">{{ msg }}</div>
      <div class="pt-1 border-t border-stone-100">
        <template v-if="!skipMode">
          <button
            type="button"
            class="text-xs font-bold text-stone-400 hover:text-stone-600 underline underline-offset-2"
            @click="openSkipVerify"
          >
            家长紧急跳过（需验证）
          </button>
        </template>
        <div v-else class="space-y-2 pt-1">
          <div class="text-xs font-bold text-stone-600">
            家长验证：{{ skipChallenge.a }} × {{ skipChallenge.b }} = ?
          </div>
          <div class="flex justify-center gap-2">
            <input
              v-model="skipInput"
              type="number"
              inputmode="numeric"
              placeholder="答案"
              class="w-24 text-center text-sm font-bold border-2 border-stone-300 rounded-xl px-2 py-1.5 outline-none focus:border-amber-500"
              @keyup.enter="confirmSkip"
            />
            <button type="button" class="btn-bounce tablet-touch-btn bg-amber-500 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl" @click="confirmSkip">
              确认跳过
            </button>
            <button type="button" class="btn-bounce tablet-touch-btn bg-stone-100 text-stone-500 text-xs font-bold px-3.5 py-2.5 rounded-xl" @click="skipMode = false">
              取消
            </button>
          </div>
        </div>
      </div>
      </div>
    </div>
  </div>
  </Transition>
</template>

<script setup>
import { ref, reactive, watch, computed } from 'vue'
import { ui, closeEyeLock } from '../store/ui.js'
import { playWrongSound } from '../utils/audio.js'
import { useDialogA11y } from '../composables/useDialogA11y.js'

useDialogA11y(computed(() => ui.eyeLock.visible), null, { allowEscape: false })

const emit = defineEmits(['unlocked'])
const inputVal = ref('')
const msg = ref('')
const skipMode = ref(false)
const skipInput = ref('')
const skipChallenge = reactive({ a: 12, b: 6, answer: 72 })

watch(
  () => ui.eyeLock.visible,
  (v) => {
    if (v) {
      inputVal.value = ''
      msg.value = ''
      skipMode.value = false
      skipInput.value = ''
    }
  },
)

function verify() {
  if (parseInt(inputVal.value, 10) === ui.eyeLock.answer) {
    closeEyeLock()
    emit('unlocked')
  } else {
    playWrongSound()
    msg.value = '答案不对哦，请家长来输入'
  }
}

function openSkipVerify() {
  skipChallenge.a = Math.floor(Math.random() * 6) + 11
  skipChallenge.b = Math.floor(Math.random() * 5) + 4
  skipChallenge.answer = skipChallenge.a * skipChallenge.b
  skipInput.value = ''
  skipMode.value = true
}

function confirmSkip() {
  if (parseInt(skipInput.value, 10) === skipChallenge.answer) {
    closeEyeLock()
    emit('unlocked')
  } else {
    playWrongSound()
    msg.value = '家长验证未通过，请休息一会儿吧'
  }
}
</script>
