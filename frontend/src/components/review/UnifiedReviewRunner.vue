<template>
  <Transition name="modal-fade">
  <div v-if="open" class="fixed inset-0 z-[80] bg-stone-900/50 flex items-center justify-center p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]" role="dialog" aria-modal="true" aria-label="今日必复习">
    <div class="w-full max-w-xl bg-white rounded-3xl border-2 border-indigo-200 shadow-xl p-5 space-y-4 max-h-[90dvh] overflow-y-auto">
      <div class="flex items-center justify-between gap-3">
        <div>
          <h3 class="text-lg font-extrabold text-indigo-900">⚡ 今日必复习</h3>
          <p class="text-xs text-stone-500 mt-0.5">3 分钟混合快刷 · 数学 / 语文 / 英语三科交替</p>
        </div>
        <button type="button" class="w-11 h-11 rounded-2xl bg-stone-100 text-stone-500 font-extrabold text-lg" aria-label="关闭" @click="onClose">✕</button>
      </div>

      <template v-if="!finished">
        <div class="flex items-center justify-between text-xs font-bold text-stone-500">
          <span>第 {{ index + 1 }} / {{ queue.length }} 题</span>
          <span>已答对 {{ correct }} 题</span>
        </div>
        <div class="h-2.5 rounded-full bg-stone-100 overflow-hidden">
          <div class="h-full rounded-full bg-indigo-500 transition-[width] duration-300 ease-out" :style="{ width: `${Math.round((index / Math.max(1, queue.length)) * 100)}%` }" />
        </div>

        <Transition name="quiz-slide" mode="out-in">
        <div v-if="current" :key="`${current.id || 'r'}-${index}`" class="rounded-2xl border-2 border-indigo-100 bg-indigo-50/60 p-4 space-y-3">
          <div class="flex items-center gap-2">
            <span class="text-xs font-extrabold px-2.5 py-1 rounded-full bg-white text-indigo-700 border border-indigo-200">{{ subjectLabel(current.subject) }}</span>
            <span class="text-xs font-bold text-stone-500">第 {{ current.srsStage + 1 }} 阶 · 艾宾浩斯复习</span>
          </div>
          <div class="text-base sm:text-lg font-extrabold text-stone-800">{{ current.prompt }}</div>
          <WrongVisualPreview v-if="current.visual" :visual="current.visual" :reveal-answer="locked" />

          <div v-if="current.kind === 'dictation' || current.kind === 'vocab' || current.audioKey || current.audioText" class="flex flex-wrap items-center gap-2">
            <button type="button" class="btn-bounce tablet-touch-btn min-h-[44px] px-4 py-2 rounded-2xl bg-white border-2 border-indigo-200 text-indigo-700 font-extrabold text-sm" @click="playPrompt(current)">🔊 听读音</button>
            <span class="text-xs text-stone-500">{{ current.kind === 'dictation' || current.kind === 'vocab' ? '听到后输入或拼出答案' : '点击可重听题目发音' }}</span>
          </div>

          <div v-if="isLegacyVisualSelfCheck(current)" class="space-y-3 rounded-2xl bg-amber-50 border-2 border-amber-200 p-3.5">
            <p class="text-xs sm:text-sm font-bold text-amber-800">
              🖼️ 这道是旧版本保存的看图题，当时未记录配图；可查看参考答案并直接推进复习进度
            </p>
            <div class="rounded-xl bg-white border border-amber-200 px-3 py-2 text-sm text-stone-700 space-y-1">
              <div><span class="font-extrabold text-amber-700">参考答案：</span><span class="font-extrabold text-stone-900">{{ current.answer }}</span></div>
              <div v-if="current.explanation" class="text-xs text-stone-500">{{ current.explanation }}</div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                class="btn-bounce tablet-touch-btn min-h-[48px] px-3 py-2.5 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm"
                :disabled="locked"
                @click="submit(current.answer)"
              >✅ 我已经掌握了（进入下一复习阶段）</button>
              <button
                type="button"
                class="btn-bounce tablet-touch-btn min-h-[48px] px-3 py-2.5 rounded-2xl bg-white border-2 border-amber-300 text-amber-800 font-extrabold text-sm"
                :disabled="locked"
                @click="submit('__skip_wrong__')"
              >🔁 明天再提醒我</button>
            </div>
          </div>
          <div v-else-if="current.options && current.options.length" class="grid grid-cols-2 gap-2">
            <button
              v-for="(opt, oi) in current.options"
              :key="oi"
              type="button"
              class="min-h-[48px] px-3 py-2.5 rounded-2xl border-2 font-extrabold text-sm"
              :class="optionClass(opt)"
              :disabled="locked"
              @click="submit(String(opt))"
            >{{ opt }}</button>
          </div>
          <div v-else class="flex flex-col sm:flex-row gap-2">
            <input
              v-model="typed"
              type="text"
              class="flex-1 min-h-[48px] px-4 rounded-2xl border-2 border-indigo-200 bg-white font-bold text-stone-800 outline-none focus:border-indigo-400 focus-visible:ring-2 focus-visible:ring-indigo-300"
              placeholder="输入你的答案"
              :disabled="locked"
              @keyup.enter="submit(typed)"
            >
            <button type="button" class="min-h-[48px] px-5 py-2.5 rounded-2xl bg-indigo-500 text-white font-extrabold text-sm" :disabled="locked" @click="submit(typed)">提交</button>
          </div>

          <div v-if="locked" class="rounded-2xl px-3 py-2.5 text-sm font-bold" :class="feedbackOk ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'">
            {{ feedback }}
          </div>
        </div>
        </Transition>

        <button v-if="locked" type="button" class="w-full min-h-[48px] py-3 rounded-2xl bg-indigo-600 text-white font-extrabold text-sm" @click="next">
          {{ index + 1 >= queue.length ? '查看复习成果' : '下一题 →' }}
        </button>
      </template>

      <div v-else class="text-center space-y-3 py-4">
        <div class="text-5xl">🎉</div>
        <div class="text-xl font-extrabold text-indigo-900">复习完成！</div>
        <p class="text-sm text-stone-600">共完成 {{ queue.length }} 题，答对 {{ correct }} 题<span v-if="earnedStars > 0">，获得 {{ earnedStars }} 颗星与宠物经验</span>。</p>
        <p v-if="alreadyClaimed" class="text-xs font-extrabold text-amber-600">今日复习奖励已领取，多复习一遍记得更牢！</p>
        <button type="button" class="w-full min-h-[48px] py-3 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm" @click="onClose">太棒啦，继续学习</button>
      </div>
    </div>
  </div>
  </Transition>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { store, todayStr, ensureDailyExtra } from '../../store/state.js'
import { saveProfile, recordStat } from '../../store/app.js'
import { rewardStars } from '../../store/ledger.js'
import { applyReviewResult } from '../../utils/srsEngine.js'
import { speak, stopSpeaking, playCorrectSound, playWrongSound, playCelebrateSound } from '../../utils/audio.js'
import { useDialogA11y } from '../../composables/useDialogA11y.js'
import { defineResilientAsyncTab } from '../../utils/asyncTab.js'
import { isMissingRequiredVisual } from '../../utils/wrongQuestionUtils.js'
import { normalizeFill } from '../../utils/papers/fillNormalize.js'

const WrongVisualPreview = defineResilientAsyncTab(() => import('../math-paper/WrongVisualPreview.vue'))

function isLegacyVisualSelfCheck(item) {
  return Boolean(item && (item.reviewMode === 'self_check' || isMissingRequiredVisual(item)))
}

const props = defineProps({
  open: { type: Boolean, default: false },
  queue: { type: Array, default: () => [] },
})
const emit = defineEmits(['close', 'done'])

const index = ref(0)
const correct = ref(0)
const locked = ref(false)
const feedbackOk = ref(false)
const feedback = ref('')
const typed = ref('')
const finished = ref(false)
const earnedStars = ref(0)
const alreadyClaimed = ref(false)

const current = computed(() => props.queue?.[index.value] || null)

function subjectLabel(subject) {
  return subject === 'math' ? '🔢 数学' : subject === 'chinese' ? '📖 语文' : '🔤 英语'
}

function playPrompt(item) {
  if (!item) return
  stopSpeaking()
  const text = item.audioText || item.word || item.answer
  const lang = item.audioLang || (item.subject === 'english' ? 'en-US' : 'zh-CN')
  speak(text, lang, 0.85, item.audioKey || null)
}

function optionClass(opt) {
  if (!locked.value) return 'bg-white border-indigo-200 text-stone-800'
  const ans = String(current.value?.answer || '')
  if (String(opt) === ans) return 'bg-emerald-100 border-emerald-400 text-emerald-800'
  if (String(opt) === String(picked.value)) return 'bg-rose-100 border-rose-400 text-rose-700'
  return 'bg-stone-50 border-stone-200 text-stone-400'
}

const picked = ref('')

function normalizeAnswer(text) {
  return normalizeFill(text)
}

function submit(value) {
  if (locked.value || !current.value) return
  stopSpeaking()
  const answer = String(value || '').trim()
  picked.value = answer
  const ok = normalizeAnswer(current.value.answer) === normalizeAnswer(answer)
  locked.value = true
  feedbackOk.value = ok
  applyReviewResult(store.profile, current.value, ok, todayStr())
  if (current.value.subject) recordStat(current.value.subject, ok)
  if (ok) {
    correct.value++
    playCorrectSound()
    const nextStage = Math.min(5, (Number(current.value.srsStage) || 0) + 1)
    feedback.value = `🎉 答对啦！下次复习：${nextStage >= 5 ? '已征服归档' : '按艾宾浩斯节律安排'}`
  } else {
    playWrongSound()
    feedback.value = `💡 正确答案是：${current.value.answer}，明天再复习一次哦`
  }
  const extra = ensureDailyExtra(store.profile)
  if (extra) extra.srsReviewCount = (Number(extra.srsReviewCount) || 0) + 1
  saveProfile()
}

function next() {
  stopSpeaking()
  typed.value = ''
  picked.value = ''
  locked.value = false
  feedback.value = ''
  if (index.value + 1 >= (props.queue?.length || 0)) {
    finish()
  } else {
    index.value++
    playPrompt(current.value)
  }
}

function finish() {
  finished.value = true
  const rawStars = correct.value > 0 ? Math.min(6, Math.ceil(correct.value / 2)) : 0
  let granted = false
  if (rawStars > 0) {
    granted = rewardStars(rawStars, null, {
      refKey: `srs-review:${todayStr()}`,
      reason: '跨学科艾宾浩斯复习奖励',
    })
  }
  earnedStars.value = granted ? rawStars : 0
  alreadyClaimed.value = rawStars > 0 && !granted
  playCelebrateSound()
  emit('done', { total: props.queue?.length || 0, correct: correct.value, stars: earnedStars.value })
  saveProfile()
}

function onClose() {
  stopSpeaking()
  emit('close')
}

watch(() => props.open, (open) => {
  if (open) {
    index.value = 0
    correct.value = 0
    locked.value = false
    typed.value = ''
    picked.value = ''
    feedback.value = ''
    finished.value = false
    earnedStars.value = 0
    alreadyClaimed.value = false
    playPrompt(current.value)
  } else {
    stopSpeaking()
  }
})

useDialogA11y(computed(() => props.open), onClose)
onBeforeUnmount(() => stopSpeaking())
</script>
