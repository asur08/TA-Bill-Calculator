import { describe, expect, test } from 'vitest'
import { claimWarnings } from './warnings'
import { airJourney, journey, makeClaim, test1Claim, trainJourney } from './fixtures'
import type { Claim, RuleId } from './types'

const codes = (c: Claim) => claimWarnings(c).map((w) => w.code)
const has = (c: Claim, code: RuleId) => codes(c).includes(code)
const submitted = (date: string): Claim => ({ ...test1Claim(), submittedOn: date })

describe('LATE_CLAIM: more than 60 days after the journey ended', () => {
  test('exactly 60 days after arrival on 20.01.2026 (21.03.2026) is fine', () => {
    expect(has(submitted('2026-03-21'), 'LATE_CLAIM')).toBe(false)
  })
  test('61 days (22.03.2026) is late', () => {
    const w = claimWarnings(submitted('2026-03-22')).find((x) => x.code === 'LATE_CLAIM')!
    expect(w.severity).toBe('warning')
    expect(w.message).toMatch(/61 days/)
  })
})

describe('ADVANCE_15D: adjustment bill due within 15 days of return', () => {
  const withAdvance = (submittedOn: string): Claim => ({ ...test1Claim(), submittedOn, other: { ...test1Claim().other, advance: 300000 } })
  test('no advance, no warning', () => {
    expect(has(test1Claim(), 'ADVANCE_15D')).toBe(false)
  })
  test('advance taken: info with the due date 04.02.2026', () => {
    const w = claimWarnings(withAdvance('2026-02-04')).find((x) => x.code === 'ADVANCE_15D')!
    expect(w.severity).toBe('info')
    expect(w.message).toContain('04.02.2026')
  })
  test('submitted after the due date: a warning', () => {
    const w = claimWarnings(withAdvance('2026-02-05')).find((x) => x.code === 'ADVANCE_15D')!
    expect(w.severity).toBe('warning')
    expect(w.message).toContain('04.02.2026')
  })
})

describe('BOARDING_PASS: missing for air journeys', () => {
  test('an air journey without a boarding pass is warned about, by journey', () => {
    const c = makeClaim({ journeys: [airJourney({ id: 'a', boardingPassAttached: false }), airJourney({ id: 'b', boardingPassAttached: true, departure: '2026-02-03T09:00', arrival: '2026-02-03T11:00' })] })
    expect(claimWarnings(c).filter((w) => w.code === 'BOARDING_PASS')).toHaveLength(1)
  })
  test('train journeys never need one', () => {
    expect(has(test1Claim(), 'BOARDING_PASS')).toBe(false)
  })
})

describe('OVERLAP: overlapping dates within the claim', () => {
  const stay = (id: string, checkIn: string, checkOut: string) => ({ id, checkIn, checkOut, amountPaid: 100000, hotelName: 'H', city: 'Bengaluru', billAttached: false })
  test('two hotel stays sharing a night (18-20 and 19-21)', () => {
    expect(has(makeClaim({ hotelStays: [stay('a', '2026-01-18', '2026-01-20'), stay('b', '2026-01-19', '2026-01-21')] }), 'OVERLAP')).toBe(true)
  })
  test('check-out on the day of the next check-in (18-20 and 20-22) is not an overlap', () => {
    expect(has(makeClaim({ hotelStays: [stay('a', '2026-01-18', '2026-01-20'), stay('b', '2026-01-20', '2026-01-22')] }), 'OVERLAP')).toBe(false)
  })
  test('journeys overlapping in time', () => {
    const c = makeClaim({ journeys: [journey({ id: 'a', departure: '2026-01-18T08:00', arrival: '2026-01-18T14:00' }), journey({ id: 'b', departure: '2026-01-18T13:00', arrival: '2026-01-18T18:00' })] })
    expect(has(c, 'OVERLAP')).toBe(true)
  })
  test('a journey that starts when the last one ends is fine', () => {
    const c = makeClaim({ journeys: [journey({ id: 'a', departure: '2026-01-18T08:00', arrival: '2026-01-18T14:00' }), journey({ id: 'b', departure: '2026-01-18T14:00', arrival: '2026-01-18T18:00' })] })
    expect(has(c, 'OVERLAP')).toBe(false)
  })
  test('two taxi entries on one date', () => {
    const c = makeClaim({ localTaxi: [{ id: 'a', date: '2026-01-18', amount: 100, vehicleNo: 'X' }, { id: 'b', date: '2026-01-18', amount: 100, vehicleNo: 'Y' }] })
    expect(has(c, 'OVERLAP')).toBe(true)
  })
  test('the spec test 1 claim has no overlaps', () => {
    expect(has(test1Claim(), 'OVERLAP')).toBe(false)
  })
})

describe('decisions for the checker', () => {
  test('leave combined with the tour', () => {
    const c = makeClaim({ other: { leaveCombined: true } })
    expect(claimWarnings(c).find((w) => w.code === 'LEAVE_COMBINED')).toMatchObject({ severity: 'decision', message: 'Leave combined with tour — needs a manual decision' })
    expect(has(test1Claim(), 'LEAVE_COMBINED')).toBe(false)
  })
  test('officer on training', () => {
    const c = makeClaim({ other: { onTraining: true } })
    expect(claimWarnings(c).find((w) => w.code === 'TRAINING')).toMatchObject({ severity: 'decision', message: 'Training rules are not in this version — check manually' })
    expect(has(test1Claim(), 'TRAINING')).toBe(false)
  })
})

describe('ROUTE_HQ: the tour should start and end at headquarters', () => {
  test('spec test 1 starts and ends at Kochi', () => {
    expect(has(test1Claim(), 'ROUTE_HQ')).toBe(false)
  })
  test('comparison ignores case and spaces', () => {
    const c = makeClaim({ officer: { headquarters: ' KOCHI ' }, journeys: test1Claim().journeys })
    expect(has(c, 'ROUTE_HQ')).toBe(false)
  })
  test('starting from somewhere else is noted', () => {
    const c = makeClaim({ journeys: [trainJourney({ from: 'Chennai', to: 'Kochi' })] })
    expect(claimWarnings(c).filter((w) => w.code === 'ROUTE_HQ')).toHaveLength(1)
  })
  test('ending somewhere else is noted', () => {
    const c = makeClaim({ journeys: [trainJourney({ from: 'Kochi', to: 'Chennai' })] })
    expect(claimWarnings(c).filter((w) => w.code === 'ROUTE_HQ')).toHaveLength(1)
  })
})

describe('OUTSIDE_TOUR: items outside the tour dates', () => {
  test('a taxi day before the tour starts', () => {
    const c = test1Claim()
    c.localTaxi.push({ id: 'x', date: '2026-01-17', amount: 100, vehicleNo: 'X' })
    expect(has(c, 'OUTSIDE_TOUR')).toBe(true)
  })
  test('a hotel night after the tour ends', () => {
    const c = test1Claim()
    c.hotelStays[0] = { ...c.hotelStays[0], checkOut: '2026-01-22' }
    expect(has(c, 'OUTSIDE_TOUR')).toBe(true)
  })
  test('the spec test 1 claim is inside its dates', () => {
    expect(has(test1Claim(), 'OUTSIDE_TOUR')).toBe(false)
  })
})

describe('Level 12-13 taxi with no km entered (from Task 6)', () => {
  const taxi = (km?: number) => makeClaim({ officer: { payLevel: 13 }, localTaxi: [{ id: 't', date: '2026-01-18', amount: 200000, vehicleNo: 'X', km }] })
  test('warns that the km is needed', () => {
    expect(claimWarnings(taxi()).find((w) => w.code === 'TAXI_50KM')?.severity).toBe('warning')
  })
  test('no warning once km is entered, or for other levels', () => {
    expect(has(taxi(40), 'TAXI_50KM')).toBe(false)
    expect(has(test1Claim(), 'TAXI_50KM')).toBe(false)
  })
})


describe('IMPLAUSIBLE_DATES: dates that are allowed but worth a second look', () => {
  test('a single journey of more than 3 days', () => {
    const c = makeClaim({ journeys: [journey({ departure: '2026-02-02T09:00', arrival: '2026-02-07T09:00' })] })
    expect(claimWarnings(c).filter((w) => w.code === 'IMPLAUSIBLE_DATES')).toHaveLength(1)
    expect(has(makeClaim({ journeys: [journey({ departure: '2026-02-02T09:00', arrival: '2026-02-05T09:00' })] }), 'IMPLAUSIBLE_DATES')).toBe(false)
  })

  test('a tour of more than 60 days', () => {
    const long = makeClaim({ journeys: [journey({ id: 'a', departure: '2026-02-02T09:00', arrival: '2026-02-03T09:00' }), journey({ id: 'b', departure: '2026-04-20T09:00', arrival: '2026-04-21T09:00' })] })
    expect(claimWarnings(long).some((w) => w.code === 'IMPLAUSIBLE_DATES' && /60 days/.test(w.message))).toBe(true)
  })

  test('the spec test 1 claim raises none', () => {
    expect(has(test1Claim(), 'IMPLAUSIBLE_DATES')).toBe(false)
  })
})

describe('CLAIM_DATE: the claim is dated before the tour ended', () => {
  test('a submission date before the return is warned about, with both dates', () => {
    const w = claimWarnings(submitted('2026-01-19')).find((x) => x.code === 'CLAIM_DATE')!
    expect(w.severity).toBe('warning')
    expect(w.message).toContain('19.01.2026')
    expect(w.message).toContain('20.01.2026')
  })
  test('submitting on the day of return, or later, is fine', () => {
    expect(has(submitted('2026-01-20'), 'CLAIM_DATE')).toBe(false)
    expect(has(submitted('2026-01-25'), 'CLAIM_DATE')).toBe(false)
  })
})

describe('AIR_REPORTING: reporting time not entered for a flight', () => {
  test('a flight without it gets a note; with it, none', () => {
    const codes = (c: Claim) => claimWarnings(c).map((w) => w.code)
    expect(codes(makeClaim({ journeys: [airJourney()] }))).toContain('AIR_REPORTING')
    expect(codes(makeClaim({ journeys: [airJourney({ reportingTime: '2026-02-02T07:00' })] }))).not.toContain('AIR_REPORTING')
    expect(codes(makeClaim({ journeys: [journey()] }))).not.toContain('AIR_REPORTING')
  })
})

describe('HQ_SPELLING: a place that looks like headquarters but is written differently', () => {
  const j = (id: string, from: string, to: string, dep: string, arr: string) => trainJourney({ id, from, to, departure: dep, arrival: arr })
  const spelling = (c: Claim) => claimWarnings(c).filter((w) => w.code === 'HQ_SPELLING')

  test('coming back to "Kochi city" and leaving again days later: warned, because the days at home would count as away', () => {
    const c = makeClaim({ journeys: [
      j('a', 'Kochi', 'Delhi', '2026-02-01T08:00', '2026-02-01T20:00'),
      j('b', 'Delhi', 'Kochi city', '2026-02-02T08:00', '2026-02-02T20:00'),
      j('c', 'Kochi city', 'Chennai', '2026-02-05T08:00', '2026-02-05T20:00'),
      j('d', 'Chennai', 'Kochi', '2026-02-06T08:00', '2026-02-06T20:00'),
    ] })
    const w = spelling(c)
    expect(w).toHaveLength(1)
    expect(w[0].message).toMatch(/Journey 2/)
    expect(w[0].message).toMatch(/Kochi city/)
    expect(w[0].message).toMatch(/"Kochi"/)
    expect(w[0].severity).toBe('warning')
  })

  test('a short stop at "Kochi Airport" between a taxi and a flight is not warned about', () => {
    const c = makeClaim({ journeys: [
      journey({ id: 't1', from: 'Kochi', to: 'Kochi Airport', mode: 'road', travelClass: 'taxi', km: 30, departure: '2026-02-01T05:00', arrival: '2026-02-01T06:00' }),
      j('f1', 'Kochi Airport', 'Delhi', '2026-02-01T08:00', '2026-02-01T11:00'),
      j('f2', 'Delhi', 'Kochi Airport', '2026-02-02T18:00', '2026-02-02T21:00'),
      journey({ id: 't2', from: 'Kochi Airport', to: 'Kochi', mode: 'road', travelClass: 'taxi', km: 30, departure: '2026-02-02T21:30', arrival: '2026-02-02T22:30' }),
    ] })
    expect(spelling(c)).toEqual([])
  })

  test('starting from "Cochin" or ending at "Kochin": warned about spelling instead of the general route note', () => {
    const c = makeClaim({ journeys: [j('a', 'Cochin', 'Delhi', '2026-02-01T08:00', '2026-02-01T20:00'), j('b', 'Delhi', 'Kochin', '2026-02-02T08:00', '2026-02-02T20:00')] })
    expect(spelling(c).map((w) => w.message).join(' ')).toMatch(/Cochin.*Kochin|Kochin.*Cochin/s)
    expect(spelling(c)).toHaveLength(2)
    expect(has(c, 'ROUTE_HQ')).toBe(false)
  })

  test('written the same way (case, spaces, full stop ignored): nothing to warn about, and the stay away ends there', () => {
    const c = makeClaim({ journeys: [j('a', 'kochi.', 'Delhi', '2026-02-01T08:00', '2026-02-01T20:00'), j('b', 'Delhi', ' KOCHI ', '2026-02-02T08:00', '2026-02-02T20:00')] })
    expect(spelling(c)).toEqual([])
    expect(has(c, 'ROUTE_HQ')).toBe(false)
  })

  test('a different place is the general route note, not a spelling warning', () => {
    const c = makeClaim({ journeys: [j('a', 'Kochi', 'Chennai', '2026-02-01T08:00', '2026-02-01T20:00')] })
    expect(spelling(c)).toEqual([])
    expect(has(c, 'ROUTE_HQ')).toBe(true)
  })
})
