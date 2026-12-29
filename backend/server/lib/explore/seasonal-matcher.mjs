// =========================================================================
// 节气日期计算与每日聚焦推荐逻辑
// =========================================================================
import { solarTermsOfYear } from '../pipeline/weekly-topic.mjs'
import { hashSeed, localDateStr } from '../../../../shared/date-rng.mjs'
import { SEASONAL_EXPLORE_ITEMS } from './solar-terms-data.mjs'

function parseUtcDayMs(dateStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || '').trim())
  if (!m) return NaN
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  const ms = Date.UTC(y, mo - 1, d)
  const dt = new Date(ms)
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() + 1 !== mo || dt.getUTCDate() !== d) {
    return NaN
  }
  return ms
}

/**
 * 获取指定日期的节气聚焦与每日探索推荐
 * @param {string} [dateStr] YYYY-MM-DD 格式日期，默认本地当天
 * @param {{ customItems?: Array<object>, candidateIds?: Array<string> }} [options]
 * @returns {{ date: string, solarTerm: { name: string, date: string, daysDiff: number }, spotlightItem: object, dailyPickId: string | null }}
 */
export function getSeasonalSpotlight(dateStr = localDateStr(), { customItems = [], candidateIds = [] } = {}) {
  const targetMs = parseUtcDayMs(dateStr)
  const fallbackDate = localDateStr()
  const safeDateStr = Number.isFinite(targetMs) ? String(dateStr).trim() : fallbackDate
  const effectiveMs = Number.isFinite(targetMs) ? targetMs : parseUtcDayMs(fallbackDate)
  const year = Number(safeDateStr.slice(0, 4))

  const allTerms = [
    ...solarTermsOfYear(year - 1),
    ...solarTermsOfYear(year),
    ...solarTermsOfYear(year + 1),
  ]

  let nearest = null
  let bestAbs = Infinity
  for (const term of allTerms) {
    const termMs = parseUtcDayMs(term.date)
    if (!Number.isFinite(termMs)) continue
    const daysDiff = Math.round((termMs - effectiveMs) / 86400000)
    const abs = Math.abs(daysDiff)
    if (
      abs < bestAbs ||
      (abs === bestAbs && nearest && daysDiff >= 0 && nearest.daysDiff < 0)
    ) {
      bestAbs = abs
      nearest = { name: term.name, date: term.date, daysDiff }
    }
  }

  const customList = Array.isArray(customItems) ? customItems : []
  const spotlightItem =
    (nearest &&
      customList.find(
        (it) => it && it.status === 'published' && !it.hidden && it.seasonalTag === nearest.name,
      )) ||
    (nearest && SEASONAL_EXPLORE_ITEMS.find((it) => it.seasonalTag === nearest.name)) ||
    SEASONAL_EXPLORE_ITEMS[0]

  const pool =
    Array.isArray(candidateIds) && candidateIds.length > 0
      ? candidateIds
      : SEASONAL_EXPLORE_ITEMS.map((x) => x.id)
  const dailyPickId = pool.length ? pool[hashSeed(safeDateStr) % pool.length] : null

  return {
    date: safeDateStr,
    solarTerm: nearest,
    spotlightItem,
    dailyPickId,
  }
}
