import { describe, expect, test } from 'vitest'
import { calculateClaim, DEFAULT_SETTINGS, type Claim } from '../../rules'
import { airJourney, journey, level5AirClaim, makeClaim, test1Claim } from '../../rules/fixtures'
import { pfmsFileName, pfmsMode, pfmsSheet } from './pfmsSheet'

const sheet = (c: Claim) => pfmsSheet(c, calculateClaim(c, DEFAULT_SETTINGS))
const value = (items: { label: string; value: string }[], label: string) => items.find((i) => i.label === label)?.value

describe('mode and class in PFMS\'s own words', () => {
  const j = (o: Parameters<typeof journey>[0]) => journey(o)
  test('air', () => {
    expect(pfmsMode(airJourney({ travelClass: 'economy' }))).toMatchObject({ mode: 'Air', travelClass: 'Economy' })
    expect(pfmsMode(airJourney({ travelClass: 'business' }))).toMatchObject({ mode: 'Air', travelClass: 'Business' })
    expect(pfmsMode(airJourney({ travelClass: 'club' }))).toMatchObject({ mode: 'Air', travelClass: 'Business' })
  })
  test('rail classes that PFMS lists', () => {
    for (const [ours, theirs] of [['1AC', 'AC-I'], ['2AC', 'AC-II'], ['3AC', 'AC-III'], ['SL', 'Sleeper'], ['2S', '2S']] as const) {
      expect(pfmsMode(j({ mode: 'train', travelClass: ours }))).toEqual({ mode: 'Rail', specify: '', travelClass: theirs, warning: '' })
    }
  })
  test('rail classes that PFMS does not list are flagged, not guessed', () => {
    for (const c of ['FC', 'CC', 'EC'] as const) {
      const m = pfmsMode(j({ mode: 'train', travelClass: c }))
      expect(m).toMatchObject({ mode: 'Rail', travelClass: '' })
      expect(m.warning).toMatch(/not in the PFMS list \(2S, Sleeper, AC-III, AC-II, AC-I\).*accounts section/)
    }
  })
  test('road: buses are Bus; everything else is Others with the kind written out', () => {
    expect(pfmsMode(j({ mode: 'road', travelClass: 'acBus' }))).toMatchObject({ mode: 'Bus', specify: '', travelClass: 'AC' })
    expect(pfmsMode(j({ mode: 'road', travelClass: 'bus' }))).toMatchObject({ mode: 'Bus', travelClass: 'Non-AC' })
    expect(pfmsMode(j({ mode: 'road', travelClass: 'ownCar' }))).toMatchObject({ mode: 'Others', specify: 'Own car', travelClass: 'AC or Non-AC, as used' })
    expect(pfmsMode(j({ mode: 'road', travelClass: 'taxi' }))).toMatchObject({ mode: 'Others', specify: 'Taxi' })
    expect(pfmsMode(j({ mode: 'road', travelClass: 'auto' }))).toMatchObject({ mode: 'Others', specify: 'Auto', travelClass: 'Non-AC' })
    expect(pfmsMode(j({ mode: 'road', travelClass: 'ownTwoWheeler' }))).toMatchObject({ mode: 'Others', specify: 'Own two-wheeler', travelClass: 'Non-AC' })
    expect(pfmsMode(j({ mode: 'road', travelClass: 'deptVehicle' }))).toMatchObject({ mode: 'Others', specify: 'Department vehicle' })
  })
})

describe('claimant and claim details', () => {
  test('name, designation, pay level; PD code and vendor code are chosen in PFMS', () => {
    const s = sheet(test1Claim())
    expect(value(s.claimant, 'Name')).toBe('Test Officer')
    expect(value(s.claimant, 'Designation')).toBe('Superintendent')
    expect(value(s.claimant, 'Pay level')).toBe('7')
    expect(s.claimantNote).toMatch(/PD code and Vendor code.*choose them in PFMS/i)
  })
  test('advance drawn: No, or Yes with the amount', () => {
    expect(value(sheet(test1Claim()).advance, 'Advance drawn')).toBe('No')
    const c = test1Claim()
    c.other.advance = 300000
    const a = sheet(c).advance
    expect(value(a, 'Advance drawn')).toBe('Yes')
    expect(value(a, 'Advance amount')).toBe('3000.00')
  })
})

describe('journey details', () => {
  test('dates as dd/mm/yyyy, times as 24-hour, places, mode, class and the amount to claim', () => {
    const [first] = sheet(test1Claim()).journeys
    expect(first.title).toBe('Journey 1: Kochi to Bengaluru')
    expect(value(first.items, 'Departure date')).toBe('18/01/2026')
    expect(value(first.items, 'Departure time')).toBe('14:00')
    expect(value(first.items, 'Arrival date')).toBe('19/01/2026')
    expect(value(first.items, 'Arrival time')).toBe('06:00')
    expect(value(first.items, 'From place')).toBe('Kochi')
    expect(value(first.items, 'To place')).toBe('Bengaluru')
    expect(value(first.items, 'Mode of travel')).toBe('Rail')
    expect(value(first.items, 'Travel class')).toBe('AC-II')
    expect(value(first.items, 'Amount to claim')).toBe('0.00')
  })

  test('distance is the km entered; when not entered it says so instead of guessing', () => {
    const c = makeClaim({ journeys: [journey({ id: 'a', km: 100 }), journey({ id: 'b', departure: '2026-02-03T09:00', arrival: '2026-02-03T13:00' })] })
    const [a, b] = sheet(c).journeys
    expect(value(a.items, 'Distance (km)')).toBe('100')
    expect(value(b.items, 'Distance (km)')).toBe('')
    expect(b.items.find((i) => i.label === 'Distance (km)')!.note).toMatch(/not entered/i)
  })

  test('the amount to claim is what the calculator allows; what was actually paid is shown beside it', () => {
    const c = makeClaim({ journeys: [journey({ mode: 'road', travelClass: 'deptVehicle', farePaid: 50000 })] })
    const item = sheet(c).journeys[0].items.find((i) => i.label === 'Amount to claim')!
    expect(item.value).toBe('0.00')
    expect(item.note).toMatch(/Rs 500\.00 was paid/)
    expect(item.note).toMatch(/department vehicle/i)
  })

  test('a rail class PFMS does not list puts a warning on the journey', () => {
    const c = makeClaim({ journeys: [journey({ travelClass: 'CC', trainType: 'regular' })] })
    expect(sheet(c).journeys[0].warning).toMatch(/not in the PFMS list/)
    expect(sheet(test1Claim()).journeys[0].warning).toBe('')
  })

  test('a road journey in an own car: Others, specified', () => {
    const c = makeClaim({ journeys: [journey({ mode: 'road', travelClass: 'ownCar', km: 120 })] })
    const items = sheet(c).journeys[0].items
    expect(value(items, 'Mode of travel')).toBe('Others')
    expect(value(items, 'Specify the mode')).toBe('Own car')
    expect(value(items, 'Distance (km)')).toBe('120')
  })
})

describe('daily allowance on tour', () => {
  test('hotel: dates, days (nights), name, the daily rate to claim, and what was paid', () => {
    const [h] = sheet(test1Claim()).hotels
    expect(h.title).toBe('Hotel 1: Hotel Test, Bengaluru')
    expect(value(h.items, 'From date')).toBe('18/01/2026')
    expect(value(h.items, 'To date')).toBe('20/01/2026')
    expect(value(h.items, 'Number of days (nights stayed)')).toBe('2')
    expect(value(h.items, 'Hotel or guest house name')).toBe('Hotel Test, Bengaluru')
    expect(value(h.items, 'Daily lodging rate to claim (excluding taxes)')).toBe('937.50')
    expect(h.items.find((i) => i.label === 'Daily lodging rate to claim (excluding taxes)')!.note).toMatch(/Rs 1,200\.00 a night was paid/)
  })

  test('local taxi, one line a day', () => {
    const t = sheet(test1Claim()).taxi
    expect(t.map((i) => [i.label, i.value])).toEqual([
      ['18/01/2026 · KA01AB1234', '281.25'],
      ['19/01/2026 · KA01AB1234', '281.25'],
      ['20/01/2026 · KA01AB1234', '281.25'],
    ])
  })

  test('food: Yes, one line a day, and the total', () => {
    const f = sheet(test1Claim()).food
    expect(f.claimed).toBe('Yes')
    expect(f.days.map((i) => [i.label, i.value])).toEqual([['18/01/2026', '700.00'], ['19/01/2026', '1000.00'], ['20/01/2026', '700.00']])
    expect(f.total).toBe('2400.00')
  })
})

describe('totals', () => {
  test('exact total, rounded total, advance and net, each ready to compare with PFMS', () => {
    const c = test1Claim()
    c.other.advance = 300000
    const t = sheet(c).totals
    expect(value(t, 'Total of the amounts above')).toBe('5118.75')
    expect(value(t, 'Total rounded to the rupee (as on the bill)')).toBe('5119.00')
    expect(value(t, 'Advance')).toBe('3000.00')
    expect(value(t, 'Net payable')).toBe('2119.00')
  })

  test('decisions still pending are counted, so the sheet can say not to enter it yet', () => {
    expect(sheet(level5AirClaim()).provisional).toBe(1)
    expect(sheet(test1Claim()).provisional).toBe(0)
  })
})

describe('the five document slots (PDF, up to 2 MB each, named with the claim reference number)', () => {
  test('the bill itself first, then travel, hotel, taxi and other documents', () => {
    const d = sheet(test1Claim()).documents
    expect(d.map((x) => [x.slot, x.tag])).toEqual([[1, 'BILL'], [2, 'TRAVEL'], [3, 'HOTEL'], [4, 'TAXI'], [5, 'OTHER']])
    expect(d[0].what).toEqual(['This TA bill (use Download PDF)'])
    expect(d[1].what.join(' ')).toMatch(/Ticket for Kochi to Bengaluru/)
    expect(d[2].what.join(' ')).toMatch(/Hotel self-certificate/)
    expect(d[3].what.join(' ')).toMatch(/Taxi self-certificate/)
    expect(d[4].what.join(' ')).toMatch(/Tour programme approval/)
  })

  test('a slot with nothing to attach is left out', () => {
    const c = makeClaim({ journeys: [journey()] })
    expect(sheet(c).documents.map((x) => x.tag)).toEqual(['BILL', 'TRAVEL', 'OTHER'])
  })
})

describe('file names: claim reference number plus a short tag, 25 characters at most', () => {
  test('a normal reference number', () => {
    expect(pfmsFileName('TA2612160001', 'BILL')).toEqual({ name: 'TA2612160001_BILL.pdf', ok: true })
  })
  test('spaces and odd characters are dropped', () => {
    expect(pfmsFileName(' ta 26/12 ', 'HOTEL').name).toBe('TA2612_HOTEL.pdf')
  })
  test('a long reference number shortens the tag to fit', () => {
    expect(pfmsFileName('ABCDEFGHIJKLMNOPQ', 'BILL')).toEqual({ name: 'ABCDEFGHIJKLMNOPQ_BIL.pdf', ok: true })
  })
  test('too long even with a one-letter tag: flagged', () => {
    const r = pfmsFileName('ABCDEFGHIJKLMNOPQRSTUVWX', 'BILL')
    expect(r.ok).toBe(false)
    expect(r.name.length).toBeGreaterThan(25)
  })
  test('nothing typed yet: a placeholder, not ok', () => {
    expect(pfmsFileName('', 'BILL')).toEqual({ name: 'CRN_BILL.pdf', ok: false })
  })
})
