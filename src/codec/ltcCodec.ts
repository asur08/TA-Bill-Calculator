/** The .ltcbill file: an LTC claim and the figures printed on it. Separate from the TA bill's format. */
import { AIR_CLASSES, TRAIN_CLASSES } from '../rules/types'
import {
  BOOKING_CHANNELS, LTC_ROAD_KINDS, LTC_SCHEMA_VERSION, RELATIONS, type LtcClaim,
} from '../rules/ltc/types'
import { makeKindCodec, type KindCodec } from './kindCodec'
import { arr, bool, dateOrBlank, dateTimeOrBlank, level, localDate, money, obj, oneOf, opt, rec, str, whole } from './shape'

/** Field names, shortened on the wire by their place in this list. Append only: never reorder or remove. */
export const LTC_KEYS: readonly string[] = [
  'v', 'claim', 'printed', 'schemaVersion', 'kind', 'claimId', 'createdOn', 'submittedOn', 'officer', 'name', 'designation',
  'employeeId', 'payLevel', 'basicPay', 'headquarters', 'homeTown', 'joinedOn', 'ltcType', 'destination', 'carriedOver',
  'leave', 'from', 'to', 'members', 'id', 'relation', 'age', 'dependent', 'journeys', 'mode', 'travelClass', 'premiumTrain',
  'departure', 'memberIds', 'fare', 'ticketNo', 'bookingChannel', 'entitledClassFare', 'specialSector', 'encash', 'earlier',
  'allIndia', 'homeTownThisHalf', 'encashedDays', 'spouseGovtServant', 'advance', 'advanceDrawnOn', 'decisions',
  'engineVersion', 'ratesVersion', 'totalAllowed', 'lines', 'allowed',
]

const classes = [...AIR_CLASSES, ...TRAIN_CLASSES, ...LTC_ROAD_KINDS, '']

const shape = obj({
  schemaVersion: (v) => v === LTC_SCHEMA_VERSION,
  kind: (v) => v === 'ltc',
  claimId: str,
  createdOn: localDate,
  submittedOn: dateOrBlank,
  officer: obj({ name: str, designation: str, employeeId: str, payLevel: level, basicPay: money, headquarters: str }),
  homeTown: str,
  joinedOn: dateOrBlank,
  ltcType: oneOf('homeTown', 'allIndia', 'specialRegion'),
  destination: str,
  carriedOver: bool,
  leave: obj({ from: dateOrBlank, to: dateOrBlank, kind: str }),
  members: arr(obj({ id: str, relation: oneOf(...RELATIONS), name: str, age: whole(0, 150), dependent: bool })),
  journeys: arr(obj({
    id: str, from: str, to: str, mode: oneOf('air', 'train', 'road'), travelClass: oneOf(...classes), premiumTrain: bool,
    departure: dateTimeOrBlank, memberIds: arr(str), fare: money, ticketNo: str, bookingChannel: oneOf(...BOOKING_CHANNELS),
    entitledClassFare: opt(money), specialSector: bool,
  })),
  encash: bool,
  earlier: obj({ homeTown: whole(0, 10), allIndia: whole(0, 10), homeTownThisHalf: bool, encashedDays: whole(0, 1000) }),
  spouseGovtServant: bool,
  advance: money,
  advanceDrawnOn: dateOrBlank,
  decisions: rec(oneOf('allow', 'restrict')),
})

export function isLtcClaim(v: unknown): v is LtcClaim {
  return shape(v)
}

export const ltcCodec: KindCodec<LtcClaim> = makeKindCodec<LtcClaim>({ kind: 'ltc', version: 1, keys: LTC_KEYS, claimShape: isLtcClaim, schemaVersion: LTC_SCHEMA_VERSION })

export function ltcFileName(c: LtcClaim): string {
  const safe = (s: string) => s.trim().replace(/[^A-Za-z0-9_.-]+/g, '_')
  const id = safe(c.officer.employeeId) || safe(c.officer.name) || 'officer'
  const first = c.journeys.map((j) => j.departure.slice(0, 10)).filter(Boolean).sort()[0] ?? c.createdOn
  return `LTC-${id}-${first}.ltcbill`
}

