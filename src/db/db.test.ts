import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_CATEGORIES, DEFAULT_FOOD_CATEGORY_ID, DEFAULT_PAYMENT_METHODS } from '@/domain/defaults'
import {
  addCategory,
  addPaymentMethod,
  deleteCategory,
  deletePaymentMethod,
  moveCategory,
  renamePaymentMethod,
  updateCategory,
} from './catalog'
import { db } from './db'
import { deleteMeal, saveMeal, type MealInput } from './meals'
import { dayFlagsBetween, foodSuggestions, mealsOn, recordsBetween } from './queries'
import { ensureSeed } from './seed'
import { deleteTransaction, saveTransaction } from './transactions'

const lunch: MealInput = {
  date: '2026-12-12',
  mealType: 'lunch',
  restaurant: '茶餐廳',
  homeCooked: false,
  items: [{ name: '餐蛋麵', kcal: 550 }, { name: '凍檸茶', kcal: 100 }],
}

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
  await ensureSeed()
})

describe('seed', () => {
  it('adds defaults once and never brings back deleted ones', async () => {
    expect(await db.categories.count()).toBe(DEFAULT_CATEGORIES.length)
    expect(await db.paymentMethods.count()).toBe(DEFAULT_PAYMENT_METHODS.length)
    await deleteCategory('cat-exp-lottery')
    await ensureSeed()
    expect(await db.categories.count()).toBe(DEFAULT_CATEGORIES.length)
    expect((await db.categories.get('cat-exp-lottery'))?.deletedAt).toBeTypeOf('number')
  })
})

describe('meals with linked expense', () => {
  it('creates the meal and its expense together', async () => {
    const mealId = await saveMeal(lunch, { amount: 5200, categoryId: DEFAULT_FOOD_CATEGORY_ID })
    const meal = await db.meals.get(mealId)
    expect(meal?.linkedTxId).toBeTruthy()
    const tx = await db.transactions.get(meal!.linkedTxId!)
    expect(tx).toMatchObject({ type: 'expense', amount: 5200, amountHKD: 5200, linkedMealId: mealId, date: '2026-12-12' })

    const list = await mealsOn('2026-12-12')
    expect(list).toHaveLength(1)
    expect(list[0]?.expenseHKD).toBe(5200)
  })

  it('updates the expense when the meal changes, and removes it when unticked', async () => {
    const mealId = await saveMeal(lunch, { amount: 5200, categoryId: DEFAULT_FOOD_CATEGORY_ID })
    const txId = (await db.meals.get(mealId))!.linkedTxId!
    await saveMeal({ ...lunch, date: '2026-12-11' }, { amount: 6000, categoryId: 'cat-exp-snack' }, mealId)
    expect(await db.transactions.get(txId)).toMatchObject({ amount: 6000, categoryId: 'cat-exp-snack', date: '2026-12-11' })

    await saveMeal(lunch, null, mealId)
    expect((await db.transactions.get(txId))?.deletedAt).toBeTypeOf('number')
    expect((await db.meals.get(mealId))?.linkedTxId).toBeUndefined()
  })

  it('clears the restaurant for home-cooked meals', async () => {
    const id = await saveMeal({ ...lunch, homeCooked: true }, null)
    expect((await db.meals.get(id))?.restaurant).toBeUndefined()
  })

  it('deletes a meal with or without its expense', async () => {
    const a = await saveMeal(lunch, { amount: 5200, categoryId: DEFAULT_FOOD_CATEGORY_ID })
    const aTx = (await db.meals.get(a))!.linkedTxId!
    await deleteMeal(a, true)
    expect((await db.meals.get(a))?.deletedAt).toBeTypeOf('number')
    expect((await db.transactions.get(aTx))?.deletedAt).toBeTypeOf('number')

    const b = await saveMeal(lunch, { amount: 5200, categoryId: DEFAULT_FOOD_CATEGORY_ID })
    const bTx = (await db.meals.get(b))!.linkedTxId!
    await deleteMeal(b, false)
    const kept = await db.transactions.get(bTx)
    expect(kept?.deletedAt).toBeUndefined()
    expect(kept?.linkedMealId).toBeUndefined()
    expect(await mealsOn('2026-12-12')).toHaveLength(0)
  })
})

describe('transactions', () => {
  it('links and unlinks a meal from the expense side', async () => {
    const mealId = await saveMeal(lunch, null)
    const txId = await saveTransaction({ type: 'expense', date: '2026-12-12', amount: 5200, categoryId: DEFAULT_FOOD_CATEGORY_ID, linkedMealId: mealId })
    expect((await db.meals.get(mealId))?.linkedTxId).toBe(txId)

    await saveTransaction({ type: 'expense', date: '2026-12-12', amount: 5200, categoryId: DEFAULT_FOOD_CATEGORY_ID }, txId)
    expect((await db.meals.get(mealId))?.linkedTxId).toBeUndefined()
  })

  it('moves a meal link away from its previous expense', async () => {
    const mealId = await saveMeal(lunch, { amount: 5200, categoryId: DEFAULT_FOOD_CATEGORY_ID })
    const firstTx = (await db.meals.get(mealId))!.linkedTxId!
    const secondTx = await saveTransaction({ type: 'expense', date: '2026-12-12', amount: 800, categoryId: 'cat-exp-snack', linkedMealId: mealId })
    expect((await db.meals.get(mealId))?.linkedTxId).toBe(secondTx)
    expect((await db.transactions.get(firstTx))?.linkedMealId).toBeUndefined()
  })

  it('never links income to a meal', async () => {
    const mealId = await saveMeal(lunch, null)
    const txId = await saveTransaction({ type: 'income', date: '2026-12-12', amount: 100, categoryId: 'cat-inc-other', linkedMealId: mealId })
    expect((await db.transactions.get(txId))?.linkedMealId).toBeUndefined()
    expect((await db.meals.get(mealId))?.linkedTxId).toBeUndefined()
  })

  it('keeps the meal when its expense is deleted', async () => {
    const mealId = await saveMeal(lunch, { amount: 5200, categoryId: DEFAULT_FOOD_CATEGORY_ID })
    const txId = (await db.meals.get(mealId))!.linkedTxId!
    await deleteTransaction(txId)
    const meal = await db.meals.get(mealId)
    expect(meal?.deletedAt).toBeUndefined()
    expect(meal?.linkedTxId).toBeUndefined()
  })
})

describe('catalog', () => {
  it('adds, renames, reorders and deletes categories', async () => {
    const id = await addCategory('expense', ' 咖啡 ', true)
    expect(await db.categories.get(id)).toMatchObject({ name: '咖啡', foodRelated: true, order: 26 })
    await expect(addCategory('expense', '咖啡', false)).rejects.toThrow('已經有')
    await updateCategory(id, { name: '咖啡店', foodRelated: false })
    expect(await db.categories.get(id)).toMatchObject({ name: '咖啡店', foodRelated: false })

    await moveCategory('cat-exp-food', -1)
    expect((await db.categories.get('cat-exp-food'))?.order).toBe(0)
    expect((await db.categories.get('cat-exp-shopping'))?.order).toBe(1)

    await deleteCategory(id)
    expect((await db.categories.get(id))?.deletedAt).toBeTypeOf('number')
  })

  it('protects the built-in payment methods', async () => {
    await expect(deletePaymentMethod('pm-cash')).rejects.toThrow('唔可以刪除')
    await expect(renamePaymentMethod('pm-cash', '錢')).rejects.toThrow('唔可以改名')
    const id = await addPaymentMethod('AlipayHK')
    await renamePaymentMethod(id, '支付寶')
    expect((await db.paymentMethods.get(id))?.name).toBe('支付寶')
    await deletePaymentMethod(id)
    expect((await db.paymentMethods.get(id))?.deletedAt).toBeTypeOf('number')
  })
})

describe('history queries', () => {
  it('reads records in a date range, without deleted ones', async () => {
    const a = await saveMeal(lunch, { amount: 5200, categoryId: DEFAULT_FOOD_CATEGORY_ID })
    await saveMeal({ ...lunch, date: '2026-12-01' }, null)
    const gone = await saveMeal({ ...lunch, date: '2026-12-11' }, null)
    await deleteMeal(gone, true)
    await saveTransaction({ type: 'income', date: '2026-11-30', amount: 100, categoryId: 'cat-inc-other' })

    const dec = await recordsBetween('2026-12-01', '2026-12-31')
    expect(dec.meals.map((m) => m.date).sort()).toEqual(['2026-12-01', '2026-12-12'])
    expect(dec.meals.find((m) => m.id === a)?.expenseHKD).toBe(5200)
    expect(dec.txs).toHaveLength(1)

    const everything = await recordsBetween()
    expect(everything.meals).toHaveLength(2)
    expect(everything.txs).toHaveLength(2)

    // 範圍調轉咗都得
    expect((await recordsBetween('2026-12-31', '2026-12-01')).meals).toHaveLength(2)
  })

  it('marks which days have meals or transactions', async () => {
    await saveMeal(lunch, null)
    await saveTransaction({ type: 'expense', date: '2026-12-10', amount: 800, categoryId: 'cat-exp-snack' })
    await saveMeal({ ...lunch, date: '2026-12-10' }, null)
    const flags = await dayFlagsBetween('2026-12-01', '2026-12-31')
    expect(flags['2026-12-12']).toEqual({ meal: true, tx: false })
    expect(flags['2026-12-10']).toEqual({ meal: true, tx: true })
    expect(flags['2026-12-11']).toBeUndefined()
  })
})

describe('suggestions', () => {
  it('remembers the latest kcal for each food and recent restaurants', async () => {
    // 只假 Date，等兩餐有唔同嘅儲存時間（IndexedDB 仲要用真嘅計時器）
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(new Date(2026, 11, 12, 12, 0))
      await saveMeal(lunch, null)
      vi.setSystemTime(new Date(2026, 11, 12, 19, 0))
      await saveMeal({ ...lunch, restaurant: '壽司店', items: [{ name: '餐蛋麵', kcal: 600 }, { name: '凍檸茶' }] }, null)
    } finally {
      vi.useRealTimers()
    }
    const s = await foodSuggestions()
    expect(s.foods.get('餐蛋麵')).toBe(600)
    expect(s.foods.get('凍檸茶')).toBe(100)
    expect(s.restaurants[0]).toBe('壽司店')
  })
})
