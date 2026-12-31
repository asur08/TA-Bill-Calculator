import { describe, expect, test } from 'vitest'
import { checkRateBook, findItem, rowsToRateBook, searchItems } from './rateBook'
import { testRateBook } from './fixtures'
import shipped from './data/cghs-rates.json'

const withItem = (o: Record<string, unknown>) => ({ ...testRateBook(), items: [{ code: 'X-1', name: 'x', group: 'procedure', rate: 100, wardAdjust: false, ...o }] })
const problems = (raw: unknown) => { const r = checkRateBook(raw); return r.ok ? [] : r.problems }

describe('the CGHS rate list', () => {
  test('the shipped list is empty and valid; the test list is valid', () => {
    const r = checkRateBook(shipped)
    expect(r.ok && r.book.items).toEqual([])
    expect(checkRateBook(testRateBook()).ok).toBe(true)
  })

  test('each kind of damage is named', () => {
    expect(problems({ ...testRateBook(), items: [...testRateBook().items, testRateBook().items[0]] })).toEqual(['Code P-101 appears twice'])
    expect(problems(withItem({ rate: -5 }))).toEqual(['Item 1: rate is missing or not a whole number of paise'])
    expect(problems(withItem({ rate: 12.5 }))).toEqual(['Item 1: rate is missing or not a whole number of paise'])
    expect(problems(withItem({ group: 'room' }))).toEqual(['Item 1: group must be one of package, procedure, investigation, consultation, implant'])
    expect(problems(withItem({ packageDays: 0 }))).toEqual(['Item 1: package days must be 1 to 60'])
    expect(problems(withItem({ code: ' ' }))).toEqual(['Item 1: code or name is missing'])
    expect(problems(null)).toEqual(['The rate list is not in the expected format'])
  })

  test('find and search', () => {
    const b = testRateBook()
    expect(findItem(b, ' p-101 ')?.code).toBe('P-101')
    expect(findItem(b, 'nope')).toBeUndefined()
    expect(searchItems(b, 'chole lap').map((i) => i.code)).toEqual(['P-101'])
    expect(searchItems(b, 'c-1').map((i) => i.code)).toEqual(['C-1'])
    expect(searchItems(b, '')).toEqual([])
  })

  test('rows from the official list', () => {
    const r = rowsToRateBook([{ code: 'P-101', name: 'Lap chole', group: 'package', rate: '30,000', wardAdjust: 'Y', packageDays: '3' }, { code: 'C-1', name: 'Consult', group: 'consultation', rate: 350, wardAdjust: 'N', packageDays: '' }], { version: 'v1', source: 's', effectiveFrom: '2025-10-13' })
    expect(r.ok && r.book.items).toEqual([
      { code: 'P-101', name: 'Lap chole', group: 'package', rate: 3000000, wardAdjust: true, packageDays: 3 },
      { code: 'C-1', name: 'Consult', group: 'consultation', rate: 35000, wardAdjust: false },
    ])
    expect(rowsToRateBook([{ code: 'A', name: 'a', group: 'package', rate: 'abc' }], { version: 'v', source: '', effectiveFrom: '2025-10-13' }).ok).toBe(false)
  })
})
