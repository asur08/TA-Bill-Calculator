import { afterEach, describe, expect, test } from 'vitest'
import { openKindStore, type KindStore } from './kindStore'

interface E { claimId: string; passedAt: string; n: number }
const handles: KindStore<E>[] = []
const open = (name = `k-${Math.random().toString(36).slice(2)}`) => { const s = openKindStore<E>(name); handles.push(s); return s }
afterEach(() => { for (const s of handles.splice(0)) s.close() })

describe('kind store', () => {
  test('entries come back newest first, ties by claim ID, and one can be fetched', async () => {
    const s = open()
    await s.add({ claimId: 'B', passedAt: '2026-01-01T10:00', n: 1 })
    await s.add({ claimId: 'A', passedAt: '2026-01-01T10:00', n: 2 })
    await s.add({ claimId: 'C', passedAt: '2026-01-02T09:00', n: 3 })
    expect((await s.list()).map((e) => e.claimId)).toEqual(['C', 'A', 'B'])
    expect(await s.get('A')).toEqual({ claimId: 'A', passedAt: '2026-01-01T10:00', n: 2 })
    expect(await s.get('Z')).toBeUndefined()
  })

  test('the same claim cannot be added twice', async () => {
    const s = open()
    await s.add({ claimId: 'A', passedAt: '2026-01-01T10:00', n: 1 })
    await expect(s.add({ claimId: 'A', passedAt: '2026-01-01T10:00', n: 1 })).rejects.toThrow('Claim A is already in the register')
  })

  test('two stores do not see each other, and the TA register is never opened', async () => {
    const a = open('ltc-register-test')
    const b = open('med-register-test')
    await a.add({ claimId: 'A', passedAt: '2026-01-01T10:00', n: 1 })
    expect(await b.list()).toEqual([])
    const names = (await indexedDB.databases()).map((d) => d.name)
    expect(names).toContain('ltc-register-test')
    expect(names).not.toContain('ta-bill-register')
  })

  test('entries can be upgraded as they are read', async () => {
    const name = `k-${Math.random().toString(36).slice(2)}`
    const s = open(name)
    await s.add({ claimId: 'A', passedAt: '2026-01-01T10:00', n: 1 })
    const up = openKindStore<E>(name, (e) => ({ ...e, n: e.n + 10 }))
    handles.push(up)
    expect((await up.list())[0].n).toBe(11)
    expect((await up.get('A'))!.n).toBe(11)
  })
})
