import type { Workbook } from 'exceljs'
import { BASE_CURRENCY } from '@/domain/currency'
import { mealTypeLabel } from '@/domain/meal'
import { describeSchedule, nextOccurrence } from '@/domain/recurring'
import type { Meal, RecurringRule, Transaction } from '@/domain/types'

/** ExcelJS 好大，只喺匯出時先載入 */
async function loadExcel() {
  const mod = (await import('exceljs')) as unknown as { default?: typeof import('exceljs') } & typeof import('exceljs')
  return mod.default ?? mod
}

export interface ExportData {
  meals: (Meal & { expenseHKD?: number })[]
  txs: Transaction[]
  rules: RecurringRule[]
}

export interface ExportLookups {
  categoryName: (id: string) => string
  paymentMethodName: (id: string) => string | undefined
  today: string
}

const MONEY = '#,##0.00'
const DATE = 'yyyy-mm-dd'

/** YYYY-MM-DD → Excel 日期（用 UTC，避免時區令日期早一日） */
function excelDate(s: string): Date {
  const [y = 1970, m = 1, d = 1] = s.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

const dollars = (cents: number) => Math.round(cents) / 100

export async function buildWorkbook(data: ExportData, lookups: ExportLookups): Promise<Workbook> {
  const ExcelJS = await loadExcel()
  const wb = new ExcelJS.Workbook()
  wb.creator = 'MeowMo'
  wb.created = new Date()

  const sheet = (name: string, columns: { header: string; key: string; width: number; numFmt?: string }[]) => {
    const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] })
    ws.columns = columns.map((c) => ({ header: c.header, key: c.key, width: c.width, style: c.numFmt ? { numFmt: c.numFmt } : {} }))
    ws.getRow(1).font = { bold: true }
    return ws
  }

  const meals = sheet('餐飲', [
    { header: '日期', key: 'date', width: 12, numFmt: DATE },
    { header: '餐別', key: 'type', width: 8 },
    { header: '餐廳', key: 'place', width: 18 },
    { header: '食物', key: 'foods', width: 36 },
    { header: '卡路里', key: 'kcal', width: 10 },
    { header: '相連支出（港幣）', key: 'expense', width: 16, numFmt: MONEY },
    { header: '備註', key: 'note', width: 24 },
  ])
  for (const m of [...data.meals].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)) {
    const hasKcal = m.items.some((i) => i.kcal !== undefined)
    meals.addRow({
      date: excelDate(m.date),
      type: mealTypeLabel(m.mealType),
      place: m.homeCooked ? '自己煮' : (m.restaurant ?? ''),
      foods: m.items.map((i) => (i.kcal === undefined ? i.name : `${i.name}（${i.kcal}）`)).join('、'),
      kcal: hasKcal ? m.items.reduce((s, i) => s + (i.kcal ?? 0), 0) : null,
      expense: m.expenseHKD === undefined ? null : dollars(m.expenseHKD),
      note: m.note ?? '',
    })
  }

  const ruleName = new Map(data.rules.map((r) => [r.id, r.name]))
  const txs = sheet('收支', [
    { header: '日期', key: 'date', width: 12, numFmt: DATE },
    { header: '類型', key: 'type', width: 6 },
    { header: '類別', key: 'category', width: 10 },
    { header: '原幣金額', key: 'amount', width: 12, numFmt: MONEY },
    { header: '幣種', key: 'currency', width: 6 },
    { header: '匯率', key: 'rate', width: 10 },
    { header: '港幣金額', key: 'hkd', width: 12, numFmt: MONEY },
    { header: '付款方式', key: 'payment', width: 10 },
    { header: '備註', key: 'note', width: 24 },
    { header: '定期項目', key: 'rule', width: 14 },
    { header: '連住一餐', key: 'meal', width: 9 },
    { header: '暫用匯率', key: 'provisional', width: 9 },
  ])
  for (const t of [...data.txs].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)) {
    txs.addRow({
      date: excelDate(t.date),
      type: t.type === 'expense' ? '支出' : '收入',
      category: lookups.categoryName(t.categoryId),
      amount: dollars(t.amount),
      currency: t.currency,
      rate: t.currency === BASE_CURRENCY ? 1 : t.fxRate,
      hkd: dollars(t.amountHKD),
      payment: t.paymentMethodId ? (lookups.paymentMethodName(t.paymentMethodId) ?? '') : '',
      note: t.note ?? '',
      rule: t.recurringRuleId ? (ruleName.get(t.recurringRuleId) ?? '已刪除') : '',
      meal: t.linkedMealId ? '是' : '',
      provisional: t.fxStatus === 'provisional' ? '是' : '',
    })
  }

  const rules = sheet('定期項目', [
    { header: '名稱', key: 'name', width: 16 },
    { header: '類型', key: 'type', width: 6 },
    { header: '類別', key: 'category', width: 10 },
    { header: '每期金額（港幣）', key: 'amount', width: 16, numFmt: MONEY },
    { header: '時間表', key: 'schedule', width: 24 },
    { header: '開始', key: 'start', width: 12, numFmt: DATE },
    { header: '結束', key: 'end', width: 12, numFmt: DATE },
    { header: '狀態', key: 'status', width: 8 },
    { header: '下一期', key: 'next', width: 12, numFmt: DATE },
  ])
  for (const r of data.rules) {
    const next = nextOccurrence(r, lookups.today)
    rules.addRow({
      name: r.name,
      type: r.type === 'expense' ? '支出' : '收入',
      category: lookups.categoryName(r.categoryId),
      amount: dollars(r.amount),
      schedule: describeSchedule(r),
      start: excelDate(r.startDate),
      end: r.endDate ? excelDate(r.endDate) : null,
      status: r.paused ? '暫停' : next ? '進行中' : '已完結',
      next: next ? excelDate(next) : null,
    })
  }
  return wb
}

export async function workbookBlob(wb: Workbook): Promise<Blob> {
  const buffer = await wb.xlsx.writeBuffer()
  return new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}
