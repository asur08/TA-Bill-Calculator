import { describe, expect, test } from 'vitest'
import { entryFrom, type RegisterEntry } from './entry'
import { findRegisterOverlaps, findSharedDays } from './overlap'
import { calculateClaim, DEFAULT_SETTINGS } from '../rules'
import { journey, makeClaim, test1Claim } from '../rules/fixtures'
import type { Claim } from '../rules'

const entryOf = (c: Claim): RegisterEntry => entryFrom(c, calculateClaim(c, DEFAULT_SETTINGS), '2026-02-01T09:00')
const tour = (claimId: string, from: string, to: string, employeeId = 'E1001'): Claim =>
  makeClaim({ claimId, officer: { employeeId }, journeys: [journey({ id: `j-${claimId}`, departure: from, arrival: to })] })

describe('findRegisterOverlaps (same officer, overlapping tour times, another bill)', () => {
  const saved = [entryOf(tour('A', '2026-01-18T14:00', '2026-01-20T10:00'))]

  test('overlapping tour of the same officer is found', () => {
    const found = findRegisterOverlaps(saved, entryOf(tour('B', '2026-01-19T09:00', '2026-01-21T09:00')))
    expect(found.map((e) => e.claimId)).toEqual(['A'])
  })

  test('the same dates for a different officer are fine', () => {
    expect(findRegisterOverlaps(saved, entryOf(tour('B', '2026-01-19T09:00', '2026-01-21T09:00', 'E2002')))).toEqual([])
  })

  test('touching end to start is not an overlap (ends 20.01 10:00, starts 20.01 10:00)', () => {
    expect(findRegisterOverlaps(saved, entryOf(tour('B', '2026-01-20T10:00', '2026-01-21T09:00')))).toEqual([])
    expect(findRegisterOverlaps(saved, entryOf(tour('C', '2026-01-17T10:00', '2026-01-18T14:00')))).toEqual([])
  })

  test('one minute of overlap counts', () => {
    expect(findRegisterOverlaps(saved, entryOf(tour('B', '2026-01-20T09:59', '2026-01-21T09:00')))).toHaveLength(1)
  })

  test('a tour completely inside another, or around it', () => {
    expect(findRegisterOverlaps(saved, entryOf(tour('B', '2026-01-19T00:00', '2026-01-19T12:00')))).toHaveLength(1)
    expect(findRegisterOverlaps(saved, entryOf(tour('C', '2026-01-10T00:00', '2026-02-08T12:00')))).toHaveLength(1)
  })

  test('the same bill is never an overlap with itself', () => {
    expect(findRegisterOverlaps(saved, saved[0])).toEqual([])
  })

  test('the officer is matched on employee ID ignoring case and spaces', () => {
    expect(findRegisterOverlaps(saved, entryOf(tour('B', '2026-01-19T09:00', '2026-01-21T09:00', ' e1001 ')))).toHaveLength(1)
  })

  test('with no employee ID the officer is matched on name; different names are different officers', () => {
    const noId = (claimId: string, name: string, from: string, to: string) =>
      entryOf(makeClaim({ claimId, officer: { employeeId: '', name }, journeys: [journey({ id: `j-${claimId}`, departure: from, arrival: to })] }))
    const mine = [noId('A', 'A. Nair', '2026-01-18T14:00', '2026-01-20T10:00')]
    expect(findRegisterOverlaps(mine, noId('B', ' a. nair ', '2026-01-19T09:00', '2026-01-21T09:00'))).toHaveLength(1)
    expect(findRegisterOverlaps(mine, noId('C', 'B. Menon', '2026-01-19T09:00', '2026-01-21T09:00'))).toEqual([])
  })

  test('an officer with an ID is not the same as one without, even with the same name', () => {
    const a = entryOf(makeClaim({ claimId: 'A', officer: { employeeId: 'E1001', name: 'A. Nair' }, journeys: [journey({ id: 'ja', departure: '2026-01-18T14:00', arrival: '2026-01-20T10:00' })] }))
    const b = entryOf(makeClaim({ claimId: 'B', officer: { employeeId: '', name: 'A. Nair' }, journeys: [journey({ id: 'jb', departure: '2026-01-19T09:00', arrival: '2026-01-21T09:00' })] }))
    expect(findRegisterOverlaps([a], b)).toEqual([])
  })

  test('every overlapping bill is returned', () => {
    const many = [entryOf(tour('A', '2026-01-18T14:00', '2026-01-20T10:00')), entryOf(tour('A2', '2026-01-19T14:00', '2026-01-22T10:00')), entryOf(tour('Z', '2026-03-01T14:00', '2026-03-02T10:00'))]
    expect(findRegisterOverlaps(many, entryOf(test1Claim())).map((e) => e.claimId).sort()).toEqual(['A', 'A2'])
  })

  test('an empty register has no overlaps', () => {
    expect(findRegisterOverlaps([], entryOf(test1Claim()))).toEqual([])
  })
})


describe('findSharedDays (same officer, tours that do not overlap in time but share a calendar day)', () => {
  const saved = [entryOf(tour('A', '2026-01-18T14:00', '2026-01-20T10:00'))]

  test('a tour that starts on the day another one ended is found, with the shared date', () => {
    const found = findSharedDays(saved, entryOf(tour('B', '2026-01-20T18:00', '2026-01-21T09:00')))
    expect(found.map((f) => [f.entry.claimId, f.dates])).toEqual([['A', ['2026-01-20']]])
  })

  test('tours on different days share nothing', () => {
    expect(findSharedDays(saved, entryOf(tour('B', '2026-01-21T08:00', '2026-01-22T09:00')))).toEqual([])
  })

  test('tours that overlap in time are reported by findRegisterOverlaps, not twice', () => {
    expect(findSharedDays(saved, entryOf(tour('B', '2026-01-19T09:00', '2026-01-21T09:00')))).toEqual([])
  })

  test('a different officer, or the same bill, is never listed', () => {
    expect(findSharedDays(saved, entryOf(tour('B', '2026-01-20T18:00', '2026-01-21T09:00', 'E2002')))).toEqual([])
    expect(findSharedDays(saved, saved[0])).toEqual([])
  })

  test('days at home between two tours inside one earlier bill are not counted as shared', () => {
    const leg = (id: string, from: string, to: string, dep: string, arr: string) => journey({ id, from, to, departure: dep, arrival: arr })
    const twoTours = makeClaim({ claimId: 'TWO', journeys: [
      leg('a', 'Kochi', 'Delhi', '2026-02-01T08:00', '2026-02-01T12:00'), leg('b', 'Delhi', 'Kochi', '2026-02-02T08:00', '2026-02-02T12:00'),
      leg('c', 'Kochi', 'Delhi', '2026-02-10T08:00', '2026-02-10T12:00'), leg('d', 'Delhi', 'Kochi', '2026-02-11T08:00', '2026-02-11T12:00'),
    ] })
    // a tour on 5-6 Feb is inside the span of 'TWO' but at home for it: no shared day (and no overlap in absence terms)
    const middle = entryOf(tour('MID', '2026-02-05T08:00', '2026-02-06T12:00'))
    expect(findSharedDays([entryOf(twoTours)], middle)).toEqual([])
    expect(findRegisterOverlaps([entryOf(twoTours)], middle)).toEqual([]) // inside the span of 'TWO', but the officer was home
  })
})
