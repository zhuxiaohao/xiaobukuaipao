// =========================================================================
// challenge/toyHelpers.js —— 闯关关卡 → 互动教具直达映射（纯函数）
// =========================================================================

/** 为闯关章节关联可亲手操作的互动玩具（点击直达，不干扰原闯关答题） */
export function toyForLevel(lv) {
  if (!lv) return null
  const title = String(lv.title || '')
  if (lv.subject === 'math') {
    if (lv.kind === 'money' || title.includes('人民币') || title.includes('元、角') || title.includes('购物') || title.includes('付钱')) {
      return { label: '🏪 小店', tab: 'math', sub: 'market', badgeCls: 'bg-emerald-50 border-emerald-300 text-emerald-700' }
    }
    if (title.includes('时间') || title.includes('钟')) {
      return { label: '⏰ 钟表', tab: 'math', sub: 'clock', badgeCls: 'bg-amber-50 border-amber-300 text-amber-700' }
    }
    if (title.includes('乘法') || lv.kind === 'mul') {
      return { label: '🧱 积木', tab: 'math', sub: 'interactive', topic: 'mul', badgeCls: 'bg-amber-50 border-amber-300 text-amber-700' }
    }
    if (title.includes('退位') || title.includes('20以内的减法')) {
      return { label: '🎈 破十', tab: 'math', sub: 'interactive', topic: 'break10', badgeCls: 'bg-rose-50 border-rose-300 text-rose-700' }
    }
    if (lv.kind === 'carry9' || lv.kind === 'carry876' || lv.kind === 'carry5432' || title.includes('进位') || title.includes('凑十') || title.includes('20以内')) {
      return { label: '🍎 凑十', tab: 'math', sub: 'interactive', topic: 'make10', badgeCls: 'bg-sky-50 border-sky-300 text-sky-700' }
    }
    if (lv.kind === 'add5_compare' || lv.kind === 'add10_compare' || lv.kind === 'count20_order' || title.includes('比大小') || title.includes('5以内') || title.includes('6~10') || title.includes('11~20')) {
      return { label: '⚖️ 天平', tab: 'math', sub: 'interactive', topic: 'balance', badgeCls: 'bg-emerald-50 border-emerald-300 text-emerald-700' }
    }
    return { label: '🍎 玩算理', tab: 'math', sub: 'interactive', topic: 'make10', badgeCls: 'bg-sky-50 border-sky-300 text-sky-700' }
  }
  if (lv.subject === 'chinese' && lv.kind === 'pinyin') {
    return { label: '🚂 声调车', tab: 'chinese', sub: 'pinyin', badgeCls: 'bg-pink-50 border-pink-300 text-pink-700' }
  }
  if (lv.subject === 'english') {
    return { label: '🧩 拼词台', tab: 'english', sub: 'phonics', badgeCls: 'bg-indigo-50 border-indigo-300 text-indigo-700' }
  }
  if (lv.subject === 'poem') {
    return { label: '🎋 跟读讲解', tab: 'chinese', sub: 'poem', badgeCls: 'bg-orange-50 border-orange-300 text-orange-700' }
  }
  return null
}
