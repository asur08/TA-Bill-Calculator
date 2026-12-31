/** What the LTC register keeps for a passed LTC bill. */
import type { LocalDate, LocalDateTime } from '../rules/datetime'
import type { KindLine, KindResult } from '../rules/kinds/common'
import type { Paise } from '../rules/money'
import { blockLabel, blockOf, type LtcClaim, type LtcType } from '../rules/ltc'
import type { Decision } from '../rules/types'
import type { KindEntryBase } from './kindStore'
import { officerKey } from './overlap'

export interface LtcEntry extends KindEntryBase {
  officerKey: string
  officerName: string
  employeeId: string
  payLevel: number
  ltcType: LtcType
  /** The block the LTC counts against ('2026–2029'), the previous one when carried over. */
  block: string
  half: 1 | 2
  firstDate: LocalDate
  encashedDays: number
  totalClaimed: Paise
  totalAllowed: Paise
  advance: Paise
  netPayable: Paise
  lines: KindLine[]
  decisions: Record<string, Decision>
  ratesVersion: string
  engineVersion: string
  claim: LtcClaim
}

export function ltcEntryFrom(c: LtcClaim, r: KindResult, passedAt: LocalDateTime): LtcEntry {
  const firstDate = c.journeys.map((j) => j.departure.slice(0, 10)).filter(Boolean).sort()[0] ?? c.createdOn
  const now = blockOf(firstDate)
  const start = c.carriedOver ? now.start - 4 : now.start
  const enc = r.lines.find((l) => l.id === 'encash')
  const decisions: Record<string, Decision> = {}
  for (const f of r.flags) if (f.decided) decisions[f.id] = f.decided
  return {
    claimId: c.claimId, passedAt,
    officerKey: officerKey({ employeeId: c.officer.employeeId, officerName: c.officer.name }),
    officerName: c.officer.name, employeeId: c.officer.employeeId, payLevel: c.officer.payLevel, ltcType: c.ltcType,
    block: blockLabel({ start, end: start + 3, half: 1 }), half: c.carriedOver ? 2 : now.half, firstDate,
    encashedDays: enc && enc.allowed > 0 ? Number(/(\d+) days/.exec(enc.label)?.[1] ?? 0) : 0,
    totalClaimed: r.totalClaimed, totalAllowed: r.totalAllowed, advance: r.advance, netPayable: r.netPayable,
    lines: r.lines, decisions, ratesVersion: r.ratesVersion, engineVersion: r.engineVersion, claim: { ...c, decisions },
  }
}
