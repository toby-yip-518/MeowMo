import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import {
  autoAddedTxs,
  clearAutoAdded,
  deleteRule,
  generateDue,
  listRules,
  runRecurring,
  saveRule,
  setRulePaused,
  type RuleInput,
} from './recurring'
import { ensureSeed } from './seed'
import { deleteTransaction, saveTransaction } from './transactions'

const phone: RuleInput = {
  type: 'expense',
  name: '手機月費',
  amount: 16800,
  categoryId: 'cat-exp-phone',
  paymentMethodId: 'pm-credit-card',
  frequency: 'monthly',
  startDate: '2026-10-05',
}

const txsOf = async (ruleId: string) =>
  (await db.transactions.where('recurringRuleId').equals(ruleId).toArray()).sort((a, b) => a.date.localeCompare(b.date))

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
  await ensureSeed()
})

describe('generateDue', () => {
  it('backfills missed periods with stable ids, once', async () => {
    const id = await saveRule(phone, { today: '2026-12-12', backfill: true })
    const created = await generateDue('2026-12-12')
    expect(created).toEqual([`rec:${id}:2026-10`, `rec:${id}:2026-11`, `rec:${id}:2026-12`])
    const txs = await txsOf(id)
    expect(txs.map((t) => t.date)).toEqual(['2026-10-05', '2026-11-05', '2026-12-05'])
    expect(txs[0]).toMatchObject({ amountHKD: 16800, note: '手機月費', paymentMethodId: 'pm-credit-card', updatedAt: 0 })
    expect(await generateDue('2026-12-12')).toEqual([])
  })

  it('starts from today when backfill is declined', async () => {
    const id = await saveRule(phone, { today: '2026-12-12', backfill: false })
    expect(await generateDue('2026-12-12')).toEqual([])
    expect(await generateDue('2027-01-06')).toEqual([`rec:${id}:2027-01`])
  })

  it('does not bring back a deleted period', async () => {
    const id = await saveRule(phone, { today: '2026-12-12', backfill: true })
    await generateDue('2026-12-12')
    await deleteTransaction(`rec:${id}:2026-11`)
    expect(await generateDue('2026-12-12')).toEqual([])
    expect((await db.transactions.get(`rec:${id}:2026-11`))?.deletedAt).toBeTypeOf('number')
  })

  it('applies a new amount only to later periods', async () => {
    const id = await saveRule(phone, { today: '2026-12-12', backfill: true })
    await generateDue('2026-12-12')
    await saveRule({ ...phone, amount: 18800 }, { id, today: '2026-12-12' })
    await generateDue('2027-01-06')
    const txs = await txsOf(id)
    expect(txs.map((t) => t.amountHKD)).toEqual([16800, 16800, 16800, 18800])
  })

  it('keeps a user edit of a generated period', async () => {
    const id = await saveRule(phone, { today: '2026-12-12', backfill: true })
    await generateDue('2026-12-12')
    const txId = `rec:${id}:2026-12`
    await saveTransaction({ type: 'expense', date: '2026-12-05', amount: 20000, categoryId: 'cat-exp-phone' }, txId)
    const edited = await db.transactions.get(txId)
    expect(edited).toMatchObject({ amountHKD: 20000, recurringRuleId: id, recurringPeriodKey: '2026-12' })
    expect(edited?.updatedAt).toBeGreaterThan(0)
  })

  it('does not backfill after a schedule change', async () => {
    const id = await saveRule(phone, { today: '2026-12-12', backfill: true })
    await generateDue('2026-12-12')
    await saveRule({ ...phone, startDate: '2026-10-20' }, { id, today: '2026-12-12' })
    expect(await generateDue('2026-12-12')).toEqual([])
    expect(await generateDue('2026-12-25')).toEqual([])
    expect(await generateDue('2027-01-21')).toEqual([`rec:${id}:2027-01`])
  })

  it('pauses, and resumes from the resume day', async () => {
    const id = await saveRule(phone, { today: '2026-12-12', backfill: true })
    await generateDue('2026-12-12')
    await setRulePaused(id, true, '2026-12-12')
    expect(await generateDue('2027-02-10')).toEqual([])
    await setRulePaused(id, false, '2027-02-10')
    expect(await generateDue('2027-02-10')).toEqual([])
    expect(await generateDue('2027-03-05')).toEqual([`rec:${id}:2027-03`])
  })

  it('stops after the end date and for deleted rules', async () => {
    const id = await saveRule({ ...phone, endDate: '2026-11-30' }, { today: '2026-12-12', backfill: true })
    expect(await generateDue('2027-06-01')).toHaveLength(2)
    await deleteRule(id)
    expect(await listRules()).toEqual([])
    const kept = await txsOf(id)
    expect(kept).toHaveLength(2)
  })

  it('rejects bad input', async () => {
    await expect(saveRule({ ...phone, name: '  ' }, { today: '2026-12-12' })).rejects.toThrow('請填名稱')
    await expect(saveRule({ ...phone, endDate: '2026-01-01' }, { today: '2026-12-12' })).rejects.toThrow('結束日期')
  })
})

describe('auto-added notice', () => {
  it('collects new ids, hides deleted ones and clears', async () => {
    const id = await saveRule(phone, { today: '2026-12-12', backfill: true })
    expect(await runRecurring('2026-12-12')).toBe(3)
    expect((await autoAddedTxs()).map((t) => t.date)).toEqual(['2026-10-05', '2026-11-05', '2026-12-05'])
    expect(await runRecurring('2027-01-06')).toBe(1)
    expect(await autoAddedTxs()).toHaveLength(4)
    await deleteTransaction(`rec:${id}:2026-10`)
    expect(await autoAddedTxs()).toHaveLength(3)
    await clearAutoAdded()
    expect(await autoAddedTxs()).toEqual([])
  })
})
