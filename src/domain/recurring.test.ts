import { describe, expect, it } from 'vitest'
import {
  describeSchedule,
  dueOccurrences,
  nextOccurrence,
  occurrencesBetween,
  recurringTxId,
} from './recurring'
import type { RecurringRule } from './types'

function rule(over: Partial<RecurringRule>): RecurringRule {
  return {
    id: 'r1',
    type: 'expense',
    name: '手機月費',
    amount: 16800,
    currency: 'HKD',
    categoryId: 'cat-exp-phone',
    frequency: 'monthly',
    startDate: '2026-10-05',
    paused: false,
    createdAt: 1,
    updatedAt: 1,
    ...over,
  }
}

const dates = (list: { date: string }[]) => list.map((o) => o.date)

describe('occurrences', () => {
  it('repeats monthly on the same day', () => {
    const occ = occurrencesBetween(rule({}), '2026-10-01', '2027-01-04')
    expect(dates(occ)).toEqual(['2026-10-05', '2026-11-05', '2026-12-05'])
    expect(occ.map((o) => o.periodKey)).toEqual(['2026-10', '2026-11', '2026-12'])
  })

  it('uses the last day when a month is short', () => {
    const occ = occurrencesBetween(rule({ startDate: '2026-01-31' }), '2026-01-01', '2026-05-31')
    expect(dates(occ)).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31'])
    expect(dates(occurrencesBetween(rule({ startDate: '2027-12-30' }), '2028-02-01', '2028-02-29'))).toEqual(['2028-02-29'])
  })

  it('repeats weekly on the same weekday', () => {
    const occ = occurrencesBetween(rule({ frequency: 'weekly', startDate: '2026-12-05' }), '2026-12-10', '2026-12-31')
    expect(dates(occ)).toEqual(['2026-12-12', '2026-12-19', '2026-12-26'])
    expect(occ[0]?.periodKey).toBe('w2026-12-07')
  })

  it('repeats yearly, Feb 29 falls back to Feb 28', () => {
    const occ = occurrencesBetween(rule({ frequency: 'yearly', startDate: '2028-02-29' }), '2028-01-01', '2031-12-31')
    expect(dates(occ)).toEqual(['2028-02-29', '2029-02-28', '2030-02-28', '2031-02-28'])
    expect(occ.map((o) => o.periodKey)).toEqual(['2028', '2029', '2030', '2031'])
  })

  it('never starts before the start date', () => {
    expect(dates(occurrencesBetween(rule({}), '2026-01-01', '2026-10-04'))).toEqual([])
    expect(occurrencesBetween(rule({}), '2026-12-10', '2026-12-01')).toEqual([])
  })
})

describe('due and next', () => {
  it('stops at today and at the end date', () => {
    expect(dates(dueOccurrences(rule({}), '2026-12-12'))).toEqual(['2026-10-05', '2026-11-05', '2026-12-05'])
    expect(dates(dueOccurrences(rule({ endDate: '2026-11-30' }), '2026-12-12'))).toEqual(['2026-10-05', '2026-11-05'])
  })

  it('respects pause, deletion and activeFrom', () => {
    expect(dueOccurrences(rule({ paused: true }), '2026-12-12')).toEqual([])
    expect(dueOccurrences(rule({ deletedAt: 5 }), '2026-12-12')).toEqual([])
    expect(dates(dueOccurrences(rule({ activeFrom: '2026-11-20' }), '2026-12-12'))).toEqual(['2026-12-05'])
  })

  it('finds the next occurrence after today', () => {
    expect(nextOccurrence(rule({}), '2026-12-12')).toBe('2027-01-05')
    expect(nextOccurrence(rule({}), '2026-12-04')).toBe('2026-12-05')
    expect(nextOccurrence(rule({ endDate: '2026-12-31' }), '2026-12-12')).toBeUndefined()
    expect(nextOccurrence(rule({ paused: true }), '2026-12-12')).toBeUndefined()
    expect(nextOccurrence(rule({ startDate: '2027-03-01' }), '2026-12-12')).toBe('2027-03-01')
  })
})

describe('labels and ids', () => {
  it('describes schedules', () => {
    expect(describeSchedule(rule({}))).toBe('每月 5 號')
    expect(describeSchedule(rule({ startDate: '2026-01-31' }))).toBe('每月 31 號（冇呢日就月尾）')
    expect(describeSchedule(rule({ frequency: 'weekly', startDate: '2026-12-12' }))).toBe('每週六')
    expect(describeSchedule(rule({ frequency: 'yearly', startDate: '2026-03-15' }))).toBe('每年 3月15日')
  })

  it('makes stable ids', () => {
    expect(recurringTxId('r1', '2026-12')).toBe('rec:r1:2026-12')
  })
})
