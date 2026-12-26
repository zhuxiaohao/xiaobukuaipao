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

/** 简易 SHA-256 校验（非安全上下文自动降级 FNV-1a，保证校验能力不缺失） */
export async function computeChecksum(profile) {
  const text = stableStringify(profile)
  if (globalThis.crypto?.subtle?.digest) {
    try {
      const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
      return `sha256:${Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('')}`
    } catch {}
  }
  return `fnv1a:${fnv1aHex(text)}`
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
  const expected = await computeChecksum(parsed.profile)
  if (String(parsed.checksum || '') !== expected) {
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
    return normalizeProfile(base, incoming)
  }
  const merged = mergeChildState(current || {}, incoming)
  return normalizeProfile(merged, merged)
}
