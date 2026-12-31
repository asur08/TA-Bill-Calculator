/** Each item of the hospital bill, paid up to its CGHS rate (or flagged when the app cannot judge it). */
import type { KindFlag, KindLine, KindWarning } from '../kinds/common'
import { formatRupees, type Paise } from '../money'
import { HOSPITAL_FACTOR, ICU_PER_DAY, lowerWard, ROOM_RENT_PER_DAY, TIER_FACTOR, WARD_FACTOR, wardOf } from './medRates'
import { findItem, type RateBook, type RateItem } from './rateBook'
import { MED_RULES } from './rules'
import { CODED_GROUPS, HOSPITAL_KIND_NAMES, WARD_NAMES, type HospitalKind, type MedClaim, type MedItem, type Tier, type TreatmentType, type Ward } from './types'

export interface RateContext { tier: Tier; hospitalKind: HospitalKind; empanelled: boolean; type: TreatmentType; ward: Ward }

export const NO_RATEBOOK_TEXT = 'The CGHS rate list has not been added yet. Amounts are shown as claimed and every item needs a decision.'

const dateOf = (c: MedClaim) => c.treatment.admitted || c.submittedOn

export function rateContextOf(c: MedClaim): RateContext {
  const t = c.treatment
  return { tier: t.tier, hospitalKind: t.hospitalKind, empanelled: t.empanelled, type: t.type, ward: lowerWard(wardOf(c.officer.basicPay, dateOf(c)), t.wardTaken) }
}

/** One unit: base × city × hospital type × (ward, when the item depends on it). A hospital not on the CGHS list counts as non-NABH. */
export function cghsRate(item: RateItem, ctx: RateContext): Paise {
  const kind: HospitalKind = ctx.empanelled ? ctx.hospitalKind : 'nonNabh'
  const ward = item.wardAdjust ? WARD_FACTOR[ctx.ward] : 1
  return Math.round(item.rate * TIER_FACTOR[ctx.tier] * HOSPITAL_FACTOR[kind] * ward)
}

const labelOf = (it: MedItem) => (it.code.trim() ? `${it.description} (${it.code.trim()} × ${it.qty})` : `${it.description} (× ${it.qty})`)

function perDay(it: MedItem, limit: Paise): Paise {
  return Math.min(Math.min(Math.round(it.amountPaid / it.qty), limit) * it.qty, it.amountPaid)
}

export function itemLines(c: MedClaim, book: RateBook): { lines: KindLine[]; flags: KindFlag[]; warnings: KindWarning[] } {
  const ctx = rateContextOf(c)
  const lines: KindLine[] = []
  const flags: KindFlag[] = []
  const warnings: KindWarning[] = []
  const entitled = wardOf(c.officer.basicPay, dateOf(c))
  if (c.treatment.type !== 'opd' && ctx.ward !== c.treatment.wardTaken) {
    warnings.push({ code: 'MED_WARD_ABOVE', severity: 'warning', message: `Stayed in a ${WARD_NAMES[c.treatment.wardTaken]} ward; entitled to ${WARD_NAMES[entitled]}. Rates of the ${WARD_NAMES[entitled]} ward are used.` })
  }
  if (book.items.length === 0) warnings.push({ code: 'MED_NO_RATEBOOK', severity: 'decision', message: NO_RATEBOOK_TEXT })
  const where = `Tier ${ctx.tier}, ${HOSPITAL_KIND_NAMES[ctx.empanelled ? ctx.hospitalKind : 'nonNabh']}, ${WARD_NAMES[ctx.ward]} ward`

  for (const it of c.items) {
    const id = `item:${it.id}`
    const base = { id, group: it.group, date: c.treatment.admitted || undefined, label: labelOf(it), claimed: it.amountPaid }
    const question = (flagId: string, rule: string, q: string) =>
      flags.push({ id: flagId, lineIds: [id], rule, question: q, provisional: 'allow', restricted: {},
        options: [{ choice: 'allow', label: 'Pay as claimed', amount: it.amountPaid }, { choice: 'restrict', label: 'Do not pay this item', amount: 0 }] })
    if (CODED_GROUPS.includes(it.group)) {
      const rateItem = findItem(book, it.code)
      if (rateItem) {
        const unit = cghsRate(rateItem, ctx)
        const allowed = Math.min(it.amountPaid, unit * it.qty)
        lines.push({ ...base, allowed, rule: MED_RULES.cghsRate, reason: `CGHS rate ${formatRupees(unit)} × ${it.qty} (${where}); paid ${formatRupees(it.amountPaid)} → ${formatRupees(allowed)}` })
      } else {
        lines.push({ ...base, allowed: it.amountPaid, rule: MED_RULES.noCode, reason: 'No CGHS rate chosen: shown as claimed until decided', flagId: `code:${it.id}` })
        question(`code:${it.id}`, MED_RULES.noCode, `No CGHS rate chosen for '${it.description}'. Pay as claimed?`)
      }
    } else if (it.group === 'room' || it.group === 'icu') {
      const limit = it.group === 'room' ? ROOM_RENT_PER_DAY[ctx.ward] : ICU_PER_DAY
      const allowed = perDay(it, limit)
      lines.push({ ...base, allowed, rule: it.group === 'room' ? MED_RULES.room : MED_RULES.icu,
        reason: `${it.qty} ${it.qty === 1 ? 'day' : 'days'} up to ${formatRupees(limit)} a day${it.group === 'room' ? ` (${WARD_NAMES[ctx.ward]} ward)` : ''}; paid ${formatRupees(it.amountPaid)} → ${formatRupees(allowed)}` })
    } else if (it.group === 'medicine') {
      lines.push({ ...base, allowed: it.amountPaid, rule: MED_RULES.medicine, reason: 'Medicines at the price paid (prescriptions and pharmacy bills to be attached)' })
    } else {
      const rule = it.group === 'implant' ? MED_RULES.implant : MED_RULES.other
      lines.push({ ...base, allowed: it.amountPaid, rule, reason: 'Shown as claimed until decided', flagId: `item:${it.id}` })
      question(`item:${it.id}`, rule, it.group === 'implant' ? `'${it.description}': is this admissible (implants at their CGHS ceiling rate)?` : `'${it.description}': is this admissible?`)
    }
  }
  return { lines, flags, warnings }
}
