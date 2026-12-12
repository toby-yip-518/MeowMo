import { DEFAULT_CATEGORIES, DEFAULT_PAYMENT_METHODS } from '@/domain/defaults'
import { db } from './db'

/**
 * 加入未有嘅預設類別同付款方式。
 * 已經存在（包括已刪除）嘅唔會再加，所以刪咗嘅預設類別唔會返嚟。
 */
export async function ensureSeed(): Promise<void> {
  await db.transaction('rw', db.categories, db.paymentMethods, async () => {
    const cats = await db.categories.bulkGet(DEFAULT_CATEGORIES.map((c) => c.id))
    const missingCats = DEFAULT_CATEGORIES.filter((_, i) => cats[i] === undefined)
    if (missingCats.length) await db.categories.bulkAdd(missingCats)

    const pms = await db.paymentMethods.bulkGet(DEFAULT_PAYMENT_METHODS.map((p) => p.id))
    const missingPms = DEFAULT_PAYMENT_METHODS.filter((_, i) => pms[i] === undefined)
    if (missingPms.length) await db.paymentMethods.bulkAdd(missingPms)
  })
}
