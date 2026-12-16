import { describe, expect, test } from 'vitest'
import { entryFrom, sameClaimContent } from './entry'
import { calculateClaim, DEFAULT_SETTINGS, ENGINE_VERSION, RATES_VERSION } from '../rules'
import { level5AirClaim, test1Claim } from '../rules/fixtures'

describe('entryFrom: what the register keeps when a bill is passed', () => {
  const claim = test1Claim()
  const entry = entryFrom(claim, calculateClaim(claim, DEFAULT_SETTINGS), '2026-01-25T10:30')

  test('officer, tour dates and the totals', () => {
    expect(entry).toMatchObject({
      claimId: 'TA-TEST-0001', passedAt: '2026-01-25T10:30',
      employeeId: 'E1001', officerName: 'Test Officer', designation: 'Superintendent', payLevel: 7,
      tourStart: '2026-01-18T14:00', tourEnd: '2026-01-20T10:00',
      totalClaimed: 570000, totalAllowed: 511900, advance: 0, netPayable: 511900,
    })
  })

  test('the lines as they were passed, and the versions used, so later rate changes never alter an old bill', () => {
    expect(entry.lines).toHaveLength(9)
    expect(entry.lines.find((l) => l.id === 'hotel:h1')!.allowed).toBe(187500)
    expect(entry.ratesVersion).toBe(RATES_VERSION)
    expect(entry.engineVersion).toBe(ENGINE_VERSION)
  })

  test('the whole claim is kept, with the decisions', () => {
    expect(entry.claim).toEqual(claim)
    expect(entry.decisions).toEqual({})
  })

  test('the warning count and the decisions recorded by the checker', () => {
    const c = level5AirClaim()
    const decided = { ...c, decisions: { [`${c.journeys[0].id}:L5_AIR`]: 'restrict' as const } }
    const e = entryFrom(decided, calculateClaim(decided, DEFAULT_SETTINGS), '2026-02-01T09:00')
    expect(e.decisions).toEqual({ [`${c.journeys[0].id}:L5_AIR`]: 'restrict' })
    expect(e.warningCount).toBe(calculateClaim(decided, DEFAULT_SETTINGS).warnings.length)
  })

  test('refuses a claim that could not be worked out', () => {
    const bad = { ...claim, journeys: [] }
    expect(() => entryFrom(bad, calculateClaim(bad, DEFAULT_SETTINGS), '2026-01-25T10:30')).toThrow(/worked out/i)
  })
})


describe('sameClaimContent: is this the very same bill, or another bill using the same claim ID?', () => {
  test('the same claim is the same, whatever order its fields were written in', () => {
    const a = test1Claim()
    const reordered = JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(a).reverse())))
    expect(sameClaimContent(a, reordered)).toBe(true)
  })

  test('the checker\'s decisions do not make it a different bill', () => {
    const c = level5AirClaim()
    expect(sameClaimContent(c, { ...c, decisions: { x: 'allow' } })).toBe(true)
  })

  test('another tour under the same claim ID is a different bill', () => {
    const a = test1Claim()
    const b = { ...a, journeys: [{ ...a.journeys[0], departure: '2026-03-01T09:00', arrival: '2026-03-01T17:00' }] }
    expect(sameClaimContent(a, b)).toBe(false)
    expect(sameClaimContent(a, { ...a, officer: { ...a.officer, name: 'Someone else' } })).toBe(false)
  })
})
