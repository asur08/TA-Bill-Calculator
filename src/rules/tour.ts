import { minutesAwayPerDay, toMinutes, type LocalDate, type LocalDateTime } from './datetime'
import { LOCAL_JOURNEY } from './rates'
import type { Claim } from './types'

export interface TourSpan { start: LocalDateTime; end: LocalDateTime; firstDate: LocalDate; lastDate: LocalDate }

/** Earliest departure to latest arrival; `lastDate` is the last day with any time away. Null when there is no span. */
export function tourSpan(claim: Claim): TourSpan | null {
  if (claim.journeys.length === 0) return null
  const start = claim.journeys.map((j) => j.departure).reduce((a, b) => (toMinutes(a) <= toMinutes(b) ? a : b))
  const end = claim.journeys.map((j) => j.arrival).reduce((a, b) => (toMinutes(a) >= toMinutes(b) ? a : b))
  const days = minutesAwayPerDay(start, end)
  if (days.length === 0) return null
  return { start, end, firstDate: days[0].date, lastDate: days[days.length - 1].date }
}

type Leg = Claim['journeys'][number]

/**
 * A local journey leg (SR 71 note 3): a road journey ticked as inside the city of the office, with its distance from
 * the office entered. `within8km` is true when the duty place is not beyond 8 km, so no daily allowance is due.
 * Anything else (not ticked, not a road journey, no distance) is an ordinary journey.
 */
export function localLeg(j: Leg): { km: number; within8km: boolean } | null {
  if (j.mode !== 'road' || !j.local || typeof j.localKm !== 'number' || !Number.isFinite(j.localKm) || j.localKm <= 0) return null
  return { km: j.localKm, within8km: j.localKm <= LOCAL_JOURNEY.minKm }
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/**
 * When the journey from headquarters is a flight, time away starts at the scheduled reporting time at the airport
 * and ends when the flight lands (SR 71 note 1). So road legs before the first flight (the ride to the airport) and
 * after the last flight (the ride home) do not count. Trains and buses are unchanged: they count from the first
 * departure entered.
 */
function timeAway(legs: Leg[]): { start: LocalDateTime; end: LocalDateTime } {
  const firstAir = legs.findIndex((j) => j.mode === 'air')
  const lastAir = legs.findLastIndex((j) => j.mode === 'air')
  const onlyRoad = (list: Leg[]) => list.every((j) => j.mode === 'road')
  const startLeg = firstAir >= 0 && onlyRoad(legs.slice(0, firstAir)) ? firstAir : 0
  const s = legs[startLeg]
  const start = s.mode === 'air' && s.reportingTime && toMinutes(s.reportingTime) <= toMinutes(s.departure) ? s.reportingTime : s.departure
  const counted = lastAir >= 0 && onlyRoad(legs.slice(lastAir + 1)) ? legs.slice(0, lastAir + 1) : legs
  const end = counted.map((j) => j.arrival).reduce((a, b) => (toMinutes(a) >= toMinutes(b) ? a : b))
  return { start, end }
}

/** Each continuous stay away from headquarters, as the journeys it is made of. */
function stays(claim: Claim): Leg[][] {
  const legs = claim.journeys
    .filter((j) => toMinutes(j.arrival) > toMinutes(j.departure))
    .sort((a, b) => toMinutes(a.departure) - toMinutes(b.departure) || toMinutes(a.arrival) - toMinutes(b.arrival))
  const hq = claim.officer.headquarters
  const out: Leg[][] = []
  let current: Leg[] = []
  for (const j of legs) {
    current.push(j)
    if (hq.trim() !== '' && same(j.to, hq)) {
      out.push(current)
      current = []
    }
  }
  if (current.length > 0) out.push(current)
  return out
}

/**
 * The time actually spent away from headquarters, one entry per continuous stay away: a stay ends when a journey
 * arrives back at headquarters and the next journey starts a new one. Days at home between two tours are not away.
 * With no headquarters entered, the whole span is one absence.
 */
export function absences(claim: Claim): { start: LocalDateTime; end: LocalDateTime }[] {
  return stays(claim).map(timeAway)
}

/**
 * What kind of stay away it was. `local`: every journey in it is a local journey beyond 8 km (half food, no hotel);
 * `local8`: all local and none beyond 8 km (no daily allowance at all); `tour`: anything else, so a local leg that
 * is part of a longer stay away counts as an outstation tour.
 */
export type AbsenceKind = 'tour' | 'local' | 'local8'

export function classifiedAbsences(claim: Claim): { start: LocalDateTime; end: LocalDateTime; kind: AbsenceKind }[] {
  return stays(claim).map((legs) => {
    const locals = legs.map(localLeg)
    const allLocal = locals.every((l) => l !== null)
    const kind: AbsenceKind = !allLocal ? 'tour' : locals.every((l) => l!.within8km) ? 'local8' : 'local'
    return { ...timeAway(legs), kind }
  })
}

/** Minutes away on each calendar day, adding up every absence that touches the day. Days with none are left out. */
export function awayMinutesByDay(claim: Claim): { date: LocalDate; minutes: number }[] {
  const byDay = new Map<LocalDate, number>()
  for (const a of absences(claim)) {
    for (const { date, minutes } of minutesAwayPerDay(a.start, a.end)) byDay.set(date, (byDay.get(date) ?? 0) + minutes)
  }
  return [...byDay].map(([date, minutes]) => ({ date, minutes })).sort((a, b) => (a.date < b.date ? -1 : 1))
}

export interface DayAway { date: LocalDate; tour: number; local: number; local8: number }

/** Minutes away on each calendar day, split by kind of stay away. Days with none are left out. */
export function awayByDay(claim: Claim): DayAway[] {
  const byDay = new Map<LocalDate, DayAway>()
  for (const a of classifiedAbsences(claim)) {
    for (const { date, minutes } of minutesAwayPerDay(a.start, a.end)) {
      const d = byDay.get(date) ?? { date, tour: 0, local: 0, local8: 0 }
      d[a.kind] += minutes
      byDay.set(date, d)
    }
  }
  return [...byDay.values()].sort((a, b) => (a.date < b.date ? -1 : 1))
}

/** The kinds of time away on a date, or null when the officer is not away at all that day. */
export function awayOn(claim: Claim): (date: LocalDate) => DayAway | null {
  const byDate = new Map(awayByDay(claim).map((d) => [d.date, d]))
  return (date) => byDate.get(date) ?? null
}
