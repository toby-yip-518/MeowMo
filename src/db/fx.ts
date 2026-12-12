import { todayISO } from '@/domain/dates'
import { BASE_CURRENCY, toHKD } from '@/domain/currency'
import type { FxStatus } from '@/domain/types'
import { fetchRates, type RateTable } from '@/fx/sources'
import { alive, db, now } from './db'
import { getSetting, setSetting } from './queries'

/**
 * 匯率：快取喺本機設定（唔同步），key 係 "fx:YYYY-MM-DD"。
 * 自動更新可以喺設定熄咗；熄咗之後完全唔會上網。
 */

const AUTO_KEY = 'fxAuto'
const LATEST_KEY = 'fxLatestDate'

interface CachedRates {
  date: string
  rates: Record<string, number>
  fetchedAt: number
}

export async function isFxAuto(): Promise<boolean> {
  return (await getSetting<boolean>(AUTO_KEY)) !== false
}

export async function setFxAuto(on: boolean): Promise<void> {
  await setSetting(AUTO_KEY, on)
}

function online(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false
}

async function cached(date: string): Promise<CachedRates | undefined> {
  return getSetting<CachedRates>(`fx:${date}`)
}

async function store(date: string, table: RateTable): Promise<CachedRates> {
  const entry: CachedRates = { date, rates: table.rates, fetchedAt: now() }
  await setSetting(`fx:${date}`, entry)
  const latest = await getSetting<string>(LATEST_KEY)
  if (!latest || date > latest) await setSetting(LATEST_KEY, date)
  return entry
}

/** 上網攞某日匯率（今日用最新），存入快取；失敗回傳 undefined */
async function download(date: string, today: string): Promise<CachedRates | undefined> {
  if (!online()) return undefined
  try {
    return await store(date, await fetchRates(date >= today ? 'latest' : date))
  } catch {
    return undefined
  }
}

export interface RateLookup {
  rate: number
  status: FxStatus
  /** 匯率來自邊日 */
  rateDate?: string
}

/**
 * 搵某日某幣種嘅匯率：
 * 1. 快取有嗰日 → 確定
 * 2. 可以上網 → 攞嗰日 → 確定
 * 3. 用最近一次存低嘅匯率 → 暫用
 * 都冇就回傳 null（要手動輸入）
 */
export async function lookupRate(currency: string, date: string, today = todayISO()): Promise<RateLookup | null> {
  if (currency === BASE_CURRENCY) return { rate: 1, status: 'none' }
  const day = await cached(date)
  if (day?.rates[currency]) return { rate: day.rates[currency], status: 'final', rateDate: date }
  if (await isFxAuto()) {
    const fresh = await download(date, today)
    if (fresh?.rates[currency]) return { rate: fresh.rates[currency], status: 'final', rateDate: date }
  }
  const latestDate = await getSetting<string>(LATEST_KEY)
  const latest = latestDate ? await cached(latestDate) : undefined
  if (latest?.rates[currency]) return { rate: latest.rates[currency], status: 'provisional', rateDate: latestDate }
  return null
}

/** 今日未攞過匯率就攞一次 */
export async function refreshToday(today = todayISO()): Promise<boolean> {
  if (!(await isFxAuto()) || (await cached(today))) return false
  return Boolean(await download(today, today))
}

/** 將「暫用匯率」嘅記錄改成嗰日嘅準確匯率；回傳改咗幾多筆 */
export async function fixProvisional(today = todayISO()): Promise<number> {
  if (!(await isFxAuto())) return 0
  const pending = (await db.transactions.toArray()).filter((tx) => alive(tx) && tx.fxStatus === 'provisional')
  let fixed = 0
  for (const tx of pending) {
    const day = (await cached(tx.date)) ?? (await download(tx.date, today))
    const rate = day?.rates[tx.currency]
    if (!rate) continue
    await db.transactions.put({ ...tx, fxRate: rate, amountHKD: toHKD(tx.amount, rate), fxStatus: 'final', updatedAt: now() })
    fixed += 1
  }
  return fixed
}

let running: Promise<void> | null = null

/** 開 App、返到網絡時：更新今日匯率、修正暫用匯率；任何錯誤都靜靜略過 */
export function runFx(): Promise<void> {
  running ??= (async () => {
    try {
      await refreshToday()
      await fixProvisional()
    } catch {
      // 冇網絡或者來源出錯：下次再試
    } finally {
      running = null
    }
  })()
  return running
}

export async function lastRatesDate(): Promise<string | undefined> {
  return getSetting<string>(LATEST_KEY)
}
