// =========================================================================
// 小学分级英语绘本与短文阅读库统一入口
// - 支持 L1 / L2 / L3 三个级别按需动态分包加载，并带内存缓存
// =========================================================================

export const READER_LEVELS = [
  { id: 'L1', label: 'L1 启蒙级', grades: '1-2 年级', desc: '35-65 词 · 绘本重复句式', icon: '🌱' },
  { id: 'L2', label: 'L2 进阶级', grades: '3-4 年级', desc: '70-110 词 · 校园与自然故事', icon: '🌿' },
  { id: 'L3', label: 'L3 冲刺级', grades: '5-6 年级', desc: '110-160 词 · 科普环保与日记', icon: '🌳' },
]

export const READER_THEMES = [
  { id: 'all', label: '全部主题', icon: '📚' },
  { id: 'animals', label: '动物伙伴', icon: '🐶' },
  { id: 'school', label: '校园生活', icon: '🎒' },
  { id: 'family', label: '温暖家庭', icon: '🏠' },
  { id: 'nature', label: '自然万象', icon: '🌸' },
  { id: 'festival', label: '节日文化', icon: '🏮' },
  { id: 'science', label: '趣味科普', icon: '🔬' },
  { id: 'daily', label: '日常习惯', icon: '⏰' },
]

const LEVEL_LOADERS = {
  L1: () => import('./level1.js').then((m) => m.L1_READERS || []),
  L2: () => import('./level2.js').then((m) => m.L2_READERS || []),
  L3: () => import('./level3.js').then((m) => m.L3_READERS || []),
}

const levelCache = new Map()
const pendingCache = new Map()

/** 按级别动态加载阅读分包（命中内存缓存直接返回） */
export async function loadReaderLevel(level) {
  if (!LEVEL_LOADERS[level]) return []
  if (levelCache.has(level)) return levelCache.get(level)
  if (!pendingCache.has(level)) {
    const promise = LEVEL_LOADERS[level]()
      .then((list) => {
        const result = Array.isArray(list) ? list : []
        levelCache.set(level, result)
        pendingCache.delete(level)
        return result
      })
      .catch((err) => {
        pendingCache.delete(level)
        throw err
      })
    pendingCache.set(level, promise)
  }
  return pendingCache.get(level)
}

/** 并行加载全部级别阅读材料 */
export async function loadAllReaderLevels() {
  const groups = await Promise.all(READER_LEVELS.map((item) => loadReaderLevel(item.id)))
  return groups.flat()
}
