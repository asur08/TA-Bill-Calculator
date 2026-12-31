/**
 * The file format of LTC and medical bills: '<PREFIX><version>:' + the bill, compressed (lz-string, base64).
 * TA bills keep their own format (codec.ts, 'TAB1:'); this file only recognises them to send them to the right tab.
 */
import LZString from 'lz-string'
import type { Paise } from '../rules/money'
import type { KindResult } from '../rules/kinds/common'
import { arr, isObj, num, obj, str } from './shape'

export type KindName = 'tour' | 'ltc' | 'medical'
export const KIND_PREFIX: Record<KindName, string> = { tour: 'TAB', ltc: 'LTC', medical: 'MED' }
const NAME: Record<KindName, string> = { tour: 'a TA bill', ltc: 'an LTC bill', medical: 'a medical bill' }
const TAB: Record<KindName, string> = { tour: 'TA bill', ltc: 'LTC', medical: 'Medical' }

/** Which kind of bill this text is (by its prefix, any version), or null. */
export function kindOfText(text: string): KindName | null {
  const m = /^(TAB|LTC|MED)\d+:/.exec(text.trim())
  if (!m) return null
  return (Object.keys(KIND_PREFIX) as KindName[]).find((k) => KIND_PREFIX[k] === m[1]) ?? null
}

export interface KindPrinted { engineVersion: string; ratesVersion: string; totalAllowed: Paise; lines: { id: string; allowed: Paise }[] }
export interface KindPayload<C> { v: 1; claim: C; printed: KindPrinted }
export type KindFailure = 'notABill' | 'otherKind' | 'damaged' | 'newerVersion'
export type KindDecode<C> =
  | { ok: true; payload: KindPayload<C> & { strippedDecisions: number } }
  | { ok: false; reason: KindFailure; otherKind?: KindName }
export interface KindCodec<C> { encode(p: KindPayload<C>): string; decode(text: string): KindDecode<C> }

const printedShape = obj({ engineVersion: str, ratesVersion: str, totalAllowed: num, lines: arr(obj({ id: str, allowed: num })) })

function renamer(keys: readonly string[]) {
  const code = new Map(keys.map((k, i) => [k, '~' + i.toString(36)]))
  const back = new Map(keys.map((k, i) => ['~' + i.toString(36), k]))
  const dec = code.get('decisions')
  const walk = (v: unknown, table: Map<string, string>): unknown => {
    if (Array.isArray(v)) return v.map((x) => walk(x, table))
    if (!isObj(v)) return v
    // The keys of `decisions` are flag ids, never renamed.
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [table.get(k) ?? k, k === 'decisions' || k === dec ? x : walk(x, table)]))
  }
  return { short: (v: unknown) => walk(v, code), long: (v: unknown) => walk(v, back) }
}

export function makeKindCodec<C extends { decisions: Record<string, unknown>; schemaVersion: number }>(opts: {
  kind: Exclude<KindName, 'tour'>; version: 1; keys: readonly string[]; claimShape: (v: unknown) => boolean
  schemaVersion: number; migrate?: (raw: unknown) => unknown
}): KindCodec<C> {
  const prefix = `${KIND_PREFIX[opts.kind]}${opts.version}:`
  const names = renamer(opts.keys)
  return {
    encode(p) {
      return prefix + LZString.compressToBase64(JSON.stringify(names.short(p)))
    },
    decode(text) {
      const t = text.trim()
      const kind = kindOfText(t)
      if (kind === null) return { ok: false, reason: 'notABill' }
      if (kind !== opts.kind) return { ok: false, reason: 'otherKind', otherKind: kind }
      if (!t.startsWith(prefix)) return { ok: false, reason: 'newerVersion' }
      let parsed: unknown
      try {
        const json = LZString.decompressFromBase64(t.slice(prefix.length))
        if (!json) return { ok: false, reason: 'damaged' }
        parsed = names.long(JSON.parse(json))
      } catch {
        return { ok: false, reason: 'damaged' }
      }
      if (!isObj(parsed)) return { ok: false, reason: 'damaged' }
      if (typeof parsed.v === 'number' && parsed.v > 1) return { ok: false, reason: 'newerVersion' }
      if (parsed.v !== 1) return { ok: false, reason: 'damaged' }
      const raw = parsed.claim
      if (isObj(raw) && typeof raw.schemaVersion === 'number' && raw.schemaVersion > opts.schemaVersion) return { ok: false, reason: 'newerVersion' }
      const claim = opts.migrate ? opts.migrate(raw) : raw
      if (!opts.claimShape(claim) || !printedShape(parsed.printed)) return { ok: false, reason: 'damaged' }
      // Only the checker decides flagged items: decisions inside an incoming bill are dropped.
      const typed = claim as C
      const strippedDecisions = Object.keys(typed.decisions).length
      return { ok: true, payload: { v: 1, claim: { ...typed, decisions: {} }, printed: parsed.printed as KindPrinted, strippedDecisions } }
    },
  }
}

export function printedOf(r: KindResult): KindPrinted {
  return { engineVersion: r.engineVersion, ratesVersion: r.ratesVersion, totalAllowed: r.totalAllowed, lines: r.lines.map((l) => ({ id: l.id, allowed: l.allowed })) }
}

export interface KindComparison {
  same: boolean
  lineDiffs: { id: string; label: string; printed: Paise | null; recalculated: Paise | null }[]
  totalDiff: { printed: Paise; recalculated: Paise } | null
  versionNotes: string[]
}

/** Printed figures against a fresh calculation. `same` is about the figures; the versions explain any gap. */
export function compareKind(printed: KindPrinted, fresh: KindResult): KindComparison {
  const p = new Map(printed.lines.map((l) => [l.id, l.allowed]))
  const f = new Map(fresh.lines.map((l) => [l.id, l]))
  const ids = [...new Set([...printed.lines.map((l) => l.id), ...fresh.lines.map((l) => l.id)])]
  const lineDiffs: KindComparison['lineDiffs'] = []
  for (const id of ids) {
    const a = p.get(id) ?? null
    const line = f.get(id)
    const b = line ? line.allowed : null
    if (a !== b) lineDiffs.push({ id, label: line ? line.label : id, printed: a, recalculated: b })
  }
  const totalDiff = printed.totalAllowed !== fresh.totalAllowed ? { printed: printed.totalAllowed, recalculated: fresh.totalAllowed } : null
  const versionNotes: string[] = []
  if (printed.ratesVersion !== fresh.ratesVersion) versionNotes.push(`Rates: the bill used ${printed.ratesVersion}, this checker has ${fresh.ratesVersion}`)
  if (printed.engineVersion !== fresh.engineVersion) versionNotes.push(`Calculation version: the bill used ${printed.engineVersion}, this checker has ${fresh.engineVersion}`)
  return { same: lineDiffs.length === 0 && totalDiff === null, lineDiffs, totalDiff, versionNotes }
}

export function kindFailureMessage(reason: KindFailure, want: KindName, other?: KindName): string {
  switch (reason) {
    case 'otherKind': {
      const o = other ?? want
      const s = `This is ${NAME[o]}, not ${NAME[want]}. Open it in the ${TAB[o]} tab.`
      return s
    }
    case 'notABill': return `This is not ${NAME[want]} file.`
    case 'damaged': return 'Could not read this bill. The file looks damaged.'
    case 'newerVersion': return 'This bill was made with a newer version of the calculator. Please open the latest version.'
  }
}
