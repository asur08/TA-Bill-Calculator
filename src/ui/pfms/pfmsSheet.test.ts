import { describe, expect, test } from 'vitest'
import { calculateClaim, DEFAULT_SETTINGS, type Claim } from '../../rules'
import { airJourney, journey, level5AirClaim, makeClaim, test1Claim } from '../../rules/fixtures'
import { pfmsFileName, pfmsMode, pfmsSheet } from './pfmsSheet'

const sheet = (c: Claim) => pfmsSheet(c, calculateClaim(c, DEFAULT_SETTINGS))
const value = (items: { label: string; value: string }[], label: string) => items.find((i) => i.label === label)?.value

describe('one ticket for the team on the PFMS sheet', () => {
  test('the amount is the share, with no note that a different amount was paid', () => {
    const c = makeClaim({ officer: { payLevel: 9 }, journeys: [journey({ travelClass: '2AC', trainType: 'regular', groupTicket: { total: 900000, officers: 3 } })] })
    const item = sheet(c).journeys.rows[0].items.find((i) => i.label === 'Amount to claim')!
    expect(item.value).toBe('3000.00')
    expect(item).not.toHaveProperty('note')
  })
})

describe('a shared hotel room on the PFMS sheet', () => {
  test('the officer\'s own share: lodging and GST, with a note saying it is a share', () => {
    const c = makeClaim({
      officer: { payLevel: 9 },
      journeys: [
        journey({ id: 'go', from: 'Kochi', to: 'Madurai', departure: '2026-02-02T08:00', arrival: '2026-02-02T12:00' }),
        journey({ id: 'back', from: 'Madurai', to: 'Kochi', departure: '2026-02-04T08:00', arrival: '2026-02-04T12:00' }),
      ],
      hotelStays: [{ id: 'h1', checkIn: '2026-02-02', checkOut: '2026-02-04', amountPaid: 600000, gstPaid: 72000, hotelName: 'Hotel A', city: 'Madurai', billAttached: true, billNo: 'HB-12', roomOfficers: 2 }],
    })
    const [h] = sheet(c).hotel.stays
    const rate = h.items.find((i) => i.label === 'Daily lodging rate to claim (excluding taxes)')!
    expect(rate.value).toBe('1500.00')
    expect(rate.note).toMatch(/Your share: Rs 1,500\.00 a night \(1\/2 of the Rs 3,000\.00 a night paid for the room\)/)
    const gst = h.items.find((i) => i.label === 'Taxes (GST) to claim')!
    expect(gst.value).toBe('360.00')
    expect(gst.note).toBe('Your share of the Rs 720.00 GST paid (1/2).')
  })
})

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

describe('Claimant Details (the boxes the officer\'s data fills)', () => {
  test('in the order of the PFMS form', () => {
    const s = sheet(test1Claim())
    expect(s.claimant.map((i) => i.label)).toEqual(['Vendor/Employee Name', 'Employee Code', 'Designation', 'Pay', 'Pay Level', 'Place of Posting'])
    expect(value(s.claimant, 'Vendor/Employee Name')).toBe('Test Officer')
    expect(value(s.claimant, 'Employee Code')).toBe('E1001')
    expect(value(s.claimant, 'Designation')).toBe('Superintendent')
    expect(value(s.claimant, 'Pay')).toBe('56100')
    expect(value(s.claimant, 'Pay Level')).toBe('7')
    expect(value(s.claimant, 'Place of Posting')).toBe('Kochi')
  })

  test('an Employee Code that was not entered says so; pay with paise keeps them', () => {
    const c = test1Claim()
    c.officer.employeeId = ''
    c.officer.basicPay = 5610050
    const s = sheet(c)
    expect(s.claimant.find((i) => i.label === 'Employee Code')).toMatchObject({ value: '', note: expect.stringMatching(/not entered/i) })
    expect(value(s.claimant, 'Pay')).toBe('56100.50')
  })

  test('what this app does not hold is listed as chosen or typed in PFMS', () => {
    expect(sheet(test1Claim()).claimantNote).toMatch(/Search Vendor.*Bank Account No\..*Mobile No\..*Email ID.*Name of Office.*in PFMS/s)
  })
})

describe('Claim Details', () => {
  test('Head Quarters and Places to be Visited (the places reached, not headquarters, each once)', () => {
    const s = sheet(test1Claim())
    expect(s.claim.map((i) => i.label)).toEqual(['Reference No.', 'Head Quarters', 'Places to be Visited', 'Advance Drawn'])
    expect(value(s.claim, 'Head Quarters')).toBe('Kochi')
    expect(value(s.claim, 'Places to be Visited')).toBe('Bengaluru')
    const c = makeClaim({ journeys: [
      journey({ id: 'a', from: 'Kochi', to: 'Bengaluru' }),
      journey({ id: 'b', from: 'Bengaluru', to: 'Mysuru', departure: '2026-02-03T09:00', arrival: '2026-02-03T12:00' }),
      journey({ id: 'c', from: 'Mysuru', to: 'bengaluru ', departure: '2026-02-04T09:00', arrival: '2026-02-04T12:00' }),
      journey({ id: 'd', from: 'Bengaluru', to: 'Kochi', departure: '2026-02-05T09:00', arrival: '2026-02-05T12:00' }),
    ] })
    expect(value(sheet(c).claim, 'Places to be Visited')).toBe('Bengaluru, Mysuru')
  })

  test('Reference No. is picked in PFMS (the claim reference number made earlier)', () => {
    expect(sheet(test1Claim()).claim[0]).toMatchObject({ label: 'Reference No.', value: '', note: expect.stringMatching(/pick the claim reference number/i) })
  })

  test('Advance Drawn: No, or Yes with the amount', () => {
    expect(value(sheet(test1Claim()).claim, 'Advance Drawn')).toBe('No')
    const c = test1Claim()
    c.other.advance = 300000
    const a = sheet(c).claim
    expect(value(a, 'Advance Drawn')).toBe('Yes')
    expect(value(a, 'Advance amount')).toBe('3000.00')
  })
})

describe('Journey Details', () => {
  test('"Details of journey(s) performed by the Govt. employee" is Yes when there are journeys, with a block for each', () => {
    const j = sheet(test1Claim()).journeys
    expect(j.performed).toEqual({ label: 'Details of journey(s) performed by the Govt. employee', value: 'Yes' })
    expect(j.rows).toHaveLength(2)
  })

  test('dates as dd/mm/yyyy, times as 24-hour, places, mode, class and the amount to claim', () => {
    const [first] = sheet(test1Claim()).journeys.rows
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
    const [a, b] = sheet(c).journeys.rows
    expect(value(a.items, 'Distance (km)')).toBe('100')
    expect(value(b.items, 'Distance (km)')).toBe('')
    expect(b.items.find((i) => i.label === 'Distance (km)')!.note).toMatch(/not entered/i)
  })

  test('the amount to claim is what the calculator allows; what was actually paid is shown beside it', () => {
    const c = makeClaim({ journeys: [journey({ mode: 'road', travelClass: 'deptVehicle', farePaid: 50000 })] })
    const item = sheet(c).journeys.rows[0].items.find((i) => i.label === 'Amount to claim')!
    expect(item.value).toBe('0.00')
    expect(item.note).toMatch(/Rs 500\.00 was paid/)
    expect(item.note).toMatch(/department vehicle/i)
  })

  test('a rail class PFMS does not list puts a warning on the journey', () => {
    const c = makeClaim({ journeys: [journey({ travelClass: 'CC', trainType: 'regular' })] })
    expect(sheet(c).journeys.rows[0].warning).toMatch(/not in the PFMS list/)
    expect(sheet(test1Claim()).journeys.rows[0].warning).toBe('')
  })

  test('a road journey in an own car: Others, specified', () => {
    const c = makeClaim({ journeys: [journey({ mode: 'road', travelClass: 'ownCar', km: 120 })] })
    const items = sheet(c).journeys.rows[0].items
    expect(value(items, 'Mode of travel')).toBe('Others')
    expect(value(items, 'Specify the mode')).toBe('Own car')
    expect(value(items, 'Distance (km)')).toBe('120')
  })

  test('"performed by road between places connected by rail": No, or Yes with date, places and fare', () => {
    expect(sheet(test1Claim()).journeys.byRoadRail).toEqual({ label: 'Details of journey(s) performed by road between places connected by rail', value: 'No' })
    expect(sheet(test1Claim()).journeys.railRows).toEqual([])
    const c = makeClaim({ journeys: [journey({ id: 'b', mode: 'road', travelClass: 'bus', railConnected: true, farePaid: 80000, entitledClassFare: 90000 })] })
    const s = sheet(c).journeys
    expect(s.byRoadRail.value).toBe('Yes')
    expect(s.railRows).toHaveLength(1)
    expect(s.railRows[0].items.map((i) => [i.label, i.value])).toEqual([['Date', '02/02/2026'], ['From', 'Kochi'], ['To', 'Bengaluru'], ['Fare paid', '800.00']])
  })
})

describe('Date Of Absence From Place Of Halt, and free board', () => {
  test('both questions start at No, as PFMS does; the officer changes them if they apply', () => {
    const s = sheet(test1Claim())
    expect(s.absence.map((i) => [i.label, i.value])).toEqual([['(i) R.H. and C.L', 'No'], ['(ii) Not being actually in camp on Sundays and Holidays', 'No']])
    expect(s.absence[0].note).toMatch(/change it if it applies/i)
  })

  test('free board and lodging: No (the option was removed from this app)', () => {
    expect(sheet(test1Claim()).freeBoard).toEqual({
      label: 'Dates on which free board and/or lodging provided by the state or any other organization financed by State funds', value: 'No',
    })
  })
})

describe('Daily Allowance On Tour', () => {
  test('the three Yes/No questions, as on the PFMS form', () => {
    const s = sheet(test1Claim())
    expect(s.hotel.has).toEqual({ label: 'Whether stay in Hotel/Guest House/Others', value: 'Yes' })
    expect(s.camp.has).toEqual({ label: 'Travelling Charges at the Camp Station', value: 'Yes' })
    expect(s.food.has).toEqual({ label: 'Food charges, if applicable', value: 'Yes' })
    const bare = sheet(makeClaim({ journeys: [journey()] }))
    expect(bare.hotel.has.value).toBe('No')
    expect(bare.camp.has.value).toBe('No')
    expect(bare.food.has.value).toBe('Yes')
  })

  test('hotel: dates, days (nights), name, the daily rate to claim, and what was paid', () => {
    const [h] = sheet(test1Claim()).hotel.stays
    expect(h.title).toBe('Hotel 1: Hotel Test, Bengaluru')
    expect(value(h.items, 'From date')).toBe('18/01/2026')
    expect(value(h.items, 'To date')).toBe('20/01/2026')
    expect(value(h.items, 'Number of days (nights stayed)')).toBe('2')
    expect(value(h.items, 'Hotel or guest house name')).toBe('Hotel Test, Bengaluru')
    expect(value(h.items, 'Daily lodging rate to claim (excluding taxes)')).toBe('937.50')
    expect(h.items.find((i) => i.label === 'Daily lodging rate to claim (excluding taxes)')!.note).toMatch(/Rs 1,200\.00 a night was paid/)
  })

  test('travelling charges at the camp station (local taxi), one line a day', () => {
    expect(sheet(test1Claim()).camp.days.map((i) => [i.label, i.value])).toEqual([
      ['18/01/2026 · KA01AB1234', '281.25'],
      ['19/01/2026 · KA01AB1234', '281.25'],
      ['20/01/2026 · KA01AB1234', '281.25'],
    ])
  })

  test('food: one line a day, and the total', () => {
    const f = sheet(test1Claim()).food
    expect(f.days.map((i) => [i.label, i.value])).toEqual([['18/01/2026', '700.00'], ['19/01/2026', '1000.00'], ['20/01/2026', '700.00']])
    expect(f.total).toEqual({ label: 'Total food', value: '2400.00' })
  })
})

describe('totals', () => {
  test('exact total, rounded total, advance, and PFMS\'s own "Total amount claimed less advance taken"', () => {
    const c = test1Claim()
    c.other.advance = 300000
    const t = sheet(c).totals
    expect(t.map((i) => i.label)).toEqual([
      'Total of the amounts above', 'Total rounded to the rupee (as on the bill)', 'Advance', 'Total amount claimed less advance taken',
    ])
    expect(value(t, 'Total of the amounts above')).toBe('5118.75')
    expect(value(t, 'Total rounded to the rupee (as on the bill)')).toBe('5119.00')
    expect(value(t, 'Advance')).toBe('3000.00')
    expect(value(t, 'Total amount claimed less advance taken')).toBe('2119.00')
  })

  test('an advance bigger than the bill gives a negative figure', () => {
    const c = test1Claim()
    c.other.advance = 600000
    expect(value(sheet(c).totals, 'Total amount claimed less advance taken')).toBe('-881.00')
  })

  test('decisions still pending are counted, so the sheet can say not to enter it yet', () => {
    expect(sheet(level5AirClaim()).provisional).toBe(1)
    expect(sheet(test1Claim()).provisional).toBe(0)
  })
})

describe('Uploaded Supporting Document Checklist: which boxes to tick', () => {
  const ticks = (c: Claim) => Object.fromEntries(sheet(c).checklist.map((i) => [i.label.slice(0, 12), i.tick]))

  test('the seven boxes of the form, in order', () => {
    expect(sheet(test1Claim()).checklist.map((i) => i.label.slice(0, 22))).toEqual([
      'Ticket', 'Hotel Voucher', 'Boarding pass in case ', 'Travelling at the camp', 'Approved tour programm', 'If the journey(s) by h', 'Self-Certification in ',
    ])
  })

  test('a train tour with a hotel and local taxi: ticket, hotel voucher, camp station and the tour programme', () => {
    expect(ticks(test1Claim())).toEqual({
      Ticket: true, 'Hotel Vouche': true, 'Boarding pas': false, 'Travelling a': true, 'Approved tou': true, 'If the journ': false, 'Self-Certifi': false,
    })
  })

  test('air: boarding pass; a higher class than entitled: the approval; an own vehicle: the self-certification', () => {
    expect(ticks(level5AirClaim())['Boarding pas']).toBe(true)
    expect(ticks(level5AirClaim())['If the journ']).toBe(true)
    const own = makeClaim({ journeys: [journey({ mode: 'road', travelClass: 'ownCar', km: 50 })] })
    expect(ticks(own)['Self-Certifi']).toBe(true)
    expect(ticks(own).Ticket).toBe(true)
  })

  test('a department vehicle needs no ticket', () => {
    expect(ticks(makeClaim({ journeys: [journey({ mode: 'road', travelClass: 'deptVehicle' })] })).Ticket).toBe(false)
  })

  test('each box says why', () => {
    for (const i of sheet(test1Claim()).checklist) expect(i.why.length).toBeGreaterThan(3)
  })
})

describe('Certifications: shown as on the form, for the officer to read and tick', () => {
  test('seven statements; the first two are required', () => {
    const c = sheet(test1Claim()).certifications
    expect(c).toHaveLength(7)
    expect(c.filter((x) => x.required).map((x) => x.text.slice(0, 20))).toEqual(['The information as g', 'I further declare th'])
  })
})

describe('Supporting Documents: five slots, each with a description to type and a file name', () => {
  test('the bill itself first, then travel, hotel, taxi and other documents', () => {
    const d = sheet(test1Claim()).documents
    expect(d.map((x) => [x.slot, x.tag, x.description])).toEqual([
      [1, 'BILL', 'TA bill'], [2, 'TRAVEL', 'Tickets and boarding passes'], [3, 'HOTEL', 'Hotel bills'], [4, 'TAXI', 'Taxi certificate'], [5, 'OTHER', 'Tour programme and other documents'],
    ])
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
