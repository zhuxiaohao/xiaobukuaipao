// 闯关题目生成基础工具
function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)]
}

function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** 去重、含答案、最多 count 个选项（按 pools 优先级补齐） */
function makeOptions(answer, pools, count = 4) {
  const ans = String(answer)
  const out = [ans]
  outer: for (const pool of pools || []) {
    for (const c of pool || []) {
      if (out.length >= count) break outer
      const s = String(c)
      if (!s || s === ans || out.includes(s)) continue
      out.push(s)
    }
  }
  return shuffle(out)
}

function nearbyNumbers(ans, { min = 0, max = 100, spread = 5, count = 10 } = {}) {
  const out = []
  for (let d = 1; out.length < count && d <= spread + 6; d++) {
    const up = ans + d
    const down = ans - d
    if (up <= max) out.push(up)
    if (down >= min) out.push(down)
  }
  return shuffle(out)
}

function numOptions(answer, opts = {}) {
  const ans = Number(answer)
  return makeOptions(ans, [nearbyNumbers(ans, opts)], 4)
}

// -------------------------------------------------------------------------
// 星级与奖励（按错题数，适配 2~7 题不同题数）
// -------------------------------------------------------------------------

export { randInt, pick, shuffle, makeOptions, nearbyNumbers, numOptions }
