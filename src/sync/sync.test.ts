import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/db/db'
import { saveMeal } from '@/db/meals'
import { ensureSeed } from '@/db/seed'
import { buildPayload, mergePayload, syncFileName } from '@/db/sync'
import { deleteTransaction, saveTransaction } from '@/db/transactions'
import type { Syncable } from '@/domain/types'
import { SyncError, decryptJson, encryptJson, parseEnvelope } from './crypto'
import { planMerge } from './merge'

describe('crypto', () => {
  it('round-trips with the right password and refuses the wrong one', async () => {
    const value = { hello: '喵', n: [1, 2, 3] }
    const text = await encryptJson(value, 'secret', 1000)
    expect(parseEnvelope(text).kdf.iterations).toBe(1000)
    expect(text).not.toContain('hello')
    expect(await decryptJson(text, 'secret')).toEqual(value)
    await expect(decryptJson(text, 'wrong')).rejects.toThrow('密碼唔啱')
  })

  it('rejects files that are not sync files', async () => {
    expect(() => parseEnvelope('not json')).toThrow(SyncError)
    expect(() => parseEnvelope('{"format":"other"}')).toThrow('唔係 MeowMo 同步檔')
    await expect(encryptJson({}, '')).rejects.toThrow('請填密碼')
  })
})

describe('planMerge', () => {
  const rec = (id: string, updatedAt: number, deletedAt?: number): Syncable => ({ id, createdAt: 1, updatedAt, deletedAt })

  it('keeps the newer record and counts changes', () => {
    const local = new Map([
      ['a', rec('a', 5)],
      ['b', rec('b', 5)],
      ['c', rec('c', 5)],
      ['d', rec('d', 5)],
    ])
    const plan = planMerge(local, [rec('a', 6), rec('b', 4), rec('c', 5), rec('d', 7, 7), rec('e', 1), rec('f', 2, 2)])
    expect(plan.put.map((r) => r.id)).toEqual(['a', 'd', 'e', 'f'])
    expect([plan.added, plan.updated, plan.deleted]).toEqual([1, 1, 1])
  })
})

describe('merging another device', () => {
  beforeEach(async () => {
    await Promise.all(db.tables.map((t) => t.clear()))
    await ensureSeed()
  })

  it('brings in new records, newer edits and deletions, and is idempotent', async () => {
    // 「另一部機」嘅狀態
    const mealId = await saveMeal({ date: '2026-12-12', homeCooked: true, items: [{ name: '麥皮', kcal: 220 }] }, null)
    const keepTx = await saveTransaction({ type: 'expense', date: '2026-12-12', amount: 1000, categoryId: 'cat-exp-food' })
    const goneTx = await saveTransaction({ type: 'expense', date: '2026-12-12', amount: 2000, categoryId: 'cat-exp-food' })
    await deleteTransaction(goneTx)
    const other = JSON.parse(JSON.stringify(await buildPayload()))

    // 「呢部機」：只有 goneTx 仲未刪，keepTx 有較舊嘅版本
    await Promise.all(db.tables.map((t) => t.clear()))
    await ensureSeed()
    const old = other.tables.transactions.find((t: Syncable) => t.id === goneTx)
    await db.transactions.put({ ...old, deletedAt: undefined, updatedAt: 1 })
    const older = other.tables.transactions.find((t: Syncable) => t.id === keepTx)
    await db.transactions.put({ ...older, amount: 1, amountHKD: 1, updatedAt: 1 })

    const result = await mergePayload(other)
    expect(result).toMatchObject({ added: 1, updated: 1, deleted: 1 })
    expect((await db.meals.get(mealId))?.items[0]?.name).toBe('麥皮')
    expect((await db.transactions.get(keepTx))?.amountHKD).toBe(1000)
    expect((await db.transactions.get(goneTx))?.deletedAt).toBeTypeOf('number')

    const again = await mergePayload(other)
    expect([again.added, again.updated, again.deleted]).toEqual([0, 0, 0])
  })

  it('rejects broken payloads', async () => {
    await expect(mergePayload({ app: 'x' })).rejects.toThrow('同步檔內容唔啱')
    await expect(mergePayload({ app: 'meowmo', tables: { meals: [{ id: 1 }] } })).rejects.toThrow('同步檔內容唔啱')
  })

  it('names files so Android can share them', () => {
    expect(syncFileName(new Date(2026, 11, 12, 18, 5))).toBe('meowmo-20261212-1805.meowmo.txt')
  })
})
