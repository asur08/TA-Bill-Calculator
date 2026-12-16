import {
  tourSpan, type Claim, type ClaimResult, type Decision, type LineResult, type LocalDateTime, type Paise,
} from '../rules'

/** One passed bill, as kept in the register. The lines and versions are stored so a later rate change never alters an old bill. */
export interface RegisterEntry {
  claimId: string
  /** When the bill was passed (device clock, YYYY-MM-DDTHH:mm). */
  passedAt: LocalDateTime
  employeeId: string
  officerName: string
  designation: string
  payLevel: number
  tourStart: LocalDateTime
  tourEnd: LocalDateTime
  totalClaimed: Paise
  totalAllowed: Paise
  advance: Paise
  netPayable: Paise
  warningCount: number
  decisions: Record<string, Decision>
  lines: LineResult[]
  ratesVersion: string
  engineVersion: string
  claim: Claim
}

/** The register entry for a claim (with the checker's decisions already in `claim.decisions`) and its worked-out result. */
export function entryFrom(claim: Claim, result: ClaimResult, passedAt: LocalDateTime): RegisterEntry {
  const span = tourSpan(claim)
  if (result.errors.length > 0 || !span) throw new Error('This claim cannot be worked out, so it cannot be passed')
  return {
    claimId: claim.claimId,
    passedAt,
    employeeId: claim.officer.employeeId,
    officerName: claim.officer.name,
    designation: claim.officer.designation,
    payLevel: claim.officer.payLevel,
    tourStart: span.start,
    tourEnd: span.end,
    totalClaimed: result.totalClaimed,
    totalAllowed: result.totalAllowed,
    advance: result.advance,
    netPayable: result.netPayable,
    warningCount: result.warnings.length,
    decisions: claim.decisions,
    lines: result.lines,
    ratesVersion: result.ratesVersion,
    engineVersion: result.engineVersion,
    claim,
  }
}
