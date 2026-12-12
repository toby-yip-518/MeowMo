import { describe, expect, it } from 'vitest'
import { monthCells, monthTitle, sameMonth, shiftMonth } from './calendar'
import { rangeFor, searchRecords, type SearchLookups } from './search'
import type { Meal, Transaction, TxType } from './types'

describe('calendar', () => {
  it('builds Monday-first month grids', () => {
    const dec = monthCells('2026-12-12')
    expect(dec).toHaveLength(35)
    expect(dec[0]).toEqual({ date: '2026-11-30', day: 30, inMonth: false })
    expect(dec[1]).toEqual({ date: '2026-12-01', day: 1, inMonth: true })
    expect(dec.at(-1)).toEqual({ date: '2027-01-03', day: 3, inMonth: false })

    const feb = monthCells('2027-02-10')
    expect(feb).toHaveLength(28)
    expect(feb[0]?.date).toBe('2027-02-01')

    const aug = monthCells('2026-08-15')
    expect(aug).toHaveLength(42)
    expect(aug[0]?.date).toBe('2026-07-27')
    expect(aug.at(-1)?.date).toBe('2026-09-06')
  })

  it('moves between months and keeps the day where it can', () => {
    expect(shiftMonth('2026-12-12', 1)).toBe('2027-01-12')
    expect(shiftMonth('2026-03-31', -1)).toBe('2026-02-28')
    expect(shiftMonth('2028-03-30', -1)).toBe('2028-02-29')
    expect(shiftMonth('2026-01-15', -13)).toBe('2024-12-15')
  })

  it('names months', () => {
    expect(monthTitle('2026-12-12')).toBe('2026年12月')
    expect(sameMonth('2026-12-01', '2026-12-31')).toBe(true)
    expect(sameMonth('2026-12-01', '2027-12-01')).toBe(false)
  })
})

const base = { createdAt: 1, updatedAt: 1 }
const meals: Meal[] = [
  { ...base, id: 'm1', date: '2026-12-12', mealType: 'dinner', restaurant: '壽司店', homeCooked: false, items: [{ name: '三文魚壽司', kcal: 520 }] },
  { ...base, id: 'm2', date: '2026-12-12', mealType: 'breakfast', homeCooked: true, items: [{ name: '麥皮', kcal: 220 }], note: 'Oat milk' },
  { ...base, id: 'm3', date: '2026-12-10', mealType: 'lunch', restaurant: '茶餐廳', homeCooked: false, items: [{ name: '餐蛋麵', kcal: 550 }] },
]

function tx(id: string, date: string, type: TxType, amount: number, categoryId: string, paymentMethodId?: string, note?: string): Transaction {
  return { ...base, id, date, type, amount, currency: 'HKD', fxRate: 1, fxStatus: 'none', amountHKD: amount, categoryId, paymentMethodId, note }
}

const txs: Transaction[] = [
  tx('t1', '2026-12-12', 'expense', 12800, 'cat-exp-food', 'pm-credit-card'),
  tx('t2', '2026-12-11', 'expense', 1680, 'cat-exp-transport', 'pm-octopus', '巴士'),
  tx('t3', '2026-12-01', 'income', 2800000, 'cat-inc-salary'),
]

const lookups: SearchLookups = {
  categoryName: (id) => ({ 'cat-exp-food': '食物', 'cat-exp-transport': '交通', 'cat-inc-salary': '薪水' })[id] ?? '',
  paymentMethodName: (id) => ({ 'pm-credit-card': '信用卡', 'pm-octopus': '八達通' })[id],
}

const run = (keyword: string, kind: 'all' | 'meal' | 'expense' | 'income' = 'all', categoryId?: string) =>
  searchRecords(meals, txs, { keyword, kind, categoryId }, lookups)

const ids = (o: ReturnType<typeof run>) => o.groups.flatMap((g) => [...g.meals.map((m) => m.id), ...g.txs.map((t) => t.id)])

describe('search', () => {
  it('lists everything newest first with totals', () => {
    const all = run('')
    expect(all.count).toBe(6)
    expect(all.groups.map((g) => g.date)).toEqual(['2026-12-12', '2026-12-11', '2026-12-10', '2026-12-01'])
    expect(all.groups[0]?.meals.map((m) => m.id)).toEqual(['m2', 'm1'])
    expect(all.expense).toBe(14480)
    expect(all.income).toBe(2800000)
    expect(all.kcal).toBe(1290)
  })

  it('matches food, restaurant, note, category and payment method', () => {
    expect(ids(run('壽司'))).toEqual(['m1'])
    expect(ids(run('OAT'))).toEqual(['m2'])
    expect(ids(run('自己煮'))).toEqual(['m2'])
    expect(ids(run('巴士'))).toEqual(['t2'])
    expect(ids(run('交通'))).toEqual(['t2'])
    expect(ids(run('八達通'))).toEqual(['t2'])
  })

  it('needs every word to match', () => {
    expect(ids(run('茶餐廳 餐蛋'))).toEqual(['m3'])
    expect(run('茶餐廳 壽司').count).toBe(0)
  })

  it('filters by kind and category', () => {
    expect(ids(run('', 'meal'))).toEqual(['m2', 'm1', 'm3'])
    expect(ids(run('', 'expense'))).toEqual(['t1', 't2'])
    expect(ids(run('', 'income'))).toEqual(['t3'])
    const food = run('', 'all', 'cat-exp-food')
    expect(ids(food)).toEqual(['t1'])
    expect(food.kcal).toBe(0)
  })
})

describe('date ranges', () => {
  it('turns presets into dates', () => {
    expect(rangeFor('all', '2026-12-12')).toEqual({})
    expect(rangeFor('month', '2026-12-12')).toEqual({ from: '2026-12-01', to: '2026-12-31' })
    expect(rangeFor('lastMonth', '2026-12-12')).toEqual({ from: '2026-11-01', to: '2026-11-30' })
    expect(rangeFor('lastMonth', '2027-01-05')).toEqual({ from: '2026-12-01', to: '2026-12-31' })
    expect(rangeFor('year', '2026-12-12')).toEqual({ from: '2026-01-01', to: '2026-12-31' })
    expect(rangeFor('custom', '2026-12-12', { from: '2026-12-10', to: '2026-12-01' })).toEqual({ from: '2026-12-01', to: '2026-12-10' })
    expect(rangeFor('custom', '2026-12-12', { from: '2026-12-10' })).toEqual({ from: '2026-12-10', to: undefined })
  })
})
