import { describe, expect, test } from 'vitest'
import { ltcHomeTownClaim, ltcJourney } from './fixtures'
import { blockCheck, ineligibleMembers, leaveAndTimeWarnings, memberFlags } from './checks'
import { ltcFareLines } from './fares'
import type { FamilyMember, LtcClaim } from './types'

const member = (o: Partial<FamilyMember>): FamilyMember => ({ id: 'm4', relation: 'father', name: 'K. Pillai', age: 70, dependent: true, ...o })
const codes = (c: LtcClaim) => leaveAndTimeWarnings(c).map((w) => w.code)

describe('family', () => {
  test('a father not declared dependent: his share of each ticket is in question', () => {
    const base = ltcHomeTownClaim()
    const ids = ['m1', 'm2', 'm3', 'm4']
    const c = ltcHomeTownClaim({
      members: [...base.members, member({ dependent: false })],
      journeys: [ltcJourney({ memberIds: ids, fare: 400000 }), ltcJourney({ id: 'j2', from: 'Madurai', to: 'Kochi', departure: '2026-05-10T21:00', memberIds: ids, fare: 400000 })],
    })
    expect(ineligibleMembers(c)).toEqual([{ id: 'm4', why: 'not declared dependent' }])
    const flags = memberFlags(c, ltcFareLines(c).lines)
    expect(flags).toHaveLength(1)
    const f = flags[0]
    expect(f.id).toBe('member:m4')
    expect(f.lineIds).toEqual(['fare:j1', 'fare:j2'])
    expect(f.restricted).toEqual({ 'fare:j1': 300000, 'fare:j2': 300000 })
    expect(f.provisional).toBe('allow')
    expect(f.question).toBe('K. Pillai (Father): not declared dependent. Pay their fare?')
    expect(f.options.map((o) => [o.choice, o.amount])).toEqual([['allow', 800000], ['restrict', 600000]])
  })

  test('only two children; the third is flagged', () => {
    const base = ltcHomeTownClaim()
    const c = ltcHomeTownClaim({ members: [...base.members, member({ id: 'm4', relation: 'daughter', age: 7 }), member({ id: 'm5', relation: 'son', age: 3 })] })
    expect(ineligibleMembers(c).map((m) => m.id)).toEqual(['m5'])
    expect(ineligibleMembers(c)[0].why).toMatch(/^more than two children/)
  })

  test('a brother counts only while a minor', () => {
    const base = ltcHomeTownClaim()
    expect(ineligibleMembers(ltcHomeTownClaim({ members: [...base.members, member({ relation: 'brother', age: 18 })] }))).toEqual([{ id: 'm4', why: 'not a minor' }])
    expect(ineligibleMembers(ltcHomeTownClaim({ members: [...base.members, member({ relation: 'brother', age: 17 })] }))).toEqual([])
  })
})

describe('block years', () => {
  const earlier = (o: Partial<LtcClaim['earlier']>) => ({ homeTown: 0, allIndia: 0, homeTownThisHalf: false, encashedDays: 0, ...o })

  test('the block is always shown, with what was declared', () => {
    const r = blockCheck(ltcHomeTownClaim())
    expect(r.flags).toEqual([])
    expect(r.warnings.find((w) => w.code === 'LTC_BLOCK_INFO')?.message).toBe('Block 2026–2029, first half. Declared already used: home town 0, anywhere in India 0. Check against the service book.')
  })

  test('a home town LTC already taken in this half: the whole claim is in question', () => {
    const f = blockCheck(ltcHomeTownClaim({ earlier: earlier({ homeTownThisHalf: true }) })).flags
    expect(f).toHaveLength(1)
    expect(f[0]).toMatchObject({ id: 'block', lineIds: '*', provisional: 'allow' })
    expect(f[0].question).toBe('The declared LTCs already used in block 2026–2029 leave no home town LTC. Pay this claim?')
  })

  test('a new entrant may have more home town LTCs', () => {
    expect(blockCheck(ltcHomeTownClaim({ joinedOn: '2022-01-10', earlier: earlier({ homeTown: 2 }) })).flags).toEqual([])
    expect(blockCheck(ltcHomeTownClaim({ joinedOn: '2022-01-10', earlier: earlier({ homeTown: 3 }) })).flags).toHaveLength(1)
    expect(blockCheck(ltcHomeTownClaim({ earlier: earlier({ homeTown: 2 }) })).flags).toHaveLength(1)
  })

  test('anywhere in India: once, in place of a home town LTC', () => {
    const allIndia = (e: Partial<LtcClaim['earlier']>) => ltcHomeTownClaim({ ltcType: 'allIndia', destination: 'Jaipur', earlier: earlier(e) })
    expect(blockCheck(allIndia({ homeTown: 1 })).flags).toEqual([])
    expect(blockCheck(allIndia({ homeTown: 2 })).flags).toHaveLength(1)
    expect(blockCheck(allIndia({ allIndia: 1 })).flags).toHaveLength(1)
  })

  test('carried over: only in the first year of the next block', () => {
    const on = (d: string) => ltcHomeTownClaim({ carriedOver: true, journeys: [ltcJourney({ departure: `${d}T10:00` })], leave: { from: d, to: d, kind: 'EL' } })
    expect(blockCheck(on('2030-06-01')).warnings.map((w) => w.code)).not.toContain('LTC_CARRY')
    expect(blockCheck(on('2030-06-01')).warnings.find((w) => w.code === 'LTC_BLOCK_INFO')?.message).toMatch(/^Block 2026–2029 \(carried over\)/)
    expect(blockCheck(on('2031-01-05')).warnings.map((w) => w.code)).toContain('LTC_CARRY')
  })
})

describe('leave and time limits', () => {
  test('the test claim has no warnings', () => {
    expect(codes(ltcHomeTownClaim())).toEqual([])
  })

  test('a journey well outside the leave', () => {
    expect(codes(ltcHomeTownClaim({ leave: { from: '2026-05-05', to: '2026-05-11', kind: 'EL' } }))).toEqual(['LTC_OUTSIDE_LEAVE'])
    expect(codes(ltcHomeTownClaim({ leave: { from: '2026-05-04', to: '2026-05-08', kind: 'EL' } }))).toEqual([])
  })

  test('late claim: 90 days without an advance, 30 with one', () => {
    expect(codes(ltcHomeTownClaim({ submittedOn: '2026-08-08' }))).toEqual([])
    expect(codes(ltcHomeTownClaim({ submittedOn: '2026-08-09' }))).toEqual(['LTC_LATE'])
    expect(codes(ltcHomeTownClaim({ advance: 100000, advanceDrawnOn: '2026-04-20', submittedOn: '2026-06-10' }))).toEqual(['LTC_LATE'])
  })

  test('advance drawn too early', () => {
    expect(codes(ltcHomeTownClaim({ advance: 100000, advanceDrawnOn: '2026-04-01' }))).toEqual(['LTC_ADVANCE_START'])
  })

  test('the special dispensation ends after 25.09.2028', () => {
    const c = (d: string) => ltcHomeTownClaim({ ltcType: 'specialRegion', destination: 'Madurai', journeys: [ltcJourney({ departure: `${d}T10:00` })], leave: { from: d, to: d, kind: 'EL' }, submittedOn: d })
    expect(codes(c('2028-09-25'))).not.toContain('LTC_SPECIAL_ENDED')
    expect(codes(c('2028-09-26'))).toContain('LTC_SPECIAL_ENDED')
  })

  test('a home town LTC that never reaches the home town', () => {
    expect(codes(ltcHomeTownClaim({ homeTown: '  madurai ' }))).toEqual([])
    expect(codes(ltcHomeTownClaim({ homeTown: 'Thrissur' }))).toEqual(['LTC_ROUTE'])
  })

  test('spouse also a Government servant', () => {
    expect(codes(ltcHomeTownClaim({ spouseGovtServant: true }))).toEqual(['LTC_SPOUSE'])
  })
})

test('a new entrant counts as one until 8 years after joining', () => {
  const e = { homeTown: 2, allIndia: 0, homeTownThisHalf: false, encashedDays: 0 }
  expect(blockCheck(ltcHomeTownClaim({ joinedOn: '2018-05-03', earlier: e })).flags).toEqual([])
  expect(blockCheck(ltcHomeTownClaim({ joinedOn: '2018-05-02', earlier: e })).flags).toHaveLength(1)
})
