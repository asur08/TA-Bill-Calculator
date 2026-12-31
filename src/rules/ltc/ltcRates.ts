/**
 * EVERY LTC figure, limit, class table and date lives in this file, with its source. Values marked `toConfirm`
 * come from secondary sources and show "TO CONFIRM" on screen until checked against the official orders.
 */
import type { LocalDate } from '../datetime'
import type { Paise } from '../money'
import type { AirClass, TrainClass } from '../rates'
import type { BookingChannel } from './types'

export const LTC_RATES_VERSION = 'ltc-rates-2026-12-29'

export interface LtcEntitlement { airMax: AirClass | null; trainMax: TrainClass; premiumTrainMax: TrainClass }

/** Class of travel on LTC by pay level. Unlike tours, Levels 6 to 8 may not fly on LTC. */
export const LTC_ENTITLEMENT: {
  effectiveFrom: LocalDate
  source: string
  toConfirm: boolean
  bands: ({ minLevel: number; maxLevel: number } & LtcEntitlement)[]
}[] = [
  {
    effectiveFrom: '2017-07-01',
    source: 'DoPT OM 31011/4/2016-Estt.A-IV dt 19.09.2017; clarification 31011/8/2017-Estt.A-IV dt 18.01.2018',
    toConfirm: true,
    bands: [
      { minLevel: 14, maxLevel: 18, airMax: 'business', trainMax: '1AC', premiumTrainMax: 'EC' },
      { minLevel: 12, maxLevel: 13, airMax: 'economy', trainMax: '1AC', premiumTrainMax: 'EC' },
      { minLevel: 9, maxLevel: 11, airMax: 'economy', trainMax: '2AC', premiumTrainMax: '2AC' },
      { minLevel: 6, maxLevel: 8, airMax: null, trainMax: '2AC', premiumTrainMax: '2AC' },
      { minLevel: 1, maxLevel: 5, airMax: null, trainMax: 'FC', premiumTrainMax: 'CC' },
    ],
  },
]

/** Four-year blocks counted from 2014 (2014–2017, 2018–2021, 2022–2025, 2026–2029 …), each in two halves. */
export const LTC_BLOCKS = { firstBlockStart: 2014, years: 4, source: 'CCS (LTC) Rules 1988; DoPT FAQ dt 01.07.2025', toConfirm: true }

/** How many LTCs a block allows. New entrants: home town three times and anywhere in India once, in their first years. */
export const LTC_ALLOWANCE = {
  normal: { homeTown: 2, allIndia: 1, total: 2, oneHomeTownPerHalf: true },
  freshRecruit: { years: 8, homeTown: 3, allIndia: 1, total: 4, oneHomeTownPerHalf: false },
  source: 'CCS (LTC) Rules 1988; DoPT OMs on LTC to fresh recruits',
  toConfirm: true,
}

/** Home town LTC converted to the North East, J&K, Ladakh or Andaman & Nicobar, with air travel allowed on set sectors. */
export const SPECIAL_DISPENSATION = {
  until: '2028-09-25' as LocalDate,
  regions: 'North East, Jammu & Kashmir, Ladakh, Andaman & Nicobar Islands',
  sectors: ['Kolkata, Guwahati or Bagdogra to the North East', 'Delhi or Amritsar to J&K and Ladakh', 'Kolkata, Chennai or Visakhapatnam to Port Blair'],
  source: 'DoPT F.No. 31011/15/2022-Estt.A-IV (September 2026)',
  toConfirm: true,
}

/** Leave encashed with LTC: (basic pay + DA) ÷ 30 × days. */
export const ENCASHMENT = { daysPerLtc: 10, careerMax: 60, divisor: 30, source: 'CCS (Leave) Rules 1972, rule 38-A', toConfirm: false }

/** Dearness allowance (7th CPC), % of basic pay, from each date. Add new rows at the end. */
export const DA_RATES: { from: LocalDate; pct: number }[] = [
  { from: '2016-01-01', pct: 0 }, { from: '2016-07-01', pct: 2 }, { from: '2017-01-01', pct: 4 }, { from: '2017-07-01', pct: 5 },
  { from: '2018-01-01', pct: 7 }, { from: '2018-07-01', pct: 9 }, { from: '2019-01-01', pct: 12 }, { from: '2019-07-01', pct: 17 },
  { from: '2021-07-01', pct: 31 }, { from: '2022-01-01', pct: 34 }, { from: '2022-07-01', pct: 38 }, { from: '2023-01-01', pct: 42 },
  { from: '2023-07-01', pct: 46 }, { from: '2024-01-01', pct: 50 }, { from: '2024-07-01', pct: 53 }, { from: '2025-01-01', pct: 55 },
  { from: '2025-07-01', pct: 58 },
]
export const DA_SOURCE = { source: 'MoF orders on Dearness Allowance (7th CPC)', toConfirm: true }
/** A DA row is "stale" this many days after it starts and no newer row exists (DA changes every six months). */
const DA_STALE_DAYS = 183

/** Family: parents, sisters and brothers count when dependent (income up to Rs 9,000 a month plus DA). */
export const FAMILY = { incomeLimitBase: 900000 as Paise, childrenMax: 2, childrenExemptBornBefore: '1998-10-20' as LocalDate, minorBrotherAge: 18, toConfirm: true }

export const TIME_LIMITS = { claimDaysWithAdvance: 30, claimDaysWithoutAdvance: 90, advanceStartDays: 30, advanceShare: 0.9, holidayDays: 2, toConfirm: true }

/** LTC air tickets: from the airline, or an authorised agent. */
export const AIR_CHANNELS: BookingChannel[] = ['airline', 'Balmer Lawrie', 'Ashok Travels', 'IRCTC']

function checkLevel(level: number): void {
  if (!Number.isInteger(level) || level < 1 || level > 18) throw new RangeError(`Pay level must be a whole number from 1 to 18 (got ${level})`)
}

export function ltcEntitlement(level: number, date: LocalDate): LtcEntitlement {
  checkLevel(level)
  const table = LTC_ENTITLEMENT.filter((t) => t.effectiveFrom <= date).sort((a, b) => (a.effectiveFrom < b.effectiveFrom ? 1 : -1))[0]
  if (!table) throw new RangeError(`No LTC entitlement is defined for ${date}`)
  const band = table.bands.find((b) => level >= b.minLevel && level <= b.maxLevel)!
  return { airMax: band.airMax, trainMax: band.trainMax, premiumTrainMax: band.premiumTrainMax }
}

/** The DA in force on `date`, and whether the table may be out of date for it. */
export function daOn(date: LocalDate): { pct: number; from: LocalDate; stale: boolean } {
  const row = DA_RATES.filter((r) => r.from <= date).sort((a, b) => (a.from < b.from ? 1 : -1))[0]
  if (!row) throw new RangeError(`No DA is defined for ${date}`)
  const last = DA_RATES[DA_RATES.length - 1]
  const days = (Date.parse(date) - Date.parse(row.from)) / 86_400_000
  return { pct: row.pct, from: row.from, stale: row === last && days > DA_STALE_DAYS }
}
