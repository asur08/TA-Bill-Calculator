import { act, renderHook } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { useSettings } from './useSettings'
import { DEFAULT_SETTINGS } from '../rules'

describe('useSettings', () => {
  test('starts with the defaults', () => {
    const { result } = renderHook(() => useSettings())
    expect(result.current[0]).toEqual(DEFAULT_SETTINGS)
  })

  test('saves a change and a new page load gets it back', () => {
    const first = renderHook(() => useSettings())
    act(() => first.result.current[1]({ ...DEFAULT_SETTINGS, roundTotal: false }))
    expect(first.result.current[0].roundTotal).toBe(false)
    expect(JSON.parse(localStorage.getItem('ta.settings')!).roundTotal).toBe(false)
    const second = renderHook(() => useSettings())
    expect(second.result.current[0].roundTotal).toBe(false)
  })

  test('damaged or odd saved settings fall back to the defaults, not a crash', () => {
    for (const bad of ['{not json', '42', 'null', '{"roundTotal":"yes"}', JSON.stringify({ ...DEFAULT_SETTINGS, xClass: { enabled: true } })]) {
      localStorage.setItem('ta.settings', bad)
      expect(renderHook(() => useSettings()).result.current[0]).toEqual(DEFAULT_SETTINGS)
    }
  })

  test('settings saved by an older version that lack a newer field get that field\'s default', () => {
    const { hotelGstOnTop: _omit, ...older } = DEFAULT_SETTINGS
    localStorage.setItem('ta.settings', JSON.stringify({ ...older, roundTotal: false }))
    const s = renderHook(() => useSettings()).result.current[0]
    expect(s.roundTotal).toBe(false)
    expect(s.hotelGstOnTop).toBe(DEFAULT_SETTINGS.hotelGstOnTop)
    expect(s.printQr).toBe(false)
  })

  test('the QR switch is kept', () => {
    localStorage.setItem('ta.settings', JSON.stringify({ ...DEFAULT_SETTINGS, printQr: true }))
    expect(renderHook(() => useSettings()).result.current[0].printQr).toBe(true)
  })
})
