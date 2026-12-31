import { describe, expect, test } from 'vitest'
import { calculateMedical, MED_ENGINE_VERSION, stayDays, treatmentChecks } from './calculate'
import { referralClaim, testRateBook } from './fixtures'
import type { MedClaim } from './types'

const book = testRateBook()
const tr = (o: Partial<MedClaim['treatment']>, c = referralClaim()) => ({ ...c, treatment: { ...c.treatment, ...o } })
const codes = (c: MedClaim) => treatmentChecks(c, book).warnings.map((w) => w.code)

describe('calculateMedical', () => {
  test('the referral claim end to end', () => {
    const r = calculateMedical(referralClaim(), book)
    expect(r.errors).toEqual([])
    expect(r.totalAllowedExact).toBe(3248050)
    expect(r.totalAllowed).toBe(3248100)
    expect(r.netPayable).toBe(3248100)
    expect(r.provisional).toBe(false)
    expect(r.engineVersion).toBe(MED_ENGINE_VERSION)
    expect(r.warnings.map((w) => w.code)).toContain('MED_LONG_STAY')
    expect(r.checklist.map((i) => i.id)).toEqual(['form', 'card', 'discharge', 'bill', 'prescriptions', 'referral'])
  })

  test('an emergency with no certificate is a question for the whole claim', () => {
    const c = tr({ type: 'emergency', empanelled: false, emergencyCertificate: false })
    const r = calculateMedical(c, book)
    expect(r.provisional).toBe(true)
    expect(r.flags.map((f) => f.id)).toEqual(['emergency'])
    expect(calculateMedical({ ...c, decisions: { emergency: 'restrict' } }, book).totalAllowed).toBe(0)
    expect(r.checklist.map((i) => i.id)).toContain('emergency')
  })

  test('referral to a hospital not on the list, and a non-dependent parent', () => {
    expect(treatmentChecks(tr({ empanelled: false }), book).flags.map((f) => f.id)).toEqual(['referral'])
    const mother = referralClaim({ patient: { relation: 'mother', name: 'M', age: 70, dependent: false } })
    const f = treatmentChecks(mother, book).flags
    expect(f.map((x) => x.id)).toEqual(['dependent'])
    expect(f[0].question).toBe('Mother not declared dependent. Pay this claim?')
    expect(calculateMedical(mother, book).checklist.map((i) => i.id)).toContain('dependent')
  })

  test('warnings: no referral number, late claim, advance', () => {
    expect(codes(tr({ referralNo: '' }))).toContain('MED_REFERRAL_NO')
    expect(codes(referralClaim({ submittedOn: '2026-12-02' }))).not.toContain('MED_LATE')
    expect(codes(referralClaim({ submittedOn: '2026-12-03' }))).toContain('MED_LATE')
    expect(codes(referralClaim({ advance: 100000 }))).toContain('MED_ADVANCE')
  })

  test('days in hospital', () => {
    expect(stayDays(referralClaim())).toBe(4)
    expect(stayDays(tr({ discharged: '2026-06-01' }))).toBe(1)
    expect(stayDays(tr({ type: 'opd', admitted: '', discharged: '' }))).toBe(0)
  })

  test('a claim with errors has no lines; the result is the same each time', () => {
    expect(calculateMedical(referralClaim({ items: [] }), book).lines).toEqual([])
    expect(calculateMedical(referralClaim(), book)).toEqual(calculateMedical(referralClaim(), book))
  })
})
