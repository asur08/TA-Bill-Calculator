/** Food allowance: a lump sum per calendar day, by hours away (OM para 2 E(iv), E(v)). */
import { formatDate } from './datetime'
import { formatRupees, percentOf } from './money'
import { getDailyRates } from './rates'
import { LOCAL_JOURNEY } from './rates'
import { awayMinutesByDay, localDuty } from './tour'
import type { Claim, LineResult } from './types'

/** Under 6 hours 30%; 6 to 12 hours (both ends included) 70%; over 12 hours 100%. */
function slab(minutes: number): { pct: number; words: string } {
  if (minutes < 360) return { pct: 30, words: 'under 6 hours' }
  if (minutes <= 720) return { pct: 70, words: '6 to 12 hours' }
  return { pct: 100, words: 'over 12 hours' }
}

export function foodLines(claim: Claim): LineResult[] {
  const local = localDuty(claim)
  return awayMinutesByDay(claim).map(({ date, minutes }) => {
    const lumpSum = getDailyRates(claim.officer.payLevel, date).food
    const { pct: tourPct, words } = slab(minutes)
    const pct = local ? tourPct * LOCAL_JOURNEY.foodFactor : tourPct
    const payable = percentOf(lumpSum, pct)
    const day = formatDate(date)
    const free = claim.other.freeMealsAndStay
    const away = `Away ${Math.floor(minutes / 60)} h ${minutes % 60} min on ${day} (${words})`
    if (local?.within8km) {
      return {
        id: `food:${date}`, category: 'food', date, label: `Food ${day}`, claimed: 0, allowed: 0, ruleId: 'LOCAL_WITHIN_8KM',
        reason: `Duty place ${local.km} km from the office, not beyond ${LOCAL_JOURNEY.minKm} km, so no daily allowance for ${day}`,
      } satisfies LineResult
    }
    return {
      id: `food:${date}`,
      category: 'food',
      date,
      label: `Food ${day}`,
      claimed: payable,
      allowed: free ? 0 : payable,
      reason: free
        ? `Free meals and stay were provided, so no food allowance for ${day} (${formatRupees(payable)} would otherwise be due)`
        : local
          ? `${away}, local journey: half of ${tourPct}% → ${pct}% of ${formatRupees(lumpSum)} = ${formatRupees(payable)}`
          : `${away} → ${pct}% of ${formatRupees(lumpSum)} = ${formatRupees(payable)}`,
      ruleId: free ? 'FREE_BOARD' : local ? 'LOCAL_JOURNEY' : 'FOOD_SLAB',
    } satisfies LineResult
  })
}
