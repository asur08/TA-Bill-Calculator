/** LTC fares: each ticket is paid up to the fare of the class the officer is entitled to on LTC. */
import { AIR_CLASS_ORDER, TRAIN_CLASS_ORDER } from '../rates'
import { AIR_CLASSES, TRAIN_CLASSES } from '../types'
import { ltcEntitlement, SPECIAL_DISPENSATION, type LtcEntitlement } from './ltcRates'
import { LTC_ROAD_KINDS, type LtcJourney, type LtcType } from './types'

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
