/** Turns a claim into text for the QR code and the .tabill file, reads it back safely, and compares a recalculation. */
import LZString from 'lz-string'
import QRCode from 'qrcode'
import { CLAIM_SCHEMA_VERSION, tourSpan, type Claim, type ClaimResult, type Paise, type Settings } from '../rules'

const PREFIX = 'TAB1:'
/** Kinds of claim planned for Stage 4: a bill of one of these was made by a newer version of the app. */
const FUTURE_KINDS = ['transfer', 'training', 'ltc']
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** The settings that change a calculation, kept short: the X-class city list is a fingerprint, not the whole list. */
export interface PrintedSettings {
  roundTotal: boolean
  xClass: { enabled: boolean; applyMultiplier: boolean; citiesKey: string }
  hotelGstOnTop: boolean
}

/** What the printed bill said, so the checker can compare. */
export interface PrintedSnapshot {
  engineVersion: string
  ratesVersion: string
  settings: PrintedSettings
  totalAllowed: Paise
  lines: { id: string; allowed: Paise }[]
}

/** A short fingerprint of a city list (case, spacing and order ignored). */
export function citiesKey(cities: string[]): string {
  const text = [...new Set(cities.map((c) => c.trim().replace(/\s+/g, ' ').toLowerCase()))].sort().join('|')
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0
  return h.toString(36)
}

function printedSettingsOf(s: Settings): PrintedSettings {
  return {
    roundTotal: s.roundTotal,
    xClass: { enabled: s.xClass.enabled, applyMultiplier: s.xClass.applyMultiplier, citiesKey: citiesKey(s.xClass.cities) },
    hotelGstOnTop: s.hotelGstOnTop,
  }
}

export interface BillPayload { v: 1; claim: Claim; printed: PrintedSnapshot }

/** A bill read from text. `strippedDecisions` counts decisions that came inside it and were thrown away. */
export interface DecodedBill extends BillPayload { strippedDecisions: number }

export type DecodeResult =
  | { ok: true; payload: DecodedBill }
  | { ok: false; reason: 'notABill' | 'damaged' | 'newerVersion' }

export function snapshotOf(result: ClaimResult): PrintedSnapshot {
  return {
    engineVersion: result.engineVersion,
    ratesVersion: result.ratesVersion,
    settings: printedSettingsOf(result.settingsUsed),
    totalAllowed: result.totalAllowed,
    lines: result.lines.map((l) => ({ id: l.id, allowed: l.allowed })),
  }
}

/**
 * Field names are abbreviated on the wire (a code is '~' plus the field's position here) so the claim fits a smaller QR.
 * Rules: never reorder or delete entries; a new field name goes at the END. Names not in this list pass through unchanged,
 * and the keys of the `decisions` list (flag ids) are never touched.
 */
const KEYS = [
  'v', 'claim', 'printed', 'schemaVersion', 'kind', 'claimId', 'createdOn', 'submittedOn', 'officer', 'name', 'designation',
  'employeeId', 'payLevel', 'basicPay', 'headquarters', 'journeys', 'id', 'from', 'to', 'mode', 'travelClass', 'departure',
  'arrival', 'farePaid', 'ticketNo', 'bookingAgent', 'boardingPassAttached', 'entitledClassFare', 'airPermission', 'km',
  'notifiedRatePerKm', 'trainType', 'railConnected', 'hotelStays', 'checkIn', 'checkOut', 'amountPaid', 'hotelName', 'city',
  'billAttached', 'gstPaid', 'localTaxi', 'date', 'amount', 'vehicleNo', 'other', 'freeMealsAndStay', 'advance',
  'leaveCombined', 'onTraining', 'decisions', 'engineVersion', 'ratesVersion', 'settings', 'totalAllowed', 'lines',
  'allowed', 'roundTotal', 'xClass', 'enabled', 'applyMultiplier', 'citiesKey', 'hotelGstOnTop',
  'reportingTime', 'purpose', 'localJourney', 'localDutyKm', 'local', 'localKm',
  'billNo', 'adultsOnBill', 'roomOfficers', 'seats', 'groupTicket', 'total', 'officers',
  'team', 'size', 'seat', 'revision', 'base', 'hotels',
]
const CODE_OF = new Map(KEYS.map((k, i) => [k, '~' + i.toString(36)]))
const KEY_OF = new Map(KEYS.map((k, i) => ['~' + i.toString(36), k]))

function renameKeys(v: unknown, table: Map<string, string>): unknown {
  if (Array.isArray(v)) return v.map((x) => renameKeys(x, table))
  if (!isObj(v)) return v
  return Object.fromEntries(
    Object.entries(v).map(([k, x]) => [table.get(k) ?? k, k === 'decisions' || k === '~' + KEYS.indexOf('decisions').toString(36) ? x : renameKeys(x, table)]),
  )
}

/** Shorten / restore the field names, as in a bill (also used by the team link). */
export const shortKeys = (v: unknown) => renameKeys(v, CODE_OF)
export const longKeys = (v: unknown) => renameKeys(v, KEY_OF)

export function encodeBill(p: BillPayload): string {
  return PREFIX + LZString.compressToBase64(JSON.stringify(renameKeys(p, CODE_OF)))
}

/**
 * Bring a claim saved in an older format up to the current one, or null when it comes from a newer format.
 * Version 1 to 2: the new fields (team, shared rooms, group tickets) are all optional, so only the number changes.
 * Anything that is not an object is passed through for the shape check to refuse.
 */
export function migrateClaim(raw: unknown): unknown {
  if (!isObj(raw)) return raw
  const v = raw.schemaVersion
  if (typeof v === 'number' && v > CLAIM_SCHEMA_VERSION) return null
  if (v === 1) return { ...raw, schemaVersion: 2 }
  return raw
}

// ---- shape check: the text comes from outside, so every field is checked before the engine sees it ----
type Pred = (v: unknown) => boolean
const str: Pred = (v) => typeof v === 'string'
const num: Pred = (v) => typeof v === 'number' && Number.isFinite(v)
const bool: Pred = (v) => typeof v === 'boolean'
const level: Pred = (v) => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 18
const opt = (p: Pred): Pred => (v) => v === undefined || p(v)
const arr = (p: Pred): Pred => (v) => Array.isArray(v) && v.every(p)
const rec = (p: Pred): Pred => (v) => isObj(v) && Object.values(v).every(p)
const oneOf = (...xs: string[]): Pred => (v) => typeof v === 'string' && xs.includes(v)
const obj = (shape: Record<string, Pred>): Pred => (v) => isObj(v) && Object.entries(shape).every(([k, p]) => p(v[k]))

const whole = (lo: number, hi: number): Pred => (v) => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi
const money: Pred = (v) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 1e12

/** The shared part of a team trip, checked field by field (it may come from a link anyone could have changed). */
export const teamTripShape: Pred = (v) => {
  if (!obj({ v: (x) => x === 1, id: str, revision: whole(1, 1e6), size: whole(2, 6), purpose: opt(str) })(v)) return false
  const size = (v as { size: number }).size
  const seat = whole(1, size)
  return obj({
    journeys: arr(obj({ id: str, from: str, to: str, mode: oneOf('air', 'train', 'road'), departure: str, arrival: str, reportingTime: opt(str) })),
    hotels: arr(obj({
      id: str, checkIn: str, checkOut: str, hotelName: str, city: str, amountPaid: money, gstPaid: opt(money),
      billNo: opt(str), adultsOnBill: opt(whole(1, 10)),
      seats: (x) => Array.isArray(x) && x.length > 0 && x.every(seat) && new Set(x).size === x.length,
    })),
  })(v)
}

const claimShape = obj({
  schemaVersion: (v) => v === CLAIM_SCHEMA_VERSION, kind: oneOf('tour'), claimId: str, createdOn: str, submittedOn: str,
  officer: obj({ name: str, designation: str, employeeId: str, payLevel: level, basicPay: num, headquarters: str }),
  journeys: arr(obj({
    id: str, from: str, to: str, mode: oneOf('air', 'train', 'road'), travelClass: str, departure: str, arrival: str, farePaid: num, ticketNo: str,
    bookingAgent: opt(str), boardingPassAttached: opt(bool), entitledClassFare: opt(num), airPermission: opt(oneOf('yes', 'no')),
    km: opt(num), notifiedRatePerKm: opt(num), trainType: opt(oneOf('regular', 'premium')), railConnected: opt(bool),
    reportingTime: opt(str), local: opt(bool), localKm: opt(num),
    groupTicket: opt(obj({ total: num, officers: num })),
  })),
  hotelStays: arr(obj({
    id: str, checkIn: str, checkOut: str, amountPaid: num, hotelName: str, city: str, billAttached: bool, gstPaid: opt(num),
    billNo: opt(str), adultsOnBill: opt(num), roomOfficers: opt(num), seats: opt(arr(num)),
  })),
  localTaxi: arr(obj({ id: str, date: str, amount: num, vehicleNo: str, km: opt(num) })),
  other: obj({
    advance: num, leaveCombined: bool, onTraining: bool,
    purpose: opt(str),
  }),
  decisions: rec(oneOf('allow', 'restrict')),
  team: opt(obj({ id: str, size: num, seat: num, revision: num, base: teamTripShape })),
})

const printedShape = obj({
  engineVersion: str, ratesVersion: str, totalAllowed: num,
  settings: obj({
    roundTotal: bool, hotelGstOnTop: bool,
    xClass: obj({ enabled: bool, applyMultiplier: bool, citiesKey: str }),
  }),
  lines: arr(obj({ id: str, allowed: num })),
})

/** Is this value shaped like a claim? (Used for the saved draft; decodeBill uses the same check.) */
export function isClaim(v: unknown): v is Claim {
  return claimShape(v)
}

export function decodeBill(text: string): DecodeResult {
  const t = text.trim()
  const future = /^TAB(\d+):/.exec(t)
  if (future && Number(future[1]) > 1) return { ok: false, reason: 'newerVersion' }
  if (!t.startsWith(PREFIX)) return { ok: false, reason: 'notABill' }

  let parsed: unknown
  try {
    const json = LZString.decompressFromBase64(t.slice(PREFIX.length))
    if (!json) return { ok: false, reason: 'damaged' }
    parsed = JSON.parse(json)
  } catch {
    return { ok: false, reason: 'damaged' }
  }
  parsed = renameKeys(parsed, KEY_OF)
  if (!isObj(parsed)) return { ok: false, reason: 'damaged' }
  if (typeof parsed.v === 'number' && parsed.v > 1) return { ok: false, reason: 'newerVersion' }
  if (parsed.v !== 1) return { ok: false, reason: 'damaged' }

  const rawClaim = isObj(parsed.claim) ? parsed.claim : undefined
  if (rawClaim && ((typeof rawClaim.schemaVersion === 'number' && rawClaim.schemaVersion > CLAIM_SCHEMA_VERSION) || (typeof rawClaim.kind === 'string' && FUTURE_KINDS.includes(rawClaim.kind)))) {
    return { ok: false, reason: 'newerVersion' }
  }
  const claim = migrateClaim(parsed.claim)
  if (!claimShape(claim) || !printedShape(parsed.printed)) return { ok: false, reason: 'damaged' }
  // Only the checker decides flagged items. Decisions inside an incoming bill cannot be trusted, so they are dropped
  // (the figures then differ from the printed ones, and the checker sees it).
  const typed = claim as unknown as Claim
  const strippedDecisions = Object.keys(typed.decisions).length
  return { ok: true, payload: { v: 1, claim: { ...typed, decisions: {} }, printed: parsed.printed as PrintedSnapshot, strippedDecisions } }
}

/** Does this text fit in one QR code of at most `maxVersion` (1-40)? */
export function qrFit(text: string, maxVersion: number): { fits: boolean; version?: number } {
  try {
    const { version } = QRCode.create(text, { errorCorrectionLevel: 'M' })
    return { fits: version <= maxVersion, version }
  } catch {
    return { fits: false }
  }
}

export function tabillFileName(claim: Claim): string {
  const safe = (s: string) => s.trim().replace(/[^A-Za-z0-9_.-]+/g, '_')
  const id = safe(claim.officer.employeeId) || safe(claim.officer.name) || 'officer'
  const first = tourSpan(claim)?.firstDate ?? claim.createdOn
  return `TA-${id}-${first}.tabill`
}

export interface Comparison {
  same: boolean
  lineDiffs: { id: string; label: string; printed: Paise | null; recalculated: Paise | null }[]
  totalDiff: { printed: Paise; recalculated: Paise } | null
  settingDiffs: string[]
}

const onOff = (b: boolean) => (b ? 'on' : 'off')

/** Printed figures against a fresh calculation. `same` is about the figures; the settings are listed to explain any gap. */
export function compareWithPrinted(printed: PrintedSnapshot, fresh: ClaimResult, checkerSettings: Settings): Comparison {
  const printedById = new Map(printed.lines.map((l) => [l.id, l.allowed]))
  const freshById = new Map(fresh.lines.map((l) => [l.id, l]))
  const ids = [...new Set([...printed.lines.map((l) => l.id), ...fresh.lines.map((l) => l.id)])]

  const lineDiffs: Comparison['lineDiffs'] = []
  for (const id of ids) {
    const p = printedById.get(id) ?? null
    const f = freshById.get(id)
    const r = f ? f.allowed : null
    if (p !== r) lineDiffs.push({ id, label: f ? f.label : id, printed: p, recalculated: r })
  }
  const totalDiff = printed.totalAllowed !== fresh.totalAllowed ? { printed: printed.totalAllowed, recalculated: fresh.totalAllowed } : null

  const settingDiffs: string[] = []
  if (printed.ratesVersion !== fresh.ratesVersion) settingDiffs.push(`Rates: the bill used ${printed.ratesVersion}, this checker has ${fresh.ratesVersion}`)
  if (printed.engineVersion !== fresh.engineVersion) settingDiffs.push(`Calculation version: the bill used ${printed.engineVersion}, this checker has ${fresh.engineVersion}`)
  const a = printed.settings
  const b = checkerSettings
  if (a.roundTotal !== b.roundTotal) settingDiffs.push(`Rounding the total to the rupee: the bill had it ${onOff(a.roundTotal)}, this checker has it ${onOff(b.roundTotal)}`)
  if (a.xClass.enabled !== b.xClass.enabled) settingDiffs.push(`X-class city hotel limit: the bill had it ${onOff(a.xClass.enabled)}, this checker has it ${onOff(b.xClass.enabled)} (to be confirmed)`)
  if (a.xClass.applyMultiplier !== b.xClass.applyMultiplier) settingDiffs.push(`25% rise on the X-class limit: the bill had it ${onOff(a.xClass.applyMultiplier)}, this checker has it ${onOff(b.xClass.applyMultiplier)} (to be confirmed)`)
  if (a.xClass.citiesKey !== citiesKey(b.xClass.cities)) settingDiffs.push('The list of X-class cities is different on the bill and on this checker (to be confirmed)')
  if (a.hotelGstOnTop !== b.hotelGstOnTop) settingDiffs.push(`GST on top of the hotel limit: the bill had it ${onOff(a.hotelGstOnTop)}, this checker has it ${onOff(b.hotelGstOnTop)} (to be confirmed)`)

  return { same: lineDiffs.length === 0 && totalDiff === null, lineDiffs, totalDiff, settingDiffs }
}
