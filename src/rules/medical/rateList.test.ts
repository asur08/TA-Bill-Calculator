import { describe, expect, test } from 'vitest'
import { availableCities, cityTier, listFor, listOn, rateOf } from './rateList'
import { realBook } from './fixtures'
import { completeTiers, type RateBook } from './cghsTypes'
import cities from '../../data/cghs-cities.json'

const list = listOn(realBook, '2025-10-13')!
const r = (code: string, fac: 'NABH' | 'NON_NABH' | 'SUPER', ward: 'GENERAL' | 'SEMI' | 'PRIVATE') => rateOf(list, code, 'II', fac, ward)

describe('Tier II rates read from the list (paise)', () => {
  test('AG001 Atresia of oesophagus', () => {
    expect([r('AG001', 'NABH', 'GENERAL'), r('AG001', 'NABH', 'SEMI'), r('AG001', 'NABH', 'PRIVATE')]).toEqual([4531500, 4770000, 5008500])
    expect([r('AG001', 'NON_NABH', 'GENERAL'), r('AG001', 'NON_NABH', 'SEMI'), r('AG001', 'NON_NABH', 'PRIVATE')]).toEqual([3851800, 4054500, 4257200])
    expect([r('AG001', 'SUPER', 'GENERAL'), r('AG001', 'SUPER', 'SEMI'), r('AG001', 'SUPER', 'PRIVATE')]).toEqual([5211200, 5485500, 5759800])
  })
  test('OG002 normal delivery: paise kept, no super speciality uplift', () => {
    expect(r('OG002', 'NABH', 'SEMI')).toBe(3150000)
    expect([r('OG002', 'NON_NABH', 'GENERAL'), r('OG002', 'NON_NABH', 'SEMI'), r('OG002', 'NON_NABH', 'PRIVATE')]).toEqual([2543625, 2677500, 2811375])
    expect(r('OG002', 'SUPER', 'SEMI')).toBe(3150000)
  })
  test('CN001, WC001, LB055, TMH001', () => {
    for (const f of ['NABH', 'NON_NABH', 'SUPER'] as const) {
      for (const w of ['GENERAL', 'SEMI', 'PRIVATE'] as const) expect(r('CN001', f, w)).toBe(35000)
      expect([r('WC001', f, 'GENERAL'), r('WC001', f, 'SEMI'), r('WC001', f, 'PRIVATE')]).toEqual([150000, 300000, 450000])
      for (const w of ['GENERAL', 'SEMI', 'PRIVATE'] as const) expect(r('LB055', f, w)).toBe(f === 'NON_NABH' ? 3100 : 3600)
    }
    expect([r('TMH001', 'NABH', 'GENERAL'), r('TMH001', 'NABH', 'SEMI'), r('TMH001', 'NABH', 'PRIVATE')]).toEqual([405000, 450000, 517500])
  })
  test('no plain number, an unknown code, or a tier with no data', () => {
    expect(r('IMAG01U100', 'NABH', 'SEMI')).toBeNull()
    expect(r('ZZ999', 'NABH', 'SEMI')).toBeUndefined()
    expect(rateOf(list, 'AG001', 'III', 'NABH', 'SEMI')).toBeUndefined()
  })
})

describe('which list and which cities', () => {
  test('a claim keeps the list it was made with; a new list is used only from its own date', () => {
    const newer: RateBook = { lists: [...realBook.lists, { ...list, effectiveFrom: '2027-01-01', codes: { ...list.codes, AG001: { ...list.codes.AG001, rates: { II: { NABH: { SEMI: 99999 } } } } } }] }
    expect(listFor(newer, '2026-06-01')?.effectiveFrom).toBe('2025-10-13')
    expect(listFor(newer, '2027-03-01')?.effectiveFrom).toBe('2027-01-01')
    expect(rateOf(listOn(newer, '2025-10-13')!, 'AG001', 'II', 'NABH', 'SEMI')).toBe(4770000)
    expect(listFor(newer, '2024-01-01')).toBeUndefined()
  })
  test('only cities whose tier has data are offered', () => {
    expect(completeTiers(list)).toEqual(['II'])
    expect(availableCities(cities, list).map((c) => c.name)).toEqual(['Kochi', 'Thiruvananthapuram'])
    expect(cityTier(cities, list, 'Kochi')).toBe('II')
    expect(cityTier(cities, list, 'Chennai')).toBeNull()
  })
  test('Tier III data makes Tier III cities available, with no code change', () => {
    const full = { NABH: { GENERAL: 1, SEMI: 1, PRIVATE: 1 }, NON_NABH: { GENERAL: 1, SEMI: 1, PRIVATE: 1 }, SUPER: { GENERAL: 1, SEMI: 1, PRIVATE: 1 } }
    const withIII = { ...list, codes: { X1: { name: 'x', speciality: 'y', rates: { II: full, III: full } } } }
    const someCities = [...cities, { name: 'Small Town', tier: 'III' }]
    expect(availableCities(someCities, withIII).map((c) => c.name)).toEqual(['Kochi', 'Small Town', 'Thiruvananthapuram'])
  })
})
