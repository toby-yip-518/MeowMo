import { newId } from '@/domain/ids'
import type { Meal, MealItem, MealType, Transaction } from '@/domain/types'
import { alive, db, now } from './db'

export interface MealInput {
  date: string
  mealType?: MealType
  restaurant?: string
  homeCooked: boolean
  items: MealItem[]
  note?: string
}

/** 記餐時「同時記支出」嘅內容（港幣，分） */
export interface LinkedExpenseInput {
  amount: number
  categoryId: string
  paymentMethodId?: string
}

/**
 * 新增或者修改一餐。
 * expense 有值：建立或者更新相連支出；null：唔記支出，之前有相連支出就刪咗佢。
 * 回傳呢餐嘅 id。
 */
export async function saveMeal(
  input: MealInput,
  expense: LinkedExpenseInput | null,
  id?: string,
): Promise<string> {
  return db.transaction('rw', db.meals, db.transactions, async () => {
    const t = now()
    const existing = id ? await db.meals.get(id) : undefined
    if (id && !alive(existing)) throw new Error('搵唔到呢餐，可能已經刪咗')

    const mealId = existing?.id ?? newId()
    const oldTx = existing?.linkedTxId ? await db.transactions.get(existing.linkedTxId) : undefined
    let linkedTxId: string | undefined

    if (expense) {
      if (alive(oldTx)) {
        await db.transactions.put({
          ...oldTx,
          date: input.date,
          amount: expense.amount,
          currency: 'HKD',
          fxRate: 1,
          fxStatus: 'none',
          amountHKD: expense.amount,
          categoryId: expense.categoryId,
          paymentMethodId: expense.paymentMethodId,
          linkedMealId: mealId,
          updatedAt: t,
        })
        linkedTxId = oldTx.id
      } else {
        const tx: Transaction = {
          id: newId(),
          type: 'expense',
          date: input.date,
          amount: expense.amount,
          currency: 'HKD',
          fxRate: 1,
          fxStatus: 'none',
          amountHKD: expense.amount,
          categoryId: expense.categoryId,
          paymentMethodId: expense.paymentMethodId,
          linkedMealId: mealId,
          createdAt: t,
          updatedAt: t,
        }
        await db.transactions.add(tx)
        linkedTxId = tx.id
      }
    } else if (alive(oldTx)) {
      await db.transactions.put({ ...oldTx, deletedAt: t, updatedAt: t })
    }

    const meal: Meal = {
      id: mealId,
      date: input.date,
      mealType: input.mealType,
      restaurant: input.homeCooked ? undefined : input.restaurant,
      homeCooked: input.homeCooked,
      items: input.items.map((item) => ({ name: item.name, kcal: item.kcal })),
      note: input.note,
      linkedTxId,
      createdAt: existing?.createdAt ?? t,
      updatedAt: t,
    }
    await db.meals.put(meal)
    return mealId
  })
}

/**
 * 刪除一餐。alsoDeleteExpense：連相連支出一齊刪；否則保留支出，只係解除連結。
 */
export async function deleteMeal(id: string, alsoDeleteExpense: boolean): Promise<void> {
  await db.transaction('rw', db.meals, db.transactions, async () => {
    const t = now()
    const meal = await db.meals.get(id)
    if (!alive(meal)) return
    const tx = meal.linkedTxId ? await db.transactions.get(meal.linkedTxId) : undefined
    if (alive(tx)) {
      if (alsoDeleteExpense) await db.transactions.put({ ...tx, deletedAt: t, updatedAt: t })
      else await db.transactions.put({ ...tx, linkedMealId: undefined, updatedAt: t })
    }
    await db.meals.put({
      ...meal,
      linkedTxId: alsoDeleteExpense ? meal.linkedTxId : undefined,
      deletedAt: t,
      updatedAt: t,
    })
  })
}
