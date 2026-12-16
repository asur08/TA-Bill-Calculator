import { toMinutes } from '../rules'
import type { RegisterEntry } from './entry'

const sameOfficer = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** Other bills of the same officer whose tour overlaps this one. A tour that starts when another ends is not an overlap. */
export function findRegisterOverlaps(entries: RegisterEntry[], candidate: RegisterEntry): RegisterEntry[] {
  const start = toMinutes(candidate.tourStart)
  const end = toMinutes(candidate.tourEnd)
  return entries.filter(
    (e) =>
      e.claimId !== candidate.claimId &&
      sameOfficer(e.employeeId, candidate.employeeId) &&
      toMinutes(e.tourStart) < end &&
      start < toMinutes(e.tourEnd),
  )
}
