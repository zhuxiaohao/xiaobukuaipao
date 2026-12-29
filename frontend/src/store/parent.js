// =========================================================================
// store/parent.js —— 家长后台设置、题库自定义叠加、服务器配置与备份恢复
// DAG 层级：依赖 store/state.js、store/sync.js、store/ledger.js
// =========================================================================
import { DEFAULT_CURRICULUM } from '../data/curriculum.js'
import * as pb from '../api/pb.js'
import { extractCustomOverlay } from './profileUtils.js'
import { setAudioBaseUrl } from '../utils/audio.js'
import { store, createEmptyProfile, normalizeProfile } from './state.js'
import { saveProfile } from './sync.js'
import { appendLedger } from './ledger.js'

export function saveParentSettings({ nickname, gradeTerm, eyeLimitMin, avatar }) {
  const p = store.profile
  if (!p) return false
  const changed = gradeTerm !== p.gradeTerm
  p.nickname = (nickname || '').trim() || '乐乐'
  if (avatar) p.avatar = avatar
  p.gradeTerm = gradeTerm
  p.eyeLimitMin = Math.max(1, Math.min(60, parseInt(eyeLimitMin, 10) || 15))
  saveProfile()
  return changed
}

export function archiveMasteredWrongQuestions() {
  const p = store.profile
  if (!p) return 0
  const before = (p.wrongQuestions || []).length
  p.wrongQuestions = (p.wrongQuestions || []).filter((q) => !q?.review?.mastered)
  const removed = before - p.wrongQuestions.length
  if (removed > 0) saveProfile()
  return removed
}

export function parentAdjustStars(delta) {
  const p = store.profile
  if (!p) return
  const num = Number(delta) || 0
  if (num === 0) return
  const before = Number(p.stars) || 0
  const after = Math.max(0, before + num)
  const actualDelta = after - before
  p.stars = after
  appendLedger(p, actualDelta, actualDelta > 0 ? '家长手动奖励星星' : '家长手动调整扣减', `parent_adjust:${Date.now()}`)
  saveProfile()
}

export function addCustomDictation(lines) {
  const p = store.profile
  if (!p) return 0
  const words = lines.map((s) => s.trim()).filter(Boolean)
  if (!words.length) return 0
  if (!p.customCurriculum) p.customCurriculum = {}
  const base = store.remoteTerms?.[p.gradeTerm] || store.builtinTerms?.[p.gradeTerm] || DEFAULT_CURRICULUM[p.gradeTerm]
  const prev = extractCustomOverlay(p.customCurriculum[p.gradeTerm], base) || { _overlay: true, dictation: [], english: [] }
  prev.dictation = Array.from(new Set([...prev.dictation, ...words]))
  p.customCurriculum[p.gradeTerm] = prev
  saveProfile()
  return words.length
}

export function addCustomEnglish(pairs) {
  const p = store.profile
  if (!p) return 0
  const valid = pairs.filter((x) => x.word && x.cn)
  if (!valid.length) return 0
  if (!p.customCurriculum) p.customCurriculum = {}
  const base = store.remoteTerms?.[p.gradeTerm] || store.builtinTerms?.[p.gradeTerm] || DEFAULT_CURRICULUM[p.gradeTerm]
  const prev = extractCustomOverlay(p.customCurriculum[p.gradeTerm], base) || { _overlay: true, dictation: [], english: [] }
  const known = new Set(prev.english.map((w) => w.word.toLowerCase()))
  valid.forEach(({ word, cn }) => {
    const cleanWord = String(word).trim()
    const cleanCn = String(cn).trim()
    if (!cleanWord || !cleanCn || known.has(cleanWord.toLowerCase())) return
    known.add(cleanWord.toLowerCase())
    prev.english.push({ word: cleanWord, cn: cleanCn, emoji: '🌟' })
  })
  p.customCurriculum[p.gradeTerm] = prev
  saveProfile()
  return valid.length
}

export function saveServerSettings(pbUrl, audioUrl) {
  const cleanPb = pb.setServerUrl(pbUrl)
  store.pbUrl = cleanPb
  setAudioBaseUrl(audioUrl)
  store.audioUrl = (audioUrl || '').trim()
}

export function restoreProfile(data) {
  if (!store.session) return false
  const rawProfile = data && typeof data === 'object' && data.profile && typeof data.profile === 'object' ? data.profile : data
  if (!rawProfile || typeof rawProfile.stars !== 'number') return false
  const keepChildId = store.profile?.childId
  const keepUsername = store.session.username
  const base = createEmptyProfile(keepUsername)
  const restored = normalizeProfile(base, { ...rawProfile, onboarded: true })
  if (keepChildId) restored.childId = keepChildId
  restored.username = keepUsername
  store.profile = restored
  saveProfile()
  return true
}

export function backupProfileJson() {
  return JSON.stringify(store.profile)
}
