import { expect, test } from 'vitest'
import { tourSpan } from './tour'
import { journey, makeClaim, test1Claim } from './fixtures'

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
