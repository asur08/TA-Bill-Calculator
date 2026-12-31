import { describe, expect, test } from 'vitest'
import { compareMed, isMedClaim, medCodec, medFileName, medPrintedOf } from './medCodec'
import { ltcCodec } from './ltcCodec'
import { printedOf } from './kindCodec'
import { calculateMedical } from '../rules/medical'
import { cghsItem, medClaim, realBook } from '../rules/medical/fixtures'
import { calculateLtc } from '../rules/ltc'
import { ltcHomeTownClaim } from '../rules/ltc/fixtures'

const claim = medClaim({ items: [cghsItem('AG001', 6000000), cghsItem('OG002', 3150000, { mode: 'sameSitting' }), cghsItem('IMAG01U100', 900000)] })
const fileOf = (c = claim) => medCodec.encode({ v: 1, claim: c, printed: medPrintedOf(calculateMedical(c, realBook)) })

describe('the .medbill file', () => {
  test('round trip, and the checker gets exactly the officer numbers', () => {
    const r = medCodec.decode(fileOf())
    if (!r.ok) throw new Error(r.reason)
    expect(r.payload.claim).toEqual(claim)
    const officer = calculateMedical(claim, realBook)
    const checker = calculateMedical(r.payload.claim, realBook)
    expect(checker).toEqual(officer)
    expect(compareMed(r.payload.printed, checker)).toEqual({ same: true, lineDiffs: [], totalDiff: null, versionNotes: [] })
  })

  test('a changed figure is caught; pending lines are kept apart from zero', () => {
    const printed = medPrintedOf(calculateMedical(claim, realBook))
    expect(printed.lines.map((l) => l.allowed)).toEqual([4770000, 1575000, -1])
    const edited = { ...printed, totalAllowed: 1, lines: printed.lines.map((l, i) => (i === 0 ? { ...l, allowed: 100 } : l)) }
    const cmp = compareMed(edited, calculateMedical(claim, realBook))
    expect(cmp.same).toBe(false)
    expect(cmp.lineDiffs).toEqual([{ id: 'item:ag001', label: 'Atresia of Oesophagus and Tracheo Oesophageal Fistula', printed: 100, recalculated: 4770000 }])
  })

  test('the claim holds no patient name or illness; the file name only officer and date', () => {
    expect(Object.keys(claim)).not.toContain('patientName')
    expect(JSON.stringify(claim)).not.toMatch(/diagnos|illness/i)
    expect(medFileName(claim)).toBe('MED-E2001-2026-06-01.medbill')
  })

  test('other kinds and bad values are refused', () => {
    const l = ltcCodec.encode({ v: 1, claim: ltcHomeTownClaim(), printed: printedOf(calculateLtc(ltcHomeTownClaim())) })
    expect(medCodec.decode(l)).toEqual({ ok: false, reason: 'otherKind', otherKind: 'ltc' })
    expect(isMedClaim(claim)).toBe(true)
    expect(isMedClaim({ ...claim, hospitalType: 'clinic' })).toBe(false)
    expect(isMedClaim({ ...claim, wardStayed: 'SUITE' })).toBe(false)
    expect(isMedClaim({ ...claim, items: [{ ...claim.items[0], mode: 'twice' }] })).toBe(false)
    expect(isMedClaim({ ...claim, schemaVersion: 1 })).toBe(false)
  })

  test('the checker never takes decisions from the officer file', () => {
    const r = medCodec.decode(fileOf({ ...claim, decisions: { 'item:imag01u100': 900000 } }))
    expect(r.ok && r.payload.claim.decisions).toEqual({})
  })
})
