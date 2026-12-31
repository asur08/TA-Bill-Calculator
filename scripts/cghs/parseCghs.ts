/** Reads the exported CGHS CSV files into one rate list. Pure: the script does the file reading and writing. */
import { FACILITIES, WARDS, type CghsCode, type Facility, type RateBook, type RateFlag, type RateList, type Ward } from '../../src/rules/medical/cghsTypes.ts'

export interface SourceFile { name: string; text: string }
export type BuildResult = { ok: true; list: RateList; summary: string[] } | { ok: false; errors: string[] }
type Cell = { rate: number | null; flag?: RateFlag; note?: string } | { error: string }

/** RFC 4180 CSV: quoted fields, "" inside quotes, CRLF or LF; a byte-order mark is dropped. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  const s = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (quoted) {
      if (ch === '"' && s[i + 1] === '"') { field += '"'; i++ }
      else if (ch === '"') quoted = false
      else field += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') { row.push(field); field = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++
      row.push(field); rows.push(row); row = []; field = ''
    } else field += ch
  }
  if (field !== '' || row.length > 0) { row.push(field); rows.push(row) }
  return rows.filter((r) => r.some((x) => x.trim() !== ''))
}

/** Every cell ends in a stray ".00": remove exactly one, then read it. */
export function cleanRate(raw: string): Cell {
  const text = raw.trim()
  if (!text.endsWith('.00')) return { error: `unreadable rate "${raw}"` }
  const v = text.slice(0, -3).trim()
  if (/^\d+(\.\d+)?$/.test(v)) return { rate: Number(v) }
  if (/unlisted/i.test(v)) return { rate: null, flag: 'unlisted' }
  if (/gst/i.test(v)) {
    // Only "<amount> (Inclusive of GST)" is a plain number; "+GST" means tax is added on top, so no rate is read.
    const m = /^(?:Rs\.?\s*)?([\d,]+(?:\.\d+)?)\s*\(\s*Inclusive of GST\s*\)$/i.exec(v)
    return { rate: m ? Number(m[1].replace(/,/g, '')) : null, flag: 'gst_note', note: v }
  }
  return { error: `unreadable rate "${raw}"` }
}

const FACILITY_OF: Record<string, Facility> = { NABH: 'NABH', 'NON NABH': 'NON_NABH', SUPERSPECIALITY: 'SUPER', 'SUPER SPECIALITY': 'SUPER' }
const WARD_OF: Record<string, Ward> = { 'GENERAL WARD': 'GENERAL', 'SEMI PRIVATE WARD': 'SEMI', 'PRIVATE WARD': 'PRIVATE', GENERAL: 'GENERAL', 'SEMI PRIVATE': 'SEMI', PRIVATE: 'PRIVATE' }
const HEADER = ['SNo.', 'Procedure Name', 'Speciality Classification', 'Tier', 'Facility', 'Ward', 'Cghs Code No.', 'Rate (₹)']
const up = (s: string) => s.trim().replace(/\s+/g, ' ').toUpperCase()

interface Part { file: string; tier: string; facility: Facility; ward: Ward; rows: Map<string, { name: string; speciality: string; cell: Exclude<Cell, { error: string }> }> }

export function buildRateList(files: SourceFile[], effectiveFrom: string, source = 'CGHS rates, Tier-wise lists (OM dt 03.10.2025)'): BuildResult {
  const errors: string[] = []
  const parts = new Map<string, Part>()
  const once = new Set<string>()
  /** A bad tier, facility or ward is named once per file, at its first row. */
  const badValue = (file: string, what: string, value: string, where: string) => {
    if (once.has(`${file}|${what}|${value}`)) return
    once.add(`${file}|${what}|${value}`)
    errors.push(`${value} isn't a known ${what} (${where})`)
  }
  for (const f of files) {
    const [head, ...body] = parseCsv(f.text)
    if (!head || HEADER.some((h, i) => head[i]?.trim() !== h)) { errors.push(`${f.name}: the columns are not ${HEADER.join(', ')}`); continue }
    body.forEach((r, i) => {
      const where = `${f.name}, row ${i + 2}`
      const tierText = up(r[3] ?? '')
      const tier = /^TIER ([IVX]+)$/.exec(tierText)?.[1]
      const facility = FACILITY_OF[up(r[4] ?? '')]
      const ward = WARD_OF[up(r[5] ?? '')]
      if (!tier) { badValue(f.name, 'tier', r[3], where); return }
      if (!facility) { badValue(f.name, 'facility', r[4], where); return }
      if (!ward) { badValue(f.name, 'ward', r[5], where); return }
      const key = `${tier}|${facility}|${ward}`
      let part = parts.get(key)
      if (!part) { part = { file: f.name, tier, facility, ward, rows: new Map() }; parts.set(key, part) }
      else if (part.file !== f.name) {
        const msg = `${f.name} and ${part.file} both hold Tier ${tier}, ${r[4].trim()}, ${up(r[5]).replace(/ WARD$/, '')}`
        if (!errors.includes(msg)) errors.push(msg)
        return
      }
      const code = up(r[6] ?? '')
      if (!code) { errors.push(`No CGHS code (${where})`); return }
      if (part.rows.has(code)) { errors.push(`Code ${code} appears twice in ${f.name}`); return }
      const cell = cleanRate(r[7] ?? '')
      if ('error' in cell) { errors.push(`Code ${code}: ${cell.error} (${where})`); return }
      part.rows.set(code, { name: r[1].trim(), speciality: r[2].trim(), cell })
    })
  }
  if (errors.length > 0) return { ok: false, errors }

  const all = new Set<string>()
  for (const p of parts.values()) for (const c of p.rows.keys()) all.add(c)
  const codes: Record<string, CghsCode> = {}
  const firstName = new Map<string, { name: string; file: string }>()
  for (const p of parts.values()) {
    for (const c of all) if (!p.rows.has(c)) errors.push(`Code ${c} is missing from ${p.file}`)
    for (const [c, r] of p.rows) {
      const seen = firstName.get(c)
      if (!seen) firstName.set(c, { name: r.name, file: p.file })
      else if (seen.name !== r.name) { errors.push(`Code ${c} is named "${seen.name}" in ${seen.file} but "${r.name}" in ${p.file}`); continue }
      const entry = (codes[c] ??= { name: r.name, speciality: r.speciality, rates: {} })
      if (r.cell.flag) entry.flag = r.cell.flag
      if (r.cell.note && !(entry.note ?? '').split(' / ').includes(r.cell.note)) entry.note = entry.note ? `${entry.note} / ${r.cell.note}` : r.cell.note
      const t = (entry.rates[p.tier] ??= {})
      const fac = (t[p.facility] ??= {})
      fac[p.ward] = r.cell.rate
    }
  }
  if (errors.length > 0) return { ok: false, errors }

  // Stable key order, so the JSON file changes only where the rates change.
  const sorted: Record<string, CghsCode> = {}
  for (const c of [...all].sort()) {
    const e = codes[c]
    const rates: CghsCode['rates'] = {}
    for (const t of Object.keys(e.rates).sort((a, b) => a.length - b.length || a.localeCompare(b))) {
      rates[t] = {}
      for (const f of FACILITIES) {
        const src = e.rates[t]?.[f]
        if (!src) continue
        rates[t]![f] = {}
        for (const w of WARDS) if (w in src) rates[t]![f]![w] = src[w] ?? null
      }
    }
    sorted[c] = { name: e.name, speciality: e.speciality, ...(e.flag ? { flag: e.flag } : {}), ...(e.note ? { note: e.note } : {}), rates }
  }
  const names = { NABH: 'NABH', NON_NABH: 'NON NABH', SUPER: 'SUPERSPECIALITY' }
  const wardNames = { GENERAL: 'GENERAL', SEMI: 'SEMI PRIVATE', PRIVATE: 'PRIVATE' }
  const summary = [...parts.values()]
    .sort((a, b) => a.tier.length - b.tier.length || a.tier.localeCompare(b.tier) || FACILITIES.indexOf(a.facility) - FACILITIES.indexOf(b.facility) || WARDS.indexOf(a.ward) - WARDS.indexOf(b.ward))
    .map((p) => {
      const cells = [...p.rows.values()].map((r) => r.cell)
      const unl = cells.filter((c) => c.flag === 'unlisted').length
      const gst = cells.filter((c) => c.flag === 'gst_note').length
      return `Tier ${p.tier}, ${names[p.facility]}, ${wardNames[p.ward]}: ${p.rows.size} codes, ${unl + gst} with no plain number (${unl} unlisted, ${gst} GST notes)`
    })
  return { ok: true, list: { effectiveFrom, source, codes: sorted }, summary }
}

/** Adds a list beside the older ones (one with the same date is replaced), oldest first. */
export function mergeLists(book: RateBook, list: RateList): RateBook {
  return { lists: [...book.lists.filter((l) => l.effectiveFrom !== list.effectiveFrom), list].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom)) }
}
