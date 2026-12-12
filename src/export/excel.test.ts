import { describe, expect, it } from 'vitest'
import type { Meal, RecurringRule, Transaction } from '@/domain/types'
import { buildWorkbook } from './excel'

const base = { createdAt: 1, updatedAt: 1 }
const meal: Meal & { expenseHKD?: number } = {
  ...base,
  id: 'm1',
  date: '2026-12-12',
  mealType: 'lunch',
  restaurant: '茶餐廳',
  homeCooked: false,
  items: [{ name: '餐蛋麵', kcal: 550 }, { name: '凍檸茶' }],
  linkedTxId: 't1',
  expenseHKD: 5200,
}
const tx: Transaction = {
  ...base,
  id: 't1',
  type: 'expense',
  date: '2026-12-12',
  amount: 250000,
  currency: 'JPY',
  fxRate: 0.05,
  fxStatus: 'provisional',
  amountHKD: 12500,
  categoryId: 'cat-exp-travel',
  recurringRuleId: 'r1',
}
const rule: RecurringRule = {
  ...base,
  id: 'r1',
  type: 'expense',
  name: '手機月費',
  amount: 16800,
  currency: 'HKD',
  categoryId: 'cat-exp-phone',
  frequency: 'monthly',
  startDate: '2026-10-05',
  paused: false,
}

describe('excel export', () => {
  it('builds three sheets with numbers and real dates', async () => {
    const wb = await buildWorkbook(
      { meals: [meal], txs: [tx], rules: [rule] },
      { categoryName: (id) => ({ 'cat-exp-travel': '旅行', 'cat-exp-phone': '手機' })[id] ?? '?', paymentMethodName: () => undefined, today: '2026-12-12' },
    )
    expect(wb.worksheets.map((w) => w.name)).toEqual(['餐飲', '收支', '定期項目'])

    const meals = wb.getWorksheet('餐飲')!
    expect(meals.rowCount).toBe(2)
    const m = meals.getRow(2)
    expect((m.getCell(1).value as Date).toISOString().slice(0, 10)).toBe('2026-12-12')
    expect(m.getCell(4).value).toBe('餐蛋麵（550）、凍檸茶')
    expect(m.getCell(5).value).toBe(550)
    expect(m.getCell(6).value).toBe(52)

    const t = wb.getWorksheet('收支')!.getRow(2)
    expect([t.getCell(2).value, t.getCell(3).value, t.getCell(4).value, t.getCell(5).value, t.getCell(7).value]).toEqual(['支出', '旅行', 2500, 'JPY', 125])
    expect([t.getCell(10).value, t.getCell(12).value]).toEqual(['手機月費', '是'])

    const r = wb.getWorksheet('定期項目')!.getRow(2)
    expect([r.getCell(1).value, r.getCell(4).value, r.getCell(5).value, r.getCell(8).value]).toEqual(['手機月費', 168, '每月 5 號', '進行中'])
    expect((r.getCell(9).value as Date).toISOString().slice(0, 10)).toBe('2027-01-05')

    const buffer = await wb.xlsx.writeBuffer()
    expect(buffer.byteLength).toBeGreaterThan(1000)
  })
})
