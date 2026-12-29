import { describe, expect, test } from 'vitest'
import { rupeesInWords, splitRupees, taForm } from './taForm'
import { calculateClaim, DEFAULT_SETTINGS, type Claim } from '../../rules'
import { airJourney, journey, leaderClaim, level5AirClaim, makeClaim, test1Claim } from '../../rules/fixtures'
import { applyTeamTrip, teamTripOf } from '../../rules'

const form = (c: Claim) => taForm(c, calculateClaim(c, DEFAULT_SETTINGS))

describe('rupees in words (Indian numbering)', () => {
  test('whole rupees, lakhs and crores, paise', () => {
    expect(rupeesInWords(0)).toBe('Rupees Zero only')
    expect(rupeesInWords(511900)).toBe('Rupees Five Thousand One Hundred Nineteen only')
    expect(rupeesInWords(1234567850)).toBe('Rupees One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight and Paise Fifty only')
    expect(rupeesInWords(1000000)).toBe('Rupees Ten Thousand only')
    expect(rupeesInWords(10000000)).toBe('Rupees One Lakh only')
    expect(rupeesInWords(5)).toBe('Rupees Zero and Paise Five only')
  })
  test('rupees and paise columns', () => {
    expect(splitRupees(511875)).toEqual({ rs: '5,118', ps: '75' })
    expect(splitRupees(600000)).toEqual({ rs: '6,000', ps: '00' })
  })
})

describe('Part A, item 5: one row per journey', () => {
  test('spec test 1: dates and times, places, mode and class, halt, purpose', () => {
    const c = test1Claim()
    c.other.purpose = 'Audit of the Bengaluru unit'
    const rows = form(c).rows
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({
      departure: '18.01.2026 14:00', from: 'Kochi', arrival: '19.01.2026 06:00', to: 'Bengaluru',
      mode: 'Train, AC 2-tier (2AC)', fare: null, km: '', halt: { days: 0, hours: 14 }, purpose: 'Audit of the Bengaluru unit',
    })
    expect(rows[1]).toMatchObject({ to: 'Kochi', halt: null, purpose: 'Return to headquarters' })
  })

  test('column 7 (road mileage) shows km only for journeys paid by the km, not the PFMS distance of a train or bus', () => {
    const c = makeClaim({ journeys: [
      journey({ id: 't', km: 350 }),
      journey({ id: 'b', mode: 'road', travelClass: 'bus', km: 40, farePaid: 5000, departure: '2026-02-03T09:00', arrival: '2026-02-03T12:00' }),
      journey({ id: 'c', mode: 'road', travelClass: 'ownCar', km: 120, departure: '2026-02-04T09:00', arrival: '2026-02-04T12:00' }),
    ] })
    expect(form(c).rows.map((r) => r.km)).toEqual(['', '', '120'])
  })

  test('a flight shows its reporting time; fare in rupees and paise; road km', () => {
    const c = makeClaim({ journeys: [
      airJourney({ departure: '2026-02-02T09:00', arrival: '2026-02-02T12:00', reportingTime: '2026-02-02T07:00', farePaid: 523450 }),
      journey({ id: 'r', from: 'Bengaluru', to: 'Mysuru', mode: 'road', travelClass: 'ownCar', km: 150, departure: '2026-02-03T09:00', arrival: '2026-02-03T12:00' }),
    ] })
    const [a, r] = form(c).rows
    expect(a).toMatchObject({ reporting: '02.02.2026 07:00', mode: 'Air, Economy class', fare: { rs: '5,234', ps: '50' } })
    expect(r).toMatchObject({ mode: 'Road, Own car', km: '150', fare: null })
  })

  test('on one ticket for the team, the fare column shows the officer\'s share', () => {
    const c = makeClaim({ officer: { payLevel: 9 }, journeys: [journey({ travelClass: '2AC', trainType: 'regular', groupTicket: { total: 900000, officers: 3 } })] })
    expect(form(c).rows[0].fare).toEqual({ rs: '3,000', ps: '00' })
  })

  test('a halt of more than a day is shown in days and hours', () => {
    const c = makeClaim({ journeys: [
      journey({ id: 'a', from: 'Kochi', to: 'Delhi', departure: '2026-02-01T08:00', arrival: '2026-02-01T12:00' }),
      journey({ id: 'b', from: 'Delhi', to: 'Kochi', departure: '2026-02-03T18:30', arrival: '2026-02-04T08:00' }),
    ] })
    expect(form(c).rows[0].halt).toEqual({ days: 2, hours: 6 })
  })
})

describe('Part A, items 6 to 12', () => {
  test('modes used: agent for air, N.A. when a mode is not used', () => {
    const f = form(test1Claim())
    expect(f.air).toBeNull()
    expect(f.rail).toBe(true)
    expect(f.roadModes).toBeNull()
    const air = form(makeClaim({ journeys: [airJourney({ bookingAgent: 'Balmer Lawrie' })] }))
    expect(air.air).toEqual({ agents: 'Balmer Lawrie' })
  })

  test('hotel stays with the daily rate and the total paid', () => {
    const f = form(test1Claim())
    expect(f.hotels).toEqual([{ from: '18.01.2026', to: '20.01.2026', name: 'Hotel Test, Bengaluru', dailyRate: 120000, total: 240000 }])
    expect(f.hotelTotal).toBe(240000)
  })

  test('higher class than entitled: the Level 5 flight', () => {
    const f = form(level5AirClaim())
    expect(f.higherClass).toEqual([{
      date: '02.02.2026', from: 'Kochi', to: 'Bengaluru', mode: 'Air', entitled: 'Not entitled to air travel (train: First Class)',
      travelled: 'Economy class', fare: 600000,
    }])
    expect(form(test1Claim()).higherClass).toEqual([])
  })

  test('road journeys between places connected by rail, and the advance', () => {
    const c = makeClaim({
      other: { advance: 300000 },
      journeys: [journey({ id: 'b', mode: 'road', travelClass: 'bus', railConnected: true, farePaid: 80000, entitledClassFare: 90000 })],
    })
    const f = form(c)
    expect(f.railConnectedRoad).toEqual([{ date: '02.02.2026', from: 'Kochi', to: 'Bengaluru', fare: 80000 }])
    expect(f.advance).toBe(300000)
  })
})

describe('Part B: the Bill Section figures', () => {
  test('spec test 1: DA by days at each rate, actual expenses, gross rounded, net and words', () => {
    const b = form(test1Claim()).partB
    expect(b.fares).toBe(0)
    expect(b.mileage).toBe(0)
    expect(b.da).toEqual([{ days: 1, rate: 100000, amount: 100000 }, { days: 2, rate: 70000, amount: 140000 }])
    expect(b.actual).toBe(187500 + 84375)
    expect(b.grossExact).toBe(511875)
    expect(b.gross).toBe(511900)
    expect(b.advance).toBe(0)
    expect(b.net).toBe(511900)
    expect(b.netInWords).toBe('Rupees Five Thousand One Hundred Nineteen only')
    expect(b.pending).toBe(0)
  })

  test('train, air and bus fares under (a); own car, taxi and auto under (b) with km and rate', () => {
    const c = makeClaim({ journeys: [
      journey({ id: 't', farePaid: 150000 }),
      journey({ id: 'r', from: 'Bengaluru', to: 'Mysuru', mode: 'road', travelClass: 'ownCar', km: 100, departure: '2026-02-03T09:00', arrival: '2026-02-03T12:00' }),
    ] })
    const b = form(c).partB
    expect(b.fares).toBe(150000)
    expect(b).toMatchObject({ mileageKm: 100, mileageRate: 3000, mileage: 300000 })
  })

  test('a local leg is paid up to the office-to-duty-place distance; Part B shows those km, not the km run', () => {
    const c = makeClaim({ journeys: [
      journey({ id: 'l1', from: 'Kochi', to: 'Aluva', mode: 'road', travelClass: 'ownCar', km: 25, local: true, localKm: 18, departure: '2026-02-02T09:00', arrival: '2026-02-02T10:00' }),
      journey({ id: 'r1', from: 'Aluva', to: 'Kochi', mode: 'road', travelClass: 'ownCar', km: 100, departure: '2026-02-02T12:00', arrival: '2026-02-02T15:00' }),
    ] })
    expect(form(c).partB).toMatchObject({ mileageKm: 118, mileage: 118 * 3000 })
  })

  test('different rates per km: no single rate is printed', () => {
    const c = makeClaim({ journeys: [
      journey({ id: 'r1', mode: 'road', travelClass: 'ownCar', km: 10 }),
      journey({ id: 'r2', mode: 'road', travelClass: 'ownTwoWheeler', km: 10, departure: '2026-02-03T09:00', arrival: '2026-02-03T12:00' }),
    ] })
    expect(form(c).partB).toMatchObject({ mileageKm: 20, mileageRate: null })
  })

  test('a refund due from the officer is said so; pending decisions are counted', () => {
    const c = test1Claim()
    c.other.advance = 600000
    const b = form(c).partB
    expect(b.net).toBe(-88100)
    expect(b.netInWords).toBe('Recoverable from the officer: Rupees Eight Hundred Eighty One only')
    expect(form(level5AirClaim()).partB.pending).toBe(1)
  })
})

describe('a team trip on the printout', () => {
  /** Officer 2's copy with one arrival changed from the team trip. */
  const member = () => {
    const c = applyTeamTrip(teamTripOf(leaderClaim()), 2, makeClaim({ journeys: [], hotelStays: [], localTaxi: [] }))
    c.journeys = c.journeys.map((j) => ({ ...j, travelClass: j.mode === 'air' ? 'economy' : '3AC', farePaid: 500000, ticketNo: j.mode === 'air' ? 'PNR-ZX81Q' : 'PNR-TR77' }))
    c.journeys[0] = { ...c.journeys[0], arrival: '2026-02-02T14:00' }
    c.hotelStays = c.hotelStays.map((h) => ({ ...h, billAttached: true }))
    return c
  }

  test('the PNR or ticket number is on every journey row', () => {
    expect(form(member()).rows.map((r) => r.pnr)).toEqual(['PNR-ZX81Q', 'PNR-TR77'])
    expect(form(test1Claim()).rows.every((r) => typeof r.pnr === 'string')).toBe(true)
  })

  test('rows that differ from the team trip are marked, and the footnote is asked for', () => {
    const f = form(member())
    expect(f.rows.map((r) => r.differs)).toEqual([true, false])
    expect(f.team).toEqual({ id: 'T-ABCD-EFGH', seat: 2, size: 3, differs: true })
    expect(form(test1Claim()).team).toBeNull()
  })

  test('a shared room shows the officer\'s share of the bill', () => {
    const [h] = form(member()).hotels
    expect(h).toMatchObject({ share: '1/2 of bill HB-12', total: 336000, dailyRate: 150000 })
    expect(h).not.toHaveProperty('differs')
  })
})
