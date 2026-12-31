import { describe, expect, test } from 'vitest'
import { medFormOf, medPrintTitle } from './medForm'
import { calculateMedical } from '../../../rules/medical'
import { referralClaim, testRateBook } from '../../../rules/medical/fixtures'

describe('the printed medical claim', () => {
  const c = referralClaim()
  const m = medFormOf(c, calculateMedical(c, testRateBook()), testRateBook())

  test('items with the CGHS rate, totals and four certificates', () => {
    expect(m.title).toBe('MEDICAL REIMBURSEMENT CLAIM (CGHS) — SERVING EMPLOYEE')
    expect(m.items).toHaveLength(5)
    expect(m.items[0]).toEqual({ n: 1, item: 'Laparoscopic cholecystectomy', code: 'P-101', qty: 1, paid: 'Rs 35,000.00', cghsRate: 'Rs 27,000.00', allowed: 'Rs 27,000.00' })
    expect(m.items[4].cghsRate).toBe('—')
    expect(m.totals.map((t) => `${t.label} ${t.value}`)).toContain('Net payable Rs 32,481.00')
    expect(m.certificates).toHaveLength(4)
    expect(m.treatment.find((x) => x.label === 'Ward used for rates')?.value).toBe('Semi-private')
  })

  test("the print title uses the officer's name, never the patient's", () => {
    const t = medPrintTitle(referralClaim({ patient: { ...c.patient, name: 'QQNAME' } }))
    expect(t).toBe('Medical Bill - R. Pillai - 01.06.2026')
  })
})
