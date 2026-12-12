import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { formatForeign, formatRate, parseRate, toHKD } from '@/domain/currency'
import { db } from './db'
import { fixProvisional, lookupRate, refreshToday, setFxAuto } from './fx'
import { ensureSeed } from './seed'
import { saveTransaction } from './transactions'

// 假匯率來源：1 HKD = 20 JPY（即 1 JPY = 0.05 HKD）
function mockFetch(fail = false) {
  const calls: string[] = []
  vi.stubGlobal('fetch', async (url: string) => {
    calls.push(url)
    if (fail) throw new Error('offline')
    const date = /@([\d-]+|latest)\//.exec(url)?.[1] ?? 'latest'
    return new Response(JSON.stringify({ date: date === 'latest' ? '2026-12-12' : date, hkd: { jpy: 20, usd: 0.128 } }))
  })
  return calls
}

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
  await ensureSeed()
})
afterEach(() => vi.unstubAllGlobals())

describe('currency helpers', () => {
  it('converts and formats', () => {
    expect(toHKD(250000, 0.05)).toBe(12500)
    expect(parseRate('0.0521')).toBe(0.0521)
    expect(parseRate('0')).toBeNull()
    expect(parseRate('abc')).toBeNull()
    expect(formatRate(7.8123456)).toBe('7.8123')
    expect(formatRate(0.052149)).toBe('0.05215')
    expect(formatForeign(250000, 'JPY')).toBe('JPY 2,500')
    expect(formatForeign(1250, 'USD')).toBe('USD 12.50')
  })
})

describe('rates', () => {
  it('fetches once, then uses the cache', async () => {
    const calls = mockFetch()
    expect(await lookupRate('JPY', '2026-12-12', '2026-12-12')).toEqual({ rate: 0.05, status: 'final', rateDate: '2026-12-12' })
    expect(calls[0]).toContain('@latest')
    await lookupRate('USD', '2026-12-12', '2026-12-12')
    expect(calls).toHaveLength(1)
    expect(await lookupRate('HKD', '2026-12-12')).toEqual({ rate: 1, status: 'none' })
  })

  it('falls back to the last known rate when offline, then fixes it', async () => {
    mockFetch()
    await refreshToday('2026-12-10')
    mockFetch(true)
    const r = await lookupRate('JPY', '2026-12-12', '2026-12-12')
    expect(r).toEqual({ rate: 0.05, status: 'provisional', rateDate: '2026-12-10' })
    const id = await saveTransaction({ type: 'expense', date: '2026-12-12', amount: 250000, currency: 'JPY', fxRate: r!.rate, fxStatus: 'provisional', categoryId: 'cat-exp-food' })
    expect(await db.transactions.get(id)).toMatchObject({ amountHKD: 12500, fxStatus: 'provisional' })

    vi.unstubAllGlobals()
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ date: '2026-12-12', hkd: { jpy: 25 } })))
    expect(await fixProvisional('2026-12-12')).toBe(1)
    expect(await db.transactions.get(id)).toMatchObject({ fxRate: 0.04, amountHKD: 10000, fxStatus: 'final' })
  })

  it('never goes online when auto update is off', async () => {
    const calls = mockFetch()
    await setFxAuto(false)
    expect(await lookupRate('JPY', '2026-12-12', '2026-12-12')).toBeNull()
    expect(await refreshToday('2026-12-12')).toBe(false)
    expect(calls).toHaveLength(0)
  })

  it('needs a rate for foreign currency', async () => {
    await expect(saveTransaction({ type: 'expense', date: '2026-12-12', amount: 100, currency: 'JPY', categoryId: 'cat-exp-food' })).rejects.toThrow('請填匯率')
  })
})
