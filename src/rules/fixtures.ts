/** Builders for tests. (This file may hold rupee figures; it is exempt from the rates-only-here check.) */
import type { Claim, Journey } from './types'

export type DeepPartial<T> = T extends (infer U)[]
  ? U[]
  : T extends object
    ? { [K in keyof T]?: DeepPartial<T[K]> }
    : T

function merge<T>(base: T, over: unknown): T {
  if (over === undefined) return base
  if (Array.isArray(over) || over === null || typeof over !== 'object') return over as T
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) }
  for (const [k, v] of Object.entries(over as Record<string, unknown>)) {
    out[k] = merge(out[k], v)
  }
  return out as T
}

function baseClaim(): Claim {
  return {
    schemaVersion: 2,
    kind: 'tour',
    claimId: 'TA-TEST-0001',
    createdOn: '2026-01-25',
    submittedOn: '2026-01-25',
    officer: {
      name: 'Test Officer',
      designation: 'Superintendent',
      employeeId: 'E1001',
      payLevel: 7,
      basicPay: 5610000,
      headquarters: 'Kochi',
    },
    journeys: [],
    hotelStays: [],
    localTaxi: [],
    other: { advance: 0, leaveCombined: false, onTraining: false },
    decisions: {},
  }
}

/** A Level 7 officer with headquarters Kochi and nothing claimed. Lists in `o` replace the defaults. */
export function makeClaim(o: DeepPartial<Claim> = {}): Claim {
  return merge(baseClaim(), o)
}

/** A one-day train journey on 02.02.2026, 09:00 to 13:00, 2AC, no fare. */
export function journey(o: Partial<Journey> = {}): Journey {
  return {
    id: 'j1', from: 'Kochi', to: 'Bengaluru', mode: 'train', travelClass: '2AC',
    departure: '2026-02-02T09:00', arrival: '2026-02-02T13:00',
    farePaid: 0, ticketNo: 'PNR0000001', ...o,
  }
}

export function trainJourney(o: Partial<Journey> = {}): Journey {
  return journey({ mode: 'train', trainType: 'regular', ...o })
}

export function airJourney(o: Partial<Journey> = {}): Journey {
  return journey({
    id: 'a1', mode: 'air', travelClass: 'economy', farePaid: 500000, ticketNo: 'AI0000001',
    bookingAgent: 'Balmer Lawrie', boardingPassAttached: true, ...o,
  })
}

/** One journey on 02.02.2026 between two clock times ('09:00'). */
export function sameDay(dep: string, arr: string): Claim {
  return makeClaim({ journeys: [journey({ departure: `2026-02-02T${dep}`, arrival: `2026-02-02T${arr}` })] })
}

/** Spec test 1: Level 7, 18.01.2026 14:00 to 20.01.2026 10:00 by 2AC, hotel 2 nights, taxi 3 days. */
export function test1Claim(): Claim {
  return makeClaim({
    submittedOn: '2026-01-25',
    journeys: [
      trainJourney({ id: 'out', from: 'Kochi', to: 'Bengaluru', departure: '2026-01-18T14:00', arrival: '2026-01-19T06:00', ticketNo: 'PNR1111111' }),
      trainJourney({ id: 'back', from: 'Bengaluru', to: 'Kochi', departure: '2026-01-19T20:00', arrival: '2026-01-20T10:00', ticketNo: 'PNR2222222' }),
    ],
    hotelStays: [
      { id: 'h1', checkIn: '2026-01-18', checkOut: '2026-01-20', amountPaid: 240000, hotelName: 'Hotel Test', city: 'Bengaluru', billAttached: false },
    ],
    localTaxi: [
      { id: 't1', date: '2026-01-18', amount: 30000, vehicleNo: 'KA01AB1234' },
      { id: 't2', date: '2026-01-19', amount: 30000, vehicleNo: 'KA01AB1234' },
      { id: 't3', date: '2026-01-20', amount: 30000, vehicleNo: 'KA01AB1234' },
    ],
  })
}

/** Spec test 2: a Level 5 officer flies for Rs 6000 with no permission; the 3AC fare is Rs 2500. */
export function level5AirClaim(): Claim {
  return makeClaim({
    officer: { payLevel: 5 },
    journeys: [
      airJourney({
        farePaid: 600000, entitledClassFare: 250000, airPermission: 'no',
        departure: '2026-02-02T08:00', arrival: '2026-02-02T10:00', bookingAgent: 'Balmer Lawrie',
      }),
    ],
  })
}

/** A claim with every box filled, the first officer's copy of a team trip of 3. */
export function leaderClaim(): Claim {
  return makeClaim({
    officer: { name: 'Asha Menon', designation: 'Superintendent', employeeId: 'EMP-55501', payLevel: 9, basicPay: 6170000, headquarters: 'Kochi' },
    journeys: [
      airJourney({ id: 'j1', from: 'Kochi', to: 'Delhi', departure: '2026-02-02T09:00', arrival: '2026-02-02T12:30', reportingTime: '2026-02-02T07:30', travelClass: 'economy', farePaid: 812300, ticketNo: 'PNR-ZX81Q', bookingAgent: 'IRCTC', boardingPassAttached: true }),
      trainJourney({ id: 'j2', from: 'Delhi', to: 'Kochi', departure: '2026-02-04T08:00', arrival: '2026-02-06T08:00', travelClass: '2AC', farePaid: 455500, ticketNo: 'PNR-TR77', groupTicket: { total: 1366500, officers: 3 } }),
    ],
    hotelStays: [
      { id: 'h1', checkIn: '2026-02-02', checkOut: '2026-02-04', amountPaid: 600000, gstPaid: 72000, hotelName: 'Hotel A', city: 'Delhi', billAttached: true, billNo: 'HB-12', adultsOnBill: 2, seats: [1, 2] },
    ],
    localTaxi: [{ id: 't1', date: '2026-02-03', amount: 31700, vehicleNo: 'DL-1C-9911', km: 22 }],
    other: { purpose: 'Search at M/s Example Traders', advance: 2500000, leaveCombined: false, onTraining: false },
    team: {
      id: 'T-ABCD-EFGH', size: 3, seat: 1, revision: 1,
      base: {
        v: 1, id: 'T-ABCD-EFGH', revision: 1, size: 3, journeys: [],
        hotels: [{ id: 'h2', checkIn: '2026-02-02', checkOut: '2026-02-04', amountPaid: 450000, hotelName: 'Hotel A', city: 'Delhi', billNo: 'HB-13', seats: [3] }],
      },
    },
  })
}
