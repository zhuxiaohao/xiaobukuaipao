<template>
  <span class="ruby-text leading-[2.1]">
    <template v-for="(seg, i) in segments" :key="i">
      <ruby v-if="seg.py" class="mx-[0.5px]">
        <span>{{ seg.ch }}</span>
        <rt class="text-[0.58em] font-bold text-stone-500 select-none">{{ seg.py }}</rt>
      </ruby>
      <span v-else>{{ seg.ch }}</span>
    </template>
  </span>
</template>

<script setup>
import { computed } from 'vue'
import { pinyin } from 'pinyin-pro'

const props = defineProps({
  text: { type: String, default: '' },
})

const cache = new Map()
const HAN_RE = /[\u4e00-\u9fff]/

const segments = computed(() => {
  const s = String(props.text || '')
  if (!s) return []
  if (cache.has(s)) return cache.get(s)

  let pyList = []
  try {
    pyList = pinyin(s, { type: 'array', toneType: 'symbol', nonZh: 'spaced' })
  } catch {
    pyList = []
  }

  // pinyin-pro 在 nonZh:'spaced' 下对非汉字可能合并或跳过，这里逐字符对齐更安全
  const chars = [...s]
  const out = []
  let pyIdx = 0
  for (const ch of chars) {
    if (HAN_RE.test(ch)) {
      let py = ''
      // 取按词上下文的拼音，避免单独注音丢失多音字语境
      while (pyIdx < pyList.length && pyList[pyIdx] === '') pyIdx++
      const candidate = pyList[pyIdx]
      if (candidate && !HAN_RE.test(candidate) && candidate !== ch) {
        py = candidate
        pyIdx++
      } else {
        try {
          py = pinyin(ch, { toneType: 'symbol' })
        } catch {
          py = ''
        }
      }
      out.push({ ch, py })
    } else {
      if (pyList[pyIdx] === ch || (ch === ' ' && pyList[pyIdx] === ' ')) pyIdx++
      out.push({ ch, py: '' })
    }
  }
  if (cache.size > 200) cache.clear()
  cache.set(s, out)
  return out
})
</script>
