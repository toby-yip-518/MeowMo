/**
 * 首頁隻貓：兩隻輪流當值，表情跟今日記錄變。
 */

export type CatId = 'tabby' | 'cow'
export type CatMood = 'happy' | 'eat' | 'sleep'

export const CAT_NAMES: Record<CatId, string> = { tabby: '橘仔', cow: '乳牛' }
export const MOOD_LABELS: Record<CatMood, string> = { happy: '開心', eat: '食緊嘢', sleep: '瞓緊覺' }

/**
 * 單數日（1、3、5…號）係橘仔，雙數日係乳牛。
 * 31 號同下個月 1 號都係單數日，所以嗰兩日都係橘仔。
 */
export function catOfDay(isoDate: string): CatId {
  const day = Number(isoDate.slice(8, 10))
  return day % 2 === 1 ? 'tabby' : 'cow'
}

/** 今日有記餐 → 食嘢；有其他記錄 → 開心；乜都冇 → 瞓覺 */
export function moodOf(mealsToday: number, transactionsToday: number): CatMood {
  if (mealsToday > 0) return 'eat'
  if (transactionsToday > 0) return 'happy'
  return 'sleep'
}
