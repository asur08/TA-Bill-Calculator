import { describe, expect, test } from 'vitest'
import { isMedClaim, medCodec, medFileName } from './medCodec'
import { ltcCodec } from './ltcCodec'
import { printedOf } from './kindCodec'
import { calculateMedical } from '../rules/medical'
import { medItem, referralClaim, testRateBook } from '../rules/medical/fixtures'
import { calculateLtc } from '../rules/ltc'
import { ltcHomeTownClaim } from '../rules/ltc/fixtures'

const text = (c = referralClaim()) => medCodec.encode({ v: 1, claim: c, printed: printedOf(calculateMedical(c, testRateBook())) })

describe('the .medbill file', () => {
  test('round trip', () => {
    const r = medCodec.decode(text())
    expect(r.ok && r.payload.claim).toEqual(referralClaim())
  })
  test('an LTC bill is told apart', () => {
    const l = ltcCodec.encode({ v: 1, claim: ltcHomeTownClaim(), printed: printedOf(calculateLtc(ltcHomeTownClaim())) })
    expect(medCodec.decode(l)).toEqual({ ok: false, reason: 'otherKind', otherKind: 'ltc' })
  })
  test('values outside their lists are refused', () => {
    const c = referralClaim()
    expect(isMedClaim(c)).toBe(true)
    expect(isMedClaim({ ...c, items: [medItem({ group: 'massage' as never })] })).toBe(false)
    expect(isMedClaim({ ...c, treatment: { ...c.treatment, tier: 'IV' } })).toBe(false)
    expect(isMedClaim({ ...c, treatment: { ...c.treatment, wardTaken: 'suite' } })).toBe(false)
    expect(isMedClaim({ ...c, patient: { ...c.patient, relation: 'cousin' } })).toBe(false)
    expect(medCodec.decode(text({ ...c, items: [medItem({ amountPaid: -1 })] })).ok).toBe(false)
  })
  test('the file name has no patient name and no illness', () => {
    const c = referralClaim({ patient: { ...referralClaim().patient, name: 'QQNAME' }, treatment: { ...referralClaim().treatment, diagnosis: 'ZZSECRET' } })
    const name = medFileName(c)
    expect(name).toBe('MED-E2001-2026-06-01.medbill')
    expect(name).not.toMatch(/QQNAME|ZZSECRET/)
  })
})
