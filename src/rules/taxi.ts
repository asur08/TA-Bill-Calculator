/** Local taxi per day (OM para 2 E(i), E(iii)). Not affected by free meals and stay. */
import { formatDate } from './datetime'
import { formatRupees } from './money'
import { getDailyRates, LOCAL_JOURNEY } from './rates'
import { awayOn } from './tour'
import type { Claim, LineResult } from './types'

export function taxiLines(claim: Claim): LineResult[] {
  const level = claim.officer.payLevel
  const awayAt = awayOn(claim)
  return claim.localTaxi.map((t) => {
    const rule = getDailyRates(level, t.date).taxi
    const base = {
      id: `taxi:${t.id}`,
      category: 'taxi' as const,
      date: t.date,
      label: `Local taxi ${formatDate(t.date)} (${t.vehicleNo})`,
      claimed: t.amount,
    }

    // A day spent only on local journeys to a duty place within 8 km earns no daily allowance, so no taxi either.
    const away = awayAt(t.date)
    if (away && away.tour === 0 && away.local === 0 && away.local8 > 0) {
      return {
        ...base, allowed: 0, ruleId: 'LOCAL_WITHIN_8KM',
        reason: `Local journey to a duty place not beyond ${LOCAL_JOURNEY.minKm} km from the office: no daily allowance, so no local taxi`,
      } satisfies LineResult
    }

    if (rule.kind === 'perDay') {
      const allowed = Math.min(t.amount, rule.limit)
      return {
        ...base, allowed, ruleId: 'TAXI_LIMIT',
        reason: `Paid ${formatRupees(t.amount)}; daily limit ${formatRupees(rule.limit)} → ${formatRupees(allowed)} (Level ${level})`,
      } satisfies LineResult
    }

    if (rule.kind === 'kmCap') {
      if (t.km === undefined || t.km <= 0) {
        return {
          ...base, allowed: t.amount, ruleId: 'TAXI_50KM',
          reason: `AC taxi up to ${rule.km} km a day; km not entered, so ${formatRupees(t.amount)} is taken as within ${rule.km} km (checker to confirm)`,
        } satisfies LineResult
      }
      if (t.km <= rule.km) {
        return {
          ...base, allowed: t.amount, ruleId: 'TAXI_50KM',
          reason: `AC taxi up to ${rule.km} km a day; ${t.km} km run → ${formatRupees(t.amount)} allowed in full`,
        } satisfies LineResult
      }
      const allowed = Math.round((t.amount * rule.km) / t.km)
      return {
        ...base, allowed, ruleId: 'TAXI_50KM',
        reason: `AC taxi up to ${rule.km} km a day; ${t.km} km run, so ${formatRupees(t.amount)} × ${rule.km} km ÷ ${t.km} km = ${formatRupees(allowed)}`,
      } satisfies LineResult
    }

    return {
      ...base, allowed: t.amount, ruleId: 'TAXI_ACTUAL',
      reason: `AC taxi at actual cost for official engagements (Level ${level}) → ${formatRupees(t.amount)}`,
    } satisfies LineResult
  })
}
