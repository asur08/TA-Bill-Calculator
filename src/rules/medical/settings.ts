/**
 * Medical settings. Items marked TO CONFIRM are to be checked against the orders; each is easy to change here.
 * Values that change over time carry the date they take effect.
 */
import type { LocalDate } from '../datetime'
import type { Paise } from '../money'
import type { Ward } from './cghsTypes'

export const MED_ENGINE_VERSION = '2.0.0'

/** Ward entitlement by basic pay, OM dt 28.10.2022: up to Rs 36,500 general; Rs 36,501 to 50,500 semi-private; above private. */
export const WARD_BANDS: { from: LocalDate; generalUpTo: Paise; semiUpTo: Paise; source: string }[] = [
  { from: '2022-10-28', generalUpTo: 3650000, semiUpTo: 5050000, source: 'CGHS OM dt 28.10.2022' },
]

/** Package periods, in days (TO CONFIRM). Used for the stay shown and for warnings, never to cut a rate. */
export const PACKAGE_DAYS = { superSpeciality: 12, otherMajor: 7, laparoscopicOrNormalDelivery: 3, dayCare: 1 } as const
/** Subject groups counted as super speciality surgery for the 12-day package (TO CONFIRM). */
export const SUPER_SPECIALITY_GROUPS = [/cardiovascular and cardiac surgery/i, /neuro-surgery/i, /cancer surgery/i]
/** Codes treated as normal delivery for the 3-day package. */
export const NORMAL_DELIVERY_CODES = ['OG002']

/** Reductions when more than one procedure is done (CGHS rules on multiple procedures). */
export const REDUCTION = { sameSittingSecond: 0.5, sameSittingLater: 0.25, otherSide: 0.5, inPackage: 0.75 } as const

/** Per-day ward charge and ICU codes. ICU codes include room rent: no WC001 for those days (TO CONFIRM against the order dt 03.10.2025). */
export const WARD_CHARGE_CODE = 'WC001'
export const ICU_CODES = ['CC001', 'CC007']

/** A billed amount more than this many times the CGHS amount is worth a second look. */
export const HIGH_BILL_FACTOR = 3

export interface MedSettings {
  /** Days from discharge (or the OPD date) to submit a claim. null: no limit set yet, so no warning (TO CONFIRM). */
  timeLimitDays: number | null
  /** Who must approve a claim above an amount (TO CONFIRM). Empty: no approval warning. */
  approvalLimits: { from: LocalDate; above: Paise; approver: string }[]
  /** Lines keep their paise; the total is rounded to the nearest rupee ('rupee') or kept exact ('paise'). */
  rounding: 'rupee' | 'paise'
}

export const MED_SETTINGS: MedSettings = { timeLimitDays: null, approvalLimits: [], rounding: 'rupee' }
export const MED_TO_CONFIRM = ['package periods and super speciality groups', 'WC001 and ICU codes', 'claim time limit', 'approval limits', 'government hospital bills paid as billed', 'same-sitting grouping by date']

export function wardBandOn(date: LocalDate) {
  return [...WARD_BANDS].reverse().find((b) => b.from <= date) ?? WARD_BANDS[0]
}

export const WARD_ORDER: Ward[] = ['GENERAL', 'SEMI', 'PRIVATE']
