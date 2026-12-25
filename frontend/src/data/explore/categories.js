// =========================================================================
// 知识探索馆分类常量（纯 ESM，零 Vue 依赖，前后端与校验脚本共用）
// =========================================================================
export const EXPLORE_CATEGORIES = [
  { id: 'all', label: '全部', icon: '🧭' },
  { id: 'science', label: '科学探索', icon: '🔬' },
  { id: 'space', label: '宇宙天文', icon: '🚀' },
  { id: 'history', label: '历史文化', icon: '🏛️' },
  { id: 'geo', label: '地理世界', icon: '🌍' },
  { id: 'coding', label: '编程创造', icon: '💻' },
  { id: 'reading', label: '阅读故事', icon: '📚' },
  { id: 'art', label: '艺术创意', icon: '🎨' },
  { id: 'life', label: '生活百科', icon: '🏠' },
]

export const EXPLORE_CATEGORY_IDS = EXPLORE_CATEGORIES.filter((c) => c.id !== 'all').map((c) => c.id)
export const EXPLORE_TOTAL_BUILTIN = 160
