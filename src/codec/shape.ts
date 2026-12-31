/** Small checks for text that comes from outside (files, saved drafts). Used by the LTC and medical formats. */
import { isLocalDate, isLocalDateTime } from '../rules/datetime'

export type Pred = (v: unknown) => boolean
export const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
export const str: Pred = (v) => typeof v === 'string'
export const num: Pred = (v) => typeof v === 'number' && Number.isFinite(v)
export const bool: Pred = (v) => typeof v === 'boolean'
export const level: Pred = (v) => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 18
export const opt = (p: Pred): Pred => (v) => v === undefined || p(v)
export const arr = (p: Pred): Pred => (v) => Array.isArray(v) && v.every(p)
export const rec = (p: Pred): Pred => (v) => isObj(v) && Object.values(v).every(p)
export const oneOf = (...xs: string[]): Pred => (v) => typeof v === 'string' && xs.includes(v)
export const obj = (shape: Record<string, Pred>): Pred => (v) => isObj(v) && Object.entries(shape).every(([k, p]) => p(v[k]))
export const whole = (lo: number, hi: number): Pred => (v) => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi
export const money: Pred = (v) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 1e12
export const localDate: Pred = (v) => typeof v === 'string' && isLocalDate(v)
/** A date box that may still be empty. */
export const dateOrBlank: Pred = (v) => v === '' || localDate(v)
export const dateTimeOrBlank: Pred = (v) => v === '' || (typeof v === 'string' && isLocalDateTime(v))
