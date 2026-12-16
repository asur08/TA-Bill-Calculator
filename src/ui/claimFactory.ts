import type { Claim, LocalDate } from '../rules'

const pad = (n: number) => String(n).padStart(2, '0')

/** Today on the device clock as YYYY-MM-DD. (The rules engine never reads the clock; the screens pass dates in.) */
export function todayLocal(now: Date = new Date()): LocalDate {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** Now on the device clock as YYYY-MM-DDTHH:mm. */
export function nowLocal(now: Date = new Date()): string {
  return `${todayLocal(now)}T${pad(now.getHours())}:${pad(now.getMinutes())}`
}

function randomSuffix(len: number): string {
  let out = ''
  while (out.length < len) out += Math.floor(Math.random() * 36 ** 4).toString(36).padStart(4, '0')
  return out.slice(0, len)
}

/** A bill number such as TA-20260105-k3x9qa. */
export function newId(now: Date = new Date()): string {
  return `TA-${todayLocal(now).replace(/-/g, '')}-${randomSuffix(6)}`
}

/** Short ids for the rows inside a claim. */
export function newRowId(prefix: string): string {
  return `${prefix}-${randomSuffix(5)}`
}

export function emptyClaim(today: LocalDate, claimId: string): Claim {
  return {
    schemaVersion: 1,
    kind: 'tour',
    claimId,
    createdOn: today,
    submittedOn: today,
    officer: { name: '', designation: '', employeeId: '', payLevel: 7, basicPay: 0, headquarters: '' },
    journeys: [],
    hotelStays: [],
    localTaxi: [],
    other: { freeMealsAndStay: false, advance: 0, leaveCombined: false, onTraining: false },
    decisions: {},
  }
}
