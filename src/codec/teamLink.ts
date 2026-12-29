/**
 * The team link and team file: how the shared part of a team trip goes from one officer's phone to the others'.
 * The trip rides in the part of the address after '#', which the browser never sends to any server.
 */
import LZString from 'lz-string'
import { teamHotelOf, teamJourneyOf, type TeamTrip } from '../rules'
import { longKeys, shortKeys, teamTripShape } from './codec'

/** Longest link offered; above this the trip goes in a team file (some apps cut long links). */
export const LINK_MAX = 2000
/** Longest text read at all, so a huge paste cannot freeze the phone. */
const READ_MAX = 200_000
const FILE_PREFIX = 'TTM1:'
const JOIN = '#/join/'

export type TeamShare = { kind: 'link'; link: string } | { kind: 'file'; text: string; fileName: string }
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

export function teamFileName(t: TeamTrip): string {
  return `Team-${t.id}-rev${t.revision}.tabteam`
}

/** A link to this same page when it is short enough, otherwise a team file to save and send. */
export function teamShare(trip: TeamTrip, pageUrl: string): TeamShare {
  const data = pack(trip)
  const link = pageUrl.split('#')[0] + JOIN + data
  return link.length <= LINK_MAX ? { kind: 'link', link } : { kind: 'file', text: FILE_PREFIX + data, fileName: teamFileName(trip) }
}

/** Read a team link (whole or from '#/join/'), or the text of a team file. Checked before anything uses it. */
export function readTeam(text: string): TeamRead {
  if (text.length > READ_MAX) return { ok: false, reason: 'tooLong' }
  const t = text.trim()
  const at = t.indexOf(JOIN)
  const data = t.startsWith(FILE_PREFIX) ? t.slice(FILE_PREFIX.length) : at >= 0 ? t.slice(at + JOIN.length) : null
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
