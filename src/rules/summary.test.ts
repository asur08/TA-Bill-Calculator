import { describe, expect, test } from 'vitest'
import { calculateClaim } from './calculate'
import { airJourney, journey, makeClaim, test1Claim } from './fixtures'
import { DEFAULT_SETTINGS } from './settings'
import { claimSummary } from './summary'
import type { Claim } from './types'

const summary = (c: Claim) => claimSummary(c, calculateClaim(c, DEFAULT_SETTINGS))

/** Spec test 1 with train fares, and a drive from Bengaluru to Mysuru and back in an own car. */
function withFares(): Claim {
  const c = test1Claim()
  c.journeys[0].farePaid = 150000
  c.journeys[1].farePaid = 145500
  c.journeys.push(journey({ id: 'car', from: 'Bengaluru', to: 'Mysuru', mode: 'road', travelClass: 'ownCar', km: 100, departure: '2026-01-19T08:00', arrival: '2026-01-19T11:00' }))
  return c
}

describe('summary of the claim: travel by air, rail and road; food, hotel and taxi', () => {
  test('travel is split by mode, with what was used', () => {
    const s = summary(withFares())
    expect(s.travel.air).toEqual({ label: 'Air', detail: 'Nil', claimed: 0, allowed: 0 })
    expect(s.travel.rail).toEqual({ label: 'Rail', detail: '2 journeys', claimed: 295500, allowed: 295500 })
    expect(s.travel.road).toEqual({ label: 'Road', detail: '1 journey: Own car 100 km', claimed: 300000, allowed: 300000 })
    expect(s.travelTotal).toEqual({ claimed: 595500, allowed: 595500 })
  })

  test('daily allowance is split into food (days), accommodation (nights) and local taxi (days)', () => {
    const s = summary(withFares())
    expect(s.allowance.food).toEqual({ label: 'Food', detail: '3 days', claimed: 240000, allowed: 240000 })
    expect(s.allowance.hotel).toEqual({ label: 'Accommodation (hotel)', detail: '2 nights', claimed: 240000, allowed: 187500 })
    expect(s.allowance.taxi).toEqual({ label: 'Local taxi', detail: '3 days', claimed: 90000, allowed: 84375 })
    expect(s.allowanceTotal).toEqual({ claimed: 570000, allowed: 511875 })
  })

  test('the totals agree with the bill, and add up from the rows', () => {
    const c = withFares()
    c.other.advance = 300000
    const r = calculateClaim(c, DEFAULT_SETTINGS)
    const s = claimSummary(c, r)
    expect(s.travelTotal.allowed + s.allowanceTotal.allowed).toBe(r.totalAllowedExact)
    expect(s.travelTotal.claimed + s.allowanceTotal.claimed).toBe(r.totalClaimed)
    expect(s).toMatchObject({ totalAllowedExact: 1107375, totalAllowed: 1107400, advance: 300000, netPayable: 807400 })
  })

  test('road lists each kind once, with km only for kinds paid by the km; several air journeys are counted', () => {
    const c = makeClaim({ journeys: [
      airJourney({ id: 'a1', departure: '2026-02-02T08:00', arrival: '2026-02-02T10:00' }),
      airJourney({ id: 'a2', from: 'Bengaluru', to: 'Kochi', departure: '2026-02-03T08:00', arrival: '2026-02-03T10:00' }),
      journey({ id: 'r1', mode: 'road', travelClass: 'bus', farePaid: 5000, departure: '2026-02-04T08:00', arrival: '2026-02-04T09:00' }),
      journey({ id: 'r2', mode: 'road', travelClass: 'ownCar', km: 20, departure: '2026-02-05T08:00', arrival: '2026-02-05T09:00' }),
      journey({ id: 'r3', mode: 'road', travelClass: 'ownCar', km: 15, departure: '2026-02-06T08:00', arrival: '2026-02-06T09:00' }),
      journey({ id: 'r4', mode: 'road', travelClass: 'deptVehicle', departure: '2026-02-07T08:00', arrival: '2026-02-07T09:00' }),
    ] })
    const s = summary(c)
    expect(s.travel.air.detail).toBe('2 journeys')
    expect(s.travel.road.detail).toBe('4 journeys: Bus, Own car 35 km, Department vehicle')
  })

  test('nothing claimed under a head says Nil', () => {
    const s = summary(makeClaim({ journeys: [journey()] }))
    expect(s.allowance.hotel.detail).toBe('Nil')
    expect(s.allowance.taxi.detail).toBe('Nil')
    expect(s.travel.road.detail).toBe('Nil')
    expect(s.allowance.food.detail).toBe('1 day')
  })
})
