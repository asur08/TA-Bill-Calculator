import { describe, expect, test } from 'vitest'
import { ltcHomeTownClaim, ltcJourney } from './fixtures'
import { validateLtc } from './validate'
import type { LtcClaim } from './types'

const msgs = (c: LtcClaim) => validateLtc(c).map((e) => e.message)
const withJourney = (o: Parameters<typeof ltcJourney>[0]) => ltcHomeTownClaim({ journeys: [ltcJourney(o)] })

describe('validateLtc', () => {
  test('the test claim is complete', () => {
    expect(validateLtc(ltcHomeTownClaim())).toEqual([])
  })

  test('officer details', () => {
    const c = ltcHomeTownClaim()
    expect(msgs({ ...c, officer: { ...c.officer, name: ' ' } })).toContain("Enter the officer's name")
    expect(msgs({ ...c, officer: { ...c.officer, designation: '' } })).toContain('Enter the designation')
    expect(msgs({ ...c, officer: { ...c.officer, headquarters: '' } })).toContain('Enter the headquarters')
    expect(msgs({ ...c, officer: { ...c.officer, payLevel: 0 } })).toContain('Pay level must be a whole number from 1 to 18')
    expect(msgs({ ...c, officer: { ...c.officer, basicPay: 0 } })).toContain('Enter the basic pay')
  })

  test('LTC details', () => {
    expect(msgs(ltcHomeTownClaim({ homeTown: '' }))).toContain('Enter your declared home town')
    expect(msgs(ltcHomeTownClaim({ ltcType: 'allIndia', homeTown: '' }))).not.toContain('Enter your declared home town')
    expect(msgs(ltcHomeTownClaim({ ltcType: 'allIndia' }))).toContain('Enter the place visited')
    expect(msgs(ltcHomeTownClaim({ ltcType: 'specialRegion' }))).toContain('Enter the place visited')
    expect(msgs(ltcHomeTownClaim({ leave: { from: '', to: '2026-05-11', kind: '' } }))).toContain('Enter the leave dates (from and to)')
    expect(msgs(ltcHomeTownClaim({ leave: { from: '2026-05-12', to: '2026-05-11', kind: '' } }))).toContain('Enter the leave dates (from and to)')
    expect(msgs(ltcHomeTownClaim({ joinedOn: '2026-13-01' as never }))).toContain('Enter the date of joining, or leave it blank')
  })

  test('family members', () => {
    const c = ltcHomeTownClaim()
    expect(msgs({ ...c, members: [], journeys: [] })).toContain('Add who travelled')
    expect(msgs({ ...c, members: c.members.map((m) => (m.id === 'm3' ? { ...m, age: -1 } : m)) })).toContain('Enter the age')
    expect(msgs({ ...c, members: [...c.members, { id: 'm9', relation: 'self', name: 'X', age: 1, dependent: true }] })).toContain('Self can be added once')
    expect(msgs({ ...c, members: [...c.members, { id: 'm9', relation: 'spouse', name: 'X', age: 1, dependent: true }] })).toContain('Spouse can be added once')
    expect(msgs({ ...c, members: c.members.map((m) => (m.id === 'm2' ? { ...m, name: '' } : m)) })).toContain('Enter the name')
  })

  test('journeys', () => {
    expect(msgs(ltcHomeTownClaim({ journeys: [] }))).toContain('Add the journeys')
    expect(msgs(withJourney({ from: '' }))).toContain('Enter where the journey started')
    expect(msgs(withJourney({ to: '' }))).toContain('Enter where it ended')
    expect(msgs(withJourney({ departure: '' }))).toContain('Enter the date and time of departure')
    expect(msgs(withJourney({ memberIds: [] }))).toContain('Tick who travelled on this ticket')
    expect(msgs(withJourney({ travelClass: '' }))).toContain('Choose the class')
    expect(msgs(withJourney({ fare: 0 }))).toContain('Enter the fare paid')
    expect(msgs(withJourney({ memberIds: ['m1', 'zz'] }))).toContain('Someone on this ticket is not in the family list')
    expect(msgs(withJourney({ mode: 'train', travelClass: 'economy' }))).toContain('Choose the class')
  })

  test('the entitled-class fare is asked for only when needed', () => {
    expect(msgs(withJourney({ travelClass: '1AC' }))).toContain('Enter the fare of your entitled class for the same journey')
    expect(msgs(withJourney({ travelClass: '1AC', entitledClassFare: 300000 }))).not.toContain('Enter the fare of your entitled class for the same journey')
    expect(msgs(withJourney({ mode: 'air', travelClass: 'economy' }))).toContain('Enter the fare of your entitled class for the same journey')
    expect(msgs(withJourney({ mode: 'road', travelClass: 'bus' }))).not.toContain('Enter the fare of your entitled class for the same journey')
  })

  test('encashment, earlier LTCs and advance', () => {
    const c = ltcHomeTownClaim()
    expect(msgs({ ...c, earlier: { ...c.earlier, encashedDays: 61 } })).toContain('Enter leave encashed earlier (0 to 60 days)')
    expect(msgs({ ...c, earlier: { ...c.earlier, homeTown: 5 } })).toContain('Enter how many LTCs you already used in this block')
    expect(msgs({ ...c, earlier: { ...c.earlier, allIndia: 1.5 } })).toContain('Enter how many LTCs you already used in this block')
    expect(msgs({ ...c, advance: 100000 })).toContain('Enter the date the advance was drawn')
    expect(msgs({ ...c, advance: 100000, advanceDrawnOn: '2026-04-20' })).toEqual([])
    expect(msgs({ ...c, submittedOn: '' as never })).toContain('Enter the date of submitting the claim')
  })
})
