import { describe, expect, test } from 'vitest'
import { foodLines } from './food'
import { journey, level5AirClaim, makeClaim, sameDay, test1Claim, trainJourney } from './fixtures'
import type { Claim } from './types'

const amounts = (c: Claim) => foodLines(c).map((l) => l.allowed)

describe('food allowance by calendar day (OM para 2 E(iv), E(v))', () => {
  test('spec test 1: Level 7 gets 700 + 1000 + 700 = 2400', () => {
    expect(amounts(test1Claim())).toEqual([70000, 100000, 70000])
  })

  test('spec test 3: a same-day trip of 4 hours gets 30%', () => {
    expect(amounts(sameDay('09:00', '13:00'))).toEqual([30000])
  })

  test('spec test 3: a trip of exactly 12 hours in one day gets 70%', () => {
    expect(amounts(sameDay('08:00', '20:00'))).toEqual([70000])
  })

  test('exactly 6 hours falls in the 70% slab, 5 h 59 min in the 30% slab', () => {
    expect(amounts(sameDay('08:00', '14:00'))).toEqual([70000])
    expect(amounts(sameDay('08:00', '13:59'))).toEqual([30000])
  })

  test('over 12 hours (12 h 01 min) gets 100%', () => {
    expect(amounts(sameDay('08:00', '20:01'))).toEqual([100000])
  })

  test('arriving exactly at midnight gives the next day no food line (Review Focus 1)', () => {
    const c = makeClaim({ journeys: [journey({ departure: '2026-01-20T08:00', arrival: '2026-01-21T00:00' })] })
    expect(amounts(c)).toEqual([100000])
    expect(foodLines(c).map((l) => l.date)).toEqual(['2026-01-20'])
  })

  test('a tour over the 01.01.2024 rise uses each day\'s own rate (Review Focus 3)', () => {
    const c = makeClaim({ journeys: [journey({ departure: '2023-12-31T08:00', arrival: '2024-01-01T20:00' })] })
    expect(amounts(c)).toEqual([80000, 100000])
  })

  test('other levels use their own food figure', () => {
    const full = (level: number) =>
      amounts(makeClaim({ officer: { payLevel: level }, journeys: [journey({ departure: '2026-02-02T00:00', arrival: '2026-02-02T23:59' })] }))
    expect(full(14)).toEqual([150000])
    expect(full(10)).toEqual([112500])
    expect(full(5)).toEqual([62500])
  })

  test('the tour runs from the earliest departure to the latest arrival, whatever the order', () => {
    const out = journey({ id: 'a', departure: '2026-01-18T14:00', arrival: '2026-01-19T06:00' })
    const back = trainJourney({ id: 'b', departure: '2026-01-19T20:00', arrival: '2026-01-20T10:00' })
    const reversed = makeClaim({ journeys: [back, out] })
    expect(amounts(reversed)).toEqual([70000, 100000, 70000])
  })

  test('an air journey counts like any other: 2 hours away at Level 5 is 30% of Rs 625', () => {
    expect(amounts(level5AirClaim())).toEqual([18750])
  })

  test('two tours in one claim: no food for the days at home between them', () => {
    const leg = (id: string, from: string, to: string, dep: string, arr: string) => journey({ id, from, to, departure: dep, arrival: arr })
    const c = makeClaim({ journeys: [
      leg('a', 'Kochi', 'Bengaluru', '2026-02-01T08:00', '2026-02-01T20:00'),
      leg('b', 'Bengaluru', 'Kochi', '2026-02-02T08:00', '2026-02-02T20:00'),
      leg('c', 'Kochi', 'Chennai', '2026-02-10T08:00', '2026-02-10T20:00'),
      leg('d', 'Chennai', 'Kochi', '2026-02-11T08:00', '2026-02-11T20:00'),
    ] })
    expect(foodLines(c).map((l) => l.date)).toEqual(['2026-02-01', '2026-02-02', '2026-02-10', '2026-02-11'])
  })

  test('two absences on one day: the hours are added before the slab is chosen', () => {
    const leg = (id: string, from: string, to: string, dep: string, arr: string) => journey({ id, from, to, departure: dep, arrival: arr })
    const c = makeClaim({ journeys: [
      leg('a', 'Kochi', 'Thrissur', '2026-02-02T06:00', '2026-02-02T08:00'),
      leg('b', 'Thrissur', 'Kochi', '2026-02-02T09:00', '2026-02-02T11:00'),
      leg('c', 'Kochi', 'Alappuzha', '2026-02-02T15:00', '2026-02-02T17:00'),
      leg('d', 'Alappuzha', 'Kochi', '2026-02-02T17:30', '2026-02-02T19:30'),
    ] })
    const [line] = foodLines(c)
    expect(foodLines(c)).toHaveLength(1)
    expect(line.allowed).toBe(70000) // 9 h 30 min away in total: the 6 to 12 hour slab
    expect(line.reason).toMatch(/9 h 30 min/)
  })

  test('no journeys means no food lines', () => {
    expect(foodLines(makeClaim())).toEqual([])
  })

  test('free meals and stay: food is 0 under FREE_BOARD, and the amount that would have been paid is shown', () => {
    const base = test1Claim()
    const free = foodLines({ ...base, other: { ...base.other, freeMealsAndStay: true } })
    expect(free.map((l) => l.allowed)).toEqual([0, 0, 0])
    expect(free.map((l) => l.claimed)).toEqual([70000, 100000, 70000])
    expect(free[0].ruleId).toBe('FREE_BOARD')
    expect(free[0].reason).toMatch(/free meals and stay/i)
  })

  test('each line names its day, rule and a reason in plain words', () => {
    const first = foodLines(test1Claim())[0]
    expect(first.id).toBe('food:2026-01-18')
    expect(first.category).toBe('food')
    expect(first.ruleId).toBe('FOOD_SLAB')
    expect(first.reason).toBe('Away 10 h 0 min on 18.01.2026 (6 to 12 hours) → 70% of Rs 1,000.00 = Rs 700.00')
    expect(foodLines(sameDay('09:00', '13:00'))[0].reason).toMatch(/under 6 hours.*30%/)
    expect(foodLines(sameDay('08:00', '20:01'))[0].reason).toMatch(/over 12 hours.*100%/)
  })
})
