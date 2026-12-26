// =========================================================================
// 跟读录音回放（MediaRecorder），每个场景（古诗 / 自然拼读）独立实例
// =========================================================================
import { reactive, onBeforeUnmount, onDeactivated } from 'vue'
import { showToast } from '../store/ui.js'
import { stopSpeaking } from '../utils/audio.js'

function pickSupportedAudioMimeType() {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return ''
  const candidates = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm']
  return candidates.find((m) => MediaRecorder.isTypeSupported(m)) || ''
}

export function useVoiceRecorder(key) {
  const state = reactive({ recording: false, hasUrl: false, url: '' })
  let rec = null
  let chunks = []
  let stream = null
  let playbackAudio = null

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

  async function toggle() {
    if (rec && rec.state === 'recording') {
      rec.stop()
      return
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast('当前浏览器不支持录音，请在 HTTPS 或安卓端使用')
      return
    }
    stopPlayback()
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      chunks = []
      const preferredMime = pickSupportedAudioMimeType()
      rec = preferredMime ? new MediaRecorder(stream, { mimeType: preferredMime }) : new MediaRecorder(stream)
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data)
      }
      rec.onstop = () => {
        releaseStream()
        const mime = chunks[0]?.type || rec?.mimeType || 'audio/webm'
        const blob = new Blob(chunks, { type: mime })
        if (state.url) URL.revokeObjectURL(state.url)
        state.url = URL.createObjectURL(blob)
        state.hasUrl = true
        state.recording = false
        showToast(key === 'poem' ? '🎙️ 录音完成，点击“听我读的”听听吧！' : '🎙️ 录音完成，点击“回放”听听吧！')
      }
      rec.start()
      state.recording = true
    } catch {
      releaseStream()
      state.recording = false
      showToast('未获取到麦克风权限，请在浏览器设置中允许麦克风')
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
    stopPlayback()
    try {
      if (rec && rec.state === 'recording') rec.stop()
    } catch {}
    releaseStream()
  }

  onDeactivated(() => {
    stop()
  })

  onBeforeUnmount(() => {
    stop()
    if (state.url) URL.revokeObjectURL(state.url)
  })

  return { state, toggle, play, stop }
}
