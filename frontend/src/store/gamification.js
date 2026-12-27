// =========================================================================
// store/gamification.js —— 宠物养成、徽章、每日任务、错题复习与家庭排行榜
// DAG 层级：依赖 store/state.js、store/sync.js、store/ledger.js
// =========================================================================
import { computed } from 'vue'
import { playCelebrateSound } from '../utils/audio.js'
import { calcStreak, petInfo, newlyEarnedBadges, getDailyQuests, ALL_QUESTS_BONUS_STARS } from '../utils/game.js'
import {
  normalizePetState,
  applyExpGain,
  PET_FOOD_DEFS,
  PET_ROOM_THEMES,
  PET_ACCESSORIES,
  PET_SPECIES_CATALOG,
  getNewlyUnlockedSpecies,
  getSpeciesConfig,
} from '../utils/petEngine.js'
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
  return getDailyQuests(p, todayStr())
})

export const allDailyQuestsDone = computed(() => dailyQuests.value.length === 3 && dailyQuests.value.every((q) => q.claimed))
export const allDailyQuestsBonusClaimed = computed(() => {
  const p = store.profile
  const today = todayStr()
  return p?.claimedQuests?.date === today && Boolean(p.claimedQuests.bonusClaimed)
})

export function gainPetExp(amount, moodDelta = 0, subject = null) {
  const p = store.profile
  if (!p) return null
  const result = applyExpGain(p.pet || {}, amount, moodDelta, new Date(), { subject })
  p.pet = result.nextState
  if (result.didEvolve) {
    store.petEvolutionStage = result.toStage
  } else if (result.didLevelUp) {
    showToast(`🎉 ${p.pet.name || '小步龙'} 升到 Lv.${result.toLevel} 啦！`)
  }
  return result
}

export function checkPetSpeciesUnlocks() {
  const p = store.profile
  if (!p) return []
  const streak = calcStreak(p.historyDates || [], todayStr())
  p.pet = normalizePetState(p.pet || {})
  const newly = getNewlyUnlockedSpecies(p.pet, p, streak)
  if (!newly.length) return []
  p.pet.unlockedSpecies = Array.from(new Set([...p.pet.unlockedSpecies, ...newly]))
  const labels = newly.map((id) => {
    const cfg = getSpeciesConfig(id)
    return `${cfg.emoji}${cfg.name}`
  }).join('、')
  showToast(`🎊 解锁新伙伴：${labels}！去图鉴切换吧！`)
  launchConfetti()
  saveProfile()
  return newly
}

export function checkBadges() {
  const p = store.profile
  if (!p) return []
  if (!Array.isArray(p.badges)) p.badges = []
  checkPetSpeciesUnlocks()
  const streak = calcStreak(p.historyDates || [], todayStr())
  const earned = newlyEarnedBadges(p, streak)
  if (!earned.length) return []
  const now = new Date().toISOString()
  for (const b of earned) p.badges.push({ id: b.id, time: now })
  playCelebrateSound()
  launchConfetti()
  showToast(`🏅 获得新勋章：${earned.map((b) => `${b.icon}${b.name}`).join('、')}`)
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
  const result = gainPetExp(rawExp, moodDelta, subject)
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

export function switchPetSpecies(speciesId) {
  const p = store.profile
  if (!p || !PET_SPECIES_CATALOG.some((s) => s.id === speciesId)) return false
  p.pet = normalizePetState(p.pet || {})
  if (!p.pet.unlockedSpecies.includes(speciesId)) return false
  const cfg = getSpeciesConfig(speciesId)
  p.pet.speciesExp[p.pet.activeSpecies] = p.pet.totalExp
  p.pet.activeSpecies = speciesId
  p.pet.name = cfg.name
  p.pet = normalizePetState(p.pet)
  showToast(`✨ 已切换伙伴：${cfg.emoji} ${cfg.name}`)
  saveProfile()
  return true
}

export function buyPetFood(foodCode) {
  const p = store.profile
  const food = PET_FOOD_DEFS.find((f) => f.code === foodCode && f.cost > 0)
  if (!p || !food) return { ok: false, reason: '食物不存在' }
  if ((p.stars || 0) < food.cost) return { ok: false, reason: '星星不够哦' }
  p.stars -= food.cost
  p.pet = normalizePetState(p.pet || {})
  p.pet.inventory[food.code] = (p.pet.inventory[food.code] || 0) + 1
  appendLedger(p, -food.cost, `兑换宠物美食：${food.name}`, `petfood:${Date.now()}:${food.code}`)
  showToast(`😋 获得 ${food.emoji} ${food.name} ×1`)
  saveProfile()
  return { ok: true }
}

export function buyOrEquipRoomTheme(themeId) {
  const p = store.profile
  const theme = PET_ROOM_THEMES.find((t) => t.id === themeId)
  if (!p || !theme) return { ok: false, reason: '主题不存在' }
  p.pet = normalizePetState(p.pet || {})
  if (!p.pet.unlockedDecor.includes(theme.id)) {
    if ((p.stars || 0) < theme.cost) return { ok: false, reason: '星星不够哦' }
    p.stars -= theme.cost
    p.pet.unlockedDecor.push(theme.id)
    appendLedger(p, -theme.cost, `解锁小屋主题：${theme.name}`, `pettheme:${theme.id}`)
    showToast(`🏡 解锁并换上「${theme.name}」！`)
  } else {
    showToast(`🏡 已切换小屋：${theme.name}`)
  }
  p.pet.roomTheme = theme.id
  saveProfile()
  return { ok: true }
}

export function buyOrEquipAccessory(accId) {
  const p = store.profile
  const acc = PET_ACCESSORIES.find((a) => a.id === accId)
  if (!p || !acc) return { ok: false, reason: '配饰不存在' }
  p.pet = normalizePetState(p.pet || {})
  if (!p.pet.unlockedAccessories.includes(acc.id)) {
    if ((p.stars || 0) < acc.cost) return { ok: false, reason: '星星不够哦' }
    p.stars -= acc.cost
    p.pet.unlockedAccessories.push(acc.id)
    appendLedger(p, -acc.cost, `解锁宠物配饰：${acc.name}`, `petacc:${acc.id}`)
    showToast(`${acc.emoji} 解锁并佩戴「${acc.name}」！`)
    p.pet.accessories[p.pet.activeSpecies] = acc.id
  } else if (p.pet.accessories[p.pet.activeSpecies] === acc.id) {
    delete p.pet.accessories[p.pet.activeSpecies]
    showToast(`已取下「${acc.name}」`)
  } else {
    p.pet.accessories[p.pet.activeSpecies] = acc.id
    showToast(`${acc.emoji} 已佩戴「${acc.name}」`)
  }
  saveProfile()
  return { ok: true }
}

export function clearPetEvolutionCelebration() {
  store.petEvolutionStage = null
}

export function petTouchHead() {
  const p = store.profile
  if (!p) return { moodGained: false }
  const today = todayStr()
  p.pet = normalizePetState(p.pet || {})
  const extra = ensureDailyExtra(p)
  extra.petFeedCount = (extra.petFeedCount || 0) + 1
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
  p.counters.wrongCleared = (p.counters.wrongCleared || 0) + 1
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
  p.dailyPractice[today] = { completed: true, done: total, correct, total, time: new Date().toISOString() }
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

export function claimAllQuestsBonus() {
  const p = store.profile
  if (!p) return false
  const today = todayStr()
  if (!allDailyQuestsDone.value || allDailyQuestsBonusClaimed.value) return false
  if (!p.claimedQuests || p.claimedQuests.date !== today) p.claimedQuests = { date: today, ids: [], bonusClaimed: false }
  p.claimedQuests.bonusClaimed = true
  const refKey = `quest_bonus:${today}`
  if (!hasEventKey(p, refKey)) {
    p.stars = Math.max(0, (p.stars || 0) + ALL_QUESTS_BONUS_STARS)
    markEventKey(p, refKey)
    appendLedger(p, ALL_QUESTS_BONUS_STARS, '每日全勤宝箱奖励', refKey)
    if (!p.counters) p.counters = {}
    p.counters.totalStars = (p.counters.totalStars || 0) + ALL_QUESTS_BONUS_STARS
    gainPetExp(12, 30)
  }
  playCelebrateSound()
  launchConfetti()
  showToast(`🎁 全勤宝箱开启：+${ALL_QUESTS_BONUS_STARS}⭐ + 宠物好心情！`)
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
    const extra = ensureDailyExtra(p)
    extra.petFeedCount = (extra.petFeedCount || 0) + 1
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
  const extra = ensureDailyExtra(p)
  extra.petFeedCount = (extra.petFeedCount || 0) + 1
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
