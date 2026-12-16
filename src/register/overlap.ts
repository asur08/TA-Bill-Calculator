import { absences, awayMinutesByDay, toMinutes, type LocalDate } from '../rules'
import type { RegisterEntry } from './entry'

const sameOfficer = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** Two bills overlap when the officer was away on both at the same time (days at home between two tours do not count). */
function overlapInTime(a: RegisterEntry, b: RegisterEntry): boolean {
  return absences(a.claim).some((x) =>
    absences(b.claim).some((y) => toMinutes(x.start) < toMinutes(y.end) && toMinutes(y.start) < toMinutes(x.end)),
  )
}

/** Other bills of the same officer whose time away overlaps this one. A tour that starts when another ends is not an overlap. */
export function findRegisterOverlaps(entries: RegisterEntry[], candidate: RegisterEntry): RegisterEntry[] {
  return entries.filter((e) => e.claimId !== candidate.claimId && sameOfficer(e.employeeId, candidate.employeeId) && overlapInTime(e, candidate))
}

const awayDates = (e: RegisterEntry) => new Set(awayMinutesByDay(e.claim).map((d) => d.date))

/**
 * Other bills of the same officer that do not overlap in time but share a calendar day (one ended in the morning, the
 * other started that evening). Food is paid per calendar day, so the same day may be claimed twice.
 */
export function findSharedDays(entries: RegisterEntry[], candidate: RegisterEntry): { entry: RegisterEntry; dates: LocalDate[] }[] {
  const overlapping = new Set(findRegisterOverlaps(entries, candidate).map((e) => e.claimId))
  const mine = awayDates(candidate)
  return entries
    .filter((e) => e.claimId !== candidate.claimId && sameOfficer(e.employeeId, candidate.employeeId) && !overlapping.has(e.claimId))
    .map((entry) => ({ entry, dates: [...awayDates(entry)].filter((d) => mine.has(d)).sort() }))
    .filter((x) => x.dates.length > 0)
}
