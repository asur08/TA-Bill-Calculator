/** What the medical register keeps for a passed medical bill. */
import type { LocalDate, LocalDateTime } from '../rules/datetime'
import type { Paise } from '../rules/money'
import type { HospitalType, MedClaim, MedLine, MedResult, Relation, Scheme } from '../rules/medical'
import type { KindEntryBase } from './kindStore'
import { officerKey } from './overlap'

export interface MedEntry extends KindEntryBase {
  officerKey: string
  officerName: string
  employeeId: string
  scheme: Scheme
  patient: Relation
  hospitalType: HospitalType
  hospitalName: string
  city: string
  from: LocalDate | ''
  to: LocalDate | ''
  rateListDate: string
  totalClaimed: Paise
  totalAllowed: Paise
  pendingCount: number
  netPayable: Paise
  lines: MedLine[]
  engineVersion: string
  claim: MedClaim
}

export function medEntryFrom(c: MedClaim, r: MedResult, passedAt: LocalDateTime): MedEntry {
  return {
    claimId: c.claimId, passedAt,
    officerKey: officerKey({ employeeId: c.officer.employeeId, officerName: c.officer.name }),
    officerName: c.officer.name, employeeId: c.officer.employeeId,
    scheme: c.scheme, patient: c.patient, hospitalType: c.hospitalType, hospitalName: c.hospitalName, city: c.city,
    from: c.visit === 'opd' ? c.opdDate : c.admitted, to: c.visit === 'opd' ? c.opdDate : c.discharged,
    rateListDate: c.rateListDate,
    totalClaimed: r.totalClaimed, totalAllowed: r.totalAllowed, pendingCount: r.pendingCount, netPayable: r.netPayable,
    lines: r.lines, engineVersion: r.engineVersion, claim: c,
  }
}
