import { addDays, monthRange, parseISODate, toISODate } from './dates'

export interface CalendarCell {
  date: string
  day: number
  /** 係咪屬於顯示緊嗰個月（頭尾補足嘅日子係 false） */
  inMonth: boolean
}

/** "2026年12月" */
export function monthTitle(date: string): string {
  const d = parseISODate(date)
  return `${d.getFullYear()}年${d.getMonth() + 1}月`
}

export function sameMonth(a: string, b: string): boolean {
  return a.slice(0, 7) === b.slice(0, 7)
}

/** 轉去前後幾個月，盡量保持同一日；目標月份冇咁多日就用月尾 */
export function shiftMonth(date: string, months: number): string {
  const d = parseISODate(date)
  const target = new Date(d.getFullYear(), d.getMonth() + months, 1)
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
  target.setDate(Math.min(d.getDate(), lastDay))
  return toISODate(target)
}

/** 月曆格（星期一開始），頭尾補足一個星期 */
export function monthCells(date: string): CalendarCell[] {
  const { start, end } = monthRange(date)
  const lead = (parseISODate(start).getDay() + 6) % 7
  const trail = 6 - ((parseISODate(end).getDay() + 6) % 7)
  const month = date.slice(0, 7)
  const cells: CalendarCell[] = []
  for (let cur = addDays(start, -lead), last = addDays(end, trail); cur <= last; cur = addDays(cur, 1)) {
    cells.push({ date: cur, day: Number(cur.slice(8, 10)), inMonth: cur.slice(0, 7) === month })
  }
  return cells
}
