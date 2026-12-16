/** Food allowance: a lump sum per calendar day, by hours away (OM para 2 E(iv), E(v)); half for local journeys. */
import { formatDate } from './datetime'
import { formatRupees, percentOf } from './money'
import { getDailyRates, LOCAL_JOURNEY } from './rates'
import { awayByDay } from './tour'
import type { Claim, LineResult } from './types'

/** Under 6 hours 30%; 6 to 12 hours (both ends included) 70%; over 12 hours 100%. */
function slab(minutes: number): { pct: number; words: string } {
  if (minutes < 360) return { pct: 30, words: 'under 6 hours' }
  if (minutes <= 720) return { pct: 70, words: '6 to 12 hours' }
  return { pct: 100, words: 'over 12 hours' }
}

const hours = (minutes: number) => `${Math.floor(minutes / 60)} h ${minutes % 60} min`

/**
 * One line a day. Outstation time and local-journey time on the same day are each paid by their own rule and added up,
 * but never to more than one full day's food. Time on a local trip within 8 km earns nothing (SR 71).
 */
export function foodLines(claim: Claim): LineResult[] {
  return awayByDay(claim).map(({ date, tour, local, local8 }) => {
    const lumpSum = getDailyRates(claim.officer.payLevel, date).food
    const day = formatDate(date)
    const base = { id: `food:${date}`, category: 'food' as const, date, label: `Food ${day}` }

    if (tour === 0 && local === 0) {
      return {
        ...base, claimed: 0, allowed: 0, ruleId: 'LOCAL_WITHIN_8KM',
        reason: `Away ${hours(local8)} on ${day} on a local journey to a duty place not beyond ${LOCAL_JOURNEY.minKm} km from the office, so no daily allowance`,
      } satisfies LineResult
    }

    const t = slab(tour)
    const l = slab(local)
    const tourAmount = tour > 0 ? percentOf(lumpSum, t.pct) : 0
    const localPct = l.pct * LOCAL_JOURNEY.foodFactor
    const localAmount = local > 0 ? percentOf(lumpSum, localPct) : 0
    const sum = tourAmount + localAmount
    const allowed = Math.min(sum, lumpSum)

    if (local === 0) {
      return {
        ...base, claimed: sum, allowed, ruleId: 'FOOD_SLAB',
        reason: `Away ${hours(tour)} on ${day} (${t.words}) → ${t.pct}% of ${formatRupees(lumpSum)} = ${formatRupees(tourAmount)}`,
      } satisfies LineResult
    }

    const parts = [
      ...(tour > 0 ? [`outstation tour ${hours(tour)} (${t.words}) → ${t.pct}% of ${formatRupees(lumpSum)} = ${formatRupees(tourAmount)}`] : []),
      `local journey ${hours(local)} (${l.words}) → half of ${l.pct}% = ${localPct}% of ${formatRupees(lumpSum)} = ${formatRupees(localAmount)}`,
    ]
    let reason = `On ${day}: ${parts.join(' + ')}`
    if (tour > 0) reason += ` = ${formatRupees(sum)}`
    if (sum > lumpSum) reason += `; one day's food is never more than ${formatRupees(lumpSum)}`
    return { ...base, claimed: sum, allowed, ruleId: 'LOCAL_JOURNEY', reason } satisfies LineResult
  })
}
