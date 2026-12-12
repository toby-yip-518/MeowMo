import { db } from '@/db/db'
import { saveMeal } from '@/db/meals'
import { saveRule } from '@/db/recurring'
import { shiftMonth } from '@/domain/calendar'
import { saveTransaction } from '@/db/transactions'
import { monthRange, todayISO, weekDates } from '@/domain/dates'

/**
 * 開發用示範資料：只喺資料庫未有任何餐飲記錄時加入。
 * 用法：開 http://localhost:5173/?demo
 */
export async function loadDemoData(): Promise<void> {
  if ((await db.meals.count()) > 0) return
  const today = todayISO()

  for (const date of weekDates(today)) {
    if (date > today) break
    await saveMeal(
      { date, mealType: 'breakfast', homeCooked: true, items: [{ name: '麥皮', kcal: 220 }, { name: '香蕉', kcal: 100 }] },
      null,
    )
    await saveMeal(
      {
        date,
        mealType: 'lunch',
        restaurant: '茶餐廳',
        homeCooked: false,
        items: [{ name: '餐蛋麵', kcal: 550 }, { name: '凍檸茶', kcal: 100 }],
      },
      { amount: 5200, categoryId: 'cat-exp-food', paymentMethodId: 'pm-octopus' },
    )
    await saveMeal(
      {
        date,
        mealType: 'dinner',
        restaurant: '壽司店',
        homeCooked: false,
        items: [{ name: '三文魚壽司', kcal: 520 }, { name: '麵豉湯', kcal: 150 }],
      },
      { amount: 12800, categoryId: 'cat-exp-food', paymentMethodId: 'pm-credit-card' },
    )
  }

  await saveTransaction({ type: 'expense', date: today, amount: 1680, categoryId: 'cat-exp-transport', paymentMethodId: 'pm-octopus', note: '巴士' })
  await saveTransaction({ type: 'income', date: monthRange(today).start, amount: 2800000, categoryId: 'cat-inc-salary', paymentMethodId: 'pm-bank-transfer' })

  // 外幣：日圓（假設匯率，避免示範資料要上網）
  await saveTransaction({ type: 'expense', date: today, amount: 250000, currency: 'JPY', fxRate: 0.0521, fxStatus: 'final', categoryId: 'cat-exp-travel', note: '機場快線' })

  // 定期項目：兩個月前開始嘅手機月費（每月 5 號），補返之前嘅數
  const start = shiftMonth(today, -2).slice(0, 8) + '05'
  await saveRule(
    { type: 'expense', name: '手機月費', amount: 16800, categoryId: 'cat-exp-phone', paymentMethodId: 'pm-credit-card', frequency: 'monthly', startDate: start },
    { today, backfill: true },
  )
}
