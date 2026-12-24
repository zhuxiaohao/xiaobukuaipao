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
  const penOnly = ref(false)
  let drawing = false
  let activePointerId = null

  function setPenOnly(val) {
    penOnly.value = !!val
  }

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
    // 自动检测手写笔后开启防误触：忽略大面积手掌触控或伴随的 touch 事件
    if (e.pointerType === 'pen' && !penOnly.value) {
      penOnly.value = true
    }
    if (penOnly.value && e.pointerType === 'touch') return
    if (e.width && e.width > 28 && e.pointerType === 'touch') return

    drawing = true
    activePointerId = e.pointerId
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
    if (activePointerId !== null && e.pointerId !== activePointerId) return
    const c = canvasRef.value
    const ctx = c.getContext('2d')
    const { x, y } = getPos(e, c)
    ctx.lineTo(x, y)
    ctx.stroke()
  }

  function onPointerUp(e) {
    if (activePointerId !== null && e?.pointerId !== undefined && e.pointerId !== activePointerId) return
    drawing = false
    activePointerId = null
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
    penOnly,
    setPenOnly,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    clear,
  }
}
