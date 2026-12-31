import { expect, test } from 'vitest'
import { searchCodes } from './search'
import { listOn } from './rateList'
import { realBook } from './fixtures'

const list = listOn(realBook, '2025-10-13')!

test('search by code or by words of the name, in any order', () => {
  expect(searchCodes(list, 'ag001').map((c) => c.code)[0]).toBe('AG001')
  expect(searchCodes(list, 'oesophagus atresia').map((c) => c.code)).toContain('AG001')
  expect(searchCodes(list, 'normal delivery').map((c) => c.code)).toContain('OG002')
  expect(searchCodes(list, '')).toEqual([])
  expect(searchCodes(list, 'a', 5)).toHaveLength(5)
})
