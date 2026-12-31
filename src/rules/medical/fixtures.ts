/** Medical test data. The rate list here is invented for tests only; it is never used by the app. */
import type { RateBook } from './rateBook'
import type { MedClaim, MedItem } from './types'

export function testRateBook(): RateBook {
  return {
    version: 'test-1', source: 'test', effectiveFrom: '2025-10-13', base: 'Tier I, NABH, semi-private',
    items: [
      { code: 'P-101', name: 'Laparoscopic cholecystectomy', group: 'package', rate: 3000000, wardAdjust: true, packageDays: 3 },
      { code: 'C-1', name: 'Consultation (in-patient)', group: 'consultation', rate: 35000, wardAdjust: false },
      { code: 'I-201', name: 'Ultrasound abdomen', group: 'investigation', rate: 80000, wardAdjust: false },
    ],
  }
}

export function medItem(o: Partial<MedItem> = {}): MedItem {
  return { id: 'i1', group: 'package', code: 'P-101', description: 'Laparoscopic cholecystectomy', qty: 1, amountPaid: 3500000, billNo: 'HB-1', ...o }
}

/** Level 7 (private ward), spouse admitted on CGHS referral to an empanelled NABH hospital in Kochi, semi-private ward. */
export function referralClaim(o: Partial<MedClaim> = {}): MedClaim {
  return {
    schemaVersion: 1, kind: 'medical', claimId: 'MED-TEST-0001', createdOn: '2026-06-20', submittedOn: '2026-06-20',
    officer: { name: 'R. Pillai', designation: 'Intelligence Officer', employeeId: 'E2001', payLevel: 7, basicPay: 5690000, headquarters: 'Kochi' },
    cghsCardNo: 'CGHS-12345',
    patient: { relation: 'spouse', name: 'S. Pillai', age: 40, dependent: true },
    treatment: {
      type: 'referral', hospitalName: 'City Hospital', hospitalCity: 'Kochi', tier: 'II', empanelled: true, hospitalKind: 'nabh',
      wardTaken: 'semiPrivate', admitted: '2026-06-01', discharged: '2026-06-05', referralNo: 'REF-9', emergencyCertificate: false, diagnosis: 'Gall stones',
    },
    items: [
      medItem(),
      medItem({ id: 'i2', group: 'consultation', code: 'C-1', description: 'Consultation (in-patient)', qty: 2, amountPaid: 80000 }),
      medItem({ id: 'i3', group: 'investigation', code: 'I-201', description: 'Ultrasound abdomen', qty: 1, amountPaid: 60000 }),
      medItem({ id: 'i4', group: 'room', code: '', description: 'Room rent (extra day)', qty: 1, amountPaid: 400000 }),
      medItem({ id: 'i5', group: 'medicine', code: '', description: 'Medicines', qty: 1, amountPaid: 125050 }),
    ],
    advance: 0, decisions: {},
    ...o,
  }
}
