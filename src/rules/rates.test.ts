import { describe, expect, test } from 'vitest'
import {
  getDailyRates, getEntitlement, RATE_SCHEDULES, RATES_VERSION, TRAIN_CLASS_ORDER,
  AUTHORISED_AIR_AGENTS, X_CLASS_HOTEL, payStepsOf,
} from './rates'
import { RULES, ruleLabel, type RuleId } from './ruleRefs'
import { DEFAULT_SETTINGS, isXClassCity } from './settings'

describe('daily rates (OM para 2 E(i)) with the 25% rise from 01.01.2024', () => {
  test('Level 7 on 18.01.2026: hotel 937.50, food 1000, taxi 281.25', () => {
    const l7 = getDailyRates(7, '2026-01-18')
    expect([l7.hotel, l7.food, l7.taxi]).toEqual([93750, 100000, { kind: 'perDay', limit: 28125 }])
  })

  test('Level 10 on 18.01.2026: hotel 2812.50, taxi 422.50, food 1125', () => {
    const l10 = getDailyRates(10, '2026-01-18')
    expect([l10.hotel, l10.taxi, l10.food]).toEqual([281250, { kind: 'perDay', limit: 42250 }, 112500])
  })

  test('the rise starts on 01.01.2024, not before', () => {
    expect(getDailyRates(7, '2023-12-31').food).toBe(80000)
    expect(getDailyRates(7, '2024-01-01').food).toBe(100000)
    expect(getDailyRates(7, '2023-12-31').multiplier).toBe(1)
    expect(getDailyRates(7, '2024-01-01').multiplier).toBe(1.25)
  })

  test('Level 12-13 taxi is up to 50 km, Level 14+ is at actual cost', () => {
    expect(getDailyRates(13, '2026-01-18').taxi).toEqual({ kind: 'kmCap', km: 50 })
    expect(getDailyRates(14, '2026-01-18').taxi).toEqual({ kind: 'actual' })
  })

  test('all five bands, hotel / taxi / food, on 18.01.2026', () => {
    const at = (l: number) => getDailyRates(l, '2026-01-18')
    expect([at(18).hotel, at(18).food]).toEqual([937500, 150000])
    expect([at(12).hotel, at(12).food]).toEqual([562500, 125000])
    expect([at(6).hotel, at(6).taxi, at(6).food]).toEqual([93750, { kind: 'perDay', limit: 28125 }, 100000])
    expect([at(5).hotel, at(5).taxi, at(5).food]).toEqual([56250, { kind: 'perDay', limit: 14125 }, 62500])
  })

  test('band edges: 5|6, 8|9, 11|12, 13|14 fall in the right band', () => {
    const food = (l: number) => getDailyRates(l, '2026-01-18').food
    expect([food(5), food(6), food(8), food(9), food(11), food(12), food(13), food(14)])
      .toEqual([62500, 100000, 100000, 112500, 112500, 125000, 125000, 150000])
  })

  test('road mileage per km: own car or taxi 30.00, auto or two-wheeler 15.00 in 2026', () => {
    expect(getDailyRates(5, '2026-01-18').mileagePerKm).toEqual({ car: 3000, twoWheeler: 1500 })
    expect(getDailyRates(5, '2023-06-01').mileagePerKm).toEqual({ car: 2400, twoWheeler: 1200 })
  })

  test('a future multiplier row changes only future dates', () => {
    const future = [
      ...RATE_SCHEDULES.slice(0, -1),
      { ...RATE_SCHEDULES[0], multipliers: [...RATE_SCHEDULES[0].multipliers, { from: '2027-01-01', factor: 1.5, note: 'test' }] },
    ]
    expect(getDailyRates(7, '2026-01-18', future).food).toBe(100000)
    expect(getDailyRates(7, '2027-01-01', future).food).toBe(120000)
    expect(getDailyRates(7, '2023-12-31', future).food).toBe(80000)
  })

  test('a new schedule (8th CPC) takes over from its date, old dates keep old figures', () => {
    const next = { ...RATE_SCHEDULES[0], id: '8CPC-test', effectiveFrom: '2027-01-01',
      multipliers: [{ from: '2027-01-01', factor: 2, note: 'test' }] }
    const both = [...RATE_SCHEDULES, next]
    expect(getDailyRates(7, '2026-12-31', both).food).toBe(100000)
    expect(getDailyRates(7, '2027-01-01', both).food).toBe(160000)
    expect(getDailyRates(7, '2027-01-01', both).scheduleId).toBe('8CPC-test')
  })

  test('a level outside 1-18 or a date before 01.07.2017 throws a clear error', () => {
    expect(() => getDailyRates(19, '2026-01-18')).toThrow(/level/i)
    expect(() => getDailyRates(0, '2026-01-18')).toThrow(/level/i)
    expect(() => getDailyRates(7.5, '2026-01-18')).toThrow(/level/i)
    expect(() => getDailyRates(7, '2017-06-30')).toThrow(/no rates/i)
  })

  test('RATES_VERSION names the latest multiplier date', () => {
    const last = RATE_SCHEDULES[RATE_SCHEDULES.length - 1].multipliers.at(-1)!.from
    expect(RATES_VERSION).toBe(`rates-${last}`)
  })
})

describe('travel entitlement (OM para 2 A(i), A(ii))', () => {
  test('Level 7: economy air, 2AC (regular and premium trains)', () => {
    expect(getEntitlement(7, '2026-01-18')).toMatchObject({ airMax: 'economy', trainMax: '2AC', premiumTrainMax: '2AC' })
  })
  test('Level 12: 1AC, Executive on premium trains', () => {
    expect(getEntitlement(12, '2026-01-18')).toMatchObject({ airMax: 'economy', trainMax: '1AC', premiumTrainMax: 'EC' })
  })
  test('Level 14: business air', () => {
    expect(getEntitlement(14, '2026-01-18')).toMatchObject({ airMax: 'business', trainMax: '1AC' })
  })
  test('Level 5: no air, First Class, chair car on premium trains', () => {
    expect(getEntitlement(5, '2026-01-18')).toMatchObject({ airMax: null, trainMax: 'FC', premiumTrainMax: 'CC' })
  })
  test('every level 1-18 has an entitlement and a daily rate', () => {
    for (let l = 1; l <= 18; l++) {
      expect(getEntitlement(l, '2026-01-18').trainMax).toBeTruthy()
      expect(getDailyRates(l, '2026-01-18').hotel).toBeGreaterThan(0)
    }
  })
  test('class orders put the higher class first', () => {
    expect(TRAIN_CLASS_ORDER.regular.indexOf('1AC')).toBeLessThan(TRAIN_CLASS_ORDER.regular.indexOf('2AC'))
    expect(TRAIN_CLASS_ORDER.premium[0]).toBe('EC')
  })
})

describe('agents, X-class and settings', () => {
  test('authorised air agents are the three named in the brief', () => {
    expect(AUTHORISED_AIR_AGENTS.names).toEqual(['Balmer Lawrie', 'Ashok Travels', 'IRCTC'])
  })
  test('X-class hotel base is Rs 1000 for Level 8 and below, marked TO CONFIRM', () => {
    expect(X_CLASS_HOTEL).toMatchObject({ toConfirm: true, baseLimit: 100000, maxLevel: 8, defaultApplyMultiplier: false })
  })
  test('isXClassCity ignores case, spaces and old names', () => {
    expect(isXClassCity(' bangalore ', DEFAULT_SETTINGS)).toBe(true)
    expect(isXClassCity('MUMBAI', DEFAULT_SETTINGS)).toBe(true)
    expect(isXClassCity('Greater   Mumbai', DEFAULT_SETTINGS)).toBe(true)
    expect(isXClassCity('Kochi', DEFAULT_SETTINGS)).toBe(false)
    expect(isXClassCity('', DEFAULT_SETTINGS)).toBe(false)
  })
  test('default settings', () => {
    expect(DEFAULT_SETTINGS).toMatchObject({ roundTotal: true, qrMaxVersion: 30, hotelGstOnTop: true })
    expect(DEFAULT_SETTINGS.xClass).toMatchObject({ enabled: true, applyMultiplier: false })
    expect(DEFAULT_SETTINGS.xClass.cities.length).toBeGreaterThan(5)
  })
  test('the settings cities are a copy, so editing them never changes the rates file', () => {
    expect(DEFAULT_SETTINGS.xClass.cities).not.toBe(X_CLASS_HOTEL.defaultCities)
  })
})

describe('rule references', () => {
  test('food slab names the OM paragraph', () => {
    expect(RULES.FOOD_SLAB.para).toMatch(/E\(v\)/)
    expect(ruleLabel('FOOD_SLAB')).toBe('Food slab — DoE OM 19030/1/2017-E.IV dt 13.07.2017, para 2 E(iv), E(v)')
  })
  test('rules from the brief and not the OM say so and have no paragraph', () => {
    for (const id of ['FARE_L5_AIR', 'AIR_AGENT', 'LATE_CLAIM', 'ADVANCE_15D', 'BOARDING_PASS'] as RuleId[]) {
      expect(RULES[id].source).toMatch(/office brief — not in this OM/)
      expect(RULES[id].para).toBe('')
      expect(ruleLabel(id)).not.toMatch(/para/)
    }
  })
  test('GST and the X-class limit are marked TO CONFIRM', () => {
    expect(ruleLabel('HOTEL_GST')).toMatch(/TO CONFIRM/)
    expect(ruleLabel('HOTEL_XCITY')).toMatch(/TO CONFIRM/)
  })
  test('every rule has a title and a source', () => {
    const ids = Object.keys(RULES) as RuleId[]
    expect(ids).toHaveLength(31)
    for (const id of ids) {
      expect(RULES[id].title.length).toBeGreaterThan(3)
      expect(RULES[id].source.length).toBeGreaterThan(3)
      expect(ruleLabel(id)).toContain(RULES[id].title)
    }
  })
})

describe('pay steps of the 7th CPC pay matrix (basic pay drop-down)', () => {
  test('each step is 3% more than the one before, rounded to the nearest hundred: Level 7 starts 44,900, 46,200, 47,600', () => {
    expect(payStepsOf(7).slice(0, 3)).toEqual([4490000, 4620000, 4760000])
  })

  test('first step, last step and number of steps of every level match the published matrix', () => {
    const table: [number, number, number, number][] = [
      [1, 18000, 56900, 40], [2, 19900, 63200, 40], [3, 21700, 69100, 40], [4, 25500, 81100, 40], [5, 29200, 92300, 40],
      [6, 35400, 112400, 40], [7, 44900, 142400, 40], [8, 47600, 151100, 40], [9, 53100, 167800, 40], [10, 56100, 177500, 40],
      [11, 67700, 208700, 39], [12, 78800, 209200, 34], [13, 123100, 215900, 20], [14, 144200, 218200, 15],
      [15, 182200, 224100, 8], [16, 205400, 224400, 4], [17, 225000, 225000, 1], [18, 250000, 250000, 1],
    ]
    for (const [level, first, last, count] of table) {
      const steps = payStepsOf(level)
      expect([level, steps[0], steps.at(-1), steps.length]).toEqual([level, first * 100, last * 100, count])
    }
  })

  test('a level outside 1 to 18 has no steps', () => {
    expect(payStepsOf(0)).toEqual([])
    expect(payStepsOf(19)).toEqual([])
    expect(payStepsOf(7.5)).toEqual([])
  })
})
