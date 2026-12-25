// =========================================================================
// 家长端「本周成长战报」原生 Canvas 高清长图（750 × 1200 @2x，零第三方依赖）
// 生成 PNG 可直接长按保存 / 分享至微信，严守主包体积预算
// =========================================================================
import { localDateStr } from '../../../shared/date-rng.mjs'
import { addDays } from './vocabSrs.js'

const W = 750
const H = 1200

function getWeekDates(today = localDateStr()) {
  const list = []
  for (let i = 6; i >= 0; i--) list.push(addDays(today, -i))
  return list
}

/** 汇总近 7 天学习数据，供海报与单测复用 */
export function collectWeeklyPosterData(profile, today = localDateStr(), parentMessage = '') {
  const p = profile || {}
  const dates = getWeekDates(today)
  const history = new Set(p.historyDates || [])
  const dr = p.dailyRecords || {}
  const subjects = {
    math: { count: 0, right: 0, total: 0, name: '数学', color: '#f59e0b' },
    chinese: { count: 0, right: 0, total: 0, name: '语文', color: '#f43f5e' },
    english: { count: 0, right: 0, total: 0, name: '英语', color: '#8b5cf6' },
  }
  for (const d of dates) {
    const day = dr[d] || {}
    for (const [key, s] of Object.entries(day)) {
      const sub = subjects[key]
      if (!sub) continue
      const right = Number(s?.correct_count) || 0
      const wrong = Number(s?.wrong_count) || 0
      sub.count += right + wrong
      sub.right += right
      sub.total += right + wrong
    }
  }
  const total = subjects.math.total + subjects.chinese.total + subjects.english.total
  const right = subjects.math.right + subjects.chinese.right + subjects.english.right
  const focusMinutes = dates.reduce((sum, d) => sum + (Number(p.focusSessions?.[d]?.minutes) || 0), 0)
  const pet = p.pet || {}
  return {
    childName: p.nickname || p.username || '小朋友',
    gradeTerm: p.gradeTerm || 'g1_s1',
    weekRange: `${dates[0].slice(5)} ~ ${dates[6].slice(5)}`,
    daysLearned: dates.filter((d) => history.has(d)).length,
    totalMinutes: focusMinutes + total,
    accuracy: total ? Math.round((right / total) * 100) : 0,
    subjects: Object.values(subjects).map((s) => ({
      ...s,
      pct: s.total ? Math.round((s.right / s.total) * 100) : 0,
    })),
    monstersCleared: Number(p.counters?.wrongCleared) || Number(p.counters?.monsters) || 0,
    stars: Number(p.stars) || 0,
    petImage: `/assets/pets/${pet.activeSpecies || 'dino'}_stage_${Math.max(1, Math.min(5, Number(pet.stage) || 1))}.png`,
    petName: pet.name || '小步龙',
    petLevel: Number(pet.level) || 1,
    parentMessage: String(parentMessage || '每天进步一点点，爸爸妈妈为你骄傲！').slice(0, 60),
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function card(ctx, x, y, w, h, fill = '#ffffff', stroke = '#e2e8f0') {
  ctx.save()
  ctx.shadowColor = 'rgba(15, 23, 42, 0.07)'
  ctx.shadowBlur = 18
  ctx.shadowOffsetY = 6
  roundRect(ctx, x, y, w, h, 28)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.restore()
  roundRect(ctx, x, y, w, h, 28)
  ctx.strokeStyle = stroke
  ctx.lineWidth = 2
  ctx.stroke()
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  let line = ''
  let lines = 0
  for (const ch of String(text || '')) {
    const test = line + ch
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight)
      lines++
      if (lines >= maxLines) return
      line = ch
    } else {
      line = test
    }
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight)
}

function loadImage(src) {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') return resolve(null)
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

/** 在给定 canvas 上渲染高清长图 */
export async function renderWeeklyPoster(canvas, data) {
  const ctx = canvas.getContext('2d')
  canvas.width = W * 2
  canvas.height = H * 2
  ctx.scale(2, 2)

  const bg = ctx.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, '#eef2ff')
  bg.addColorStop(0.42, '#fdf2f8')
  bg.addColorStop(1, '#ecfdf5')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)

  // 顶部标题区
  ctx.fillStyle = '#4338ca'
  ctx.font = 'bold 22px sans-serif'
  ctx.fillText('小步成长乐园 · 本周成长战报', 56, 74)
  ctx.fillStyle = '#64748b'
  ctx.font = '18px sans-serif'
  ctx.fillText(data.weekRange, 56, 106)

  card(ctx, 40, 132, 670, 195, '#ffffff', '#c7d2fe')
  ctx.fillStyle = '#1e1b4b'
  ctx.font = 'bold 42px sans-serif'
  ctx.fillText(`${data.childName} 的一周`, 72, 196)
  ctx.fillStyle = '#6366f1'
  ctx.font = 'bold 20px sans-serif'
  ctx.fillText(`${data.gradeTerm}  ·  连续学习 ${data.daysLearned} 天`, 72, 236)
  ctx.fillStyle = '#475569'
  ctx.font = '19px sans-serif'
  ctx.fillText(`本周学习 ${data.totalMinutes} 分钟   总正确率 ${data.accuracy}%`, 72, 276)
  ctx.fillText(`⭐ 当前星星 ${data.stars}    👾 消灭错题怪兽 ${data.monstersCleared} 只`, 72, 308)

  // 宠物立绘卡片
  card(ctx, 40, 348, 670, 210, '#ffffff', '#fed7aa')
  ctx.fillStyle = '#9a3412'
  ctx.font = 'bold 24px sans-serif'
  ctx.fillText(`进化伙伴 · ${data.petName} Lv.${data.petLevel}`, 72, 396)
  const img = await loadImage(data.petImage)
  if (img) {
    ctx.save()
    roundRect(ctx, 560, 368, 124, 124, 24)
    ctx.clip()
    ctx.drawImage(img, 560, 368, 124, 124)
    ctx.restore()
  } else {
    ctx.font = '84px sans-serif'
    ctx.fillText('🦁', 570, 476)
  }
  ctx.fillStyle = '#78716c'
  ctx.font = '18px sans-serif'
  ctx.fillText('陪孩子一起闯关、一起长大', 72, 448)
  ctx.fillText('每一次答对，都是成长的一小步', 72, 482)
  ctx.fillText('把掌声送给坚持学习的你 👏', 72, 516)

  // 三科练习量与正确率条形图
  card(ctx, 40, 578, 670, 340, '#ffffff', '#bbf7d0')
  ctx.fillStyle = '#065f46'
  ctx.font = 'bold 24px sans-serif'
  ctx.fillText('三科练习量与正确率', 72, 626)
  data.subjects.forEach((s, i) => {
    const y = 672 + i * 78
    ctx.fillStyle = '#1e293b'
    ctx.font = 'bold 20px sans-serif'
    ctx.fillText(`${s.name}  ${s.count} 题`, 72, y)
    ctx.fillStyle = '#64748b'
    ctx.font = 'bold 18px sans-serif'
    ctx.fillText(`${s.pct}%`, 632, y)
    roundRect(ctx, 72, y + 14, 578, 18, 9)
    ctx.fillStyle = '#e2e8f0'
    ctx.fill()
    roundRect(ctx, 72, y + 14, Math.max(6, (578 * s.pct) / 100), 18, 9)
    ctx.fillStyle = s.color
    ctx.fill()
  })

  // 家长寄语
  card(ctx, 40, 938, 670, 176, '#fffbeb', '#fde68a')
  ctx.fillStyle = '#92400e'
  ctx.font = 'bold 22px sans-serif'
  ctx.fillText('💌 家长寄语', 72, 986)
  ctx.fillStyle = '#78350f'
  ctx.font = '20px sans-serif'
  wrapText(ctx, data.parentMessage, 72, 1030, 600, 34, 3)

  ctx.fillStyle = '#94a3b8'
  ctx.font = '16px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('小步成长乐园 · 把每一次进步都留下来', W / 2, 1160)
  ctx.textAlign = 'left'
  return canvas
}

/** 一键生成并下载高清 PNG 周报 */
export async function downloadWeeklyPoster(profile, parentMessage = '') {
  const data = collectWeeklyPosterData(profile, localDateStr(), parentMessage)
  const canvas = document.createElement('canvas')
  await renderWeeklyPoster(canvas, data)
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('海报生成失败')
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `xiaobu-weekly-${data.childName}-${localDateStr().replace(/-/g, '')}.png`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return a.download
}
