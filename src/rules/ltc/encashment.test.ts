import { describe, expect, test } from 'vitest'
import { ltcHomeTownClaim } from './fixtures'
import { encashmentLine } from './encashment'

const earlier = (encashedDays: number) => ({ homeTown: 0, allIndia: 0, homeTownThisHalf: false, encashedDays })

describe('leave encashment', () => {
  test('10 days of (basic + DA) ÷ 30', () => {
    const r = encashmentLine(ltcHomeTownClaim())
    expect(r.line).toMatchObject({ id: 'encash', group: 'encashment', label: 'Leave encashment, 10 days', claimed: 2996733, allowed: 2996733 })
    expect(r.line!.reason).toBe('(Basic Rs 56,900.00 + DA 58% Rs 33,002.00) ÷ 30 × 10 days')
    expect(r.warnings.map((w) => w.code)).toEqual(['LTC_DA_STALE', 'LTC_ENCASH_BALANCE'])
    expect(r.warnings[0].severity).toBe('decision')
  })

  test('only what is left of the 60 days', () => {
    expect(encashmentLine(ltcHomeTownClaim({ earlier: earlier(55) })).line?.allowed).toBe(1498367)
    const r = encashmentLine(ltcHomeTownClaim({ earlier: earlier(60) }))
    expect(r.line).toBeNull()
    expect(r.warnings.map((w) => w.code)).toEqual(['LTC_ENCASH_MAX'])
  })

  test('no encashment asked: nothing', () => {
    expect(encashmentLine(ltcHomeTownClaim({ encash: false }))).toEqual({ line: null, warnings: [] })
  })

  test('DA in the table: no stale warning', () => {
    const r = encashmentLine(ltcHomeTownClaim({ leave: { from: '2025-09-01', to: '2025-09-05', kind: 'EL' } }))
    expect(r.warnings.map((w) => w.code)).toEqual(['LTC_ENCASH_BALANCE'])
  })
})
