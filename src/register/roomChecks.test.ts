import { describe, expect, test } from 'vitest'
import { entryFrom, type RegisterEntry } from './entry'
import { roomIssues } from './roomChecks'
import { calculateClaim, DEFAULT_SETTINGS, type Claim, type HotelStay } from '../rules'
import { makeClaim, trainJourney } from '../rules/fixtures'

let n = 0
/** A bill of one officer with one stay on hotel bill HB-12 (Rs 6,000), shared as given. */
function bill(officer: string, stay: Partial<HotelStay>): RegisterEntry {
  n += 1
  const c: Claim = makeClaim({
    claimId: `TA-${n}`,
    officer: { name: officer, employeeId: officer },
    journeys: [
      trainJourney({ id: 'go', from: 'Kochi', to: 'Madurai', departure: '2026-02-02T08:00', arrival: '2026-02-02T14:00' }),
      trainJourney({ id: 'back', from: 'Madurai', to: 'Kochi', departure: '2026-02-03T08:00', arrival: '2026-02-03T14:00' }),
    ],
    hotelStays: [{ id: 'h1', checkIn: '2026-02-02', checkOut: '2026-02-03', amountPaid: 600000, hotelName: 'Hotel A', city: 'Madurai', billAttached: true, billNo: 'HB-12', ...stay }],
  })
  return entryFrom(c, calculateClaim(c, DEFAULT_SETTINGS), '2026-02-10T10:00')
}

describe('hotel bills across the register', () => {
  test('two officers who shared a room, each claiming half: no warning', () => {
    expect(roomIssues([bill('E1', { roomOfficers: 2 }), bill('E2', { roomOfficers: 2 })])).toEqual([])
  })

  test('one bill number claimed by more officers than shared the room', () => {
    const issues = roomIssues([bill('E1', { roomOfficers: 2 }), bill('E2', { roomOfficers: 2 }), bill('E3', { roomOfficers: 2 })])
    expect(issues.map((i) => i.message)).toContain('Hotel bill HB-12 (Hotel A, Madurai) is claimed by 3 officers, but at most 2 shared the room')
    expect(issues[0].claimIds).toHaveLength(3)
  })

  test('shares that add up to more than the whole bill', () => {
    // E1 says the room was his alone; E2 says it was shared by two: 100% + 50%.
    const issues = roomIssues([bill('E1', {}), bill('E2', { roomOfficers: 2 })])
    expect(issues.map((i) => i.message)).toContain('Claimed shares of hotel bill HB-12 (Hotel A, Madurai) add up to 150% of the bill (Rs 9,000.00 of Rs 6,000.00)')
  })

  test('rounding to the paise is allowed: three shares of Rs 1,000.01', () => {
    const three = ['E1', 'E2', 'E3'].map((o) => bill(o, { amountPaid: 100001, roomOfficers: 3 }))
    expect(roomIssues(three)).toEqual([])
  })

  test('the same officer\'s own bill passed twice is one claimant, and different hotels with the same bill number are apart', () => {
    expect(roomIssues([bill('E1', { roomOfficers: 2 }), bill('E1', { roomOfficers: 2 })]).filter((i) => i.kind === 'claimants')).toEqual([])
    expect(roomIssues([bill('E1', {}), bill('E2', { hotelName: 'Hotel B' })])).toEqual([])
  })

  test('stays without a bill number are not compared; bill numbers match whatever the spacing or case', () => {
    expect(roomIssues([bill('E1', { billNo: undefined }), bill('E2', { billNo: undefined })])).toEqual([])
    expect(roomIssues([bill('E1', { billNo: 'hb 12' }), bill('E2', { billNo: 'HB 12 ' })]).length).toBeGreaterThan(0)
  })
})
