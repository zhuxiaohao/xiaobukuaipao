// =========================================================================
// src/api/pb.js —— PocketBase SDK 兼容薄入口（实现已拆分至 pb/）
// 全部 25 个 named exports 保持原签名不变
// =========================================================================
export {
  getPb, setLastSyncedVersion, getLastSyncedVersion, getServerUrl, setServerUrl,
  getAuthRecord, getUserId, isCloudAuthed, logoutCloud, registerAccount, loginAccount,
  describePbError, setActiveChildId, getActiveChildId, listChildren, loadChildState,
  createChild, saveChildState,
} from './pb/client.js'
export { mergeChildState } from './pb/mergeState.js'
export { pushDailyRecords, pushRewards } from './pb/records.js'
export { readQueue, enqueueSnapshot, clearQueue, ackQueueOp, flushQueue } from './pb/syncQueue.js'
