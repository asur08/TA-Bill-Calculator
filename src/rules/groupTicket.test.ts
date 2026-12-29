import { describe, expect, test } from 'vitest'
import { calculateClaim } from './calculate'
import { journey, makeClaim, trainJourney } from './fixtures'
import { DEFAULT_SETTINGS } from './settings'
import { fareOf } from './share'
import { validateClaim } from './validate'
import type { Claim, Journey } from './types'

const claimWith = (level: number, j: Partial<Journey>): Claim =>
  makeClaim({ officer: { payLevel: level }, journeys: [trainJourney({ id: 'j1', travelClass: '2AC', ...j })] })
const fare = (c: Claim) => calculateClaim(c, DEFAULT_SETTINGS).lines.find((l) => l.id === 'fare:j1')!

describe('one ticket for the whole team', () => {
  test('the officer\'s fare is the total split equally', () => {
    expect(fareOf(journey({ farePaid: 5000, groupTicket: { total: 900000, officers: 3 } }))).toBe(300000)
    expect(fareOf(journey({ farePaid: 5000 }))).toBe(5000)
  })

  test('the share is claimed and allowed within the entitled class, and the reason says it is a share', () => {
    const l = fare(claimWith(9, { groupTicket: { total: 900000, officers: 3 } }))
    expect(l).toMatchObject({ claimed: 300000, allowed: 300000, ruleId: 'GROUP_TICKET' })
    expect(l.reason).toMatch(/one ticket for 3 officers: 1\/3 of Rs 9,000\.00 = Rs 3,000\.00/i)
  })

  test('each share still goes through the entitled-class check', () => {
    // Level 5 is entitled to 3AC: a 2AC share is capped at the 3AC fare entered.
    const l = fare(claimWith(5, { groupTicket: { total: 900000, officers: 3 }, entitledClassFare: 200000 }))
    expect(l).toMatchObject({ claimed: 300000, allowed: 200000 })
    expect(l.reason).toMatch(/1\/3 of Rs 9,000\.00/)
  })

  test('a road journey on one team ticket (a hired bus) is shared too', () => {
    const c = makeClaim({ journeys: [journey({ id: 'j1', mode: 'road', travelClass: 'bus', farePaid: 0, groupTicket: { total: 60000, officers: 2 } })] })
    expect(fare(c)).toMatchObject({ claimed: 30000, allowed: 30000 })
  })

  test('checks: officers on the ticket a whole number from 2 to 6, and the total a valid amount', () => {
    const fields = (g: Journey['groupTicket']) => validateClaim(claimWith(9, { groupTicket: g })).map((e) => e.field)
    for (const officers of [1, 7, 2.5]) expect(fields({ total: 900000, officers })).toContain('journeys.0.groupTicket.officers')
    expect(fields({ total: -1, officers: 3 })).toContain('journeys.0.groupTicket.total')
    expect(fields({ total: 900000, officers: 3 })).toEqual([])
  })
})
