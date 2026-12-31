import { describe, expect, test } from 'vitest'
import { ltcHomeTownClaim, ltcJourney } from './fixtures'
import { calculateLtc, LTC_ENGINE_VERSION } from './calculate'

describe('calculateLtc', () => {
  test('the home town test claim end to end', () => {
    const r = calculateLtc(ltcHomeTownClaim())
    expect(r.errors).toEqual([])
    expect(r.lines.map((l) => [l.id, l.allowed])).toEqual([['fare:j1', 330000], ['fare:j2', 330000], ['encash', 2996733]])
    expect(r.totalAllowedExact).toBe(3656733)
    expect(r.totalAllowed).toBe(3656700)
    expect(r.netPayable).toBe(3656700)
    expect(r.provisional).toBe(false)
    expect(r.engineVersion).toBe(LTC_ENGINE_VERSION)
    const ids = r.checklist.map((i) => i.id)
    expect(ids).toEqual(expect.arrayContaining(['tickets', 'leave', 'ltcType', 'family', 'encash']))
    expect(ids).not.toContain('boarding')
    expect(ids).not.toContain('advance')
  })

  test('a non-dependent father is provisional until decided', () => {
    const base = ltcHomeTownClaim()
    const ids = ['m1', 'm2', 'm3', 'm4']
    const c = ltcHomeTownClaim({
      encash: false,
      members: [...base.members, { id: 'm4', relation: 'father', name: 'K. Pillai', age: 70, dependent: false }],
      journeys: [ltcJourney({ memberIds: ids, fare: 400000 }), ltcJourney({ id: 'j2', from: 'Madurai', to: 'Kochi', departure: '2026-05-10T21:00', memberIds: ids, fare: 400000 })],
    })
    const before = calculateLtc(c)
    expect(before.provisional).toBe(true)
    expect(before.totalAllowed).toBe(800000)
    const after = calculateLtc({ ...c, decisions: { 'member:m4': 'restrict' } })
    expect(after.provisional).toBe(false)
    expect(after.totalAllowed).toBe(600000)
  })

  test('the block question restricted pays nothing', () => {
    const c = ltcHomeTownClaim({ earlier: { homeTown: 0, allIndia: 0, homeTownThisHalf: true, encashedDays: 0 }, decisions: { block: 'restrict' } })
    expect(calculateLtc(c).totalAllowed).toBe(0)
  })

  test('air travel adds boarding passes; an advance adds its order and is taken off', () => {
    const c = ltcHomeTownClaim({
      officer: { ...ltcHomeTownClaim().officer, payLevel: 10 }, encash: false, advance: 500000, advanceDrawnOn: '2026-04-25',
      journeys: [ltcJourney({ mode: 'air', travelClass: 'economy', to: 'Madurai', fare: 900000, bookingChannel: 'airline' })],
    })
    const r = calculateLtc(c)
    expect(r.checklist.map((i) => i.id)).toEqual(expect.arrayContaining(['boarding', 'advance']))
    expect(r.netPayable).toBe(400000)
  })

  test('an incomplete claim gives errors and no lines', () => {
    const r = calculateLtc(ltcHomeTownClaim({ journeys: [] }))
    expect(r.errors.length).toBeGreaterThan(0)
    expect(r.lines).toEqual([])
  })

  test('the same claim gives the same result', () => {
    expect(calculateLtc(ltcHomeTownClaim())).toEqual(calculateLtc(ltcHomeTownClaim()))
  })
})
