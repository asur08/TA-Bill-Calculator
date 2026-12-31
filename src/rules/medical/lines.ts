/** One line per bill item: the CGHS amount, the reductions, ward charges and ICU, or "needs checker decision". */
import { daysBetween } from '../datetime'
import { formatRupees, type Paise } from '../money'
import type { Facility, RateList, Tier, Ward } from './cghsTypes'
import { GOVERNMENT_REASON } from './hospital'
import { isProcedure, packageDays, reductions, type Priced } from './procedures'
import { rateOf } from './rateList'
import type { MedLine, MedStay } from './result'
import { ICU_CODES, WARD_CHARGE_CODE } from './settings'
import { ITEM_KIND_NAMES, type MedClaim, type MedItem } from './types'

export interface Basis { tier: Tier; facility: Facility | null; ward: Ward; where: string }

export const startDate = (c: MedClaim) => (c.visit === 'opd' ? c.opdDate : c.admitted)
export const itemDate = (c: MedClaim, it: MedItem) => it.date || startDate(c)
const codeOf = (it: MedItem) => it.code.trim().toUpperCase()

/** Days in hospital (at least 1), and the package period of the main procedure. */
export function stayOf(c: MedClaim, list: RateList): MedStay | null {
  if (c.visit === 'opd' || !c.admitted || !c.discharged) return null
  const days = Math.max(1, daysBetween(c.admitted, c.discharged))
  let main: { code: string; days: number; rate: number } | null = null
  for (const it of c.items) {
    const code = codeOf(it)
    const entry = list.codes[code]
    if (it.kind !== 'cghs' || !isProcedure(code, entry)) continue
    const rate = Math.max(...Object.values(entry.rates).flatMap((t) => Object.values(t ?? {}).flatMap((f) => Object.values(f ?? {}).map((v) => v ?? 0))))
    if (!main || rate > main.rate) main = { code, days: packageDays(code, entry), rate }
  }
  return { days, packageDays: main?.days ?? null, packageCode: main?.code ?? null }
}

export function buildLines(c: MedClaim, list: RateList, basis: Basis): MedLine[] {
  const stay = stayOf(c, list)
  const pending = (it: MedItem, label: string, reason: string, rate: Paise | null = null): MedLine =>
    ({ id: `item:${it.id}`, code: codeOf(it), label, date: itemDate(c, it), qty: it.qty, claimed: it.billed, rate, allowed: null, pending: true, reason })

  // Price every CGHS item first, so procedures in one sitting can be ranked by rate.
  const priced: Priced[] = []
  const unit = new Map<string, Paise>()
  for (const it of c.items) {
    if (it.kind !== 'cghs' || basis.facility === null) continue
    const code = codeOf(it)
    const entry = list.codes[code]
    const r = rateOf(list, code, basis.tier, basis.facility, basis.ward)
    if (!entry || entry.flag || r === null || r === undefined) continue
    unit.set(it.id, r)
    priced.push({ item: it, date: itemDate(c, it), base: r * it.qty, procedure: isProcedure(code, entry) })
  }
  const cuts = reductions(priced)
  const icuDays = c.items.filter((it) => it.kind === 'cghs' && ICU_CODES.includes(codeOf(it))).reduce((a, it) => a + it.qty, 0)

  return c.items.map((it): MedLine => {
    const code = codeOf(it)
    const entry = list.codes[code]
    if (it.kind !== 'cghs') return pending(it, it.description.trim() || ITEM_KIND_NAMES[it.kind], `${ITEM_KIND_NAMES[it.kind]}: needs checker decision`)
    const label = entry?.name ?? code
    if (basis.facility === null) {
      return { id: `item:${it.id}`, code, label, date: itemDate(c, it), qty: it.qty, claimed: it.billed, rate: null, allowed: it.billed, pending: false, reason: GOVERNMENT_REASON }
    }
    if (entry?.flag === 'unlisted') return pending(it, label, 'Unlisted in the CGHS list: needs checker decision')
    if (entry?.flag === 'gst_note') return pending(it, label, `CGHS list note "${entry.note}": needs checker decision`)
    const r = unit.get(it.id)
    if (r === undefined) return pending(it, label, 'No CGHS rate for this hospital type and ward: needs checker decision')
    if (code === WARD_CHARGE_CODE && stay?.packageCode) {
      return pending(it, label, 'Ward charges during a package period are part of the package: needs checker decision (TO CONFIRM)', r)
    }
    let qty = it.qty
    const notes: string[] = []
    if (code === WARD_CHARGE_CODE && stay) {
      const room = Math.max(0, stay.days - icuDays)
      if (qty > room) {
        notes.push(`${icuDays} ICU day(s) (CC001/CC007 include room rent): WC001 allowed for ${room} of ${qty} days (TO CONFIRM)`)
        qty = room
      }
    }
    if (ICU_CODES.includes(code)) notes.push('includes room rent (TO CONFIRM against the order dt 03.10.2025)')
    const cut = cuts.get(it.id)
    if (cut) notes.push(cut.note)
    const amount = Math.round(r * qty * (cut?.share ?? 1))
    const allowed = Math.min(it.billed, amount)
    const reason = [`CGHS rate ${formatRupees(r)} × ${it.qty} (${basis.where})`, ...notes, `billed ${formatRupees(it.billed)} → allowed ${formatRupees(allowed)}`].join('; ')
    return { id: `item:${it.id}`, code, label, date: itemDate(c, it), qty: it.qty, claimed: it.billed, rate: r, allowed, pending: false, reason }
  })
}

