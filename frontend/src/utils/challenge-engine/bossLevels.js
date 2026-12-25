// 教材目录 → 闯关科目/分组/关卡
import { levelKey } from './scoring.js'
function stripNumber(title) {
  return String(title || '').replace(/^\s*\d+\s*[.、]?\s*/, '').trim()
}

function titleKey(title) {
  return stripNumber(title)
    .replace(/[（(].*?[)）]/g, '')
    .replace(/\s+/g, '')
}

function findLesson(lessonMap, rawTitle) {
  const raw = String(rawTitle || '').trim()
  if (!raw) return null
  return lessonMap.get(raw) || lessonMap.get('#' + titleKey(raw)) || null
}

/**
 * 依据教材目录生成当前学期的闯关科目/分组/关卡
 * @returns {{ termId: string, subjects: Array }}
 */
function buildChallengeSubjects(cur, toc, termId) {
  if (!cur || !toc) return { termId, subjects: [] }
  const subjects = []

  // ---------------- 语文 ----------------
  const lessonMap = new Map()
  for (const u of cur.chineseUnits || []) {
    for (const l of u.lessons || []) {
      const entry = {
        title: l.title,
        chars: Array.isArray(l.chars) ? l.chars.filter(Boolean) : [],
        unitId: u.id,
        unitTitle: u.title,
      }
      lessonMap.set(String(l.title || '').trim(), entry)
      const tk = titleKey(l.title)
      if (tk && !lessonMap.has('#' + tk)) lessonMap.set('#' + tk, entry)
    }
  }
  const termHanzi = Array.isArray(cur.hanzi) ? cur.hanzi : cur.dictation || []

  const pinyinPool = []
  for (const g of toc.chinese?.groups || []) {
    for (const it of g.items || []) {
      if (it.kind === 'pinyin') {
        pinyinPool.push({
          id: it.id,
          letters: Array.isArray(it.letters) ? [...it.letters] : [],
          category: it.category || '韵母',
        })
      }
    }
  }

  // 目录条目自带 chars 的（我上学了 / 快乐读书吧 / 天地人）优先用 TOC 认读字，
  // 其余课文/园地仍从写字表素材取字；取不到字的条目直接不生成关卡（不进地图）
  const tocCnGroups = toc.chinese?.groups || []
  const cnGroups = tocCnGroups.length
    ? tocCnGroups
        .map((g) => {
          const unitChars = (cur.chineseUnits || [])
            .find((u) => u.id === g.id)
            ?.lessons?.flatMap((l) => l.chars || []) || []
          const items = (g.items || [])
            .map((it) => {
              const base = {
                key: levelKey(termId, 'chinese', it.id),
                itemId: it.id,
                subject: 'chinese',
                title: it.title,
                kind: it.kind,
                groupId: g.id,
                groupTitle: g.title,
              }
              if (it.kind === 'pinyin') {
                const letters = Array.isArray(it.letters) ? [...it.letters] : []
                return {
                  ...base,
                  playable: letters.length > 0,
                  placeholder: letters.length === 0,
                  letters,
                  category: it.category || '韵母',
                  allPinyin: pinyinPool,
                }
              }
              if (it.kind === 'lesson' || it.kind === 'garden' || it.kind === 'prose' || it.kind === 'reading') {
                const tocChars = Array.isArray(it.chars) ? it.chars.filter(Boolean) : []
                const found = tocChars.length ? null : findLesson(lessonMap, it.matchTitle || it.title)
                const chars = tocChars.length ? [...tocChars] : found ? [...found.chars] : []
                const playable = chars.length > 0
                return {
                  ...base,
                  playable,
                  placeholder: !playable,
                  chars,
                  unitChars: playable ? unitChars : [],
                  termChars: termHanzi,
                }
              }
              return { ...base, playable: false, placeholder: true }
            })
            .filter((lv) => lv.playable)
          return { id: g.id, title: g.title, items }
        })
        .filter((g) => g.items.length)
    : (cur.chineseUnits || [])
        .map((u) => {
          const unitChars = (u.lessons || []).flatMap((l) => (Array.isArray(l.chars) ? l.chars.filter(Boolean) : []))
          const items = (u.lessons || [])
            .map((l, idx) => {
              const chars = Array.isArray(l.chars) ? l.chars.filter(Boolean) : []
              if (!chars.length) return null
              const itemId = `${u.id}_l${idx + 1}`
              return {
                key: levelKey(termId, 'chinese', itemId),
                itemId,
                subject: 'chinese',
                title: l.title,
                kind: 'lesson',
                groupId: u.id,
                groupTitle: u.title,
                playable: true,
                placeholder: false,
                chars,
                unitChars,
                termChars: termHanzi,
              }
            })
            .filter(Boolean)
          return { id: u.id, title: u.title, items }
        })
        .filter((g) => g.items.length)
  subjects.push({ id: 'chinese', label: '语文', icon: '📖', groups: cnGroups })

  // ---------------- 数学 ----------------
  const mathItems = (toc.math?.chapters || []).map((ch) => ({
    key: levelKey(termId, 'math', ch.id),
    itemId: ch.id,
    subject: 'math',
    title: ch.title,
    subtitle: ch.subtitle || '',
    kind: ch.kind || 'math_game',
    groupTitle: ch.group || '',
    templateIds: Array.isArray(ch.templateIds) ? ch.templateIds : undefined,
    termId,
    playable: true,
    placeholder: false,
  }))
  // 若目录带 group 字段，按单元自动分组展示；否则保持单组兼容
  const hasMathGroups = mathItems.some((it) => it.groupTitle)
  let mathGroups
  if (hasMathGroups) {
    const map = new Map()
    for (const it of mathItems) {
      const gName = it.groupTitle || toc.math?.title || '数学章节'
      if (!map.has(gName)) map.set(gName, { id: `mg_${map.size}`, title: gName, items: [] })
      map.get(gName).items.push(it)
    }
    mathGroups = Array.from(map.values())
  } else {
    mathGroups = [{ id: 'math', title: toc.math?.title || '数学章节', items: mathItems }]
  }
  subjects.push({
    id: 'math',
    label: '数学',
    icon: '🧮',
    groups: mathGroups,
  })

  // ---------------- 英语 ----------------
  const enUnitMap = new Map((cur.englishUnits || []).map((u) => [u.id, u]))
  const enItems = []
  const tocEnUnits = toc.english?.units || []
  if (tocEnUnits.length) {
    for (const un of tocEnUnits) {
      const ids = un.kind === 'revision' ? un.from || [] : [un.id]
      const seen = new Set()
      const words = []
      for (const uid of ids) {
        for (const w of enUnitMap.get(uid)?.words || []) {
          const k = String(w.word || '').toLowerCase()
          if (!k || seen.has(k)) continue
          seen.add(k)
          words.push({ ...w })
        }
      }
      // 单元词数为 0 的条目不生成关卡（文档 4.3）
      if (!words.length) continue
      enItems.push({
        key: levelKey(termId, 'english', un.id),
        itemId: un.id,
        subject: 'english',
        title: un.title,
        kind: un.kind || 'unit',
        unitIds: ids,
        words,
        playable: true,
        placeholder: false,
      })
    }
  } else {
    for (const u of cur.englishUnits || []) {
      const seen = new Set()
      const words = []
      for (const w of u.words || []) {
        const k = String(w.word || '').toLowerCase()
        if (!k || seen.has(k)) continue
        seen.add(k)
        words.push({ ...w })
      }
      if (!words.length) continue
      enItems.push({
        key: levelKey(termId, 'english', u.id),
        itemId: u.id,
        subject: 'english',
        title: u.title,
        kind: 'unit',
        unitIds: [u.id],
        words,
        playable: true,
        placeholder: false,
      })
    }
  }
  subjects.push({
    id: 'english',
    label: '英语',
    icon: '🔤',
    groups: [{ id: 'english', title: toc.english?.title || '英语单元', items: enItems }],
  })

  // ---------------- 古诗 ----------------
  const poemItems = (cur.poems || [])
    .filter((p) => p && Array.isArray(p.lines) && p.lines.length)
    .map((p) => ({
      key: levelKey(termId, 'poem', p.title),
      itemId: p.title,
      subject: 'poem',
      title: p.title,
      poemTitle: p.title,
      subtitle: toc.poemRefs?.[p.title] || '',
      kind: 'poem',
      playable: true,
      placeholder: false,
    }))
  subjects.push({
    id: 'poem',
    label: '古诗',
    icon: '🏮',
    groups: [{ id: 'poem', title: '本学期古诗（按册内顺序）', items: poemItems }],
  })

  return { termId, subjects }
}

// -------------------------------------------------------------------------
// 关卡 → 题目
// -------------------------------------------------------------------------

export { buildChallengeSubjects }
