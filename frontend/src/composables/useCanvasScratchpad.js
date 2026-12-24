// =========================================================================
// composables/useCanvasScratchpad.js —— 通用手写草稿板 / 离线描红 Canvas 逻辑
// 同时复用于 MathCalcPractice.vue（手写草稿）与 ChineseHanziWriter.vue（离线描红）
// =========================================================================
import { ref, nextTick } from 'vue'

export function useCanvasScratchpad({
  strokeStyle = '#1e293b',
  lineWidth = 3,
  onStrokeStart = null,
} = {}) {
  const canvasRef = ref(null)
  const strokes = ref(0)
  let drawing = false

  function getPos(e, c) {
    const rect = c.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) / rect.width) * c.width,
      y: ((e.clientY - rect.top) / rect.height) * c.height,
    }
  }

  function onPointerDown(e) {
    const c = canvasRef.value
    if (!c) return
    drawing = true
    strokes.value += 1
    if (typeof onStrokeStart === 'function') onStrokeStart(strokes.value)
    try {
      c.setPointerCapture?.(e.pointerId)
    } catch {}
    const ctx = c.getContext('2d')
    const { x, y } = getPos(e, c)
    ctx.lineWidth = lineWidth
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = strokeStyle
    ctx.beginPath()
    ctx.moveTo(x, y)
  }

  function onPointerMove(e) {
    if (!drawing || !canvasRef.value) return
    const c = canvasRef.value
    const ctx = c.getContext('2d')
    const { x, y } = getPos(e, c)
    ctx.lineTo(x, y)
    ctx.stroke()
  }

  function onPointerUp() {
    drawing = false
  }

  function clear() {
    strokes.value = 0
    nextTick(() => {
      const c = canvasRef.value
      if (c) c.getContext('2d').clearRect(0, 0, c.width, c.height)
    })
  }

  return {
    canvasRef,
    strokes,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    clear,
  }
}
