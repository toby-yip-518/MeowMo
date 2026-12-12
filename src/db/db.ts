import Dexie, { type EntityTable } from 'dexie'
import type {
  Category,
  Meal,
  PaymentMethod,
  RecurringRule,
  SettingRow,
  Transaction,
} from '@/domain/types'

/**
 * 本機資料庫（瀏覽器 IndexedDB）。
 * 改 schema 時加一個新 version，唔好改舊嘅。
 */
export class MeowMoDB extends Dexie {
  meals!: EntityTable<Meal, 'id'>
  transactions!: EntityTable<Transaction, 'id'>
  categories!: EntityTable<Category, 'id'>
  paymentMethods!: EntityTable<PaymentMethod, 'id'>
  recurringRules!: EntityTable<RecurringRule, 'id'>
  /** 只存本機、唔同步 */
  settings!: EntityTable<SettingRow, 'key'>

  constructor(name = 'meowmo') {
    super(name)
    this.version(1).stores({
      meals: 'id, date, updatedAt',
      transactions: 'id, date, type, categoryId, linkedMealId, recurringRuleId, updatedAt',
      categories: 'id, type, order',
      paymentMethods: 'id, order',
      recurringRules: 'id, updatedAt',
      settings: 'key',
    })
  }
}

export const db = new MeowMoDB()

export const now = () => Date.now()

/** 未刪除 */
export const alive = <T extends { deletedAt?: number }>(row: T | undefined): row is T =>
  row !== undefined && row.deletedAt === undefined
