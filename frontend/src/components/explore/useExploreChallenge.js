// 探索馆 4 种互动挑战（排序 / 真假 / 配对 / 选择）状态与逻辑
import { ref, onBeforeUnmount } from 'vue'
import { playClickSfx, playWrongSound } from '../../utils/audio.js'

export function useExploreChallenge({ activeItem, markCompleted }) {
  const pickedOrder = ref([])
  const shuffledOrderItems = ref([])
  const judgePicked = ref({})
  const judgeState = ref({})
  const matchLeftItems = ref([])
  const matchRightItems = ref([])
  const selectedMatchLeft = ref('')
  const matchedLefts = ref([])
  const matchedRights = ref([])
  const wrongMatchRight = ref('')
  const challengeFeedback = ref('')
  const challengeOk = ref(false)
  let wrongMatchTimer = null

  function cleanup() {
    clearTimeout(wrongMatchTimer)
    wrongMatchTimer = null
  }
  onBeforeUnmount(cleanup)

  function shuffle(arr) {
    const out = [...arr]
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[out[i], out[j]] = [out[j], out[i]]
    }
    return out
  }

  function resetChallengeState(item) {
    cleanup()
    pickedOrder.value = []
    judgePicked.value = {}
    judgeState.value = {}
    selectedMatchLeft.value = ''
    matchedLefts.value = []
    matchedRights.value = []
    wrongMatchRight.value = ''
    challengeFeedback.value = ''
    challengeOk.value = false
    if (!item) return
    if (item.challenge?.type === 'order') {
      shuffledOrderItems.value = shuffle(item.challenge.items || [])
    } else if (item.challenge?.type === 'match') {
      const pairs = item.challenge.pairs || []
      matchLeftItems.value = shuffle(pairs.map((p) => p.left))
      matchRightItems.value = shuffle(pairs.map((p) => p.right))
    }
  }

function resetOrder() {
  pickedOrder.value = []
  challengeFeedback.value = ''
}

function pickOrderItem(item) {
  if (!activeItem.value || challengeOk.value || pickedOrder.value.includes(item)) return
  playClickSfx()
  pickedOrder.value.push(item)
  const expected = activeItem.value.challenge.items || []
  if (pickedOrder.value.length === expected.length) {
    const ok = expected.every((v, idx) => pickedOrder.value[idx] === v)
    if (ok) {
      markCompleted('顺序全对')
    } else {
      challengeOk.value = false
      playWrongSound()
      challengeFeedback.value = '💡 顺序有一点不对哦，点右上角「重排」再试一次！'
    }
  }
}

function answerJudge(idx, choice) {
  if (!activeItem.value || challengeOk.value || judgeState.value[idx] === 'ok') return
  const st = activeItem.value.challenge.statements[idx]
  judgePicked.value = { ...judgePicked.value, [idx]: choice }
  if (choice === st.isTrue) {
    playClickSfx()
    judgeState.value = { ...judgeState.value, [idx]: 'ok' }
    const allOk = activeItem.value.challenge.statements.every((_, i) => judgeState.value[i] === 'ok')
    if (allOk) markCompleted('全部判断正确')
  } else {
    playWrongSound()
    judgeState.value = { ...judgeState.value, [idx]: 'bad' }
  }
}

function matchLeftClass(left) {
  if (matchedLefts.value.includes(left)) return 'bg-emerald-100 border-emerald-400 text-emerald-800 opacity-80'
  if (selectedMatchLeft.value === left) return 'bg-teal-500 border-teal-600 text-white shadow-sm'
  return 'bg-white border-amber-300 text-stone-800 hover:bg-amber-100'
}

function matchRightClass(right) {
  if (matchedRights.value.includes(right)) return 'bg-emerald-100 border-emerald-400 text-emerald-800 opacity-80'
  if (wrongMatchRight.value === right) return 'bg-rose-100 border-rose-400 text-rose-700 animate-shake'
  return 'bg-white border-sky-300 text-stone-800 hover:bg-sky-50'
}

function pickMatchLeft(left) {
  if (matchedLefts.value.includes(left)) return
  playClickSfx()
  selectedMatchLeft.value = left
  wrongMatchRight.value = ''
}

function pickMatchRight(right) {
  if (challengeOk.value || matchedRights.value.includes(right) || !selectedMatchLeft.value) return
  const pair = (activeItem.value?.challenge?.pairs || []).find((p) => p.left === selectedMatchLeft.value)
  if (pair && pair.right === right) {
    playClickSfx()
    matchedLefts.value = [...matchedLefts.value, pair.left]
    matchedRights.value = [...matchedRights.value, pair.right]
    selectedMatchLeft.value = ''
    wrongMatchRight.value = ''
    if (matchedLefts.value.length === (activeItem.value.challenge.pairs || []).length) {
      markCompleted('全部配对成功')
    }
  } else {
    playWrongSound()
    wrongMatchRight.value = right
    clearTimeout(wrongMatchTimer)
    wrongMatchTimer = setTimeout(() => {
      if (wrongMatchRight.value === right) wrongMatchRight.value = ''
    }, 550)
  }
}

function answerQuiz(opt, idx) {
  if (!activeItem.value || challengeOk.value) return
  const ans = activeItem.value.challenge.answer
  const isRight = typeof ans === 'number' ? idx === ans : opt === ans
  if (isRight) {
    markCompleted(activeItem.value.challenge.explain || '答对啦')
  } else {
    challengeOk.value = false
    playWrongSound()
    challengeFeedback.value = '💡 再看看左边的探索小卡片哦！'
  }
}

  return {
    pickedOrder, shuffledOrderItems, judgePicked, judgeState, matchLeftItems, matchRightItems,
    selectedMatchLeft, matchedLefts, matchedRights, wrongMatchRight, challengeFeedback, challengeOk,
    shuffle, resetChallengeState, resetOrder, pickOrderItem, answerJudge,
    matchLeftClass, matchRightClass, pickMatchLeft, pickMatchRight, answerQuiz, cleanup,
  }
}
