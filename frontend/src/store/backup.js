// =========================================================================
// 纯本地学习档案一键备份 / 校验 / 智能合并恢复
// 防止平板未部署云端时浏览器清缓存导致数月成长记录丢失
// =========================================================================
import { mergeChildState } from '../api/pb.js'
import { createEmptyProfile, normalizeProfile } from './state.js'
import { localDateStr } from '../../../shared/date-rng.mjs'

export const BACKUP_SCHEMA_VERSION = 2

function stableStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  const keys = Object.keys(value).sort()
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`
}

function fnv1aHex(text) {
  let h1 = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h1 ^= text.charCodeAt(i)
    h1 = Math.imul(h1, 0x01000193) >>> 0
  }
  return h1.toString(16).padStart(8, '0')
}

function sha256PureJs(text) {
  const bytes = new TextEncoder().encode(text)
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]
  const bitLen = bytes.length * 8
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64
  const buf = new Uint8Array(paddedLen)
  buf.set(bytes)
  buf[bytes.length] = 0x80
  const dv = new DataView(buf.buffer)
  dv.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false)
  dv.setUint32(paddedLen - 4, bitLen >>> 0, false)
  const w = new Uint32Array(64)
  const ror = (x, n) => (x >>> n) | (x << (32 - n))
  for (let i = 0; i < paddedLen; i += 64) {
    for (let j = 0; j < 16; j++) w[j] = dv.getUint32(i + j * 4, false)
    for (let j = 16; j < 64; j++) {
      const s0 = ror(w[j - 15], 7) ^ ror(w[j - 15], 18) ^ (w[j - 15] >>> 3)
      const s1 = ror(w[j - 2], 17) ^ ror(w[j - 2], 19) ^ (w[j - 2] >>> 10)
      w[j] = (w[j - 16] + s0 + w[j - 7] + s1) >>> 0
    }
    let [a, b, c, d, e, f, g, h] = H
    for (let j = 0; j < 64; j++) {
      const S1 = ror(e, 6) ^ ror(e, 11) ^ ror(e, 25)
      const ch = (e & f) ^ (~e & g)
      const t1 = (h + S1 + ch + K[j] + w[j]) >>> 0
      const S0 = ror(a, 2) ^ ror(a, 13) ^ ror(a, 22)
      const maj = (a & b) ^ (a & c) ^ (b & c)
      const t2 = (S0 + maj) >>> 0
      h = g; g = f; f = e; e = (d + t1) >>> 0
      d = c; c = b; b = a; a = (t1 + t2) >>> 0
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0
  }
  return H.map((v) => v.toString(16).padStart(8, '0')).join('')
}

async function sha256Hex(text) {
  if (globalThis.crypto?.subtle?.digest) {
    try {
      const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('')
    } catch {}
  }
  return sha256PureJs(text)
}

/** 统一输出 SHA-256 校验（HTTP/HTTPS 跨环境一致，无 crypto.subtle 时使用纯 JS 兜底） */
export async function computeChecksum(profile) {
  return `sha256:${await sha256Hex(stableStringify(profile))}`
}

export async function createBackupPayload(profile) {
  if (!profile || typeof profile !== 'object') throw new Error('没有可导出的学习档案')
  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    checksum: await computeChecksum(profile),
    profile,
  }
}

export function safeFileNamePart(name) {
  return String(name || '孩子').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 24) || '孩子'
}

/** 触发浏览器下载 xiaobu-backup-{childName}-{YYYYMMDD}.json */
export async function downloadBackup(profile, dateStr = localDateStr()) {
  const payload = await createBackupPayload(profile)
  const day = String(dateStr).replace(/-/g, '')
  const fileName = `xiaobu-backup-${safeFileNamePart(profile.nickname || profile.username)}-${day}.json`
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return fileName
}

/** 校验备份文件格式、版本与 checksum，失败抛出友好错误 */
export async function parseBackupPayload(rawText) {
  let parsed
  try {
    parsed = typeof rawText === 'string' ? JSON.parse(rawText) : rawText
  } catch {
    throw new Error('备份文件不是合法的 JSON')
  }
  if (!parsed || typeof parsed !== 'object' || !parsed.profile || typeof parsed.profile !== 'object') {
    throw new Error('备份文件缺少学习档案内容')
  }
  if (Number(parsed.schemaVersion) !== BACKUP_SCHEMA_VERSION) {
    throw new Error(`备份版本不兼容（需要 v${BACKUP_SCHEMA_VERSION}，实际 ${parsed.schemaVersion || '未知'}）`)
  }
  const rawChecksum = String(parsed.checksum || '')
  const canonical = stableStringify(parsed.profile)
  let ok = false
  if (rawChecksum.startsWith('sha256:')) {
    ok = rawChecksum === `sha256:${await sha256Hex(canonical)}`
  } else if (rawChecksum.startsWith('fnv1a:')) {
    ok = rawChecksum === `fnv1a:${fnv1aHex(canonical)}`
  }
  if (!ok) {
    throw new Error('备份文件校验失败，可能已被手工修改或损坏')
  }
  return parsed
}

/**
 * 恢复学习档案
 * @param {object} current 当前档案
 * @param {object} incoming 备份中的档案
 * @param {'merge'|'replace'} mode merge=智能合并（默认，保留双端较高进度）；replace=覆盖还原
 */
export function restoreBackupProfile(current, incoming, mode = 'merge') {
  if (!incoming || typeof incoming !== 'object') throw new Error('备份档案无效')
  if (mode === 'replace') {
    const base = createEmptyProfile(current?.username || incoming.username || '本地用户', {
      childId: current?.childId || incoming.childId || 'default',
      nickname: incoming.nickname,
      avatar: incoming.avatar,
      gradeTerm: incoming.gradeTerm,
    })
    const restored = normalizeProfile(base, incoming)
    if (current?.childId) restored.childId = current.childId
    if (current?.username) restored.username = current.username
    return restored
  }
  const merged = mergeChildState(current || {}, incoming)
  return normalizeProfile(merged, merged)
}
