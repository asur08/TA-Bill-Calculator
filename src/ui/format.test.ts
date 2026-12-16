import { describe, expect, test } from 'vitest'
import { formatDateTime, parseRupees, rupeesText } from './format'

describe('rupee boxes', () => {
  test('rupeesText shows whole rupees plainly and keeps paise', () => {
    expect(rupeesText(240000)).toBe('2400')
    expect(rupeesText(28125)).toBe('281.25')
    expect(rupeesText(28050)).toBe('280.5')
    expect(rupeesText(1)).toBe('0.01')
    expect(rupeesText(0)).toBe('')
  })

  test('parseRupees reads what a person types', () => {
    expect(parseRupees('1200.50')).toBe(120050)
    expect(parseRupees('300')).toBe(30000)
    expect(parseRupees(' 12. ')).toBe(1200)
    expect(parseRupees('')).toBe(0)
    expect(parseRupees('0.07')).toBe(7)
  })

  test('parseRupees rejects what is not an amount', () => {
    for (const bad of ['abc', '-5', '1,200', '12.345', '1e3', '₹5', '.']) expect(parseRupees(bad)).toBeNull()
  })

  test('what rupeesText shows, parseRupees reads back', () => {
    for (const p of [1, 99, 100, 28125, 120050, 99999999]) expect(parseRupees(rupeesText(p))).toBe(p)
  })
})

describe('formatDateTime', () => {
  test('shows dd.mm.yyyy hh:mm', () => {
    expect(formatDateTime('2026-01-18T14:00')).toBe('18.01.2026 14:00')
  })
  test('shows an unfinished value as typed instead of failing', () => {
    expect(formatDateTime('')).toBe('')
    expect(formatDateTime('nonsense')).toBe('nonsense')
  })
})
