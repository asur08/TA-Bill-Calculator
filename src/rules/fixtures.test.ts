import { expect, test } from 'vitest'
import { journey, level5AirClaim, makeClaim, sameDay, test1Claim } from './fixtures'

test('makeClaim merges nested overrides and replaces lists', () => {
  const c = makeClaim({ officer: { payLevel: 5 }, journeys: [journey({ id: 'x' })] })
  expect(c.officer.payLevel).toBe(5)
  expect(c.officer.headquarters).toBe('Kochi')
  expect(c.journeys.map((j) => j.id)).toEqual(['x'])
  expect(makeClaim().journeys).toEqual([])
})

test('makeClaim gives a fresh object each time', () => {
  const a = makeClaim()
  a.officer.name = 'changed'
  expect(makeClaim().officer.name).not.toBe('changed')
})

test('test1Claim matches spec test 1', () => {
  const c = test1Claim()
  expect(c.officer.payLevel).toBe(7)
  expect(c.journeys).toHaveLength(2)
  expect(c.hotelStays).toHaveLength(1)
  expect(c.localTaxi.map((t) => t.date)).toEqual(['2026-01-18', '2026-01-19', '2026-01-20'])
  expect(c.submittedOn).toBe('2026-01-25')
})

test('level5AirClaim matches spec test 2', () => {
  const c = level5AirClaim()
  expect(c.officer.payLevel).toBe(5)
  expect(c.journeys[0]).toMatchObject({ mode: 'air', farePaid: 600000, airPermission: 'no', entitledClassFare: 250000 })
})

test('sameDay builds one journey on 02.02.2026', () => {
  expect(sameDay('09:00', '13:00').journeys[0]).toMatchObject({ departure: '2026-02-02T09:00', arrival: '2026-02-02T13:00' })
})
