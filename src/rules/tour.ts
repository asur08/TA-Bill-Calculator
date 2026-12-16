import { minutesAwayPerDay, toMinutes, type LocalDate, type LocalDateTime } from './datetime'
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

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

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
  let current: { start: LocalDateTime; end: LocalDateTime } | null = null
  for (const j of legs) {
    current = current
      ? { start: current.start, end: toMinutes(j.arrival) > toMinutes(current.end) ? j.arrival : current.end }
      : { start: j.departure, end: j.arrival }
    if (hq.trim() !== '' && same(j.to, hq)) {
      out.push(current)
      current = null
    }
  }
  if (current) out.push(current)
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
