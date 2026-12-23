<template>
  <div
    v-if="ui.eyeLock.visible"
    class="fixed inset-0 z-[100] bg-[#FAF6ED]/98 backdrop-blur-md flex items-center justify-center p-5"
  >
    <div class="bg-white border-4 border-emerald-300 rounded-3xl max-w-sm w-full p-6 text-center shadow-2xl space-y-4 animate-pop">
      <div class="text-6xl animate-float">🌿</div>
      <h2 class="text-2xl font-extrabold text-emerald-800">眼睛累啦，休息一下吧！</h2>
      <p class="text-sm font-bold text-stone-600">
        护眼时间到啦，快看看窗外绿树、喝口水哦！如需继续学习，请家长输入乘法答案解锁：
      </p>
      <div class="text-3xl font-extrabold text-amber-600">{{ ui.eyeLock.a }} × {{ ui.eyeLock.b }} = ?</div>
      <div class="flex justify-center gap-2">
        <input
          v-model="inputVal"
          type="number"
          placeholder="答案"
          class="w-28 text-center text-xl font-bold border-2 border-emerald-300 rounded-xl px-3 py-2 outline-none focus:border-emerald-500"
          @keyup.enter="verify"
        />
        <button class="btn-bounce bg-emerald-500 text-white font-extrabold px-5 py-2 rounded-xl" @click="verify">解锁续时</button>
      </div>
      <div class="text-xs font-bold text-rose-500 min-h-[16px]">{{ msg }}</div>
      <div class="pt-1 border-t border-stone-100">
        <button
          type="button"
          class="text-xs font-bold text-stone-400 hover:text-stone-600 underline underline-offset-2"
          @click="skipRemind"
        >
          紧急情况，先跳过本次休息提醒
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'
import { ui, closeEyeLock } from '../store/ui.js'
import { playWrongSound } from '../utils/audio.js'

const emit = defineEmits(['unlocked'])
const inputVal = ref('')
const msg = ref('')

watch(
  () => ui.eyeLock.visible,
  (v) => {
    if (v) {
      inputVal.value = ''
      msg.value = ''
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

function skipRemind() {
  closeEyeLock()
  emit('unlocked')
}
</script>
