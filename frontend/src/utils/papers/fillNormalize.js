/**
 * 填空题判分归一化：兼容全角空格、全角撇号/引号与多余空白。
 * 例如：`don’t`、`don't`、`  DON’T  ` 归一化后一致。
 */
export function normalizeFill(text) {
  return String(text || '')
    .replace(/\u3000/g, ' ')
    .replace(/[’‘]/g, "'")
    .replace(/[”“]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}
