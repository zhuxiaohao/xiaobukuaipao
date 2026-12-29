<template>
    <!-- ==================== 3. 字母拼词挑战 ==================== -->
    <div v-show="active" class="space-y-3">
      <div v-if="spellTarget" class="tablet-compact-card bg-white border-2 border-indigo-200 rounded-3xl p-4 sm:p-5 text-center shadow-sm max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6 items-center">
        <div class="space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-indigo-600">
            <span>✏️ 看图听音拼单词 ({{ spellHintsUsed > 0 ? '+1⭐' : '+3⭐' }})</span>
            <button type="button" class="tablet-touch-btn bg-indigo-50 border border-indigo-200 px-3 py-1.5 rounded-full" @click="nextSpellWord">换一个 ↻</button>
          </div>

          <div class="flex flex-wrap items-center justify-center gap-2 text-[11px] font-extrabold">
            <div class="flex bg-indigo-50 p-1 rounded-xl gap-1">
              <button
                type="button"
                class="px-2.5 py-1 rounded-lg transition touch-hit-expand"
                :class="spellMode === 'blank' ? 'bg-indigo-600 text-white' : 'text-indigo-700'"
                @click="selectSpellMode('blank')"
              >
                🌱 缺字母填空
              </button>
              <button
                type="button"
                class="px-2.5 py-1 rounded-lg transition touch-hit-expand"
                :class="spellMode === 'full' ? 'bg-indigo-600 text-white' : 'text-indigo-700'"
                @click="selectSpellMode('full')"
              >
                🔥 全字母拼写
              </button>
            </div>
            <div class="flex bg-stone-100 p-1 rounded-xl gap-1">
              <button
                v-for="lf in SPELL_LEN_FILTERS"
                :key="lf.id"
                type="button"
                class="px-2 py-1 rounded-lg transition touch-hit-expand"
                :class="spellLenFilter === lf.id ? 'bg-white text-stone-800 shadow-2xs' : 'text-stone-500'"
                @click="selectSpellLen(lf.id)"
              >
                {{ lf.label }}
              </button>
            </div>
          </div>

          <div class="tablet-compact-emoji text-6xl animate-float">{{ spellTarget.emoji || '📘' }}</div>
          <div class="text-lg font-extrabold text-stone-700">{{ spellTarget.cn }}</div>
          <div v-if="spellTarget.ipa" class="text-xs font-mono text-stone-600">{{ spellTarget.ipa }}</div>
          <button
            type="button"
            class="btn-bounce tablet-touch-btn mx-auto px-5 py-2 rounded-2xl bg-indigo-100 text-indigo-700 font-extrabold text-sm border border-indigo-200"
            @click="playSpellAudio"
          >
            🔊 听发音
          </button>
        </div>

        <div class="space-y-3">
          <div class="flex items-center justify-center gap-2 flex-wrap py-2">
            <button
              v-for="(ch, idx) in spellChars"
              :key="idx"
              type="button"
              class="w-11 h-12 sm:w-12 sm:h-14 rounded-2xl border-2 font-extrabold text-xl sm:text-2xl flex items-center justify-center transition"
              :class="spellSlotClass(idx)"
              @click="removeSpellSlot(idx)"
            >
              {{ spellSlots[idx] ? spellSlots[idx].ch : '_' }}
            </button>
          </div>

          <div class="flex items-center justify-center gap-2 flex-wrap">
            <button
              v-for="tile in spellTiles"
              :key="tile.id"
              type="button"
              class="btn-bounce tablet-touch-btn w-11 h-11 sm:w-12 sm:h-12 lg:w-[52px] lg:h-[52px] rounded-2xl border-2 font-extrabold text-xl shadow-xs"
              :class="tile.used ? 'bg-stone-100 border-stone-200 text-stone-500' : 'bg-white border-amber-300 text-stone-800 hover:bg-amber-50'"
              :disabled="tile.used || spellLocked"
              @click="pickSpellTile(tile)"
            >
              {{ tile.ch }}
            </button>
          </div>

          <div class="flex justify-center flex-wrap gap-2 pt-1">
            <button
              type="button"
              class="btn-bounce tablet-touch-btn px-4 py-2 rounded-xl bg-amber-100 text-amber-800 text-xs font-extrabold disabled:opacity-50"
              :disabled="spellLocked || spellHintsUsed >= 2"
              @click="hintOneSpellLetter"
            >
              💡 提示一个字母 ({{ 2 - spellHintsUsed }})
            </button>
            <button type="button" class="btn-bounce tablet-touch-btn px-4 py-2 rounded-xl bg-stone-100 text-stone-600 text-xs font-bold" @click="clearSpellSlots">
              清空重拼
            </button>
          </div>
          <div class="min-h-[24px] text-sm font-extrabold" :class="spellFeedback.cls">{{ spellFeedback.text }}</div>
          <div class="hidden sm:block text-[11px] font-bold text-stone-600">支持键盘直接输入字母 a–z，Backspace 退格</div>
        </div>
      </div>
      <div v-else class="text-center text-sm font-bold text-stone-600 py-10">当前词源暂无可拼写的单词</div>
    </div>
</template>

<script setup>
import { ref, reactive, computed, onActivated, onDeactivated, onBeforeUnmount } from 'vue'
import { recordStat, rewardStars, recordVocabReview } from '../../store/app.js'
import { buildGameWordPool } from '../../utils/englishGamePool.js'
import { speak, stopSpeaking, playCorrectSound, playWrongSound } from '../../utils/audio.js'
import { useMathKeyboard } from '../../composables/useMathKeyboard.js'
import { useManagedTimers } from '../../composables/useManagedTimers.js'

const { setTimeoutSafe, clearTimeoutSafe } = useManagedTimers()

const props = defineProps({ active: { type: Boolean, default: false }, buildPoolFor: { type: Function, required: true }, fallbackPool: { type: Array, default: () => [] } })
const SPELL_LEN_FILTERS = [{ id: 'all', label: '全部' }, { id: 'short', label: '短词 2-5' }, { id: 'long', label: '长词 6-12' }]
const spellMode = ref('blank')
const spellLenFilter = ref('all')
const spellTarget = ref(null)
const spellTiles = ref([])
const spellSlots = ref([])
const spellLocked = ref(false)
const spellHintsUsed = ref(0)
const spellFeedback = reactive({ text: '', cls: '' })
let spellTimer = null

const spellChars = computed(() => String(spellTarget.value?.word || '').replace(/[^a-zA-Z]/g, '').toLowerCase().split(''))
function selectSpellMode(m) { spellMode.value = m; nextSpellWord() }
function selectSpellLen(lf) { spellLenFilter.value = lf; nextSpellWord() }
function playSpellAudio() { if (spellTarget.value) speak(spellTarget.value.word, 'en-US', 0.85, `en_${spellTarget.value.word.toLowerCase()}`) }
function spellSlotClass(idx) {
  const slot = spellSlots.value[idx]
  if (!slot) return 'bg-indigo-50 text-indigo-300 border-dashed border-indigo-300'
  if (slot.fixed) return 'bg-emerald-50 text-emerald-700 border-emerald-300'
  return 'bg-indigo-500 text-white border-indigo-600 shadow-sm'
}
function nextSpellWord() {
  clearTimeoutSafe(spellTimer)
  spellLocked.value = false
  spellHintsUsed.value = 0
  spellFeedback.text = ''
  spellFeedback.cls = ''
  const pool = props.buildPoolFor('spell', spellLenFilter.value)
  const usable = pool.length ? pool : buildGameWordPool({ source: 'bank', vocabBank: props.fallbackPool, mode: 'spell', lenFilter: spellLenFilter.value })
  if (!usable.length) { spellTarget.value = null; spellTiles.value = []; spellSlots.value = []; return }
  const picked = usable[Math.floor(Math.random() * usable.length)]
  spellTarget.value = picked
  const letters = picked.word.trim().toLowerCase().split('')
  if (spellMode.value === 'blank' && letters.length >= 3) {
    const blankCount = Math.max(1, Math.min(3, Math.ceil(letters.length * 0.45)))
    const indices = [...Array(letters.length).keys()].sort(() => Math.random() - 0.5).slice(0, blankCount)
    const blankSet = new Set(indices)
    spellSlots.value = letters.map((ch, idx) => (blankSet.has(idx) ? null : { id: `fixed-${idx}`, ch, fixed: true }))
    spellTiles.value = indices.map((idx) => ({ id: `${idx}-${letters[idx]}`, ch: letters[idx], used: false })).sort(() => Math.random() - 0.5)
  } else {
    spellSlots.value = letters.map(() => null)
    spellTiles.value = letters.map((ch, idx) => ({ id: `${idx}-${ch}`, ch, used: false })).sort(() => Math.random() - 0.5)
  }
}
function checkSpellComplete() {
  if (!spellSlots.value.every((s) => s !== null)) return
  if (spellSlots.value.map((s) => s.ch).join('') === spellChars.value.join('')) {
    spellLocked.value = true
    playCorrectSound()
    recordStat('english', true)
    recordVocabReview(spellTarget.value.word, true)
    const reward = spellHintsUsed.value > 0 ? 1 : 3
    rewardStars(reward, 'english')
    spellFeedback.text = `🎉 拼对啦！${spellTarget.value.word} (+${reward}⭐)`
    spellFeedback.cls = 'text-emerald-600'
    playSpellAudio()
    spellTimer = setTimeoutSafe(() => nextSpellWord(), 1200)
  } else {
    playWrongSound()
    recordStat('english', false)
    recordVocabReview(spellTarget.value.word, false)
    spellFeedback.text = '💡 顺序不太对哦，点一下蓝色字母可以退回重拼'
    spellFeedback.cls = 'text-rose-500'
  }
}
function pickSpellTile(tile) {
  if (spellLocked.value || tile.used) return
  const emptyIdx = spellSlots.value.findIndex((s) => s === null)
  if (emptyIdx === -1) return
  tile.used = true
  spellSlots.value[emptyIdx] = tile
  speak(tile.ch, 'en-US', 0.85, `ph_${tile.ch}`)
  checkSpellComplete()
}
function hintOneSpellLetter() {
  if (spellLocked.value || spellHintsUsed.value >= 2 || !spellTarget.value) return
  const emptyIdx = spellSlots.value.findIndex((s) => s === null)
  if (emptyIdx === -1) return
  const want = spellChars.value[emptyIdx]
  let tile = spellTiles.value.find((t) => !t.used && t.ch === want)
  if (!tile) {
    const wrongIdx = spellSlots.value.findIndex((s, i) => s && !s.fixed && s.ch === want && i !== emptyIdx)
    if (wrongIdx >= 0) {
      tile = spellSlots.value[wrongIdx]
      spellSlots.value[wrongIdx] = null
      if (tile) tile.used = false
    } else {
      spellFeedback.text = '💡 当前所需字母已在其他位置，点一下蓝色字母退回哦'
      spellFeedback.cls = 'text-amber-600'
      return
    }
  }
  spellHintsUsed.value++
  tile.used = true
  spellSlots.value[emptyIdx] = { ...tile, fixed: true }
  speak(tile.ch, 'en-US', 0.85, `ph_${tile.ch}`)
  checkSpellComplete()
}
function removeSpellSlot(idx) {
  if (spellLocked.value) return
  const tile = spellSlots.value[idx]
  if (!tile || tile.fixed) return
  tile.used = false
  spellSlots.value[idx] = null
  spellFeedback.text = ''
}
function clearSpellSlots() {
  if (spellLocked.value) return
  spellSlots.value = spellSlots.value.map((s) => (s?.fixed ? s : null))
  spellTiles.value.forEach((t) => { t.used = spellSlots.value.some((s) => s?.fixed && s?.id === t.id) })
  spellFeedback.text = ''
}


useMathKeyboard((e) => {
  if (!props.active || spellLocked.value) return
  if (e.key === 'Backspace') {
    for (let i = spellSlots.value.length - 1; i >= 0; i--) {
      if (spellSlots.value[i] && !spellSlots.value[i].fixed) { e.preventDefault(); removeSpellSlot(i); break }
    }
    return
  }
  if (/^[a-zA-Z]$/.test(e.key)) {
    const tile = spellTiles.value.find((t) => !t.used && t.ch === e.key.toLowerCase())
    if (tile) pickSpellTile(tile)
  }
})
function cleanup() { clearTimeoutSafe(spellTimer); stopSpeaking() }
onActivated(() => { if (spellLocked.value) nextSpellWord() })
onDeactivated(() => cleanup())
onBeforeUnmount(() => cleanup())
defineExpose({ nextSpellWord, removeSpellSlot, pickSpellTile, hasTarget: () => !!spellTarget.value })
</script>
