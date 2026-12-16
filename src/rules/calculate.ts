/** The single entry point: a claim and settings in, a full result out. Pure and repeatable. */
import { documentChecklist } from './checklist'
import { fareLines } from './fares'
import { foodLines } from './food'
import { hotelLines } from './hotel'
import { roundToRupee } from './money'
import { RATES_VERSION } from './rates'
import type { Settings } from './settings'
import { taxiLines } from './taxi'
import type { Claim, ClaimResult, LineCategory, LineResult } from './types'
import { validateClaim } from './validate'
import { claimWarnings } from './warnings'

export const ENGINE_VERSION = '1.1.0'

/** The amount paid or refunded is a whole rupee amount when rounding is on; a refund is rounded on its size. */
const roundNet = (net: number) => (net < 0 ? -roundToRupee(-net) : roundToRupee(net))

const ZERO: Record<LineCategory, number> = { fare: 0, food: 0, hotel: 0, taxi: 0 }

export function calculateClaim(claim: Claim, settings: Settings): ClaimResult {
  const common = { engineVersion: ENGINE_VERSION, ratesVersion: RATES_VERSION, settingsUsed: settings }
  const errors = validateClaim(claim)
  if (errors.length > 0) {
    return {
      errors, lines: [], flags: [], warnings: [], checklist: [], subtotals: { ...ZERO },
      totalClaimed: 0, totalAllowedExact: 0, totalAllowed: 0, advance: 0, netPayable: 0, provisional: false, ...common,
    }
  }

  const fares = fareLines(claim)
  const lines: LineResult[] = [...fares.lines, ...foodLines(claim), ...hotelLines(claim, settings), ...taxiLines(claim)]
  const subtotals = { ...ZERO }
  let totalClaimed = 0
  for (const l of lines) {
    subtotals[l.category] += l.allowed
    totalClaimed += l.claimed
  }
  const totalAllowedExact = lines.reduce((sum, l) => sum + l.allowed, 0)
  const totalAllowed = settings.roundTotal ? roundToRupee(totalAllowedExact) : totalAllowedExact
  const advance = claim.other.advance

  return {
    errors,
    lines,
    flags: fares.flags,
    warnings: [...fares.warnings, ...claimWarnings(claim)],
    checklist: documentChecklist(claim, lines, fares.flags),
    subtotals,
    totalClaimed,
    totalAllowedExact,
    totalAllowed,
    advance,
    netPayable: settings.roundTotal ? roundNet(totalAllowed - advance) : totalAllowed - advance,
    provisional: fares.flags.some((f) => f.decided === undefined),
    ...common,
  }
}
