import { describe, expect, test } from 'vitest'
import { roadFare } from './mileage'
import { journey } from './fixtures'
import type { Journey } from './types'

const road = (o: Partial<Journey>): Journey => journey({ mode: 'road', departure: '2026-01-18T08:00', arrival: '2026-01-18T18:00', ...o })

describe('road mileage (OM para 2 D(i), D(ii))', () => {
  test('own car: 100 km × Rs 30 a km (Rs 24 × 1.25)', () => {
    const r = roadFare(road({ travelClass: 'ownCar', km: 100 }), 7)
    expect(r.allowed).toBe(300000)
    expect(r.ruleId).toBe('ROAD_MILEAGE')
    expect(r.reason).toMatch(/100 km × Rs 30\.00/)
  })

  test('own two-wheeler and auto: Rs 15 a km', () => {
    expect(roadFare(road({ travelClass: 'ownTwoWheeler', km: 100 }), 7).allowed).toBe(150000)
    expect(roadFare(road({ travelClass: 'auto', km: 100 }), 7).allowed).toBe(150000)
  })

  test('a hired taxi is paid km × rate, not the fare paid', () => {
    expect(roadFare(road({ travelClass: 'taxi', km: 100, farePaid: 250000 }), 7).allowed).toBe(300000)
  })

  test('a state-notified rate per km replaces the default', () => {
    const r = roadFare(road({ travelClass: 'ownCar', km: 100, notifiedRatePerKm: 1800 }), 7)
    expect(r.allowed).toBe(180000)
    expect(r.reason).toMatch(/state-notified/i)
  })

  test('the rate in force on the departure date is used (before the 25% rise: Rs 24)', () => {
    expect(roadFare(road({ travelClass: 'ownCar', km: 100, departure: '2023-06-01T08:00', arrival: '2023-06-01T18:00' }), 7).allowed).toBe(240000)
  })

  test('km not entered means nothing is allowed, and the reason says so', () => {
    for (const kind of ['ownCar', 'taxi', 'auto', 'ownTwoWheeler'] as const) {
      const r = roadFare(road({ travelClass: kind }), 7)
      expect(r.allowed).toBe(0)
      expect(r.reason).toMatch(/km not entered/i)
    }
  })
})

describe('bus (OM para 2 A(iii))', () => {
  test('a bus between places not connected by rail: the fare paid', () => {
    const r = roadFare(road({ travelClass: 'bus', farePaid: 90000, railConnected: false }), 7)
    expect(r.allowed).toBe(90000)
    expect(r.ruleId).toBe('BUS_CLASS')
    expect(r.warnings).toEqual([])
  })

  test('between rail-connected places the fare is capped at the entitled-class train fare', () => {
    const r = roadFare(road({ travelClass: 'bus', farePaid: 90000, railConnected: true, entitledClassFare: 70000 }), 7)
    expect(r.allowed).toBe(70000)
    expect(r.ruleId).toBe('ROAD_RAIL_CAP')
    expect(r.reason).toMatch(/Rs 900\.00.*Rs 700\.00/)
  })

  test('a fare below the train fare is paid in full', () => {
    expect(roadFare(road({ travelClass: 'bus', farePaid: 50000, railConnected: true, entitledClassFare: 70000 }), 7).allowed).toBe(50000)
  })

  test('rail-connected with no train fare entered: nothing allowed and a warning asks for it', () => {
    const r = roadFare(road({ travelClass: 'bus', farePaid: 90000, railConnected: true }), 7)
    expect(r.allowed).toBe(0)
    expect(r.warnings).toHaveLength(1)
    expect(r.warnings[0]).toMatchObject({ code: 'ROAD_RAIL_CAP', severity: 'warning' })
  })

  test('an AC bus by Level 5 or below where there is no rail is a decision for the checker', () => {
    const r = roadFare(road({ travelClass: 'acBus', farePaid: 90000, railConnected: false }), 5)
    expect(r.warnings).toHaveLength(1)
    expect(r.warnings[0]).toMatchObject({ code: 'BUS_CLASS', severity: 'decision' })
    expect(r.allowed).toBe(90000)
  })

  test('an AC bus by Level 6 or above, or between rail-connected places, raises no class warning', () => {
    expect(roadFare(road({ travelClass: 'acBus', farePaid: 90000, railConnected: false }), 7).warnings).toEqual([])
    expect(roadFare(road({ travelClass: 'acBus', farePaid: 90000, railConnected: true, entitledClassFare: 90000 }), 5).warnings).toEqual([])
  })
})
