// =========================================================================
// 讲题录音存储：元数据与音频 Blob 分表存 IndexedDB（DB v2）
// - clips_meta 仅存轻量元数据（建 childId / createdAt 索引），列表/角标零 Blob 读取
// - clips_blob 仅按 id 存二进制 Blob，点击播放或导出备份时才读取
// - 自动兼容并迁移 v1（clips 单表）历史录音，不丢失任何用户数据
// =========================================================================
const DB_NAME = 'xiaobu-retell-recordings'
const LEGACY_STORE = 'clips'
const META_STORE = 'clips_meta'
const BLOB_STORE = 'clips_blob'
const DB_VERSION = 2

let dbPromise = null

function openDb() {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('当前浏览器不支持 IndexedDB'))
      return
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = (event) => {
      const db = req.result
      const tx = req.transaction
      if (!db.objectStoreNames.contains(META_STORE)) {
        const metaOs = db.createObjectStore(META_STORE, { keyPath: 'id' })
        metaOs.createIndex('childId', 'childId', { unique: false })
        metaOs.createIndex('createdAt', 'createdAt', { unique: false })
      }
      if (!db.objectStoreNames.contains(BLOB_STORE)) {
        db.createObjectStore(BLOB_STORE, { keyPath: 'id' })
      }
      // v1 -> v2 无损迁移：把旧 clips 表拆分到 clips_meta + clips_blob
      if (event.oldVersion > 0 && event.oldVersion < 2 && db.objectStoreNames.contains(LEGACY_STORE)) {
        const legacyOs = tx.objectStore(LEGACY_STORE)
        const metaOs = tx.objectStore(META_STORE)
        const blobOs = tx.objectStore(BLOB_STORE)
        legacyOs.openCursor().onsuccess = (e) => {
          const cursor = e.target.result
          if (!cursor) {
            try {
              db.deleteObjectStore(LEGACY_STORE)
            } catch {}
            return
          }
          const { blob, ...meta } = cursor.value || {}
          if (meta.id) {
            metaOs.put({ ...meta, childId: String(meta.childId || 'default') })
            if (blob) blobOs.put({ id: String(meta.id), blob })
          }
          cursor.continue()
        }
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => {
      dbPromise = null
      reject(req.error || new Error('打开录音库失败'))
    }
  })
  return dbPromise
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error || new Error('录音库操作失败'))
    tx.onabort = () => reject(tx.error || new Error('录音库操作中断'))
  })
}

/** 保存一段录音，返回元数据（不含 blob） */
export async function saveRecording({ id, childId, wrongId, prompt, answer, subject, seconds }, blob) {
  const db = await openDb()
  const meta = {
    id: String(id),
    childId: String(childId || 'default'),
    wrongId: wrongId == null ? '' : String(wrongId),
    prompt: String(prompt || ''),
    answer: String(answer || ''),
    subject: String(subject || ''),
    seconds: Number(seconds) || 0,
    createdAt: new Date().toISOString(),
  }
  const tx = db.transaction([META_STORE, BLOB_STORE], 'readwrite')
  tx.objectStore(META_STORE).put(meta)
  tx.objectStore(BLOB_STORE).put({ id: meta.id, blob })
  await txDone(tx)
  return meta
}

/** 按孩子列出录音元数据（新→旧），利用 childId 索引，零 Blob 读取 */
export async function listRecordings(childId) {
  const db = await openDb()
  const cid = String(childId || 'default')
  return new Promise((resolve, reject) => {
    const tx = db.transaction(META_STORE, 'readonly')
    const req = tx.objectStore(META_STORE).index('childId').getAll(cid)
    req.onsuccess = () => {
      const rows = (req.result || []).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      resolve(rows)
    }
    req.onerror = () => reject(req.error || new Error('读取录音列表失败'))
  })
}

/** 取录音 Blob */
export async function getRecordingBlob(id) {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BLOB_STORE, 'readonly')
    const req = tx.objectStore(BLOB_STORE).get(String(id))
    req.onsuccess = () => resolve(req.result?.blob || null)
    req.onerror = () => reject(req.error || new Error('读取录音失败'))
  })
}

/** 删除录音（同步清理元数据与二进制表） */
export async function deleteRecording(id) {
  const db = await openDb()
  const key = String(id)
  const tx = db.transaction([META_STORE, BLOB_STORE], 'readwrite')
  tx.objectStore(META_STORE).delete(key)
  tx.objectStore(BLOB_STORE).delete(key)
  await txDone(tx)
}

/** 录音条数（直接走 childId 索引 count，不读取任何数据体） */
export async function countRecordings(childId) {
  const db = await openDb()
  const cid = String(childId || 'default')
  return new Promise((resolve, reject) => {
    const tx = db.transaction(META_STORE, 'readonly')
    const req = tx.objectStore(META_STORE).index('childId').count(cid)
    req.onsuccess = () => resolve(Number(req.result) || 0)
    req.onerror = () => reject(req.error || new Error('统计录音失败'))
  })
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '')
    reader.onerror = () => reject(new Error('读取录音失败'))
    reader.readAsDataURL(blob)
  })
}

function base64ToBlob(b64, type) {
  const bin = atob(b64 || '')
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: type || 'audio/webm' })
}

/**
 * 把某个孩子的全部录音导出为可下载的 JSON 备份（含音频 base64）。
 * 用于两台平板间手动迁移 / 长期归档；恢复用 importRecordingBackup。
 */
export async function exportRecordingBackup(childId) {
  const metas = await listRecordings(childId)
  const clips = []
  for (const meta of metas) {
    const blob = await getRecordingBlob(meta.id)
    if (!blob) continue
    clips.push({ ...meta, data: await blobToBase64(blob), mime: blob.type || 'audio/webm' })
  }
  return { format: 'xiaobu-retell-backup', version: 1, childId: String(childId || 'default'), exportedAt: new Date().toISOString(), clips }
}

/** 从备份 JSON 恢复录音；按 id 去重（已存在则跳过），可指定 targetChildId 归属当前孩子，返回新增条数 */
export async function importRecordingBackup(payload, targetChildId = '') {
  if (!payload || payload.format !== 'xiaobu-retell-backup' || !Array.isArray(payload.clips)) {
    throw new Error('不是有效的讲题录音备份文件')
  }
  const db = await openDb()
  const existing = new Set(
    await new Promise((resolve, reject) => {
      const tx = db.transaction(META_STORE, 'readonly')
      const req = tx.objectStore(META_STORE).getAllKeys()
      req.onsuccess = () => resolve((req.result || []).map(String))
      req.onerror = () => reject(req.error || new Error('读取录音索引失败'))
    }),
  )
  let added = 0
  const tx = db.transaction([META_STORE, BLOB_STORE], 'readwrite')
  const metaOs = tx.objectStore(META_STORE)
  const blobOs = tx.objectStore(BLOB_STORE)
  for (const clip of payload.clips) {
    const id = String(clip.id || '')
    if (!id || existing.has(id) || !clip.data) continue
    metaOs.put({
      id,
      childId: String(targetChildId || clip.childId || payload.childId || 'default'),
      wrongId: String(clip.wrongId || ''),
      prompt: String(clip.prompt || ''),
      answer: String(clip.answer || ''),
      subject: String(clip.subject || ''),
      seconds: Number(clip.seconds) || 0,
      createdAt: String(clip.createdAt || new Date().toISOString()),
    })
    blobOs.put({ id, blob: base64ToBlob(clip.data, clip.mime) })
    existing.add(id)
    added++
  }
  await txDone(tx)
  return added
}
