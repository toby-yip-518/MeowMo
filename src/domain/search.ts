import { shiftMonth } from './calendar'
import { monthRange } from './dates'
import { mealKcal, mealTypeOrder } from './meal'
import type { Meal, Transaction } from './types'

export type SearchKind = 'all' | 'meal' | 'expense' | 'income'

export const SEARCH_KINDS: { value: SearchKind; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'meal', label: '餐飲' },
  { value: 'expense', label: '支出' },
  { value: 'income', label: '收入' },
]

export type RangePreset = 'all' | 'month' | 'lastMonth' | 'year' | 'custom'

export const RANGE_PRESETS: { value: RangePreset; label: string }[] = [
  { value: 'all', label: '全部日期' },
  { value: 'month', label: '本月' },
  { value: 'lastMonth', label: '上月' },
  { value: 'year', label: '今年' },
  { value: 'custom', label: '自訂' },
]

export interface DateRange {
  from?: string
  to?: string
}

/** 將日期範圍選項變成實際日期（自訂範圍調轉咗就自動對調） */
export function rangeFor(preset: RangePreset, today: string, custom: DateRange = {}): DateRange {
  switch (preset) {
    case 'month': {
      const { start, end } = monthRange(today)
      return { from: start, to: end }
    }
    case 'lastMonth': {
      const { start, end } = monthRange(shiftMonth(today, -1))
      return { from: start, to: end }
    }
    case 'year': {
      const y = today.slice(0, 4)
      return { from: `${y}-01-01`, to: `${y}-12-31` }
    }
    case 'custom': {
      const { from, to } = custom
      return from && to && from > to ? { from: to, to: from } : { from, to }
    }
    default:
      return {}
  }
}

export interface SearchFilters {
  keyword: string
  kind: SearchKind
  /** 揀咗類別就只會搵收支（餐冇類別） */
  categoryId?: string
}

export interface SearchLookups {
  categoryName: (id: string) => string
  paymentMethodName: (id: string) => string | undefined
}

export interface DayGroup<M extends Meal = Meal> {
  date: string
  meals: M[]
  txs: Transaction[]
}

export interface SearchOutcome<M extends Meal = Meal> {
  /** 按日期由新到舊 */
  groups: DayGroup<M>[]
  count: number
  expense: number
  income: number
  kcal: number
}

/** 關鍵字按空格拆開，每個詞都要出現（唔分大細楷） */
export function keywordTerms(keyword: string): string[] {
  return keyword.trim().toLowerCase().split(/\s+/).filter(Boolean)
}

function matchesAll(text: string, terms: string[]): boolean {
  if (!terms.length) return true
  const haystack = text.toLowerCase()
  return terms.every((term) => haystack.includes(term))
}

/** 搜一餐：餐廳（或「自己煮」）、食物名、備註 */
export function mealSearchText(meal: Meal): string {
  return [meal.homeCooked ? '自己煮' : (meal.restaurant ?? ''), ...meal.items.map((i) => i.name), meal.note ?? ''].join(' ')
}

/** 搜一筆收支：類別、付款方式、備註 */
export function txSearchText(tx: Transaction, lookups: SearchLookups): string {
  return [
    lookups.categoryName(tx.categoryId),
    tx.paymentMethodId ? (lookups.paymentMethodName(tx.paymentMethodId) ?? '') : '',
    tx.note ?? '',
  ].join(' ')
}

export function searchRecords<M extends Meal>(
  meals: M[],
  txs: Transaction[],
  filters: SearchFilters,
  lookups: SearchLookups,
): SearchOutcome<M> {
  const terms = keywordTerms(filters.keyword)
  const wantMeals = !filters.categoryId && (filters.kind === 'all' || filters.kind === 'meal')
  const wantTxs = filters.kind !== 'meal'

  const keptMeals = wantMeals ? meals.filter((m) => matchesAll(mealSearchText(m), terms)) : []
  const keptTxs = wantTxs
    ? txs.filter(
        (tx) =>
          (filters.kind === 'all' || tx.type === filters.kind) &&
          (!filters.categoryId || tx.categoryId === filters.categoryId) &&
          matchesAll(txSearchText(tx, lookups), terms),
      )
    : []

  const byDate = new Map<string, DayGroup<M>>()
  const groupOf = (date: string) => {
    let g = byDate.get(date)
    if (!g) {
      g = { date, meals: [], txs: [] }
      byDate.set(date, g)
    }
    return g
  }
  for (const m of keptMeals) groupOf(m.date).meals.push(m)
  for (const tx of keptTxs) groupOf(tx.date).txs.push(tx)

  const groups = [...byDate.values()].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
  for (const g of groups) {
    g.meals.sort((a, b) => mealTypeOrder(a.mealType) - mealTypeOrder(b.mealType) || a.createdAt - b.createdAt)
    g.txs.sort((a, b) => a.createdAt - b.createdAt)
  }

  let expense = 0
  let income = 0
  for (const tx of keptTxs) {
    if (tx.type === 'expense') expense += tx.amountHKD
    else income += tx.amountHKD
  }

  return {
    groups,
    count: keptMeals.length + keptTxs.length,
    expense,
    income,
    kcal: keptMeals.reduce((sum, m) => sum + mealKcal(m), 0),
  }
}
