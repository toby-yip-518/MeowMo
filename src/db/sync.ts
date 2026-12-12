import type { Table } from 'dexie'
import type { Category, Meal, PaymentMethod, RecurringRule, Syncable, Transaction } from '@/domain/types'
import { SyncError, decryptJson, encryptJson } from '@/sync/crypto'
import { isSyncable, planMerge, type MergeCount } from '@/sync/merge'
import { db, now } from './db'
import { getSetting, setSetting } from './queries'
import { runRecurring } from './recurring'

/** 會同步嘅表（匯率快取同設定只存本機） */
export const SYNC_TABLES = ['meals', 'transactions', 'categories', 'paymentMethods', 'recurringRules'] as const
export type SyncTable = (typeof SYNC_TABLES)[number]

export interface SyncPayload {
  app: 'meowmo'
  schema: 1
  exportedAt: number
  tables: {
    meals: Meal[]
    transactions: Transaction[]
    categories: Category[]
    paymentMethods: PaymentMethod[]
    recurringRules: RecurringRule[]
  }
}

export async function buildPayload(): Promise<SyncPayload> {
  const [meals, transactions, categories, paymentMethods, recurringRules] = await Promise.all([
    db.meals.toArray(),
    db.transactions.toArray(),
    db.categories.toArray(),
    db.paymentMethods.toArray(),
    db.recurringRules.toArray(),
  ])
  return {
    app: 'meowmo',
    schema: 1,
    exportedAt: now(),
    tables: { meals, transactions, categories, paymentMethods, recurringRules },
  }
}

const pad = (n: number) => String(n).padStart(2, '0')

/** "meowmo-20261212-1830.meowmo.txt"（.txt 方便 Android 分享） */
export function syncFileName(at = new Date()): string {
  return `meowmo-${at.getFullYear()}${pad(at.getMonth() + 1)}${pad(at.getDate())}-${pad(at.getHours())}${pad(at.getMinutes())}.meowmo.txt`
}

/** 整加密同步檔內容 */
export async function exportEncrypted(password: string): Promise<string> {
  return encryptJson(await buildPayload(), password)
}

export async function markExported(): Promise<void> {
  await setSetting('lastExportAt', now())
}

export interface ImportResult extends MergeCount {
  exportedAt: number
}

function validatePayload(value: unknown): SyncPayload {
  const p = value as Partial<SyncPayload>
  if (!p || p.app !== 'meowmo' || typeof p.tables !== 'object' || p.tables === null) {
    throw new SyncError('同步檔內容唔啱')
  }
  for (const table of SYNC_TABLES) {
    const rows = (p.tables as Record<string, unknown>)[table]
    if (rows === undefined) (p.tables as Record<string, unknown>)[table] = []
    else if (!Array.isArray(rows) || !rows.every(isSyncable)) throw new SyncError('同步檔內容唔啱')
  }
  return p as SyncPayload
}

/** 合併一份 payload 入本機資料庫 */
export async function mergePayload(value: unknown): Promise<ImportResult> {
  const payload = validatePayload(value)
  const total: ImportResult = { added: 0, updated: 0, deleted: 0, exportedAt: payload.exportedAt }
  await db.transaction('rw', SYNC_TABLES.map((t) => db[t]), async () => {
    for (const name of SYNC_TABLES) {
      const table = db[name] as unknown as Table<Syncable, string>
      const incoming = payload.tables[name] as Syncable[]
      const local = new Map((await table.bulkGet(incoming.map((r) => r.id))).filter((r): r is Syncable => r !== undefined).map((r) => [r.id, r]))
      const plan = planMerge(local, incoming)
      if (plan.put.length) await table.bulkPut(plan.put)
      total.added += plan.added
      total.updated += plan.updated
      total.deleted += plan.deleted
    }
  })
  await setSetting('lastImportAt', now())
  // 另一部機可能加咗定期項目：補返數
  await runRecurring()
  return total
}

export async function importEncrypted(text: string, password: string): Promise<ImportResult> {
  return mergePayload(await decryptJson(text, password))
}

// ---------- 記住密碼（只存喺呢部機） ----------

const PASSWORD_KEY = 'syncPassword'

export async function getRememberedPassword(): Promise<string | undefined> {
  return getSetting<string>(PASSWORD_KEY)
}

export async function rememberPassword(password: string | undefined): Promise<void> {
  if (password) await setSetting(PASSWORD_KEY, password)
  else await db.settings.delete(PASSWORD_KEY)
}

