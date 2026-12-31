/** An LTC (Leave Travel Concession) claim. Separate from the TA bill's Claim; nothing in TA uses it. */
import type { LocalDate, LocalDateTime } from '../datetime'
import type { Paise } from '../money'
import type { AirClass, TrainClass } from '../rates'
import type { Decision, Officer } from '../types'

export const LTC_SCHEMA_VERSION = 1

export type LtcType = 'homeTown' | 'allIndia' | 'specialRegion'
export type Relation = 'self' | 'spouse' | 'son' | 'daughter' | 'father' | 'mother' | 'stepFather' | 'stepMother' | 'sister' | 'brother'
export const RELATIONS: Relation[] = ['self', 'spouse', 'son', 'daughter', 'father', 'mother', 'stepFather', 'stepMother', 'sister', 'brother']
/** Family members whose LTC depends on being dependent on the officer and living with them. */
export const DEPENDENT_RELATIONS: Relation[] = ['father', 'mother', 'stepFather', 'stepMother', 'sister', 'brother']

export interface FamilyMember {
  id: string
  relation: Relation
  name: string
  age: number
  /** Parents, sisters, brothers: income within the limit and living with the officer (declared). */
  dependent: boolean
}

export type LtcMode = 'air' | 'train' | 'road'
export type LtcRoadKind = 'bus' | 'acBus' | 'ownCar' | 'taxi'
export const LTC_ROAD_KINDS: LtcRoadKind[] = ['bus', 'acBus', 'ownCar', 'taxi']
export type BookingChannel = 'airline' | 'Balmer Lawrie' | 'Ashok Travels' | 'IRCTC' | 'other'
export const BOOKING_CHANNELS: BookingChannel[] = ['airline', 'Balmer Lawrie', 'Ashok Travels', 'IRCTC', 'other']

export interface LtcJourney {
  id: string
  from: string
  to: string
  mode: LtcMode
  /** '' until chosen */
  travelClass: AirClass | TrainClass | LtcRoadKind | ''
  premiumTrain: boolean
  departure: LocalDateTime | ''
  /** Who travelled on this ticket (ids of family members). */
  memberIds: string[]
  /** Fare paid for all of them. */
  fare: Paise
  ticketNo: string
  bookingChannel: BookingChannel
  /** Fare of the entitled class for the same people and journey: needed when above it, flying when not entitled, or by own car or taxi. */
  entitledClassFare?: Paise
  /** A flight on a special-dispensation sector (North East, J&K, Ladakh, Andaman & Nicobar). */
  specialSector: boolean
}

export interface LtcClaim {
  schemaVersion: 1
  kind: 'ltc'
  claimId: string
  createdOn: LocalDate
  submittedOn: LocalDate
  officer: Officer
  homeTown: string
  /** Date of joining Government service, for the extra LTCs of new entrants. */
  joinedOn: LocalDate | ''
  ltcType: LtcType
  destination: string
  /** This LTC counts against the previous block (taken in the first year of the next one). */
  carriedOver: boolean
  leave: { from: LocalDate | ''; to: LocalDate | ''; kind: string }
  members: FamilyMember[]
  journeys: LtcJourney[]
  encash: boolean
  /** What the officer declares was already used (from the service book). */
  earlier: { homeTown: number; allIndia: number; homeTownThisHalf: boolean; encashedDays: number }
  spouseGovtServant: boolean
  advance: Paise
  advanceDrawnOn: LocalDate | ''
  decisions: Record<string, Decision>
}

export const RELATION_NAMES: Record<Relation, string> = {
  self: 'Self', spouse: 'Spouse', son: 'Son', daughter: 'Daughter', father: 'Father', mother: 'Mother',
  stepFather: 'Step-father', stepMother: 'Step-mother', sister: 'Sister', brother: 'Brother',
}
export const LTC_TYPE_NAMES: Record<LtcType, string> = {
  homeTown: 'Home town',
  allIndia: 'Anywhere in India',
  specialRegion: 'Home town converted to North East, J&K, Ladakh or Andaman & Nicobar',
}
