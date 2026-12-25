// =========================================================================
// composables/useCanvasScratchpad.js —— 通用手写草稿板 / 离线描红 Canvas 逻辑
// 同时复用于 MathCalcPractice.vue（手写草稿）与 ChineseHanziWriter.vue（离线描红）
// 内置 ResizeObserver + DPR 物理像素同步，避免不同屏幕下笔迹拉伸或坐标偏移
// =========================================================================
import { ref, watch, nextTick, onBeforeUnmount } from 'vue'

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
  let observer = null
  let lastCssW = 0
  let lastCssH = 0
  let currentDpr = 1

  function setPenOnly(val) {
    penOnly.value = !!val
  }

  function syncCanvasSize(c, { preserve = true } = {}) {
    if (!c) return
    const rect = c.getBoundingClientRect()
    const cssW = Math.round(rect.width)
    const cssH = Math.round(rect.height)
    if (cssW <= 0 || cssH <= 0) return
    // 防抖：忽略移动端滚动隐藏地址栏造成的微小抖动，避免误清空笔迹
    if (lastCssW > 0 && Math.abs(cssW - lastCssW) < 4 && Math.abs(cssH - lastCssH) < 4) return

    const dpr = Math.min(window.devicePixelRatio || 1, 3)
    const nextW = Math.round(cssW * dpr)
    const nextH = Math.round(cssH * dpr)

    let snapshot = null
    if (preserve && lastCssW > 0 && strokes.value > 0 && c.width > 0 && c.height > 0) {
      try {
        snapshot = document.createElement('canvas')
        snapshot.width = c.width
        snapshot.height = c.height
        snapshot.getContext('2d').drawImage(c, 0, 0)
      } catch {
        snapshot = null
      }
    }

    c.width = nextW
    c.height = nextH
    lastCssW = cssW
    lastCssH = cssH
    currentDpr = dpr

    const ctx = c.getContext('2d')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    if (snapshot) {
      ctx.drawImage(snapshot, 0, 0, snapshot.width, snapshot.height, 0, 0, cssW, cssH)
    }
  }

  function detachObserver() {
    if (observer) {
      observer.disconnect()
      observer = null
    }
    lastCssW = 0
    lastCssH = 0
  }

  watch(canvasRef, (el) => {
    detachObserver()
    if (!el) return
    nextTick(() => syncCanvasSize(el, { preserve: false }))
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => syncCanvasSize(el, { preserve: true }))
      observer.observe(el)
    }
  })

  function getPos(e, c) {
    const rect = c.getBoundingClientRect()
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    }
  }

  function onPointerDown(e) {
    const c = canvasRef.value
    if (!c) return
    if (lastCssW === 0) syncCanvasSize(c, { preserve: false })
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
    ctx.setTransform(currentDpr, 0, 0, currentDpr, 0, 0)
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
      if (!c) return
      const ctx = c.getContext('2d')
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, c.width, c.height)
      ctx.restore()
    })
  }

  onBeforeUnmount(detachObserver)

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
