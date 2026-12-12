import type { Syncable } from '@/domain/types'

export interface MergeCount {
  added: number
  updated: number
  deleted: number
}

export interface MergePlan<T extends Syncable> extends MergeCount {
  /** 要寫入本機嘅記錄 */
  put: T[]
}

/**
 * 合併一個表：新嘅（updatedAt 較大）蓋舊嘅；一樣新就保留本機。
 * 刪除標記（deletedAt）照樣同步，咁兩邊刪咗嘅嘢都會一致。
 */
export function planMerge<T extends Syncable>(local: Map<string, T>, incoming: T[]): MergePlan<T> {
  const plan: MergePlan<T> = { put: [], added: 0, updated: 0, deleted: 0 }
  for (const record of incoming) {
    const mine = local.get(record.id)
    if (mine && record.updatedAt <= mine.updatedAt) continue
    plan.put.push(record)
    if (!mine) {
      if (record.deletedAt === undefined) plan.added += 1
    } else if (record.deletedAt !== undefined && mine.deletedAt === undefined) plan.deleted += 1
    else plan.updated += 1
  }
  return plan
}

/** 粗略檢查一筆記錄係咪可以合併 */
export function isSyncable(value: unknown): value is Syncable {
  if (!value || typeof value !== 'object') return false
  const r = value as Record<string, unknown>
  return typeof r.id === 'string' && r.id !== '' && typeof r.updatedAt === 'number' && typeof r.createdAt === 'number'
}
