/** Is the medical claim complete enough to work out? Each problem names its box. */
import { isLocalDate } from '../datetime'
import type { ValidationError } from '../types'
import { findItem, type RateBook } from './rateBook'
import type { MedClaim } from './types'

const blank = (s: string) => s.trim() === ''
const wholeIn = (n: number, lo: number, hi: number) => Number.isInteger(n) && n >= lo && n <= hi

export function validateMed(c: MedClaim, book: RateBook): ValidationError[] {
  const errors: ValidationError[] = []
  const err = (field: string, message: string) => errors.push({ field, message })
  const o = c.officer
  if (blank(o.name)) err('officer.name', "Enter the officer's name")
  if (blank(o.designation)) err('officer.designation', 'Enter the designation')
  if (blank(o.headquarters)) err('officer.headquarters', 'Enter the headquarters')
  if (!wholeIn(o.payLevel, 1, 18)) err('officer.payLevel', 'Pay level must be a whole number from 1 to 18')
  if (!Number.isInteger(o.basicPay) || o.basicPay <= 0) err('officer.basicPay', 'Enter the basic pay')
  if (blank(c.cghsCardNo)) err('cghsCardNo', 'Enter your CGHS card number')
  if (!wholeIn(c.patient.age, 0, 120)) err('patient.age', "Enter the patient's age")

  const t = c.treatment
  if (blank(t.hospitalName)) err('treatment.hospitalName', "Enter the hospital's name")
  if (blank(t.hospitalCity)) err('treatment.hospitalCity', "Enter the hospital's city")
  if (t.type !== 'opd') {
    if (!isLocalDate(t.admitted)) err('treatment.admitted', 'Enter the date of admission')
    if (!isLocalDate(t.discharged)) err('treatment.discharged', 'Enter the date of discharge')
    else if (isLocalDate(t.admitted) && t.discharged < t.admitted) err('treatment.discharged', 'Discharge cannot be before admission')
  }

  if (c.items.length === 0) err('items', 'Add the items of the hospital bill')
  c.items.forEach((it, i) => {
    const f = (k: string) => `items.${i}.${k}`
    if (blank(it.description)) err(f('description'), 'Enter what this item is')
    if (!Number.isInteger(it.amountPaid) || it.amountPaid <= 0) err(f('amountPaid'), 'Enter the amount paid')
    if (!wholeIn(it.qty, 1, 365)) err(f('qty'), 'Enter how many (or days)')
    if (!blank(it.code) && book.items.length > 0 && !findItem(book, it.code)) err(f('code'), 'This code is not in the CGHS rate list')
  })
  if (!Number.isInteger(c.advance) || c.advance < 0) err('advance', 'Enter the advance, or 0')
  if (!isLocalDate(c.submittedOn)) err('submittedOn', 'Enter the date of submitting the claim')
  return errors
}
