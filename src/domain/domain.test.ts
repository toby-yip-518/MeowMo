import { webcrypto } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { catOfDay, moodOf } from './cat'
import {
  addDays,
  formatDateLabel,
  isISODate,
  monthRange,
  toISODate,
  weekDates,
  weekdayLabel,
} from './dates'
import { DEFAULT_CATEGORIES, DEFAULT_PAYMENT_METHODS } from './defaults'
import { newId } from './ids'
import { mealKcal, mealTitle, mealTypeOrder, parseKcal } from './meal'
import { centsToInput, formatMoney, parseAmount } from './money'

describe('money', () => {
  it('parses amounts into cents', () => {
    expect(parseAmount('52')).toBe(5200)
    expect(parseAmount('52.5')).toBe(5250)
    expect(parseAmount('52.05')).toBe(5205)
    expect(parseAmount('1,234.56')).toBe(123456)
    expect(parseAmount('$8')).toBe(800)
    expect(parseAmount(' 0.5 ')).toBe(50)
    expect(parseAmount('.5')).toBe(50)
    expect(parseAmount('12.')).toBe(1200)
  })

  it('rejects invalid amounts', () => {
    expect(parseAmount('')).toBeNull()
    expect(parseAmount('abc')).toBeNull()
    expect(parseAmount('-5')).toBeNull()
    expect(parseAmount('1.234')).toBeNull()
    expect(parseAmount('1e5')).toBeNull()
    expect(parseAmount('100000000000')).toBeNull()
  })

  it('formats cents', () => {
    expect(formatMoney(5200)).toBe('$52.00')
    expect(formatMoney(684250)).toBe('$6,842.50')
    expect(formatMoney(2800000, { sign: true })).toBe('+$28,000.00')
    expect(formatMoney(-5200)).toBe('−$52.00')
    expect(formatMoney(0)).toBe('$0.00')
  })

  it('turns cents back into input text', () => {
    expect(centsToInput(5200)).toBe('52')
    expect(centsToInput(5250)).toBe('52.50')
    expect(centsToInput(5)).toBe('0.05')
  })
})

describe('dates', () => {
  it('formats local dates', () => {
    expect(toISODate(new Date(2026, 11, 12))).toBe('2026-12-12')
    expect(formatDateLabel('2026-12-12')).toBe('12月12日 週六')
    expect(weekdayLabel('2026-12-01')).toBe('二')
  })

  it('validates dates', () => {
    expect(isISODate('2026-02-28')).toBe(true)
    expect(isISODate('2026-02-30')).toBe(false)
    expect(isISODate('2026-2-3')).toBe(false)
  })

  it('adds days across months', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('finds month range', () => {
    expect(monthRange('2026-12-12')).toEqual({ start: '2026-12-01', end: '2026-12-31' })
    expect(monthRange('2028-02-10')).toEqual({ start: '2028-02-01', end: '2028-02-29' })
  })

  it('finds the Monday-first week', () => {
    const week = weekDates('2026-12-12')
    expect(week[0]).toBe('2026-12-07')
    expect(week[6]).toBe('2026-12-13')
    expect(weekDates('2026-12-07')[0]).toBe('2026-12-07')
    expect(weekDates('2026-12-13')[0]).toBe('2026-12-07')
  })
})

describe('cat', () => {
  it('alternates by odd and even dates', () => {
    expect(catOfDay('2026-12-13')).toBe('tabby')
    expect(catOfDay('2026-12-12')).toBe('cow')
    expect(catOfDay('2026-12-31')).toBe('tabby')
    expect(catOfDay('2027-01-01')).toBe('tabby')
  })

  it('picks a mood from today’s records', () => {
    expect(moodOf(0, 0)).toBe('sleep')
    expect(moodOf(0, 2)).toBe('happy')
    expect(moodOf(1, 0)).toBe('eat')
  })
})

describe('meal helpers', () => {
  it('sums kcal and ignores blanks', () => {
    expect(mealKcal({ items: [{ name: 'a', kcal: 300 }, { name: 'b' }, { name: 'c', kcal: 20 }] })).toBe(320)
  })

  it('parses kcal input', () => {
    expect(parseKcal('')).toBeUndefined()
    expect(parseKcal('650')).toBe(650)
    expect(parseKcal('1,200')).toBe(1200)
    expect(parseKcal('12.5')).toBeNull()
    expect(parseKcal('100000')).toBeNull()
  })

  it('titles and orders meals', () => {
    expect(mealTitle({ homeCooked: true, restaurant: 'x' })).toBe('自己煮')
    expect(mealTitle({ homeCooked: false, restaurant: ' 茶餐廳 ' })).toBe('茶餐廳')
    expect(mealTitle({ homeCooked: false })).toBe('未填餐廳')
    expect(mealTypeOrder('breakfast')).toBeLessThan(mealTypeOrder('dinner'))
    expect(mealTypeOrder(undefined)).toBe(3)
  })
})

describe('ids', () => {
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

  it('makes v4 UUIDs', () => {
    expect(newId()).toMatch(UUID)
  })

  it('still works without crypto.randomUUID (plain http)', () => {
    vi.stubGlobal('crypto', { getRandomValues: (a: Uint8Array<ArrayBuffer>) => webcrypto.getRandomValues(a) })
    try {
      const ids = new Set(Array.from({ length: 50 }, () => newId()))
      expect(ids.size).toBe(50)
      for (const id of ids) expect(id).toMatch(UUID)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('defaults', () => {
  it('has the categories from the reference screenshots', () => {
    expect(DEFAULT_CATEGORIES.filter((c) => c.type === 'expense')).toHaveLength(26)
    expect(DEFAULT_CATEGORIES.filter((c) => c.type === 'income')).toHaveLength(5)
    const food = DEFAULT_CATEGORIES.filter((c) => c.foodRelated).map((c) => c.name)
    expect(food).toEqual(['食物', '酒', '零食', '蔬菜', '水果'])
  })

  it('uses unique ids and zero timestamps', () => {
    const ids = [...DEFAULT_CATEGORIES, ...DEFAULT_PAYMENT_METHODS].map((x) => x.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(DEFAULT_PAYMENT_METHODS.map((p) => p.name)).toEqual(['現金', '八達通', '信用卡', '銀行轉帳', '電子錢包'])
    expect([...DEFAULT_CATEGORIES, ...DEFAULT_PAYMENT_METHODS].every((x) => x.updatedAt === 0)).toBe(true)
  })
})
