// =========================================================================
// 错题怪兽辅助判定（纯函数，无 Vue 依赖，便于单测）
// =========================================================================

export const VISUAL_PROMPT_RE = /(仔细观察|观察积木|看图|如图|下图|图中|钟面|指针|涂色|阴影|数一数.*正方体|拼成|竖式)/

/** 判定是否为「题目要求看图但历史存档丢失了 visual」的旧错题 */
export function isMissingRequiredVisual(item) {
  if (!item || item.visual) return false
  return VISUAL_PROMPT_RE.test(String(item.prompt || ''))
}

/** 安全深拷贝纯 JSON 图示对象，避免函数或响应式代理写入存档 */
export function cloneVisualJson(visual) {
  if (!visual || typeof visual !== 'object') return undefined
  try {
    return JSON.parse(JSON.stringify(visual))
  } catch {
    return undefined
  }
}
