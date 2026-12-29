import { describe, expect, test } from 'vitest'
import { calculateClaim } from './calculate'
import { journey, makeClaim } from './fixtures'
import { DEFAULT_SETTINGS } from './settings'
import { officersInRoom, splitShare } from './share'
import { validateClaim } from './validate'
import { claimWarnings } from './warnings'
import type { Claim, HotelStay } from './types'

/** One officer's claim for a stay in a shared room (2026 rates, so the 25% rise applies). */
function officer(level: number, stay: Partial<HotelStay>, nights = 2): Claim {
  const checkOut = nights === 2 ? '2026-02-04' : '2026-02-03'
  return makeClaim({
    officer: { payLevel: level },
    journeys: [
      journey({ id: 'go', from: 'Kochi', to: 'Madurai', departure: '2026-02-02T08:00', arrival: '2026-02-02T12:00' }),
      journey({ id: 'back', from: 'Madurai', to: 'Kochi', departure: `${checkOut}T08:00`, arrival: `${checkOut}T12:00` }),
    ],
    hotelStays: [{ id: 'h1', checkIn: '2026-02-02', checkOut, amountPaid: 0, hotelName: 'Hotel A', city: 'Madurai', billAttached: true, billNo: 'HB-12', ...stay }],
  })
}
const hotel = (c: Claim) => calculateClaim(c, DEFAULT_SETTINGS).lines.find((l) => l.id === 'hotel:h1')!

describe('splitting a bill between the officers in the room', () => {
  test('equal shares, to the nearest paise', () => {
    expect(splitShare(600000, 2)).toBe(300000)
    expect(splitShare(240000, 3)).toBe(80000)
    expect(splitShare(100000, 3)).toBe(33333)
    expect(splitShare(100000, 1)).toBe(100000)
  })
  test('officers in the room: the seats picked in a team trip, else the number entered, else 1', () => {
    expect(officersInRoom({ seats: [1, 3] } as HotelStay)).toBe(2)
    expect(officersInRoom({ roomOfficers: 3 } as HotelStay)).toBe(3)
    expect(officersInRoom({} as HotelStay)).toBe(1)
  })
})

describe('your test 1: Level 7 and Level 9 share a room at Rs 3,000 a night for 2 nights', () => {
  test('each share is Rs 1,500 a night; Level 7 gets 937.50 a night (1,875), Level 9 gets 1,500 a night (3,000)', () => {
    const l7 = hotel(officer(7, { amountPaid: 600000, roomOfficers: 2 }))
    const l9 = hotel(officer(9, { amountPaid: 600000, roomOfficers: 2 }))
    expect(l7).toMatchObject({ claimed: 300000, allowed: 187500, ruleId: 'HOTEL_SHARE' })
    expect(l9).toMatchObject({ claimed: 300000, allowed: 300000 })
    expect(l7.reason).toMatch(/your share, 1\/2 of Rs 6,000\.00 = Rs 3,000\.00/)
    expect(l7.reason).toMatch(/limit Rs 937\.50/)
  })
})

describe('your test 2: three officers share a Rs 2,400 room', () => {
  test('each share is 800, then capped at each officer\'s own limit', () => {
    const one = (level: number) => hotel(officer(level, { amountPaid: 240000, roomOfficers: 3 }, 1))
    expect(one(7)).toMatchObject({ claimed: 80000, allowed: 80000 })
    expect(one(9)).toMatchObject({ claimed: 80000, allowed: 80000 })
    expect(one(5)).toMatchObject({ claimed: 80000, allowed: 56250 }) // Level 5 limit 450 x 1.25
  })
})

describe('more on shared rooms', () => {
  test('GST is split the same way', () => {
    const c = officer(9, { amountPaid: 600000, gstPaid: 72000, roomOfficers: 2 })
    expect(hotel(c)).toMatchObject({ claimed: 336000, allowed: 336000 })
  })
  test('a room for one officer works exactly as before', () => {
    const solo = hotel(officer(7, { amountPaid: 150000 }))
    expect(solo).toMatchObject({ claimed: 150000, allowed: 150000, ruleId: 'HOTEL_LIMIT' })
  })
  test('in a team trip the seats picked decide the share', () => {
    expect(hotel(officer(9, { amountPaid: 600000, seats: [1, 2, 3] })).claimed).toBe(200000)
  })
})

describe('adults on the bill', () => {
  const warned = (c: Claim) => claimWarnings(c).filter((w) => w.code === 'HOTEL_ADULTS')
  test('more adults than officers sharing: warned', () => {
    const w = warned(officer(7, { amountPaid: 600000, roomOfficers: 2, adultsOnBill: 3 }))
    expect(w).toHaveLength(1)
    expect(w[0].message).toMatch(/^Bill shows more adults than officers sharing/)
    expect(w[0].message).toMatch(/Hotel A.*HB-12.*3 adults.*2 officers/)
  })
  test('the same number, fewer, or not entered: no warning', () => {
    expect(warned(officer(7, { amountPaid: 600000, roomOfficers: 2, adultsOnBill: 2 }))).toEqual([])
    expect(warned(officer(7, { amountPaid: 600000, roomOfficers: 2 }))).toEqual([])
  })
})

describe('checks on the new boxes', () => {
  const fields = (s: Partial<HotelStay>) => validateClaim(officer(7, { amountPaid: 600000, ...s })).map((e) => e.field)
  test('officers in the room: a whole number from 1 to 6', () => {
    for (const bad of [0, 7, 1.5]) expect(fields({ roomOfficers: bad })).toContain('hotelStays.0.roomOfficers')
    expect(fields({ roomOfficers: 6 })).toEqual([])
  })
  test('adults on the bill: a whole number from 1 to 10', () => {
    for (const bad of [0, 11, 2.5]) expect(fields({ adultsOnBill: bad })).toContain('hotelStays.0.adultsOnBill')
    expect(fields({ adultsOnBill: 4 })).toEqual([])
  })
  test('seats: distinct whole numbers from 1 to 6', () => {
    expect(fields({ seats: [1, 1] })).toContain('hotelStays.0.seats')
    expect(fields({ seats: [0, 2] })).toContain('hotelStays.0.seats')
    expect(fields({ seats: [1, 2] })).toEqual([])
  })
})
