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

<script>
// 提升至模块顶层作用域，避免组件重新挂载时缓存失效
const rubyCache = new Map()
const HAN_RE = /[\u4e00-\u9fff]/
</script>

<script setup>
import { computed } from 'vue'
import { pinyin } from 'pinyin-pro'

const props = defineProps({
  text: { type: String, default: '' },
})

const segments = computed(() => {
  const s = String(props.text || '')
  if (!s) return []
  if (rubyCache.has(s)) return rubyCache.get(s)

  let pyList = []
  try {
    pyList = pinyin(s, { type: 'array', toneType: 'symbol', nonZh: 'spaced' })
  } catch {
    pyList = []
  }

  const chars = [...s]
  const out = []
  let pyIdx = 0
  for (const ch of chars) {
    if (HAN_RE.test(ch)) {
      let py = ''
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
  if (rubyCache.size > 300) rubyCache.clear()
  rubyCache.set(s, out)
  return out
})
</script>
