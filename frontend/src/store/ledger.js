// =========================================================================
// store/ledger.js —— 星星账本、幂等键校验、成长路线加点与兑换审批
// DAG 层级：仅依赖 store/state.js 与 store/sync.js
// 通过 registerLedgerHooks 解耦宠物经验/徽章检测，彻底切断循环依赖
// =========================================================================
import { SUBJECT_LABELS } from '../data/curriculum.js'
import { playCelebrateSound } from '../utils/audio.js'
import { showToast, launchConfetti } from './ui.js'
import { store } from './state.js'
import { saveProfile } from './sync.js'

const hooks = {
  onGainPetExp: null,
  onCheckBadges: null,
}

export function registerLedgerHooks({ onGainPetExp, onCheckBadges } = {}) {
  if (typeof onGainPetExp === 'function') hooks.onGainPetExp = onGainPetExp
  if (typeof onCheckBadges === 'function') hooks.onCheckBadges = onCheckBadges
}

export function appendLedger(p, delta, reason, refKey = '') {
  if (!Array.isArray(p.starLedger)) p.starLedger = []
  p.starLedger.unshift({
    id: `led_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    delta,
    balanceAfter: p.stars,
    reason: reason || (delta >= 0 ? '学习奖励' : '积分兑换'),
    refKey: String(refKey || ''),
    time: new Date().toISOString(),
  })
  if (p.starLedger.length > 300) p.starLedger.length = 300
}

export function hasEventKey(p, refKey) {
  if (!refKey) return false
  if (!Array.isArray(p.rewardEventKeys)) p.rewardEventKeys = []
  return p.rewardEventKeys.includes(refKey)
}

export function markEventKey(p, refKey) {
  if (!refKey) return
  if (!Array.isArray(p.rewardEventKeys)) p.rewardEventKeys = []
  if (!p.rewardEventKeys.includes(refKey)) p.rewardEventKeys.push(refKey)
  if (p.rewardEventKeys.length > 500) p.rewardEventKeys.splice(0, p.rewardEventKeys.length - 500)
}

export function addSkillPointInternal(p, track, delta = 1) {
  if (!track) return
  const mapKey = track === 'chinese' ? 'language' : track
  if (!p.skillPoints) p.skillPoints = { math: 0, language: 0, english: 0, science: 0, creative: 0 }
  if (p.skillPoints[mapKey] !== undefined) {
    p.skillPoints[mapKey] = Math.max(0, (p.skillPoints[mapKey] || 0) + delta)
  }
}

export function rewardStars(amount, subject = null, meta = {}) {
  const p = store.profile
  if (!p) return false
  const num = Number(amount) || 0
  if (num === 0) return false
  const refKey = meta?.refKey ? String(meta.refKey) : ''
  if (num > 0 && refKey && hasEventKey(p, refKey)) return false

  p.stars = Math.max(0, (p.stars || 0) + num)
  if (refKey) markEventKey(p, refKey)
  const reason = meta?.reason || (num > 0 ? (subject ? `${SUBJECT_LABELS[subject] || subject}学习奖励` : '学习奖励') : '星星支出')
  appendLedger(p, num, reason, refKey)

  if (num > 0) {
    if (!p.counters) p.counters = {}
    p.counters.totalStars = (p.counters.totalStars || 0) + num
    if (!meta?.skipPetExp && hooks.onGainPetExp) {
      hooks.onGainPetExp(Math.max(1, Math.round(num / 2)))
    }
    if (meta?.skillTrack) addSkillPointInternal(p, meta.skillTrack, 1)
    else if (subject) addSkillPointInternal(p, subject, 1)
  }
  if (subject && p.dailyTasks[subject] !== undefined) {
    const prev = p.dailyTasks[subject]
    p.dailyTasks[subject] = prev + 1
    if (!meta?.skipFoodDrop && Math.floor(p.dailyTasks[subject] / 5) > Math.floor(prev / 5)) {
      const foodMap = { math: 'math_fruit', chinese: 'chinese_leaf', english: 'english_candy' }
      const foodLabel = { math: '🍎 数学小果', chinese: '🌿 语文嫩叶', english: '🍬 英语糖果' }
      const fCode = foodMap[subject]
      if (fCode && p.pet?.inventory && p.pet.inventory[fCode] !== undefined) {
        p.pet.inventory[fCode] += 1
        showToast(`🎁 掉落 1 份${foodLabel[subject]}，快去喂小步龙吧！`)
      }
    }
    if (prev < 5 && p.dailyTasks[subject] >= 5) {
      playCelebrateSound()
      launchConfetti()
      showToast(`🎉 今日${SUBJECT_LABELS[subject]}打卡完成！`)
    }
  }
  if (hooks.onCheckBadges) hooks.onCheckBadges()
  saveProfile()
  return true
}

/** 原子化星星兑换：提交为待家长审批状态（预扣星星 + 写入支出流水） */
export function redeemStarItem(item) {
  const p = store.profile
  if (!p || !item) return { ok: false, reason: '未登录' }
  const cost = Math.max(1, Number(item.cost) || 0)
  if ((p.stars || 0) < cost) {
    return { ok: false, reason: '星星还不够哦，再去赚点星星吧' }
  }
  const refKey = `redeem:${Date.now()}:${item.name}`
  p.stars = Math.max(0, (p.stars || 0) - cost)
  appendLedger(p, -cost, `兑换申请（待确认）：${item.name}`, refKey)
  if (!Array.isArray(p.redeemHistory)) p.redeemHistory = []
  p.redeemHistory.unshift({
    id: refKey,
    name: item.name,
    cost,
    status: 'pending',
    time: new Date().toISOString().slice(0, 16).replace('T', ' '),
  })
  saveProfile()
  return { ok: true, id: refKey }
}

/** 家长确认兑换完成 */
export function approveRedeem(redeemId) {
  const p = store.profile
  if (!p || !Array.isArray(p.redeemHistory)) return false
  const rec = p.redeemHistory.find((r) => r.id === redeemId)
  if (!rec || rec.status !== 'pending') return false
  rec.status = 'approved'
  rec.handledAt = new Date().toISOString().slice(0, 16).replace('T', ' ')
  saveProfile()
  return true
}

/** 家长驳回或孩子取消待审批兑换：退回星星并写入独立反向流水 */
export function rejectRedeem(redeemId, reasonText = '家长驳回退星') {
  const p = store.profile
  if (!p || !Array.isArray(p.redeemHistory)) return false
  const rec = p.redeemHistory.find((r) => r.id === redeemId)
  if (!rec || rec.status !== 'pending') return false
  const refundKey = `refund:${redeemId}`
  if (hasEventKey(p, refundKey)) return false
  const cost = Math.max(0, Number(rec.cost) || 0)
  rec.status = 'rejected'
  rec.handledAt = new Date().toISOString().slice(0, 16).replace('T', ' ')
  p.stars = Math.max(0, (p.stars || 0) + cost)
  markEventKey(p, refundKey)
  appendLedger(p, cost, `${reasonText}：${rec.name}`, refundKey)
  saveProfile()
  return true
}
