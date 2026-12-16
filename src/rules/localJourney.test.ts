/** Journeys inside the city of the office: SR 71 note 3, SR 46 note 11, DoE letter 904302/2018-E.IV dt 12.09.2018. */
import { describe, expect, test } from 'vitest'
import { calculateClaim } from './calculate'
import { journey, makeClaim } from './fixtures'
import { DEFAULT_SETTINGS } from './settings'
import { validateClaim } from './validate'
import type { Claim, Journey } from './types'

/** Level 7 (food lump sum Rs 1000 in 2026). Office at Kaloor, duty at Aluva, out and back on 02.02.2026. */
function local(km: number | undefined, dep = '09:00', arr = '13:00', legs?: Partial<Journey>): Claim {
  return makeClaim({
    officer: { headquarters: 'Kaloor' },
    other: { localJourney: true, localDutyKm: km },
    journeys: [
      journey({ id: 'out', from: 'Kaloor', to: 'Aluva', mode: 'road', travelClass: 'ownCar', km: 18, departure: `2026-02-02T${dep}`, arrival: `2026-02-02T${dep.slice(0, 2)}:45`, ...legs }),
      journey({ id: 'back', from: 'Aluva', to: 'Kaloor', mode: 'road', travelClass: 'ownCar', km: 18, departure: `2026-02-02T${String(Number(arr.slice(0, 2)) - 1).padStart(2, '0')}:00`, arrival: `2026-02-02T${arr}`, ...legs }),
    ],
    hotelStays: [{ id: 'h1', checkIn: '2026-02-02', checkOut: '2026-02-03', amountPaid: 50000, hotelName: 'Hotel A', city: 'Aluva', billAttached: true }],
    localTaxi: [{ id: 't1', date: '2026-02-02', amount: 20000, vehicleNo: 'KL07A1' }],
  })
}
const run = (c: Claim) => calculateClaim(c, DEFAULT_SETTINGS)
const line = (c: Claim, id: string) => run(c).lines.find((l) => l.id === id)!

describe('duty place beyond 8 km: half the food allowance, no hotel', () => {
  test('food is 15%, 35% or 50% of the lump sum instead of 30%, 70% or 100%', () => {
    expect(line(local(18, '09:00', '13:00'), 'food:2026-02-02').allowed).toBe(15000)
    expect(line(local(18, '08:00', '16:00'), 'food:2026-02-02').allowed).toBe(35000)
    expect(line(local(18, '07:00', '21:00'), 'food:2026-02-02').allowed).toBe(50000)
    const f = line(local(18), 'food:2026-02-02')
    expect(f.ruleId).toBe('LOCAL_JOURNEY')
    expect(f.reason).toMatch(/local journey/i)
    expect(f.reason).toMatch(/15%/)
  })

  test('no hotel is paid', () => {
    const h = line(local(18), 'hotel:h1')
    expect(h).toMatchObject({ allowed: 0, ruleId: 'LOCAL_JOURNEY', claimed: 50000 })
  })

  test('local taxi follows the normal limit', () => {
    expect(line(local(18), 'taxi:t1').allowed).toBe(20000)
  })

  test('own car: km paid up to the distance between the office and the duty place (SR 46 note 11)', () => {
    const r = line(local(12), 'fare:out')
    expect(r.allowed).toBe(12 * 3000)
    expect(r.reason).toMatch(/12 km/)
    expect(line(local(30), 'fare:out').allowed).toBe(18 * 3000)
  })
})

describe('duty place within 8 km: no daily allowance', () => {
  test('exactly 8 km: no food, no hotel, no taxi', () => {
    const c = local(8)
    expect(line(c, 'food:2026-02-02')).toMatchObject({ allowed: 0, ruleId: 'LOCAL_WITHIN_8KM' })
    expect(line(c, 'hotel:h1')).toMatchObject({ allowed: 0, ruleId: 'LOCAL_WITHIN_8KM' })
    expect(line(c, 'taxi:t1')).toMatchObject({ allowed: 0, ruleId: 'LOCAL_WITHIN_8KM' })
  })

  test('own car: no mileage; bus, auto or taxi: the fare paid', () => {
    expect(line(local(5), 'fare:out')).toMatchObject({ allowed: 0, ruleId: 'LOCAL_WITHIN_8KM' })
    const auto = local(5, '09:00', '13:00', { travelClass: 'auto', farePaid: 12000 })
    expect(line(auto, 'fare:out')).toMatchObject({ allowed: 12000, ruleId: 'LOCAL_WITHIN_8KM' })
    const bus = local(5, '09:00', '13:00', { travelClass: 'bus', farePaid: 3000 })
    expect(line(bus, 'fare:out').allowed).toBe(3000)
  })
})

describe('checks', () => {
  test('a local journey needs the distance; it must be more than zero', () => {
    expect(validateClaim(local(undefined)).map((e) => e.field)).toContain('other.localDutyKm')
    expect(validateClaim(local(0)).map((e) => e.field)).toContain('other.localDutyKm')
    expect(validateClaim(local(-2)).map((e) => e.field)).toContain('other.localDutyKm')
    expect(validateClaim(local(18))).toEqual([])
  })

  test('not a local journey: nothing changes', () => {
    const c = local(18)
    c.other.localJourney = false
    expect(line(c, 'food:2026-02-02').allowed).toBe(30000)
    expect(line(c, 'hotel:h1').allowed).toBe(50000)
  })

  test('the 50% and 8 km figures live in rates.ts', async () => {
    const rates = await import('./rates')
    expect(rates.LOCAL_JOURNEY).toMatchObject({ foodFactor: 0.5, minKm: 8 })
  })
})
