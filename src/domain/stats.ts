import { shiftMonth } from './calendar'
import { addDays, monthRange, parseISODate, weekDates } from './dates'
import { mealKcal } from './meal'
import type { Meal, Transaction, TxType } from './types'

export interface DateRange {
  from: string
  to: string
}

// ---------- 卡路里 ----------

export type KcalView = 'day' | 'week' | 'month'

export interface KcalPoint {
  key: string
  label: string
  /** 呢段時間總卡路里 */
  total: number
  /** 有記餐嘅日數 */
  days: number
  /** 平均每日（只計有記錄嘅日子） */
  avg: number
}

/** 每日總卡路里（冇記錄嘅日子唔會出現） */
export function kcalByDate(meals: Meal[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const m of meals) map.set(m.date, (map.get(m.date) ?? 0) + mealKcal(m))
  return map
}

function point(key: string, label: string, dates: string[], byDate: Map<string, number>): KcalPoint {
  let total = 0
  let days = 0
  for (const d of dates) {
    const v = byDate.get(d)
    if (v !== undefined) {
      total += v
      days += 1
    }
  }
  return { key, label, total, days, avg: days ? Math.round(total / days) : 0 }
}

function datesBetween(from: string, to: string): string[] {
  const out: string[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d)
  return out
}

/** 卡路里圖嘅範圍：每日＝嗰個月；每週＝12 個星期；每月＝12 個月 */
export function kcalRange(view: KcalView, anchor: string): DateRange {
  if (view === 'day') {
    const { start, end } = monthRange(anchor)
    return { from: start, to: end }
  }
  if (view === 'week') {
    const week = weekDates(anchor)
    return { from: addDays(week[0]!, -7 * 11), to: week[6]! }
  }
  return { from: monthRange(shiftMonth(anchor, -11)).start, to: monthRange(anchor).end }
}

export function kcalSeries(view: KcalView, anchor: string, meals: Meal[]): KcalPoint[] {
  const byDate = kcalByDate(meals)
  const { from, to } = kcalRange(view, anchor)
  if (view === 'day') {
    return datesBetween(from, to).map((d) => point(d, String(Number(d.slice(8, 10))), [d], byDate))
  }
  if (view === 'week') {
    return Array.from({ length: 12 }, (_, i) => {
      const start = addDays(from, i * 7)
      const d = parseISODate(start)
      return point(start, `${d.getMonth() + 1}/${d.getDate()}`, datesBetween(start, addDays(start, 6)), byDate)
    })
  }
  return Array.from({ length: 12 }, (_, i) => {
    const { start, end } = monthRange(shiftMonth(from, i))
    return point(start.slice(0, 7), `${Number(start.slice(5, 7))}月`, datesBetween(start, end), byDate)
  })
}

export interface KcalSummary {
  /** 平均每日（只計有記錄嘅日子） */
  avg: number
  days: number
  max?: { date: string; kcal: number }
}

export function kcalSummary(meals: Meal[], range: DateRange): KcalSummary {
  const byDate = kcalByDate(meals.filter((m) => m.date >= range.from && m.date <= range.to))
  let total = 0
  let max: KcalSummary['max']
  for (const [date, kcal] of byDate) {
    total += kcal
    if (!max || kcal > max.kcal) max = { date, kcal }
  }
  return { avg: byDate.size ? Math.round(total / byDate.size) : 0, days: byDate.size, max }
}

// ---------- 收支 ----------

export type MoneyView = 'month' | 'year'

export function periodRange(view: MoneyView, anchor: string): DateRange {
  if (view === 'month') {
    const { start, end } = monthRange(anchor)
    return { from: start, to: end }
  }
  const y = anchor.slice(0, 4)
  return { from: `${y}-01-01`, to: `${y}-12-31` }
}

/** 上一段時間嘅同一日（月尾、2 月 29 號會自動調整） */
function sameDayBefore(view: MoneyView, date: string): string {
  return shiftMonth(date, view === 'month' ? -1 : -12)
}

export interface Comparison {
  current: DateRange
  previous: DateRange
  /** 睇緊未完嘅時段：同上一段嘅「同期」比 */
  partial: boolean
}

/** 本月對上月、今年對上年；睇緊未完嘅月／年就只比到今日同一日 */
export function comparisonRanges(view: MoneyView, anchor: string, today: string): Comparison {
  const current = periodRange(view, anchor)
  const prevAnchor = sameDayBefore(view, current.from)
  const previousFull = periodRange(view, prevAnchor)
  if (today >= current.from && today <= current.to) {
    return {
      current: { from: current.from, to: today },
      previous: { from: previousFull.from, to: sameDayBefore(view, today) },
      partial: true,
    }
  }
  return { current, previous: previousFull, partial: false }
}

export interface Totals {
  expense: number
  income: number
  balance: number
}

export function totalsIn(txs: Transaction[], range: DateRange): Totals {
  let expense = 0
  let income = 0
  for (const tx of txs) {
    if (tx.date < range.from || tx.date > range.to) continue
    if (tx.type === 'expense') expense += tx.amountHKD
    else income += tx.amountHKD
  }
  return { expense, income, balance: income - expense }
}

/** 變化百分比；上一段係 0 就冇得比 */
export function changeRatio(current: number, previous: number): number | null {
  if (previous === 0) return null
  return (current - previous) / previous
}

export interface Slice {
  /** 類別 id；「其他」係 'other' */
  id: string
  name: string
  amount: number
  share: number
}

export const MAX_SLICES = 6

/** 按類別分；最大嘅 6 類各自一份，其餘合併做「其他」 */
export function categoryBreakdown(
  txs: Transaction[],
  type: TxType,
  range: DateRange,
  categoryName: (id: string) => string,
): Slice[] {
  const sums = new Map<string, number>()
  let total = 0
  for (const tx of txs) {
    if (tx.type !== type || tx.date < range.from || tx.date > range.to) continue
    sums.set(tx.categoryId, (sums.get(tx.categoryId) ?? 0) + tx.amountHKD)
    total += tx.amountHKD
  }
  if (!total) return []
  const sorted = [...sums.entries()].sort((a, b) => b[1] - a[1])
  const top = sorted.slice(0, MAX_SLICES).map(([id, amount]) => ({ id, name: categoryName(id), amount, share: amount / total }))
  const rest = sorted.slice(MAX_SLICES).reduce((sum, [, amount]) => sum + amount, 0)
  if (rest) top.push({ id: 'other', name: `其他（${sorted.length - MAX_SLICES} 類）`, amount: rest, share: rest / total })
  return top
}

/** 一年每月嘅支出同收入 */
export function monthlyTotals(txs: Transaction[], year: string): (Totals & { month: number })[] {
  return Array.from({ length: 12 }, (_, i) => {
    const start = `${year}-${String(i + 1).padStart(2, '0')}-01`
    const { end } = monthRange(start)
    return { month: i + 1, ...totalsIn(txs, { from: start, to: end }) }
  })
}
