/** Food allowance: a lump sum per calendar day, by hours away (OM para 2 E(iv), E(v)). */
import { formatDate, minutesAwayPerDay } from './datetime'
import { formatRupees, percentOf } from './money'
import { getDailyRates } from './rates'
import { tourSpan } from './tour'
import type { Claim, LineResult } from './types'

/** Under 6 hours 30%; 6 to 12 hours (both ends included) 70%; over 12 hours 100%. */
function slab(minutes: number): { pct: number; words: string } {
  if (minutes < 360) return { pct: 30, words: 'under 6 hours' }
  if (minutes <= 720) return { pct: 70, words: '6 to 12 hours' }
  return { pct: 100, words: 'over 12 hours' }
}

export function foodLines(claim: Claim): LineResult[] {
  const span = tourSpan(claim)
  if (!span) return []

  return minutesAwayPerDay(span.start, span.end).map(({ date, minutes }) => {
    const lumpSum = getDailyRates(claim.officer.payLevel, date).food
    const { pct, words } = slab(minutes)
    const payable = percentOf(lumpSum, pct)
    const day = formatDate(date)
    const free = claim.other.freeMealsAndStay
    return {
      id: `food:${date}`,
      category: 'food',
      date,
      label: `Food ${day}`,
      claimed: payable,
      allowed: free ? 0 : payable,
      reason: free
        ? `Free meals and stay were provided, so no food allowance for ${day} (${formatRupees(payable)} would otherwise be due)`
        : `Away ${Math.floor(minutes / 60)} h ${minutes % 60} min on ${day} (${words}) → ${pct}% of ${formatRupees(lumpSum)} = ${formatRupees(payable)}`,
      ruleId: free ? 'FREE_BOARD' : 'FOOD_SLAB',
    } satisfies LineResult
  })
}
