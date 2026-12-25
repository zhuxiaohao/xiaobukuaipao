// =========================================================================
// challenge/useChallengeCatalog.js —— 教材目录 → 科目关卡与进度派生（纯计算）
// =========================================================================
import { computed } from 'vue'
import { store, curriculum, activeTerm, activeTermMeta } from '../../store/app.js'
import { getTextbookToc } from '../../data/textbookToc.js'
import { buildChallengeSubjects } from '../../utils/challenge.js'

export function useChallengeCatalog() {
  const toc = computed(() => getTextbookToc(activeTerm.value))
  const subjects = computed(() => buildChallengeSubjects(curriculum.value, toc.value, activeTerm.value).subjects)
  const hasToc = computed(() => subjects.value.length > 0)
  const termLabel = computed(() => activeTermMeta.value?.label || '当前教材')

  function starsOf(lv) {
    return Math.max(0, Math.min(3, Number(store.profile?.challengeProgress?.[lv.key]?.stars) || 0))
  }
  function flatItems(subject) {
    return (subject?.groups || []).flatMap((g) => g.items || [])
  }
  function playableItems(subject) {
    return flatItems(subject).filter((lv) => lv.playable)
  }
  function isUnlocked(lv) {
    if (!lv?.playable) return false
    const subject = subjects.value.find((s) => s.id === lv.subject)
    if (!subject) return false
    const list = playableItems(subject)
    const idx = list.findIndex((x) => x.key === lv.key)
    if (idx <= 0) return true
    return starsOf(list[idx - 1]) >= 1 || starsOf(lv) >= 1
  }
  function ensurePlayableSubject(activeSubject) {
    const cur = subjects.value.find((s) => s.id === activeSubject.value)
    if (cur && playableItems(cur).length > 0) return
    const firstPlayable = subjects.value.find((s) => playableItems(s).length > 0)
    activeSubject.value = firstPlayable?.id || subjects.value[0]?.id || 'chinese'
  }

  const allPlayableLevels = computed(() => subjects.value.flatMap((s) => playableItems(s)))
  const totalPlayable = computed(() => allPlayableLevels.value.length)
  const clearedCount = computed(() => allPlayableLevels.value.filter((lv) => starsOf(lv) >= 1).length)
  const totalStars = computed(() => allPlayableLevels.value.reduce((sum, lv) => sum + starsOf(lv), 0))

  return {
    subjects,
    hasToc,
    termLabel,
    starsOf,
    flatItems,
    playableItems,
    isUnlocked,
    ensurePlayableSubject,
    allPlayableLevels,
    totalPlayable,
    clearedCount,
    totalStars,
  }
}
