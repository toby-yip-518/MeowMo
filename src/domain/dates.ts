/**
 * 日期一律用本地日期字串 YYYY-MM-DD，唔帶時區。
 * 一星期由星期一開始。
 */

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'] as const

const pad = (n: number) => String(n).padStart(2, '0')

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function parseISODate(s: string): Date {
  const [y = 1970, m = 1, d = 1] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function isISODate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  return toISODate(parseISODate(s)) === s
}

export function todayISO(now: Date = new Date()): string {
  return toISODate(now)
}

export function addDays(s: string, n: number): string {
  const d = parseISODate(s)
  d.setDate(d.getDate() + n)
  return toISODate(d)
}

/** 「日」至「六」 */
export function weekdayLabel(s: string): string {
  return WEEKDAYS[parseISODate(s).getDay()] ?? ''
}

/** "12月12日 週六" */
export function formatDateLabel(s: string): string {
  const d = parseISODate(s)
  return `${d.getMonth() + 1}月${d.getDate()}日 週${weekdayLabel(s)}`
}

/** "12月" */
export function monthLabel(s: string): string {
  return `${parseISODate(s).getMonth() + 1}月`
}

/** 包含呢日嘅月份第一日同最後一日 */
export function monthRange(s: string): { start: string; end: string } {
  const d = parseISODate(s)
  const start = new Date(d.getFullYear(), d.getMonth(), 1)
  const end = new Date(d.getFullYear(), d.getMonth() + 1, 0)
  return { start: toISODate(start), end: toISODate(end) }
}

/** 包含呢日嗰個星期（星期一至星期日）嘅七日 */
export function weekDates(s: string): string[] {
  const offset = (parseISODate(s).getDay() + 6) % 7 // 星期一 = 0
  const monday = addDays(s, -offset)
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}

/** 星期一至日嘅短標籤 */
export const WEEK_LABELS = ['一', '二', '三', '四', '五', '六', '日'] as const
