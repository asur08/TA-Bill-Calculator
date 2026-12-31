/** What the printed medical claim says, as plain data (a standard layout until the office form is supplied). */
import { formatDate, formatRupees } from '../../../rules'
import type { KindResult } from '../../../rules/kinds/common'
import {
  cghsRate, CODED_GROUPS, findItem, HOSPITAL_KIND_NAMES, PATIENT_NAMES, rateContextOf, stayDays, TREATMENT_NAMES, WARD_NAMES, wardOf,
  type MedClaim, type RateBook,
} from '../../../rules/medical'
import { totalsOf } from '../../kinds/KindTotals'

type Pair = { label: string; value: string }
export interface MedFormModel {
  title: string
  subtitle: string
  officer: Pair[]
  patient: Pair[]
  treatment: Pair[]
  items: { n: number; item: string; code: string; qty: number; paid: string; cghsRate: string; allowed: string }[]
  totals: Pair[]
  certificates: string[]
}

export const MED_CERTIFICATES = [
  'Certified that the patient is a member of my family and wholly dependent on me (where not self).',
  'Certified that the treatment was taken in an emergency / on CGHS referral as stated above, and the bills attached are genuine.',
  'Certified that I have not claimed and will not claim this amount from any other source (insurance or otherwise), or the amount received is stated.',
  'Certified that the amounts claimed were actually paid by me.',
]

export function medFormOf(c: MedClaim, r: KindResult, book: RateBook): MedFormModel {
  const o = c.officer
  const t = c.treatment
  const ctx = rateContextOf(c)
  const lineOf = (id: string) => r.lines.find((l) => l.id === `item:${id}`)
  return {
    title: 'MEDICAL REIMBURSEMENT CLAIM (CGHS) — SERVING EMPLOYEE',
    subtitle: 'Layout TO CONFIRM against the office form',
    officer: [
      { label: 'Name', value: o.name }, { label: 'Designation', value: o.designation }, { label: 'Employee ID', value: o.employeeId },
      { label: 'Pay level', value: String(o.payLevel) }, { label: 'Basic pay', value: formatRupees(o.basicPay) },
      { label: 'CGHS card number', value: c.cghsCardNo }, { label: 'Claim ID', value: c.claimId },
    ],
    patient: [
      { label: 'Patient', value: PATIENT_NAMES[c.patient.relation] }, { label: 'Name', value: c.patient.name }, { label: 'Age', value: String(c.patient.age) },
    ],
    treatment: [
      { label: 'Kind of treatment', value: TREATMENT_NAMES[t.type] },
      { label: 'Hospital', value: `${t.hospitalName}, ${t.hospitalCity}` },
      { label: 'Hospital type', value: `${HOSPITAL_KIND_NAMES[t.hospitalKind]}, Tier ${t.tier}, ${t.empanelled ? 'on the CGHS list' : 'not on the CGHS list'}` },
      ...(t.type !== 'opd' ? [
        { label: 'Admitted', value: t.admitted ? formatDate(t.admitted) : '' },
        { label: 'Discharged', value: t.discharged ? `${formatDate(t.discharged)} (${stayDays(c)} ${stayDays(c) === 1 ? 'day' : 'days'})` : '' },
        { label: 'Ward taken', value: WARD_NAMES[t.wardTaken] },
        { label: 'Ward entitled', value: WARD_NAMES[wardOf(o.basicPay, t.admitted || c.submittedOn)] },
        { label: 'Ward used for rates', value: WARD_NAMES[ctx.ward] },
      ] : []),
      ...(t.type === 'referral' ? [{ label: 'CGHS referral number', value: t.referralNo }] : []),
      ...(t.diagnosis.trim() ? [{ label: 'Illness or treatment', value: t.diagnosis.trim() }] : []),
    ],
    items: c.items.map((it, i) => {
      const rateItem = CODED_GROUPS.includes(it.group) ? findItem(book, it.code) : undefined
      return {
        n: i + 1, item: it.description, code: it.code.trim(), qty: it.qty, paid: formatRupees(it.amountPaid),
        cghsRate: rateItem ? formatRupees(cghsRate(rateItem, ctx)) : '—', allowed: formatRupees(lineOf(it.id)?.allowed ?? 0),
      }
    }),
    totals: totalsOf(r),
    certificates: MED_CERTIFICATES,
  }
}

/** "Medical Bill - {officer} - {admission date}": the officer's name, never the patient's. */
export function medPrintTitle(c: MedClaim): string {
  const name = c.officer.name.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim()
  const day = c.treatment.admitted || c.submittedOn
  return ['Medical Bill', name, day ? formatDate(day) : ''].filter(Boolean).join(' - ')
}
