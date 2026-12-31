import { describe, expect, test } from 'vitest'
import { HOSPITAL_FACTOR, ICU_PER_DAY, lowerWard, ROOM_RENT_PER_DAY, TIER_FACTOR, WARD_FACTOR, wardOf } from './medRates'

describe('CGHS ward and rate factors', () => {
  test('ward by basic pay', () => {
    expect(wardOf(3650000, '2026-01-01')).toBe('general')
    expect(wardOf(3650100, '2026-01-01')).toBe('semiPrivate')
    expect(wardOf(5050000, '2026-01-01')).toBe('semiPrivate')
    expect(wardOf(5050100, '2026-01-01')).toBe('private')
  })
  test('the lower of two wards', () => {
    expect(lowerWard('private', 'semiPrivate')).toBe('semiPrivate')
    expect(lowerWard('general', 'private')).toBe('general')
  })
  test('factors and room rents', () => {
    expect(TIER_FACTOR).toEqual({ I: 1, II: 0.9, III: 0.8 })
    expect(HOSPITAL_FACTOR).toEqual({ nabh: 1, nonNabh: 0.85, superSpeciality: 1.15 })
    expect(WARD_FACTOR).toEqual({ general: 0.95, semiPrivate: 1, private: 1.05 })
    expect(ROOM_RENT_PER_DAY).toEqual({ general: 150000, semiPrivate: 300000, private: 450000 })
    expect(ICU_PER_DAY).toBe(540000)
  })
})
