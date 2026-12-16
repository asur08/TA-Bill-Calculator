import { expect, test } from 'vitest'
import { printTitle } from './printTitle'
import { makeClaim, test1Claim } from '../../rules/fixtures'

test('officer and first day of the tour, so the saved PDF has a useful name', () => {
  expect(printTitle(test1Claim())).toBe('TA Bill - Test Officer - 18.01.2026')
})

test('characters a file name cannot hold are dropped; no journeys or no name still give a name', () => {
  const c = test1Claim()
  c.officer.name = 'A/B: Nair*'
  expect(printTitle(c)).toBe('TA Bill - A B Nair - 18.01.2026')
  expect(printTitle(makeClaim({ officer: { name: '' }, submittedOn: '2026-02-10' }))).toBe('TA Bill - 10.02.2026')
})
