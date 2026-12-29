import { describe, expect, test } from 'vitest'
import { leaderClaim, makeClaim } from './fixtures'
import { applyTeamTrip, teamDiffs, teamTripOf } from './team'
import { claimWarnings } from './warnings'
import type { Claim } from './types'

/** Officer 2's copy, straight from the link, with their own class and fare filled in. */
function member(): Claim {
  const trip = teamTripOf(leaderClaim())
  const c = applyTeamTrip(trip, 2, makeClaim({ journeys: [], hotelStays: [], localTaxi: [] }))
  c.journeys = c.journeys.map((j) => ({ ...j, travelClass: j.mode === 'air' ? 'economy' : '3AC', farePaid: 500000, ticketNo: 'OWN-1' }))
  c.hotelStays = c.hotelStays.map((h) => ({ ...h, billAttached: true }))
  return c
}

describe('what differs from the team trip', () => {
  test('nothing, when only personal boxes were filled in', () => {
    expect(teamDiffs(member())).toEqual({ journeys: {}, hotels: {}, removed: [] })
  })
  test('a changed arrival marks that journey', () => {
    const c = member()
    c.journeys[0] = { ...c.journeys[0], arrival: '2026-02-02T14:00' }
    expect(teamDiffs(c).journeys).toEqual({ j1: 'changed' })
  })
  test('an added journey or room, and a removed one', () => {
    const c = member()
    c.journeys.push({ ...c.journeys[1], id: 'mine', from: 'Kochi', to: 'Aluva' })
    c.hotelStays = []
    expect(teamDiffs(c)).toEqual({ journeys: { mine: 'added' }, hotels: {}, removed: ['Hotel A, Delhi (02.02.2026 to 04.02.2026)'] })
  })
  test('a changed room: amount, seats', () => {
    const c = member()
    c.hotelStays[0] = { ...c.hotelStays[0], amountPaid: 700000 }
    expect(teamDiffs(c).hotels).toEqual({ h1: 'changed' })
  })
  test('rooms the officer was not in are not counted as removed', () => {
    expect(teamDiffs(member()).removed).toEqual([])
  })
  test('a team trip not shared yet: nothing to differ from', () => {
    const c = leaderClaim()
    c.team = { ...c.team!, revision: 0, base: { ...c.team!.base, revision: 0, journeys: [], hotels: [] } }
    expect(teamDiffs(c)).toEqual({ journeys: {}, hotels: {}, removed: [] })
  })
  test('not a team trip: nothing', () => {
    expect(teamDiffs(makeClaim())).toEqual({ journeys: {}, hotels: {}, removed: [] })
  })
})

describe('the differences as warnings', () => {
  test('one line each, "differs from team trip"', () => {
    const c = member()
    c.journeys[0] = { ...c.journeys[0], arrival: '2026-02-02T14:00' }
    c.hotelStays = []
    const w = claimWarnings(c).filter((x) => x.code === 'TEAM_DIFF')
    expect(w.map((x) => x.message)).toEqual([
      'Journey Kochi to Delhi (02.02.2026) differs from team trip T-ABCD-EFGH',
      'Hotel A, Delhi (02.02.2026 to 04.02.2026) is in team trip T-ABCD-EFGH but not in this claim',
    ])
    expect(w.every((x) => x.severity === 'info')).toBe(true)
  })
})
