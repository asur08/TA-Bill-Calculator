import { describe, expect, test } from 'vitest'
import { emptyClaim, newId, nowLocal, todayLocal } from './claimFactory'
import { isClaim } from '../codec/codec'
import { validateClaim } from '../rules'

describe('claim factory', () => {
  test('todayLocal gives YYYY-MM-DD from the device clock', () => {
    expect(todayLocal(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
    expect(todayLocal(new Date(2026, 11, 31, 0, 1))).toBe('2026-12-31')
  })

  test('nowLocal gives YYYY-MM-DDTHH:mm from the device clock', () => {
    expect(nowLocal(new Date(2026, 0, 5, 9, 7))).toBe('2026-01-05T09:07')
    expect(nowLocal(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31T23:59')
  })

  test('newId is unique and has the bill-number shape', () => {
    const a = newId(new Date(2026, 0, 5))
    expect(a).toMatch(/^TA-20260105-[0-9a-z]{6}$/)
    expect(newId(new Date(2026, 0, 5))).not.toBe(a)
  })

  test('emptyClaim is a well-formed tour claim with the submission date set', () => {
    const c = emptyClaim('2026-02-10', 'TA-X')
    expect(isClaim(c)).toBe(true)
    expect(c).toMatchObject({ schemaVersion: 1, kind: 'tour', claimId: 'TA-X', createdOn: '2026-02-10', submittedOn: '2026-02-10' })
    expect(c.officer.payLevel).toBe(7)
    expect(c.journeys).toEqual([])
  })

  test('an empty claim asks for the missing details instead of calculating', () => {
    const fields = validateClaim(emptyClaim('2026-02-10', 'TA-X')).map((e) => e.field)
    expect(fields).toEqual(expect.arrayContaining(['officer.name', 'journeys']))
  })
})
