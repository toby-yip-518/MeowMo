import { todayISO } from '@/domain/dates'
import { newId } from '@/domain/ids'
import { dueOccurrences, recurringTxId } from '@/domain/recurring'
import type { Frequency, RecurringRule, Transaction, TxType } from '@/domain/types'
import { alive, db, now } from './db'
import { getSetting, setSetting } from './queries'

export interface RuleInput {
  type: TxType
  name: string
  amount: number
  categoryId: string
  paymentMethodId?: string
  frequency: Frequency
  startDate: string
  endDate?: string
}

/**
 * 新增或者修改定期項目。
 * - 新增時 backfill 為 false：唔補舊數，由今日開始計
 * - 改咗頻率或者開始日期：只影響今日之後，唔會補返舊數
 * - 改金額：只影響之後嘅期數（已入數嘅記錄唔變）
 */
export async function saveRule(
  input: RuleInput,
  opts: { id?: string; today: string; backfill?: boolean },
): Promise<string> {
  const name = input.name.trim()
  if (!name) throw new Error('請填名稱')
  if (input.endDate && input.endDate < input.startDate) throw new Error('結束日期唔可以早過開始日期')

  return db.transaction('rw', db.recurringRules, async () => {
    const t = now()
    const existing = opts.id ? await db.recurringRules.get(opts.id) : undefined
    if (opts.id && !alive(existing)) throw new Error('搵唔到呢個定期項目，可能已經刪咗')

    let activeFrom = existing?.activeFrom
    if (!existing) activeFrom = opts.backfill === false ? opts.today : undefined
    else if (existing.frequency !== input.frequency || existing.startDate !== input.startDate) activeFrom = opts.today

    const rule: RecurringRule = {
      id: existing?.id ?? newId(),
      type: input.type,
      name,
      amount: input.amount,
      currency: 'HKD',
      categoryId: input.categoryId,
      paymentMethodId: input.paymentMethodId,
      frequency: input.frequency,
      startDate: input.startDate,
      endDate: input.endDate,
      paused: existing?.paused ?? false,
      activeFrom,
      createdAt: existing?.createdAt ?? t,
      updatedAt: t,
    }
    await db.recurringRules.put(rule)
    return rule.id
  })
}

/** 暫停；恢復時由今日開始計，唔補暫停期間嘅數 */
export async function setRulePaused(id: string, paused: boolean, today: string): Promise<void> {
  await db.transaction('rw', db.recurringRules, async () => {
    const rule = await db.recurringRules.get(id)
    if (!alive(rule) || rule.paused === paused) return
    await db.recurringRules.put({
      ...rule,
      paused,
      activeFrom: paused ? rule.activeFrom : today,
      updatedAt: now(),
    })
  })
}

/** 刪除定期項目；已經入咗數嘅記錄會保留 */
export async function deleteRule(id: string): Promise<void> {
  const rule = await db.recurringRules.get(id)
  if (!alive(rule)) return
  const t = now()
  await db.recurringRules.put({ ...rule, deletedAt: t, updatedAt: t })
}

/**
 * 補返到今日為止未入數嘅期數，回傳新加入嘅收支 id。
 * 某一期已經有記錄（包括已刪除）就唔會再加。
 * 自動加入嘅記錄 updatedAt 係 0：之後喺任何一部機改過或者刪過，合併時都會贏。
 */
export async function generateDue(today: string): Promise<string[]> {
  return db.transaction('rw', db.recurringRules, db.transactions, async () => {
    const t = now()
    const rules = (await db.recurringRules.toArray()).filter(alive)
    const created: string[] = []
    for (const rule of rules) {
      const occurrences = dueOccurrences(rule, today)
      if (!occurrences.length) continue
      const ids = occurrences.map((o) => recurringTxId(rule.id, o.periodKey))
      const existing = await db.transactions.bulkGet(ids)
      const toAdd: Transaction[] = []
      occurrences.forEach((o, i) => {
        const id = ids[i]
        if (!id || existing[i]) return
        toAdd.push({
          id,
          type: rule.type,
          date: o.date,
          amount: rule.amount,
          currency: rule.currency,
          fxRate: 1,
          fxStatus: 'none',
          amountHKD: rule.amount,
          categoryId: rule.categoryId,
          paymentMethodId: rule.paymentMethodId,
          note: rule.name,
          recurringRuleId: rule.id,
          recurringPeriodKey: o.periodKey,
          createdAt: t,
          updatedAt: 0,
        })
      })
      if (toAdd.length) {
        await db.transactions.bulkAdd(toAdd)
        created.push(...toAdd.map((tx) => tx.id))
      }
    }
    return created
  })
}

// ---------- 首頁「已自動加入」提示（只存本機） ----------

const NOTICE_KEY = 'autoAdded'

export interface AutoAddedNotice {
  ids: string[]
  at: number
}

export async function addAutoAdded(ids: string[]): Promise<void> {
  if (!ids.length) return
  const current = await getSetting<AutoAddedNotice>(NOTICE_KEY)
  await setSetting(NOTICE_KEY, { ids: [...new Set([...(current?.ids ?? []), ...ids])], at: now() })
}

export async function clearAutoAdded(): Promise<void> {
  await db.settings.delete(NOTICE_KEY)
}

/** 提示入面嘅收支（已刪除嘅唔顯示），按日期排 */
export async function autoAddedTxs(): Promise<Transaction[]> {
  const notice = await getSetting<AutoAddedNotice>(NOTICE_KEY)
  if (!notice?.ids.length) return []
  return (await db.transactions.bulkGet(notice.ids)).filter(alive).sort((a, b) => a.date.localeCompare(b.date))
}

/** 所有定期項目：進行中先，暫停嘅排後面 */
export async function listRules(): Promise<RecurringRule[]> {
  return (await db.recurringRules.toArray())
    .filter(alive)
    .sort((a, b) => Number(a.paused) - Number(b.paused) || a.name.localeCompare(b.name, 'zh-HK'))
}

// ---------- 執行 ----------

let running: Promise<number> | null = null

/** 補數並記低提示；同一時間只會行一次 */
export function runRecurring(today: string = todayISO()): Promise<number> {
  running ??= (async () => {
    try {
      const ids = await generateDue(today)
      await addAutoAdded(ids)
      return ids.length
    } finally {
      running = null
    }
  })()
  return running
}
