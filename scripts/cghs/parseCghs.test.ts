import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { buildRateList, cleanRate, mergeLists, parseCsv } from './parseCghs'
import { completeTiers } from '../../src/rules/medical/cghsTypes'

const HEAD = '"SNo.","Procedure Name","Speciality Classification","Tier","Facility","Ward","Cghs Code No.","Rate (₹)"'
const row = (n: number, name: string, tier: string, fac: string, ward: string, code: string, rate: string) =>
  `"${n}","${name}","Spec, A","${tier}","${fac}","${ward}","${code}","${rate}"`
/** A tiny file for one tier, facility and ward. */
const file = (tier: string, fac: string, ward: string, rows: [string, string, string][]) => ({
  name: `${tier}-${fac}-${ward}.csv`,
  text: [HEAD, ...rows.map(([code, name, rate], i) => row(i + 1, name, tier, fac, ward, code, rate))].join('\r\n'),
})
const FACS = ['NABH', 'NON NABH', 'SUPERSPECIALITY']
const WARDS = ['GENERAL WARD', 'SEMI PRIVATE WARD', 'PRIVATE WARD']
const fullTier = (tier: string, rows: [string, string, string][]) => FACS.flatMap((f) => WARDS.map((w) => file(tier, f, w, rows)))

describe('cleaning one rate cell', () => {
  test('exactly one trailing .00 is removed, decimals are kept', () => {
    expect(cleanRate('33250.00')).toEqual({ rate: 33250 })
    expect(cleanRate('25436.25.00')).toEqual({ rate: 25436.25 })
    expect(cleanRate('350.00')).toEqual({ rate: 350 })
  })
  test('Unlisted and GST notes', () => {
    expect(cleanRate('Unlisted.00')).toEqual({ rate: null, flag: 'unlisted' })
    expect(cleanRate('5,800 (Inclusive of GST).00')).toEqual({ rate: 5800, flag: 'gst_note', note: '5,800 (Inclusive of GST)' })
    expect(cleanRate('Rs 23,625(Inclusive of GST).00')).toEqual({ rate: 23625, flag: 'gst_note', note: 'Rs 23,625(Inclusive of GST)' })
    expect(cleanRate('34,840+GST.00')).toEqual({ rate: null, flag: 'gst_note', note: '34,840+GST' })
  })
  test('anything else is refused', () => {
    expect(cleanRate('abc.00')).toEqual({ error: 'unreadable rate "abc.00"' })
    expect(cleanRate('')).toEqual({ error: 'unreadable rate ""' })
  })
})

test('CSV with commas inside quotes and a byte-order mark', () => {
  expect(parseCsv('\uFEFF"a","b, c"\r\n"1","x ""y"""\n')).toEqual([['a', 'b, c'], ['1', 'x "y"']])
})

describe('building the rate list', () => {
  const rows: [string, string, string][] = [['AA1', 'First', '100.00'], ['AA2', 'Second', 'Unlisted.00']]

  test('tier, facility and ward come from the columns, not the file name', () => {
    const files = fullTier('TIER II', rows).map((f, i) => ({ ...f, name: `x${i}.csv` }))
    const r = buildRateList(files, '2025-10-13')
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.list.effectiveFrom).toBe('2025-10-13')
    expect(r.list.codes.AA1).toEqual({ name: 'First', speciality: 'Spec, A', rates: { II: { NABH: { GENERAL: 100, SEMI: 100, PRIVATE: 100 }, NON_NABH: { GENERAL: 100, SEMI: 100, PRIVATE: 100 }, SUPER: { GENERAL: 100, SEMI: 100, PRIVATE: 100 } } } })
    expect(r.list.codes.AA2.flag).toBe('unlisted')
    expect(r.summary).toContain('Tier II, NON NABH, SEMI PRIVATE: 2 codes, 1 with no plain number (1 unlisted, 0 GST notes)')
  })

  test('fails if a code is missing from one file', () => {
    const files = fullTier('TIER II', rows)
    files[4] = file('TIER II', 'NON NABH', 'SEMI PRIVATE WARD', [rows[0]])
    const r = buildRateList(files, '2025-10-13')
    expect(r.ok).toBe(false)
    expect(!r.ok && r.errors).toEqual(['Code AA2 is missing from TIER II-NON NABH-SEMI PRIVATE WARD.csv'])
  })

  test('fails on a code twice in a file, a name that differs, or two files for the same ward', () => {
    const twice = fullTier('TIER II', rows)
    twice[0] = file('TIER II', 'NABH', 'GENERAL WARD', [...rows, rows[0]])
    expect(buildRateList(twice, '2025-10-13')).toMatchObject({ ok: false, errors: ['Code AA1 appears twice in TIER II-NABH-GENERAL WARD.csv'] })
    const renamed = fullTier('TIER II', rows)
    renamed[1] = file('TIER II', 'NABH', 'SEMI PRIVATE WARD', [['AA1', 'Other name', '100.00'], rows[1]])
    expect(buildRateList(renamed, '2025-10-13')).toMatchObject({ ok: false, errors: ['Code AA1 is named "First" in TIER II-NABH-GENERAL WARD.csv but "Other name" in TIER II-NABH-SEMI PRIVATE WARD.csv'] })
    const dup = [...fullTier('TIER II', rows), { ...fullTier('TIER II', rows)[0], name: 'copy.csv' }]
    expect(buildRateList(dup, '2025-10-13')).toMatchObject({ ok: false, errors: ['copy.csv and TIER II-NABH-GENERAL WARD.csv both hold Tier II, NABH, GENERAL'] })
  })

  test('an unknown facility or a bad rate stops the import', () => {
    const bad = fullTier('TIER II', rows)
    bad[0] = file('TIER II', 'CLINIC', 'GENERAL WARD', rows)
    expect(buildRateList(bad, '2025-10-13')).toMatchObject({ ok: false, errors: ['CLINIC isn\'t a known facility (TIER II-CLINIC-GENERAL WARD.csv, row 2)'] })
    const rate = fullTier('TIER II', [['AA1', 'First', 'n/a'], rows[1]])
    expect(buildRateList(rate, '2025-10-13').ok).toBe(false)
  })

  test('a Tier III file set makes Tier III complete, with no code change', () => {
    const r = buildRateList([...fullTier('TIER II', rows), ...fullTier('TIER III', rows)], '2025-10-13')
    expect(r.ok && completeTiers(r.list)).toEqual(['II', 'III'])
    const partial = buildRateList([...fullTier('TIER II', rows), file('TIER I', 'NABH', 'GENERAL WARD', rows)], '2025-10-13')
    expect(partial.ok && completeTiers(partial.list)).toEqual(['II'])
  })

  test('a new list is added beside the old ones, so old claims keep their rates', () => {
    const a = buildRateList(fullTier('TIER II', rows), '2025-10-13')
    const b = buildRateList(fullTier('TIER II', rows), '2027-01-01')
    if (!a.ok || !b.ok) throw new Error('setup')
    const merged = mergeLists(mergeLists({ lists: [] }, a.list), b.list)
    expect(merged.lists.map((l) => l.effectiveFrom)).toEqual(['2025-10-13', '2027-01-01'])
    expect(mergeLists(merged, a.list).lists).toHaveLength(2)
  })
})

describe('the real CGHS files', () => {
  const dir = 'data/cghs-raw'
  const files = readdirSync(dir).filter((f) => f.endsWith('.csv')).map((name) => ({ name, text: readFileSync(`${dir}/${name}`, 'utf8') }))
  const r = buildRateList(files, '2025-10-13')

  test('2,594 codes in every file; 177 with no plain number (134 unlisted, 43 GST notes)', () => {
    expect(files).toHaveLength(10)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const codes = Object.values(r.list.codes)
    expect(codes).toHaveLength(2594)
    expect(codes.filter((c) => c.flag === 'unlisted')).toHaveLength(134)
    expect(codes.filter((c) => c.flag === 'gst_note')).toHaveLength(43)
    expect(completeTiers(r.list)).toEqual(['II'])
    expect(r.list.codes.OG002.rates.II?.NON_NABH?.GENERAL).toBe(25436.25)
  })
})
