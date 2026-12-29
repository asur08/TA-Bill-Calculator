/**
 * Team trips: the part of a trip that every officer shares (journeys, rooms, purpose), with nothing personal in it.
 * The shared part travels in a link or a file; each officer then fills in their own details on their own copy.
 */
import type { Claim, HotelStay, Journey, TeamHotel, TeamJourney, TeamTrip } from './types'

export const MIN_TEAM = 2
export const MAX_TEAM = 6

const pick = <T extends object, K extends keyof T>(o: T, keys: readonly K[]): Pick<T, K> => {
  const out = {} as Pick<T, K>
  for (const k of keys) if (o[k] !== undefined) out[k] = o[k]
  return out
}

/** The only journey and room fields that may leave the officer's own copy. Everything else is personal. */
const JOURNEY_FIELDS = ['id', 'from', 'to', 'mode', 'departure', 'arrival', 'reportingTime'] as const
const HOTEL_FIELDS = ['id', 'checkIn', 'checkOut', 'hotelName', 'city', 'amountPaid', 'gstPaid', 'billNo', 'adultsOnBill', 'seats'] as const

export const teamJourneyOf = (j: Journey | TeamJourney): TeamJourney => pick(j as TeamJourney, JOURNEY_FIELDS)
export const teamHotelOf = (h: HotelStay | TeamHotel, seat: number): TeamHotel =>
  ({ ...pick(h as TeamHotel, HOTEL_FIELDS), seats: [...(h.seats && h.seats.length > 0 ? h.seats : [seat])].sort((a, b) => a - b) })

const sameContent = (a: TeamTrip, b: TeamTrip) => JSON.stringify({ ...a, revision: 0 }) === JSON.stringify({ ...b, revision: 0 })

/**
 * The shared part of a team claim: its journeys, every room of the team (the officer's own and, from the trip as
 * last shared, the rooms the officer was not in) and the purpose. The revision goes up when it changed.
 */
export function teamTripOf(claim: Claim): TeamTrip {
  const team = claim.team
  if (!team) throw new Error('Not a team trip')
  const own = claim.hotelStays.map((h) => teamHotelOf(h, team.seat))
  const ownIds = new Set(own.map((h) => h.id))
  const others = team.base.hotels.filter((h) => !ownIds.has(h.id) && !h.seats.includes(team.seat))
  const trip: TeamTrip = {
    v: 1, id: team.id, revision: team.base.revision, size: team.size,
    ...(claim.other.purpose ? { purpose: claim.other.purpose } : {}),
    journeys: claim.journeys.map(teamJourneyOf),
    hotels: [...own, ...others.map((h) => teamHotelOf(h, team.seat))],
  }
  return sameContent(trip, team.base) ? { ...trip, revision: team.base.revision } : { ...trip, revision: team.base.revision + 1 }
}

/** A member's own copy: the shared journeys and the member's rooms filled in, every personal box left as in `blank`. */
export function applyTeamTrip(trip: TeamTrip, seat: number, blank: Claim): Claim {
  const journeys: Journey[] = trip.journeys.map((j) => ({
    // The class is the officer's own: left empty on purpose, so the form asks each member to choose it.
    ...teamJourneyOf(j), travelClass: '' as Journey['travelClass'], ...(j.mode === 'train' ? { trainType: 'regular' as const } : {}), farePaid: 0, ticketNo: '',
  }))
  const hotelStays: HotelStay[] = trip.hotels
    .filter((h) => h.seats.includes(seat))
    .map((h) => ({ ...teamHotelOf(h, seat), billAttached: false }))
  return {
    ...blank,
    journeys, hotelStays,
    other: { ...blank.other, ...(trip.purpose ? { purpose: trip.purpose } : {}) },
    team: { id: trip.id, size: trip.size, seat, revision: trip.revision, base: trip },
  }
}

/** Letters that cannot be misread (no I, L, O, U). */
const ID_LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

/** A random team ID such as T-7KQ2-M9XD, from the browser's secure random numbers. */
export function newTeamId(random: (n: number) => ArrayLike<number> = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  const bytes = Array.from(random(8))
  const chars = Array.from(bytes, (b) => ID_LETTERS[b % 32])
  return `T-${chars.slice(0, 4).join('')}-${chars.slice(4).join('')}`
}
