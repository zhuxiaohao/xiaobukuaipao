// =========================================================================
// pb/records.js —— 日常记录与奖励增量推送
// =========================================================================
import { getPb, getUserId, lastRewardsHashByUser } from './client.js'

const SUBJECT_LABEL = { math: '数学', chinese: '语文', english: '英语' }

/** 限制最大并发数执行异步任务 */
async function runWithConcurrency(tasks, limit = 4) {
  const results = []
  let idx = 0
  async function worker() {
    while (idx < tasks.length) {
      const current = idx++
      try {
        results[current] = await tasks[current]()
      } catch {
        results[current] = null
      }
    }
  }
  const workers = Array.from({ length: Math.min(limit, tasks.length) }, () => worker())
  await Promise.all(workers)
  return results
}

/**
 * 将本地按天累计的做题记录同步到 records 集合：
 * - 先 1 次 getFullList 拉取近 14 天已有记录，消除 N+1 查询风暴
 * - 比对内容后仅对新增或变更的条目并发 upsert（并发上限 4）
 */
async function pushDailyRecords(profile, childId) {
  if (!childId) return
  const client = getPb()
  const daily = profile.dailyRecords || {}
  const dates = Object.keys(daily).sort().slice(-14)
  if (!dates.length) return

  const minDate = dates[0]
  let existingMap = new Map()
  try {
    const existingList = await client.collection('records').getFullList({
      filter: client.filter('child_id = {:cid} && date >= {:minDate}', { cid: childId, minDate }),
    })
    for (const rec of existingList) {
      existingMap.set(`${rec.date}::${rec.subject}`, rec)
    }
  } catch {
    existingMap = new Map()
  }

  const nowD = new Date()
  const today = `${nowD.getFullYear()}-${String(nowD.getMonth() + 1).padStart(2, '0')}-${String(nowD.getDate()).padStart(2, '0')}`
  const mistakesBySubject = {}
  for (const subject of ['math', 'chinese', 'english']) {
    mistakesBySubject[subject] = (profile.wrongQuestions || [])
      .filter((q) => {
        const matchSubj = q.subject === subject || String(q.type || '').startsWith(SUBJECT_LABEL[subject])
        const isToday = q.createdAt === today || q.lastWrongAt === today
        return matchSubj && isToday
      })
      .slice(0, 10)
      .map((q) => ({ type: q.type, prompt: q.prompt, answer: q.answer }))
  }

  const tasks = []
  for (const date of dates) {
    const day = daily[date] || {}
    for (const subject of ['math', 'chinese', 'english']) {
      const stat = day[subject]
      if (!stat || (!stat.correct_count && !stat.wrong_count)) continue
      const correctCount = stat.correct_count || 0
      const wrongCount = stat.wrong_count || 0
      const existing = existingMap.get(`${date}::${subject}`)
      // 仅对当日记录写入当日活跃错题；历史日期保留原有 mistakes，避免污染过去 14 天
      const mistakes = date === today ? mistakesBySubject[subject] : existing?.mistakes || []

      // 未发生变化则跳过，大幅减少无效写请求
      if (
        existing &&
        Number(existing.correct_count || 0) === correctCount &&
        Number(existing.wrong_count || 0) === wrongCount &&
        JSON.stringify(existing.mistakes || []) === JSON.stringify(mistakes)
      ) {
        continue
      }

      const payload = {
        child_id: childId,
        date,
        subject,
        correct_count: correctCount,
        wrong_count: wrongCount,
        mistakes,
      }
      tasks.push(() =>
        existing
          ? client.collection('records').update(existing.id, payload)
          : client.collection('records').create(payload),
      )
    }
  }

  if (tasks.length) {
    await runWithConcurrency(tasks, 4)
  }
}

/**
 * 同步积分商城配置到 rewards 集合：
 * - 对比上次推送签名，未变化则跳过
 * - 1 次 getFullList 拉取已有条目，仅 upsert 变更项
 */
async function pushRewards(profile) {
  const client = getPb()
  const userId = getUserId()
  if (!userId) return
  const shopItems = profile.shopItems || []
  const history = (profile.redeemHistory || []).slice(0, 50)
  const signature = JSON.stringify({ shopItems, history })
  if (lastRewardsHashByUser.get(userId) === signature) return

  let existingMap = new Map()
  try {
    const existingList = await client.collection('rewards').getFullList({
      filter: client.filter('parent_id = {:uid}', { uid: userId }),
    })
    for (const rec of existingList) existingMap.set(rec.title, rec)
  } catch {}

  const tasks = []
  for (let i = 0; i < shopItems.length; i++) {
    const item = shopItems[i]
    const existing = existingMap.get(item.name)
    // 将兑换历史按奖励名称拆分挂载到各自条目，不再全部单点堆在 shopItems[0]
    const itemHistory = history.filter((h) => h && h.name === item.name)
    const payload = {
      parent_id: userId,
      title: item.name,
      cost: item.cost,
      redeemed_history: itemHistory.length ? itemHistory : existing?.redeemed_history || [],
    }
    if (
      existing &&
      Number(existing.cost) === Number(payload.cost) &&
      JSON.stringify(existing.redeemed_history || []) === JSON.stringify(payload.redeemed_history)
    ) {
      continue
    }
    tasks.push(() =>
      existing
        ? client.collection('rewards').update(existing.id, payload)
        : client.collection('rewards').create(payload),
    )
  }

  if (tasks.length) {
    await runWithConcurrency(tasks, 4)
  }
  lastRewardsHashByUser.set(userId, signature)
}

// -------------------------------------------------------------------------
// 离线同步队列（防竞态丢失更新）
// 队列元素：{ type: 'save_state', childId, profile, ts }
// -------------------------------------------------------------------------

export { pushDailyRecords, pushRewards }
