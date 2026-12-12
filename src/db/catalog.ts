import { newId } from '@/domain/ids'
import type { Category, PaymentMethod, TxType } from '@/domain/types'
import { alive, db, now } from './db'

export const MAX_NAME_LENGTH = 10

function cleanName(name: string): string {
  const n = name.trim()
  if (!n) throw new Error('請填名')
  if (n.length > MAX_NAME_LENGTH) throw new Error(`名唔可以多過 ${MAX_NAME_LENGTH} 個字`)
  return n
}

// ---------- 類別 ----------

async function activeCategories(type: TxType): Promise<Category[]> {
  const rows = await db.categories.where('type').equals(type).toArray()
  return rows.filter((c) => alive(c)).sort((a, b) => a.order - b.order)
}

export async function addCategory(type: TxType, name: string, foodRelated: boolean, icon = ''): Promise<string> {
  const clean = cleanName(name)
  return db.transaction('rw', db.categories, async () => {
    const list = await activeCategories(type)
    if (list.some((c) => c.name === clean)) throw new Error(`已經有「${clean}」呢個類別`)
    const t = now()
    const cat: Category = {
      id: newId(),
      type,
      name: clean,
      icon,
      order: list.reduce((max, c) => Math.max(max, c.order), -1) + 1,
      foodRelated: type === 'expense' && foodRelated,
      builtIn: false,
      createdAt: t,
      updatedAt: t,
    }
    await db.categories.add(cat)
    return cat.id
  })
}

export async function updateCategory(
  id: string,
  changes: { name?: string; foodRelated?: boolean; icon?: string },
): Promise<void> {
  await db.transaction('rw', db.categories, async () => {
    const cat = await db.categories.get(id)
    if (!alive(cat)) throw new Error('搵唔到呢個類別')
    const name = changes.name === undefined ? cat.name : cleanName(changes.name)
    if (name !== cat.name) {
      const list = await activeCategories(cat.type)
      if (list.some((c) => c.id !== id && c.name === name)) throw new Error(`已經有「${name}」呢個類別`)
    }
    await db.categories.put({
      ...cat,
      name,
      foodRelated: cat.type === 'expense' && (changes.foodRelated ?? cat.foodRelated),
      icon: changes.icon ?? cat.icon,
      updatedAt: now(),
    })
  })
}

/** 已經記咗嘅收支會保留類別名（只係加刪除標記） */
export async function deleteCategory(id: string): Promise<void> {
  const cat = await db.categories.get(id)
  if (!alive(cat)) return
  const t = now()
  await db.categories.put({ ...cat, deletedAt: t, updatedAt: t })
}

/** direction：-1 向上，1 向下 */
export async function moveCategory(id: string, direction: -1 | 1): Promise<void> {
  await db.transaction('rw', db.categories, async () => {
    const cat = await db.categories.get(id)
    if (!alive(cat)) return
    const list = await activeCategories(cat.type)
    await swapOrder(list, id, direction, (rows) => db.categories.bulkPut(rows))
  })
}

// ---------- 付款方式 ----------

async function activePaymentMethods(): Promise<PaymentMethod[]> {
  const rows = await db.paymentMethods.toArray()
  return rows.filter((p) => alive(p)).sort((a, b) => a.order - b.order)
}

export async function addPaymentMethod(name: string): Promise<string> {
  const clean = cleanName(name)
  return db.transaction('rw', db.paymentMethods, async () => {
    const list = await activePaymentMethods()
    if (list.some((p) => p.name === clean)) throw new Error(`已經有「${clean}」`)
    const t = now()
    const pm: PaymentMethod = {
      id: newId(),
      name: clean,
      order: list.reduce((max, p) => Math.max(max, p.order), -1) + 1,
      builtIn: false,
      createdAt: t,
      updatedAt: t,
    }
    await db.paymentMethods.add(pm)
    return pm.id
  })
}

export async function renamePaymentMethod(id: string, name: string): Promise<void> {
  const clean = cleanName(name)
  await db.transaction('rw', db.paymentMethods, async () => {
    const pm = await db.paymentMethods.get(id)
    if (!alive(pm)) throw new Error('搵唔到呢個付款方式')
    if (pm.builtIn) throw new Error('預設付款方式唔可以改名')
    const list = await activePaymentMethods()
    if (list.some((p) => p.id !== id && p.name === clean)) throw new Error(`已經有「${clean}」`)
    await db.paymentMethods.put({ ...pm, name: clean, updatedAt: now() })
  })
}

export async function deletePaymentMethod(id: string): Promise<void> {
  const pm = await db.paymentMethods.get(id)
  if (!alive(pm)) return
  if (pm.builtIn) throw new Error('預設付款方式唔可以刪除')
  const t = now()
  await db.paymentMethods.put({ ...pm, deletedAt: t, updatedAt: t })
}

export async function movePaymentMethod(id: string, direction: -1 | 1): Promise<void> {
  await db.transaction('rw', db.paymentMethods, async () => {
    const list = await activePaymentMethods()
    await swapOrder(list, id, direction, (rows) => db.paymentMethods.bulkPut(rows))
  })
}

// ---------- 共用 ----------

async function swapOrder<T extends { id: string; order: number; updatedAt: number }>(
  list: T[],
  id: string,
  direction: -1 | 1,
  save: (rows: T[]) => Promise<unknown>,
): Promise<void> {
  const i = list.findIndex((x) => x.id === id)
  const j = i + direction
  const a = list[i]
  const b = list[j]
  if (!a || !b) return
  const t = now()
  // 重新編號，避免兩個 order 一樣
  const reordered = [...list]
  reordered[i] = b
  reordered[j] = a
  await save(reordered.map((row, index) => (row.order === index ? row : { ...row, order: index, updatedAt: t })))
}
