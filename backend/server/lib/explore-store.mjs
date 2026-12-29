// =========================================================================
// 知识探索馆后端存储与校验层（原子写入 backend/data/explore.json，零外部依赖）
// =========================================================================
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'

export const EXPLORE_CATEGORY_IDS = ['science', 'space', 'history', 'geo', 'coding', 'reading', 'art', 'life']
export const EXPLORE_GRADES = ['1-2 年级', '1-3 年级', '3-4 年级', '3-6 年级', '5-6 年级', '2-5 年级', '1-4 年级', '1-6 年级', '2-6 年级', '1-5 年级']
const DIFFICULTY_STARS = { 轻松: 3, 适中: 3, 进阶: 4, 挑战: 5 }
const ID_RE = /^[a-z0-9_-]{3,64}$/
const XSS_RE = /<\s*script|javascript:|onerror\s*=|onload\s*=/i

function cleanStr(val) {
  return typeof val === 'string' ? val.trim() : ''
}

function hasXss(val) {
  return typeof val === 'string' && XSS_RE.test(val)
}

function checkNoXssDeep(value, errors, fieldPath) {
  if (typeof value === 'string') {
    if (hasXss(value)) errors.push(`${fieldPath} 包含不安全脚本片段`)
    return
  }
  if (Array.isArray(value)) {
    value.forEach((v, i) => checkNoXssDeep(v, errors, `${fieldPath}[${i}]`))
    return
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      checkNoXssDeep(v, errors, `${fieldPath}.${k}`)
    }
  }
}

/** 校验并归一化单篇科普条目；兼容 quiz.answer 的 0-based 整数索引与精确字符串 */
export function validateExploreItem(raw) {
  const errors = []
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, errors: ['条目必须是 JSON 对象'], normalized: null }
  }

  checkNoXssDeep(raw, errors, 'item')

  const id = cleanStr(raw.id)
  if (!ID_RE.test(id)) {
    errors.push('id 仅允许 3-64 位小写字母、数字、下划线或短横线')
  }

  const category = cleanStr(raw.category)
  if (!EXPLORE_CATEGORY_IDS.includes(category)) {
    errors.push(`category 必须是 ${EXPLORE_CATEGORY_IDS.join(' / ')} 之一`)
  }

  const hidden = Boolean(raw.hidden)
  const title = cleanStr(raw.title)
  const summary = cleanStr(raw.summary)
  const icon = cleanStr(raw.icon) || '🧭'
  const grades = cleanStr(raw.grades) || '1-6 年级'
  const difficulty = cleanStr(raw.difficulty) || '轻松'
  const durationMin = Math.max(1, Math.min(30, Number(raw.durationMin) || 3))
  const rewardStars = Math.max(1, Math.min(10, Number(raw.rewardStars) || DIFFICULTY_STARS[difficulty] || 3))
  const skillTrack = cleanStr(raw.skillTrack) || (category === 'history' || category === 'reading' ? 'language' : category === 'coding' || category === 'art' ? 'creative' : 'science')
  const source = cleanStr(raw.source) || '后台扩展科普'
  const offlineTask = cleanStr(raw.offlineTask)
  const status = raw.status === 'draft' ? 'draft' : 'published'
  const pinned = Boolean(raw.pinned)
  const seasonalTag = cleanStr(raw.seasonalTag)
  const tags = Array.isArray(raw.tags)
    ? raw.tags.map(cleanStr).filter(Boolean).slice(0, 8)
    : []

  if (!hidden) {
    if (title.length < 2 || title.length > 40) errors.push('title 长度需为 2-40 字')
    if (summary.length < 5 || summary.length > 120) errors.push('summary 长度需为 5-120 字')
  }

  const points = Array.isArray(raw.points) ? raw.points.map(cleanStr).filter(Boolean) : []
  if (!hidden && (points.length < 2 || points.length > 8)) {
    errors.push('points 需为 2-8 条非空科普要点')
  }

  if (!hidden && !offlineTask) {
    errors.push('offlineTask（居家小实践）不能为空')
  }

  let challenge = null
  if (!hidden) {
    const c = raw.challenge
    if (!c || typeof c !== 'object') {
      errors.push('缺少 challenge 互动挑战对象')
    } else {
      const cType = cleanStr(c.type)
      const prompt = cleanStr(c.prompt)
      if (!prompt) errors.push('challenge.prompt 不能为空')
      if (cType === 'quiz') {
        const options = Array.isArray(c.options) ? c.options.map(cleanStr).filter(Boolean) : []
        if (options.length < 2 || options.length > 4) {
          errors.push('quiz.options 需为 2-4 个非空选项')
        }
        let answerStr = ''
        if (typeof c.answer === 'number' && Number.isInteger(c.answer)) {
          if (c.answer < 0 || c.answer >= options.length) {
            errors.push(`quiz.answer 索引 ${c.answer} 超出 options 范围`)
          } else {
            answerStr = options[c.answer]
          }
        } else if (typeof c.answer === 'string' && cleanStr(c.answer)) {
          answerStr = cleanStr(c.answer)
          if (options.length && !options.includes(answerStr)) {
            errors.push(`quiz.answer "${answerStr}" 不在 options 中`)
          }
        } else {
          errors.push('quiz.answer 需为有效选项字符串或 0-based 整数索引')
        }
        challenge = { type: 'quiz', prompt, options, answer: answerStr, explain: cleanStr(c.explain) }
      } else if (cType === 'order') {
        const items = Array.isArray(c.items) ? c.items.map(cleanStr).filter(Boolean) : []
        if (items.length < 3 || items.length > 6) {
          errors.push('order.items 需为 3-6 个非空步骤')
        }
        challenge = { type: 'order', prompt, items }
      } else if (cType === 'judge') {
        const statements = Array.isArray(c.statements)
          ? c.statements
              .map((s) => ({
                text: cleanStr(s?.text),
                isTrue: typeof s?.isTrue === 'boolean' ? s.isTrue : null,
                explain: cleanStr(s?.explain),
              }))
              .filter((s) => s.text)
          : []
        if (statements.length < 1 || statements.length > 4) {
          errors.push('judge.statements 需为 1-4 条判断句')
        } else if (statements.some((s) => typeof s.isTrue !== 'boolean')) {
          errors.push('judge.statements 每项必须包含布尔值 isTrue')
        }
        challenge = { type: 'judge', prompt, statements }
      } else if (cType === 'match') {
        const pairs = Array.isArray(c.pairs)
          ? c.pairs.map((p) => ({ left: cleanStr(p?.left), right: cleanStr(p?.right) })).filter((p) => p.left && p.right)
          : []
        if (pairs.length < 2 || pairs.length > 5) {
          errors.push('match.pairs 需为 2-5 组非空配对')
        }
        challenge = { type: 'match', prompt, pairs }
      } else {
        errors.push(`challenge.type 必须是 quiz / order / judge / match 之一（收到 "${cType}"）`)
      }
    }
  } else if (raw.challenge && typeof raw.challenge === 'object') {
    challenge = raw.challenge
  }

  const now = new Date().toISOString()
  const normalized = errors.length
    ? null
    : {
        id,
        category,
        title: title || id,
        icon,
        summary,
        grades,
        durationMin,
        difficulty,
        skillTrack,
        rewardStars,
        tags,
        source,
        points,
        offlineTask,
        challenge,
        status,
        hidden,
        pinned,
        seasonalTag,
        createdAt: cleanStr(raw.createdAt) || now,
        updatedAt: now,
      }

  return { ok: errors.length === 0, errors, normalized }
}

/** 创建探索馆 JSON 存储实例（原子写 .tmp -> rename） */
export function createExploreStore(dataFile) {
  const dir = path.dirname(dataFile)
  let storeCache = null // { mtimeMs, size, data }
  let publicViewCache = { rev: -1, byCategory: new Map() }

  function readExploreStore() {
    try {
      let st
      try {
        st = statSync(dataFile)
      } catch {
        storeCache = null
        return { revision: 0, updatedAt: '', items: [] }
      }
      if (storeCache && storeCache.mtimeMs === st.mtimeMs && storeCache.size === st.size) {
        return storeCache.data
      }
      const parsed = JSON.parse(readFileSync(dataFile, 'utf8'))
      const data = {
        revision: Number(parsed?.revision) || 0,
        updatedAt: typeof parsed?.updatedAt === 'string' ? parsed.updatedAt : '',
        items: Array.isArray(parsed?.items) ? parsed.items : [],
      }
      storeCache = { mtimeMs: st.mtimeMs, size: st.size, data }
      if (publicViewCache.rev !== data.revision) {
        publicViewCache = { rev: data.revision, byCategory: new Map() }
      }
      return data
    } catch (err) {
      console.error('[warn] 读取 explore.json 失败，回退为空列表：', err.message)
      return { revision: 0, updatedAt: '', items: [] }
    }
  }

  function writeExploreStore(nextData) {
    mkdirSync(dir, { recursive: true })
    const payload = {
      revision: (Number(nextData?.revision) || 0) + 1,
      updatedAt: new Date().toISOString(),
      items: Array.isArray(nextData?.items) ? nextData.items : [],
    }
    const tmp = `${dataFile}.tmp`
    writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8')
    renameSync(tmp, dataFile)
    try {
      const st = statSync(dataFile)
      storeCache = { mtimeMs: st.mtimeMs, size: st.size, data: payload }
    } catch {
      storeCache = null
    }
    publicViewCache = { rev: payload.revision, byCategory: new Map() }
    return payload
  }

  function getPublicExplore({ category = '', sinceRevision = null } = {}) {
    const store = readExploreStore()
    const key = category || 'all'
    if (publicViewCache.rev !== store.revision) {
      publicViewCache = { rev: store.revision, byCategory: new Map() }
    }
    const getHiddenIds = () => {
      if (!publicViewCache.hiddenIds) {
        publicViewCache.hiddenIds = store.items.filter((it) => it?.hidden).map((it) => it.id)
      }
      return publicViewCache.hiddenIds
    }
    if (sinceRevision !== null && Number.isFinite(sinceRevision) && store.revision <= sinceRevision) {
      return { revision: store.revision, updatedAt: store.updatedAt, unchanged: true, items: [], hiddenIds: getHiddenIds() }
    }
    if (!publicViewCache.byCategory.has(key)) {
      const items = store.items.filter((it) => {
        if (it?.hidden || it?.status !== 'published') return false
        if (category && category !== 'all' && it.category !== category) return false
        return true
      })
      publicViewCache.byCategory.set(key, { revision: store.revision, updatedAt: store.updatedAt, items, hiddenIds: getHiddenIds() })
    }
    return publicViewCache.byCategory.get(key)
  }

  function getAdminExplore({ category = '', status = '', q = '' } = {}) {
    const store = readExploreStore()
    const kw = cleanStr(q).toLowerCase()
    const filtered = store.items.filter((it) => {
      if (category && category !== 'all' && it.category !== category) return false
      if (status && status !== 'all' && it.status !== status) return false
      if (kw) {
        const hay = `${it.id} ${it.title} ${it.summary} ${(it.tags || []).join(' ')} ${it.seasonalTag || ''}`.toLowerCase()
        if (!hay.includes(kw)) return false
      }
      return true
    })
    const counts = {
      total: store.items.length,
      published: store.items.filter((it) => it.status === 'published' && !it.hidden).length,
      draft: store.items.filter((it) => it.status === 'draft').length,
      pinned: store.items.filter((it) => it.pinned).length,
      hidden: store.items.filter((it) => it.hidden).length,
    }
    return { revision: store.revision, updatedAt: store.updatedAt, counts, items: filtered }
  }

  function upsertExploreItem(raw, { expectedId = '' } = {}) {
    const mergedRaw = expectedId ? { ...raw, id: expectedId } : raw
    const store = readExploreStore()
    const prev = store.items.find((it) => it.id === cleanStr(mergedRaw?.id))
    const v = validateExploreItem(prev ? { ...prev, ...mergedRaw, createdAt: prev.createdAt } : mergedRaw)
    if (!v.ok) return { ok: false, errors: v.errors }
    const nextItems = [...store.items]
    const idx = nextItems.findIndex((it) => it.id === v.normalized.id)
    if (idx >= 0) nextItems[idx] = v.normalized
    else nextItems.unshift(v.normalized)
    const saved = writeExploreStore({ revision: store.revision, items: nextItems })
    return { ok: true, item: v.normalized, revision: saved.revision, created: idx < 0 }
  }

  function deleteExploreItem(id) {
    const store = readExploreStore()
    const idx = store.items.findIndex((it) => it.id === id)
    if (idx < 0) return { ok: false, notFound: true }
    const nextItems = store.items.filter((it) => it.id !== id)
    const saved = writeExploreStore({ revision: store.revision, items: nextItems })
    return { ok: true, revision: saved.revision }
  }

  function batchImportExploreItems(rawItems, { mode = 'merge', dryRun = false } = {}) {
    const list = Array.isArray(rawItems) ? rawItems : []
    const store = readExploreStore()
    const existingMap = new Map(store.items.map((it) => [it.id, it]))
    const nextMap = new Map(existingMap)
    const errors = []
    let valid = 0
    let inserted = 0
    let updated = 0
    let skipped = 0

    list.forEach((entry, index) => {
      const v = validateExploreItem(entry)
      if (!v.ok) {
        errors.push({ index, id: cleanStr(entry?.id) || '', messages: v.errors })
        return
      }
      valid++
      const item = v.normalized
      if (nextMap.has(item.id)) {
        if (mode === 'skip') {
          skipped++
          return
        }
        const prev = nextMap.get(item.id)
        nextMap.set(item.id, { ...item, createdAt: prev?.createdAt || item.createdAt })
        updated++
      } else {
        nextMap.set(item.id, item)
        inserted++
      }
    })

    const summary = {
      total: list.length,
      valid,
      invalid: errors.length,
      inserted,
      updated,
      skipped,
    }

    if (dryRun || (inserted === 0 && updated === 0)) {
      return { ok: errors.length === 0, dryRun: !!dryRun, revision: store.revision, summary, errors }
    }

    const saved = writeExploreStore({ revision: store.revision, items: [...nextMap.values()] })
    return { ok: errors.length === 0, dryRun: false, revision: saved.revision, summary, errors }
  }

  return {
    readExploreStore,
    writeExploreStore,
    getPublicExplore,
    getAdminExplore,
    upsertExploreItem,
    deleteExploreItem,
    batchImportExploreItems,
  }
}
