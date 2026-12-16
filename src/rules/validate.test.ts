import { describe, expect, test } from 'vitest'
import { validateClaim } from './validate'
import { airJourney, journey, makeClaim, test1Claim, trainJourney } from './fixtures'
import type { Claim } from './types'

const fields = (c: Claim) => validateClaim(c).map((e) => e.field)

describe('validateClaim', () => {
  test('the spec test 1 claim is valid', () => {
    expect(validateClaim(test1Claim())).toEqual([])
  })

  test('pay level must be a whole number from 1 to 18', () => {
    for (const bad of [0, 19, 7.5, NaN]) expect(fields(makeClaim({ officer: { payLevel: bad }, journeys: [journey()] }))).toContain('officer.payLevel')
    for (const ok of [1, 18]) expect(fields(makeClaim({ officer: { payLevel: ok }, journeys: [journey()] }))).not.toContain('officer.payLevel')
  })

  test('officer details are required', () => {
    const c = makeClaim({ officer: { name: ' ', designation: '', headquarters: '' }, journeys: [journey()] })
    expect(fields(c)).toEqual(expect.arrayContaining(['officer.name', 'officer.designation', 'officer.headquarters']))
  })

  test('the employee ID is optional', () => {
    expect(fields(makeClaim({ officer: { employeeId: '' }, journeys: [journey()] }))).toEqual([])
    expect(fields(makeClaim({ officer: { employeeId: '   ' }, journeys: [journey()] }))).toEqual([])
  })

  test('a department vehicle is a road kind the form and the bill accept', () => {
    expect(fields(makeClaim({ journeys: [journey({ mode: 'road', travelClass: 'deptVehicle' })] }))).toEqual([])
  })

  test('at least one journey is needed', () => {
    expect(fields(makeClaim())).toContain('journeys')
  })

  test('arrival before departure is an error on the arrival field (Review Focus 2)', () => {
    const c = makeClaim({ journeys: [journey({ departure: '2026-01-20T10:00', arrival: '2026-01-18T14:00' })] })
    expect(fields(c)).toEqual(['journeys.0.arrival'])
    expect(validateClaim(c)[0].message).toMatch(/after/i)
  })

  test('arrival equal to departure is also an error', () => {
    expect(fields(makeClaim({ journeys: [journey({ departure: '2026-01-20T10:00', arrival: '2026-01-20T10:00' })] }))).toEqual(['journeys.0.arrival'])
  })

  test('blank or impossible times are errors, never a crash', () => {
    const c = makeClaim({ journeys: [journey({ departure: '', arrival: '2026-02-30T10:00' })] })
    expect(fields(c)).toEqual(expect.arrayContaining(['journeys.0.departure', 'journeys.0.arrival']))
  })

  test('journey from and to are required', () => {
    expect(fields(makeClaim({ journeys: [journey({ from: '', to: ' ' })] }))).toEqual(expect.arrayContaining(['journeys.0.from', 'journeys.0.to']))
  })

  test('executive class only on premium trains', () => {
    expect(fields(makeClaim({ journeys: [trainJourney({ travelClass: 'EC', trainType: 'regular' })] }))).toEqual(['journeys.0.travelClass'])
    expect(fields(makeClaim({ journeys: [trainJourney({ travelClass: 'EC', trainType: 'premium' })] }))).toEqual([])
  })

  test('the class must suit the mode (a train class on a flight is wrong)', () => {
    expect(fields(makeClaim({ journeys: [airJourney({ travelClass: '3AC' })] }))).toEqual(['journeys.0.travelClass'])
    expect(fields(makeClaim({ journeys: [journey({ mode: 'road', travelClass: 'economy' })] }))).toEqual(['journeys.0.travelClass'])
  })

  test('amounts cannot be negative or fractions of a paisa', () => {
    expect(fields(makeClaim({ journeys: [journey({ farePaid: -1 })] }))).toEqual(['journeys.0.farePaid'])
    expect(fields(makeClaim({ journeys: [journey({ farePaid: 10.5 })] }))).toEqual(['journeys.0.farePaid'])
    expect(fields(makeClaim({ officer: { basicPay: -5 }, journeys: [journey()] }))).toEqual(['officer.basicPay'])
    expect(fields(makeClaim({ journeys: [journey()], other: { advance: -100 } }))).toEqual(['other.advance'])
  })

  test('km cannot be negative', () => {
    expect(fields(makeClaim({ journeys: [journey({ mode: 'road', travelClass: 'ownCar', km: -3 })] }))).toEqual(['journeys.0.km'])
  })

  test('hotel check-out must be after check-in, and name and city are required', () => {
    const stay = { id: 'h', checkIn: '2026-02-02', checkOut: '2026-02-02', amountPaid: 100, hotelName: '', city: '', billAttached: false }
    expect(fields(makeClaim({ journeys: [journey()], hotelStays: [stay] }))).toEqual(expect.arrayContaining(['hotelStays.0.checkOut', 'hotelStays.0.hotelName', 'hotelStays.0.city']))
  })

  test('hotel amount and GST cannot be negative', () => {
    const stay = { id: 'h', checkIn: '2026-02-02', checkOut: '2026-02-03', amountPaid: -1, gstPaid: -5, hotelName: 'H', city: 'C', billAttached: true }
    expect(fields(makeClaim({ journeys: [journey()], hotelStays: [stay] }))).toEqual(['hotelStays.0.amountPaid', 'hotelStays.0.gstPaid'])
  })

  test('taxi date must be a real date and the amount not negative', () => {
    expect(fields(makeClaim({ journeys: [journey()], localTaxi: [{ id: 't', date: 'x', amount: -1, vehicleNo: '' }] }))).toEqual(['localTaxi.0.date', 'localTaxi.0.amount'])
  })

  test('dates before 01.07.2017 are outside these rules', () => {
    const c = makeClaim({ journeys: [journey({ departure: '2017-06-30T09:00', arrival: '2017-06-30T13:00' })] })
    expect(fields(c)).toEqual(['journeys.0.departure'])
    expect(validateClaim(c)[0].message).toMatch(/01\.07\.2017/)
  })

  test('the submission date must be a real date', () => {
    expect(fields(makeClaim({ journeys: [journey()], submittedOn: 'soon' }))).toEqual(['submittedOn'])
  })

  test('two items with the same id are an error (a damaged or edited file)', () => {
    const c = makeClaim({ journeys: [journey({ id: 'x' }), journey({ id: 'x', departure: '2026-02-03T09:00', arrival: '2026-02-03T13:00' })] })
    expect(fields(c)).toEqual(['journeys.1.id'])
  })

  test('an unknown train type or air permission is an error, not a crash later', () => {
    expect(fields(makeClaim({ journeys: [trainJourney({ trainType: 'rocket' as never })] }))).toEqual(['journeys.0.trainType'])
    expect(fields(makeClaim({ journeys: [airJourney({ airPermission: 'maybe' as never })] }))).toEqual(['journeys.0.airPermission'])
  })

  test('a single journey longer than 31 days is an error (usually a year typed wrongly)', () => {
    const typo = makeClaim({ journeys: [journey({ departure: '2026-01-18T14:00', arrival: '2027-01-20T10:00' })] })
    expect(fields(typo)).toEqual(['journeys.0.arrival'])
    expect(validateClaim(typo)[0].message).toMatch(/31 days/)
    expect(fields(makeClaim({ journeys: [journey({ departure: '2026-01-18T14:00', arrival: '2026-02-18T14:00' })] }))).toEqual([])
  })

  test('journeys spread over more than a year are an error, so the engine never works on years of days', () => {
    const c = makeClaim({ journeys: [journey({ id: 'a' }), journey({ id: 'b', departure: '2028-02-02T09:00', arrival: '2028-02-02T13:00' })] })
    expect(fields(c)).toEqual(['journeys'])
    expect(validateClaim(c)[0].message).toMatch(/more than a year/)
  })

  test('a hotel stay of more than 120 nights is an error, however far away the check-out date is', () => {
    const stay = { id: 'h', checkIn: '2026-02-02', checkOut: '9999-12-31', amountPaid: 100, hotelName: 'H', city: 'C', billAttached: false }
    expect(fields(makeClaim({ journeys: [journey()], hotelStays: [stay] }))).toEqual(['hotelStays.0.checkOut'])
  })
})

describe('reporting time for a flight', () => {
  const at = (reportingTime: string) => fields(makeClaim({ journeys: [airJourney({ departure: '2026-02-02T09:00', arrival: '2026-02-02T12:00', reportingTime })] }))
  test('before take-off is fine; blank is fine', () => {
    expect(at('2026-02-02T07:00')).toEqual([])
    expect(fields(makeClaim({ journeys: [airJourney()] }))).toEqual([])
  })
  test('after take-off, more than 12 hours before it, or not a date and time is an error', () => {
    expect(at('2026-02-02T09:30')).toEqual(['journeys.0.reportingTime'])
    expect(at('2026-02-01T20:00')).toEqual(['journeys.0.reportingTime'])
    expect(at('07:00')).toEqual(['journeys.0.reportingTime'])
  })
})
