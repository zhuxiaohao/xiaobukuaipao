// =========================================================================
// store/gamification.js —— 宠物养成、徽章、每日任务、错题复习与家庭排行榜
// DAG 层级：依赖 store/state.js、store/sync.js、store/ledger.js
// =========================================================================
import { computed } from 'vue'
import { playCelebrateSound } from '../utils/audio.js'
import { calcStreak, petInfo, newlyEarnedBadges, DAILY_QUESTS } from '../utils/game.js'
import { normalizePetState, applyExpGain, PET_FOOD_DEFS } from '../utils/petEngine.js'
import { addDaysStr } from '../utils/daily.js'
import { showToast, launchConfetti } from './ui.js'
import { store, todayStr, ensureDailyExtra } from './state.js'
import { saveProfile, getLocalAccounts } from './sync.js'
import { appendLedger, hasEventKey, markEventKey, registerLedgerHooks } from './ledger.js'

export const streakDays = computed(() => calcStreak(store.profile?.historyDates || [], todayStr()))
export const petState = computed(() => petInfo(store.profile?.pet || {}))
export const dailyQuests = computed(() => {
  const p = store.profile
  if (!p) return []
  const today = todayStr()
  const dr = p.dailyRecords?.[today] || {}
  const rightToday = Object.values(dr).reduce((sum, s) => sum + (s?.correct_count || 0), 0)
  const extra = p.dailyExtra?.date === today ? p.dailyExtra : { monsters: 0, practice: false }
  const claimed = p.claimedQuests?.date === today && Array.isArray(p.claimedQuests.ids) ? p.claimedQuests.ids : []
  const progress = {
    practice: extra.practice ? 1 : 0,
    right10: Math.min(10, rightToday),
    monster: Math.min(1, extra.monsters || 0),
  }
  return DAILY_QUESTS.map((q) => ({
    ...q,
    current: progress[q.id] ?? 0,
    done: (progress[q.id] ?? 0) >= q.target,
    claimed: claimed.includes(q.id),
  }))
})

export function gainPetExp(amount, moodDelta = 0) {
  const p = store.profile
  if (!p) return null
  const result = applyExpGain(p.pet || {}, amount, moodDelta)
  p.pet = result.nextState
  if (result.didEvolve) {
    store.petEvolutionStage = result.toStage
  } else if (result.didLevelUp) {
    showToast(`🎉 小步龙升到 Lv.${result.toLevel} 啦！`)
  }
  return result
}

export function checkBadges() {
  const p = store.profile
  if (!p) return []
  if (!Array.isArray(p.badges)) p.badges = []
  const streak = calcStreak(p.historyDates || [], todayStr())
  const earned = newlyEarnedBadges(p, streak)
  if (!earned.length) return []
  const now = new Date().toISOString()
  for (const b of earned) p.badges.push({ id: b.id, time: now })
  showToast(`🏅 获得新徽章：${earned.map((b) => `${b.icon}${b.name}`).join('、')}`)
  if (earned.some((b) => ['streak3', 'streak7', 'stars_100', 'pet_lv3'].includes(b.id))) launchConfetti()
  saveProfile()
  return earned
}

// 注册账本回调，保持严格单向无环依赖
registerLedgerHooks({
  onGainPetExp: gainPetExp,
  onCheckBadges: checkBadges,
})

export function rewardPetFromActivity({ rawExp = 10, subject = null, moodDelta = 8 } = {}) {
  const p = store.profile
  if (!p) return null
  const result = gainPetExp(rawExp, moodDelta)
  if (!result) return null
  const foodMap = { math: 'math_fruit', chinese: 'chinese_leaf', english: 'english_candy' }
  const foodCode = foodMap[subject]
  if (foodCode && p.pet?.inventory && p.pet.inventory[foodCode] !== undefined) {
    p.pet.inventory[foodCode] += 1
  }
  checkBadges()
  saveProfile()
  return { ...result, droppedFood: foodCode || null }
}

export function clearPetEvolutionCelebration() {
  store.petEvolutionStage = null
}

export function petTouchHead() {
  const p = store.profile
  if (!p) return { moodGained: false }
  const today = todayStr()
  p.pet = normalizePetState(p.pet || {})
  let moodGained = false
  if (p.pet.lastPettedDate !== today) {
    p.pet.lastPettedDate = today
    p.pet.mood = Math.min(100, Math.max(40, p.pet.mood + 5))
    moodGained = true
  }
  p.pet.lastInteractAt = new Date().toISOString()
  saveProfile()
  return { moodGained, mood: p.pet.mood }
}

export function addPetExp(amount) {
  gainPetExp(amount)
  checkBadges()
  saveProfile()
}

export function noteMonsterDefeated() {
  const p = store.profile
  if (!p) return
  const extra = ensureDailyExtra(p)
  extra.monsters = (extra.monsters || 0) + 1
  if (!p.counters) p.counters = {}
  p.counters.monsters = (p.counters.monsters || 0) + 1
  gainPetExp(4)
  checkBadges()
  saveProfile()
}

export function applyReviewResult(wrongId, isRight) {
  const p = store.profile
  if (!p || !Array.isArray(p.wrongQuestions)) return
  const q = p.wrongQuestions.find((x) => x.id === wrongId)
  if (!q) return
  const today = todayStr()
  if (!q.review) q.review = { stage: 0, interval: 0, dueDate: today, mastered: false }
  if (isRight) {
    const stage = (q.review.stage || 0) + 1
    const interval = [1, 3, 7, 15][Math.min(stage - 1, 3)]
    q.review = { stage, interval, dueDate: addDaysStr(today, interval), mastered: stage >= 4 }
    if (!p.counters) p.counters = {}
    p.counters.reviews = (p.counters.reviews || 0) + 1
    gainPetExp(1)
  } else {
    q.review = { stage: 0, interval: 0, dueDate: today, mastered: false }
    q.wrongCount = (q.wrongCount || 1) + 1
  }
  checkBadges()
  saveProfile()
}

export function recordDailyPractice(correct, total) {
  const p = store.profile
  if (!p) return
  const today = todayStr()
  if (!p.dailyPractice) p.dailyPractice = {}
  const firstTimeToday = !p.dailyPractice[today]?.completed
  p.dailyPractice[today] = { completed: true, correct, total, time: new Date().toISOString() }
  const keys = Object.keys(p.dailyPractice).sort()
  while (keys.length > 30) delete p.dailyPractice[keys.shift()]
  const extra = ensureDailyExtra(p)
  extra.practice = true
  if (!p.counters) p.counters = {}
  if (firstTimeToday) {
    p.counters.practiceDone = (p.counters.practiceDone || 0) + 1
    gainPetExp(6)
  }
  checkBadges()
  saveProfile()
}

export function claimQuest(id) {
  const p = store.profile
  if (!p) return false
  const quest = dailyQuests.value.find((q) => q.id === id)
  if (!quest || !quest.done || quest.claimed) return false
  const today = todayStr()
  if (!p.claimedQuests || p.claimedQuests.date !== today) p.claimedQuests = { date: today, ids: [] }
  const refKey = `quest:${today}:${id}`
  if (!p.claimedQuests.ids.includes(id)) p.claimedQuests.ids.push(id)
  if (!hasEventKey(p, refKey)) {
    p.stars = Math.max(0, (p.stars || 0) + quest.reward)
    markEventKey(p, refKey)
    appendLedger(p, quest.reward, `每日任务：${quest.name}`, refKey)
    if (!p.counters) p.counters = {}
    p.counters.totalStars = (p.counters.totalStars || 0) + quest.reward
    gainPetExp(Math.max(1, Math.round(quest.reward / 2)))
  }
  playCelebrateSound()
  launchConfetti()
  showToast(`🎁 领取成功：+${quest.reward}⭐`)
  checkBadges()
  saveProfile()
  return true
}

export function feedPet(foodCode = null) {
  const p = store.profile
  if (!p) return { ok: false, reason: '未登录' }
  const today = todayStr()
  p.pet = normalizePetState(p.pet || {})
  const avail = foodCode
    ? PET_FOOD_DEFS.find((f) => f.code === foodCode && (p.pet.inventory?.[f.code] || 0) > 0)
    : PET_FOOD_DEFS.find((f) => (p.pet.inventory?.[f.code] || 0) > 0)
  if (avail) {
    p.pet.inventory[avail.code] -= 1
    const res = gainPetExp(avail.exp, avail.mood)
    checkBadges()
    saveProfile()
    return { ok: true, mode: 'food', food: avail, expGained: res?.expGained || avail.exp, moodBonus: !!res?.moodBonusApplied }
  }
  if (foodCode) {
    return { ok: false, reason: '这个食物用完啦，再去学习赢一点吧' }
  }
  if (p.pet.lastFedDate === today) {
    return { ok: false, reason: '今天已经喂过啦，去做题赢小果吧' }
  }
  p.pet.lastFedDate = today
  const res = gainPetExp(15, 10)
  checkBadges()
  saveProfile()
  return { ok: true, mode: 'free', expGained: res?.expGained || 15, moodBonus: !!res?.moodBonusApplied }
}

export function getFamilyLeaderboard() {
  const accounts = getLocalAccounts()
  const map = new Map()
  const today = todayStr()

  for (const [username, acc] of Object.entries(accounts)) {
    const children = acc?.children && typeof acc.children === 'object' ? Object.values(acc.children) : []
    if (children.length) {
      for (const prof of children) {
        if (!prof) continue
        const cid = prof.childId || 'default'
        const key = `${username}::${cid}`
        map.set(key, {
          username: key,
          nickname: `${prof.avatar || '🦁'} ${prof.nickname || username}`,
          stars: prof.stars || 0,
          streak: calcStreak(prof.historyDates || [], today),
        })
      }
    } else if (acc?.profile) {
      const prof = acc.profile
      const cid = prof.childId || 'default'
      const key = `${username}::${cid}`
      map.set(key, {
        username: key,
        nickname: `${prof.avatar || '🦁'} ${prof.nickname || username}`,
        stars: prof.stars || 0,
        streak: calcStreak(prof.historyDates || [], today),
      })
    }
  }

  if (store.session && Array.isArray(store.childrenList)) {
    for (const c of store.childrenList) {
      const key = `${store.session.username}::${c.id}`
      if (!map.has(key)) {
        map.set(key, {
          username: key,
          nickname: `${c.avatar || '🦁'} ${c.nickname || store.session.username}`,
          stars: c.stars || 0,
          streak: 0,
        })
      }
    }
  }

  if (store.session && store.profile) {
    const cur = store.profile
    const key = `${store.session.username}::${cur.childId || 'default'}`
    map.set(key, {
      username: key,
      nickname: `${cur.avatar || '🦁'} ${cur.nickname || store.session.username}`,
      stars: cur.stars || 0,
      streak: calcStreak(cur.historyDates || [], today),
    })
  }
  return [...map.values()].sort((a, b) => b.stars - a.stars || b.streak - a.streak).slice(0, 8)
}
