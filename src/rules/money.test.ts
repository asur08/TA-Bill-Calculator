import { describe, expect, test } from 'vitest'
import { formatRupees, percentOf, roundToRupee, rupeesToPaise, scale } from './money'

describe('money helpers', () => {
  test('rupeesToPaise turns rupee text or numbers into whole paise', () => {
    expect(rupeesToPaise('937.50')).toBe(93750)
    expect(rupeesToPaise('2812.5')).toBe(281250)
    expect(rupeesToPaise(300)).toBe(30000)
    expect(rupeesToPaise('0.07')).toBe(7)
  })

  test('rupeesToPaise reads a blank box as zero but rejects text', () => {
    expect(rupeesToPaise('')).toBe(0)
    expect(rupeesToPaise('  ')).toBe(0)
    expect(() => rupeesToPaise('abc')).toThrow(/not a number/i)
  })

  test('percentOf keeps paise: 30% of 562.50 is 168.75', () => {
    expect(percentOf(56250, 30)).toBe(16875)
    expect(percentOf(100000, 70)).toBe(70000)
  })

  test('scale applies the 25% rise: 338 becomes 422.50', () => {
    expect(scale(33800, 1.25)).toBe(42250)
    expect(scale(75000, 1.25)).toBe(93750)
  })

  test('roundToRupee rounds half up to the nearest rupee', () => {
    expect(roundToRupee(511875)).toBe(511900)
    expect(roundToRupee(511849)).toBe(511800)
    expect(roundToRupee(511850)).toBe(511900)
  })

  test('formatRupees uses Indian grouping', () => {
    expect(formatRupees(511875)).toBe('Rs 5,118.75')
    expect(formatRupees(10000000)).toBe('Rs 1,00,000.00')
    expect(formatRupees(0)).toBe('Rs 0.00')
    expect(formatRupees(5)).toBe('Rs 0.05')
    expect(formatRupees(123456789)).toBe('Rs 12,34,567.89')
  })

  test('formatRupees shows a negative amount with a minus sign', () => {
    expect(formatRupees(-50000)).toBe('-Rs 500.00')
  })
})
