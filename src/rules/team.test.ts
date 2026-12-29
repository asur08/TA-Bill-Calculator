import { describe, expect, test } from 'vitest'
import { leaderClaim, makeClaim } from './fixtures'
import { applyTeamTrip, newTeamId, teamTripOf } from './team'
import { validateClaim } from './validate'
import type { Claim, TeamTrip } from './types'

describe('the shared part of a team trip', () => {
  test('holds the journeys, the rooms of the whole team, and the purpose', () => {
    const t = teamTripOf(leaderClaim())
    expect(t).toMatchObject({ v: 1, id: 'T-ABCD-EFGH', size: 3, purpose: 'Search at M/s Example Traders' })
    expect(t.journeys).toEqual([
      { id: 'j1', from: 'Kochi', to: 'Delhi', mode: 'air', departure: '2026-02-02T09:00', arrival: '2026-02-02T12:30', reportingTime: '2026-02-02T07:30' },
      { id: 'j2', from: 'Delhi', to: 'Kochi', mode: 'train', departure: '2026-02-04T08:00', arrival: '2026-02-06T08:00' },
    ])
    expect(t.hotels.map((h) => [h.id, h.seats])).toEqual([['h1', [1, 2]], ['h2', [3]]])
    expect(t.hotels[0]).toEqual({ id: 'h1', checkIn: '2026-02-02', checkOut: '2026-02-04', hotelName: 'Hotel A', city: 'Delhi', amountPaid: 600000, gstPaid: 72000, billNo: 'HB-12', adultsOnBill: 2, seats: [1, 2] })
  })

  test('your test 3: no name, designation, employee ID, pay level, basic pay, headquarters, fare, class, ticket number, advance or taxi', () => {
    const text = JSON.stringify(teamTripOf(leaderClaim()))
    for (const key of ['name', 'designation', 'employeeId', 'payLevel', 'basicPay', 'headquarters', 'farePaid', 'travelClass', 'ticketNo', 'bookingAgent', 'boardingPassAttached', 'groupTicket', 'advance', 'localTaxi', 'billAttached', 'claimId', 'officer']) {
      expect(text).not.toContain(`"${key}"`)
    }
    for (const value of ['Asha', 'Menon', 'Superintendent', 'EMP-55501', '6170000', '812300', '455500', '1366500', 'PNR-ZX81Q', 'PNR-TR77', 'economy', '2AC', 'IRCTC', '2500000', 'DL-1C-9911', '31700']) {
      expect(text).not.toContain(value)
    }
  })

  test('the revision goes up only when the shared part changed since it was last shared', () => {
    const c = leaderClaim()
    c.team!.base = teamTripOf(c)
    const shared = c.team!.base.revision
    expect(teamTripOf(c).revision).toBe(shared)
    c.journeys[0] = { ...c.journeys[0], arrival: '2026-02-02T13:00' }
    expect(teamTripOf(c).revision).toBe(shared + 1)
  })
})

test('the first share is revision 1, even of an empty trip', () => {
  const c = makeClaim({ journeys: [], hotelStays: [], team: { id: 'T-1', size: 2, seat: 1, revision: 0, base: { v: 1, id: 'T-1', revision: 0, size: 2, journeys: [], hotels: [] } } })
  expect(teamTripOf(c).revision).toBe(1)
})

describe('a member opening the team trip', () => {
  const trip = (): TeamTrip => teamTripOf(leaderClaim())
  const blank = (): Claim => makeClaim({ officer: { name: '', designation: '', employeeId: '', payLevel: 7, basicPay: 0, headquarters: '' }, journeys: [], hotelStays: [], localTaxi: [] })

  test('gets the journeys with the personal boxes empty', () => {
    const c = applyTeamTrip(trip(), 2, blank())
    expect(c.journeys[1]).toEqual({ id: 'j2', from: 'Delhi', to: 'Kochi', mode: 'train', departure: '2026-02-04T08:00', arrival: '2026-02-06T08:00', travelClass: '', trainType: 'regular', farePaid: 0, ticketNo: '' })
    expect(c.journeys[0]).toMatchObject({ mode: 'air', reportingTime: '2026-02-02T07:30', travelClass: '', farePaid: 0, ticketNo: '' })
    expect(c.other.purpose).toBe('Search at M/s Example Traders')
    expect(c.officer.name).toBe('')
  })

  test('gets only the rooms the member stayed in: picking a roommate fills that room in on the roommate\'s copy', () => {
    expect(applyTeamTrip(trip(), 2, blank()).hotelStays).toEqual([
      { id: 'h1', checkIn: '2026-02-02', checkOut: '2026-02-04', hotelName: 'Hotel A', city: 'Delhi', amountPaid: 600000, gstPaid: 72000, billNo: 'HB-12', adultsOnBill: 2, seats: [1, 2], billAttached: false },
    ])
    expect(applyTeamTrip(trip(), 3, blank()).hotelStays.map((h) => h.id)).toEqual(['h2'])
  })

  test('keeps the team ID, size, seat and the trip as received', () => {
    const t = trip()
    expect(applyTeamTrip(t, 2, blank()).team).toEqual({ id: t.id, size: 3, seat: 2, revision: t.revision, base: t })
  })
})

describe('team ID', () => {
  test('looks like T-XXXX-XXXX and is random', () => {
    const ids = new Set(Array.from({ length: 50 }, () => newTeamId()))
    expect(ids.size).toBe(50)
    for (const id of ids) expect(id).toMatch(/^T-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/)
  })
})

describe('checks on a team claim', () => {
  const fields = (c: Claim) => validateClaim(c).map((e) => e.field)
  test('team size 2 to 6, seat within it', () => {
    const c = leaderClaim()
    expect(fields({ ...c, team: { ...c.team!, size: 7 } })).toContain('team.size')
    expect(fields({ ...c, team: { ...c.team!, seat: 4 } })).toContain('team.seat')
  })
  test('room seats within the team size, and the officer\'s own seat among them', () => {
    const c = leaderClaim()
    c.hotelStays[0] = { ...c.hotelStays[0], seats: [1, 4] }
    expect(fields(c)).toContain('hotelStays.0.seats')
    c.hotelStays[0] = { ...c.hotelStays[0], seats: [2, 3] }
    expect(fields(c)).toContain('hotelStays.0.seats')
  })
})
