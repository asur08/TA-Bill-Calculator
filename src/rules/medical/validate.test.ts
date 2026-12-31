import { describe, expect, test } from 'vitest'
import { validateMed } from './validate'
import { medItem, referralClaim, testRateBook } from './fixtures'
import type { MedClaim } from './types'

const book = testRateBook()
const msgs = (c: MedClaim, b = book) => validateMed(c, b).map((e) => e.message)
const tr = (o: Partial<MedClaim['treatment']>) => referralClaim({ treatment: { ...referralClaim().treatment, ...o } })

describe('validateMed', () => {
  test('the test claim is complete', () => {
    expect(validateMed(referralClaim(), book)).toEqual([])
  })

  test('officer, card and patient', () => {
    const c = referralClaim()
    expect(msgs({ ...c, officer: { ...c.officer, name: '' } })).toContain("Enter the officer's name")
    expect(msgs({ ...c, cghsCardNo: ' ' })).toContain('Enter your CGHS card number')
    expect(msgs({ ...c, patient: { ...c.patient, age: 121 } })).toContain("Enter the patient's age")
  })

  test('hospital and dates', () => {
    expect(msgs(tr({ hospitalName: '' }))).toContain("Enter the hospital's name")
    expect(msgs(tr({ hospitalCity: '' }))).toContain("Enter the hospital's city")
    expect(msgs(tr({ admitted: '' }))).toContain('Enter the date of admission')
    expect(msgs(tr({ discharged: '' }))).toContain('Enter the date of discharge')
    expect(msgs(tr({ admitted: '2026-06-06' }))).toContain('Discharge cannot be before admission')
    expect(msgs(tr({ admitted: '2026-06-05' }))).toEqual([])
    expect(msgs(tr({ type: 'opd', admitted: '', discharged: '' }))).toEqual([])
  })

  test('bill items', () => {
    expect(msgs(referralClaim({ items: [] }))).toContain('Add the items of the hospital bill')
    expect(msgs(referralClaim({ items: [medItem({ description: '' })] }))).toContain('Enter what this item is')
    expect(msgs(referralClaim({ items: [medItem({ amountPaid: 0 })] }))).toContain('Enter the amount paid')
    expect(msgs(referralClaim({ items: [medItem({ qty: 0 })] }))).toContain('Enter how many (or days)')
    expect(msgs(referralClaim({ items: [medItem({ qty: 1.5 })] }))).toContain('Enter how many (or days)')
    expect(msgs(referralClaim({ items: [medItem({ code: 'ZZ-9' })] }))).toContain('This code is not in the CGHS rate list')
    const empty = { ...book, items: [] }
    expect(msgs(referralClaim({ items: [medItem({ code: 'ZZ-9' })] }), empty)).toEqual([])
  })

  test('the date of submitting', () => {
    expect(msgs(referralClaim({ submittedOn: '' as never }))).toContain('Enter the date of submitting the claim')
  })
})
