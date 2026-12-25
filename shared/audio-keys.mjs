/**
 * 前后端共用音频 Key 生成规则（纯 ESM，零 Vue 依赖）。
 * 使用确定性 FNV-1a 32-bit 短哈希，避免中文长句/英文标点直接做文件名导致
 * URL 过长、文件系统非法字符或排序调整导致的错位重生成。
 */
export function shortTextHash(text) {
  const s = String(text || '').trim()
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

export const gardenAudioKey = (text) => `garden_${shortTextHash(text)}`
export const sentenceAudioKey = (text) => `sent_${shortTextHash(String(text || '').trim().toLowerCase())}`
