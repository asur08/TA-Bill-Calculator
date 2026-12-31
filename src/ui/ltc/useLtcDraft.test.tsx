import { act, renderHook } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import { useLtcDraft } from './useLtcDraft'
import { ltcHomeTownClaim } from '../../rules/ltc/fixtures'

beforeEach(() => localStorage.clear())

test('the LTC draft is kept under its own key and the TA draft is left alone', () => {
  localStorage.setItem('ta.draft', '{"keep":"me"}')
  const { result } = renderHook(() => useLtcDraft())
  expect(result.current[0].claimId).toMatch(/^LTC-\d{8}-/)
  expect(result.current[0].members.map((m) => m.relation)).toEqual(['self'])
  act(() => result.current[1](ltcHomeTownClaim()))
  expect(JSON.parse(localStorage.getItem('ltc.draft')!)).toEqual(ltcHomeTownClaim())
  expect(localStorage.getItem('ta.draft')).toBe('{"keep":"me"}')
  const again = renderHook(() => useLtcDraft())
  expect(again.result.current[0]).toEqual(ltcHomeTownClaim())
})

test('a damaged draft gives an empty claim; reset gives a new claim ID', () => {
  localStorage.setItem('ltc.draft', '{"kind":"ltc"}')
  const { result } = renderHook(() => useLtcDraft())
  const first = result.current[0]
  expect(first.journeys).toEqual([])
  act(() => result.current[2]())
  expect(result.current[0].claimId).not.toBe(first.claimId)
})
