/** A short summary of a worked-out claim: travel by air, rail and road; food, accommodation and local taxi; totals. */
import { daysBetween } from './datetime'
import { CLASS_NAMES } from './fares'
import type { Claim, ClaimResult, Journey, LineResult, Paise } from './types'

export interface SummaryRow { label: string; detail: string; claimed: Paise; allowed: Paise }
export interface Sum { claimed: Paise; allowed: Paise }

export interface ClaimSummary {
  travel: { air: SummaryRow; rail: SummaryRow; road: SummaryRow }
  travelTotal: Sum
  allowance: { food: SummaryRow; hotel: SummaryRow; taxi: SummaryRow }
  allowanceTotal: Sum
  totalClaimed: Paise
  totalAllowedExact: Paise
  totalAllowed: Paise
  advance: Paise
  netPayable: Paise
}

/** Kinds of road travel paid by the km, so the km are worth showing. */
const BY_THE_KM = ['ownCar', 'taxi', 'auto', 'ownTwoWheeler']

const count = (n: number, one: string, many: string) => (n === 0 ? 'Nil' : `${n} ${n === 1 ? one : many}`)
const add = (lines: (LineResult | undefined)[]): Sum => ({
  claimed: lines.reduce((s, l) => s + (l?.claimed ?? 0), 0),
  allowed: lines.reduce((s, l) => s + (l?.allowed ?? 0), 0),
})
const plus = (...sums: Sum[]): Sum => ({ claimed: sums.reduce((s, x) => s + x.claimed, 0), allowed: sums.reduce((s, x) => s + x.allowed, 0) })

/** "2 journeys: Bus, Own car 35 km, Department vehicle": each kind once, in the order first used. */
function roadDetail(legs: Journey[]): string {
  if (legs.length === 0) return 'Nil'
  const kinds = new Map<string, number>()
  for (const j of legs) kinds.set(j.travelClass, (kinds.get(j.travelClass) ?? 0) + (j.km ?? 0))
  const parts = [...kinds].map(([kind, km]) => `${CLASS_NAMES[kind] ?? kind}${BY_THE_KM.includes(kind) && km > 0 ? ` ${km} km` : ''}`)
  return `${count(legs.length, 'journey', 'journeys')}: ${parts.join(', ')}`
}

export function claimSummary(claim: Claim, result: ClaimResult): ClaimSummary {
  const lineOf = new Map(result.lines.map((l) => [l.id, l]))
  const byMode = (mode: Journey['mode']) => claim.journeys.filter((j) => j.mode === mode)
  const travelRow = (mode: Journey['mode'], label: string, detail: string): SummaryRow => ({
    label, detail, ...add(byMode(mode).map((j) => lineOf.get(`fare:${j.id}`))),
  })
  const air = travelRow('air', 'Air', count(byMode('air').length, 'journey', 'journeys'))
  const rail = travelRow('train', 'Rail', count(byMode('train').length, 'journey', 'journeys'))
  const road = travelRow('road', 'Road', roadDetail(byMode('road')))

  const ofCategory = (c: LineResult['category']) => result.lines.filter((l) => l.category === c)
  const food = ofCategory('food')
  const nights = claim.hotelStays.reduce((n, s) => n + Math.max(0, daysBetween(s.checkIn, s.checkOut)), 0)
  const allowance = {
    food: { label: 'Food', detail: count(food.length, 'day', 'days'), ...add(food) },
    hotel: { label: 'Accommodation (hotel)', detail: count(nights, 'night', 'nights'), ...add(ofCategory('hotel')) },
    taxi: { label: 'Local taxi', detail: count(claim.localTaxi.length, 'day', 'days'), ...add(ofCategory('taxi')) },
  }

  return {
    travel: { air, rail, road },
    travelTotal: plus(air, rail, road),
    allowance,
    allowanceTotal: plus(allowance.food, allowance.hotel, allowance.taxi),
    totalClaimed: result.totalClaimed,
    totalAllowedExact: result.totalAllowedExact,
    totalAllowed: result.totalAllowed,
    advance: result.advance,
    netPayable: result.netPayable,
  }
}
