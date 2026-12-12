import { addDays, parseISODate, weekDates } from './dates'
import type { Frequency, RecurringRule } from './types'

export const FREQUENCIES: { value: Frequency; label: string }[] = [
  { value: 'weekly', label: '每週' },
  { value: 'monthly', label: '每月' },
  { value: 'yearly', label: '每年' },
]

export interface Occurrence {
  date: string
  /** 期數：每月 "2026-12"、每年 "2026"、每週 "w2026-12-07"（嗰個星期一） */
  periodKey: string
}

type Schedule = Pick<RecurringRule, 'frequency' | 'startDate'>

/** 一次最多計咁多期，避免開始日期設得太早時卡住 */
export const MAX_OCCURRENCES = 1000

const pad = (n: number) => String(n).padStart(2, '0')
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`
const lastDayOfMonth = (y: number, m: number) => new Date(y, m, 0).getDate()

function dayNumber(s: string): number {
  const [y = 1970, m = 1, d = 1] = s.split('-').map(Number)
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000)
}

/** 由 from 至 to（包括頭尾）之間嘅每一期；唔會早過開始日期 */
export function occurrencesBetween(rule: Schedule, from: string, to: string): Occurrence[] {
  const lo = from > rule.startDate ? from : rule.startDate
  const out: Occurrence[] = []
  if (lo > to) return out

  if (rule.frequency === 'weekly') {
    const weeks = Math.ceil((dayNumber(lo) - dayNumber(rule.startDate)) / 7)
    for (let date = addDays(rule.startDate, weeks * 7); date <= to && out.length < MAX_OCCURRENCES; date = addDays(date, 7)) {
      out.push({ date, periodKey: `w${weekDates(date)[0]}` })
    }
    return out
  }

  const anchorMonth = Number(rule.startDate.slice(5, 7))
  const anchorDay = Number(rule.startDate.slice(8, 10))

  if (rule.frequency === 'monthly') {
    let y = Number(lo.slice(0, 4))
    let m = Number(lo.slice(5, 7))
    while (out.length < MAX_OCCURRENCES) {
      // 冇呢日嘅月份（例如 31 號）就用月尾
      const date = ymd(y, m, Math.min(anchorDay, lastDayOfMonth(y, m)))
      if (date > to) break
      if (date >= lo) out.push({ date, periodKey: date.slice(0, 7) })
      m += 1
      if (m > 12) {
        m = 1
        y += 1
      }
    }
    return out
  }

  for (let y = Number(lo.slice(0, 4)); out.length < MAX_OCCURRENCES; y += 1) {
    // 2 月 29 號：平年用 2 月 28 號
    const date = ymd(y, anchorMonth, Math.min(anchorDay, lastDayOfMonth(y, anchorMonth)))
    if (date > to) break
    if (date >= lo) out.push({ date, periodKey: String(y) })
  }
  return out
}

/** 實際會生效嘅開始日：開始日期同 activeFrom 較遲嗰個 */
export function effectiveStart(rule: Pick<RecurringRule, 'startDate' | 'activeFrom'>): string {
  return rule.activeFrom && rule.activeFrom > rule.startDate ? rule.activeFrom : rule.startDate
}

/** 到今日為止應該入數嘅期數（暫停或者刪咗就冇） */
export function dueOccurrences(rule: RecurringRule, today: string): Occurrence[] {
  if (rule.paused || rule.deletedAt !== undefined) return []
  const to = rule.endDate && rule.endDate < today ? rule.endDate : today
  return occurrencesBetween(rule, effectiveStart(rule), to)
}

/** 今日之後嘅下一期；暫停、完結或者刪咗就冇 */
export function nextOccurrence(rule: RecurringRule, today: string): string | undefined {
  if (rule.paused || rule.deletedAt !== undefined) return undefined
  const tomorrow = addDays(today, 1)
  const from = effectiveStart(rule) > tomorrow ? effectiveStart(rule) : tomorrow
  const horizon = addDays(from, 800)
  const to = rule.endDate && rule.endDate < horizon ? rule.endDate : horizon
  return occurrencesBetween(rule, from, to)[0]?.date
}

/** 自動入數嘅收支 ID：同一條規則同一期永遠一樣，兩部機都唔會重複 */
export function recurringTxId(ruleId: string, periodKey: string): string {
  return `rec:${ruleId}:${periodKey}`
}

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'] as const

/** "每月 5 號"、"每週六"、"每年 3月15日" */
export function describeSchedule(rule: Schedule): string {
  const d = parseISODate(rule.startDate)
  if (rule.frequency === 'weekly') return `每週${WEEKDAYS[d.getDay()]}`
  const month = d.getMonth() + 1
  const day = d.getDate()
  if (rule.frequency === 'monthly') return day >= 29 ? `每月 ${day} 號（冇呢日就月尾）` : `每月 ${day} 號`
  return month === 2 && day === 29 ? '每年 2月29日（平年 2月28日）' : `每年 ${month}月${day}日`
}
