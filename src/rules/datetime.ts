/**
 * Zone-free date maths. Dates are 'YYYY-MM-DD', date-times 'YYYY-MM-DDTHH:mm', both
 * Indian time with no zone. Everything goes through Date.UTC so the machine's time zone
 * can never change an answer. Never `new Date(string)`.
 */
export type LocalDate = string
export type LocalDateTime = string

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const DATETIME_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/
const MINUTE = 60_000
const DAY_MINUTES = 1440

function realDate(y: number, m: number, d: number): boolean {
  const t = new Date(Date.UTC(y, m - 1, d))
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d
}

export function isLocalDate(s: string): boolean {
  const m = DATE_RE.exec(s)
  return !!m && realDate(+m[1], +m[2], +m[3])
}

export function isLocalDateTime(s: string): boolean {
  const m = DATETIME_RE.exec(s)
  return !!m && realDate(+m[1], +m[2], +m[3]) && +m[4] < 24 && +m[5] < 60
}

function dayNumber(d: LocalDate): number {
  const m = DATE_RE.exec(d)
  if (!m || !realDate(+m[1], +m[2], +m[3])) throw new RangeError(`Not a valid date: ${d}`)
  return Date.UTC(+m[1], +m[2] - 1, +m[3]) / (DAY_MINUTES * MINUTE)
}

function fromDayNumber(n: number): LocalDate {
  return new Date(n * DAY_MINUTES * MINUTE).toISOString().slice(0, 10)
}

/** Minutes since 1970 (zone-free). Only differences between two values mean anything. */
export function toMinutes(dt: LocalDateTime): number {
  const m = DATETIME_RE.exec(dt)
  if (!m || !isLocalDateTime(dt)) throw new RangeError(`Not a valid date-time: ${dt}`)
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) / MINUTE
}

export function dateOf(dt: LocalDateTime): LocalDate {
  return dt.slice(0, 10)
}

export function addDays(d: LocalDate, n: number): LocalDate {
  return fromDayNumber(dayNumber(d) + n)
}

export function daysBetween(a: LocalDate, b: LocalDate): number {
  return dayNumber(b) - dayNumber(a)
}

/** 18.01.2026 */
export function formatDate(d: LocalDate): string {
  dayNumber(d)
  return `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`
}

/** 18.01.2026 14:00 — or the text as it is when it is not a complete date-time yet. */
export function formatDateTime(dt: string): string {
  return isLocalDateTime(dt) ? `${formatDate(dt.slice(0, 10))} ${dt.slice(11, 16)}` : dt
}

/** One entry per calendar day (midnight to midnight) with the minutes away; zero-minute days left out. */
export function minutesAwayPerDay(
  start: LocalDateTime,
  end: LocalDateTime,
): { date: LocalDate; minutes: number }[] {
  const s = toMinutes(start)
  const e = toMinutes(end)
  if (e <= s) return []
  const out: { date: LocalDate; minutes: number }[] = []
  for (let day = dayNumber(dateOf(start)); day <= dayNumber(dateOf(end)); day++) {
    const dayStart = day * DAY_MINUTES
    const minutes = Math.min(e, dayStart + DAY_MINUTES) - Math.max(s, dayStart)
    if (minutes > 0) out.push({ date: fromDayNumber(day), minutes })
  }
  return out
}
