// =========================================================================
// 内容流水线调度与持久化（每日一练 / 每周专题草稿 → 审核发布）
// =========================================================================
import { existsSync, readFileSync } from 'node:fs'
import crypto from 'node:crypto'
import { atomicWriteJson } from '../json-store-helpers.mjs'
import { validateFeedUrlSyntax } from '../ssrf.mjs'
import { TERM_LABELS, sortTermIds, termMeta } from '../term-format.mjs'
import { localDateStr, hashSeed, mulberry32 } from '../../../../shared/date-rng.mjs'
import { weekStartStr, addDays, fetchFeedTheme, pickLocalWeeklyTheme } from './weekly-topic.mjs'
import { genDailyQuestions, buildWeeklyContent } from './daily-pack.mjs'
import { DEFAULT_SETTINGS, EMPTY_STATE, validatePack, normalizeSettings } from './pack-validators.mjs'

function createContentPipeline({ dataFile, getTerms, onAudit = () => {} }) {
  let state = load()
  let generating = false
  let cachedPublishedHash = null

  function invalidateHash() {
    cachedPublishedHash = null
  }

  function pruneOldPacks(retentionDays = 60, today = localDateStr()) {
    const cutoff = addDays(today, -retentionDays)
    const currentWeek = weekStartStr(today)
    const published = []
    const kept = []
    for (const p of state.packs) {
      if (p.status === 'published') {
        published.push(p)
      } else {
        const isCurrent = p.kind === 'daily' ? p.date >= today : p.week >= currentWeek
        if (isCurrent || (p.date && p.date >= cutoff)) kept.push(p)
      }
    }
    published.sort((a, b) => String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')))
    state.packs = [...published.slice(0, 90), ...kept]
  }

  function load() {
    try {
      if (!existsSync(dataFile)) return EMPTY_STATE()
      const raw = JSON.parse(readFileSync(dataFile, 'utf8'))
      if (!raw || typeof raw !== 'object' || !Array.isArray(raw.packs)) return EMPTY_STATE()
      return {
        ...EMPTY_STATE(),
        ...raw,
        settings: normalizeSettings(raw.settings),
        packs: raw.packs,
      }
    } catch {
      return EMPTY_STATE()
    }
  }

  function persist() {
    atomicWriteJson(dataFile, state)
  }

  function commitWithRollback(mutator, shouldPersist = () => true) {
    const snapshot = structuredClone(state)
    const prevHash = cachedPublishedHash
    try {
      const result = mutator()
      if (shouldPersist(result)) persist()
      return result
    } catch (err) {
      state = snapshot
      cachedPublishedHash = prevHash
      throw err
    }
  }

  function termIds() {
    return sortTermIds(getTerms() || {})
  }

  function buildDailyPack(termId, dateStr) {
    const term = getTerms()[termId]
    const meta = termMeta(termId, term)
    const questions = genDailyQuestions(term, dateStr)
    const [y, m, d] = dateStr.split('-').map(Number)
    return {
      id: `daily-${dateStr}-${termId}`,
      kind: 'daily',
      termId,
      date: dateStr,
      title: `每日一练 · ${m}月${d}日`,
      subtitle: `${meta.label || TERM_LABELS[termId] || termId} · 语文数学英语混合小挑战`,
      status: 'draft',
      source: 'auto',
      createdAt: new Date().toISOString(),
      publishedAt: null,
      reviewedAt: null,
      content: { questions },
    }
  }

  async function buildWeeklyPack(termId, dateStr, feedUrl, prefetchedTheme = undefined) {
    const week = weekStartStr(dateStr)
    const term = getTerms()[termId]
    const meta = termMeta(termId, term)
    let theme = prefetchedTheme !== undefined ? prefetchedTheme : await fetchFeedTheme(feedUrl, dateStr)
    if (!theme) theme = pickLocalWeeklyTheme(dateStr)
    const rnd = mulberry32(hashSeed(`weekly:${week}:${termId}`))
    return {
      id: `weekly-${week}-${termId}`,
      kind: 'weekly',
      termId,
      date: dateStr,
      week,
      title: `本周专题 · ${theme.title}`,
      subtitle: `${meta.label || TERM_LABELS[termId] || termId} · 每周一个主题词包`,
      status: 'draft',
      source: theme.source,
      createdAt: new Date().toISOString(),
      publishedAt: null,
      reviewedAt: null,
      content: buildWeeklyContent(theme, rnd),
    }
  }

  /** 将指定内容包标为已发布并替换同日/同周旧包（不自动持久化） */
  function publishPackInPlace(pack, nowIso = new Date().toISOString()) {
    for (const other of state.packs) {
      if (other.id !== pack.id && other.status === 'published' && other.kind === pack.kind && other.termId === pack.termId) {
        if (pack.kind === 'daily' && other.date === pack.date) other.status = 'rejected'
        if (pack.kind === 'weekly' && other.week === pack.week) other.status = 'rejected'
      }
    }
    pack.status = 'published'
    pack.publishedAt = nowIso
    pack.reviewedAt = nowIso
    invalidateHash()
  }

  /** 生成某天的每日一练 + 本周专题草稿；若开启 autoPublish 则校验通过后自动发布 */
  async function run({ date = localDateStr(), force = false, autoPublish } = {}) {
    if (generating) return { busy: true, created: 0, published: 0, failedValidation: 0 }
    generating = true
    const created = []
    let published = 0
    const failedValidation = []
    try {
      // 异步阶段：只读 state，先在本地收集全部内容包，不在 await 前修改 state
      const feedUrl = state.settings.feedUrl || ''
      const week = weekStartStr(date)
      const termIdList = termIds()
      const needsWeekly = termIdList.some((termId) => {
        const ex = state.packs.find((p) => p.id === `weekly-${week}-${termId}`)
        return !ex || (force && ex.status !== 'published')
      })
      const sharedWeeklyTheme = needsWeekly ? await fetchFeedTheme(feedUrl, date) : null
      const shouldAutoPublish = typeof autoPublish === 'boolean' ? autoPublish : !!state.settings.autoPublish
      const plans = []
      for (const termId of termIdList) {
        const dailyId = `daily-${date}-${termId}`
        const existingDaily = state.packs.find((p) => p.id === dailyId)
        const dailyPack = (!existingDaily || (force && existingDaily.status !== 'published'))
          ? buildDailyPack(termId, date)
          : null
        const weeklyId = `weekly-${week}-${termId}`
        const existingWeekly = state.packs.find((p) => p.id === weeklyId)
        const weeklyPack = (!existingWeekly || (force && existingWeekly.status !== 'published'))
          ? await buildWeeklyPack(termId, date, feedUrl, sharedWeeklyTheme)
          : null
        plans.push({ dailyId, existingDaily, dailyPack, weeklyId, existingWeekly, weeklyPack })
      }
      // 同步阶段：快照、应用并落盘；失败仅回滚本次同步写入，不覆盖异步期间并发提交
      const snapshot = structuredClone(state)
      const prevHash = cachedPublishedHash
      try {
        for (const plan of plans) {
          if (plan.dailyPack) {
            const pack = plan.dailyPack
            if (plan.existingDaily) {
              const target = state.packs.find((p) => p.id === plan.dailyId)
              if (target) {
                Object.assign(target, {
                  content: pack.content,
                  title: pack.title,
                  status: 'draft',
                  createdAt: pack.createdAt,
                  reviewedAt: null,
                  source: 'auto',
                })
                created.push(target)
              }
            } else {
              state.packs.push(pack)
              created.push(pack)
            }
          }
          if (plan.weeklyPack) {
            const pack = plan.weeklyPack
            if (plan.existingWeekly) {
              const target = state.packs.find((p) => p.id === plan.weeklyId)
              if (target) {
                Object.assign(target, {
                  content: pack.content,
                  title: pack.title,
                  subtitle: pack.subtitle,
                  source: pack.source,
                  status: 'draft',
                  createdAt: pack.createdAt,
                  reviewedAt: null,
                })
                created.push(target)
              }
            } else {
              state.packs.push(pack)
              created.push(pack)
            }
          }
        }
        if (shouldAutoPublish && created.length > 0) {
          const nowIso = new Date().toISOString()
          for (const pack of created) {
            const check = validatePack(pack)
            if (check.ok) {
              publishPackInPlace(pack, nowIso)
              published++
            } else {
              failedValidation.push({ id: pack.id, errors: check.errors })
            }
          }
        }
        pruneOldPacks(60, date)
        state.lastRun = { at: new Date().toISOString(), date, created: created.length, published, total: state.packs.length }
        state.revision++
        state.updatedAt = new Date().toISOString()
        persist()
      } catch (err) {
        state = snapshot
        cachedPublishedHash = prevHash
        throw err
      }
      // 审计移出回滚段：避免 onAudit 抛错覆盖已持久化的并发提交
      if (published > 0) {
        onAudit({
          action: 'pipeline-auto-publish',
          summary: `自动校验并发布内容包 ${published} 个（${date}${failedValidation.length ? `，${failedValidation.length} 个待人工复核` : ''}）`,
        })
      }
      return { created: created.length, published, failedValidation, packs: [...created], lastRun: state.lastRun }
    } finally {
      generating = false
    }
  }

  /** 定时任务入口：到达设定整点后自动补齐当天内容，开启 autoPublish 时校验通过即自动发布 */
  async function ensureDailyDrafts(now = new Date(), { respectSchedule = false, runIfEmpty = false } = {}) {
    const date = localDateStr(now)
    const week = weekStartStr(date)
    const isEmpty = state.packs.length === 0
    if (respectSchedule && !(runIfEmpty && isEmpty) && now.getHours() < state.settings.autoRunHour) {
      return { created: 0, published: 0, deferred: true }
    }
    const missing = termIds().some(
      (termId) => !state.packs.some((p) => p.id === `daily-${date}-${termId}`) || !state.packs.some((p) => p.id === `weekly-${week}-${termId}`),
    )
    let result = { created: 0, published: 0, failedValidation: [] }
    if (missing) {
      result = await run({ date, force: false })
      if (result.busy) return result
    }
    if (state.settings.autoPublish) {
      const extraPublished = commitWithRollback(
        () => {
          const pendingToday = state.packs.filter(
            (p) => p.status === 'draft' && ((p.kind === 'daily' && p.date === date) || (p.kind === 'weekly' && p.week === week)),
          )
          let count = 0
          const nowIso = new Date().toISOString()
          for (const p of pendingToday) {
            if (validatePack(p).ok) {
              publishPackInPlace(p, nowIso)
              count++
            }
          }
          if (count > 0) {
            state.revision++
            state.updatedAt = nowIso
          }
          return count
        },
        (count) => count > 0,
      )
      if (extraPublished > 0) {
        onAudit({ action: 'pipeline-auto-publish', summary: `补发今日待审核内容包 ${extraPublished} 个（${date}）` })
        result = { ...result, published: (result.published || 0) + extraPublished }
      }
    }
    return result
  }

  /** 一键校验并发布当前全部待审核草稿 */
  function approveAll() {
    const { published, skipped } = commitWithRollback(
      () => {
        const drafts = state.packs.filter((p) => p.status === 'draft')
        const nowIso = new Date().toISOString()
        let count = 0
        const skippedList = []
        for (const pack of drafts) {
          const check = validatePack(pack)
          if (check.ok) {
            publishPackInPlace(pack, nowIso)
            count++
          } else {
            skippedList.push({ id: pack.id, title: pack.title, errors: check.errors })
          }
        }
        if (count > 0) {
          state.revision++
          state.updatedAt = nowIso
        }
        return { published: count, skipped: skippedList }
      },
      (res) => res.published > 0,
    )
    if (published > 0) {
      onAudit({ action: 'pipeline-publish', summary: `一键批量发布内容包 ${published} 个${skipped.length ? `（${skipped.length} 个校验未过）` : ''}` })
    }
    return { published, skipped }
  }

  function approve(id, { force = false } = {}) {
    const target = state.packs.find((p) => p.id === id)
    if (!target) return null
    const check = validatePack(target)
    if (!check.ok && !force) {
      const err = new Error(`内容包未通过质量校验：${check.errors.join('；')}`)
      err.status = 400
      err.errors = check.errors
      throw err
    }
    const pack = commitWithRollback(() => {
      const current = state.packs.find((p) => p.id === id)
      publishPackInPlace(current)
      state.revision++
      state.updatedAt = new Date().toISOString()
      return current
    })
    const forcePrefix = !check.ok && force ? '[强制]' : ''
    onAudit({ action: 'pipeline-publish', summary: `${forcePrefix}发布内容包：${pack.title}（${termMeta(pack.termId, getTerms()[pack.termId]).label || pack.termId}）` })
    return pack
  }

  function reject(id) {
    if (!state.packs.some((p) => p.id === id)) return null
    const pack = commitWithRollback(() => {
      const current = state.packs.find((p) => p.id === id)
      current.status = 'rejected'
      current.reviewedAt = new Date().toISOString()
      state.revision++
      state.updatedAt = new Date().toISOString()
      invalidateHash()
      return current
    })
    onAudit({ action: 'pipeline-reject', summary: `驳回内容包：${pack.title}` })
    return pack
  }

  function setSettings(patch = {}) {
    return commitWithRollback(() => {
      if (patch.rolloutPercent !== undefined) {
        const n = Number(patch.rolloutPercent)
        if (Number.isFinite(n)) state.settings.rolloutPercent = Math.max(0, Math.min(100, Math.round(n)))
      }
      if (patch.feedUrl !== undefined) {
        state.settings.feedUrl = validateFeedUrlSyntax(patch.feedUrl)
      }
      if (patch.autoPublish !== undefined) {
        state.settings.autoPublish = Boolean(patch.autoPublish)
      }
      if (patch.autoRunHour !== undefined) {
        const h = Number(patch.autoRunHour)
        if (Number.isFinite(h)) state.settings.autoRunHour = Math.max(0, Math.min(23, Math.floor(h)))
      }
      state.updatedAt = new Date().toISOString()
      return state.settings
    })
  }

  function getPublishedHash() {
    if (cachedPublishedHash) return cachedPublishedHash
    const published = state.packs
      .filter((p) => p.status === 'published')
      .map((p) => ({ id: p.id, publishedAt: p.publishedAt, content: p.content }))
      .sort((a, b) => a.id.localeCompare(b.id))
    cachedPublishedHash = crypto.createHash('sha256').update(JSON.stringify(published), 'utf8').digest('hex').slice(0, 16)
    return cachedPublishedHash
  }

  function getPublished({ termId = '', date = localDateStr() } = {}) {
    const week = weekStartStr(date)
    const pick = (kind) => {
      const list = state.packs
        .filter((p) => p.status === 'published' && p.kind === kind && (!termId || p.termId === termId))
        .sort((a, b) => String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')))
      if (kind === 'daily') return list.find((p) => p.date === date) || null
      return list.find((p) => p.week === week) || list.find((p) => p.date >= addDays(date, -14)) || null
    }
    return {
      revision: state.revision,
      termId,
      date,
      daily: pick('daily'),
      weekly: pick('weekly'),
    }
  }

  function getManifestInfo() {
    return {
      revision: state.revision,
      updatedAt: state.updatedAt,
      hash: getPublishedHash(),
      rolloutPercent: state.settings.rolloutPercent,
      lastRun: state.lastRun,
    }
  }

  function getAdminState() {
    const packs = [...state.packs].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    return {
      today: localDateStr(),
      revision: state.revision,
      updatedAt: state.updatedAt,
      settings: { ...state.settings },
      lastRun: state.lastRun,
      counts: {
        draft: packs.filter((p) => p.status === 'draft').length,
        published: packs.filter((p) => p.status === 'published').length,
        rejected: packs.filter((p) => p.status === 'rejected').length,
      },
      packs,
    }
  }

  return {
    run,
    ensureDailyDrafts,
    approve,
    approveAll,
    reject,
    setSettings,
    getPublished,
    getManifestInfo,
    getAdminState,
  }
}

export { createContentPipeline }
