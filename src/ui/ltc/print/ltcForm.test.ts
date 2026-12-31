import { describe, expect, test } from 'vitest'
import { ltcFormOf } from './ltcForm'
import { calculateLtc } from '../../../rules/ltc'
import { ltcHomeTownClaim } from '../../../rules/ltc/fixtures'

describe('the printed LTC form', () => {
  const c = ltcHomeTownClaim()
  const m = ltcFormOf(c, calculateLtc(c))

  test('title, family and journeys', () => {
    expect(m.title).toBe('CLAIM FOR LEAVE TRAVEL CONCESSION')
    expect(m.family).toEqual([
      { n: 1, name: 'R. Pillai', relation: 'Self', age: 45 },
      { n: 2, name: 'S. Pillai', relation: 'Spouse', age: 42 },
      { n: 3, name: 'A. Pillai', relation: 'Son', age: 9 },
    ])
    expect(m.journeys).toHaveLength(2)
    expect(m.journeys[0]).toMatchObject({ n: 1, date: '02.05.2026 20:00', from: 'Kochi', to: 'Madurai', persons: 3, fare: 'Rs 3,300.00', allowed: 'Rs 3,300.00', ticket: 'PNR-L1' })
  })

  test('encashment, totals, declarations and five certificates', () => {
    expect(m.encashment).toBe('10 days: Rs 29,967.33')
    expect(m.totals.map((t) => `${t.label} ${t.value}`)).toContain('Net payable Rs 36,567.00')
    expect(m.ltc.find((x) => x.label === 'Block')?.value).toBe('2026–2029, first half')
    expect(m.declarations).toEqual([
      'LTCs already used in this block: home town 0, anywhere in India 0.',
      'Leave encashed with LTC before (whole career): 0 days.',
    ])
    expect(m.certificates).toHaveLength(5)
    expect(m.certificates[1]).toMatch(/^Certified that my wife \/ husband is not employed in Government service/)
  })

  test('a refund is called a refund', () => {
    const r = ltcFormOf({ ...c, advance: 4000000, advanceDrawnOn: '2026-04-20' }, calculateLtc({ ...c, advance: 4000000, advanceDrawnOn: '2026-04-20' }))
    expect(r.totals.map((t) => t.label)).toContain('Refund due from the officer')
  })
})
