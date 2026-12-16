/** The brief's tests that must pass (spec tests 1-3; test 4, free meals and stay, was withdrawn by the office). Test 5 is src/ui/sameResult.test.tsx. */
import { describe, expect, test } from 'vitest'
import { calculateClaim, ENGINE_VERSION } from './calculate'
import { journey, level5AirClaim, makeClaim, sameDay, test1Claim } from './fixtures'
import { RATES_VERSION } from './rates'
import { RULES } from './ruleRefs'
import { DEFAULT_SETTINGS } from './settings'
import type { Claim } from './types'


describe('spec test 1: Level 7, 2AC, 18.01.2026 14:00 to 20.01.2026 10:00', () => {
  const r = calculateClaim(test1Claim(), DEFAULT_SETTINGS)

  test('food 700 + 1000 + 700 = 2400, hotel 937.50 × 2 = 1875, taxi 281.25 × 3 = 843.75', () => {
    expect(r.errors).toEqual([])
    expect(r.subtotals).toEqual({ fare: 0, food: 240000, hotel: 187500, taxi: 84375 })
  })

  test('DA total 5118.75, rounded to 5119 (fares extra)', () => {
    expect(r.totalAllowedExact).toBe(511875)
    expect(r.totalAllowed).toBe(511900)
    expect(r.netPayable).toBe(511900)
  })

  test('the rounding setting can be switched off', () => {
    expect(calculateClaim(test1Claim(), { ...DEFAULT_SETTINGS, roundTotal: false }).totalAllowed).toBe(511875)
  })

  test('the claimed total is what the officer asked for (hotel 2400 + taxi 900)', () => {
    expect(r.totalClaimed).toBe(240000 + 240000 + 90000)
  })

  test('no flags, so the bill is not provisional', () => {
    expect(r.flags).toEqual([])
    expect(r.provisional).toBe(false)
  })

  test('every line names a rule that exists, and gives a reason', () => {
    expect(r.lines.length).toBe(3 + 1 + 3 + 2)
    for (const l of r.lines) {
      expect(RULES[l.ruleId]).toBeDefined()
      expect(l.reason.length).toBeGreaterThan(10)
    }
  })

  test('lines come in the order fare, food, hotel, taxi', () => {
    expect(r.lines.map((l) => l.category)).toEqual(['fare', 'fare', 'food', 'food', 'food', 'hotel', 'taxi', 'taxi', 'taxi'])
  })

  test('the result records the versions and the settings it used', () => {
    expect(r.engineVersion).toBe(ENGINE_VERSION)
    expect(r.ratesVersion).toBe(RATES_VERSION)
    expect(r.settingsUsed).toEqual(DEFAULT_SETTINGS)
  })
})

describe('spec test 2: Level 5 flies for Rs 6000 without permission; the 3AC fare is Rs 2500', () => {
  test('flagged, provisional, both figures shown, Rs 2500 counted', () => {
    const r = calculateClaim(level5AirClaim(), DEFAULT_SETTINGS)
    expect(r.errors).toEqual([])
    expect(r.flags).toHaveLength(1)
    expect(r.flags[0].options.map((o) => o.amount)).toEqual([600000, 250000])
    expect(r.provisional).toBe(true)
    expect(r.subtotals.fare).toBe(250000)
    expect(r.lines.find((l) => l.category === 'fare')!.reason).toMatch(/Rs 6,000\.00.*Rs 2,500\.00/)
  })

  test('if the authority restricts it, Rs 2500 is allowed and the bill is no longer provisional', () => {
    const c = level5AirClaim()
    const r = calculateClaim({ ...c, decisions: { [`${c.journeys[0].id}:L5_AIR`]: 'restrict' } }, DEFAULT_SETTINGS)
    expect(r.subtotals.fare).toBe(250000)
    expect(r.provisional).toBe(false)
  })

  test('if the authority allows it, Rs 6000 is allowed', () => {
    const c = level5AirClaim()
    const r = calculateClaim({ ...c, decisions: { [`${c.journeys[0].id}:L5_AIR`]: 'allow' } }, DEFAULT_SETTINGS)
    expect(r.subtotals.fare).toBe(600000)
    expect(r.provisional).toBe(false)
  })
})

describe('spec test 3: food slabs', () => {
  test('a same-day trip of 4 hours gets 30% food', () => {
    expect(calculateClaim(sameDay('09:00', '13:00'), DEFAULT_SETTINGS).subtotals.food).toBe(30000)
  })
  test('a trip of exactly 12 hours in one day gets 70%', () => {
    expect(calculateClaim(sameDay('08:00', '20:00'), DEFAULT_SETTINGS).subtotals.food).toBe(70000)
  })
})

describe('free meals and stay is no longer an option (spec test 4 withdrawn by the office)', () => {
  test('a bill made before, which still carries the old field, is worked out as a normal claim', () => {
    const old = { ...test1Claim(), other: { ...test1Claim().other, freeMealsAndStay: true } } as Claim
    const r = calculateClaim(old, DEFAULT_SETTINGS)
    expect([r.subtotals.food, r.subtotals.hotel, r.subtotals.taxi]).toEqual([240000, 187500, 84375])
    expect(r.totalAllowed).toBe(511900)
  })
})

describe('totals, advance and bad input', () => {
  test('an advance is taken off the rounded total', () => {
    const c = { ...test1Claim(), other: { ...test1Claim().other, advance: 300000 } }
    expect(calculateClaim(c, DEFAULT_SETTINGS).netPayable).toBe(211900)
  })

  test('an advance bigger than the bill gives a negative net (the officer owes the difference)', () => {
    const c = { ...test1Claim(), other: { ...test1Claim().other, advance: 600000 } }
    expect(calculateClaim(c, DEFAULT_SETTINGS).netPayable).toBe(-88100)
  })

  test('with rounding on, the net payable is a whole rupee amount too (an advance with paise)', () => {
    const c = test1Claim()
    expect(calculateClaim({ ...c, other: { ...c.other, advance: 100050 } }, DEFAULT_SETTINGS).netPayable).toBe(411900) // 5,119.00 - 1,000.50 = 4,118.50 -> 4,119
    expect(calculateClaim({ ...c, other: { ...c.other, advance: 600050 } }, DEFAULT_SETTINGS).netPayable).toBe(-88200) // refund 881.50 -> 882
    expect(calculateClaim({ ...c, other: { ...c.other, advance: 100050 } }, { ...DEFAULT_SETTINGS, roundTotal: false }).netPayable).toBe(411825) // rounding off: paise kept
  })

  test('arrival before departure: errors, no lines, zero totals (Review Focus 2)', () => {
    const bad = calculateClaim(makeClaim({ journeys: [journey({ departure: '2026-01-20T10:00', arrival: '2026-01-18T14:00' })] }), DEFAULT_SETTINGS)
    expect(bad.errors[0].field).toBe('journeys.0.arrival')
    expect(bad.lines).toEqual([])
    expect(bad.totalAllowed).toBe(0)
    expect(Number.isNaN(bad.netPayable)).toBe(false)
  })

  test('executive class on a regular train is an error', () => {
    const r = calculateClaim(makeClaim({ journeys: [journey({ travelClass: 'EC', trainType: 'regular' })] }), DEFAULT_SETTINGS)
    expect(r.errors[0].field).toBe('journeys.0.travelClass')
  })

  test('warnings and checklist come with the result', () => {
    const r = calculateClaim(test1Claim(), DEFAULT_SETTINGS)
    expect(r.checklist.length).toBeGreaterThan(3)
    expect(Array.isArray(r.warnings)).toBe(true)
  })

  test('the same claim and settings always give the same result', () => {
    expect(calculateClaim(test1Claim(), DEFAULT_SETTINGS)).toEqual(calculateClaim(test1Claim(), DEFAULT_SETTINGS))
  })
})
