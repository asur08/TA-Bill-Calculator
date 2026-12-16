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
