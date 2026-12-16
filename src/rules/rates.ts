/**
 * EVERY rate, limit, multiplier, class entitlement and agent list lives in this file, each with an
 * effective date. Nothing else in src may hard-code a rupee figure.
 *
 * Source: DoE OM 19030/1/2017-E.IV dt 13.07.2017, Annexure para 2 (effective 01.07.2017).
 * To add a new DA step (e.g. DA reaches 100%): add a row to `multipliers`.
 * To add new pay-commission rates (e.g. 8th CPC): add a new RateSchedule with a later `effectiveFrom`.
 * Old dates always keep their old answer.
 */
import { type LocalDate } from './datetime'
import { type Paise, scale } from './money'

export type AirClass = 'business' | 'club' | 'economy'
export type TrainClass = '1AC' | '2AC' | 'FC' | '3AC' | 'CC' | 'SL' | '2S' | 'EC'

export type TaxiRule =
  | { kind: 'perDay'; limit: Paise }
  | { kind: 'kmCap'; km: number }
  | { kind: 'actual' }

export interface LevelBand {
  minLevel: number
  maxLevel: number
  /** Base (2017) figures, in paise per day. */
  hotel: Paise
  taxi: { kind: 'perDay'; base: Paise } | { kind: 'kmCap'; km: number } | { kind: 'actual' }
  food: Paise
}

export interface Multiplier { from: LocalDate; factor: number; note: string }

export interface RateSchedule {
  id: string
  effectiveFrom: LocalDate
  source: string
  bands: LevelBand[]
  /** Base (2017) mileage per km where the state has no notified rate (para 2 D(ii)). */
  mileageBasePerKm: { car: Paise; twoWheeler: Paise }
  multipliers: Multiplier[]
}

export const RATES_VERSION = 'rates-2024-01-01'

export const RATE_SCHEDULES: RateSchedule[] = [
  {
    id: '7CPC-2017',
    effectiveFrom: '2017-07-01',
    source: 'DoE OM 19030/1/2017-E.IV dt 13.07.2017',
    bands: [
      { minLevel: 14, maxLevel: 18, hotel: 750000, taxi: { kind: 'actual' }, food: 120000 },
      { minLevel: 12, maxLevel: 13, hotel: 450000, taxi: { kind: 'kmCap', km: 50 }, food: 100000 },
      { minLevel: 9, maxLevel: 11, hotel: 225000, taxi: { kind: 'perDay', base: 33800 }, food: 90000 },
      { minLevel: 6, maxLevel: 8, hotel: 75000, taxi: { kind: 'perDay', base: 22500 }, food: 80000 },
      { minLevel: 1, maxLevel: 5, hotel: 45000, taxi: { kind: 'perDay', base: 11300 }, food: 50000 },
    ],
    mileageBasePerKm: { car: 2400, twoWheeler: 1200 },
    multipliers: [
      { from: '2017-07-01', factor: 1, note: 'base' },
      { from: '2024-01-01', factor: 1.25, note: 'DA reached 50%' },
    ],
  },
]

/** Travel entitlement (para 2 A(i) regular trains and air; A(ii) premium trains). */
export const TRAVEL_ENTITLEMENTS: {
  effectiveFrom: LocalDate
  bands: { minLevel: number; maxLevel: number; airMax: AirClass | null; trainMax: TrainClass; premiumTrainMax: TrainClass }[]
}[] = [
  {
    effectiveFrom: '2017-07-01',
    bands: [
      { minLevel: 14, maxLevel: 18, airMax: 'business', trainMax: '1AC', premiumTrainMax: 'EC' },
      { minLevel: 12, maxLevel: 13, airMax: 'economy', trainMax: '1AC', premiumTrainMax: 'EC' },
      { minLevel: 6, maxLevel: 11, airMax: 'economy', trainMax: '2AC', premiumTrainMax: '2AC' },
      { minLevel: 1, maxLevel: 5, airMax: null, trainMax: 'FC', premiumTrainMax: 'CC' },
    ],
  },
]

/** Highest class first. A higher index is a lower class. `club` counts as business. */
export const TRAIN_CLASS_ORDER: { regular: TrainClass[]; premium: TrainClass[] } = {
  regular: ['1AC', '2AC', 'FC', '3AC', 'CC', 'SL', '2S'],
  premium: ['EC', '1AC', '2AC', 'CC', '3AC', 'SL', '2S'],
}
export const AIR_CLASS_ORDER: ('business' | 'economy')[] = ['business', 'economy']

/** Office brief (not in the OM): air tickets must be booked through these. */
export const AUTHORISED_AIR_AGENTS = {
  effectiveFrom: '2017-07-01',
  names: ['Balmer Lawrie', 'Ashok Travels', 'IRCTC'],
}

/** OM para 2 E(ii) and E(iii): Level 8 and below may self-certify hotel and local travel claims; Level 9 and above need bills. */
export const SELF_CERTIFY_MAX_LEVEL = 8

/** OM para 2 E(ii): Class X cities, Level 8 and below, Rs 1000 a day on bills only. TO CONFIRM. */
export const X_CLASS_HOTEL = {
  toConfirm: true,
  effectiveFrom: '2017-07-01',
  baseLimit: 100000 as Paise,
  maxLevel: 8,
  /** Whether the 25% rise also applies to the X-class ceiling. TO CONFIRM. */
  defaultApplyMultiplier: false,
  /** The OM does not list the cities. TO CONFIRM. */
  defaultCities: [
    'Delhi', 'New Delhi', 'Greater Mumbai', 'Mumbai', 'Bombay', 'Kolkata', 'Calcutta',
    'Chennai', 'Madras', 'Bengaluru', 'Bangalore', 'Hyderabad', 'Ahmedabad', 'Pune',
  ],
}

/**
 * Local journey: the duty place is inside the city or municipal limits of the office (SR 71 note 3; DoE letter
 * No. 904302/2018-E.IV dt 12.09.2018). Beyond `minKm` from the office: food at `foodFactor` of the tour slab
 * (15%, 35%, 50%), no hotel. Within `minKm`: no daily allowance, no mileage for an own vehicle (SR 71, SR 46 note 11).
 */
export const LOCAL_JOURNEY = { foodFactor: 0.5, minKm: 8 }

/**
 * The 7th CPC pay matrix, for the basic pay drop-down: each level's first and last step. Every step in between is
 * the one before plus 3%, rounded to the nearest hundred (Resolution of 25.07.2016). Basic pay is printed on the bill;
 * it does not change any TA amount. When a new pay commission's matrix comes in, replace this table.
 */
export const PAY_MATRIX: { source: string; levels: Record<number, { first: Paise; last: Paise }> } = {
  source: '7th CPC pay matrix (MoF Resolution dt 25.07.2016)',
  levels: {
    1: { first: 1800000, last: 5690000 }, 2: { first: 1990000, last: 6320000 }, 3: { first: 2170000, last: 6910000 },
    4: { first: 2550000, last: 8110000 }, 5: { first: 2920000, last: 9230000 }, 6: { first: 3540000, last: 11240000 },
    7: { first: 4490000, last: 14240000 }, 8: { first: 4760000, last: 15110000 }, 9: { first: 5310000, last: 16780000 },
    10: { first: 5610000, last: 17750000 }, 11: { first: 6770000, last: 20870000 }, 12: { first: 7880000, last: 20920000 },
    13: { first: 12310000, last: 21590000 }, 14: { first: 14420000, last: 21820000 }, 15: { first: 18220000, last: 22410000 },
    16: { first: 20540000, last: 22440000 }, 17: { first: 22500000, last: 22500000 }, 18: { first: 25000000, last: 25000000 },
  },
}

/** The basic pay steps of a pay level, lowest first. An unknown level has none. */
export function payStepsOf(level: number): Paise[] {
  const row = PAY_MATRIX.levels[level]
  if (!Number.isInteger(level) || !row) return []
  const steps = [row.first]
  while (steps[steps.length - 1] < row.last) {
    steps.push(Math.round((steps[steps.length - 1] * 1.03) / 10000) * 10000)
  }
  return steps
}

/** The first date any schedule covers; claims for journeys before it are outside these rules. */
export const EARLIEST_RATE_DATE: LocalDate = RATE_SCHEDULES.map((s) => s.effectiveFrom).sort()[0]

export interface DailyRates {
  scheduleId: string
  multiplier: number
  hotel: Paise
  taxi: TaxiRule
  food: Paise
  mileagePerKm: { car: Paise; twoWheeler: Paise }
}

function inForce<T extends { from: LocalDate }>(rows: T[], date: LocalDate): T | undefined {
  return rows
    .filter((r) => r.from <= date)
    .sort((a, b) => (a.from < b.from ? 1 : -1))[0]
}

function checkLevel(level: number): void {
  if (!Number.isInteger(level) || level < 1 || level > 18) {
    throw new RangeError(`Pay level must be a whole number from 1 to 18 (got ${level})`)
  }
}

/** The figures in force on `date` for `level`, already multiplied. */
export function getDailyRates(
  level: number,
  date: LocalDate,
  schedules: RateSchedule[] = RATE_SCHEDULES,
): DailyRates {
  checkLevel(level)
  const schedule = inForce(schedules.map((s) => ({ ...s, from: s.effectiveFrom })), date)
  if (!schedule) throw new RangeError(`No rates are defined for ${date}`)
  const multiplier = inForce(schedule.multipliers, date)
  if (!multiplier) throw new RangeError(`No rates are defined for ${date}`)
  const band = schedule.bands.find((b) => level >= b.minLevel && level <= b.maxLevel)
  if (!band) throw new RangeError(`No rate band for pay level ${level}`)
  const f = multiplier.factor
  const taxi: TaxiRule =
    band.taxi.kind === 'perDay'
      ? { kind: 'perDay', limit: scale(band.taxi.base, f) }
      : band.taxi
  return {
    scheduleId: schedule.id,
    multiplier: f,
    hotel: scale(band.hotel, f),
    taxi,
    food: scale(band.food, f),
    mileagePerKm: {
      car: scale(schedule.mileageBasePerKm.car, f),
      twoWheeler: scale(schedule.mileageBasePerKm.twoWheeler, f),
    },
  }
}

export function getEntitlement(
  level: number,
  date: LocalDate,
): { airMax: AirClass | null; trainMax: TrainClass; premiumTrainMax: TrainClass } {
  checkLevel(level)
  const table = inForce(TRAVEL_ENTITLEMENTS.map((t) => ({ ...t, from: t.effectiveFrom })), date)
  if (!table) throw new RangeError(`No rates are defined for ${date}`)
  const band = table.bands.find((b) => level >= b.minLevel && level <= b.maxLevel)
  if (!band) throw new RangeError(`No entitlement for pay level ${level}`)
  return { airMax: band.airMax, trainMax: band.trainMax, premiumTrainMax: band.premiumTrainMax }
}
