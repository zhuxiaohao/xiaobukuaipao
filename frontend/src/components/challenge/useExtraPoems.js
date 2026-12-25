// =========================================================================
// challenge/useExtraPoems.js —— 拓展古诗闯关（全年级 116 首按需加载）
// =========================================================================
import { ref, computed } from 'vue'
import { loadTermPoems } from '../../data/poems/builtin.js'

export function useExtraPoems() {
  const extraPoemTerm = ref('g1_s2')
  const extraPoemsList = ref([])
  const extraPoemLoading = ref(false)

  async function loadExtraPoemTerm(termId) {
    extraPoemTerm.value = termId
    extraPoemLoading.value = true
    try {
      extraPoemsList.value = await loadTermPoems(termId)
    } finally {
      extraPoemLoading.value = false
    }
  }

  const extraPoemLevels = computed(() =>
    extraPoemsList.value.map((p) => ({
      key: `extra_poem::${extraPoemTerm.value}::${p.title}`,
      itemId: p.title,
      subject: 'poem',
      title: p.title,
      poemTitle: p.title,
      subtitle: p.author || '',
      kind: 'poem',
      playable: true,
      isExtraPoem: true,
    })),
  )

  return { extraPoemTerm, extraPoemsList, extraPoemLoading, extraPoemLevels, loadExtraPoemTerm }
}
