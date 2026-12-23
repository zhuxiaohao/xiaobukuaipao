// 内置学段古诗目录（仅打包当前已启用的 3 个学段，高年级学段按需动态加载）
import g1_s1 from './g1_s1.js'
import g1_s2 from './g1_s2.js'
import g2_s1 from './g2_s1.js'

export const BUILTIN_POEM_CATALOG = {
  g1_s1,
  g1_s2,
  g2_s1,
}

const loaders = {
  g1_s1: () => Promise.resolve(g1_s1),
  g1_s2: () => Promise.resolve(g1_s2),
  g2_s1: () => Promise.resolve(g2_s1),
  g2_s2: () => import('./g2_s2.js').then((m) => m.default),
  g3_s1: () => import('./g3_s1.js').then((m) => m.default),
  g3_s2: () => import('./g3_s2.js').then((m) => m.default),
  g4_s1: () => import('./g4_s1.js').then((m) => m.default),
  g4_s2: () => import('./g4_s2.js').then((m) => m.default),
  g5_s1: () => import('./g5_s1.js').then((m) => m.default),
  g5_s2: () => import('./g5_s2.js').then((m) => m.default),
  g6_s1: () => import('./g6_s1.js').then((m) => m.default),
  g6_s2: () => import('./g6_s2.js').then((m) => m.default),
}

export async function loadTermPoems(termId) {
  const loader = loaders[termId]
  return loader ? loader() : []
}
