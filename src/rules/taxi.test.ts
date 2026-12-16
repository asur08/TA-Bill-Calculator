import { describe, expect, test } from 'vitest'
import { taxiLines } from './taxi'
import { makeClaim, test1Claim } from './fixtures'
import type { Claim, TaxiDay } from './types'

const day = (o: Partial<TaxiDay> = {}): TaxiDay => ({ id: 't1', date: '2026-01-18', amount: 30000, vehicleNo: 'KA01AB1234', ...o })
const claimWith = (level: number, ...days: Partial<TaxiDay>[]): Claim =>
  makeClaim({ officer: { payLevel: level }, localTaxi: days.map((d, i) => day({ id: `t${i + 1}`, ...d })) })
const allowed = (c: Claim) => taxiLines(c).map((l) => l.allowed)

describe('local taxi (OM para 2 E(i), E(iii))', () => {
  test('spec test 1: Level 7, Rs 300 a day for 3 days gives 281.25 × 3 = 843.75', () => {
    expect(allowed(test1Claim())).toEqual([28125, 28125, 28125])
  })

  test('spec test 4: free meals and stay do not stop the taxi', () => {
    const c = test1Claim()
    expect(allowed({ ...c, other: { ...c.other, freeMealsAndStay: true } })).toEqual([28125, 28125, 28125])
  })

  test('an amount below the daily limit is allowed in full', () => {
    expect(allowed(claimWith(7, { amount: 20000 }))).toEqual([20000])
  })

  test('Levels 9-11 get 422.50, Level 5 gets 141.25', () => {
    expect(allowed(claimWith(10, { amount: 50000 }))).toEqual([42250])
    expect(allowed(claimWith(5, { amount: 50000 }))).toEqual([14125])
  })

  test('each day uses the limit in force on that day (31.12.2023 then 01.01.2024)', () => {
    expect(allowed(claimWith(10, { date: '2023-12-31', amount: 50000 }, { date: '2024-01-01', amount: 50000 }))).toEqual([33800, 42250])
  })

  test('Level 12-13: up to 50 km a day at the actual amount', () => {
    expect(allowed(claimWith(13, { amount: 200000, km: 40 }))).toEqual([200000])
    expect(allowed(claimWith(13, { amount: 200000, km: 50 }))).toEqual([200000])
  })

  test('Level 12-13: over 50 km the amount is cut in proportion to 50 km', () => {
    const [line] = taxiLines(claimWith(12, { amount: 200000, km: 80 }))
    expect(line.allowed).toBe(125000)
    expect(line.ruleId).toBe('TAXI_50KM')
    expect(line.reason).toMatch(/80 km.*50 km/)
  })

  test('Level 12-13 with no km entered: the actual amount, and the reason says km was not entered', () => {
    const [line] = taxiLines(claimWith(13, { amount: 200000 }))
    expect(line.allowed).toBe(200000)
    expect(line.reason).toMatch(/km not entered/i)
  })

  test('Level 14 and above: AC taxi at actual cost', () => {
    const [line] = taxiLines(claimWith(14, { amount: 900000 }))
    expect(line.allowed).toBe(900000)
    expect(line.ruleId).toBe('TAXI_ACTUAL')
  })

  test('lines carry id, date, label, claimed amount and the limit rule', () => {
    const [line] = taxiLines(claimWith(7, { amount: 30000 }))
    expect(line).toMatchObject({ id: 'taxi:t1', category: 'taxi', date: '2026-01-18', claimed: 30000, ruleId: 'TAXI_LIMIT' })
    expect(line.label).toMatch(/18\.01\.2026.*KA01AB1234/)
    expect(line.reason).toBe('Paid Rs 300.00; daily limit Rs 281.25 → Rs 281.25 (Level 7)')
  })

  test('no taxi days means no lines', () => {
    expect(taxiLines(makeClaim())).toEqual([])
  })
})
