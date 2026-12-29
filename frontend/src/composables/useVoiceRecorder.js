// =========================================================================
// 跟读 / 讲题录音回放（MediaRecorder），每个场景（古诗 / 自然拼读 / 错题复述）独立实例
// 统一内置：MIME 探测、getUserMedia 竞态守卫（sessionSeq + starting）、孤儿回调清理与秒数计时
// =========================================================================
import { reactive, onBeforeUnmount, onDeactivated } from 'vue'
import { showToast } from '../store/ui.js'
import { stopSpeaking } from '../utils/audio.js'

export function pickSupportedAudioMimeType() {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return ''
  const candidates = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm']
  return candidates.find((m) => MediaRecorder.isTypeSupported(m)) || ''
}

export function useVoiceRecorder(key, { trackSeconds = false, toastText = '' } = {}) {
  const state = reactive({ recording: false, hasUrl: false, url: '', seconds: 0, blob: null })
  let rec = null
  let chunks = []
  let stream = null
  let playbackAudio = null
  let secTimer = null
  let sessionSeq = 0
  let starting = false

  function clearSecTimer() {
    if (secTimer) {
      clearInterval(secTimer)
      secTimer = null
    }
  }

  function stopPlayback() {
    if (playbackAudio) {
      try { playbackAudio.pause(); playbackAudio.currentTime = 0 } catch {}
      playbackAudio = null
    }
  }

  function releaseStream() {
    if (stream) {
      stream.getTracks().forEach((t) => t.stop())
      stream = null
    }
  }

  function revokeUrl() {
    if (state.url) {
      URL.revokeObjectURL(state.url)
      state.url = ''
    }
    state.hasUrl = false
    state.blob = null
  }

  async function toggle() {
    if (starting) return
    if (rec && rec.state === 'recording') {
      rec.stop()
      return
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast('当前浏览器不支持录音，请在 HTTPS 或安卓端使用')
      return
    }
    stopPlayback()
    starting = true
    const mySeq = ++sessionSeq
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (mySeq !== sessionSeq) {
        nextStream.getTracks().forEach((t) => t.stop())
        return
      }
      stream = nextStream
      chunks = []
      state.blob = null
      if (trackSeconds) state.seconds = 0
      const preferredMime = pickSupportedAudioMimeType()
      rec = preferredMime ? new MediaRecorder(stream, { mimeType: preferredMime }) : new MediaRecorder(stream)
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data)
      }
      rec.onstop = () => {
        clearSecTimer()
        releaseStream()
        const mime = chunks[0]?.type || rec?.mimeType || 'audio/webm'
        const blob = new Blob(chunks, { type: mime })
        if (state.url) URL.revokeObjectURL(state.url)
        state.blob = blob
        state.url = URL.createObjectURL(blob)
        state.hasUrl = true
        state.recording = false
        showToast(toastText || (key === 'poem' ? '🎙️ 录音完成，点击“听我读的”听听吧！' : '🎙️ 录音完成，点击“回放”听听吧！'))
      }
      rec.start()
      state.recording = true
      if (trackSeconds) {
        clearSecTimer()
        secTimer = setInterval(() => { state.seconds++ }, 1000)
      }
    } catch {
      if (mySeq === sessionSeq) {
        clearSecTimer()
        releaseStream()
        state.recording = false
        showToast('未获取到麦克风权限，请在浏览器设置中允许麦克风')
      }
    } finally {
      starting = false
    }
  }

  function play() {
    if (!state.url) return
    stopSpeaking()
    stopPlayback()
    const audio = new Audio(state.url)
    playbackAudio = audio
    audio.onended = () => { if (playbackAudio === audio) playbackAudio = null }
    audio.onerror = () => { if (playbackAudio === audio) playbackAudio = null }
    audio.play().catch(() => {
      if (playbackAudio === audio) playbackAudio = null
      showToast('播放失败，请再试一次')
    })
  }

  function stop() {
    sessionSeq++
    clearSecTimer()
    stopPlayback()
    if (rec) {
      rec.ondataavailable = null
      rec.onstop = null
    }
    chunks = []
    state.recording = false
    try {
      if (rec && rec.state === 'recording') rec.stop()
    } catch {}
    rec = null
    releaseStream()
  }

  function reset() {
    stop()
    revokeUrl()
    state.seconds = 0
  }

  onDeactivated(() => {
    stop()
  })

  onBeforeUnmount(() => {
    stop()
    revokeUrl()
  })

  return { state, toggle, play, stop, reset }
}
