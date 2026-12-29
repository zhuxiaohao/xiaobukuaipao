// =========================================================================
// pb/syncQueue.js —— 离线同步队列（防竞态丢失更新）
// =========================================================================
import { QUEUE_KEY, getActiveChildId, getServerUrl, isCloudAuthed, describePbError, saveChildState } from './client.js'
import { pushDailyRecords, pushRewards } from './records.js'

let flushing = false
let lastEnqueueTs = 0

export function readQueue() {
  try {
    const q = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]')
    return Array.isArray(q) ? q : []
  } catch {
    return []
  }
}

function writeQueue(queue) {
  try {
    if (!queue.length) localStorage.removeItem(QUEUE_KEY)
    else localStorage.setItem(QUEUE_KEY, JSON.stringify(queue))
  } catch {}
}

export function enqueueSnapshot(profile) {
  const cid = profile?.childId || getActiveChildId() || 'default'
  const existing = readQueue()
  const maxExistingTs = existing.reduce((m, op) => Math.max(m, Number(op?.ts) || 0), 0)
  const ts = Math.max(Date.now(), lastEnqueueTs + 1, maxExistingTs + 1)
  lastEnqueueTs = ts
  const queue = existing.filter((op) => !(op.type === 'save_state' && (op.childId || 'default') === cid))
  queue.push({
    type: 'save_state',
    childId: cid,
    profile: JSON.parse(JSON.stringify(profile)),
    ts,
  })
  writeQueue(queue)
  return queue.length
}

/** 清空队列（退出登录 / 切换账号时调用） */
export function clearQueue() {
  writeQueue([])
}

/**
 * 消费指定已处理的快照：重新读取最新队列，仅移除 ts <= processedOp.ts 的同 childId 条目，
 * 避免在异步上传期间新入队的快照被旧数组覆盖丢失。
 */
export function ackQueueOp(processedOp) {
  const latest = readQueue()
  const next = latest.filter((op) => {
    if (op.type !== processedOp.type) return true
    if ((op.childId || 'default') !== (processedOp.childId || 'default')) return true
    return Number(op.ts || 0) > Number(processedOp.ts || 0)
  })
  writeQueue(next)
  return next
}

async function processOp(op, onMerged = null) {
  if (op.type === 'save_state') {
    const res = await saveChildState(op.profile, op.childId && op.childId !== 'default' ? op.childId : '')
    const childId = typeof res === 'string' ? res : res.childId
    const effectiveProfile = (typeof res === 'object' && res?.mergedState) ? res.mergedState : op.profile
    if (typeof res === 'object' && res?.mergedState && typeof onMerged === 'function') {
      onMerged({ childId, mergedState: res.mergedState, syncedVersion: res.syncedVersion })
    }
    await pushDailyRecords(effectiveProfile, childId)
    await pushRewards(effectiveProfile)
  }
}

/**
 * 回放离线队列。成功返回 { ok: true, remaining: 0 }；
 * 失败时保留未处理的操作返回 { ok: false, remaining, error }
 */
export async function flushQueue(customProcessor = null, onMerged = null) {
  if (flushing) return { ok: false, remaining: readQueue().length, error: '正在同步中' }
  if (!customProcessor) {
    if (!getServerUrl()) return { ok: false, remaining: readQueue().length, error: '未配置服务器' }
    if (!isCloudAuthed()) return { ok: false, remaining: readQueue().length, error: '云端登录已过期' }
  }
  flushing = true
  const runner = customProcessor || ((op) => processOp(op, onMerged))
  try {
    let guard = 0
    let droppedCount = 0
    while (guard < 50) {
      guard++
      const queue = readQueue()
      if (!queue.length) break
      const current = queue[0]
      try {
        await runner(current)
        ackQueueOp(current)
      } catch (err) {
        const status = Number(err?.status || 0)
        if (status === 400 || status === 404 || status === 422) {
          droppedCount++
          console.warn('[syncQueue] 已隔离不可恢复的同步条目:', status, current?.childId, err?.message || err)
          ackQueueOp(current)
          continue
        }
        return { ok: false, remaining: readQueue().length, error: describePbError(err) }
      }
    }
    return { ok: true, remaining: readQueue().length, ...(droppedCount ? { droppedCount } : {}) }
  } finally {
    flushing = false
  }
}
