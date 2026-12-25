// =========================================================================
// 小学语文分级阅读理解题库统一入口（按学段懒加载 + 内存缓存）
// =========================================================================

export const READING_BANDS = [
  { id: 'low', label: '1-2 年级', desc: '儿歌、童话与生活观察（80-160字）', icon: '🌱' },
  { id: 'mid', label: '3-4 年级', desc: '寓言、写景散文与科普小品（200-350字）', icon: '🌿' },
  { id: 'high', label: '5-6 年级', desc: '记叙文、说明文与哲理短文（350-550字）', icon: '🌳' },
]

const BAND_LOADERS = {
  low: () => import('./low.js').then((m) => m.LOW_READINGS),
  mid: () => import('./mid.js').then((m) => m.MID_READINGS),
  high: () => import('./high.js').then((m) => m.HIGH_READINGS),
}

const bandCache = new Map()

/**
 * 根据学期标识返回对应阅读学段（g1_s1~g2_s2 -> low，g3_s1~g4_s2 -> mid，g5_s1~g6_s2 -> high）
 */
export function bandByGradeTerm(gradeTerm) {
  if (typeof gradeTerm !== 'string') return 'low'
  const match = gradeTerm.trim().match(/^g([1-6])(?:_s[12])?$/i)
  if (!match) return 'low'
  const grade = Number(match[1])
  if (grade <= 2) return 'low'
  if (grade <= 4) return 'mid'
  return 'high'
}

/**
 * 按学段异步加载阅读篇目（带内存缓存）
 */
export async function loadReadingBand(band) {
  const loader = BAND_LOADERS[band]
  if (!loader) return []
  if (!bandCache.has(band)) {
    const promise = loader().catch((err) => {
      bandCache.delete(band)
      throw err
    })
    bandCache.set(band, promise)
  }
  return bandCache.get(band)
}

/**
 * 并行加载全部学段的阅读篇目
 */
export async function loadAllReadingBands() {
  const lists = await Promise.all(READING_BANDS.map((b) => loadReadingBand(b.id)))
  return lists.flat()
}
