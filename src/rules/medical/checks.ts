/** Warnings on a medical claim. They never change an amount. */
import { daysBetween, formatDate } from '../datetime'
import { formatRupees, type Paise } from '../money'
import type { MedLine, MedStay, MedWarning } from './result'
import { HIGH_BILL_FACTOR, type MedSettings } from './settings'
import type { MedClaim } from './types'

export function medWarnings(c: MedClaim, lines: MedLine[], stay: MedStay | null, total: Paise, settings: MedSettings): MedWarning[] {
  const out: MedWarning[] = []
  if (stay?.packageDays && stay.packageCode && stay.days > stay.packageDays) {
    out.push({ code: 'MED_BEYOND_PACKAGE', message: `Stay of ${stay.days} days is ${stay.days - stay.packageDays} days beyond the ${stay.packageDays}-day package of ${stay.packageCode}: the checker decides those days (TO CONFIRM)` })
  }
  const seen = new Map<string, number>()
  for (const l of lines) if (l.code) seen.set(`${l.code}|${l.date}`, (seen.get(`${l.code}|${l.date}`) ?? 0) + 1)
  for (const [key, n] of seen) {
    if (n < 2) continue
    const [code, date] = key.split('|')
    out.push({ code: 'MED_SAME_CODE_DATE', message: `${code} is used ${n} times on ${date ? formatDate(date) : 'the same date'}: check it is not billed twice` })
  }
  for (const l of lines) {
    if (l.rate !== null && l.rate > 0 && l.claimed > HIGH_BILL_FACTOR * l.rate * l.qty) {
      out.push({ code: 'MED_HIGH_BILL', message: `${l.code}: billed ${formatRupees(l.claimed)} is more than ${HIGH_BILL_FACTOR} times the CGHS amount ${formatRupees(l.rate * l.qty)}` })
    }
  }
  const end = c.visit === 'opd' ? c.opdDate : c.discharged
  if (settings.timeLimitDays !== null && end && c.submittedOn && daysBetween(end, c.submittedOn) > settings.timeLimitDays) {
    out.push({ code: 'MED_LATE', message: `Submitted more than ${settings.timeLimitDays} days after ${c.visit === 'opd' ? 'the visit' : 'discharge'}` })
  }
  const day = c.submittedOn || c.createdOn
  const limit = settings.approvalLimits.filter((a) => a.from <= day && total > a.above).sort((a, b) => b.above - a.above)[0]
  if (limit) out.push({ code: 'MED_APPROVAL', message: `A claim above ${formatRupees(limit.above)} needs the approval of ${limit.approver}` })
  return out
}
