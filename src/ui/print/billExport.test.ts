import { describe, expect, test } from 'vitest'
import { billExport } from './billExport'
import { decodeBill } from '../../codec/codec'
import { calculateClaim, DEFAULT_SETTINGS } from '../../rules'
import { makeClaim, journey, test1Claim } from '../../rules/fixtures'

describe('billExport', () => {
  test('gives the text for the QR and file, the file name, and whether it fits one QR code', () => {
    const c = test1Claim()
    const e = billExport(c, calculateClaim(c, DEFAULT_SETTINGS))
    expect(e.fileName).toBe('TA-E1001-2026-01-18.tabill')
    expect(e.fits).toBe(true)
    const back = decodeBill(e.text)
    expect(back.ok && back.payload.claim).toEqual(c)
  })

  test('a claim with very many taxi days does not fit one QR code', () => {
    const taxi = Array.from({ length: 90 }, (_, i) => ({ id: `t${i}`, date: '2026-02-02', amount: 10000, vehicleNo: 'KA01AB1234' }))
    const c = makeClaim({ journeys: [journey()], localTaxi: taxi })
    expect(billExport(c, calculateClaim(c, DEFAULT_SETTINGS)).fits).toBe(false)
  })

  test('the limit from the settings is used', () => {
    const c = test1Claim()
    const e = billExport(c, calculateClaim(c, { ...DEFAULT_SETTINGS, qrMaxVersion: 5 }))
    expect(e.fits).toBe(false)
  })
})
