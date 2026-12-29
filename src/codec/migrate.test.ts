import { describe, expect, test } from 'vitest'
import { compareWithPrinted, decodeBill, isClaim, migrateClaim } from './codec'
import { V1_BILL, V1_CLAIM } from './v1fixtures'
import { calculateClaim, CLAIM_SCHEMA_VERSION, DEFAULT_SETTINGS } from '../rules'

describe('claim format version 2, and old version 1 data', () => {
  test('the current claim format is version 2', () => {
    expect(CLAIM_SCHEMA_VERSION).toBe(2)
  })

  test('a version 1 claim is upgraded to version 2 when opened, with nothing else changed', () => {
    const v1 = V1_CLAIM as Record<string, unknown>
    expect(v1.schemaVersion).toBe(1)
    const up = migrateClaim(V1_CLAIM) as Record<string, unknown>
    expect(up.schemaVersion).toBe(2)
    expect({ ...up, schemaVersion: 1 }).toEqual(v1)
    expect(isClaim(up)).toBe(true)
  })

  test('an old QR code or .tabill file still loads, and recalculates to the printed figures', () => {
    const r = decodeBill(V1_BILL)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.payload.claim.schemaVersion).toBe(2)
    const cmp = compareWithPrinted(r.payload.printed, calculateClaim(r.payload.claim, DEFAULT_SETTINGS), DEFAULT_SETTINGS)
    expect(cmp.same).toBe(true)
  })

  test('a claim from a newer format (version 3) is refused as "newer version"', () => {
    expect(migrateClaim({ ...(V1_CLAIM as object), schemaVersion: 3 })).toBeNull()
  })
})
