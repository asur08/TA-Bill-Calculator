/** What the medical register keeps for a passed medical bill. Never the patient's name or the illness. */
import type { LocalDate, LocalDateTime } from '../rules/datetime'
import type { KindLine, KindResult } from '../rules/kinds/common'
import type { Paise } from '../rules/money'
import type { MedClaim, PatientRelation } from '../rules/medical'
import type { Decision } from '../rules/types'
import type { KindEntryBase } from './kindStore'
import { officerKey } from './overlap'

export interface MedEntry extends KindEntryBase {
  officerKey: string
  officerName: string
  employeeId: string
  payLevel: number
  patientRelation: PatientRelation
  patientAge: number
  hospitalName: string
  hospitalCity: string
  admitted: LocalDate | ''
  discharged: LocalDate | ''
  /** Hospital bill numbers, as typed (used to find the same bill on two claims). */
  billNos: string[]
  totalClaimed: Paise
  totalAllowed: Paise
  advance: Paise
  netPayable: Paise
  lines: KindLine[]
  decisions: Record<string, Decision>
  ratesVersion: string
  engineVersion: string
  /** The claim with the patient's name and the illness taken out. */
  claim: MedClaim
}

/** The claim as the register keeps it: no patient name, no illness. */
export function withoutHealthDetails(c: MedClaim): MedClaim {
  return { ...c, patient: { ...c.patient, name: '' }, treatment: { ...c.treatment, diagnosis: '' } }
}

export function medEntryFrom(c: MedClaim, r: KindResult, passedAt: LocalDateTime): MedEntry {
  const decisions: Record<string, Decision> = {}
  for (const f of r.flags) if (f.decided) decisions[f.id] = f.decided
  const t = c.treatment
  return {
    claimId: c.claimId, passedAt,
    officerKey: officerKey({ employeeId: c.officer.employeeId, officerName: c.officer.name }),
    officerName: c.officer.name, employeeId: c.officer.employeeId, payLevel: c.officer.payLevel,
    patientRelation: c.patient.relation, patientAge: c.patient.age,
    hospitalName: t.hospitalName, hospitalCity: t.hospitalCity, admitted: t.admitted, discharged: t.discharged,
    billNos: [...new Set(c.items.map((i) => i.billNo.trim()).filter(Boolean))],
    totalClaimed: r.totalClaimed, totalAllowed: r.totalAllowed, advance: r.advance, netPayable: r.netPayable,
    lines: r.lines, decisions, ratesVersion: r.ratesVersion, engineVersion: r.engineVersion,
    claim: withoutHealthDetails({ ...c, decisions }),
  }
}
