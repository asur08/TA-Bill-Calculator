/**
 * What LTC and medical claims share: their lines, flags, warnings and result, and how the total is made.
 * (TA bills keep their own types in ../types.ts; nothing here is used by them.)
 */
import type { LocalDate } from '../datetime'
import { roundToRupee, type Paise } from '../money'
import type { ChecklistItem, Decision, ValidationError } from '../types'

export interface KindLine {
  id: string
  /** fare, encashment, package, room … (used for grouping and Excel) */
  group: string
  date?: LocalDate
  label: string
  claimed: Paise
  allowed: Paise
  reason: string
  /** The rule applied, already as text: 'LTC fare within entitled class — CCS (LTC) Rules 1988 …' */
  rule: string
  flagId?: string
}

export interface KindFlag {
  id: string
  /** The lines this question is about; '*' is the whole claim. */
  lineIds: string[] | '*'
  rule: string
  question: string
  options: { choice: Decision; label: string; amount: Paise }[]
  /** What counts until someone decides. */
  provisional: Decision
  decided?: Decision
  /** Amount allowed for each affected line when the answer is 'restrict' (a missing id means 0). */
  restricted: Record<string, Paise>
}

export interface KindWarning { code: string; severity: 'info' | 'warning' | 'decision'; message: string }

export interface KindResult {
  errors: ValidationError[]
  lines: KindLine[]
  flags: KindFlag[]
  warnings: KindWarning[]
  checklist: ChecklistItem[]
  totalClaimed: Paise
  totalAllowedExact: Paise
  totalAllowed: Paise
  advance: Paise
  netPayable: Paise
  provisional: boolean
  engineVersion: string
  ratesVersion: string
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
/** The amount paid or refunded is whole rupees; a refund is rounded on its size. */
const roundNet = (net: number) => (net < 0 ? -roundToRupee(-net) : roundToRupee(net))

export function emptyResult(errors: ValidationError[], engineVersion: string, ratesVersion: string): KindResult {
  return {
    errors, lines: [], flags: [], warnings: [], checklist: [],
    totalClaimed: 0, totalAllowedExact: 0, totalAllowed: 0, advance: 0, netPayable: 0, provisional: false, engineVersion, ratesVersion,
  }
}

/** Apply the answers to the flags (or their provisional answers), then add up. Lines keep paise; the total is rounded. */
export function finishResult(input: {
  lines: KindLine[]; flags: KindFlag[]; warnings: KindWarning[]; checklist: ChecklistItem[]; advance: Paise
  decisions: Record<string, Decision>; engineVersion: string; ratesVersion: string
}): KindResult {
  const flags = input.flags.map((f) => ({ ...f, decided: input.decisions[f.id] }))
  let lines = input.lines.map((l) => ({ ...l }))
  for (const f of flags) {
    if ((f.decided ?? f.provisional) !== 'restrict') continue
    lines = lines.map((l) => (f.lineIds === '*' || f.lineIds.includes(l.id) ? { ...l, allowed: Math.min(l.allowed, f.restricted[l.id] ?? 0) } : l))
  }
  const exact = sum(lines.map((l) => l.allowed))
  return {
    errors: [],
    lines,
    flags,
    warnings: input.warnings,
    checklist: input.checklist,
    totalClaimed: sum(lines.map((l) => l.claimed)),
    totalAllowedExact: exact,
    totalAllowed: roundToRupee(exact),
    advance: input.advance,
    netPayable: roundNet(exact - input.advance),
    provisional: flags.some((f) => f.decided === undefined),
    engineVersion: input.engineVersion,
    ratesVersion: input.ratesVersion,
  }
}
