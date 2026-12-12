/**
 * 金額一律用「分」做整數儲存，避免小數誤差。
 */

const MAX_CENTS = 99_999_999_99 // $9,999,999,999.99

/**
 * 將用戶輸入（例如 "52"、"52.5"、"1,234.56"、"$8"）轉成「分」。
 * 格式唔啱、負數或者太大就回傳 null。
 */
export function parseAmount(input: string): number | null {
  const s = input.replace(/[\s,$]/g, '')
  if (!/^\d+(\.\d{0,2})?$/.test(s) && !/^\.\d{1,2}$/.test(s)) return null
  const [whole = '', frac = ''] = s.split('.')
  const cents = Number(whole || '0') * 100 + Number((frac + '00').slice(0, 2))
  if (!Number.isSafeInteger(cents) || cents > MAX_CENTS) return null
  return cents
}

/** 分 → "$1,234.50"；sign 為 true 時正數前面加 "+"，負數一律用 "−" */
export function formatMoney(cents: number, opts: { sign?: boolean } = {}): string {
  const abs = Math.abs(Math.round(cents))
  const whole = Math.floor(abs / 100)
  const frac = String(abs % 100).padStart(2, '0')
  const body = `$${whole.toLocaleString('en-US')}.${frac}`
  if (cents < 0) return `−${body}`
  return opts.sign ? `+${body}` : body
}

/** 分 → 編輯欄用嘅文字，例如 5250 → "52.50"，5200 → "52" */
export function centsToInput(cents: number): string {
  const whole = Math.floor(cents / 100)
  const frac = cents % 100
  return frac === 0 ? String(whole) : `${whole}.${String(frac).padStart(2, '0')}`
}
