import type { Meal, MealItem, MealType } from './types'

export const MEAL_TYPES: { value: MealType; label: string; short: string }[] = [
  { value: 'breakfast', label: '早餐', short: '早' },
  { value: 'lunch', label: '午餐', short: '午' },
  { value: 'dinner', label: '晚餐', short: '晚' },
]

export function mealTypeShort(t?: MealType): string {
  return MEAL_TYPES.find((m) => m.value === t)?.short ?? '餐'
}

export function mealTypeLabel(t?: MealType): string {
  return MEAL_TYPES.find((m) => m.value === t)?.label ?? ''
}

/** 早、午、晚、未分類 */
export function mealTypeOrder(t?: MealType): number {
  const i = MEAL_TYPES.findIndex((m) => m.value === t)
  return i === -1 ? MEAL_TYPES.length : i
}

export function mealKcal(meal: { items: MealItem[] }): number {
  return meal.items.reduce((sum, item) => sum + (item.kcal ?? 0), 0)
}

export function mealHasKcal(meal: { items: MealItem[] }): boolean {
  return meal.items.some((item) => item.kcal !== undefined)
}

export function mealTitle(meal: Pick<Meal, 'restaurant' | 'homeCooked'>): string {
  if (meal.homeCooked) return '自己煮'
  return meal.restaurant?.trim() || '未填餐廳'
}

export function mealFoodsText(meal: { items: MealItem[] }): string {
  return meal.items.map((item) => item.name).join('、')
}

export const MAX_KCAL = 99_999

/**
 * 卡路里輸入：空白 → undefined（唔填）；0 至 99999 嘅整數 → 數字；其他 → null（格式錯）
 */
export function parseKcal(input: string): number | undefined | null {
  const s = input.trim().replace(/,/g, '')
  if (s === '') return undefined
  if (!/^\d+$/.test(s)) return null
  const n = Number(s)
  return n <= MAX_KCAL ? n : null
}
