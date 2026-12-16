import { describe, expect, test } from 'vitest'
import {
  addDays, dateOf, daysBetween, formatDate, formatDateTime, isLocalDate, isLocalDateTime,
  minutesAwayPerDay, toMinutes,
} from './datetime'

describe('date helpers', () => {
  test('formatDate shows dd.mm.yyyy', () => {
    expect(formatDate('2026-01-18')).toBe('18.01.2026')
  })

  test('dateOf takes the date part of a date-time', () => {
    expect(dateOf('2026-01-18T14:00')).toBe('2026-01-18')
  })

  test('addDays crosses month and year ends', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01')
    expect(addDays('2023-12-31', 1)).toBe('2024-01-01')
    expect(addDays('2026-01-20', 15)).toBe('2026-02-04')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  test('daysBetween counts whole days, 60 from 20.01 to 21.03', () => {
    expect(daysBetween('2026-01-20', '2026-03-21')).toBe(60)
    expect(daysBetween('2026-03-21', '2026-01-20')).toBe(-60)
    expect(daysBetween('2026-01-20', '2026-01-20')).toBe(0)
  })

  test('toMinutes gives the gap between two date-times', () => {
    expect(toMinutes('2026-01-18T14:00') - toMinutes('2026-01-18T08:00')).toBe(360)
    expect(toMinutes('2026-01-19T00:00') - toMinutes('2026-01-18T00:00')).toBe(1440)
  })

  test('isLocalDate and isLocalDateTime accept real dates only', () => {
    expect(isLocalDate('2026-01-18')).toBe(true)
    expect(isLocalDate('2026-02-30')).toBe(false)
    expect(isLocalDate('18.01.2026')).toBe(false)
    expect(isLocalDate('')).toBe(false)
    expect(isLocalDateTime('2026-01-18T14:00')).toBe(true)
    expect(isLocalDateTime('2026-01-18T24:00')).toBe(false)
    expect(isLocalDateTime('2026-01-18')).toBe(false)
  })

  test('a bad date makes the helpers throw instead of giving NaN', () => {
    expect(() => toMinutes('nonsense')).toThrow(/date-time/i)
    expect(() => addDays('2026-13-01', 1)).toThrow(/date/i)
  })
})

describe('formatDateTime', () => {
  test('shows dd.mm.yyyy hh:mm', () => {
    expect(formatDateTime('2026-01-18T14:00')).toBe('18.01.2026 14:00')
  })
  test('shows an unfinished value as it is instead of failing', () => {
    expect(formatDateTime('')).toBe('')
    expect(formatDateTime('nonsense')).toBe('nonsense')
  })
})

describe('minutesAwayPerDay', () => {
  test('splits a three-day tour at midnight', () => {
    expect(minutesAwayPerDay('2026-01-18T14:00', '2026-01-20T10:00')).toEqual([
      { date: '2026-01-18', minutes: 600 },
      { date: '2026-01-19', minutes: 1440 },
      { date: '2026-01-20', minutes: 600 },
    ])
  })

  test('leaves out a day with 0 minutes (arrival exactly at midnight)', () => {
    expect(minutesAwayPerDay('2026-01-20T08:00', '2026-01-21T00:00')).toEqual([
      { date: '2026-01-20', minutes: 960 },
    ])
  })

  test('same-day trip is one entry', () => {
    expect(minutesAwayPerDay('2026-02-02T09:00', '2026-02-02T13:00')).toEqual([
      { date: '2026-02-02', minutes: 240 },
    ])
  })

  test('end not after start gives nothing', () => {
    expect(minutesAwayPerDay('2026-02-02T09:00', '2026-02-02T09:00')).toEqual([])
    expect(minutesAwayPerDay('2026-02-02T09:00', '2026-02-01T09:00')).toEqual([])
  })

  test('crosses a year end', () => {
    expect(minutesAwayPerDay('2023-12-31T08:00', '2024-01-01T20:00')).toEqual([
      { date: '2023-12-31', minutes: 960 },
      { date: '2024-01-01', minutes: 1200 },
    ])
  })
})
