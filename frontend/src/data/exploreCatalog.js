// =========================================================================
// 知识探索中心兼容出口（保留 EXPLORE_CATEGORIES / EXPLORE_ITEMS 供旧测试与工具读取）
// 学生端组件 ExploreModule.vue 仅通过 ./explore/index.js 动态按分类懒加载，不静态引入本文件
// =========================================================================
import { EXPLORE_CATEGORIES } from './explore/index.js'
import { SCIENCE_ITEMS } from './explore/science.js'
import { SPACE_ITEMS } from './explore/space.js'
import { HISTORY_ITEMS } from './explore/history.js'
import { GEO_ITEMS } from './explore/geo.js'
import { CODING_ITEMS } from './explore/coding.js'
import { READING_ITEMS } from './explore/reading.js'
import { ART_ITEMS } from './explore/art.js'
import { LIFE_ITEMS } from './explore/life.js'

export { EXPLORE_CATEGORIES }
export const EXPLORE_ITEMS = [
  ...SCIENCE_ITEMS,
  ...SPACE_ITEMS,
  ...HISTORY_ITEMS,
  ...GEO_ITEMS,
  ...CODING_ITEMS,
  ...READING_ITEMS,
  ...ART_ITEMS,
  ...LIFE_ITEMS,
]
export const EXPLORE_TOTAL_COUNT = EXPLORE_ITEMS.length
