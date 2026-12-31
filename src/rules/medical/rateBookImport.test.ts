import { expect, test } from 'vitest'
import { importReport } from './rateBookImport'
import { checkRateBook } from './rateBook'
import { testRateBook } from './fixtures'

test('the import report counts items or lists the problems', () => {
  expect(importReport(checkRateBook(testRateBook()))).toBe('3 items (package 1, consultation 1, investigation 1), version test-1, from 2025-10-13.')
  expect(importReport({ ok: false, problems: ['Code A appears twice'] })).toBe('Not saved. 1 problem(s):\n- Code A appears twice')
})
