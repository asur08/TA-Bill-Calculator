/** Is the medical claim complete enough to work out? Each problem names its box. */
import { formatDate, isLocalDate } from '../datetime'
import type { ValidationError } from '../types'
import type { RateBook } from './cghsTypes'
import { CITY_NOT_LOADED, cityTier, listOn, type CghsCity } from './rateList'
import type { MedClaim } from './types'

const blank = (s: string) => s.trim() === ''

export function validateMed(c: MedClaim, book: RateBook, cities: CghsCity[]): ValidationError[] {
  const errors: ValidationError[] = []
  const err = (field: string, message: string) => errors.push({ field, message })
  const o = c.officer
  if (blank(o.name)) err('officer.name', "Enter the officer's name")
  if (blank(o.designation)) err('officer.designation', 'Enter the designation')
  if (blank(o.headquarters)) err('officer.headquarters', 'Enter the headquarters')
  if (!Number.isInteger(o.payLevel) || o.payLevel < 1 || o.payLevel > 18) err('officer.payLevel', 'Pay level must be a whole number from 1 to 18')
  if (!Number.isInteger(o.basicPay) || o.basicPay <= 0) err('officer.basicPay', 'Enter the basic pay')
  if (blank(c.cardNo)) err('cardNo', c.scheme === 'cghs' ? 'Enter your CGHS card number' : 'Enter your CS(MA) identity number')
  if (blank(c.hospitalName)) err('hospitalName', "Enter the hospital's name")
  const list = listOn(book, c.rateListDate)
  if (!list) err('rateListDate', `The CGHS rate list of ${c.rateListDate ? formatDate(c.rateListDate) : '(none)'} is not in this app. Ask your accounts section.`)
  if (blank(c.city)) err('city', 'Choose the city')
  else if (list && cityTier(cities, list, c.city) === null) err('city', CITY_NOT_LOADED)
  if (c.visit === 'opd') {
    if (!isLocalDate(c.opdDate)) err('opdDate', 'Enter the date of the OPD visit')
  } else {
    if (!isLocalDate(c.admitted)) err('admitted', 'Enter the date of admission')
    if (!isLocalDate(c.discharged)) err('discharged', 'Enter the date of discharge')
    else if (isLocalDate(c.admitted) && c.discharged < c.admitted) err('discharged', 'Discharge cannot be before admission')
  }
  if (c.items.length === 0) err('items', 'Add the items of the hospital bill')
  c.items.forEach((it, i) => {
    const f = (k: string) => `items.${i}.${k}`
    if (it.kind === 'cghs') {
      if (blank(it.code)) err(f('code'), 'Find the CGHS code')
      else if (list && !list.codes[it.code.trim().toUpperCase()]) err(f('code'), `${it.code.trim().toUpperCase()} is not in the CGHS rate list of ${formatDate(list.effectiveFrom)}`)
    } else if (blank(it.description)) err(f('description'), 'Enter what this item is')
    if (!Number.isInteger(it.qty) || it.qty < 1 || it.qty > 365) err(f('qty'), 'Enter the quantity or days')
    if (!Number.isInteger(it.billed) || it.billed <= 0) err(f('billed'), 'Enter the amount on the bill')
    if (it.date !== '' && !isLocalDate(it.date)) err(f('date'), 'Enter a valid date, or leave it blank')
  })
  if (!Number.isInteger(c.advance) || c.advance < 0) err('advance', 'Enter the advance, or 0')
  if (!isLocalDate(c.submittedOn)) err('submittedOn', 'Enter the date of submitting the claim')
  return errors
}
