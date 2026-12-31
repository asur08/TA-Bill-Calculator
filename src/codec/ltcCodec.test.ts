import { describe, expect, test } from 'vitest'
import { isLtcClaim, ltcCodec, ltcFileName } from './ltcCodec'
import { printedOf } from './kindCodec'
import { encodeBill, snapshotOf } from './codec'
import { calculateLtc } from '../rules/ltc'
import { ltcHomeTownClaim, ltcJourney } from '../rules/ltc/fixtures'
import { calculateClaim, DEFAULT_SETTINGS } from '../rules'
import { test1Claim } from '../rules/fixtures'

const text = (c = ltcHomeTownClaim()) => ltcCodec.encode({ v: 1, claim: c, printed: printedOf(calculateLtc(c)) })

describe('the .ltcbill file', () => {
  test('round trip of the test claim', () => {
    const r = ltcCodec.decode(text())
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.payload.claim).toEqual(ltcHomeTownClaim())
  })

  test('decisions inside a file are dropped', () => {
    const r = ltcCodec.decode(text(ltcHomeTownClaim({ decisions: { block: 'allow' } })))
    expect(r.ok && r.payload.strippedDecisions).toBe(1)
    expect(r.ok && r.payload.claim.decisions).toEqual({})
  })

  test('a TA bill is told apart', () => {
    const ta = encodeBill({ v: 1, claim: test1Claim(), printed: snapshotOf(calculateClaim(test1Claim(), DEFAULT_SETTINGS)) })
    expect(ltcCodec.decode(ta)).toEqual({ ok: false, reason: 'otherKind', otherKind: 'tour' })
  })

  test('a value outside its list makes the file damaged', () => {
    const bad = ltcHomeTownClaim({ journeys: [ltcJourney({ mode: 'ship' as never })] })
    expect(ltcCodec.decode(text(bad)).ok).toBe(false)
    expect(isLtcClaim(bad)).toBe(false)
    expect(isLtcClaim({ ...ltcHomeTownClaim(), ltcType: 'abroad' })).toBe(false)
    expect(isLtcClaim({ ...ltcHomeTownClaim(), members: [{ id: 'm1', relation: 'cousin', name: 'x', age: 3, dependent: true }] })).toBe(false)
    expect(isLtcClaim({ ...ltcHomeTownClaim(), advance: -1 })).toBe(false)
    expect(isLtcClaim({ ...ltcHomeTownClaim(), leave: { from: '2026-02-30', to: '', kind: '' } })).toBe(false)
    expect(isLtcClaim(ltcHomeTownClaim())).toBe(true)
  })

  test('the file name uses the employee ID and the first journey date', () => {
    expect(ltcFileName(ltcHomeTownClaim())).toBe('LTC-E2001-2026-05-02.ltcbill')
    const c = ltcHomeTownClaim()
    expect(ltcFileName({ ...c, officer: { ...c.officer, employeeId: '', name: 'R. Pillai' }, journeys: [] })).toBe('LTC-R._Pillai-2026-05-20.ltcbill')
  })
})
