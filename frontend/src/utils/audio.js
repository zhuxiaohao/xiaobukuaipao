// =========================================================================
// 音频引擎：自托管 MP3 优先（LRU 缓存 + 失败自动降级） -> Web Speech TTS 兜底
// 内置 Web Audio 交互音效（点击 / 答对 / 答错 / 庆祝）与全局静音
// =========================================================================
import { reactive } from 'vue'
import { gardenAudioKey, sentenceAudioKey } from '../../../shared/audio-keys.mjs'

const AUDIO_URL_KEY = 'xiaobu_v2_audio_url'
const AUDIO_MUTED_KEY = 'xiaobu_v2_muted'
const MAX_MP3_CACHE = 50
const FAIL_COOLDOWN = 60 * 1000

const storedAudioUrl = typeof localStorage !== 'undefined' ? localStorage.getItem(AUDIO_URL_KEY) : null
// 默认走同源 /audio/：线上由 Caddy 托管 backend/audio，本地由 vite 中间件托管同一目录
let audioBaseUrl = storedAudioUrl === null ? '/audio/' : storedAudioUrl
let audioCtx = null
let activeAudio = null

function loadInitialMuted() {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(AUDIO_MUTED_KEY) === '1'
  } catch {
    return false
  }
}

export const audioState = reactive({
  muted: loadInitialMuted(),
})

export function getAudioBaseUrl() {
  return audioBaseUrl
}

export function isSafeAudioBaseUrl(rawUrl) {
  const clean = String(rawUrl || '').trim()
  if (!clean) return true
  if (clean.startsWith('/') && !clean.startsWith('//')) return true
  try {
    const parsed = new URL(clean)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export function setAudioBaseUrl(url) {
  const clean = String(url || '').trim()
  if (!isSafeAudioBaseUrl(clean)) return false
  audioBaseUrl = clean
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(AUDIO_URL_KEY, audioBaseUrl)
  } catch {}
  return true
}

export function toggleMute() {
  audioState.muted = !audioState.muted
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(AUDIO_MUTED_KEY, audioState.muted ? '1' : '0')
    }
  } catch {}
  if (audioState.muted) stopSpeaking()
  return audioState.muted
}

function getAudioCtx() {
  if (typeof window === 'undefined') return null
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (AC) audioCtx = new AC()
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume()
  return audioCtx
}

/** 平台初始化时调用一次，解锁移动端 / WebView 的音频播放权限 */
export function unlockAudio() {
  try {
    getAudioCtx()
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && !window.__xiaobuPrimed) {
      window.__xiaobuPrimed = true
      const u = new SpeechSynthesisUtterance('')
      u.volume = 0
      window.speechSynthesis.speak(u)
    }
  } catch {}
}

export function playTone(freqs, type = 'sine', dur = 0.22, vol = 0.14) {
  if (audioState.muted) return
  const ctx = getAudioCtx()
  if (!ctx) return
  const now = ctx.currentTime
  freqs.forEach((f, i) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(f, now + i * 0.08)
    gain.gain.setValueAtTime(vol, now + i * 0.08)
    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + dur)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now + i * 0.08)
    osc.stop(now + i * 0.08 + dur + 0.02)
  })
}

export const playClickSfx = () => playTone([720], 'sine', 0.05, 0.07)

/** 凑十满 10 变十棒 / 拼装成功：清脆的上升和弦 */
export const playMagicMergeSound = () => playTone([523.25, 659.25, 783.99, 1046.5], 'triangle', 0.24, 0.14)

/** 小步龙小店收银叮咚双音 */
export const playCashRegisterSound = () => playTone([987.77, 1318.51], 'sine', 0.28, 0.16)
export const playCorrectSound = () => playTone([523.25, 659.25, 783.99], 'sine', 0.24)
/** 连击答对：每级升约一个半音（封顶 6 级），仍受全局静音控制 */
export const playComboSound = (combo = 1) => {
  const step = Math.min(Math.max(0, (Number(combo) || 1) - 1), 6)
  const base = 523.25 * Math.pow(1.05946, step)
  playTone([base, base * 1.26, base * 1.5], 'sine', 0.22)
}
export const playWrongSound = () => playTone([290, 220], 'triangle', 0.22)
export const playCelebrateSound = () => playTone([523.25, 659.25, 783.99, 1046.5], 'sine', 0.35)

// -------------------------------------------------------------------------
// MP3 LRU 缓存：复用实例、上限 50 条防内存泄漏；加载失败的 URL 在冷却期内不重复请求
// -------------------------------------------------------------------------
const mp3Cache = new Map()

function touchCache(url, entry) {
  mp3Cache.delete(url)
  mp3Cache.set(url, entry)
  if (mp3Cache.size > MAX_MP3_CACHE) {
    const oldestKey = mp3Cache.keys().next().value
    const oldest = mp3Cache.get(oldestKey)
    mp3Cache.delete(oldestKey)
    if (oldest?.audio && oldest.audio !== activeAudio) {
      try {
        oldest.audio.pause()
        oldest.audio.removeAttribute?.('src')
        oldest.audio.load?.()
      } catch {}
    }
  }
}

export function getMp3CacheSize() {
  return mp3Cache.size
}

function stopActiveMp3() {
  if (!activeAudio) return
  try {
    activeAudio.onerror = null
    activeAudio.pause()
    activeAudio.currentTime = 0
  } catch {}
  activeAudio = null
}

function resolveMp3Url(audioKey) {
  if (!audioBaseUrl || !audioKey) return null
  const base = audioBaseUrl.endsWith('/') ? audioBaseUrl : audioBaseUrl + '/'
  return `${base}${encodeURIComponent(audioKey)}.mp3`
}

function playMp3(url, onFail) {
  const cached = mp3Cache.get(url)
  if (cached && cached.failedAt && Date.now() - cached.failedAt < FAIL_COOLDOWN) {
    onFail()
    return
  }
  let entry = cached
  if (!entry || entry.failedAt) {
    const audio = new Audio(url)
    audio.preload = 'metadata'
    entry = { audio, failedAt: 0 }
  }
  touchCache(url, entry)

  const { audio } = entry
  // 先停止上一段正在播放的 MP3 或 TTS，防止连点叠音
  stopSpeaking()
  const sessionId = activeSpeechSession
  activeAudio = audio

  let failed = false
  const markFail = (err) => {
    if (failed) return
    failed = true
    audio.onerror = null
    if (activeAudio === audio) activeAudio = null
    // 被新一轮播音打断、主动取消或已静音时，绝不污染健康 MP3 的冷却缓存
    if (sessionId !== activeSpeechSession || err?.name === 'AbortError' || audioState.muted) return
    entry.failedAt = Date.now()
    onFail()
  }
  audio.onerror = markFail
  try {
    audio.currentTime = 0
    const p = audio.play()
    if (p && typeof p.then === 'function') {
      p.then(() => {
        if (!failed) audio.onerror = null
      }).catch(markFail)
    } else if (p && typeof p.catch === 'function') {
      p.catch(markFail)
    }
  } catch {
    markFail()
  }
}

let activeSpeechSession = 0
// 保持当前 SpeechSynthesisUtterance 强引用，防止 iOS Safari / Android Chrome GC 导致 onend 不触发
let activeUtterance = null

export function stopSpeaking() {
  activeSpeechSession++
  activeUtterance = null
  stopActiveMp3()
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel()
  } catch {}
}

function fallbackTTS(text, lang, rate) {
  stopActiveMp3()
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  try {
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = lang
    u.rate = rate
    u.pitch = 1.05
    u.onend = () => {
      if (activeUtterance === u) activeUtterance = null
    }
    u.onerror = () => {
      if (activeUtterance === u) activeUtterance = null
    }
    activeUtterance = u
    window.speechSynthesis.speak(u)
  } catch {}
}

/**
 * 朗读一段文字：
 * 1. 若配置了音频服务器且传入 audioKey，优先播放服务器 MP3（带 LRU 缓存与失败降级）
 * 2. 否则 / 播放失败时降级为 Web Speech API TTS
 */
export function speak(text, lang = 'zh-CN', rate = 0.85, audioKey = null) {
  if (audioState.muted) return
  const url = resolveMp3Url(audioKey)
  if (url) {
    playMp3(url, () => fallbackTTS(text, lang, rate))
    return
  }
  fallbackTTS(text, lang, rate)
}

/** 分句队列朗读（防安卓 WebView 长句截断），支持逐句回调高亮 */
export function speakParagraphs(sentences, { lang = 'zh-CN', rate = 0.9, onIndex = null, onDone = null } = {}) {
  const list = (Array.isArray(sentences) ? sentences : []).map((s) => String(s || '').trim()).filter(Boolean)
  if (audioState.muted || !list.length) {
    if (typeof onDone === 'function') onDone()
    return
  }
  stopSpeaking()
  const sessionId = activeSpeechSession
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    if (typeof onDone === 'function') onDone()
    return
  }

  let idx = 0
  const finish = () => {
    if (sessionId !== activeSpeechSession) return
    if (typeof onIndex === 'function') onIndex(-1)
    if (typeof onDone === 'function') onDone()
  }
  const next = () => {
    if (sessionId !== activeSpeechSession || audioState.muted) return
    if (idx >= list.length) {
      finish()
      return
    }
    const curIdx = idx++
    if (typeof onIndex === 'function') onIndex(curIdx)
    try {
      const u = new SpeechSynthesisUtterance(list[curIdx])
      u.lang = lang
      u.rate = rate
      u.pitch = 1.05
      u.onend = () => {
        if (activeUtterance === u) activeUtterance = null
        next()
      }
      u.onerror = () => {
        if (activeUtterance === u) activeUtterance = null
        next()
      }
      activeUtterance = u
      window.speechSynthesis.speak(u)
    } catch {
      activeUtterance = null
      next()
    }
  }
  next()
}

/** 根据学段题库数据收集所有应预缓存的音频 URL（去重） */
export function collectTermAudioUrls(termData) {
  if (!termData || !audioBaseUrl) return []
  const keys = new Set()
  for (const w of termData.dictation || []) if (w) keys.add(`dict_${w}`)
  for (const c of termData.hanzi || []) if (c) keys.add(`hz_${c}`)
  for (const u of termData.chineseUnits || []) {
    for (const l of u.lessons || []) {
      for (const c of l.chars || []) if (c) keys.add(`hz_${c}`)
      for (const c of l.recognizeChars || []) if (c) keys.add(`hz_${c}`)
      for (const w of l.words || []) if (w) keys.add(`dict_${w}`)
    }
    for (const g of u.garden || []) {
      const text = String(g?.text || '').trim()
      if (text) keys.add(gardenAudioKey(text))
    }
  }
  for (const p of termData.poems || []) if (p?.title) keys.add(`poem_${p.title}`)
  for (const e of termData.english || []) if (e?.word) keys.add(`en_${String(e.word).toLowerCase()}`)
  for (const u of termData.englishUnits || []) {
    for (const e of u.words || []) if (e?.word) keys.add(`en_${String(e.word).toLowerCase()}`)
    for (const s of u.keySentences || []) {
      const en = String(s?.en || '').trim()
      if (en) keys.add(sentenceAudioKey(en))
    }
  }
  for (const ph of termData.phonics || []) {
    if (ph?.word) keys.add(`en_${String(ph.word).toLowerCase()}`)
    for (const ch of ph?.letters || []) if (ch) keys.add(`ph_${String(ch).toLowerCase()}`)
  }
  return [...keys].map((k) => resolveMp3Url(k)).filter(Boolean)
}

/** 并发池预下载当前学段 MP3 触发 SW CacheFirst 缓存，返回 { done, failed, total } */
export async function precacheTermAudio(termData, onProgress = null, { concurrency = 4, signal = null, timeoutMs = 10000 } = {}) {
  const urls = collectTermAudioUrls(termData)
  const total = urls.length
  if (!total || signal?.aborted) return { done: 0, failed: 0, total }
  let done = 0
  let failed = 0
  let cursor = 0
  const safeTimeout = Math.max(1000, Number(timeoutMs) || 10000)
  const worker = async () => {
    while (cursor < total && !signal?.aborted) {
      const idx = cursor++
      const url = urls[idx]
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null
      let timer = null
      const onOuterAbort = () => ctrl?.abort()
      if (ctrl && signal) signal.addEventListener('abort', onOuterAbort, { once: true })
      if (ctrl) timer = setTimeout(() => ctrl.abort(), safeTimeout)
      try {
        const res = await fetch(url, { cache: 'force-cache', ...(ctrl ? { signal: ctrl.signal } : {}) })
        if (res.ok) done++
        else failed++
      } catch {
        failed++
      } finally {
        if (timer) clearTimeout(timer)
        if (ctrl && signal) signal.removeEventListener('abort', onOuterAbort)
      }
      if (typeof onProgress === 'function') {
        onProgress({ done, failed, processed: done + failed, total })
      }
    }
  }
  const pool = Array.from({ length: Math.min(concurrency, total) }, () => worker())
  await Promise.all(pool)
  return { done, failed, total }
}
