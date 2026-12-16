import { describe, expect, test } from 'vitest'
import { hotelLines } from './hotel'
import { makeClaim, test1Claim } from './fixtures'
import { RATE_SCHEDULES } from './rates'
import { DEFAULT_SETTINGS, type Settings } from './settings'
import type { Claim, HotelStay } from './types'

const stay = (o: Partial<HotelStay> = {}): HotelStay => ({
  id: 's1', checkIn: '2026-01-18', checkOut: '2026-01-20', amountPaid: 240000,
  hotelName: 'Hotel Test', city: 'Bengaluru', billAttached: false, ...o,
})
const claimWith = (level: number, s: Partial<HotelStay> = {}, other: Partial<Claim['other']> = {}): Claim =>
  makeClaim({ officer: { payLevel: level }, hotelStays: [stay(s)], other })
const allowed = (c: Claim, settings: Settings = DEFAULT_SETTINGS) => hotelLines(c, settings)[0].allowed
const withX = (x: Partial<Settings['xClass']>): Settings => ({ ...DEFAULT_SETTINGS, xClass: { ...DEFAULT_SETTINGS.xClass, ...x } })

describe('hotel (OM para 2 E(i), E(ii))', () => {
  test('spec test 1: Level 7, Rs 1200 a night for 2 nights is capped at 937.50 × 2 = 1875', () => {
    const [line] = hotelLines(test1Claim(), DEFAULT_SETTINGS)
    expect(line.allowed).toBe(187500)
    expect(line.claimed).toBe(240000)
    expect(line.ruleId).toBe('HOTEL_LIMIT')
    expect(line.reason).toBe('2 nights × limit Rs 937.50 = Rs 1,875.00; paid Rs 2,400.00 → Rs 1,875.00 (Level 8 and below may self-certify)')
  })

  test('the amount paid is allowed in full when it is below the limit', () => {
    expect(allowed(claimWith(7, { amountPaid: 150000 }))).toBe(150000)
  })

  test('Level 9 and above with no bill attached gets nothing', () => {
    const [line] = hotelLines(claimWith(10, { billAttached: false }), DEFAULT_SETTINGS)
    expect(line.allowed).toBe(0)
    expect(line.ruleId).toBe('HOTEL_BILL_L9')
    expect(line.claimed).toBe(240000)
    expect(line.reason).toMatch(/Level 9 and above.*bill/i)
  })

  test('Level 10 with a bill is capped at 2812.50 × 2 nights', () => {
    expect(allowed(claimWith(10, { billAttached: true, amountPaid: 600000 }))).toBe(562500)
  })

  test('Level 8 is the last level that may self-certify, Level 9 the first that needs a bill', () => {
    expect(allowed(claimWith(8, { billAttached: false }))).toBe(187500)
    expect(allowed(claimWith(9, { billAttached: false }))).toBe(0)
  })

  test('each night uses the rate in force that night (31.12.2023 then 01.01.2024)', () => {
    const [line] = hotelLines(claimWith(7, { checkIn: '2023-12-31', checkOut: '2024-01-02', amountPaid: 500000 }), DEFAULT_SETTINGS)
    expect(line.allowed).toBe(75000 + 93750)
    expect(line.reason).toMatch(/2 nights.*Rs 750\.00 \+ Rs 937\.50 = Rs 1,687\.50/)
  })

  test('a one-night stay and a stay with check-out the same day (0 nights) behave', () => {
    expect(allowed(claimWith(7, { checkIn: '2026-01-18', checkOut: '2026-01-19' }))).toBe(93750)
    expect(allowed(claimWith(7, { checkIn: '2026-01-18', checkOut: '2026-01-18' }))).toBe(0)
  })

  test('every stay gets its own line', () => {
    const c = makeClaim({ hotelStays: [stay({ id: 'a' }), stay({ id: 'b', checkIn: '2026-01-25', checkOut: '2026-01-26', amountPaid: 50000 })] })
    const lines = hotelLines(c, DEFAULT_SETTINGS)
    expect(lines.map((l) => l.id)).toEqual(['hotel:a', 'hotel:b'])
    expect(lines.map((l) => l.allowed)).toEqual([187500, 50000])
  })
})

describe('X-class city (TO CONFIRM)', () => {
  const mumbai = (o: Partial<HotelStay> = {}) => claimWith(7, { city: 'Mumbai', billAttached: true, amountPaid: 300000, ...o })

  test('Level 7, X-class city, bill attached: Rs 1000 × 2 with no 25% rise', () => {
    const [line] = hotelLines(mumbai(), DEFAULT_SETTINGS)
    expect(line.allowed).toBe(200000)
    expect(line.ruleId).toBe('HOTEL_XCITY')
    expect(line.reason).toMatch(/X-class/)
  })

  test('with the 25% rise switched on the limit is 1250 × 2', () => {
    expect(allowed(mumbai(), withX({ applyMultiplier: true }))).toBe(250000)
  })

  test('without a bill the normal limit applies', () => {
    expect(allowed(mumbai({ billAttached: false }))).toBe(187500)
  })

  test('switched off, the normal limit applies', () => {
    expect(allowed(mumbai(), withX({ enabled: false }))).toBe(187500)
  })

  test('Level 9 and above are not covered by the X-class rule', () => {
    expect(allowed(claimWith(10, { city: 'Mumbai', billAttached: true, amountPaid: 600000 }))).toBe(562500)
  })

  test('a city that is not in the list is not X-class', () => {
    expect(allowed(mumbai({ city: 'Kochi' }))).toBe(187500)
  })

  test('the higher of the normal and X-class limit is used (a later DA rise must not lower it)', () => {
    const future = [{ ...RATE_SCHEDULES[0], multipliers: [...RATE_SCHEDULES[0].multipliers, { from: '2027-01-01', factor: 1.5, note: 'test' }] }]
    const c = mumbai({ checkIn: '2027-02-01', checkOut: '2027-02-03', amountPaid: 400000 })
    const [normal] = hotelLines(c, DEFAULT_SETTINGS, future)
    expect(normal.allowed).toBe(225000)
    expect(normal.ruleId).toBe('HOTEL_LIMIT')
    const [x] = hotelLines(c, withX({ applyMultiplier: true }), future)
    expect(x.allowed).toBe(300000)
    expect(x.ruleId).toBe('HOTEL_XCITY')
  })
})

describe('free meals and stay', () => {
  test('hotel is 0 under FREE_BOARD', () => {
    const [line] = hotelLines(claimWith(7, {}, { freeMealsAndStay: true }), DEFAULT_SETTINGS)
    expect(line.allowed).toBe(0)
    expect(line.ruleId).toBe('FREE_BOARD')
    expect(line.claimed).toBe(240000)
  })

  test('free stay beats the missing-bill rule and GST is not paid either', () => {
    const [line] = hotelLines(claimWith(10, { billAttached: false, gstPaid: 50000 }, { freeMealsAndStay: true }), DEFAULT_SETTINGS)
    expect(line.allowed).toBe(0)
    expect(line.ruleId).toBe('FREE_BOARD')
  })
})

describe('GST on hotel (TO CONFIRM)', () => {
  const l10 = (o: Partial<HotelStay> = {}) => claimWith(10, { billAttached: true, amountPaid: 600000, gstPaid: 50000, ...o })

  test('with a bill, GST is allowed on top of the ceiling', () => {
    const [line] = hotelLines(l10(), DEFAULT_SETTINGS)
    expect(line.allowed).toBe(562500 + 50000)
    expect(line.claimed).toBe(650000)
    expect(line.reason).toMatch(/\+ GST Rs 500\.00/)
  })

  test('with the setting off, GST is not allowed', () => {
    expect(allowed(l10(), { ...DEFAULT_SETTINGS, hotelGstOnTop: false })).toBe(562500)
  })

  test('a self-certified claim (no bill) gets no GST', () => {
    const [line] = hotelLines(claimWith(7, { billAttached: false, amountPaid: 150000, gstPaid: 100000 }), DEFAULT_SETTINGS)
    expect(line.allowed).toBe(150000)
    expect(line.reason).toMatch(/GST.*bill/i)
  })
})
