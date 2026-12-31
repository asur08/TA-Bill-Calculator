/** Kinds of codes, package periods and the reductions for several procedures. */
import { formatDate } from '../datetime'
import { formatRupees, type Paise } from '../money'
import type { CghsCode } from './cghsTypes'
import { NORMAL_DELIVERY_CODES, PACKAGE_DAYS, REDUCTION, SUPER_SPECIALITY_GROUPS } from './settings'
import type { MedItem } from './types'

/** A surgical procedure (a package): its group says Procedure or Surgery; implants and codes with no plain rate are not. */
export function isProcedure(code: string, c: CghsCode | undefined): boolean {
  if (!c || c.flag) return false
  if (/^IM/i.test(code) || /^cost of/i.test(c.name)) return false
  return /procedure|surgery/i.test(c.speciality) && !/investigation/i.test(c.speciality)
}

/** The package period of a procedure, in days (TO CONFIRM). */
export function packageDays(code: string, c: CghsCode): number {
  if (/day ?care/i.test(c.name)) return PACKAGE_DAYS.dayCare
  if (/laparoscop/i.test(c.name) || NORMAL_DELIVERY_CODES.includes(code) || /normal delivery/i.test(c.name)) return PACKAGE_DAYS.laparoscopicOrNormalDelivery
  if (SUPER_SPECIALITY_GROUPS.some((g) => g.test(c.speciality))) return PACKAGE_DAYS.superSpeciality
  return PACKAGE_DAYS.otherMajor
}

export interface Priced { item: MedItem; date: string; base: Paise; procedure: boolean }

/**
 * The share of the CGHS amount each item gets, with its reason.
 * Same sitting (one date): every procedure that day is ranked by rate, highest first: 100%, 50%, then 25% each.
 * Other side 50% (the first side is a normal line at 100%); within an earlier package period 75%.
 */
export function reductions(priced: Priced[]): Map<string, { share: number; note: string }> {
  const out = new Map<string, { share: number; note: string }>()
  const byDate = new Map<string, Priced[]>()
  for (const p of priced) {
    if (p.item.mode === 'otherSide') out.set(p.item.id, { share: REDUCTION.otherSide, note: 'other side of the same surgery: 50%' })
    else if (p.item.mode === 'inPackage') out.set(p.item.id, { share: REDUCTION.inPackage, note: 'within the package period of an earlier procedure: 75%' })
    else if (p.item.mode === 'sameSitting' || p.procedure) byDate.set(p.date, [...(byDate.get(p.date) ?? []), p])
  }
  for (const [date, group] of byDate) {
    if (!group.some((p) => p.item.mode === 'sameSitting')) continue
    const ranked = [...group].sort((a, b) => b.base - a.base)
    ranked.forEach((p, i) => {
      const share = i === 0 ? 1 : i === 1 ? REDUCTION.sameSittingSecond : REDUCTION.sameSittingLater
      const pct = `${Math.round(share * 100)}%`
      const of = share === 1 ? pct : `${pct} of ${formatRupees(p.base)} = ${formatRupees(Math.round(p.base * share))}`
      out.set(p.item.id, { share, note: `procedure ${i + 1} of ${ranked.length} in the same sitting on ${formatDate(date)}: ${of}` })
    })
  }
  return out
}
