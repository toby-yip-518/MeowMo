/** 常用幣種（第一個係港幣） */
export const CURRENCIES: { code: string; name: string }[] = [
  { code: 'HKD', name: '港幣' },
  { code: 'CNY', name: '人民幣' },
  { code: 'MOP', name: '澳門幣' },
  { code: 'TWD', name: '新台幣' },
  { code: 'JPY', name: '日圓' },
  { code: 'KRW', name: '韓圜' },
  { code: 'THB', name: '泰銖' },
  { code: 'SGD', name: '新加坡元' },
  { code: 'MYR', name: '馬來西亞令吉' },
  { code: 'VND', name: '越南盾' },
  { code: 'PHP', name: '菲律賓披索' },
  { code: 'IDR', name: '印尼盾' },
  { code: 'INR', name: '印度盧比' },
  { code: 'USD', name: '美元' },
  { code: 'EUR', name: '歐元' },
  { code: 'GBP', name: '英鎊' },
  { code: 'CHF', name: '瑞士法郎' },
  { code: 'AUD', name: '澳元' },
  { code: 'NZD', name: '紐西蘭元' },
  { code: 'CAD', name: '加拿大元' },
]

export const BASE_CURRENCY = 'HKD'

export function currencyName(code: string): string {
  return CURRENCIES.find((c) => c.code === code)?.name ?? code
}

/** 外幣金額（以 1/100 做單位）× 匯率（1 外幣 = rate 港幣）→ 港幣（分） */
export function toHKD(amount: number, rate: number): number {
  return Math.round(amount * rate)
}

/** 匯率輸入：正數，最多 8 位小數；唔啱就 null */
export function parseRate(input: string): number | null {
  const s = input.trim().replace(/,/g, '')
  if (!/^\d+(\.\d{1,8})?$/.test(s) && !/^\.\d{1,8}$/.test(s)) return null
  const n = Number(s)
  return n > 0 && Number.isFinite(n) ? n : null
}

/** 匯率顯示：細過 1 就多啲位小數 */
export function formatRate(rate: number): string {
  return rate >= 1 ? String(Number(rate.toFixed(4))) : String(Number(rate.toPrecision(4)))
}

/** "JPY 2,500"、"USD 12.50" */
export function formatForeign(amount: number, currency: string): string {
  const whole = Math.floor(Math.abs(amount) / 100)
  const frac = Math.abs(amount) % 100
  const body = whole.toLocaleString('en-US') + (frac ? `.${String(frac).padStart(2, '0')}` : '')
  return `${currency} ${amount < 0 ? '−' : ''}${body}`
}
