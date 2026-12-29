import { afterEach, describe, expect, test } from 'vitest'
import { entryFrom, type RegisterEntry } from './entry'
import { openRegister, type Register } from './register'
import { calculateClaim, DEFAULT_SETTINGS } from '../rules'
import { test1Claim } from '../rules/fixtures'
import type { Claim } from '../rules'

const entryOf = (c: Claim, at = '2026-02-01T09:00'): RegisterEntry => entryFrom(c, calculateClaim(c, DEFAULT_SETTINGS), at)
const openHandles: Register[] = []
const fresh = (name = `test-${Math.random().toString(36).slice(2)}`) => { const r = openRegister(name); openHandles.push(r); return { register: r, name } }
afterEach(() => { for (const r of openHandles.splice(0)) r.close() })

describe('the register in IndexedDB', () => {
  test('an added bill can be listed and fetched back exactly', async () => {
    const { register } = fresh()
    const e = entryOf(test1Claim())
    await register.add(e)
    expect(await register.list()).toEqual([e])
    expect(await register.get('TA-TEST-0001')).toEqual(e)
  })

  test('an unknown claim ID gives nothing', async () => {
    const { register } = fresh()
    expect(await register.get('nope')).toBeUndefined()
    expect(await register.list()).toEqual([])
  })

  test('the same claim ID cannot be added twice', async () => {
    const { register } = fresh()
    await register.add(entryOf(test1Claim()))
    await expect(register.add(entryOf(test1Claim(), '2026-02-02T09:00'))).rejects.toThrow(/already in the register/)
    expect(await register.list()).toHaveLength(1)
  })

  test('the list is newest first', async () => {
    const { register } = fresh()
    await register.add(entryOf({ ...test1Claim(), claimId: 'OLD' }, '2026-01-30T09:00'))
    await register.add(entryOf({ ...test1Claim(), claimId: 'NEW' }, '2026-02-03T09:00'))
    await register.add(entryOf({ ...test1Claim(), claimId: 'MID' }, '2026-02-01T09:00'))
    expect((await register.list()).map((e) => e.claimId)).toEqual(['NEW', 'MID', 'OLD'])
  })

  test('bills are still there when the register is opened again (it is kept in the browser)', async () => {
    const { register, name } = fresh()
    await register.add(entryOf(test1Claim()))
    register.close()
    const again = fresh(name).register
    expect((await again.list()).map((e) => e.claimId)).toEqual(['TA-TEST-0001'])
  })

  test('registers with different names do not share bills', async () => {
    const a = fresh().register
    const b = fresh().register
    await a.add(entryOf(test1Claim()))
    expect(await b.list()).toEqual([])
  })
})

describe('entries passed before the claim format changed', () => {
  test('a register entry holding a version 1 claim is read back as version 2', async () => {
    const { register } = fresh()
    const e = entryOf(test1Claim())
    await register.add({ ...e, claim: { ...e.claim, schemaVersion: 1 } as unknown as Claim })
    expect((await register.list())[0].claim.schemaVersion).toBe(2)
    expect((await register.get('TA-TEST-0001'))!.claim).toEqual(test1Claim())
  })
})
