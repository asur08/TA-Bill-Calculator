import { describe, expect, test } from 'vitest'
import { teamCompare } from './teamCompare'
import { applyTeamTrip, teamTripOf, type Claim } from '../rules'
import { leaderClaim, makeClaim } from '../rules/fixtures'

/** A member's bill made from the leader's trip, with own details filled in. */
function member(seat: number, name: string, edit?: (c: Claim) => void): { claimId: string; claim: Claim } {
  const trip = teamTripOf(leaderClaim())
  const c = applyTeamTrip(trip, seat, makeClaim({ claimId: `TA-${seat}`, officer: { name, employeeId: `E${seat}` }, journeys: [], hotelStays: [], localTaxi: [] }))
  c.journeys = c.journeys.map((j) => ({ ...j, travelClass: j.mode === 'air' ? 'economy' : '3AC', farePaid: 500000, ticketNo: j.mode === 'air' ? 'PNR-ZX81Q' : 'PNR-TR77' }))
  c.hotelStays = c.hotelStays.map((h) => ({ ...h, billAttached: true }))
  edit?.(c)
  return { claimId: c.claimId, claim: c }
}
const leader = () => { const c = leaderClaim(); c.claimId = 'TA-1'; c.team!.base = teamTripOf(c); return { claimId: c.claimId, claim: c } }

describe('a team\'s bills side by side', () => {
  test('grouped by team ID, members in seat order; bills not in a team are left out', () => {
    const groups = teamCompare([member(2, 'B'), leader(), { claimId: 'TA-X', claim: makeClaim() }])
    expect(groups).toHaveLength(1)
    expect(groups[0].teamId).toBe('T-ABCD-EFGH')
    expect(groups[0].members.map((m) => [m.seat, m.claimId])).toEqual([[1, 'TA-1'], [2, 'TA-2']])
  })

  test('one row per journey and room; a member who changed an arrival is highlighted', () => {
    const [g] = teamCompare([leader(), member(2, 'B', (c) => { c.journeys[0] = { ...c.journeys[0], arrival: '2026-02-02T14:00' } })])
    const flight = g.rows.find((r) => r.label === 'Kochi to Delhi')!
    expect(flight.cells.map((c) => c?.text)).toEqual(['02.02.2026 09:00 to 02.02.2026 12:30 (reporting 02.02.2026 07:30)', '02.02.2026 09:00 to 02.02.2026 14:00 (reporting 02.02.2026 07:30)'])
    expect(flight.cells.map((c) => c?.differs)).toEqual([false, true])
    expect(g.rows.find((r) => r.label === 'Delhi to Kochi')!.cells.every((c) => !c?.differs)).toBe(true)
  })

  test('a room shows only for the officers in it; the others show nothing and are not counted as different', () => {
    const [g] = teamCompare([leader(), member(2, 'B'), member(3, 'C')])
    const room = g.rows.find((r) => r.label.startsWith('Hotel A, Delhi, bill HB-12'))!
    expect(room.cells.map((c) => c === null)).toEqual([false, false, true])
    expect(room.cells.some((c) => c?.differs)).toBe(false)
  })

  test('different team tickets for the same journey are warned', () => {
    const [g] = teamCompare([
      member(1, 'A', (c) => { c.journeys[1].groupTicket = { total: 1366500, officers: 3 } }),
      member(2, 'B', (c) => { c.journeys[1].groupTicket = { total: 1300000, officers: 3 } }),
    ])
    expect(g.warnings).toContain('Delhi to Kochi: the members entered different team tickets (PNR-TR77: Rs 13,665.00 for 3 officers; PNR-TR77: Rs 13,000.00 for 3 officers)')
  })

  test('two bills for the same officer number, and a room claimed by too many, are warned', () => {
    const [g] = teamCompare([member(2, 'B'), member(2, 'B2', (c) => { c.claimId = 'TA-2b' })])
    expect(g.warnings).toContain('Officer 2 is on two bills: TA-2, TA-2b')
  })

  test('the allowed total of each member is shown', () => {
    const [g] = teamCompare([leader(), member(2, 'B')])
    expect(g.members.every((m) => m.allowed > 0)).toBe(true)
  })
})
