import { act, renderHook } from '@testing-library/react'
import { expect, test } from 'vitest'
import { useMedDraft } from './useMedDraft'
import { referralClaim } from '../../rules/medical/fixtures'

test('the medical draft has its own key and leaves the TA and LTC drafts alone', () => {
  localStorage.setItem('ta.draft', 'TA')
  localStorage.setItem('ltc.draft', 'LTC')
  const { result } = renderHook(() => useMedDraft())
  expect(result.current[0].claimId).toMatch(/^MED-\d{8}-/)
  expect(result.current[0].treatment.tier).toBe('II')
  expect(result.current[0].patient.relation).toBe('self')
  act(() => result.current[1](referralClaim()))
  expect(JSON.parse(localStorage.getItem('med.draft')!)).toEqual(referralClaim())
  expect(localStorage.getItem('ta.draft')).toBe('TA')
  expect(localStorage.getItem('ltc.draft')).toBe('LTC')
  act(() => result.current[2]())
  expect(result.current[0].items).toEqual([])
})
