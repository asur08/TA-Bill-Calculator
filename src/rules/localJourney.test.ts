/**
 * Local journeys, marked leg by leg: a leg inside the city of the office (SR 71 note 3, SR 46 note 11, DoE letter
 * 904302/2018-E.IV dt 12.09.2018) can sit in the same claim as outstation tours.
 */
import { describe, expect, test } from 'vitest'
import { calculateClaim } from './calculate'
import { journey, makeClaim, trainJourney } from './fixtures'
import { DEFAULT_SETTINGS } from './settings'
import { validateClaim } from './validate'
import type { Claim, HotelStay, Journey, TaxiDay } from './types'

/** Level 7, headquarters Kochi: the full food amount is Rs 1000 and the hotel limit Rs 937.50 a night in 2026. */
const leg = (id: string, from: string, to: string, dep: string, arr: string, o: Partial<Journey> = {}): Journey =>
  journey({ id, from, to, mode: 'road', travelClass: 'ownCar', km: 18, departure: dep, arrival: arr, ...o })

/** Kochi to Aluva and back on one day. `t` = out leaves, out arrives, back leaves, back arrives. */
function localTrip(km: number | undefined, day: string, t: [string, string, string, string], o: Partial<Journey> = {}): Journey[] {
  const at = (h: string) => `${day}T${h}`
  return [
    leg(`out-${day}`, 'Kochi', 'Aluva', at(t[0]), at(t[1]), { local: true, localKm: km, ...o }),
    leg(`back-${day}`, 'Aluva', 'Kochi', at(t[2]), at(t[3]), { local: true, localKm: km, ...o }),
  ]
}
const FOUR_HOURS: [string, string, string, string] = ['09:00', '09:30', '12:30', '13:00']
const hotel = (checkIn: string, checkOut: string): HotelStay => ({ id: `h-${checkIn}`, checkIn, checkOut, amountPaid: 50000, hotelName: 'Hotel A', city: 'Aluva', billAttached: true })
const taxi = (date: string): TaxiDay => ({ id: `t-${date}`, date, amount: 20000, vehicleNo: 'KL07A1' })

const run = (c: Claim) => calculateClaim(c, DEFAULT_SETTINGS)
const line = (c: Claim, id: string) => run(c).lines.find((l) => l.id === id)!
const DAY = '2026-02-02'

describe('a local trip beyond 8 km: half the food, no hotel, taxi as usual', () => {
  const c = (times = FOUR_HOURS) =>
    makeClaim({ journeys: localTrip(18, DAY, times), hotelStays: [hotel(DAY, '2026-02-03')], localTaxi: [taxi(DAY)] })

  test('food is 15%, 35% or 50% of the full amount instead of 30%, 70% or 100%', () => {
    expect(line(c(), `food:${DAY}`).allowed).toBe(15000)
    expect(line(c(['08:00', '08:30', '15:30', '16:00']), `food:${DAY}`).allowed).toBe(35000)
    expect(line(c(['07:00', '07:30', '20:30', '21:00']), `food:${DAY}`).allowed).toBe(50000)
    const f = line(c(), `food:${DAY}`)
    expect(f.ruleId).toBe('LOCAL_JOURNEY')
    expect(f.reason).toMatch(/local journey/i)
  })

  test('no hotel is paid, and the reason says why', () => {
    expect(line(c(), `hotel:h-${DAY}`)).toMatchObject({ allowed: 0, ruleId: 'LOCAL_JOURNEY', claimed: 50000 })
  })

  test('local taxi follows the normal limit', () => {
    expect(line(c(), `taxi:t-${DAY}`).allowed).toBe(20000)
  })

  test('own car: km paid up to the distance between the office and the duty place (SR 46 note 11)', () => {
    const near = makeClaim({ journeys: localTrip(12, DAY, FOUR_HOURS) })
    expect(line(near, `fare:out-${DAY}`).allowed).toBe(12 * 3000)
    expect(line(near, `fare:out-${DAY}`).reason).toMatch(/12 km/)
    const far = makeClaim({ journeys: localTrip(30, DAY, FOUR_HOURS) })
    expect(line(far, `fare:out-${DAY}`).allowed).toBe(18 * 3000)
  })
})

describe('a local trip within 8 km: no daily allowance at all', () => {
  const c = (o: Partial<Journey> = {}) =>
    makeClaim({ journeys: localTrip(8, DAY, FOUR_HOURS, o), hotelStays: [hotel(DAY, '2026-02-03')], localTaxi: [taxi(DAY)] })

  test('exactly 8 km counts as within: no food, no hotel, no taxi', () => {
    expect(line(c(), `food:${DAY}`)).toMatchObject({ allowed: 0, ruleId: 'LOCAL_WITHIN_8KM' })
    expect(line(c(), `hotel:h-${DAY}`)).toMatchObject({ allowed: 0, ruleId: 'LOCAL_WITHIN_8KM' })
    expect(line(c(), `taxi:t-${DAY}`)).toMatchObject({ allowed: 0, ruleId: 'LOCAL_WITHIN_8KM' })
  })

  test('own car: no mileage; a hired taxi, auto or bus is paid the fare', () => {
    expect(line(c(), `fare:out-${DAY}`)).toMatchObject({ allowed: 0, ruleId: 'LOCAL_WITHIN_8KM' })
    expect(line(c({ travelClass: 'auto', farePaid: 12000 }), `fare:out-${DAY}`)).toMatchObject({ allowed: 12000, ruleId: 'LOCAL_WITHIN_8KM' })
    expect(line(c({ travelClass: 'bus', farePaid: 3000 }), `fare:out-${DAY}`).allowed).toBe(3000)
  })
})

describe('local and outstation in the same claim', () => {
  const tour = [
    trainJourney({ id: 'go', from: 'Kochi', to: 'Bengaluru', departure: '2026-02-10T09:00', arrival: '2026-02-10T21:00' }),
    trainJourney({ id: 'come', from: 'Bengaluru', to: 'Kochi', departure: '2026-02-11T09:00', arrival: '2026-02-11T21:00', farePaid: 0 }),
  ]

  test('the local day is paid at half, the tour days as normal, each by its own rule', () => {
    const c = makeClaim({ journeys: [...localTrip(18, DAY, FOUR_HOURS), ...tour], hotelStays: [hotel(DAY, '2026-02-03'), hotel('2026-02-10', '2026-02-11')], localTaxi: [taxi(DAY), taxi('2026-02-10')] })
    expect(line(c, `food:${DAY}`).allowed).toBe(15000)
    expect(line(c, 'food:2026-02-10').allowed).toBe(100000) // 15 hours away that day
    expect(line(c, 'food:2026-02-11').allowed).toBe(100000) // 21 hours away that day
    expect(line(c, `hotel:h-${DAY}`).allowed).toBe(0)
    expect(line(c, 'hotel:h-2026-02-10').allowed).toBe(50000)
    expect(line(c, `taxi:t-${DAY}`).allowed).toBe(20000)
    expect(line(c, 'taxi:t-2026-02-10').allowed).toBe(20000)
    expect(run(c).errors).toEqual([])
  })

  test('a local trip within 8 km on one day does not touch the tour days', () => {
    const c = makeClaim({ journeys: [...localTrip(5, DAY, FOUR_HOURS), ...tour], localTaxi: [taxi(DAY), taxi('2026-02-10')] })
    expect(line(c, `food:${DAY}`).allowed).toBe(0)
    expect(line(c, 'food:2026-02-10').allowed).toBe(100000)
    expect(line(c, `taxi:t-${DAY}`).allowed).toBe(0)
    expect(line(c, 'taxi:t-2026-02-10').allowed).toBe(20000)
  })

  test('same calendar day: each trip by its own rule, added up (local 4 h at half = 15%, outstation 6 h = 70%)', () => {
    const out = trainJourney({ id: 'eve', from: 'Kochi', to: 'Bengaluru', departure: `${DAY}T18:00`, arrival: '2026-02-03T06:00' })
    const c = makeClaim({ journeys: [...localTrip(18, DAY, FOUR_HOURS), out] })
    const f = line(c, `food:${DAY}`)
    expect(f.allowed).toBe(15000 + 70000)
    expect(f.reason).toMatch(/local journey/i)
    expect(f.reason).toMatch(/outstation|tour/i)
  })

  test('same calendar day: never more than one full day of food (35% local + 100% outstation is capped at 100%)', () => {
    const out = trainJourney({ id: 'morning', from: 'Kochi', to: 'Bengaluru', departure: `${DAY}T08:00`, arrival: '2026-02-03T08:00' })
    const c = makeClaim({ journeys: [...localTrip(18, DAY, ['00:30', '01:00', '07:00', '07:30']), out] })
    const f = line(c, `food:${DAY}`)
    expect(f.allowed).toBe(100000)
    expect(f.claimed).toBe(135000)
  })

  test('same calendar day: taxi is normal when the day also has an outstation trip, even if the local trip is within 8 km', () => {
    const out = trainJourney({ id: 'eve', from: 'Kochi', to: 'Bengaluru', departure: `${DAY}T18:00`, arrival: '2026-02-03T06:00' })
    const c = makeClaim({ journeys: [...localTrip(5, DAY, FOUR_HOURS), out], localTaxi: [taxi(DAY)] })
    expect(line(c, `taxi:t-${DAY}`).allowed).toBe(20000)
    expect(line(c, `food:${DAY}`).allowed).toBe(70000)
  })

  test('a local leg inside a longer stay away: the whole stay away is an outstation tour for food', () => {
    const c = makeClaim({ journeys: [
      leg('a', 'Kochi', 'Aluva', `${DAY}T09:00`, `${DAY}T10:00`, { local: true, localKm: 18 }),
      trainJourney({ id: 'b', from: 'Aluva', to: 'Delhi', departure: `${DAY}T12:00`, arrival: '2026-02-03T12:00' }),
      trainJourney({ id: 'c', from: 'Delhi', to: 'Kochi', departure: '2026-02-03T18:00', arrival: '2026-02-04T06:00' }),
    ] })
    expect(line(c, `food:${DAY}`).allowed).toBe(100000)
    expect(line(c, `fare:a`).allowed).toBe(18 * 3000)
  })

  test('two outstation trips on one day still have their hours added together (a rare case, left as it was)', () => {
    const c = makeClaim({ journeys: [
      trainJourney({ id: 'a', from: 'Kochi', to: 'Thrissur', departure: `${DAY}T06:00`, arrival: `${DAY}T09:00` }),
      trainJourney({ id: 'b', from: 'Thrissur', to: 'Kochi', departure: `${DAY}T09:30`, arrival: `${DAY}T12:30` }),
      trainJourney({ id: 'c', from: 'Kochi', to: 'Alappuzha', departure: `${DAY}T15:00`, arrival: `${DAY}T16:00` }),
      trainJourney({ id: 'd', from: 'Alappuzha', to: 'Kochi', departure: `${DAY}T17:00`, arrival: `${DAY}T18:00` }),
    ] })
    // 6.5 h + 3 h = 9.5 h in the 6 to 12 hour slab
    expect(line(c, `food:${DAY}`).allowed).toBe(70000)
  })
})

describe('checks and edges', () => {
  test('a local leg needs the distance from the office, more than zero', () => {
    const fields = (km: number | undefined) => validateClaim(makeClaim({ journeys: localTrip(km, DAY, FOUR_HOURS) })).map((e) => e.field)
    expect(fields(undefined)).toContain('journeys.0.localKm')
    expect(fields(0)).toContain('journeys.0.localKm')
    expect(fields(-2)).toContain('journeys.0.localKm')
    expect(fields(18)).toEqual([])
  })

  test('a leg that is not ticked is not local, whatever distance is typed', () => {
    const c = makeClaim({ journeys: localTrip(18, DAY, FOUR_HOURS, { local: false }) })
    expect(line(c, `food:${DAY}`).allowed).toBe(30000)
  })

  test('only road journeys can be local: the tick on a train or air journey is ignored', () => {
    const c = makeClaim({ journeys: [trainJourney({ id: 'a', from: 'Kochi', to: 'Aluva', local: true, localKm: 5, departure: `${DAY}T09:00`, arrival: `${DAY}T13:00` }), trainJourney({ id: 'b', from: 'Aluva', to: 'Kochi', local: true, localKm: 5, departure: `${DAY}T13:30`, arrival: `${DAY}T16:00` })] })
    expect(line(c, `food:${DAY}`).allowed).toBe(70000) // 09:00 to 16:00 is 7 hours: the 6 to 12 hour slab, not halved
  })

  test('the half rate and the 8 km figure live in rates.ts', async () => {
    const rates = await import('./rates')
    expect(rates.LOCAL_JOURNEY).toMatchObject({ foodFactor: 0.5, minKm: 8 })
  })
})
