import { describe, expect, test } from 'vitest'
import { blockLabel, blockOf } from './block'
import { daOn, ltcEntitlement } from './ltcRates'

describe('LTC blocks', () => {
  test('four-year blocks from 2014, with two halves', () => {
    expect(blockOf('2026-03-01')).toEqual({ start: 2026, end: 2029, half: 1 })
    expect(blockOf('2027-12-31')).toEqual({ start: 2026, end: 2029, half: 1 })
    expect(blockOf('2028-01-01')).toEqual({ start: 2026, end: 2029, half: 2 })
    expect(blockOf('2029-12-31')).toEqual({ start: 2026, end: 2029, half: 2 })
    expect(blockOf('2030-01-01')).toEqual({ start: 2030, end: 2033, half: 1 })
    expect(blockOf('2014-01-01')).toEqual({ start: 2014, end: 2017, half: 1 })
    expect(blockLabel(blockOf('2026-05-02'))).toBe('2026–2029')
  })
  test('before 2014 there is no block', () => {
    expect(() => blockOf('2013-12-31')).toThrow(RangeError)
  })
})

describe('LTC class and DA tables', () => {
  test('Levels 6 to 8 may not fly on LTC; 9 to 13 economy; 14 and above business', () => {
    expect(ltcEntitlement(7, '2026-05-01')).toEqual({ airMax: null, trainMax: '2AC', premiumTrainMax: '2AC' })
    expect(ltcEntitlement(9, '2026-05-01').airMax).toBe('economy')
    expect(ltcEntitlement(13, '2026-05-01').trainMax).toBe('1AC')
    expect(ltcEntitlement(14, '2026-05-01').airMax).toBe('business')
    expect(ltcEntitlement(4, '2026-05-01')).toEqual({ airMax: null, trainMax: 'FC', premiumTrainMax: 'CC' })
    expect(() => ltcEntitlement(19, '2026-05-01')).toThrow(RangeError)
  })
  test('DA on a date, and whether the table may be out of date', () => {
    expect(daOn('2025-08-01')).toEqual({ pct: 58, from: '2025-07-01', stale: false })
    expect(daOn('2025-12-31').stale).toBe(false)
    expect(daOn('2026-03-01').stale).toBe(true)
    expect(daOn('2024-06-30').pct).toBe(50)
    expect(daOn('2024-06-30').stale).toBe(false)
  })
})
