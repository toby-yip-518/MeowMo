import { mealTypeOrder } from '@/domain/meal'
import type { Meal, Transaction } from '@/domain/types'
import { alive, db } from './db'

/** 首頁同列表用：一餐 + 相連支出金額 */
export interface MealWithExpense extends Meal {
  expenseHKD?: number
}

function sortMeals(a: Meal, b: Meal): number {
  return mealTypeOrder(a.mealType) - mealTypeOrder(b.mealType) || a.createdAt - b.createdAt
}

/** 幫每餐加上相連支出嘅金額 */
async function withExpense(meals: Meal[]): Promise<MealWithExpense[]> {
  const ids = meals.map((m) => m.linkedTxId).filter((x): x is string => Boolean(x))
  const txs = ids.length ? await db.transactions.bulkGet(ids) : []
  const amounts = new Map(txs.filter(alive).map((tx) => [tx.id, tx.amountHKD]))
  return meals.map((m) => ({ ...m, expenseHKD: m.linkedTxId ? amounts.get(m.linkedTxId) : undefined }))
}

export async function mealsOn(date: string): Promise<MealWithExpense[]> {
  const meals = (await db.meals.where('date').equals(date).toArray()).filter(alive).sort(sortMeals)
  return withExpense(meals)
}

/** 日期範圍內所有餐同收支（唔填就係全部） */
export async function recordsBetween(
  from?: string,
  to?: string,
): Promise<{ meals: MealWithExpense[]; txs: Transaction[] }> {
  let lo = from ?? '0000-01-01'
  let hi = to ?? '9999-12-31'
  if (lo > hi) [lo, hi] = [hi, lo]
  const [meals, txs] = await Promise.all([
    db.meals.where('date').between(lo, hi, true, true).toArray(),
    db.transactions.where('date').between(lo, hi, true, true).toArray(),
  ])
  return { meals: await withExpense(meals.filter(alive)), txs: txs.filter(alive) }
}

export interface DayFlags {
  meal: boolean
  tx: boolean
}

/** 月曆用：每日有冇記餐、有冇收支 */
export async function dayFlagsBetween(start: string, end: string): Promise<Record<string, DayFlags>> {
  const [meals, txs] = await Promise.all([mealsBetween(start, end), txBetween(start, end)])
  const flags: Record<string, DayFlags> = {}
  for (const m of meals) (flags[m.date] ??= { meal: false, tx: false }).meal = true
  for (const tx of txs) (flags[tx.date] ??= { meal: false, tx: false }).tx = true
  return flags
}

export async function mealsBetween(start: string, end: string): Promise<Meal[]> {
  return (await db.meals.where('date').between(start, end, true, true).toArray()).filter(alive)
}

export async function txOn(date: string): Promise<Transaction[]> {
  return (await db.transactions.where('date').equals(date).toArray())
    .filter(alive)
    .sort((a, b) => a.createdAt - b.createdAt)
}

export async function txBetween(start: string, end: string): Promise<Transaction[]> {
  return (await db.transactions.where('date').between(start, end, true, true).toArray()).filter(alive)
}

export interface FoodSuggestions {
  /** 食物名 → 最近一次填嘅卡路里 */
  foods: Map<string, number | undefined>
  /** 最近去過嘅餐廳（新到舊） */
  restaurants: string[]
}

/** 由過往記錄推算自動完成建議 */
export async function foodSuggestions(): Promise<FoodSuggestions> {
  const meals = (await db.meals.toArray()).filter(alive).sort((a, b) => a.updatedAt - b.updatedAt)
  const foods = new Map<string, number | undefined>()
  const restaurantTimes = new Map<string, number>()
  for (const meal of meals) {
    for (const item of meal.items) {
      const prev = foods.get(item.name)
      foods.set(item.name, item.kcal ?? prev)
    }
    if (meal.restaurant) restaurantTimes.set(meal.restaurant, meal.updatedAt)
  }
  const restaurants = [...restaurantTimes.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name)
  return { foods, restaurants }
}

export async function getSetting<T>(key: string): Promise<T | undefined> {
  return (await db.settings.get(key))?.value as T | undefined
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  await db.settings.put({ key, value })
}
