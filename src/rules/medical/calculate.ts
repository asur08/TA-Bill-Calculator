/** Work out a medical claim. Pure: the same claim and rate list always give the same result. */
import { daysBetween } from '../datetime'
import { emptyResult, finishResult, type KindFlag, type KindResult, type KindWarning } from '../kinds/common'
import type { ChecklistItem } from '../types'
import { itemLines } from './items'
import { MED_RATES_VERSION, MED_TIME_LIMIT_DAYS } from './medRates'
import { findItem, type RateBook } from './rateBook'
import { MED_RULES } from './rules'
import { PATIENT_NAMES, type MedClaim } from './types'
import { validateMed } from './validate'

export const MED_ENGINE_VERSION = '1.0.0'

/** Days in hospital: discharge minus admission, at least 1 (day care); 0 when there was no admission. */
export function stayDays(c: MedClaim): number {
  const t = c.treatment
  if (t.type === 'opd' || !t.admitted || !t.discharged) return 0
  return Math.max(1, daysBetween(t.admitted, t.discharged))
}

const wholeClaim = (id: string, rule: string, question: string): KindFlag => ({
  id, lineIds: '*', rule, question, provisional: 'allow', restricted: {},
  options: [{ choice: 'allow', label: 'Pay this claim', amount: 0 }, { choice: 'restrict', label: 'Do not pay', amount: 0 }],
})

export function treatmentChecks(c: MedClaim, book: RateBook): { flags: KindFlag[]; warnings: KindWarning[] } {
  const t = c.treatment
  const flags: KindFlag[] = []
  const warnings: KindWarning[] = []
  if (t.type === 'emergency' && !t.empanelled && !t.emergencyCertificate) {
    flags.push(wholeClaim('emergency', MED_RULES.emergency, 'No emergency certificate from the hospital. Accept this as an emergency?'))
  }
  if (t.type === 'referral' && !t.empanelled) flags.push(wholeClaim('referral', MED_RULES.referral, 'Referred, but the hospital is not on the CGHS list. Pay this claim?'))
  if (t.type === 'referral' && t.referralNo.trim() === '') warnings.push({ code: 'MED_REFERRAL_NO', severity: 'warning', message: 'No CGHS referral number entered: attach the referral slip.' })
  if (['father', 'mother', 'other'].includes(c.patient.relation) && !c.patient.dependent) {
    flags.push(wholeClaim('dependent', MED_RULES.dependent, `${PATIENT_NAMES[c.patient.relation]} not declared dependent. Pay this claim?`))
  }
  const days = stayDays(c)
  for (const it of c.items.filter((i) => i.group === 'package')) {
    const d = findItem(book, it.code)?.packageDays
    if (d && days > d) {
      warnings.push({ code: 'MED_LONG_STAY', severity: 'warning', message: `Stay of ${days} days is longer than the ${d}-day package. Extra days are paid only as room rent and items, with the hospital's reasons.` })
    }
  }
  if (t.type !== 'opd' && t.discharged && c.submittedOn && daysBetween(t.discharged, c.submittedOn) > MED_TIME_LIMIT_DAYS) {
    warnings.push({ code: 'MED_LATE', severity: 'warning', message: `The claim is submitted more than ${MED_TIME_LIMIT_DAYS} days after discharge. A late claim needs the condoning of the delay: check.` })
  }
  if (c.advance > 0) warnings.push({ code: 'MED_ADVANCE', severity: 'info', message: "Medical advance is up to 90% of the hospital's estimate." })
  return { flags, warnings }
}

export function medChecklist(c: MedClaim): ChecklistItem[] {
  const t = c.treatment
  const items: ChecklistItem[] = [{ id: 'form', text: 'Medical claim form, signed' }, { id: 'card', text: 'Copy of the CGHS card' }]
  if (t.type !== 'opd') items.push({ id: 'discharge', text: 'Discharge summary' })
  items.push({ id: 'bill', text: 'Final hospital bill with item-wise break-up, and payment receipts' })
  if (c.items.some((i) => i.group === 'medicine')) items.push({ id: 'prescriptions', text: 'Prescriptions and pharmacy bills' })
  if (t.type === 'emergency') items.push({ id: 'emergency', text: 'Emergency certificate from the hospital' })
  if (t.type === 'referral') items.push({ id: 'referral', text: 'CGHS referral slip' })
  if (['father', 'mother', 'other'].includes(c.patient.relation)) items.push({ id: 'dependent', text: 'Dependence declaration' })
  return items
}

export function medRatesVersion(book: RateBook): string {
  return `${MED_RATES_VERSION}; CGHS list ${book.version}`
}

export function calculateMedical(c: MedClaim, book: RateBook): KindResult {
  const errors = validateMed(c, book)
  if (errors.length > 0) return emptyResult(errors, MED_ENGINE_VERSION, medRatesVersion(book))
  const items = itemLines(c, book)
  const checks = treatmentChecks(c, book)
  return finishResult({
    lines: items.lines,
    flags: [...items.flags, ...checks.flags],
    warnings: [...items.warnings, ...checks.warnings],
    checklist: medChecklist(c),
    advance: c.advance,
    decisions: c.decisions,
    engineVersion: MED_ENGINE_VERSION,
    ratesVersion: medRatesVersion(book),
  })
}
