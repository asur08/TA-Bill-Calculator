import type { LocalDate } from '../../rules/datetime'
import { listFor, type MedClaim, type RateBook } from '../../rules/medical'
import { newId } from '../claimFactory'

export function newMedId(now: Date = new Date()): string {
  return newId(now).replace(/^TA-/, 'MED-')
}

/** The rate list in force on the claim's first date (the latest list until a date is entered). */
export function rateListDateFor(book: RateBook, date: LocalDate | ''): string {
  const latest = book.lists[book.lists.length - 1]?.effectiveFrom ?? ''
  return (date ? listFor(book, date)?.effectiveFrom : undefined) ?? latest
}

export function emptyMedClaim(today: LocalDate, claimId: string, book: RateBook | null): MedClaim {
  return {
    schemaVersion: 2, kind: 'medical', claimId, createdOn: today, submittedOn: today,
    officer: { name: '', designation: '', employeeId: '', payLevel: 7, basicPay: 0, headquarters: '' },
    scheme: 'cghs', cardNo: '', patient: 'self',
    hospitalType: 'NABH', hospitalName: '', city: '',
    visit: 'inpatient', admitted: '', discharged: '', opdDate: '', wardStayed: 'SEMI',
    rateListDate: book ? rateListDateFor(book, '') : '',
    items: [], advance: 0, decisions: {},
  }
}
