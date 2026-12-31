import type { LocalDate } from '../../rules/datetime'
import { DEFAULT_TIER, type MedClaim } from '../../rules/medical'
import { newId } from '../claimFactory'

export function newMedId(now: Date = new Date()): string {
  return newId(now).replace(/^TA-/, 'MED-')
}

export function emptyMedClaim(today: LocalDate, claimId: string): MedClaim {
  return {
    schemaVersion: 1, kind: 'medical', claimId, createdOn: today, submittedOn: today,
    officer: { name: '', designation: '', employeeId: '', payLevel: 7, basicPay: 0, headquarters: '' },
    cghsCardNo: '',
    patient: { relation: 'self', name: '', age: 0, dependent: true },
    treatment: {
      type: 'referral', hospitalName: '', hospitalCity: '', tier: DEFAULT_TIER, empanelled: true, hospitalKind: 'nabh',
      wardTaken: 'semiPrivate', admitted: '', discharged: '', referralNo: '', emergencyCertificate: false, diagnosis: '',
    },
    items: [], advance: 0, decisions: {},
  }
}
