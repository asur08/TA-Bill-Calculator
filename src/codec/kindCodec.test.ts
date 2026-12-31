import { describe, expect, test } from 'vitest'
import { compareKind, kindFailureMessage, kindOfText, makeKindCodec, printedOf } from './kindCodec'
import { finishResult } from '../rules/kinds/common'

interface T { schemaVersion: number; kind: 'ltc'; claimId: string; decisions: Record<string, string>; x: string }
const KEYS = ['v', 'claim', 'printed', 'schemaVersion', 'kind', 'claimId', 'decisions', 'x', 'engineVersion', 'ratesVersion', 'totalAllowed', 'lines', 'id', 'allowed']
const shape = (v: unknown) => typeof v === 'object' && v !== null && (v as T).kind === 'ltc' && typeof (v as T).x === 'string'
const codec = makeKindCodec<T>({ kind: 'ltc', version: 1, keys: KEYS, claimShape: shape, schemaVersion: 1 })
const medCodec = makeKindCodec<T>({ kind: 'medical', version: 1, keys: KEYS, claimShape: shape, schemaVersion: 1 })
const claim = (): T => ({ schemaVersion: 1, kind: 'ltc', claimId: 'L-1', decisions: { f1: 'allow' }, x: 'y' })
const printed = { engineVersion: '1.0.0', ratesVersion: 'r1', totalAllowed: 1000, lines: [{ id: 'a', allowed: 1000 }] }

describe('kind codec', () => {
  test('round trip: the claim comes back, with the decisions removed and counted', () => {
    const text = codec.encode({ v: 1, claim: claim(), printed })
    expect(text.startsWith('LTC1:')).toBe(true)
    const r = codec.decode(text)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.payload.claim).toEqual({ ...claim(), decisions: {} })
    expect(r.payload.strippedDecisions).toBe(1)
    expect(r.payload.printed).toEqual(printed)
  })

  test('the field names are shortened on the wire', () => {
    const text = codec.encode({ v: 1, claim: claim(), printed })
    expect(text).not.toContain('claimId')
  })

  test('kindOfText knows each kind by its prefix', () => {
    expect(kindOfText('TAB1:abc')).toBe('tour')
    expect(kindOfText('  LTC1:abc')).toBe('ltc')
    expect(kindOfText('MED7:x')).toBe('medical')
    expect(kindOfText('hello')).toBeNull()
  })

  test('another kind of bill, newer versions and damage are told apart', () => {
    const text = codec.encode({ v: 1, claim: claim(), printed })
    expect(medCodec.decode(text)).toEqual({ ok: false, reason: 'otherKind', otherKind: 'ltc' })
    expect(codec.decode('TAB1:abc')).toEqual({ ok: false, reason: 'otherKind', otherKind: 'tour' })
    expect(codec.decode('LTC2:abc')).toEqual({ ok: false, reason: 'newerVersion' })
    expect(codec.decode('LTC1:%%%')).toEqual({ ok: false, reason: 'damaged' })
    expect(codec.decode('hello')).toEqual({ ok: false, reason: 'notABill' })
    expect(codec.decode(codec.encode({ v: 1, claim: { ...claim(), schemaVersion: 2 }, printed }))).toEqual({ ok: false, reason: 'newerVersion' })
    expect(codec.decode(codec.encode({ v: 1, claim: { ...claim(), x: 5 as unknown as string }, printed }))).toEqual({ ok: false, reason: 'damaged' })
    expect(codec.decode(codec.encode({ v: 1, claim: claim(), printed: { ...printed, lines: 'no' as never } }))).toEqual({ ok: false, reason: 'damaged' })
  })

  test('compareKind: changed line, missing line, total and versions', () => {
    const fresh = finishResult({
      lines: [{ id: 'a', group: 'g', label: 'A', claimed: 900, allowed: 900, reason: '', rule: '' }, { id: 'b', group: 'g', label: 'B', claimed: 100, allowed: 100, reason: '', rule: '' }],
      flags: [], warnings: [], checklist: [], advance: 0, decisions: {}, engineVersion: '1.0.0', ratesVersion: 'r2',
    })
    const c = compareKind(printed, fresh)
    expect(c.same).toBe(false)
    expect(c.lineDiffs).toEqual([
      { id: 'a', label: 'A', printed: 1000, recalculated: 900 },
      { id: 'b', label: 'B', printed: null, recalculated: 100 },
    ])
    expect(c.totalDiff).toBeNull()
    expect(c.versionNotes).toEqual(['Rates: the bill used r1, this checker has r2'])
    expect(compareKind(printedOf(fresh), fresh).same).toBe(true)
  })

  test('messages in plain words', () => {
    expect(kindFailureMessage('otherKind', 'tour', 'ltc')).toBe('This is an LTC bill, not a TA bill. Open it in the LTC tab.')
    expect(kindFailureMessage('otherKind', 'ltc', 'tour')).toBe('This is a TA bill, not an LTC bill. Open it in the TA bill tab.')
    expect(kindFailureMessage('otherKind', 'ltc', 'medical')).toBe('This is a medical bill, not an LTC bill. Open it in the Medical tab.')
    expect(kindFailureMessage('notABill', 'ltc')).toBe('This is not an LTC bill file.')
    expect(kindFailureMessage('damaged', 'ltc')).toBe('Could not read this bill. The file looks damaged.')
    expect(kindFailureMessage('newerVersion', 'medical')).toBe('This bill was made with a newer version of the calculator. Please open the latest version.')
  })
})
