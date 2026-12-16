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

/** A local journey (inside the city of the office), with whether the duty place is within the 8 km limit. */
export function localDuty(claim: Claim): { km: number; within8km: boolean } | null {
  const o = claim.other
  if (!o.localJourney || o.localDutyKm === undefined) return null
  return { km: o.localDutyKm, within8km: o.localDutyKm <= LOCAL_JOURNEY.minKm }
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

type Leg = Claim['journeys'][number]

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

/**
 * The time actually spent away from headquarters, one entry per continuous stay away: a stay ends when a journey
 * arrives back at headquarters and the next journey starts a new one. Days at home between two tours are not away.
 * With no headquarters entered, the whole span is one absence.
 */
export function absences(claim: Claim): { start: LocalDateTime; end: LocalDateTime }[] {
  const legs = claim.journeys
    .filter((j) => toMinutes(j.arrival) > toMinutes(j.departure))
    .sort((a, b) => toMinutes(a.departure) - toMinutes(b.departure) || toMinutes(a.arrival) - toMinutes(b.arrival))
  const hq = claim.officer.headquarters
  const out: { start: LocalDateTime; end: LocalDateTime }[] = []
  let current: Leg[] = []
  for (const j of legs) {
    current.push(j)
    if (hq.trim() !== '' && same(j.to, hq)) {
      out.push(timeAway(current))
      current = []
    }
  }
  if (current.length > 0) out.push(timeAway(current))
  return out
}

/** Minutes away on each calendar day, adding up every absence that touches the day. Days with none are left out. */
export function awayMinutesByDay(claim: Claim): { date: LocalDate; minutes: number }[] {
  const byDay = new Map<LocalDate, number>()
  for (const a of absences(claim)) {
    for (const { date, minutes } of minutesAwayPerDay(a.start, a.end)) byDay.set(date, (byDay.get(date) ?? 0) + minutes)
  }
  return [...byDay].map(([date, minutes]) => ({ date, minutes })).sort((a, b) => (a.date < b.date ? -1 : 1))
}
