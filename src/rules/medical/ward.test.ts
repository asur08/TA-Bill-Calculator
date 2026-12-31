import { expect, test } from 'vitest'
import { entitledWard, rateWard } from './ward'

test('entitled ward from basic pay (OM dt 28.10.2022)', () => {
  expect(entitledWard(3650000, '2026-06-01')).toBe('GENERAL')
  expect(entitledWard(3650100, '2026-06-01')).toBe('SEMI')
  expect(entitledWard(5050000, '2026-06-01')).toBe('SEMI')
  expect(entitledWard(5050100, '2026-06-01')).toBe('PRIVATE')
})

test('the rate ward is the lower of entitled and stayed, with a reason', () => {
  expect(rateWard('SEMI', 'PRIVATE')).toEqual({ ward: 'SEMI', reason: 'Stayed in a Private ward; entitled to Semi-private: the Semi-private rate is used' })
  expect(rateWard('SEMI', 'GENERAL')).toEqual({ ward: 'GENERAL', reason: 'Stayed in a General ward (entitled to Semi-private): the General rate is used' })
  expect(rateWard('SEMI', 'SEMI')).toEqual({ ward: 'SEMI', reason: 'Semi-private ward (entitled)' })
})
