/** Work out an LTC claim. Pure: the same claim always gives the same result. */
import { emptyResult, finishResult, type KindResult } from '../kinds/common'
import { blockCheck, leaveAndTimeWarnings, memberFlags } from './checks'
import { ltcChecklist } from './checklist'
import { encashmentLine } from './encashment'
import { ltcFareLines } from './fares'
import { LTC_RATES_VERSION } from './ltcRates'
import type { LtcClaim } from './types'
import { validateLtc } from './validate'

export const LTC_ENGINE_VERSION = '1.0.0'

export function calculateLtc(c: LtcClaim): KindResult {
  const errors = validateLtc(c)
  if (errors.length > 0) return emptyResult(errors, LTC_ENGINE_VERSION, LTC_RATES_VERSION)
  const fares = ltcFareLines(c)
  const block = blockCheck(c)
  const encash = encashmentLine(c)
  return finishResult({
    lines: [...fares.lines, ...(encash.line ? [encash.line] : [])],
    flags: [...memberFlags(c, fares.lines), ...block.flags],
    warnings: [...block.warnings, ...fares.warnings, ...encash.warnings, ...leaveAndTimeWarnings(c)],
    checklist: ltcChecklist(c),
    advance: c.advance,
    decisions: c.decisions,
    engineVersion: LTC_ENGINE_VERSION,
    ratesVersion: LTC_RATES_VERSION,
  })
}
