import { describe, expect, test } from 'vitest'
import { absences, awayMinutesByDay, tourSpan } from './tour'
import { airJourney, journey, makeClaim, test1Claim } from './fixtures'

test('the tour runs from the earliest departure to the latest arrival', () => {
  expect(tourSpan(test1Claim())).toEqual({
    start: '2026-01-18T14:00', end: '2026-01-20T10:00', firstDate: '2026-01-18', lastDate: '2026-01-20',
  })
})

test('journeys in any order give the same span', () => {
  const [a, b] = test1Claim().journeys
  expect(tourSpan(makeClaim({ journeys: [b, a] }))).toEqual(tourSpan(test1Claim()))
})

test('arriving exactly at midnight: the last date is the day before', () => {
  const c = makeClaim({ journeys: [journey({ departure: '2026-01-20T08:00', arrival: '2026-01-21T00:00' })] })
  expect(tourSpan(c)).toMatchObject({ firstDate: '2026-01-20', lastDate: '2026-01-20', end: '2026-01-21T00:00' })
})

test('no journeys, or a journey that does not move forward in time, has no span', () => {
  expect(tourSpan(makeClaim())).toBeNull()
  expect(tourSpan(makeClaim({ journeys: [journey({ departure: '2026-01-20T10:00', arrival: '2026-01-18T10:00' })] }))).toBeNull()
})


describe('absences: time away from headquarters, one per continuous stay away', () => {
  const leg = (id: string, from: string, to: string, dep: string, arr: string) => journey({ id, from, to, departure: dep, arrival: arr })

  test('a normal tour out and back is one absence', () => {
    expect(absences(test1Claim())).toEqual([{ start: '2026-01-18T14:00', end: '2026-01-20T10:00' }])
  })

  test('two separate tours in one claim are two absences, with the days at home between them left out', () => {
    const c = makeClaim({ journeys: [
      leg('a', 'Kochi', 'Bengaluru', '2026-02-01T08:00', '2026-02-01T20:00'),
      leg('b', 'Bengaluru', 'Kochi', '2026-02-02T08:00', '2026-02-02T20:00'),
      leg('c', 'Kochi', 'Chennai', '2026-02-10T08:00', '2026-02-10T20:00'),
      leg('d', 'Chennai', 'Kochi', '2026-02-11T08:00', '2026-02-11T20:00'),
    ] })
    expect(absences(c)).toEqual([
      { start: '2026-02-01T08:00', end: '2026-02-02T20:00' },
      { start: '2026-02-10T08:00', end: '2026-02-11T20:00' },
    ])
    expect(awayMinutesByDay(c).map((d) => d.date)).toEqual(['2026-02-01', '2026-02-02', '2026-02-10', '2026-02-11'])
  })

  test('a stay away between two legs (not at headquarters) is still time away', () => {
    const c = makeClaim({ journeys: [
      leg('a', 'Kochi', 'Delhi', '2026-02-01T08:00', '2026-02-01T12:00'),
      leg('b', 'Delhi', 'Agra', '2026-02-04T08:00', '2026-02-04T12:00'),
      leg('c', 'Agra', 'Kochi', '2026-02-06T08:00', '2026-02-06T12:00'),
    ] })
    expect(absences(c)).toEqual([{ start: '2026-02-01T08:00', end: '2026-02-06T12:00' }])
    expect(awayMinutesByDay(c)).toHaveLength(6)
  })

  test('returning and leaving again on the same day adds the hours of both absences', () => {
    const c = makeClaim({ journeys: [
      leg('a', 'Kochi', 'Thrissur', '2026-02-02T06:00', '2026-02-02T08:00'),
      leg('b', 'Thrissur', 'Kochi', '2026-02-02T09:00', '2026-02-02T11:00'),
      leg('c', 'Kochi', 'Alappuzha', '2026-02-02T15:00', '2026-02-02T17:00'),
      leg('d', 'Alappuzha', 'Kochi', '2026-02-02T17:30', '2026-02-02T19:30'),
    ] })
    expect(absences(c)).toHaveLength(2)
    expect(awayMinutesByDay(c)).toEqual([{ date: '2026-02-02', minutes: 300 + 270 }])
  })

  test('headquarters is matched ignoring case and spaces; with none entered the whole span counts as one absence', () => {
    const base = [leg('a', 'Kochi', 'Delhi', '2026-02-01T08:00', '2026-02-01T12:00'), leg('b', 'Delhi', ' kochi ', '2026-02-01T14:00', '2026-02-01T18:00'), leg('c', 'Kochi', 'Delhi', '2026-02-05T08:00', '2026-02-05T12:00')]
    expect(absences(makeClaim({ officer: { headquarters: 'KOCHI' }, journeys: base }))).toHaveLength(2)
    expect(absences(makeClaim({ officer: { headquarters: '' }, journeys: base }))).toEqual([{ start: '2026-02-01T08:00', end: '2026-02-05T12:00' }])
  })

  test('headquarters is matched ignoring full stops and commas too: "Kochi." ends the stay away', () => {
    const c = makeClaim({ journeys: [leg('a', 'Kochi', 'Delhi', '2026-02-01T08:00', '2026-02-01T12:00'), leg('b', 'Delhi', 'Kochi.', '2026-02-01T14:00', '2026-02-01T18:00'), leg('c', 'Kochi', 'Delhi', '2026-02-05T08:00', '2026-02-05T12:00')] })
    expect(absences(c)).toHaveLength(2)
  })

  test('no journeys, or journeys that do not move forward in time, have no absences', () => {
    expect(absences(makeClaim())).toEqual([])
    expect(absences(makeClaim({ journeys: [journey({ departure: '2026-01-20T10:00', arrival: '2026-01-18T10:00' })] }))).toEqual([])
  })
})

describe('flights: time away is counted from the reporting time at the airport (SR 71 note 1)', () => {
  const road = (id: string, from: string, to: string, dep: string, arr: string) =>
    journey({ id, from, to, mode: 'road', travelClass: 'taxi', km: 30, departure: dep, arrival: arr })
  const fly = (id: string, from: string, to: string, dep: string, arr: string, reportingTime?: string) =>
    airJourney({ id, from, to, departure: dep, arrival: arr, reportingTime })

  test('a flight alone: away from the reporting time, not from take-off', () => {
    const c = makeClaim({ journeys: [
      fly('a', 'Kochi', 'Delhi', '2026-02-02T09:00', '2026-02-02T12:00', '2026-02-02T07:00'),
      fly('b', 'Delhi', 'Kochi', '2026-02-03T18:00', '2026-02-03T21:00', '2026-02-03T16:00'),
    ] })
    expect(absences(c)).toEqual([{ start: '2026-02-02T07:00', end: '2026-02-03T21:00' }])
  })

  test('no reporting time entered: counted from take-off', () => {
    const c = makeClaim({ journeys: [fly('a', 'Kochi', 'Delhi', '2026-02-02T09:00', '2026-02-02T12:00')] })
    expect(absences(c)).toEqual([{ start: '2026-02-02T09:00', end: '2026-02-02T12:00' }])
  })

  test('the taxi to the airport before the flight and home after it are not counted', () => {
    const c = makeClaim({ journeys: [
      road('t1', 'Kochi', 'Cochin Airport', '2026-02-02T05:00', '2026-02-02T06:00'),
      fly('a', 'Cochin Airport', 'Delhi', '2026-02-02T09:00', '2026-02-02T12:00', '2026-02-02T07:00'),
      fly('b', 'Delhi', 'Cochin Airport', '2026-02-03T18:00', '2026-02-03T21:00', '2026-02-03T16:00'),
      road('t2', 'Cochin Airport', 'Kochi', '2026-02-03T21:30', '2026-02-03T22:30'),
    ] })
    expect(absences(c)).toEqual([{ start: '2026-02-02T07:00', end: '2026-02-03T21:00' }])
  })

  test('a train before the flight still counts from the train', () => {
    const c = makeClaim({ journeys: [
      journey({ id: 'tr', from: 'Kochi', to: 'Chennai', departure: '2026-02-01T20:00', arrival: '2026-02-02T08:00' }),
      fly('a', 'Chennai', 'Delhi', '2026-02-02T12:00', '2026-02-02T15:00', '2026-02-02T10:00'),
      fly('b', 'Delhi', 'Kochi', '2026-02-03T18:00', '2026-02-03T21:00', '2026-02-03T16:00'),
    ] })
    expect(absences(c)).toEqual([{ start: '2026-02-01T20:00', end: '2026-02-03T21:00' }])
  })

  test('trains and buses are unchanged: counted from the first departure entered', () => {
    const c = makeClaim({ journeys: [
      road('t1', 'Kochi', 'Ernakulam Jn', '2026-02-02T05:00', '2026-02-02T05:30'),
      journey({ id: 'tr', from: 'Ernakulam Jn', to: 'Kochi', departure: '2026-02-02T06:00', arrival: '2026-02-02T12:00' }),
    ] })
    expect(absences(c)).toEqual([{ start: '2026-02-02T05:00', end: '2026-02-02T12:00' }])
  })
})
