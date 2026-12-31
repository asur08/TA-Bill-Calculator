import { describe, expect, test } from 'vitest'
import { ltcEntryFrom, type LtcEntry } from './ltcEntry'
import { ltcRegisterIssues } from './ltcChecks'
import { calculateLtc, type LtcClaim } from '../rules/ltc'
import { ltcHomeTownClaim, ltcJourney } from '../rules/ltc/fixtures'

const at = (claimId: string, day: string, o: Partial<LtcClaim> = {}): LtcEntry => {
  const c = ltcHomeTownClaim({
    claimId, leave: { from: day, to: day, kind: 'EL' }, submittedOn: day,
    journeys: [ltcJourney({ departure: `${day}T10:00` })], ...o,
  })
  const r = calculateLtc(c)
  return ltcEntryFrom(c, r, `${day}T12:00`)
}

describe('LTC register checks', () => {
  test('two home town LTCs in the same half of a block', () => {
    const issues = ltcRegisterIssues([at('L1', '2026-03-01'), at('L2', '2027-06-01')])
    expect(issues.map((i) => i.message)).toEqual(['R. Pillai: two home town LTCs in block 2026–2029, first half (L1, L2)'])
    expect(ltcRegisterIssues([at('L1', '2026-03-01'), at('L2', '2028-06-01', { encash: false })])).toEqual([])
  })

  test('two anywhere-in-India LTCs in a block', () => {
    const ai = { ltcType: 'allIndia' as const, destination: 'Jaipur', encash: false }
    expect(ltcRegisterIssues([at('L1', '2026-03-01', ai), at('L2', '2029-06-01', ai)]).map((i) => i.message))
      .toEqual(['R. Pillai: two anywhere-in-India LTCs in block 2026–2029 (L1, L2)'])
  })

  test('leave encashed with LTC over 60 days', () => {
    const e = { homeTown: 0, allIndia: 0, homeTownThisHalf: false, encashedDays: 50 }
    const issues = ltcRegisterIssues([at('L1', '2026-03-01', { earlier: e }), at('L2', '2028-06-01', { earlier: e })])
    expect(issues.some((i) => /adds up to 70 days \(limit 60\)/.test(i.message))).toBe(true)
  })

  test('two officers are not mixed up', () => {
    const other = { officer: { ...ltcHomeTownClaim().officer, employeeId: 'E9', name: 'B. Nair' } }
    expect(ltcRegisterIssues([at('L1', '2026-03-01'), at('L2', '2026-06-01', other)])).toEqual([])
  })
})
