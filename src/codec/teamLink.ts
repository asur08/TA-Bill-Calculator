/**
 * The team link: how the shared part of a team trip goes from one officer's phone to the others'.
 * The trip rides in the part of the address after '#', which the browser never sends to any server.
 */
import LZString from 'lz-string'
import { teamHotelOf, teamJourneyOf, type TeamTrip } from '../rules'
import { longKeys, shortKeys, teamTripShape } from './codec'

/** Longest text read at all, so a huge paste cannot freeze the phone. */
const READ_MAX = 200_000
const JOIN = '#/join/'

export type TeamRead = { ok: true; trip: TeamTrip } | { ok: false; reason: 'tooLong' | 'damaged' }

const pack = (trip: TeamTrip) => LZString.compressToEncodedURIComponent(JSON.stringify(shortKeys(clean(trip))))

/** Keep only the shared fields, in a fixed order: anything else is dropped. */
function clean(t: TeamTrip): TeamTrip {
  return {
    v: 1, id: t.id, revision: t.revision, size: t.size, ...(t.purpose ? { purpose: t.purpose } : {}),
    journeys: t.journeys.map(teamJourneyOf),
    hotels: t.hotels.map((h) => teamHotelOf(h, 1)),
  }
}

/** A link to this same page holding the trip. (There is no team file: a long trip is just a longer link.) */
export function teamShare(trip: TeamTrip, pageUrl: string): string {
  return pageUrl.split('#')[0] + JOIN + pack(trip)
}

/** Read a team link (whole or from '#/join/'). Checked before anything uses it. */
export function readTeam(text: string): TeamRead {
  if (text.length > READ_MAX) return { ok: false, reason: 'tooLong' }
  const t = text.trim()
  const at = t.indexOf(JOIN)
  const data = at >= 0 ? t.slice(at + JOIN.length) : null
  if (!data) return { ok: false, reason: 'damaged' }
  let raw: unknown
  try {
    const json = LZString.decompressFromEncodedURIComponent(data)
    if (!json) return { ok: false, reason: 'damaged' }
    raw = longKeys(JSON.parse(json))
  } catch {
    return { ok: false, reason: 'damaged' }
  }
  if (!teamTripShape(raw)) return { ok: false, reason: 'damaged' }
  return { ok: true, trip: clean(raw as TeamTrip) }
}
