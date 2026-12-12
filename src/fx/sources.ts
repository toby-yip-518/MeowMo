/**
 * 匯率來源（只會送出日期同幣種，唔會送出任何記錄）。
 * 回傳嘅 rates：1 單位外幣 = 幾多港幣，key 係大楷幣種代碼。
 */

export interface RateTable {
  /** 匯率嘅日期（來源話嘅日期） */
  date: string
  rates: Record<string, number>
}

const TIMEOUT_MS = 8000

async function getJson(url: string): Promise<unknown> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(url, { signal: controller.signal, cache: 'no-store' })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}

function invert(perHkd: Record<string, unknown>, upper: boolean): Record<string, number> {
  const out: Record<string, number> = { HKD: 1 }
  for (const [code, value] of Object.entries(perHkd)) {
    if (typeof value === 'number' && value > 0) out[upper ? code.toUpperCase() : code] = 1 / value
  }
  return out
}

/** fawazahmed0/currency-api（經 jsDelivr）：200 幾種貨幣 */
export async function fromCurrencyApi(date: string | 'latest'): Promise<RateTable> {
  const data = (await getJson(
    `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${date}/v1/currencies/hkd.min.json`,
  )) as { date?: string; hkd?: Record<string, unknown> }
  if (!data.hkd || !data.date) throw new Error('currency-api: unexpected response')
  return { date: data.date, rates: invert(data.hkd, true) }
}

/** Frankfurter（歐洲央行資料）：大約 30 種貨幣 */
export async function fromFrankfurter(date: string | 'latest'): Promise<RateTable> {
  const data = (await getJson(`https://api.frankfurter.app/${date}?from=HKD`)) as {
    date?: string
    rates?: Record<string, unknown>
  }
  if (!data.rates || !data.date) throw new Error('frankfurter: unexpected response')
  return { date: data.date, rates: invert(data.rates, false) }
}

/** 先試 currency-api，唔得就 Frankfurter */
export async function fetchRates(date: string | 'latest'): Promise<RateTable> {
  try {
    return await fromCurrencyApi(date)
  } catch {
    return fromFrankfurter(date)
  }
}
