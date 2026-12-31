import { describe, expect, test } from 'vitest'
import { ltcHomeTownClaim, ltcJourney } from './fixtures'
import { ltcFareLines, needsEntitledFare, shareOf } from './fares'
import type { LtcClaim, LtcJourney } from './types'

const level = (c: LtcClaim, payLevel: number): LtcClaim => ({ ...c, officer: { ...c.officer, payLevel } })
const one = (o: Partial<LtcJourney>, c: Partial<LtcClaim> = {}, payLevel = 7) => {
  const r = ltcFareLines(level(ltcHomeTownClaim({ journeys: [ltcJourney(o)], ...c }), payLevel))
  return { line: r.lines[0], warnings: r.warnings }
}

describe('LTC fares', () => {
  test('a train ticket within the entitled class is paid in full', () => {
    const r = ltcFareLines(ltcHomeTownClaim())
    expect(r.lines.map((l) => [l.id, l.allowed, l.group])).toEqual([['fare:j1', 330000, 'fare'], ['fare:j2', 330000, 'fare']])
    expect(r.lines[0].label).toBe('Kochi to Madurai, train (AC 2-tier (2AC)), 3 persons')
    expect(r.lines[0].date).toBe('2026-05-02')
    expect(r.lines[0].rule).toMatch(/^LTC fare within the entitled class — /)
  })

  test('Level 7 flying on an ordinary LTC gets the entitled train fare', () => {
    const { line } = one({ mode: 'air', travelClass: 'economy', to: 'Delhi', fare: 900000, entitledClassFare: 420000, bookingChannel: 'airline' })
    expect(line.allowed).toBe(420000)
    expect(line.claimed).toBe(900000)
    expect(line.reason).toMatch(/Level 7 may not fly on LTC: paid the AC 2-tier \(2AC\) train fare, Rs 4,200.00/)
    expect(line.reason).toMatch(/Levels 6 to 8 is for tours only/)
  })

  test('the special dispensation lets Level 7 fly on the set sectors until 25.09.2028', () => {
    const special = { ltcType: 'specialRegion' as const, destination: 'Srinagar' }
    const flight = { mode: 'air' as const, travelClass: 'economy' as const, from: 'Delhi', to: 'Srinagar', fare: 900000, entitledClassFare: 420000, specialSector: true, bookingChannel: 'airline' as const }
    expect(one({ ...flight, departure: '2028-09-25T10:00' }, special).line.allowed).toBe(900000)
    expect(one({ ...flight, departure: '2028-09-26T10:00' }, special).line.allowed).toBe(420000)
    expect(one({ ...flight, departure: '2028-09-25T10:00', specialSector: false }, special).line.allowed).toBe(420000)
  })

  test('Level 11 in business class gets the economy fare; Level 14 in business is paid in full', () => {
    const flight = { mode: 'air' as const, travelClass: 'business' as const, fare: 2400000, entitledClassFare: 900000, bookingChannel: 'airline' as const }
    expect(one(flight, {}, 11).line.allowed).toBe(900000)
    expect(one(flight, {}, 14).line.allowed).toBe(2400000)
  })

  test('above the entitled train class: paid the entitled fare', () => {
    expect(one({ travelClass: '1AC', fare: 600000, entitledClassFare: 330000 }).line.allowed).toBe(330000)
  })

  test('own car or taxi: paid up to the public transport fare; a bus is paid in full', () => {
    expect(one({ mode: 'road', travelClass: 'ownCar', fare: 500000, entitledClassFare: 300000 }).line.allowed).toBe(300000)
    expect(one({ mode: 'road', travelClass: 'bus', fare: 80000 }).line.allowed).toBe(80000)
  })

  test('an air ticket not bought from the airline or an authorised agent is a warning to decide', () => {
    const { warnings } = one({ mode: 'air', travelClass: 'economy', fare: 900000, bookingChannel: 'other' }, {}, 9)
    expect(warnings.find((w) => w.code === 'LTC_AIR_CHANNEL')?.severity).toBe('decision')
    expect(warnings.some((w) => w.code === 'LTC_AIR_FARE_CHECK')).toBe(true)
  })

  test('needsEntitledFare', () => {
    const j = (o: Partial<LtcJourney>) => ltcJourney(o)
    expect(needsEntitledFare(j({}), 7, 'homeTown')).toBe(false)
    expect(needsEntitledFare(j({ travelClass: '1AC' }), 7, 'homeTown')).toBe(true)
    expect(needsEntitledFare(j({ mode: 'air', travelClass: 'economy' }), 7, 'homeTown')).toBe(true)
    expect(needsEntitledFare(j({ mode: 'air', travelClass: 'economy' }), 9, 'homeTown')).toBe(false)
    expect(needsEntitledFare(j({ mode: 'air', travelClass: 'economy', specialSector: true }), 7, 'specialRegion')).toBe(false)
    expect(needsEntitledFare(j({ mode: 'road', travelClass: 'taxi' }), 7, 'homeTown')).toBe(true)
    expect(needsEntitledFare(j({ mode: 'road', travelClass: 'acBus' }), 7, 'homeTown')).toBe(false)
  })

  test("shareOf: a member's share of what is allowed for a ticket", () => {
    expect(shareOf(ltcJourney(), 330000, ['m1', 'm2'])).toBe(220000)
    expect(shareOf(ltcJourney(), 330000, ['m3'])).toBe(110000)
  })
})
