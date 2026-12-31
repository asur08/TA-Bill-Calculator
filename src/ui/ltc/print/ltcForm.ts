/** What the printed LTC claim says, as plain data (a standard Government of India layout until the office form is supplied). */
import { formatDate, formatDateTime, formatRupees } from '../../../rules'
import type { KindResult } from '../../../rules/kinds/common'
import { blockLabel, blockOf, LTC_TYPE_NAMES, RELATION_NAMES, type LtcClaim } from '../../../rules/ltc'
import { totalsOf } from '../../kinds/KindTotals'

export interface LtcFormModel {
  title: string
  subtitle: string
  officer: { label: string; value: string }[]
  ltc: { label: string; value: string }[]
  family: { n: number; name: string; relation: string; age: number }[]
  journeys: { n: number; date: string; from: string; to: string; mode: string; persons: number; fare: string; allowed: string; ticket: string }[]
  encashment: string | null
  totals: { label: string; value: string }[]
  declarations: string[]
  certificates: string[]
}

const MODE: Record<string, string> = { air: 'Air', train: 'Train', road: 'Road' }

export const LTC_CERTIFICATES = [
  'Certified that the journey was performed by me / my family members as stated above.',
  'Certified that my wife / husband is not employed in Government service, or, if employed, has not claimed the concession for the same members for this block.',
  'Certified that the family members for whom the concession is claimed are wholly dependent on me and residing with me.',
  'Certified that I have not already availed of the concession for the block / half-block for which it is now claimed.',
  'Certified that the fares claimed are for the class of accommodation actually used and not above my entitlement, or the excess is not claimed.',
]

export function ltcFormOf(c: LtcClaim, r: KindResult): LtcFormModel {
  const o = c.officer
  const first = c.journeys.map((j) => j.departure.slice(0, 10)).filter(Boolean).sort()[0]
  const block = first ? blockOf(first) : null
  const line = (id: string) => r.lines.find((l) => l.id === id)
  const enc = line('encash')
  return {
    title: 'CLAIM FOR LEAVE TRAVEL CONCESSION',
    subtitle: 'Central Civil Services (Leave Travel Concession) Rules, 1988 — layout TO CONFIRM against the office form',
    officer: [
      { label: 'Name', value: o.name },
      { label: 'Designation', value: o.designation },
      { label: 'Employee ID', value: o.employeeId },
      { label: 'Pay level', value: String(o.payLevel) },
      { label: 'Basic pay', value: formatRupees(o.basicPay) },
      { label: 'Headquarters', value: o.headquarters },
    ],
    ltc: [
      { label: 'Claim ID', value: c.claimId },
      { label: 'Type of LTC', value: LTC_TYPE_NAMES[c.ltcType] },
      { label: 'Declared home town', value: c.homeTown },
      ...(c.ltcType !== 'homeTown' ? [{ label: 'Place visited', value: c.destination }] : []),
      { label: 'Block', value: block ? (c.carriedOver ? `before ${blockLabel(block)} (carried over)` : `${blockLabel(block)}, ${block.half === 1 ? 'first' : 'second'} half`) : '' },
      { label: 'Leave', value: c.leave.from && c.leave.to ? `${c.leave.kind}, ${formatDate(c.leave.from)} to ${formatDate(c.leave.to)}` : '' },
      { label: 'Spouse in Government service', value: c.spouseGovtServant ? 'Yes' : 'No' },
    ],
    family: c.members.map((m, i) => ({ n: i + 1, name: m.name, relation: RELATION_NAMES[m.relation], age: m.age })),
    journeys: c.journeys.map((j, i) => ({
      n: i + 1, date: formatDateTime(j.departure), from: j.from, to: j.to, mode: MODE[j.mode], persons: j.memberIds.length,
      fare: formatRupees(j.fare), allowed: formatRupees(line(`fare:${j.id}`)?.allowed ?? 0), ticket: j.ticketNo,
    })),
    encashment: enc ? `${enc.label.replace(/^Leave encashment, /, '')}: ${formatRupees(enc.allowed)}` : null,
    totals: totalsOf(r),
    declarations: [
      `LTCs already used in this block: home town ${c.earlier.homeTown}, anywhere in India ${c.earlier.allIndia}.`,
      `Leave encashed with LTC before (whole career): ${c.earlier.encashedDays} days.`,
    ],
    certificates: LTC_CERTIFICATES,
  }
}

/** Page title while printing, used by browsers as the PDF's file name: "LTC Bill - R. Pillai - 02.05.2026". */
export function ltcPrintTitle(c: LtcClaim): string {
  const name = c.officer.name.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim()
  const first = c.journeys.map((j) => j.departure.slice(0, 10)).filter(Boolean).sort()[0] ?? c.submittedOn
  return ['LTC Bill', name, first ? formatDate(first) : ''].filter(Boolean).join(' - ')
}
