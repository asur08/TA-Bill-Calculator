/** The .medbill file: a medical claim and the figures printed on it. It holds no patient name and no illness. */
import { formatRupees } from '../rules/money'
import {
  HOSPITAL_TYPES, ITEM_KINDS, MED_SCHEMA_VERSION, MODES, RELATIONS, WARDS, type MedClaim, type MedResult,
} from '../rules/medical'
import { makeKindCodec, type KindCodec, type KindComparison, type KindPrinted } from './kindCodec'
import { arr, dateOrBlank, level, localDate, money, obj, oneOf, rec, str, whole } from './shape'

/** Field names, shortened on the wire by their place in this list. Append only: never reorder or remove. */
export const MED_KEYS: readonly string[] = [
  'v', 'claim', 'printed', 'schemaVersion', 'kind', 'claimId', 'createdOn', 'submittedOn', 'officer', 'name', 'designation',
  'employeeId', 'payLevel', 'basicPay', 'headquarters', 'scheme', 'cardNo', 'patient', 'hospitalType', 'hospitalName', 'city',
  'visit', 'admitted', 'discharged', 'opdDate', 'wardStayed', 'rateListDate', 'items', 'id', 'code', 'description', 'date',
  'qty', 'billed', 'mode', 'advance', 'decisions', 'engineVersion', 'ratesVersion', 'totalAllowed', 'lines', 'allowed',
]

const shape = obj({
  schemaVersion: (v) => v === MED_SCHEMA_VERSION,
  kind: (v) => v === 'medical',
  claimId: str,
  createdOn: localDate,
  submittedOn: dateOrBlank,
  officer: obj({ name: str, designation: str, employeeId: str, payLevel: level, basicPay: money, headquarters: str }),
  scheme: oneOf('cghs', 'csma'),
  cardNo: str,
  patient: oneOf(...RELATIONS),
  hospitalType: oneOf(...HOSPITAL_TYPES),
  hospitalName: str,
  city: str,
  visit: oneOf('inpatient', 'opd'),
  admitted: dateOrBlank,
  discharged: dateOrBlank,
  opdDate: dateOrBlank,
  wardStayed: oneOf(...WARDS),
  rateListDate: str,
  items: arr(obj({ id: str, kind: oneOf(...ITEM_KINDS), code: str, description: str, date: dateOrBlank, qty: whole(0, 1000), billed: money, mode: oneOf(...MODES) })),
  advance: money,
  decisions: rec(money),
})

export function isMedClaim(v: unknown): v is MedClaim {
  return shape(v)
}

export const medCodec: KindCodec<MedClaim> = makeKindCodec<MedClaim>({ kind: 'medical', version: 1, keys: MED_KEYS, claimShape: isMedClaim, schemaVersion: MED_SCHEMA_VERSION })

/** The figures on the printed bill; a line that needs the checker is written as -1 so it can't be mistaken for Rs 0. */
export function medPrintedOf(r: MedResult): KindPrinted {
  return { engineVersion: r.engineVersion, ratesVersion: r.rateListDate, totalAllowed: r.totalAllowed, lines: r.lines.map((l) => ({ id: l.id, allowed: l.pending ? -1 : (l.allowed ?? 0) })) }
}

/** Does a fresh calculation match the printed figures? */
export function compareMed(printed: KindPrinted, fresh: MedResult): KindComparison {
  const now = medPrintedOf(fresh)
  const before = new Map(printed.lines.map((l) => [l.id, l.allowed]))
  const after = new Map(now.lines.map((l) => [l.id, l.allowed]))
  const show = (v: number | undefined) => (v === undefined || v < 0 ? null : v)
  const lineDiffs: KindComparison['lineDiffs'] = []
  for (const id of new Set([...before.keys(), ...after.keys()])) {
    if (before.get(id) === after.get(id)) continue
    lineDiffs.push({ id, label: fresh.lines.find((l) => l.id === id)?.label ?? id, printed: show(before.get(id)), recalculated: show(after.get(id)) })
  }
  const totalDiff = printed.totalAllowed !== now.totalAllowed ? { printed: printed.totalAllowed, recalculated: now.totalAllowed } : null
  const versionNotes: string[] = []
  if (printed.ratesVersion !== now.ratesVersion) versionNotes.push(`Rate list: the bill used ${printed.ratesVersion}, this checker used ${now.ratesVersion}`)
  if (printed.engineVersion !== now.engineVersion) versionNotes.push(`Calculation version: the bill used ${printed.engineVersion}, this checker has ${now.engineVersion}`)
  return { same: lineDiffs.length === 0 && totalDiff === null, lineDiffs, totalDiff, versionNotes }
}

/** 'MED-{employee ID or officer name}-{admission or OPD date}.medbill'. */
export function medFileName(c: MedClaim): string {
  const safe = (s: string) => s.trim().replace(/[^A-Za-z0-9_.-]+/g, '_')
  const id = safe(c.officer.employeeId) || safe(c.officer.name) || 'officer'
  return `MED-${id}-${(c.visit === 'opd' ? c.opdDate : c.admitted) || c.createdOn}.medbill`
}

export const pendingText = (n: number, claimed: number) => (n === 0 ? '' : `plus ${n} ${n === 1 ? 'item' : 'items'} pending (${formatRupees(claimed)} claimed)`)
