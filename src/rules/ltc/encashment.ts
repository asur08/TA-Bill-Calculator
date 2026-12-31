/** Leave encashed with LTC: (basic pay + DA) ÷ 30 for each day, up to 10 days at a time and 60 in all. */
import type { KindLine, KindWarning } from '../kinds/common'
import { formatRupees } from '../money'
import { daOn, ENCASHMENT } from './ltcRates'
import { LTC_RULES } from './ltcRules'
import type { LtcClaim } from './types'

export function encashmentLine(c: LtcClaim): { line: KindLine | null; warnings: KindWarning[] } {
  if (!c.encash) return { line: null, warnings: [] }
  const days = Math.min(ENCASHMENT.daysPerLtc, ENCASHMENT.careerMax - c.earlier.encashedDays)
  if (days <= 0) {
    return { line: null, warnings: [{ code: 'LTC_ENCASH_MAX', severity: 'warning', message: `${ENCASHMENT.careerMax} days of leave have already been encashed with LTC: no more can be encashed.` }] }
  }
  const basic = c.officer.basicPay
  const da = daOn(c.leave.from)
  const daAmount = Math.round((basic * da.pct) / 100)
  const amount = Math.round(((basic + daAmount) * days) / ENCASHMENT.divisor)
  const warnings: KindWarning[] = []
  if (da.stale) {
    warnings.push({ code: 'LTC_DA_STALE', severity: 'decision', message: `DA after ${da.from.split('-').reverse().join('.')} is not in the app's table. The DA used is ${da.pct}%: check the current rate.` })
  }
  warnings.push({ code: 'LTC_ENCASH_BALANCE', severity: 'info', message: 'Check the earned leave left after encashment against the leave account.' })
  return {
    line: {
      id: 'encash', group: 'encashment', date: c.leave.from || undefined, label: `Leave encashment, ${days} days`, claimed: amount, allowed: amount,
      reason: `(Basic ${formatRupees(basic)} + DA ${da.pct}% ${formatRupees(daAmount)}) ÷ ${ENCASHMENT.divisor} × ${days} days`,
      rule: LTC_RULES.encash,
    },
    warnings,
  }
}
