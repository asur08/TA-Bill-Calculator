/** LTC fares: each ticket is paid up to the fare of the class the officer is entitled to on LTC. */
import { CLASS_NAMES } from '../fares'
import type { KindLine, KindWarning } from '../kinds/common'
import { formatRupees, type Paise } from '../money'
import { AIR_CLASS_ORDER, TRAIN_CLASS_ORDER } from '../rates'
import { AIR_CLASSES, TRAIN_CLASSES } from '../types'
import { AIR_CHANNELS, ltcEntitlement, SPECIAL_DISPENSATION, type LtcEntitlement } from './ltcRates'
import { LTC_ROAD_KINDS, type LtcClaim, type LtcJourney, type LtcType } from './types'

/** Is this class one that the journey's mode can have? */
export function classFitsMode(j: Pick<LtcJourney, 'mode' | 'travelClass'>): boolean {
  if (j.mode === 'air') return (AIR_CLASSES as string[]).includes(j.travelClass)
  if (j.mode === 'train') return (TRAIN_CLASSES as string[]).includes(j.travelClass)
  return (LTC_ROAD_KINDS as string[]).includes(j.travelClass)
}

const dayOf = (j: LtcJourney) => (j.departure ? j.departure.slice(0, 10) : '9999-12-31')

export function entitlementFor(j: LtcJourney, level: number): LtcEntitlement {
  return ltcEntitlement(level, dayOf(j))
}

/** Above the entitled air or train class? (Club counts as business; a class missing from the order counts as above.) */
export function aboveClass(j: LtcJourney, ent: LtcEntitlement): boolean {
  if (j.mode === 'air') {
    if (!ent.airMax) return false
    const t = j.travelClass === 'club' ? 'business' : j.travelClass
    const e = ent.airMax === 'club' ? 'business' : ent.airMax
    return AIR_CLASS_ORDER.indexOf(t as 'business' | 'economy') < AIR_CLASS_ORDER.indexOf(e as 'business' | 'economy')
  }
  if (j.mode === 'train') {
    const order = TRAIN_CLASS_ORDER[j.premiumTrain ? 'premium' : 'regular']
    const max = j.premiumTrain ? ent.premiumTrainMax : ent.trainMax
    return order.indexOf(j.travelClass as never) < order.indexOf(max as never)
  }
  return false
}

/** A flight that the special dispensation allows to an officer not otherwise entitled to fly. */
export function specialFlight(j: LtcJourney, ltcType: LtcType): boolean {
  return j.mode === 'air' && ltcType === 'specialRegion' && j.specialSector && j.travelClass === 'economy' &&
    j.departure !== '' && dayOf(j) <= SPECIAL_DISPENSATION.until
}

/** Does this ticket need the fare of the entitled class, to pay it up to that? */
export function needsEntitledFare(j: LtcJourney, level: number, ltcType: LtcType): boolean {
  if (!Number.isInteger(level) || level < 1 || level > 18 || !classFitsMode(j)) return false
  const ent = entitlementFor(j, level)
  if (j.mode === 'air') return ent.airMax === null ? !specialFlight(j, ltcType) : aboveClass(j, ent)
  if (j.mode === 'train') return aboveClass(j, ent)
  return j.travelClass === 'ownCar' || j.travelClass === 'taxi'
}

// ---- Fare lines ----

export const LTC_FARE_RULE = 'LTC fare within the entitled class — CCS (LTC) Rules 1988; DoPT OM 31011/4/2016-Estt.A-IV dt 19.09.2017'
const MODE_NAMES: Record<string, string> = { air: 'flight', train: 'train', road: 'road' }
const nameOf = (c: string) => CLASS_NAMES[c] ?? c
const persons = (n: number) => (n === 1 ? '1 person' : `${n} persons`)

/** One line per ticket: paid up to the entitled class's fare. */
export function ltcFareLines(c: LtcClaim): { lines: KindLine[]; warnings: KindWarning[] } {
  const level = c.officer.payLevel
  const lines: KindLine[] = []
  const warnings: KindWarning[] = []
  for (const j of c.journeys) {
    const ent = entitlementFor(j, level)
    const label = `${j.from} to ${j.to}, ${MODE_NAMES[j.mode]} (${nameOf(j.travelClass)}), ${persons(j.memberIds.length)}`
    const capped = (cap: Paise | undefined, why: string) => {
      const allowed = Math.min(j.fare, cap ?? 0)
      return { allowed, reason: `${why}, ${formatRupees(cap ?? 0)}; paid ${formatRupees(j.fare)} → ${formatRupees(allowed)}` }
    }
    let allowed = j.fare
    let reason = `Within the entitled class: ${formatRupees(j.fare)}`
    if (j.mode === 'air' && ent.airMax === null && !specialFlight(j, c.ltcType)) {
      const trainName = nameOf(j.premiumTrain ? ent.premiumTrainMax : ent.trainMax)
      ;({ allowed, reason } = capped(j.entitledClassFare, `Level ${level} may not fly on LTC: paid the ${trainName} train fare`))
      reason += '. (Air travel for Levels 6 to 8 is for tours only.)'
    } else if (j.mode === 'air' && ent.airMax === null) {
      reason = `Flight allowed by the special dispensation (${SPECIAL_DISPENSATION.regions}), economy class: ${formatRupees(j.fare)}`
    } else if (needsEntitledFare(j, level, c.ltcType)) {
      const ent2 = j.mode === 'air' ? nameOf(ent.airMax ?? '') : j.mode === 'train' ? nameOf(j.premiumTrain ? ent.premiumTrainMax : ent.trainMax) : 'public transport'
      ;({ allowed, reason } = capped(j.entitledClassFare, j.mode === 'road' ? 'Own car or taxi: paid up to the public transport fare' : `Above the entitled class: paid the ${ent2} fare`))
    }
    lines.push({ id: `fare:${j.id}`, group: 'fare', date: j.departure ? j.departure.slice(0, 10) : undefined, label, claimed: j.fare, allowed, reason, rule: LTC_FARE_RULE })
    if (j.mode === 'air') {
      warnings.push({ code: 'LTC_AIR_FARE_CHECK', severity: 'info', message: `${j.from} to ${j.to}: check the air ticket is at the LTC-80 fare or less (or the cheapest fare on the day), as the LTC orders require.` })
      if (!AIR_CHANNELS.includes(j.bookingChannel)) {
        warnings.push({ code: 'LTC_AIR_CHANNEL', severity: 'decision', message: `${j.from} to ${j.to}: the air ticket was not bought from the airline or an authorised agent (Balmer Lawrie, Ashok Travels, IRCTC). Decide whether to allow it.` })
      }
    }
  }
  return { lines, warnings }
}

/** What part of a ticket's allowed amount belongs to some of the people on it (equal shares; the last share takes the paisa left over). */
export function shareOf(j: LtcJourney, allowed: Paise, memberIds: string[]): Paise {
  const n = j.memberIds.length
  if (n === 0) return 0
  const inTicket = memberIds.filter((id) => j.memberIds.includes(id))
  if (inTicket.length === n) return allowed
  return Math.floor((allowed * inTicket.length) / n)
}
