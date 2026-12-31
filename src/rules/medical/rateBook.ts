/** The CGHS rate list: data, checked before use. The app never ships invented rates (an empty list is allowed). */
import { isLocalDate, type LocalDate } from '../datetime'
import { rupeesToPaise, type Paise } from '../money'
import type { ItemGroup } from './types'

export type RateGroup = Exclude<ItemGroup, 'room' | 'icu' | 'medicine' | 'other'>
export const RATE_GROUPS: RateGroup[] = ['package', 'procedure', 'investigation', 'consultation', 'implant']

export interface RateItem { code: string; name: string; group: RateGroup; rate: Paise; wardAdjust: boolean; packageDays?: number }
export interface RateBook { version: string; source: string; effectiveFrom: LocalDate; base: string; items: RateItem[] }
export type RateBookCheck = { ok: true; book: RateBook } | { ok: false; problems: string[] }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const norm = (s: string) => s.trim().toLowerCase()

export function checkRateBook(raw: unknown): RateBookCheck {
  if (!isObj(raw) || typeof raw.version !== 'string' || typeof raw.source !== 'string' || typeof raw.base !== 'string' ||
    typeof raw.effectiveFrom !== 'string' || !isLocalDate(raw.effectiveFrom) || !Array.isArray(raw.items)) {
    return { ok: false, problems: ['The rate list is not in the expected format'] }
  }
  const problems: string[] = []
  const seen = new Set<string>()
  const items: RateItem[] = []
  raw.items.forEach((it: unknown, i: number) => {
    const n = i + 1
    if (!isObj(it)) { problems.push(`Item ${n}: not in the expected format`); return }
    if (typeof it.code !== 'string' || typeof it.name !== 'string' || it.code.trim() === '' || it.name.trim() === '') { problems.push(`Item ${n}: code or name is missing`); return }
    if (typeof it.rate !== 'number' || !Number.isInteger(it.rate) || it.rate < 0) problems.push(`Item ${n}: rate is missing or not a whole number of paise`)
    if (!(RATE_GROUPS as unknown[]).includes(it.group)) problems.push(`Item ${n}: group must be one of ${RATE_GROUPS.join(', ')}`)
    if (typeof it.wardAdjust !== 'boolean') problems.push(`Item ${n}: ward adjustment must be true or false`)
    if (it.packageDays !== undefined && (typeof it.packageDays !== 'number' || !Number.isInteger(it.packageDays) || it.packageDays < 1 || it.packageDays > 60)) problems.push(`Item ${n}: package days must be 1 to 60`)
    const key = norm(it.code)
    if (seen.has(key)) problems.push(`Code ${it.code.trim()} appears twice`)
    seen.add(key)
    items.push(it as unknown as RateItem)
  })
  if (problems.length > 0) return { ok: false, problems }
  return { ok: true, book: { version: raw.version, source: raw.source, effectiveFrom: raw.effectiveFrom, base: raw.base, items } }
}

export function findItem(book: RateBook, code: string): RateItem | undefined {
  const k = norm(code)
  return k === '' ? undefined : book.items.find((i) => norm(i.code) === k)
}

/** Every word typed must appear in the code or the name, in any order. */
export function searchItems(book: RateBook, text: string, limit = 20): RateItem[] {
  const words = norm(text).split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  return book.items.filter((i) => { const hay = `${norm(i.code)} ${norm(i.name)}`; return words.every((w) => hay.includes(w)) }).slice(0, limit)
}

/** Rows typed or exported from the official list: rate in rupees, wardAdjust 'Y'/'N', packageDays blank or a number. */
export function rowsToRateBook(rows: Record<string, unknown>[], meta: { version: string; source: string; effectiveFrom: LocalDate }): RateBookCheck {
  const problems: string[] = []
  const items = rows.map((r, i) => {
    let rate: number = NaN
    try { rate = rupeesToPaise(String(r.rate ?? '').replace(/,/g, '')) } catch { problems.push(`Row ${i + 1}: rate "${String(r.rate)}" is not an amount`) }
    const days = String(r.packageDays ?? '').trim()
    return {
      code: String(r.code ?? '').trim(), name: String(r.name ?? '').trim(), group: String(r.group ?? '').trim(), rate,
      wardAdjust: /^(y|yes|true|1)$/i.test(String(r.wardAdjust ?? '').trim()),
      ...(days === '' ? {} : { packageDays: Number(days) }),
    }
  })
  if (problems.length > 0) return { ok: false, problems }
  return checkRateBook({ ...meta, base: 'Tier I, NABH, semi-private', items })
}
