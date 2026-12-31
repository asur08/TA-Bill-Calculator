/**
 * EVERY medical figure lives here, with its source; procedure rates live only in the rate list (data/cghs-rates.json).
 * Values marked `toConfirm` come from secondary sources and show "TO CONFIRM" until checked against the orders.
 */
import type { LocalDate } from '../datetime'
import type { Paise } from '../money'
import type { HospitalKind, Tier, Ward } from './types'
import { WARDS } from './types'

export const MED_RATES_VERSION = 'med-rates-2026-12-29'

/** Ward by basic pay (7th CPC). */
export const WARD_ENTITLEMENT: { from: LocalDate; source: string; toConfirm: boolean; bands: { upTo: Paise | null; ward: Ward }[] }[] = [
  {
    from: '2022-10-28',
    source: 'MoHFW OM S.11011/1/2016-CGHS(P)/EHS dt 28.10.2022',
    toConfirm: true,
    bands: [{ upTo: 3650000, ward: 'general' }, { upTo: 5050000, ward: 'semiPrivate' }, { upTo: null, ward: 'private' }],
  },
]

/** CGHS rates are for Tier I cities, NABH hospitals, semi-private ward; these factors adjust them. */
export const TIER_FACTOR: Record<Tier, number> = { I: 1, II: 0.9, III: 0.8 }
export const HOSPITAL_FACTOR: Record<HospitalKind, number> = { nabh: 1, nonNabh: 0.85, superSpeciality: 1.15 }
export const WARD_FACTOR: Record<Ward, number> = { general: 0.95, semiPrivate: 1, private: 1.05 }
export const RATE_FACTORS_SOURCE = { source: 'CGHS rate notification dt 03.10.2025 (rates from 13.10.2025)', toConfirm: true, note: 'Sources differ on Tier II (0.81 or 0.9).' }

/** Room rent a day by ward, and ICU a day (from 12.04.2023). */
export const ROOM_RENT_PER_DAY: Record<Ward, Paise> = { general: 150000, semiPrivate: 300000, private: 450000 }
export const ICU_PER_DAY: Paise = 540000
export const ROOM_SOURCE = { source: 'CGHS OM on room rent and ICU charges dt 12.04.2023', toConfirm: true }

/** Kochi's hospital city type. */
export const DEFAULT_TIER: Tier = 'II'
export const DEFAULT_TIER_NOTE = 'Kochi: Tier II (to be confirmed)'

export const MED_TIME_LIMIT_DAYS = 180
export const MED_ADVANCE_SHARE = 0.9
export const MED_LIMITS_SOURCE = { source: 'CGHS orders on medical claims of serving employees', toConfirm: true }

export const WARD_ORDER: Ward[] = WARDS

export function wardOf(basicPay: Paise, date: LocalDate): Ward {
  const t = WARD_ENTITLEMENT.filter((x) => x.from <= date).sort((a, b) => (a.from < b.from ? 1 : -1))[0] ?? WARD_ENTITLEMENT[0]
  return t.bands.find((b) => b.upTo === null || basicPay <= b.upTo)!.ward
}

export function lowerWard(a: Ward, b: Ward): Ward {
  return WARD_ORDER.indexOf(a) <= WARD_ORDER.indexOf(b) ? a : b
}
