/**
 * The CGHS rate list as the app stores it (src/data/cghs-rates.json, made by scripts/import-cghs.ts).
 * Rates are keyed by tier, hospital type (facility) and ward, exactly as in the CGHS files: a new tier is a data change only.
 * This file has no imports so the importer script can use it too.
 */
export const FACILITIES = ['NABH', 'NON_NABH', 'SUPER'] as const
export type Facility = (typeof FACILITIES)[number]
export const WARDS = ['GENERAL', 'SEMI', 'PRIVATE'] as const
export type Ward = (typeof WARDS)[number]
/** 'I', 'II', 'III' … as written after "TIER" in the files. */
export type Tier = string

export type RateFlag = 'unlisted' | 'gst_note'
/** Rupees as printed in the list (some have paise); null when the list gives no plain number. */
export type RateTable = Partial<Record<Tier, Partial<Record<Facility, Partial<Record<Ward, number | null>>>>>>
export interface CghsCode { name: string; speciality: string; flag?: RateFlag; note?: string; rates: RateTable }
export interface RateList { effectiveFrom: string; source: string; codes: Record<string, CghsCode> }
/** Every list ever loaded, oldest first: a claim names the list it used, so a new list never changes an old claim. */
export interface RateBook { lists: RateList[] }

export const FACILITY_NAMES: Record<Facility, string> = { NABH: 'NABH', NON_NABH: 'NON NABH', SUPER: 'SUPERSPECIALITY' }
export const WARD_NAMES: Record<Ward, string> = { GENERAL: 'General', SEMI: 'Semi-private', PRIVATE: 'Private' }

/** Tiers that have rates for every hospital type and every ward. Only these are offered to officers. */
export function completeTiers(list: RateList): Tier[] {
  const first = Object.values(list.codes)[0]
  if (!first) return []
  return Object.keys(first.rates)
    .filter((t) => FACILITIES.every((f) => WARDS.every((w) => first.rates[t]?.[f]?.[w] !== undefined)))
    .sort((a, b) => a.length - b.length || a.localeCompare(b))
}
