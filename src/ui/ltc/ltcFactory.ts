import type { LocalDate } from '../../rules/datetime'
import type { LtcClaim } from '../../rules/ltc'
import { newId, newRowId } from '../claimFactory'

export function newLtcId(now: Date = new Date()): string {
  return newId(now).replace(/^TA-/, 'LTC-')
}

/** A new LTC form: home town, one family row for the officer, nothing else filled in. */
export function emptyLtcClaim(today: LocalDate, claimId: string): LtcClaim {
  return {
    schemaVersion: 1, kind: 'ltc', claimId, createdOn: today, submittedOn: today,
    officer: { name: '', designation: '', employeeId: '', payLevel: 7, basicPay: 0, headquarters: '' },
    homeTown: '', joinedOn: '', ltcType: 'homeTown', destination: '', carriedOver: false,
    leave: { from: '', to: '', kind: 'Earned leave' },
    members: [{ id: newRowId('m'), relation: 'self', name: '', age: 0, dependent: true }],
    journeys: [], encash: false,
    earlier: { homeTown: 0, allIndia: 0, homeTownThisHalf: false, encashedDays: 0 },
    spouseGovtServant: false, advance: 0, advanceDrawnOn: '', decisions: {},
  }
}
