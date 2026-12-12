import { newId } from '@/domain/ids'
import { BASE_CURRENCY, toHKD } from '@/domain/currency'
import type { FxStatus, Transaction, TxType } from '@/domain/types'
import { alive, db, now } from './db'

export interface TxInput {
  type: TxType
  date: string
  /** 原幣金額（以 1/100 做單位） */
  amount: number
  /** 預設港幣 */
  currency?: string
  /** 1 原幣 = fxRate 港幣（港幣係 1） */
  fxRate?: number
  fxStatus?: FxStatus
  categoryId: string
  paymentMethodId?: string
  note?: string
  /** 只有支出可以連結一餐 */
  linkedMealId?: string
}

/** 新增或者修改一筆收支，順便處理同餐飲記錄嘅連結。回傳 id。 */
export async function saveTransaction(input: TxInput, id?: string): Promise<string> {
  return db.transaction('rw', db.transactions, db.meals, async () => {
    const t = now()
    const existing = id ? await db.transactions.get(id) : undefined
    if (id && !alive(existing)) throw new Error('搵唔到呢筆記錄，可能已經刪咗')

    const txId = existing?.id ?? newId()
    const currency = input.currency ?? BASE_CURRENCY
    const fxRate = currency === BASE_CURRENCY ? 1 : (input.fxRate ?? 0)
    if (!(fxRate > 0)) throw new Error('請填匯率')
    const newMealId = input.type === 'expense' ? input.linkedMealId : undefined
    const oldMealId = existing?.linkedMealId

    if (oldMealId && oldMealId !== newMealId) {
      const oldMeal = await db.meals.get(oldMealId)
      if (alive(oldMeal) && oldMeal.linkedTxId === txId) {
        await db.meals.put({ ...oldMeal, linkedTxId: undefined, updatedAt: t })
      }
    }

    if (newMealId && newMealId !== oldMealId) {
      const meal = await db.meals.get(newMealId)
      if (!alive(meal)) throw new Error('搵唔到要連結嘅餐')
      // 嗰餐本身連住第二筆支出：解除舊連結
      if (meal.linkedTxId && meal.linkedTxId !== txId) {
        const other = await db.transactions.get(meal.linkedTxId)
        if (alive(other)) await db.transactions.put({ ...other, linkedMealId: undefined, updatedAt: t })
      }
      await db.meals.put({ ...meal, linkedTxId: txId, updatedAt: t })
    }

    const tx: Transaction = {
      ...(existing ?? {}),
      id: txId,
      type: input.type,
      date: input.date,
      amount: input.amount,
      currency,
      fxRate,
      fxStatus: currency === BASE_CURRENCY ? 'none' : (input.fxStatus ?? 'final'),
      amountHKD: toHKD(input.amount, fxRate),
      categoryId: input.categoryId,
      paymentMethodId: input.paymentMethodId,
      note: input.note,
      linkedMealId: newMealId,
      createdAt: existing?.createdAt ?? t,
      updatedAt: t,
    }
    await db.transactions.put(tx)
    return txId
  })
}

/** 刪除一筆收支；相連嘅餐會保留，只係解除連結。 */
export async function deleteTransaction(id: string): Promise<void> {
  await db.transaction('rw', db.transactions, db.meals, async () => {
    const t = now()
    const tx = await db.transactions.get(id)
    if (!alive(tx)) return
    if (tx.linkedMealId) {
      const meal = await db.meals.get(tx.linkedMealId)
      if (alive(meal) && meal.linkedTxId === id) {
        await db.meals.put({ ...meal, linkedTxId: undefined, updatedAt: t })
      }
    }
    await db.transactions.put({ ...tx, linkedMealId: undefined, deletedAt: t, updatedAt: t })
  })
}
