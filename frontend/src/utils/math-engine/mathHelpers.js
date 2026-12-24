// =========================================================================
// 精确数学运算与文本工具（定点小数 / 分数 / 干扰项 / TTS 读题友好）
// =========================================================================

export function gcd(a, b) {
  a = Math.abs(Math.trunc(Number(a)))
  b = Math.abs(Math.trunc(Number(b)))
  while (b) {
    const t = a % b
    a = b
    b = t
  }
  return a || 1
}

export function lcm(a, b) {
  a = Math.abs(Math.trunc(Number(a)))
  b = Math.abs(Math.trunc(Number(b)))
  if (!a || !b) return 0
  return (a / gcd(a, b)) * b
}

/** 分数化简，返回 { n, d }，保证 d > 0 且 gcd(n, d) === 1 */
export function simplifyFrac(n, d) {
  n = Number(n)
  d = Number(d)
  if (!Number.isFinite(n) || !Number.isFinite(d) || d === 0) {
    throw new Error(`非法分数: ${n}/${d}`)
  }
  if (d < 0) {
    n = -n
    d = -d
  }
  const g = gcd(n, d)
  return { n: n / g, d: d / g }
}

/** 将任意数值按指定小数位转成定点整数（字符串解析，避免浮点误差） */
function toScaledInt(x, scale) {
  const s = String(x).trim()
  const neg = s.startsWith('-')
  const body = neg ? s.slice(1) : s
  const [ip = '0', fp = ''] = body.split('.')
  const pow = 10 ** scale
  const frac = (fp + '0'.repeat(scale)).slice(0, scale)
  const tail = fp.slice(scale)
  let val = Number(ip || '0') * pow + Number(frac || '0')
  if (Number(tail[0] || '0') >= 5) val += 1
  return neg ? -val : val
}

function fromScaledInt(val, scale) {
  if (scale === 0) return String(val)
  const neg = val < 0
  const abs = Math.abs(val)
  const pow = 10 ** scale
  const ip = Math.floor(abs / pow)
  const fp = String(abs % pow).padStart(scale, '0').replace(/0+$/, '')
  return `${neg ? '-' : ''}${ip}${fp ? '.' + fp : ''}`
}

/** 定点小数加法（返回精确字符串） */
export function decAdd(a, b, scale = 2) {
  return fromScaledInt(toScaledInt(a, scale) + toScaledInt(b, scale), scale)
}

/** 定点小数减法（返回精确字符串） */
export function decSub(a, b, scale = 2) {
  return fromScaledInt(toScaledInt(a, scale) - toScaledInt(b, scale), scale)
}

/** 定点小数乘法（返回精确字符串，结果保留 scale 位小数） */
export function decMul(a, b, scale = 2) {
  const sa = toScaledInt(a, scale)
  const sb = toScaledInt(b, scale)
  return fromScaledInt(Math.round((sa * sb) / 10 ** scale), scale)
}

/** 定点小数除法（返回精确字符串，结果保留 scale 位小数） */
export function decDiv(a, b, scale = 2) {
  const sb = toScaledInt(b, scale)
  if (sb === 0) throw new Error('除数不能为 0')
  const sa = toScaledInt(a, scale)
  return fromScaledInt(Math.round((sa * 10 ** scale) / sb), scale)
}

/** 格式化数值：消除浮点尾差、去掉多余的尾部 0 */
export function formatNum(n, maxDec = 4) {
  if (typeof n === 'string') {
    const s = n.trim()
    if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s)) {
      return fromScaledInt(toScaledInt(s, maxDec), maxDec)
    }
    return s
  }
  if (!Number.isFinite(Number(n))) return String(n)
  return Number(Number(n).toFixed(maxDec)).toString()
}

/** 生成无重复、无 NaN、不越界的数值干扰项（字符串数组） */
export function makeNumericDistractors(ans, opts = {}) {
  const { count = 3, step = 1, min = -Infinity, max = Infinity, isDecimal = false } = opts
  const base = Number(ans)
  const out = new Set([formatNum(ans)])
  const offsets = [step, -step, step * 2, -step * 2, step * 3, -step * 3, step * 5, -step * 5, step * 10, -step * 10]
  for (const off of offsets) {
    if (out.size >= count + 1) break
    const val = isDecimal ? Number(decAdd(base, off, 2)) : base + off
    if (!Number.isFinite(val) || val < min || val > max) continue
    const s = formatNum(val)
    if (!/\.\d{5,}/.test(s)) out.add(s)
  }
  out.delete(formatNum(ans))
  return [...out].slice(0, count)
}

/** 把题干中的数学符号转成自然中文读法，供朗读引擎使用 */
export function toTts(text) {
  let s = String(text ?? '')
  // 时间 3:15 -> 3时15分
  s = s.replace(/(\d{1,2}):(\d{2})/g, '$1时$2分')
  // 分数 3/4 -> 四分之三
  s = s.replace(/(\d+)\/(\d+)/g, (_, a, b) => `${b}分之${a}`)
  // 负数 -3 -> 负3（仅行首或括号/标点后）；算式中的 - 读作“减”
  s = s.replace(/(^|[（(：:，,])[-－](\d+(?:\.\d+)?)/g, '$1负$2')
  s = s.replace(/\s*[-－]\s*/g, ' 减 ')
  s = s.replace(/×/g, '乘').replace(/÷/g, '除以').replace(/\+/g, '加').replace(/=/g, '等于')
  s = s.replace(/＞/g, '大于').replace(/＜/g, '小于').replace(/>/g, '大于').replace(/</g, '小于')
  s = s.replace(/□/g, '方框').replace(/○/g, '圆圈').replace(/★/g, '五角星').replace(/▲/g, '三角形').replace(/△/g, '三角形').replace(/●/g, '圆点')
  s = s.replace(/π/g, '派').replace(/°/g, '度').replace(/%/g, '%')
  s = s.replace(/：/g, '：')
  return s
}
