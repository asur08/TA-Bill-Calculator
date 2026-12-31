/** LTC test claims (used by tests and the e2e check). */
import type { LtcClaim, LtcJourney } from './types'

export function ltcJourney(o: Partial<LtcJourney> = {}): LtcJourney {
  return {
    id: 'j1', from: 'Kochi', to: 'Madurai', mode: 'train', travelClass: '2AC', premiumTrain: false, departure: '2026-05-02T20:00',
    memberIds: ['m1', 'm2', 'm3'], fare: 330000, ticketNo: 'PNR-L1', bookingChannel: 'IRCTC', specialSector: false, ...o,
  }
}

/** Level 7, home town LTC to Madurai with spouse and son by AC 2-tier, 10 days encashed. */
export function ltcHomeTownClaim(o: Partial<LtcClaim> = {}): LtcClaim {
  return {
    schemaVersion: 1, kind: 'ltc', claimId: 'LTC-TEST-0001', createdOn: '2026-05-20', submittedOn: '2026-05-20',
    officer: { name: 'R. Pillai', designation: 'Intelligence Officer', employeeId: 'E2001', payLevel: 7, basicPay: 5690000, headquarters: 'Kochi' },
    homeTown: 'Madurai', joinedOn: '2010-06-01', ltcType: 'homeTown', destination: '', carriedOver: false,
    leave: { from: '2026-05-02', to: '2026-05-11', kind: 'Earned leave' },
    members: [
      { id: 'm1', relation: 'self', name: 'R. Pillai', age: 45, dependent: true },
      { id: 'm2', relation: 'spouse', name: 'S. Pillai', age: 42, dependent: true },
      { id: 'm3', relation: 'son', name: 'A. Pillai', age: 9, dependent: true },
    ],
    journeys: [
      ltcJourney(),
      ltcJourney({ id: 'j2', from: 'Madurai', to: 'Kochi', departure: '2026-05-10T21:00', ticketNo: 'PNR-L2' }),
    ],
    encash: true,
    earlier: { homeTown: 0, allIndia: 0, homeTownThisHalf: false, encashedDays: 0 },
    spouseGovtServant: false, advance: 0, advanceDrawnOn: '', decisions: {},
    ...o,
  }
}
