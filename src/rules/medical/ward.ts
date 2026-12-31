/** Ward rules: entitlement from basic pay, and the ward whose rate is used. */
import type { LocalDate } from '../datetime'
import type { Paise } from '../money'
import { WARD_NAMES, type Ward } from './cghsTypes'
import { WARD_ORDER, wardBandOn } from './settings'

export function entitledWard(basicPay: Paise, on: LocalDate): Ward {
  const b = wardBandOn(on)
  return basicPay <= b.generalUpTo ? 'GENERAL' : basicPay <= b.semiUpTo ? 'SEMI' : 'PRIVATE'
}

/** The entitled ward's rate; a higher ward is held to the entitlement, a lower ward gets its own lower rate. */
export function rateWard(entitled: Ward, stayed: Ward): { ward: Ward; reason: string } {
  const e = WARD_ORDER.indexOf(entitled)
  const s = WARD_ORDER.indexOf(stayed)
  if (s > e) return { ward: entitled, reason: `Stayed in a ${WARD_NAMES[stayed]} ward; entitled to ${WARD_NAMES[entitled]}: the ${WARD_NAMES[entitled]} rate is used` }
  if (s < e) return { ward: stayed, reason: `Stayed in a ${WARD_NAMES[stayed]} ward (entitled to ${WARD_NAMES[entitled]}): the ${WARD_NAMES[stayed]} rate is used` }
  return { ward: stayed, reason: `${WARD_NAMES[stayed]} ward (entitled)` }
}
