/** Reading the CGHS rate list: which list a claim uses, a code's rate, and which cities have rates. */
import type { LocalDate } from '../datetime'
import type { Paise } from '../money'
import { completeTiers, type Facility, type RateBook, type RateList, type Tier, type Ward } from './cghsTypes'

export interface CghsCity { name: string; tier: Tier }

/** The list with exactly this effectiveFrom (the one a claim was made with). */
export function listOn(book: RateBook, effectiveFrom: string): RateList | undefined {
  return book.lists.find((l) => l.effectiveFrom === effectiveFrom)
}

/** The list in force on a date: the latest one that started on or before it. */
export function listFor(book: RateBook, date: LocalDate): RateList | undefined {
  return [...book.lists].sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom)).find((l) => l.effectiveFrom <= date)
}

/**
 * The rate in paise, read from the list (never worked out by formula).
 * undefined: no such code or no data for that tier; null: the list gives no plain number.
 */
export function rateOf(list: RateList, code: string, tier: Tier, facility: Facility, ward: Ward): Paise | null | undefined {
  const c = list.codes[code.trim().toUpperCase()]
  if (!c) return undefined
  const v = c.rates[tier]?.[facility]?.[ward]
  if (v === undefined) return undefined
  return v === null ? null : Math.round(v * 100)
}

/** Cities whose tier has a complete set of rates, by name. */
export function availableCities(cities: CghsCity[], list: RateList): CghsCity[] {
  const tiers = new Set(completeTiers(list))
  return cities.filter((c) => tiers.has(c.tier)).sort((a, b) => a.name.localeCompare(b.name))
}

/** The tier of a city with loaded rates, or null ("Rates for this city are not loaded yet"). */
export function cityTier(cities: CghsCity[], list: RateList, city: string): Tier | null {
  return availableCities(cities, list).find((c) => c.name === city)?.tier ?? null
}

export const CITY_NOT_LOADED = 'Rates for this city are not loaded yet. Ask your accounts section.'
