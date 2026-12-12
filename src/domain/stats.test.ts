import { describe, expect, it } from 'vitest'
import {
  categoryBreakdown,
  changeRatio,
  comparisonRanges,
  kcalRange,
  kcalSeries,
  kcalSummary,
  monthlyTotals,
  totalsIn,
} from './stats'
import type { Meal, Transaction, TxType } from './types'

const base = { createdAt: 1, updatedAt: 1, homeCooked: true }
const meal = (date: string, kcal: number): Meal => ({ ...base, id: date + kcal, date, items: [{ name: 'x', kcal }] })
const tx = (date: string, type: TxType, amount: number, categoryId = 'c1'): Transaction => ({
  id: date + amount + categoryId,
  date,
  type,
  amount,
  amountHKD: amount,
  currency: 'HKD',
  fxRate: 1,
  fxStatus: 'none',
  categoryId,
  createdAt: 1,
  updatedAt: 1,
})

describe('kcal', () => {
  const meals = [meal('2026-12-01', 500), meal('2026-12-01', 700), meal('2026-12-03', 1800), meal('2026-11-30', 2000)]

  it('gives one bar per day of the month', () => {
    const s = kcalSeries('day', '2026-12-12', meals)
    expect(s).toHaveLength(31)
    expect(s[0]).toMatchObject({ label: '1', total: 1200, days: 1, avg: 1200 })
    expect(s[1]).toMatchObject({ total: 0, days: 0, avg: 0 })
  })

  it('averages weeks and months over recorded days only', () => {
    expect(kcalRange('week', '2026-12-12')).toEqual({ from: '2026-09-21', to: '2026-12-13' })
    const weeks = kcalSeries('week', '2026-12-12', meals)
    expect(weeks).toHaveLength(12)
    expect(weeks.at(-2)).toMatchObject({ key: '2026-11-30', total: 5000, days: 3, avg: 1667 })
    const months = kcalSeries('month', '2026-12-12', meals)
    expect(months.map((m) => m.label).slice(-2)).toEqual(['11月', '12月'])
    expect(months.at(-1)).toMatchObject({ total: 3000, days: 2, avg: 1500 })
    expect(months[0]?.key).toBe('2026-01')
  })

  it('summarises a range', () => {
    expect(kcalSummary(meals, { from: '2026-12-01', to: '2026-12-31' })).toEqual({
      avg: 1500,
      days: 2,
      max: { date: '2026-12-03', kcal: 1800 },
    })
    expect(kcalSummary([], { from: '2026-12-01', to: '2026-12-31' })).toEqual({ avg: 0, days: 0, max: undefined })
  })
})

describe('money', () => {
  it('compares the running month with the same days last month', () => {
    expect(comparisonRanges('month', '2026-12-12', '2026-12-12')).toEqual({
      current: { from: '2026-12-01', to: '2026-12-12' },
      previous: { from: '2026-11-01', to: '2026-11-12' },
      partial: true,
    })
    expect(comparisonRanges('month', '2026-03-31', '2026-03-31').previous).toEqual({ from: '2026-02-01', to: '2026-02-28' })
  })

  it('compares whole past periods', () => {
    expect(comparisonRanges('month', '2026-10-05', '2026-12-12')).toEqual({
      current: { from: '2026-10-01', to: '2026-10-31' },
      previous: { from: '2026-09-01', to: '2026-09-30' },
      partial: false,
    })
    expect(comparisonRanges('year', '2026-12-12', '2026-12-12')).toEqual({
      current: { from: '2026-01-01', to: '2026-12-12' },
      previous: { from: '2025-01-01', to: '2025-12-12' },
      partial: true,
    })
  })

  it('totals and change', () => {
    const txs = [tx('2026-12-01', 'expense', 1000), tx('2026-12-02', 'income', 5000), tx('2027-01-01', 'expense', 9)]
    expect(totalsIn(txs, { from: '2026-12-01', to: '2026-12-31' })).toEqual({ expense: 1000, income: 5000, balance: 4000 })
    expect(changeRatio(150, 100)).toBeCloseTo(0.5)
    expect(changeRatio(5, 0)).toBeNull()
  })

  it('folds small categories into other', () => {
    const txs = Array.from({ length: 8 }, (_, i) => tx('2026-12-01', 'expense', (8 - i) * 100, `c${i}`))
    txs.push(tx('2026-12-01', 'income', 999, 'inc'))
    const slices = categoryBreakdown(txs, 'expense', { from: '2026-12-01', to: '2026-12-31' }, (id) => id.toUpperCase())
    expect(slices.map((s) => s.id)).toEqual(['c0', 'c1', 'c2', 'c3', 'c4', 'c5', 'other'])
    expect(slices[0]).toMatchObject({ name: 'C0', amount: 800 })
    expect(slices.at(-1)).toMatchObject({ amount: 300, name: '其他（2 類）' })
    expect(slices.reduce((s, x) => s + x.share, 0)).toBeCloseTo(1)
  })

  it('gives monthly totals for a year', () => {
    const m = monthlyTotals([tx('2026-02-10', 'expense', 300), tx('2026-02-11', 'income', 50)], '2026')
    expect(m).toHaveLength(12)
    expect(m[1]).toEqual({ month: 2, expense: 300, income: 50, balance: -250 })
  })
})
