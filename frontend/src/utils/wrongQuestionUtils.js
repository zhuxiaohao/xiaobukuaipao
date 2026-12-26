// =========================================================================
// 错题怪兽辅助判定（纯函数，无 Vue 依赖，便于单测）
// =========================================================================

export const VISUAL_PROMPT_RE = /(仔细观察|观察积木|看一看|看图|如图|下图|图中|图示|积木|长方体|正方体|圆柱|圆锥|球体|立体图形|平面图形|三角形|正方形|长方形|梯形|平行四边形|钟面|指针|涂色|阴影|数一数|拼成|竖式|算盘|计数器|天平|数轴|方格|表格|统计图|折线图|条形图|展开图)/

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
